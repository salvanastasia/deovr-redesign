import type { Program } from "./data";

/*
 * Highlights for a video's timeline: a "most watched" curve, its peaks, and chapters.
 * The catalogue has no viewing analytics yet, so the curve is a stable placeholder derived from
 * the video id (same video, same curve) — swap `curveFor` for real replay data when it exists.
 */

function seeded(id: string) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const SAMPLES = 60;

/** 0..1 interest along the video, SAMPLES points */
export function curveFor(p: Program): number[] {
  const rnd = seeded(p.id);
  const peaks = Array.from({ length: 3 + Math.floor(rnd() * 3) }, () => ({ at: 0.06 + rnd() * 0.88, w: 0.03 + rnd() * 0.06, h: 0.45 + rnd() * 0.55 }));
  const c = Array.from({ length: SAMPLES }, (_, i) => {
    const x = i / (SAMPLES - 1);
    // a high opening that settles, plus a few bumps
    let v = 0.25 + 0.35 * Math.exp(-x * 7);
    for (const k of peaks) v += k.h * Math.exp(-((x - k.at) ** 2) / (2 * k.w * k.w));
    return v;
  });
  const max = Math.max(...c);
  return c.map((v) => v / max);
}

/** the strongest moments (as fractions of the video), at most three, well apart */
export function peaksOf(curve: number[]): number[] {
  const order = curve.map((v, i) => [v, i] as const).sort((a, b) => b[0] - a[0]);
  const out: number[] = [];
  for (const [, i] of order) {
    const x = i / (curve.length - 1);
    if (x > 0.04 && out.every((o) => Math.abs(o - x) > 0.12)) out.push(x);
    if (out.length === 3) break;
  }
  return out.sort((a, b) => a - b);
}

/** chapters: evenly split by length (about one per 4 minutes, 2–6 of them) */
export function chaptersOf(p: Program): { start: number; label: string }[] {
  const n = Math.min(6, Math.max(2, Math.round(p.durationSec / 240)));
  return Array.from({ length: n }, (_, i) => ({ start: i / n, label: i === 0 ? "Intro" : i === n - 1 ? "Finale" : `Part ${i}` }));
}
