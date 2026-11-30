import { portraits } from "./creators";

// Channels with a real avatar in /public/avatars (96×96 WebP). Others fall back to initials.
export const avatarSlugs = new Set<string>([
  "2earther",
  "360-curious",
  "360archivenow",
  "active-horizons-vr-360-3d",
  "aquageographic",
  "arni-hrolfsson",
  "be-media-group",
  "benmx5japan",
  "beyondvrmedia",
  "brendanwang",
  "cobra-beyond-reality",
  "createvr",
  "docksideglyn",
  "future-reality-fest",
  "guruguxr",
  "illuvai",
  "mateoai",
  "metaballstudios",
  "mkvr180",
  "nurtas-adambay",
  "real-life-magic-vr",
  "silverqsy",
  "venividivr",
  "visual-solutions-360",
  "vr-elegant-club",
  "yucca-vr",
]);

const videoChannelIcons = new Set([
  "2earther",
  "360-curious",
  "360archivenow",
  "aim-fine",
  "aquageographic",
  "be-media-group",
  "beyondvrmedia",
  "cobra-beyond-reality",
  "createvr",
  "future-reality-fest",
  "guruguxr",
  "illuvai",
  "metaballstudios",
  "mkvr180",
  "visual-solutions-360",
  "vr-elegant-club",
]);

const videoPortraits = new Set([
  "benmx5japan",
  "brendanwang",
  "docksideglyn",
  "franks-vr-flights",
  "mateoai",
  "nurtas-adambay",
]);

export function videoAvatarSource(slug: string) {
  if (videoChannelIcons.has(slug)) return `/video-avatars/${slug}.svg`;
  if (videoPortraits.has(slug)) return `/video-avatars/${slug}.jpg`;
  const portrait = portraits[slug];
  return portrait && `/creators/${portrait.name}-480.${portrait.format ?? "webp"}`;
}
