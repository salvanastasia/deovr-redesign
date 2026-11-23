import { useEffect, useRef } from "react";
import type { Program } from "../data";
import { posterLarge } from "../media";

/*
 * Full-bleed reel of video panels rendered with three.js.
 * One panel owns the centre of the field of view; neighbours recede, dim and blur
 * progressively as they move away (blur = mip-bias sampling, so no post-processing cost).
 * HIG: content stays centred, periphery stays calm (dim + blurred, slow spring motion),
 * transitions are smooth and predictable, reduced motion snaps without animation.
 */

const vert = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const frag = /* glsl */ `
uniform sampler2D map;
uniform float blur;
uniform float opacity;
uniform float hover;
uniform float ready;
uniform vec2 size;
uniform float radius;
varying vec2 vUv;

float roundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  vec2 p = (vUv - 0.5) * size;
  float d = roundedBox(p, size * 0.5, radius);
  float aa = fwidth(d);
  float mask = 1.0 - smoothstep(-aa, aa, d);

  // progressive blur: higher mip level + a small cross of taps to soften mip blockiness
  float lod = blur * 5.5;
  vec2 o = blur * vec2(0.014, 0.024);
  vec3 c = texture2D(map, vUv, lod).rgb * 0.4;
  c += texture2D(map, vUv + vec2(o.x, 0.0), lod).rgb * 0.15;
  c += texture2D(map, vUv - vec2(o.x, 0.0), lod).rgb * 0.15;
  c += texture2D(map, vUv + vec2(0.0, o.y), lod).rgb * 0.15;
  c += texture2D(map, vUv - vec2(0.0, o.y), lod).rgb * 0.15;

  c *= mix(1.0, 0.5, blur);       // quieter as it leaves the centre
  c *= 1.0 + hover * 0.07;        // gaze / pointer highlight
  c = mix(vec3(0.09, 0.09, 0.11), c, ready);
  gl_FragColor = vec4(c, mask * opacity);
}
`;

export interface VRReelProps {
  items: Program[];
  index: number;
  onIndex: (index: number) => void;
  onOpen: (program: Program) => void;
  /** px reserved at the top and bottom for ornaments */
  reserveTop: number;
  reserveBottom: number;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function VRReel({ items, index, onIndex, onOpen, reserveTop, reserveBottom }: VRReelProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const live = useRef({ items, index, onIndex, onOpen, reserveTop, reserveBottom });
  const fitRef = useRef<() => void>(() => {});
  useEffect(() => {
    live.current = { items, index, onIndex, onOpen, reserveTop, reserveBottom };
  });
  useEffect(() => {
    fitRef.current();
  }, [reserveTop, reserveBottom]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let dead = false;
    let cleanup = () => {};

    void (async () => {
      const THREE = await import("three");
      if (dead) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      mount.appendChild(renderer.domElement);
      renderer.domElement.setAttribute("aria-hidden", "true");

      const scene = new THREE.Scene();
      scene.background = null;
      const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
      camera.position.set(0, 0, 10);

      const loader = new THREE.TextureLoader();
      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      const geometry = new THREE.PlaneGeometry(1, 1);
      const list = live.current.items;
      const materials: InstanceType<typeof THREE.ShaderMaterial>[] = [];
      const meshes = list.map((program) => {
        const material = new THREE.ShaderMaterial({
          uniforms: {
            map: { value: null },
            blur: { value: 1 },
            opacity: { value: 0 },
            hover: { value: 0 },
            ready: { value: 0 },
            size: { value: new THREE.Vector2(16, 9) },
            radius: { value: 0.3 },
          },
          vertexShader: vert,
          fragmentShader: frag,
          transparent: true,
          depthWrite: false,
        });
        loader.load(posterLarge(program.id), (texture) => {
          if (dead) return texture.dispose();
          texture.anisotropy = maxAniso;
          material.uniforms.map.value = texture;
          material.uniforms.ready.value = 1;
        });
        materials.push(material);
        const mesh = new THREE.Mesh(geometry, material);
        mesh.userData.program = program;
        scene.add(mesh);
        return mesh;
      });

      // layout in world units, recomputed on resize
      const lay = { w: 1, h: 1, y: 0, spacing: 1, pxPerUnit: 1 };
      const fit = () => {
        const width = mount.clientWidth || window.innerWidth;
        const height = mount.clientHeight || window.innerHeight;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        const visH = 2 * 10 * Math.tan((40 / 2) * (Math.PI / 180));
        const visW = visH * camera.aspect;
        const { reserveTop: top, reserveBottom: bottom } = live.current;
        const band = Math.max(height * 0.4, height - top - bottom);
        lay.h = Math.min(visH * (band / height) * 0.96, (visW * (width < 700 ? 0.9 : 0.8)) / (16 / 9));
        lay.w = lay.h * (16 / 9);
        lay.y = (0.5 - (top + band / 2) / height) * visH;
        lay.spacing = lay.w * 1.04;
        lay.pxPerUnit = width / visW;
        materials.forEach((material, i) => {
          meshes[i].scale.set(lay.w, lay.h, 1);
          (material.uniforms.size.value as InstanceType<typeof THREE.Vector2>).set(lay.w, lay.h);
          material.uniforms.radius.value = lay.h * 0.055;
        });
      };
      fit();
      fitRef.current = fit;
      const ro = new ResizeObserver(fit);
      ro.observe(mount);

      // interaction state
      let progress = live.current.index;
      let drag = 0;
      let downX: number | null = null;
      let moved = 0;
      let hovered: unknown = null;
      const pointer = new THREE.Vector2(-9, -9);
      const ray = new THREE.Raycaster();
      let wheelAcc = 0;
      let wheelLock = 0;

      const step = (dir: number) => {
        const { index: i, items: all, onIndex: go } = live.current;
        const next = Math.max(0, Math.min(all.length - 1, i + dir));
        if (next !== i) go(next);
      };

      const onWheel = (event: WheelEvent) => {
        event.preventDefault();
        const now = performance.now();
        const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
        wheelAcc += delta;
        if (now < wheelLock) return;
        if (Math.abs(wheelAcc) > 60) {
          step(wheelAcc > 0 ? 1 : -1);
          wheelAcc = 0;
          wheelLock = now + 480; // one panel per gesture: no runaway scrolling
        }
      };
      const toPointer = (event: PointerEvent) => {
        const r = renderer.domElement.getBoundingClientRect();
        pointer.set(((event.clientX - r.left) / r.width) * 2 - 1, -((event.clientY - r.top) / r.height) * 2 + 1);
      };
      const onDown = (event: PointerEvent) => {
        downX = event.clientX;
        moved = 0;
        renderer.domElement.setPointerCapture(event.pointerId);
      };
      const onMove = (event: PointerEvent) => {
        toPointer(event);
        if (downX === null) return;
        const dx = event.clientX - downX;
        moved = Math.max(moved, Math.abs(dx));
        drag = -dx / (lay.spacing * lay.pxPerUnit);
      };
      const onUp = (event: PointerEvent) => {
        if (downX === null) return;
        const travelled = drag;
        downX = null;
        drag = 0;
        if (Math.abs(travelled) > 0.14) {
          step(travelled > 0 ? 1 : -1);
          return;
        }
        if (moved < 6) {
          toPointer(event);
          ray.setFromCamera(pointer, camera);
          const hit = ray.intersectObjects(meshes)[0]?.object;
          const program = hit?.userData.program as Program | undefined;
          if (!program) return;
          // tapping a card only selects it; it never opens the video
          const { items: all, onIndex: go } = live.current;
          const at = all.indexOf(program);
          if (at >= 0) go(at);
        }
      };
      const onLeave = () => pointer.set(-9, -9);
      const el = renderer.domElement;
      el.addEventListener("wheel", onWheel, { passive: false });
      el.addEventListener("pointerdown", onDown);
      el.addEventListener("pointermove", onMove);
      el.addEventListener("pointerup", onUp);
      el.addEventListener("pointercancel", onUp);
      el.addEventListener("pointerleave", onLeave);

      renderer.setAnimationLoop(() => {
        const target = live.current.index + drag;
        progress = reduce ? target : progress + (target - progress) * 0.085;

        ray.setFromCamera(pointer, camera);
        hovered = ray.intersectObjects(meshes)[0]?.object ?? null;
        el.style.cursor = hovered ? "pointer" : "grab";

        meshes.forEach((mesh, i) => {
          const off = i - progress;
          const a = Math.abs(off);
          mesh.visible = a < 2.6;
          if (!mesh.visible) return;
          const recede = Math.min(a, 1.6);
          mesh.position.set(off * lay.spacing, lay.y, -recede * lay.h * 0.55);
          mesh.rotation.y = -Math.max(-1.4, Math.min(1.4, off)) * 0.28;
          const s = 1 - 0.08 * Math.min(a, 1);
          mesh.scale.set(lay.w * s, lay.h * s, 1);
          mesh.renderOrder = 10 - Math.round(a * 3);
          const u = materials[i].uniforms as Record<string, { value: number }>;
          u.blur.value = reduce ? (a > 0.5 ? 1 : 0) : smooth(0.02, 0.9, a);
          u.opacity.value = 1 - smooth(1.15, 2.1, a);
          const h = mesh === hovered ? 1 : 0;
          u.hover.value += (h - u.hover.value) * 0.15;
        });
        renderer.render(scene, camera);
      });

      cleanup = () => {
        renderer.setAnimationLoop(null);
        ro.disconnect();
        el.removeEventListener("wheel", onWheel);
        el.removeEventListener("pointerdown", onDown);
        el.removeEventListener("pointermove", onMove);
        el.removeEventListener("pointerup", onUp);
        el.removeEventListener("pointercancel", onUp);
        el.removeEventListener("pointerleave", onLeave);
        for (const material of materials) {
          (material.uniforms.map.value as { dispose(): void } | null)?.dispose();
          material.dispose();
        }
        geometry.dispose();
        renderer.dispose();
        el.remove();
      };
    })();

    return () => {
      dead = true;
      cleanup();
    };
    // the scene is rebuilt only when the list itself changes
  }, [items]);

  return <div ref={mountRef} className="vr-reel" />;
}
