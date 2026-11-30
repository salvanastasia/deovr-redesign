import data from "./previews.json";

/** Short stock clip used as the hover preview of a catalog video (built by scripts/pixabay-previews.mjs). */
export interface Preview {
  query: string;
  source: "pixabay";
  remoteId: number;
  /** remote CDN URL, or /previews/<id>.mp4 when built with --store */
  mp4: string;
  poster: string;
  width: number;
  height: number;
  bytes: number;
  page: string;
  author: string;
  authorUrl: string;
  /** poster frame of the clip saved locally; used as the video's cover image */
  cover?: { jpg: string; webp?: string; webp640?: string; width: number; height: number };
  /** high-quality rendition (largest up to Full HD) for the full-screen hero */
  hd?: { mp4: string; width: number; height: number; bytes: number };
}

const previews = data as Record<string, Preview>;

export function previewFor(id: string): Preview | undefined {
  return previews[id];
}

/** Hover previews only where they help: real hover, motion allowed, data saver off. */
export function previewsAllowed() {
  if (typeof window === "undefined") return false;
  const hover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
  return hover && !reduce && !saveData;
}

/**
 * The same clip through our own origin (/pxv → cdn.pixabay.com/video, see vite.config.ts and
 * vercel.json), for places that draw it with WebGL: the CDN sends no CORS headers.
 */
export function sameOrigin(url: string) {
  const cdn = "https://cdn.pixabay.com/video/";
  return url.startsWith(cdn) ? "/pxv/" + url.slice(cdn.length) : url;
}
