import { useEffect, useRef } from "react";
import type { Program } from "../data";
import { drawFrame, drawPoster, posterOf } from "../draw";
import type { Clock } from "../playback";

export function Stage({
  program,
  clock,
  eye = 0,
  yaw = 0,
  animated = true,
  className,
}: {
  program: Program;
  clock: Clock;
  eye?: number;
  yaw?: number;
  animated?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const eyeRef = useRef(eye);
  const yawRef = useRef(yaw);
  eyeRef.current = eye;
  yawRef.current = yaw;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    const poster = program.thumb ? posterOf(program.thumb) : null;
    const paint = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (width < 2 || height < 2) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const bw = Math.round(width * dpr);
      const bh = Math.round(height * dpr);
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const drawn = poster
        ? drawPoster(ctx, poster, width, height, clock.time, yawRef.current)
        : false;
      if (!drawn) drawFrame(ctx, width, height, program, clock.time, eyeRef.current, yawRef.current);
    };
    poster?.addEventListener("load", paint);

    if (!animated) {
      paint();
      const observer = new ResizeObserver(paint);
      observer.observe(canvas);
      return () => {
        observer.disconnect();
        poster?.removeEventListener("load", paint);
      };
    }

    let frame = 0;
    const loop = () => {
      paint();
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      poster?.removeEventListener("load", paint);
    };
  }, [animated, clock, program]);

  return <canvas ref={ref} className={className ?? "stage"} aria-hidden="true" />;
}
