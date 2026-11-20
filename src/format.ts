import type { Program } from "./data";
export function formatTime(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const remain = safe % 60;
  const mm = String(minutes).padStart(2, "0");
  const ss = String(remain).padStart(2, "0");
  if (hours > 0) return `${hours}:${mm}:${ss}`;
  return `${mm}:${ss}`;
}

export function formatCount(value: number) {
  return new Intl.NumberFormat("it-IT").format(Math.round(value));
}

export function initials(name: string) {
  const chars = [...name].filter((char) => /\p{L}|\p{N}/u.test(char));
  const first = chars[0] ?? "D";
  const second = chars[1] ?? "";
  return (first + second).toUpperCase();
}

/** "180° · 3D · 8K" — the format at a glance */
export function formatLabel(program: Program) {
  const f = program.format;
  return [f.projection, f.stereo ? "3D" : "", f.resolution ?? "", f.fps ? `${f.fps}fps` : ""].filter(Boolean).join(" · ");
}

/** "21.1K" → 21100, "1.2M" → 1200000, "202" → 202 */
export function parseCount(label: string) {
  const m = label.trim().match(/^([\d.,]+)\s*([KMB])?/i);
  if (!m) return 0;
  const n = Number(m[1].replace(/,/g, ""));
  const mult = { K: 1e3, M: 1e6, B: 1e9 }[(m[2] ?? "").toUpperCase() as "K" | "M" | "B"] ?? 1;
  return Math.round(n * mult);
}
