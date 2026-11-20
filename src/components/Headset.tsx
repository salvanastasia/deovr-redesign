import { useEffect, useRef } from "react";
import type { OpticsKind, Program } from "../data";
import { drawFrame, drawPoster, posterOf } from "../draw";
import type { HeadsetSession } from "../hooks";
import type { Clock } from "../playback";

export function Headset({
  session,
  program,
  clock,
  projection,
  onFail,
}: {
  session: HeadsetSession;
  program: Program;
  clock: Clock;
  projection: OpticsKind;
  onFail: () => void;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const bag = useRef({ program, clock, projection, onFail });
  bag.current = { program, clock, projection, onFail };

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let dead = false;
    let stop = () => {};

    void (async () => {
      const THREE = await import("three");
      if (dead) return;
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.setClearColor(0x050505, 1);
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      const fit = () => {
        const width = mount.clientWidth || window.innerWidth;
        const height = mount.clientHeight || window.innerHeight;
        renderer.setSize(width, height, false);
      };
      fit();
      renderer.xr.enabled = true;
      mount.appendChild(renderer.domElement);

      const buffer = document.createElement("canvas");
      buffer.width = 1920;
      buffer.height = 1080;
      const bctx = buffer.getContext("2d", { alpha: false });
      if (!bctx) {
        bag.current.onFail();
        return;
      }
      const texture = new THREE.CanvasTexture(buffer);
      texture.colorSpace = THREE.SRGBColorSpace;
      const scene = new THREE.Scene();
      scene.background = new THREE.Color("#050505");
      const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 50);

      const makeMesh = (kind: OpticsKind) => {
        if (kind === "360") {
          const geometry = new THREE.SphereGeometry(8, 64, 40);
          geometry.scale(-1, 1, 1);
          return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: texture }));
        }
        if (kind === "180") {
          const geometry = new THREE.CylinderGeometry(3.2, 3.2, 2.05, 72, 1, true, Math.PI * 0.5, Math.PI);
          const mesh = new THREE.Mesh(
            geometry,
            new THREE.MeshBasicMaterial({ map: texture, side: THREE.BackSide }),
          );
          mesh.rotation.y = Math.PI;
          return mesh;
        }
        const mesh = new THREE.Mesh(
          new THREE.PlaneGeometry(3.4, 1.9125),
          new THREE.MeshBasicMaterial({ map: texture }),
        );
        mesh.position.set(0, 1.45, -3.15);
        return mesh;
      };

      let current = bag.current.projection;
      let mesh = makeMesh(current);
      scene.add(mesh);
      if (current !== "360") {
        const grid = new THREE.GridHelper(14, 28, 0x3a3a36, 0x242422);
        grid.position.y = 0;
        scene.add(grid);
      }

      const disposeMesh = () => {
        mesh.geometry.dispose();
        mesh.material.dispose();
        scene.remove(mesh);
      };

      try {
        renderer.xr.setReferenceSpaceType("local-floor");
        await renderer.xr.setSession(session);
      } catch {
        try {
          renderer.xr.setReferenceSpaceType("local");
          await renderer.xr.setSession(session);
        } catch {
          if (!dead) bag.current.onFail();
          disposeMesh();
          texture.dispose();
          renderer.dispose();
          renderer.domElement.remove();
          return;
        }
      }
      if (dead) {
        disposeMesh();
        texture.dispose();
        renderer.dispose();
        renderer.domElement.remove();
        return;
      }

      renderer.setAnimationLoop(() => {
        const next = bag.current.projection;
        if (next !== current) {
          disposeMesh();
          current = next;
          mesh = makeMesh(current);
          scene.add(mesh);
        }
        const width = buffer.width;
        const height = buffer.height;
        const poster = bag.current.program.thumb ? posterOf(bag.current.program.thumb) : null;
        const drawn = poster
          ? drawPoster(bctx, poster, width, height, bag.current.clock.time, 0)
          : false;
        if (!drawn) drawFrame(bctx, width, height, bag.current.program, bag.current.clock.time, 0, 0);
        texture.needsUpdate = true;
        const aspect = (mount.clientWidth || 1) / (mount.clientHeight || 1);
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
        renderer.render(scene, camera);
      });

      const onResize = () => fit();
      window.addEventListener("resize", onResize);
      stop = () => {
        window.removeEventListener("resize", onResize);
        renderer.setAnimationLoop(null);
        disposeMesh();
        texture.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => {
      dead = true;
      stop();
    };
  }, [session]);

  return <div ref={mountRef} className="xr-mount" />;
}
