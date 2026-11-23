import { startHandSwipe } from "./handSwipe";

/**
 * Hand control for /vr.
 * Uses MediaPipe's on-device gesture recogniser (wasm served from /mediapipe, model from Google's
 * model CDN). Gestures, from the viewer's point of view:
 *   - one open hand sweeping right → left: next video; left → right: previous
 *   - closed fist (held ~200 ms): switch between default and cinematic
 *   - two fingers (✌️) moving down / up: less / more of the environment
 *   - both hands pinching, then moving apart / together: window nearer / farther
 *   - one open hand moving toward the camera: window farther; away from it: window nearer
 *     (hand distance read from its apparent size in the image)
 * If the recogniser can't load, it falls back to the motion-only swipe detector.
 * Frames are processed in the page and never uploaded.
 */
export interface HandHandlers {
  onSwipe: (dir: 1 | -1) => void;
  onFist: () => void;
  onLevel?: (level: number) => void;
  onMode?: (mode: "pose" | "motion") => void;
  /** head position in viewer space, -1..1 (x: right, y: down), from face detection */
  onHead?: (x: number, y: number) => void;
  /** ✌️ moving vertically: delta in environment level (+ = more environment) */
  onAmbience?: (phase: "start" | "move" | "end", delta: number) => void;
  /** two-hand pinch: ratio of current to starting distance between the hands */
  onZoom?: (phase: "start" | "move" | "end", ratio: number) => void;
  /** number of hands in view: while > 0 the page should stop steering by the head */
  onHands?: (count: number) => void;
}

type Point = { x: number; y: number };
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
/** thumb tip close to index tip, relative to hand size */
function pinchOf(hand: Point[]) {
  const size = dist(hand[0], hand[9]) || 1;
  const on = dist(hand[4], hand[8]) < size * 0.38;
  return { on, at: { x: (hand[4].x + hand[8].x) / 2, y: (hand[4].y + hand[8].y) / 2 } };
}

const MODEL =
  "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task";
const FACE_MODEL =
  "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite";
const WINDOW_MS = 520; // a natural sweep, not a flick
const MIN_TRAVEL = 0.2; // a fifth of the camera's width
const FIST_FRAMES = 5; // ~170 ms held, so a passing motion doesn't trigger it
const FIST_SCORE = 0.5;
const COOLDOWN_MS = 1000;
// labels the recogniser often reports for a moving open hand (motion blur): don't break a swipe
const SWEEP_OK = new Set(["Open_Palm", "None", "Pointing_Up", "Thumb_Up", "Thumb_Down", "ILoveYou"]);

type Recognizer = {
  recognizeForVideo: (
    video: HTMLVideoElement,
    ts: number,
  ) => { gestures: { categoryName: string; score: number }[][]; landmarks: { x: number; y: number }[][] };
  close: () => void;
};
type FaceFinder = {
  detectForVideo: (
    video: HTMLVideoElement,
    ts: number,
  ) => { detections: { boundingBox?: { originX: number; originY: number; width: number; height: number } }[] };
  close: () => void;
};

async function createModels(): Promise<{ rec: Recognizer | null; face: FaceFinder | null }> {
  let rec: Recognizer | null = null;
  let face: FaceFinder | null = null;
  try {
    const { FilesetResolver, GestureRecognizer, FaceDetector } = await import("@mediapipe/tasks-vision");
    const files = await FilesetResolver.forVisionTasks("/mediapipe");
    for (const delegate of ["GPU", "CPU"] as const) {
      try {
        rec = (await GestureRecognizer.createFromOptions(files, {
          baseOptions: { modelAssetPath: MODEL, delegate },
          runningMode: "VIDEO",
          numHands: 2,
        })) as unknown as Recognizer;
        break;
      } catch {
        /* try the next delegate */
      }
    }
    try {
      face = (await FaceDetector.createFromOptions(files, {
        baseOptions: { modelAssetPath: FACE_MODEL, delegate: "GPU" },
        runningMode: "VIDEO",
      })) as unknown as FaceFinder;
    } catch {
      /* parallax falls back to pointer / tilt */
    }
  } catch {
    /* fall through to motion detection */
  }
  return { rec, face };
}

export async function startHandTracker(video: HTMLVideoElement, h: HandHandlers): Promise<() => void> {
  const { rec, face } = await createModels();
  if (!rec) {
    face?.close();
    h.onMode?.("motion");
    return startHandSwipe(video, { onSwipe: h.onSwipe, onLevel: h.onLevel });
  }
  h.onMode?.("pose");

  const track: { t: number; x: number; rx: number; y: number; fx: number | null }[] = [];
  let fistRun = 0;
  let armed = true; // the hand must open again before another fist counts
  let coolUntil = 0;
  let last = 0;
  let frame = 0;
  let alive = true;
  let tick = 0;
  let faceX: number | null = null; // latest face centre in image space, to cancel body sway
  let faceAt = 0;
  let handsSeen = -1;
  let zoom: { d0: number } | null = null;
  let vy: number | null = null;
  // one-hand push/pull: baseline hand size + position; "active" once it clearly changes size
  let push: { s0: number; x0: number; y0: number; at: number; active: boolean } | null = null;
  const endPush = () => {
    if (push?.active) h.onZoom?.("end", 1);
    push = null;
  };
  const endZoom = () => {
    if (!zoom) return;
    zoom = null;
    h.onZoom?.("end", 1);
  };
  const endAmbience = () => {
    if (vy === null) return;
    vy = null;
    h.onAmbience?.("end", 0);
  };

  const loop = (now: number) => {
    if (!alive) return;
    frame = requestAnimationFrame(loop);
    if (now - last < 33 || video.readyState < 2) return;
    last = now;
    // head position for parallax, every other frame
    if (face && (tick++ & 1) === 0) {
      try {
        const box = face.detectForVideo(video, now).detections[0]?.boundingBox;
        if (box && video.videoWidth) {
          const cx = (box.originX + box.width / 2) / video.videoWidth;
          const cy = (box.originY + box.height / 2) / video.videoHeight;
          faceX = cx;
          faceAt = now;
          // the camera image isn't mirrored: the viewer's right is the image's left
          h.onHead?.(-(cx * 2 - 1), cy * 2 - 1);
        }
      } catch {
        /* skip frame */
      }
    }
    let result: ReturnType<Recognizer["recognizeForVideo"]>;
    try {
      result = rec.recognizeForVideo(video, now);
    } catch {
      return;
    }
    const hands = result.landmarks;
    const hand = hands[0];
    const gesture = result.gestures[0]?.[0];
    if (hands.length !== handsSeen) {
      handsSeen = hands.length;
      h.onHands?.(hands.length);
    }
    if (!hand) {
      h.onLevel?.(0);
      track.length = 0;
      fistRun = 0;
      armed = true;
      endZoom();
      endAmbience();
      endPush();
      return;
    }
    h.onLevel?.(0.25 + (gesture?.score ?? 0) * 0.75);

    // two hands: only the pinch-zoom is listened for, so nothing else fires by accident
    if (hands.length >= 2) {
      endAmbience();
      endPush();
      track.length = 0;
      fistRun = 0;
      const a = pinchOf(hands[0]);
      const b = pinchOf(hands[1]);
      if (a.on && b.on) {
        const d = dist(a.at, b.at);
        if (!zoom) {
          zoom = { d0: Math.max(d, 0.05) };
          h.onZoom?.("start", 1);
        } else {
          h.onZoom?.("move", d / zoom.d0);
        }
      } else {
        endZoom();
      }
      return;
    }
    endZoom();

    // two fingers up/down: environment level
    if (gesture?.categoryName === "Victory" && gesture.score > 0.6) {
      endPush();
      track.length = 0;
      fistRun = 0;
      const y = (hand[8].y + hand[12].y) / 2;
      if (vy === null) h.onAmbience?.("start", 0);
      else h.onAmbience?.("move", -(y - vy) * 2.4); // finger moving down (y grows) lowers it
      vy = y;
      return;
    }
    endAmbience();

    const fist = gesture?.categoryName === "Closed_Fist" && gesture.score > FIST_SCORE;
    if (fist) {
      endPush();
      fistRun++;
      track.length = 0;
      if (armed && fistRun >= FIST_FRAMES && now > coolUntil) {
        h.onFist();
        armed = false;
        coolUntil = now + COOLDOWN_MS;
      }
      return;
    }
    fistRun = 0;
    if (gesture?.categoryName === "Open_Palm" || gesture?.categoryName === "None") armed = true;
    // a sweep survives the odd mislabelled frame (blur makes an open hand read as "pointing");
    // only deliberate shapes (fist, ✌️, pinch — handled above) stop it
    if (gesture && !SWEEP_OK.has(gesture.categoryName)) {
      track.length = 0;
      endPush();
      return;
    }

    // open hand toward / away from the camera: its size in the image grows / shrinks.
    // Only counts while the hand stays roughly in place, so a sideways swipe never triggers it.
    if (gesture?.categoryName === "Open_Palm") {
      const size = dist(hand[0], hand[9]);
      const c = hand[9];
      if (!push) push = { s0: size, x0: c.x, y0: c.y, at: now, active: false };
      const drift = Math.hypot(c.x - push.x0, c.y - push.y0);
      const change = size / push.s0;
      if (!push.active) {
        // a sweep in progress is never a push
        const sweeping = track.length >= 2 && Math.abs(track[track.length - 1].x - track[0].x) > 0.06;
        if (sweeping || drift > 0.1 || now - push.at > 900) {
          // moved sideways or nothing happened for a while: take a fresh baseline
          push = { s0: size, x0: c.x, y0: c.y, at: now, active: false };
        } else if (Math.abs(change - 1) > 0.14) {
          push.active = true;
          track.length = 0;
          h.onZoom?.("start", 1);
        }
      }
      if (push.active) {
        // hand closer (bigger) → ratio < 1 → window farther; hand away → nearer
        h.onZoom?.("move", Math.pow(push.s0 / size, 1.4));
        return;
      }
    } else {
      endPush();
    }

    // palm centre (middle-finger knuckle) drives the swipe, measured against the face so that
    // leaning or swaying the whole body cancels out and only the hand's own sweep counts
    // smoothed (the landmarks jitter frame to frame); the face is stored per sample and only
    // subtracted when it was seen at both ends, so a face appearing/disappearing can't fake a sweep
    const palm = hand[9] ?? hand[0];
    const prev = track[track.length - 1];
    const px = prev ? prev.rx * 0.4 + palm.x * 0.6 : palm.x;
    const py = prev ? prev.y * 0.4 + palm.y * 0.6 : palm.y;
    const fx = faceX !== null && now - faceAt < 300 ? faceX : null;
    track.push({ t: now, x: px, rx: px, y: py, fx });
    while (track.length && now - track[0].t > WINDOW_MS) track.shift();
    if (now > coolUntil && track.length >= 4) {
      const a = track[0];
      const b = track[track.length - 1];
      const body = a.fx !== null && b.fx !== null ? b.fx - a.fx : 0;
      const dx = b.rx - a.rx - body;
      const dy = b.y - a.y;
      // mostly horizontal, far enough, and moving the same way most of the time (not a wobble)
      let same = 0;
      for (let k = 1; k < track.length; k++) if (Math.sign(track[k].rx - track[k - 1].rx) === Math.sign(dx)) same++;
      const steady = same >= (track.length - 1) * 0.6;
      if (Math.abs(dx) > MIN_TRAVEL && Math.abs(dy) < Math.abs(dx) * 0.6 && steady) {
        // the camera image isn't mirrored: a hand travelling right → left (viewer's view)
        // increases x in the image → next video; left → right → previous
        h.onSwipe(dx > 0 ? 1 : -1);
        coolUntil = now + 800;
        track.length = 0;
      }
    }
  };
  frame = requestAnimationFrame(loop);

  return () => {
    alive = false;
    cancelAnimationFrame(frame);
    rec.close();
    face?.close();
  };
}
