import { useEffect, useRef, useState } from "react";
import { panoUrl, videoUrl, type Immersive } from "../immersive";

/*
 * The 360° viewer: an equirectangular panorama (or video) on the inside of a sphere, looked at from
 * its centre with three.js. Drag to look around (with a little inertia), wheel or pinch to zoom,
 * the phone's motion sensors to look by turning (iOS asks first, from the Motion button), a slow
 * drift when nobody touches it, and a compass showing where you face. Reduced motion: no drift,
 * no inertia. With `screen`, a flat video plays on a big curved screen in front of you, inside the
 * panorama (VR mode for videos that aren't 360°).
 *
 * Direction maths: with the sphere turned inside out (scale x -1), the image's column u is seen in
 * direction (cos 2πu, 0, sin 2πu), and the screen's right is towards larger u — so the view angle
 * `lon` = 2π·u, and dragging right lowers it (the picture follows the finger).
 */

const FOV = 75;
const FOV_MIN = 35;
const FOV_MAX = 95;
const LAT_MAX = 85; // degrees up or down
const IDLE_MS = 2500; // after this long untouched, the view starts to drift

type Props = {
  source: Immersive;
  className?: string;
  /** a slow turn when untouched (off with reduced motion) */
  drift?: boolean;
  /** a flat video on a curved screen in front of you: its cover first, then the clip (same origin) */
  screen?: { image: string; video?: string };
  /** the 360° video to play, when a quality was chosen (else the one for this screen) */
  video?: string;
};

type Orientation = { alpha: number | null; beta: number | null };
type MotionPermission = { requestPermission?: () => Promise<"granted" | "denied"> };

export function Viewer360({ source, className, drift = true, screen, video: chosen }: Props) {
  // the screen's two sources, as plain values (the effect rebuilds only when they change)
  const screenImage = screen?.image;
  const screenClip = screen?.video;
  const mountRef = useRef<HTMLDivElement>(null);
  const compassRef = useRef<HTMLSpanElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [touched, setTouched] = useState(false);
  // iOS only offers motion after a tap; elsewhere it just works when the device has it
  const [motion, setMotion] = useState<"off" | "ask" | "on">(() => {
    if (typeof window === "undefined" || !("DeviceOrientationEvent" in window)) return "off";
    if (!window.matchMedia("(pointer: coarse)").matches) return "off";
    const perm = (window.DeviceOrientationEvent as unknown as MotionPermission).requestPermission;
    return typeof perm === "function" ? "ask" : "on";
  });
  const motionRef = useRef(motion);
  useEffect(() => {
    motionRef.current = motion;
  }, [motion]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let dead = false;
    let stop = () => {};
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    void (async () => {
      const THREE = await import("three");
      if (dead) return;
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      } catch {
        setState("failed");
        return;
      }
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.setClearColor(0x0b0b0c, 1);
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      const canvas = renderer.domElement;
      canvas.className = "v360-canvas";
      mount.prepend(canvas);

      // videos drawn by WebGL still live on the page (hidden): browsers may pause a muted video they
      // think nobody sees, and some only start playback after a user gesture — so each video is kept
      // here, asked to play again once it can, and on the first touch of the viewer if still paused
      const videos: HTMLVideoElement[] = [];
      const makeVideo = (src: string) => {
        const el = document.createElement("video");
        el.className = "v360-source";
        el.muted = true;
        el.defaultMuted = true;
        el.loop = true;
        el.playsInline = true;
        el.preload = "auto";
        el.setAttribute("muted", "");
        el.setAttribute("playsinline", "");
        el.setAttribute("aria-hidden", "true");
        el.src = src;
        mount.appendChild(el);
        const kick = () => {
          if (el.paused) void el.play().catch(() => {});
        };
        el.addEventListener("canplay", kick);
        el.addEventListener("loadeddata", kick);
        videos.push(el);
        kick();
        return el;
      };
      const kickAll = () => videos.forEach((el) => el.paused && void el.play().catch(() => {}));
      mount.addEventListener("pointerdown", kickAll);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
      const half = source.projection === "180";
      // 360: the whole sphere; 180: the front half, centred on the focus
      const geometry = half
        ? new THREE.SphereGeometry(50, 64, 48, Math.PI * 2 * source.focus - Math.PI / 2, Math.PI)
        : new THREE.SphereGeometry(50, 96, 64);
      geometry.scale(-1, 1, 1);
      const material = new THREE.MeshBasicMaterial({});
      const mesh = new THREE.Mesh(geometry, material);
      scene.add(mesh);

      // the screen: an 84° arc of a cylinder, 9 units away, 16:9, centred on the focus. The geometry is
      // mirrored (scale x -1) so the picture reads the right way round from the inside; in those
      // mirrored angles, a direction lon sits at θ = lon − π/2
      const ARC = (84 * Math.PI) / 180;
      const R = 9;
      let screenGeo: InstanceType<typeof THREE.CylinderGeometry> | null = null;
      let screenMat: InstanceType<typeof THREE.MeshBasicMaterial> | null = null;
      let screenTex: InstanceType<typeof THREE.Texture> | null = null;
      let screenVideo: HTMLVideoElement | null = null;
      if (screenImage) {
        const centre = Math.PI * 2 * source.focus - Math.PI / 2;
        screenGeo = new THREE.CylinderGeometry(R, R, (R * ARC * 9) / 16, 64, 1, true, centre - ARC / 2, ARC);
        screenGeo.scale(-1, 1, 1);
        screenMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
        scene.add(new THREE.Mesh(screenGeo, screenMat));
        const show = (tex: InstanceType<typeof THREE.Texture>) => {
          if (dead || !screenMat) return tex.dispose();
          tex.colorSpace = THREE.SRGBColorSpace;
          screenTex?.dispose();
          screenTex = tex;
          screenMat.map = tex;
          (screenMat as unknown as { needsUpdate: boolean }).needsUpdate = true;
          dirty = true;
        };
        new THREE.TextureLoader().load(screenImage, (tex) => {
          if (!screenVideo || screenVideo.readyState < 2) show(tex);
          else tex.dispose();
        });
        if (screenClip && !still) {
          screenVideo = makeVideo(screenClip);
          screenVideo.addEventListener("playing", () => show(new THREE.VideoTexture(screenVideo!)), { once: true });
        }
      }

      // the picture: the still panorama straight away, then the 360° video (when there is one) takes
      // over as soon as it plays; reduced motion keeps the still
      let video: HTMLVideoElement | null = null;
      let texture: InstanceType<typeof THREE.Texture> | null = null;
      let playing = false;
      const ready = (t: InstanceType<typeof THREE.Texture>) => {
        if (dead) {
          t.dispose();
          return;
        }
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = renderer.capabilities.getMaxAnisotropy();
        texture?.dispose();
        texture = t;
        material.map = t;
        (material as unknown as { needsUpdate: boolean }).needsUpdate = true;
        dirty = true;
        setState("ready");
      };
      new THREE.TextureLoader().load(
        panoUrl(source),
        (t) => (playing ? t.dispose() : ready(t)),
        undefined,
        () => !dead && !source.video && setState("failed"),
      );
      const clip = chosen ?? videoUrl(source);
      if (clip && !still) {
        video = makeVideo(clip);
        video.addEventListener(
          "playing",
          () => {
            playing = true;
            ready(new THREE.VideoTexture(video!));
          },
          { once: true },
        );
      }

      // the view
      const start = Math.PI * 2 * source.focus;
      let lon = start;
      let lat = 0;
      let vLon = 0;
      let vLat = 0;
      let dirty = true;
      let lastTouch = performance.now();

      const fit = () => {
        const w = mount.clientWidth || 1;
        const h = mount.clientHeight || 1;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        dirty = true;
      };
      fit();
      const ro = new ResizeObserver(fit);
      ro.observe(mount);

      // drag + pinch (pointer events), with inertia on release
      const pointers = new Map<number, { x: number; y: number }>();
      let pinch = 0;
      const perPixel = () => ((camera.fov * Math.PI) / 180) / (mount.clientHeight || 1);
      const onDown = (e: PointerEvent) => {
        canvas.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        vLon = 0;
        vLat = 0;
        lastTouch = performance.now();
        setTouched(true);
      };
      const onMove = (e: PointerEvent) => {
        const prev = pointers.get(e.pointerId);
        if (!prev) return;
        const cur = { x: e.clientX, y: e.clientY };
        pointers.set(e.pointerId, cur);
        lastTouch = performance.now();
        if (pointers.size === 2) {
          const [a, b] = [...pointers.values()];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (pinch) zoom((pinch - d) * 0.15);
          pinch = d;
          return;
        }
        const k = perPixel();
        const dLon = -(cur.x - prev.x) * k;
        const dLat = (cur.y - prev.y) * k;
        lon += dLon;
        lat = clampLat(lat + dLat);
        vLon = dLon;
        vLat = dLat;
        dirty = true;
      };
      const onUp = (e: PointerEvent) => {
        pointers.delete(e.pointerId);
        if (pointers.size < 2) pinch = 0;
        if (still) {
          vLon = 0;
          vLat = 0;
        }
      };
      const zoom = (d: number) => {
        camera.fov = Math.max(FOV_MIN, Math.min(FOV_MAX, camera.fov + d));
        camera.updateProjectionMatrix();
        dirty = true;
      };
      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        zoom(e.deltaY * 0.04);
        lastTouch = performance.now();
      };
      canvas.addEventListener("pointerdown", onDown);
      canvas.addEventListener("pointermove", onMove);
      canvas.addEventListener("pointerup", onUp);
      canvas.addEventListener("pointercancel", onUp);
      canvas.addEventListener("wheel", onWheel, { passive: false });

      // keyboard: arrows look around (the canvas is focusable)
      canvas.tabIndex = 0;
      canvas.setAttribute("aria-label", `360° view: ${source.place}. Drag or use the arrow keys to look around.`);
      const onKey = (e: KeyboardEvent) => {
        const step = 0.12;
        if (e.key === "ArrowLeft") lon -= step;
        else if (e.key === "ArrowRight") lon += step;
        else if (e.key === "ArrowUp") lat = clampLat(lat + step);
        else if (e.key === "ArrowDown") lat = clampLat(lat - step);
        else if (e.key === "+" || e.key === "=") zoom(-5);
        else if (e.key === "-") zoom(5);
        else return;
        e.preventDefault();
        e.stopPropagation();
        lastTouch = performance.now();
        dirty = true;
      };
      canvas.addEventListener("keydown", onKey);

      // phone motion: turning the phone turns the view (relative to where it was when it started)
      let base: { alpha: number; beta: number; lon: number; lat: number } | null = null;
      const onTilt = (e: Orientation) => {
        if (motionRef.current !== "on" || e.alpha == null || e.beta == null) return;
        if (!base || pointers.size) {
          base = { alpha: e.alpha, beta: e.beta, lon, lat };
          return;
        }
        const turn = (((e.alpha - base.alpha + 540) % 360) - 180) * (Math.PI / 180);
        lon = base.lon - turn;
        lat = clampLat(base.lat + (e.beta - base.beta) * (Math.PI / 180));
        lastTouch = performance.now();
        dirty = true;
      };
      window.addEventListener("deviceorientation", onTilt);

      let frame = 0;
      let t0 = performance.now();
      const loop = (now: number) => {
        frame = requestAnimationFrame(loop);
        const dt = Math.min(48, now - t0);
        t0 = now;
        if (!pointers.size && (vLon || vLat)) {
          // inertia: keep turning a little after letting go, slowing down
          lon += vLon;
          lat = clampLat(lat + vLat);
          vLon *= 0.92;
          vLat *= 0.92;
          if (Math.abs(vLon) + Math.abs(vLat) < 0.00005) vLon = vLat = 0;
          dirty = true;
        } else if (drift && !still && !pointers.size && now - lastTouch > IDLE_MS) {
          lon += 0.00005 * dt;
          lat += (0 - lat) * 0.01;
          dirty = true;
        }
        if (!dirty && !video && !screenVideo) return;
        dirty = false;
        const x = Math.cos(lat) * Math.cos(lon);
        const y = Math.sin(lat);
        const z = Math.cos(lat) * Math.sin(lon);
        camera.lookAt(x, y, z);
        renderer.render(scene, camera);
        // the compass: where you face, relative to where the view opened
        const deg = (((lon - start) * 180) / Math.PI) % 360;
        compassRef.current?.style.setProperty("--face", `${deg.toFixed(1)}deg`);
      };
      frame = requestAnimationFrame(loop);

      stop = () => {
        cancelAnimationFrame(frame);
        ro.disconnect();
        window.removeEventListener("deviceorientation", onTilt);
        canvas.removeEventListener("pointerdown", onDown);
        canvas.removeEventListener("pointermove", onMove);
        canvas.removeEventListener("pointerup", onUp);
        canvas.removeEventListener("pointercancel", onUp);
        canvas.removeEventListener("wheel", onWheel);
        canvas.removeEventListener("keydown", onKey);
        mount.removeEventListener("pointerdown", kickAll);
        for (const el of videos) {
          el.pause();
          el.removeAttribute("src");
          el.load();
          el.remove();
        }
        screenTex?.dispose();
        screenGeo?.dispose();
        screenMat?.dispose();
        texture?.dispose();
        geometry.dispose();
        material.dispose();
        renderer.dispose();
        canvas.remove();
      };
    })();

    return () => {
      dead = true;
      stop();
    };
  }, [source, drift, screenImage, screenClip, chosen]);

  const askMotion = async () => {
    const perm = (window.DeviceOrientationEvent as unknown as MotionPermission).requestPermission;
    try {
      setMotion(perm && (await perm()) !== "granted" ? "off" : "on");
    } catch {
      setMotion("off");
    }
  };

  return (
    <div ref={mountRef} className={["v360", className].filter(Boolean).join(" ")}>
      {state === "loading" ? <span className="v360-loading" aria-live="polite">Loading 360° view…</span> : null}
      {state === "failed" ? <span className="v360-loading">The 360° view couldn't load on this device.</span> : null}
      {state === "ready" && !touched ? (
        <span className="v360-hint" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V12M11 11.5v-6a1.5 1.5 0 0 1 3 0V12M14 12V7.5a1.5 1.5 0 0 1 3 0V14a6 6 0 0 1-6 6h-.6a5 5 0 0 1-4-2l-2.6-3.4a1.5 1.5 0 0 1 2.3-2L8 14" />
          </svg>
          Drag to look around
        </span>
      ) : null}
      <span className="v360-compass" ref={compassRef} aria-hidden="true">
        <i />
      </span>
      {motion === "ask" ? (
        <button type="button" className="v360-motion" onClick={() => void askMotion()}>
          Look with your phone
        </button>
      ) : null}
      <span className="v360-credit">{screen ? source.place : `360° · ${source.place}${source.credit ? ` · ${source.credit}` : ""}`}</span>
    </div>
  );
}

function clampLat(v: number) {
  const max = (LAT_MAX * Math.PI) / 180;
  return Math.max(-max, Math.min(max, v));
}
