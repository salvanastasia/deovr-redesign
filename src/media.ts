import { previewFor } from "./previews";

/*
 * One place that decides where images come from, in order of preference:
 * 1. VITE_POSTER_URL: a CDN template with real high-resolution posters, e.g.
 *    "https://cdn.example.com/posters/{id}?w={w}" (420/840/1280/1920 are requested)
 * 2. the cover frame of the video's preview clip (scripts/pixabay-previews.mjs saves it to
 *    /public/posters, 960–1280 px, so it also matches the first frame of the hover preview)
 * 3. the original 210/420 px thumbnails in /public/thumbs
 */
const remote = import.meta.env.VITE_POSTER_URL as string | undefined;

export function posterSources(id: string): { src: string; webp?: string } {
  if (remote) {
    const at = (w: number) => remote.replace("{id}", id).replace("{w}", String(w));
    return { src: at(840), webp: [420, 840, 1280, 1920].map((w) => `${at(w)} ${w}w`).join(", ") };
  }
  const cover = previewFor(id)?.cover;
  if (cover) {
    return { src: cover.jpg, webp: cover.webp ? `${cover.webp640} 640w, ${cover.webp} ${cover.width}w` : undefined };
  }
  return { src: `/thumbs/${id}.jpg`, webp: `/thumbs/${id}-210.webp 210w, /thumbs/${id}.webp 420w` };
}

/** Largest available poster, for full-window heroes and 3D textures. */
export function posterLarge(id: string) {
  if (remote) return remote.replace("{id}", id).replace("{w}", "1920");
  const cover = previewFor(id)?.cover;
  if (cover) return cover.webp ?? cover.jpg;
  return `/thumbs/${id}.webp`;
}

/** ~640 px poster: enough for cards and the hero corridor, a fraction of the decode cost. */
export function posterMedium(id: string) {
  if (remote) return remote.replace("{id}", id).replace("{w}", "840");
  const cover = previewFor(id)?.cover;
  if (cover) return cover.webp640 ?? cover.webp ?? cover.jpg;
  return `/thumbs/${id}.webp`;
}

/*
 * In-memory cache of decoded images. Keeping a decoded Image alive means the browser can reuse
 * its bitmap when the same poster shows up again (hero changes, tunnel, menus) instead of
 * decoding it mid-animation.
 */
const decoded = new Map<string, Promise<HTMLImageElement>>();
export function warmImage(src: string): Promise<HTMLImageElement> {
  const hit = decoded.get(src);
  if (hit) return hit;
  const img = new Image();
  img.decoding = "async";
  img.src = src;
  const ready = (img.decode ? img.decode() : Promise.resolve())
    .catch(() => undefined)
    .then(() => img);
  decoded.set(src, ready);
  return ready;
}
