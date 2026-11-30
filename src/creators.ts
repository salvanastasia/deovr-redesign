import { channels, programs } from "./data";
import { parseCount } from "./format";

/*
 * Top creators, shared by the home row (components/TopCreators.tsx) and the welcome's creators step:
 * the ranking, the editorial portraits and colours, and the logo-letter shapes the portraits are
 * cut into.
 */

// outer outlines of two logo letters, normalised to 0..1 for clipPathUnits="objectBoundingBox";
// ar = the letter's width / height, so the cut-out keeps the letter's proportions
export const shapes = [
  {
    id: "o",
    ar: 0.9572,
    d: "M0.249 0.1797C0.275 0.1164 0.31 0.0708 0.3541 0.0428C0.3982 0.0143 0.4481 0 0.5039 0C0.5584 0 0.6067 0.0143 0.6488 0.0428C0.6916 0.0714 0.7257 0.117 0.751 0.1797C0.8314 0.207 0.893 0.2483 0.9358 0.3035C0.9786 0.3582 1 0.423 1 0.4981C1 0.5782 0.9783 0.6468 0.9348 0.7039C0.892 0.7604 0.8288 0.8017 0.7451 0.8277C0.7172 0.8873 0.6822 0.9311 0.6401 0.959C0.5986 0.9863 0.5532 1 0.5039 1C0.4533 1 0.4066 0.986 0.3638 0.9581C0.321 0.9295 0.286 0.8861 0.2588 0.8277C0.1732 0.8017 0.1086 0.7604 0.0652 0.7039C0.0217 0.6468 0 0.5782 0 0.4981C0 0.4218 0.0211 0.3563 0.0632 0.3017C0.1054 0.2464 0.1673 0.2058 0.249 0.1797Z",
  },
  {
    id: "d",
    ar: 0.8271,
    d: "M0 0H0.3887C0.4702 0 0.5402 0.0109 0.5987 0.0328C0.6571 0.0542 0.7043 0.0909 0.7403 0.143C0.8229 0.1727 0.8867 0.2171 0.9317 0.2762C0.9772 0.3347 1 0.4061 1 0.4902C1 0.5874 0.9741 0.6681 0.9224 0.7322C0.8707 0.7959 0.7993 0.8419 0.7083 0.8703C0.6689 0.9145 0.622 0.9472 0.5675 0.9686C0.5129 0.9895 0.4533 1 0.3887 1H0Z",
  },
];

// Editorial portraits assigned to catalog channels, independent of their rank.
export const portraits: Partial<Record<string, { name: string; card: string; format?: "jpg" }>> = {
  mkvr180: { name: "cobalto", card: "#fdd33c" },
  silverqsy: { name: "ocra", card: "#2f8bad" },
  createvr: { name: "salvia", card: "#b96bf2" },
  "arni-hrolfsson": { name: "terracotta", card: "#c3d2dc" },
  metaballstudios: { name: "metaballstudios", card: "#d6f27a", format: "jpg" },
  "cobra-beyond-reality": { name: "cobra-beyond-reality", card: "#fdd33c", format: "jpg" },
  venividivr: { name: "venividivr", card: "#eabdfd", format: "jpg" },
  "yucca-vr": { name: "yucca-vr", card: "#a9dcf2", format: "jpg" },
  "future-reality-fest": { name: "future-reality-fest", card: "#fdd33c", format: "jpg" },
  beyondvrmedia: { name: "beyondvrmedia", card: "#b96bf2", format: "jpg" },
  "real-life-magic-vr": { name: "real-life-magic-vr", card: "#ffbeaa", format: "jpg" },
  "active-horizons-vr-360-3d": { name: "active-horizons-vr-360-3d", card: "#b9d9e9", format: "jpg" },
};
// Flat poster colours for channels without an editorial portrait.
export const colors = ["#d6f27a", "#cdd5d8", "#fdd33c", "#b96bf2", "#2f8bad", "#c3d2dc"];

/** Channels ranked by total views across their videos, then by number of videos. */
export function topCreators(limit: number) {
  const stats = new Map<string, { views: number; videos: number }>();
  for (const p of programs) {
    const s = stats.get(p.channel) ?? { views: 0, videos: 0 };
    s.views += parseCount(p.viewsLabel);
    s.videos += 1;
    stats.set(p.channel, s);
  }
  const ranked = channels
    .map((c) => ({ ...c, ...(stats.get(c.slug) ?? { views: 0, videos: 0 }) }))
    .filter((c) => c.videos > 0)
    .sort((a, b) => b.views - a.views || b.videos - a.videos)
    .slice(0, limit);
  // pin these rank positions to the front of the row (1-based: 5, 6, 7, 8, 10, 11)
  const pin = new Set([5, 6, 7, 8, 10, 11]);
  const lead: typeof ranked = [];
  const rest: typeof ranked = [];
  ranked.forEach((c, i) => (pin.has(i + 1) ? lead : rest).push(c));
  return [...lead, ...rest];
}

/*
 * PLACEHOLDER: the catalog has no follower counts yet, so until Channel.followers is filled from the
 * API, show a stable demo figure scaled from the channel's total views (3–6× views, at least 12K).
 * Real data, when present, always wins.
 */
export function followersOf(c: { slug: string; views: number; followers?: number }) {
  if (c.followers != null) return c.followers;
  let seed = 0;
  for (const ch of c.slug) seed = (seed * 31 + ch.charCodeAt(0)) % 1000;
  return Math.max(12_000, Math.round(c.views * (3 + (seed / 1000) * 3)));
}
