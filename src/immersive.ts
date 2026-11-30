/*
 * Immersive sources for the 360° viewer (components/Viewer360.tsx), per catalog video.
 *
 * The catalog's own streams aren't available here, and stock sites don't offer real equirectangular
 * video, so for now each featured video gets a real 360° panorama of a matching place: CC0 HDRIs from
 * Poly Haven (polyhaven.com, no attribution required), tone-mapped JPGs re-encoded to WebP at 4096
 * and 2048 px wide in public/vr360. When the platform's own 360/180 streams are wired, add `video`
 * (an equirectangular MP4) and the viewer plays it on the same sphere instead of the still.
 */

export interface Immersive {
  /** public/vr360/<pano>-4096.webp and -2048.webp (equirectangular, 2:1) */
  pano: string;
  /** a panorama somewhere else (overrides pano) */
  url?: string;
  /** an equirectangular video, when one exists (plays instead of the still, which shows while it loads) */
  video?: string;
  /** a lighter version of the video for phones */
  videoSmall?: string;
  projection: "360" | "180";
  /** where the view opens: the point to face, as a fraction of the image width (0..1, 0.5 = middle) */
  focus: number;
  /** what the panorama shows, and its source */
  place: string;
  credit?: string;
}

const polyHaven = (author: string) => `${author} · Poly Haven (CC0)`;

/*
 * A real 360° video (equirectangular, mono): a walk along the seafront at Surfers Paradise, Gold
 * Coast — 20 s from the original 4320×2160 HEVC file, re-encoded to H.264 at 3840×1920 (≈8 Mbps,
 * 20 MB) and 2560×1280 (≈4.5 Mbps, 12 MB), no sound; its first frame is the still
 * (surfers_paradise-*.webp). Used for every 360° view below.
 */
const surfersParadise: Immersive = {
  pano: "surfers_paradise",
  video: "/vr360/surfers-paradise-3840.mp4",
  videoSmall: "/vr360/surfers-paradise-2560.mp4",
  projection: "360",
  focus: 0.47,
  place: "Surfers Paradise, Gold Coast",
};

// the matching still panoramas (Poly Haven, CC0), kept in public/vr360 for when each video gets its own
const sources: Record<string, Immersive> = {
  // Roaring Falls
  aryt5c: { pano: "sterkspruit_falls", projection: "360", focus: 0.78, place: "Sterkspruit Falls lookout", credit: polyHaven("Greg Zaal") },
  // Gigi Ros, live
  ad5u0u: { pano: "blue_lagoon_night", projection: "360", focus: 0.645, place: "Seafront promenade at night", credit: polyHaven("Greg Zaal") },
  // Kirishima volcanoes
  si2fe2: { pano: "glasshouse_sunset", projection: "360", focus: 0.55, place: "Mountains at sunset", credit: polyHaven("Jarod Guest, Greg Zaal") },
  // Norway vs Senegal
  gzfxdh: { pano: "stadium_01", projection: "360", focus: 0.75, place: "Football stadium", credit: polyHaven("Sergej Majboroda") },
  // Glacier lagoon kayak
  v664mx: { pano: "lago_disola", projection: "360", focus: 0.7, place: "Frozen lake in the mountains", credit: polyHaven("Andreas Mischok") },
};

/** the featured videos that open a 360° view: all play the Surfers Paradise walk for now */
const with360 = new Set(Object.keys(sources));

export function immersiveFor(id: string): Immersive | undefined {
  return with360.has(id) ? surfersParadise : undefined;
}

/** the still panorama that matches a video's place (unused while every 360° view plays the video) */
export function stillFor(id: string): Immersive | undefined {
  return sources[id];
}

/** the panorama at the right size for this screen (phones: 2048, otherwise 4096) */
/** the video at the right size for this screen */
export function videoUrl(source: Immersive) {
  const small = typeof window !== "undefined" && Math.min(window.innerWidth, window.innerHeight) < 600;
  return (small && source.videoSmall) || source.video;
}

export function panoUrl(source: Immersive) {
  if (source.url) return source.url;
  const small = typeof window !== "undefined" && Math.min(window.innerWidth, window.innerHeight) < 600;
  return `/vr360/${source.pano}-${small ? 2048 : 4096}.webp`;
}

/**
 * VR mode for every other video: the /vr room panorama around you, the video on a big curved screen
 * in front (Viewer360's `screen`).
 */
export const cinemaRoom: Immersive = {
  pano: "env",
  url: "/env/pano-2000.webp",
  projection: "360",
  focus: 0.5,
  place: "VR cinema",
};
