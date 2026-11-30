/*
 * Interests picked in the fullscreen genre picker after the welcome: category slugs
 * (see data.ts `categories`), saved per browser. The home feed reads them as its
 * starting category filter.
 */

const KEY = "deovr.interests";

export const INTEREST_CATEGORIES = [
  { slug: "travel-vr", label: "Travel" },
  { slug: "nature-vr", label: "Nature" },
  { slug: "city-vr", label: "City" },
  { slug: "music-vr", label: "Music" },
  { slug: "guided-tour-vr", label: "Guided Tour" },
  { slug: "art-vr", label: "Artistic" },
  { slug: "gameplay-vr", label: "Gameplay" },
  { slug: "dance-vr", label: "Dance" },
  { slug: "passthrough-vr", label: "Passthrough" },
] as const;

export function readInterests(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function saveInterests(slugs: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(slugs));
  } catch {
    /* private mode: the feed just starts unfiltered */
  }
  window.dispatchEvent(new CustomEvent("deovr:interests", { detail: slugs }));
}
