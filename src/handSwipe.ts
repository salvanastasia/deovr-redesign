/**
 * Webcam wave detector: compares tiny greyscale frames and follows the centre of
 * the moving pixels. A fast sideways sweep fires `onSwipe`.
 * Everything runs locally on a 64×48 copy; no frame is stored or sent.
 */
export interface HandSwipeHandlers {
  /** +1 = hand moved to the viewer's left (go to next), -1 = to the right (previous) */
  onSwipe: (dir: 1 | -1) => void;
  /** 0..1 share of the frame in motion, for live feedback */
  onLevel?: (level: number) => void;
}

const W = 64;
const H = 48;
const WINDOW_MS = 450;
const MIN_TRAVEL = 0.32; // share of frame width the motion centre must cross
const COOLDOWN_MS = 900;

export function startHandSwipe(video: HTMLVideoElement, handlers: HandSwipeHandlers): () => void {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return () => {};

  let prev: Uint8ClampedArray | null = null;
  const track: { t: number; x: number }[] = [];
  let coolUntil = 0;
  let last = 0;
  let frame = 0;

  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    if (now - last < 33 || video.readyState < 2) return;
    last = now;
    ctx.drawImage(video, 0, 0, W, H);
    const rgba = ctx.getImageData(0, 0, W, H).data;
    const grey = new Uint8ClampedArray(W * H);
    for (let i = 0; i < grey.length; i++) {
      grey[i] = rgba[i * 4] * 0.3 + rgba[i * 4 + 1] * 0.59 + rgba[i * 4 + 2] * 0.11;
    }
    if (prev) {
      let moving = 0;
      let sumX = 0;
      for (let i = 0; i < grey.length; i++) {
        if (Math.abs(grey[i] - prev[i]) > 30) {
          moving++;
          sumX += i % W;
        }
      }
      const level = moving / grey.length;
      handlers.onLevel?.(level);
      // ignore tiny noise and whole-frame changes (lights, camera exposure, leaning in)
      if (level > 0.02 && level < 0.5) track.push({ t: now, x: sumX / moving / W });
      while (track.length && now - track[0].t > WINDOW_MS) track.shift();
      if (now > coolUntil && track.length >= 4) {
        const dx = track[track.length - 1].x - track[0].x;
        if (Math.abs(dx) > MIN_TRAVEL) {
          // the raw camera image is not mirrored: a hand moving to the viewer's left travels right in it
          handlers.onSwipe(dx > 0 ? 1 : -1);
          coolUntil = now + COOLDOWN_MS;
          track.length = 0;
        }
      }
    }
    prev = grey;
  };
  frame = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(frame);
}
