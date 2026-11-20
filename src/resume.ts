import { useState } from "react";

const KEY = "deovr.resume";

export type Resume = { id: string; time: number };

export function loadResume(): Resume | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Resume>;
    if (!parsed.id || typeof parsed.time !== "number") return null;
    return { id: parsed.id, time: parsed.time };
  } catch {
    return null;
  }
}

export function saveResume(id: string, time: number) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ id, time }));
  } catch {
    /* private mode */
  }
}

export function useSavedResume() {
  const [saved] = useState(loadResume);
  return saved;
}
