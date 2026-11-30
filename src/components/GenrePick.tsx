import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { INTEREST_CATEGORIES, saveInterests } from "../interests";
import { Logo } from "./Logo";

/*
 * Fullscreen genre pick after the 3-step welcome. Bubbles drift slowly; the one under the pointer
 * (or with keyboard focus) holds still and tilts toward the cursor, and bubbles near the cursor slow
 * down, so a target never runs away. Bubbles always stay above the copy and buttons (bounds measured
 * from the copy block). A three.js layer behind them draws an aura outside every picked bubble and a
 * ripple on each tap. Continue plays the way in (MERGE_MS): the bubbles fly together in the middle,
 * a storm of their blurred colours fills the screen, the logo appears, the colours fade to dark and
 * the preloader takes over from the same logo. It also seeds the home Categories filter. Labels
 * only — no video counts.
 */

type Orb = {
  slug: string;
  label: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
};

// one aura colour per genre (same order as INTEREST_CATEGORIES)
const AURA = ["#ff9a4d", "#5fe0a0", "#6fb4ff", "#ff5fa8", "#ffd34d", "#b38bff", "#4de3ff", "#ff7a6b", "#c6f25f"];
const N = INTEREST_CATEGORIES.length;
// the way in after Continue: bubbles merge (0–30%), colour storm (15–80%), logo (from 57%), fade to dark (78–100%)
const MERGE_MS = 3000;

const AURA_FRAG = /* glsl */ `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec4 uOrbs[${N}];   // x, y, radius (device px, y down), picked 0..1
uniform float uTap[${N}];   // seconds since the last tap (large = none)
uniform vec3 uColor[${N}];
uniform float uMerge;      // 0 = picking, 0..1 = the way in
uniform vec2 uCenter;      // device px, y down
void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec3 col = vec3(0.0);
  float alpha = 0.0;
  float grow = smoothstep(0.15, 0.6, uMerge);
  float fade = 1.0 - smoothstep(0.78, 1.0, uMerge);
  // as the storm takes over, the per-bubble auras give way
  float auraKeep = 1.0 - grow;
  for (int i = 0; i < ${N}; i++) {
    vec4 o = uOrbs[i];
    float r = o.z;
    if (r <= 0.0) continue;
    vec2 q = p - o.xy;
    float d = length(q);
    float ang = atan(q.y, q.x);
    float fi = float(i);
    // the aura: only outside the bubble, wavering around its edge and breathing
    float waver = 0.78 + 0.22 * sin(ang * 5.0 + uTime * 1.7 + fi) * sin(ang * 3.0 - uTime * 1.2 + fi * 2.0);
    float breathe = 0.9 + 0.1 * sin(uTime * 2.2 + fi);
    float outside = max(d - r, 0.0);
    float aura = o.w * exp(-outside / (r * 0.42 * waver * breathe)) * smoothstep(r * 0.96, r * 1.02, d);
    // the tap: a ring that leaves the edge and fades
    float age = uTap[i];
    float ring = 0.0;
    if (age < 1.1) {
      float rr = r + age * r * 1.5;
      float w = r * (0.06 + age * 0.1);
      ring = exp(-pow((d - rr) / w, 2.0)) * (1.0 - age / 1.1);
    }
    float a = (aura * 0.75 + ring * 0.85) * auraKeep;
    col += uColor[i] * a;
    alpha += a;
  }
  // the storm: one blurred blob per colour, orbiting the centre fast inside a swirl that grows to
  // fill the screen; picked genres weigh more (none picked: all colours share it)
  if (uMerge > 0.0) {
    float R = grow * max(uRes.x, uRes.y) * 0.6 + 1.0;
    float tt = uTime * 2.8;
    vec2 q = p - uCenter;
    float swirl = 2.2 * exp(-length(q) / R) * sin(tt * 0.35 + 1.0);
    float cs = cos(swirl);
    float sn = sin(swirl);
    q = vec2(q.x * cs - q.y * sn, q.x * sn + q.y * cs);
    vec3 storm = vec3(0.0);
    float sa = 0.0;
    for (int i = 0; i < ${N}; i++) {
      float fi = float(i);
      vec2 c = vec2(cos(tt * (0.7 + 0.13 * fi) + fi * 1.7), sin(tt * (0.9 + 0.11 * fi) + fi * 2.3)) * R * 0.36;
      float rad = R * (0.42 + 0.12 * sin(tt * 1.3 + fi));
      float g = exp(-pow(length(q - c) / rad, 2.0));
      float wgt = max(uOrbs[i].w, 0.35);
      storm += uColor[i] * g * wgt;
      sa += g * wgt;
    }
    float k = grow * fade;
    col += storm * 1.2 * k;
    alpha += clamp(sa, 0.0, 1.0) * k;
  }
  alpha = clamp(alpha, 0.0, 1.0);
  gl_FragColor = vec4(min(col, vec3(1.0)), alpha);
}
`;
const AURA_VERT = /* glsl */ `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;

function hexToRgb(hex: string) {
  const n = Number.parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function seedOrbs(w: number, h: number): Orb[] {
  const n = INTEREST_CATEGORIES.length;
  return INTEREST_CATEGORIES.map((c, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const ring = 0.28 + (i % 3) * 0.07;
    return {
      slug: c.slug,
      label: c.label,
      x: 0.5 + Math.cos(a) * ring + (i % 2 ? 0.02 : -0.015),
      y: 0.48 + Math.sin(a) * ring * 0.85,
      vx: (Math.random() - 0.5) * 0.00035,
      vy: (Math.random() - 0.5) * 0.00035,
      r: 0.055 + (i % 4) * 0.012,
      phase: Math.random() * Math.PI * 2,
    };
  }).map((o) => ({
    ...o,
    x: Math.min(0.88, Math.max(0.12, o.x)),
    y: Math.min(0.78, Math.max(0.18, o.y)),
    // keep radius relative to the shorter viewport side later
    r: o.r * Math.min(w, h),
  }));
}

export function GenrePick({ onDone }: { onDone: (slugs: string[]) => void }) {
  const stage = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const orbs = useRef<Orb[]>([]);
  const nodes = useRef<Map<string, HTMLButtonElement>>(new Map());
  const pointer = useRef({ x: 0.5, y: 0.5, on: false });
  // the bubble being aimed at (pointer over it, or keyboard focus): it holds still
  const held = useRef<string | null>(null);
  // where bubble centres may go (px in the stage): never over the copy and buttons below
  const bounds = useRef({ top: 0, bottom: 0, left: 0, right: 0, cx: 0.5, cy: 0.5 });
  // last tap per bubble (performance.now ms), for the aura ripple
  const taps = useRef<Map<string, number>>(new Map());
  const pickedRef = useRef<string[]>([]);
  // Continue pressed: the way-in sequence is running (start time, ms)
  const [merging, setMerging] = useState(false);
  const mergeAt = useRef<number | null>(null);
  useEffect(() => {
    pickedRef.current = picked;
  }, [picked]);
  const primary = useRef<HTMLButtonElement>(null);

  // keep a bubble whole inside the free area (centre at least one radius from every edge)
  const keepIn = (o: Orb, w: number, h: number) => {
    const b = bounds.current;
    const minX = b.left + o.r;
    const maxX = Math.max(minX, b.right - o.r);
    const minY = b.top + o.r;
    const maxY = Math.max(minY, b.bottom - o.r);
    o.x = Math.min(maxX, Math.max(minX, o.x * w)) / w;
    o.y = Math.min(maxY, Math.max(minY, o.y * h)) / h;
  };

  // the aura: a transparent three.js layer behind the bubbles (loaded on demand)
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    let dead = false;
    let stop = () => {};
    void (async () => {
      const THREE = await import("three");
      if (dead) return;
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false });
      } catch {
        return; // no WebGL: the bubbles still work, just without the aura
      }
      const canvas = renderer.domElement;
      canvas.className = "genres-aura";
      canvas.setAttribute("aria-hidden", "true");
      el.prepend(canvas);
      renderer.setClearColor(0x000000, 0);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      renderer.setPixelRatio(dpr);
      const orbData = new Float32Array(N * 4);
      const tapData = new Float32Array(N).fill(99);
      const colorData = new Float32Array(AURA.flatMap((c) => hexToRgb(c)));
      const uniforms = {
        uRes: { value: new THREE.Vector2(1, 1) },
        uTime: { value: 0 },
        uOrbs: { value: orbData },
        uTap: { value: tapData },
        uColor: { value: colorData },
        uMerge: { value: 0 },
        uCenter: { value: new THREE.Vector2(0, 0) },
      };
      const material = new THREE.ShaderMaterial({ uniforms, vertexShader: AURA_VERT, fragmentShader: AURA_FRAG, transparent: true, depthWrite: false });
      const geometry = new THREE.PlaneGeometry(2, 2);
      const scene = new THREE.Scene();
      scene.add(new THREE.Mesh(geometry, material));
      const camera = new THREE.Camera();
      const fit = () => {
        const { width: w, height: h } = el.getBoundingClientRect();
        renderer.setSize(w, h, true);
        (uniforms.uRes.value as InstanceType<typeof THREE.Vector2>).set(w * dpr, h * dpr);
      };
      fit();
      const ro = new ResizeObserver(fit);
      ro.observe(el);
      const glow = new Map<string, number>(); // eased picked 0..1
      const t0 = performance.now();
      let frame = 0;
      const draw = (now: number) => {
        frame = requestAnimationFrame(draw);
        const { width: w, height: h } = el.getBoundingClientRect();
        uniforms.uTime.value = still ? 0 : (now - t0) / 1000;
        const m = mergeAt.current == null ? 0 : Math.min(1, Math.max(0.0001, (now - mergeAt.current) / MERGE_MS));
        uniforms.uMerge.value = m;
        (uniforms.uCenter.value as InstanceType<typeof THREE.Vector2>).set((w / 2) * dpr, (h / 2) * dpr);
        INTEREST_CATEGORIES.forEach((c, i) => {
          const o = orbs.current.find((x) => x.slug === c.slug);
          const target = pickedRef.current.includes(c.slug) ? 1 : 0;
          const g = still ? target : (glow.get(c.slug) ?? 0) + (target - (glow.get(c.slug) ?? 0)) * 0.08;
          glow.set(c.slug, g);
          if (!o) {
            orbData[i * 4 + 2] = 0;
            return;
          }
          // the bubble grows a little on hover (CSS scale): follow its rendered size
          const node = nodes.current.get(c.slug);
          const r = node ? node.getBoundingClientRect().width / 2 : o.r;
          orbData[i * 4] = o.x * w * dpr;
          orbData[i * 4 + 1] = o.y * h * dpr;
          orbData[i * 4 + 2] = r * dpr;
          orbData[i * 4 + 3] = g;
          const tapped = taps.current.get(c.slug);
          tapData[i] = tapped == null || still ? 99 : (now - tapped) / 1000;
        });
        renderer.render(scene, camera);
      };
      frame = requestAnimationFrame(draw);
      stop = () => {
        cancelAnimationFrame(frame);
        ro.disconnect();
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
  }, [still]);

  useEffect(() => {
    primary.current?.focus({ preventScroll: true });
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const copy = el.parentElement?.querySelector<HTMLElement>(".genres-copy");
    const layout = () => {
      const rect = el.getBoundingClientRect();
      const { width: w, height: h } = rect;
      if (w < 1 || h < 1) return;
      // the copy block's top edge, in stage px: bubbles stay above it with a margin
      const copyTop = copy ? copy.getBoundingClientRect().top - rect.top : h * 0.7;
      // the cluster sits in the middle of the free band above the copy: a compact ring (radius from
      // the band, at most 340px), and side limits a little wider than it, never the screen edges
      const top = 24;
      const bottom = copyTop - 28;
      const midY = (top + bottom) / 2;
      const R = Math.max(90, Math.min(340, (bottom - top) * 0.36, w * 0.3));
      const half = Math.min(w / 2 - 16, R * 1.7);
      bounds.current = { top, bottom, left: w / 2 - half, right: w / 2 + half, cx: 0.5, cy: midY / h };
      orbs.current = seedOrbs(w, h);
      const n = orbs.current.length;
      orbs.current.forEach((o, i) => {
        const node = nodes.current.get(o.slug);
        if (!node) return;
        node.style.setProperty("--d", `${o.r * 2}px`);
        // the rendered size wins (phones force a smaller bubble in CSS)
        o.r = node.offsetWidth / 2 || o.r;
        // seed on the ring, alternating a little in and out so it reads as a cluster, not a circle
        const a = (i / n) * Math.PI * 2 - Math.PI / 2;
        const k = 0.78 + (i % 3) * 0.16;
        o.x = (w / 2 + Math.cos(a) * R * k * 1.25) / w;
        o.y = (midY + Math.sin(a) * R * k) / h;
        keepIn(o, w, h);
        node.style.setProperty("--x", `${o.x * 100}%`);
        node.style.setProperty("--y", `${o.y * 100}%`);
      });
    };
    layout();
    const ro = new ResizeObserver(layout);
    ro.observe(el);
    if (copy) ro.observe(copy);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (still) return;
    const el = stage.current;
    if (!el) return;
    let frame = 0;
    let t0 = performance.now();
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(32, now - t0) / 16.67;
      t0 = now;
      const { width: w, height: h } = el.getBoundingClientRect();
      if (w < 1 || h < 1) return;
      const px = pointer.current.x;
      const py = pointer.current.y;
      const live = pointer.current.on;

      if (mergeAt.current != null) {
        for (const o of orbs.current) {
          o.x += (0.5 - o.x) * 0.09 * dt;
          o.y += (0.5 - o.y) * 0.09 * dt;
          const node = nodes.current.get(o.slug);
          node?.style.setProperty("--x", `${o.x * 100}%`);
          node?.style.setProperty("--y", `${o.y * 100}%`);
          node?.style.setProperty("--lean-x", "0deg");
          node?.style.setProperty("--lean-y", "0deg");
        }
        return;
      }
      for (const o of orbs.current) {
        const node = nodes.current.get(o.slug);
        const isHeld = held.current === o.slug;
        if (isHeld) {
          // the target holds still under the cursor and tilts toward it
          o.vx = 0;
          o.vy = 0;
          if (node) {
            const nx = live ? Math.max(-1, Math.min(1, ((px - o.x) * w) / o.r)) : 0;
            const ny = live ? Math.max(-1, Math.min(1, ((py - o.y) * h) / o.r)) : 0;
            node.style.setProperty("--lean-x", `${(nx * 10).toFixed(2)}deg`);
            node.style.setProperty("--lean-y", `${(ny * -10).toFixed(2)}deg`);
          }
          continue;
        }
        o.phase += 0.012 * dt;
        // soft drift, with a gentle pull back toward the middle so the cluster stays together
        o.vx += Math.sin(o.phase) * 0.00002 * dt;
        o.vy += Math.cos(o.phase * 0.9) * 0.00002 * dt;
        o.vx += (bounds.current.cx - o.x) * 0.00012 * dt;
        o.vy += (bounds.current.cy - o.y) * 0.00012 * dt;
        // near the cursor, slow down (never flee): easier to catch
        let damp = 0.92;
        if (live) {
          const dist = Math.hypot((o.x - px) * w, (o.y - py) * h);
          const reach = o.r + 120;
          if (dist < reach) damp = 0.92 - ((reach - dist) / reach) * 0.4;
        }
        // keep bubbles apart; when one is held, the others make room around it
        for (const other of orbs.current) {
          if (other === o) continue;
          const dx = (o.x - other.x) * w;
          const dy = (o.y - other.y) * h;
          const dist = Math.hypot(dx, dy) || 1;
          const min = o.r + other.r + 14;
          if (dist < min) {
            const push = ((min - dist) / min) * (held.current === other.slug ? 0.0018 : 0.0009) * dt;
            o.vx += (dx / dist) * push;
            o.vy += (dy / dist) * push;
          }
        }
        o.vx *= damp;
        o.vy *= damp;
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        keepIn(o, w, h);

        if (!node) continue;
        node.style.setProperty("--x", `${o.x * 100}%`);
        node.style.setProperty("--y", `${o.y * 100}%`);
        node.style.setProperty("--lean-x", "0deg");
        node.style.setProperty("--lean-y", "0deg");
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [still]);

  const onMove = (e: ReactPointerEvent) => {
    const el = stage.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    pointer.current = {
      x: (e.clientX - r.left) / r.width,
      y: (e.clientY - r.top) / r.height,
      on: true,
    };
    el.style.setProperty("--mx", `${pointer.current.x * 100}%`);
    el.style.setProperty("--my", `${pointer.current.y * 100}%`);
  };

  const toggle = (slug: string) => {
    taps.current.set(slug, performance.now());
    setPicked((cur) => (cur.includes(slug) ? cur.filter((x) => x !== slug) : [...cur, slug]));
  };

  const finish = (slugs: string[]) => {
    if (mergeAt.current != null) return;
    saveInterests(slugs);
    if (still) {
      onDone(slugs);
      return;
    }
    held.current = null;
    mergeAt.current = performance.now();
    setMerging(true);
    window.setTimeout(() => onDone(slugs), MERGE_MS);
  };

  return (
    <div className={merging ? "genres is-merging" : "genres"} role="dialog" aria-modal="true" aria-labelledby="genres-title" aria-busy={merging}>
      {/* the way in: the logo appears over the colour storm, where the preloader will show it */}
      <div className="genres-logo" aria-hidden="true">
        <Logo className="genres-logo-mark" />
      </div>
      <div
        ref={stage}
        className={still ? "genres-stage is-still" : "genres-stage"}
        onPointerMove={onMove}
        onPointerLeave={() => {
          pointer.current.on = false;
        }}
      >
        <span className="genres-glow" aria-hidden="true" />
        <span className="genres-grain" aria-hidden="true" />
        {INTEREST_CATEGORIES.map((c, i) => {
          const on = picked.includes(c.slug);
          return (
            <button
              key={c.slug}
              type="button"
              ref={(node) => {
                if (node) nodes.current.set(c.slug, node);
                else nodes.current.delete(c.slug);
              }}
              aria-pressed={on}
              className={on ? "genres-orb is-on" : "genres-orb"}
              style={{ "--i": i } as CSSProperties}
              onClick={() => toggle(c.slug)}
              onPointerEnter={() => (held.current = c.slug)}
              onPointerLeave={() => held.current === c.slug && (held.current = null)}
              onFocus={() => (held.current = c.slug)}
              onBlur={() => held.current === c.slug && (held.current = null)}
            >
              <span className="genres-orb-ring" aria-hidden="true" />
              <strong>{c.label}</strong>
            </button>
          );
        })}
      </div>

      <div className="genres-copy">
        <p className="genres-kicker">Your feed</p>
        <h2 id="genres-title">What do you want to feel?</h2>
        <p className="genres-text">Tap a few moods. Your home feed opens with them — change anytime from Categories.</p>
      </div>

      <div className="genres-foot">
        <button type="button" className="welcome-btn" onClick={() => finish([])}>
          Skip
        </button>
        <button
          type="button"
          ref={primary}
          className="welcome-btn is-primary"
          onClick={() => finish(picked)}
        >
          {picked.length ? `Continue with ${picked.length}` : "Continue"}
        </button>
      </div>
    </div>
  );
}
