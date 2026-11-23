import catalogFile from "./catalog.json" with { type: "json" };

export type Category = "clip" | "trailer" | "short" | "news" | "live";
export type OpticsKind = "flat" | "180" | "360";
export type Motif = "rule" | "circle" | "cross" | "arc" | "grid" | "slash";

export interface Channel {
  slug: string;
  name: string;
  city: string;
  /** follower count, when the source provides it (the current catalog doesn't) */
  followers?: number;
}

/** What a VR viewer decides on: projection, stereo, resolution, frame rate. */
export interface VideoFormat {
  projection: "180°" | "360°" | "Flat";
  stereo: boolean;
  resolution: string | null;
  fps: number | null;
}

/**
 * The catalog only carries the projection, so stereo / resolution / fps are read once from the
 * title (e.g. "VR180 3D 8K", "8K 120FPS"). VR180 is stereo by definition. Replace with real
 * metadata fields when the API provides them.
 */
export function formatOf(title: string, optics: OpticsKind): VideoFormat {
  const projection = optics === "360" ? "360°" : optics === "180" ? "180°" : "Flat";
  const stereo = /\b3d\b|vr\s?180/i.test(title);
  const res = title.match(/\b(16|12|8|6|5|4)\s?k\b/i);
  const fps = title.match(/\b(24|30|50|60|90|120)\s?fps\b/i);
  return {
    projection,
    stereo,
    resolution: res ? `${res[1]}K` : null,
    fps: fps ? Number(fps[1]) : null,
  };
}

export interface Program {
  id: string;
  index: string;
  title: string;
  lines?: string[];
  category: Category;
  year: string;
  durationSec: number;
  durationLabel: string;
  optics: OpticsKind;
  channel: string;
  place: string;
  synopsis: string;
  field: string;
  ink: string;
  accent: string;
  motif: Motif;
  live?: boolean;
  viewers?: number;
  dateline?: string;
  article?: string[];
  thumb: string;
  format: VideoFormat;
  viewsLabel: string;
  likesLabel: string;
  commentsLabel: string | null;
  when: string;
  premium: boolean;
  topPick: boolean;
  featured: boolean;
  section: string;
}

interface RawVideo {
  id: string;
  title: string;
  channel: string;
  channelSlug: string;
  duration: string;
  when: string | null;
  views: string;
  comments: string | null;
  likes: string;
  premium: boolean;
  topPick: boolean;
  featured: boolean;
  section: string;
  optics: OpticsKind;
}

const catalog = catalogFile as RawVideo[];
const motifs: Motif[] = ["rule", "circle", "cross", "arc", "grid", "slash"];

function durationSeconds(value: string) {
  const parts = value.split(":").map((part) => Number(part));
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return (parts[0] || 0) * 60 + (parts[1] || 0);
}

function motifOf(id: string): Motif {
  let sum = 0;
  for (const char of id) sum += char.charCodeAt(0);
  return motifs[sum % motifs.length];
}

function noteFor(item: RawVideo) {
  const bits = [
    item.optics === "360" ? "360°" : "180°",
    item.premium ? "Premium" : "",
    item.topPick ? "Top Picks" : "",
    item.featured ? "Featured by DeoVR" : "",
  ].filter(Boolean);
  return bits.join(" · ");
}

const grouped = new Map<string, RawVideo[]>();
for (const item of catalog) {
  const list = grouped.get(item.id) ?? [];
  list.push(item);
  grouped.set(item.id, list);
}

export const programs: Program[] = [...grouped.entries()].map(([id, items], index) => {
  const item = items[0];
  return {
    id,
    index: String(index + 1).padStart(2, "0"),
    title: item.title,
    category: "clip",
    year: "2026",
    durationSec: durationSeconds(item.duration),
    durationLabel: item.duration,
    optics: item.optics,
    channel: item.channelSlug,
    place: "",
    synopsis: noteFor(item),
    field: "#101114",
    ink: "#f2f1ec",
    accent: "#d5d0c6",
    motif: motifOf(id),
    thumb: `/thumbs/${id}.jpg`,
    format: formatOf(item.title, item.optics),
    viewsLabel: item.views,
    likesLabel: item.likes,
    commentsLabel: item.comments,
    when: item.when ?? "",
    premium: items.some((entry) => entry.premium),
    topPick: items.some((entry) => entry.topPick),
    featured: items.some((entry) => entry.featured),
    section: item.section,
  };
});

const byId = new Map(programs.map((program) => [program.id, program]));

export const channels: Channel[] = [];
const seenChannels = new Set<string>();
for (const item of catalog) {
  if (seenChannels.has(item.channelSlug)) continue;
  seenChannels.add(item.channelSlug);
  channels.push({ slug: item.channelSlug, name: item.channel, city: "" });
}

export const categoryLabel: Record<Category, string> = {
  clip: "Video",
  trailer: "Trailer",
  short: "Short",
  news: "News",
  live: "Live",
};

export interface NavItem {
  to: string;
  label: string;
  end?: boolean;
  external?: boolean;
}

export const nav: NavItem[] = [
  { to: "/videos/trending?period=weekly", label: "Videos" },
  { to: "/photos", label: "Photos" },
  { to: "/videos/premium", label: "Premium Content" },
  { to: "/categories/passthrough-vr", label: "Passthrough" },
  { to: "https://ai.deovr.com/app/videos", label: "DriveAI", external: true },
  { to: "/categories", label: "Categories", end: true },
  { to: "/playlists", label: "All Playlists" },
  { to: "/subscriptions", label: "My Subscriptions" },
  { to: "/user/favorites", label: "Favourites" },
  { to: "/watch-history", label: "History" },
  { to: "/user-playlists", label: "Watch later" },
  { to: "/app", label: "Get DeoVR App" },
];

export const periods = [
  { id: "daily", label: "Today" },
  { id: "weekly", label: "Week" },
  { id: "monthly", label: "Month" },
  { id: "yearly", label: "Past year" },
  { id: "allTime", label: "All time" },
] as const;

export const categories = [
  { slug: "city-vr", label: "City" },
  { slug: "guided-tour-vr", label: "Guided Tour" },
  { slug: "travel-vr", label: "Travel" },
  { slug: "art-vr", label: "Artistic" },
  { slug: "nature-vr", label: "Nature" },
  { slug: "music-vr", label: "Music" },
  { slug: "dance-vr", label: "Dance" },
  { slug: "gameplay-vr", label: "Gameplay" },
  { slug: "passthrough-vr", label: "Passthrough" },
  { slug: "top-picks-vr", label: "Top Picks" },
  { slug: "fraff-vr", label: "FRAFF" },
] as const;

export const featured = programs[0];

export function videosIn(section: string) {
  const list: Program[] = [];
  for (const item of catalog) {
    if (item.section !== section) continue;
    const program = byId.get(item.id);
    if (program) list.push(program);
  }
  return list;
}

export function ageDays(when: string) {
  const amount = Number.parseFloat(when) || 1;
  const text = when.toLowerCase();
  if (text.includes("minute") || text.includes("second") || text.includes("just")) return 0;
  if (text.includes("hour")) return amount / 24;
  if (text.includes("day")) return amount;
  if (text.includes("week")) return amount * 7;
  if (text.includes("month")) return amount * 30;
  if (text.includes("year")) return amount * 365;
  return 9999;
}

export function matchesPeriod(when: string, period: string) {
  const days = ageDays(when);
  if (period === "daily") return days <= 1;
  if (period === "weekly") return days <= 7;
  if (period === "monthly") return days <= 31;
  if (period === "yearly") return days <= 365;
  return true;
}

export function getProgram(id: string) {
  return byId.get(id);
}

export function getChannel(slug: string) {
  return channels.find((channel) => channel.slug === slug);
}

export function opticsLabel(optics: OpticsKind) {
  if (optics === "flat") return "Flat";
  return `${optics}°`;
}

/** a video link opens the player over the current page (search only, so the path stays) */
export function hrefFor(program: Program) {
  return `?play=${encodeURIComponent(program.id)}`;
}

export function watchState(program: Program, mode?: "desktop" | "vr") {
  void program;
  return { autoplay: true as const, mode };
}

export function relatedTo(program: Program, count = 4) {
  const same = programs.filter((item) => item.id !== program.id && item.channel === program.channel);
  const rest = programs.filter((item) => item.id !== program.id && item.channel !== program.channel);
  return [...same, ...rest].slice(0, count);
}

export function searchPrograms(query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return programs.slice(0, 8);
  return programs.filter((program) => {
    const channel = getChannel(program.channel);
    return [program.title, channel?.name ?? "", program.when, opticsLabel(program.optics)]
      .join(" ")
      .toLowerCase()
      .includes(needle);
  });
}

export const kindMap: Record<string, Category> = {
  clip: "clip",
  trailer: "trailer",
  corti: "short",
  notizie: "news",
};

export const decks: Record<Category, string> = {
  clip: "VR Videos",
  trailer: "VR Videos",
  short: "VR Videos",
  news: "VR Videos",
  live: "VR Videos",
};

/*
 * The catalogue has no category field, so each video gets one from its title (first rule that
 * matches wins). Videos that match nothing (e.g. sport) stay out of the category rows.
 */
const categoryRules: [string, RegExp][] = [
  ["gameplay-vr", /machinima|street fighter|final fantasy|ace combat|gameplay/i],
  ["music-vr", /live in|rave|concert|musikali|\bdj\b/i],
  ["dance-vr", /\bdance|ballet|choreograph/i],
  ["guided-tour-vr", /guided|\btour\b|exploring|explore the/i],
  ["art-vr", /directed by|short film|animated|documentary|^hunger$|^eren\b|who watches|sprite|alien sizes|the moon/i],
  ["city-vr", /market|festival|parade|train street|las vegas|city|downtown/i],
  ["nature-vr", /volcano|glacier|waterfall|falls|puffin|northern lights|mountain|cliff|kayak|lagoon|wildlife/i],
  ["travel-vr", /travel|vlog|journey|vietnam|greece|bali|positano|japan|korea|temple|rhine|iceland/i],
];

export function categoryOf(program: Program): string | undefined {
  return categoryRules.find(([, re]) => re.test(program.title))?.[0];
}

/** videos in a category, one per title (the catalogue repeats some videos across sections) */
export function videosInCategory(slug: string) {
  const seen = new Set<string>();
  return programs.filter((p) => {
    if (categoryOf(p) !== slug || seen.has(p.title)) return false;
    seen.add(p.title);
    return true;
  });
}
