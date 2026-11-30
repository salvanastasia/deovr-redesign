// Builds src/previews.json: one short, light Pixabay clip per catalog video, matched by topic.
// Usage:  PIXABAY_API_KEY=xxxx node scripts/pixabay-previews.mjs [--store] [--optional]
//   --optional  no key → skip quietly (used by `prebuild`, so builds never fail without a key)
// Free key: https://pixabay.com/api/docs/ . Pixabay allows embedding videos directly; with --store
// the chosen "tiny" renditions are downloaded to public/previews/ instead (their recommendation).
// Results are written once at build time, which also satisfies the API's 24 h caching rule.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const key = process.env.PIXABAY_API_KEY;
const optional = process.argv.includes("--optional");
const store = process.argv.includes("--store");
if (!key) {
  if (optional) {
    console.log("previews: PIXABAY_API_KEY not set, keeping src/previews.json as is.");
    process.exit(0);
  }
  console.error("Set PIXABAY_API_KEY (free at https://pixabay.com/api/docs/).");
  process.exit(1);
}
const outFile = new URL("../src/previews.json", import.meta.url);
// Pixabay asks for API results to be cached for 24 h: reuse the last result while it's fresh.
// node_modules/.cache survives between Vercel builds.
const cacheDir = new URL("../node_modules/.cache/", import.meta.url);
const cacheFile = new URL("pixabay-previews.json", cacheDir);
const DAY = 24 * 60 * 60 * 1000;

// title keywords → search query (first match wins)
const topics = [
  [/train street|café|cafe/i, "train city street night"],
  [/puffin/i, "puffin cliff"],
  [/machinima|street fighter|final fantasy|ace combat|alien/i, "neon cyberpunk city"],
  [/greece/i, "greece islands sea"],
  [/lantern|hội an|hoi an|vietnam|hanoi/i, "lantern night street asia"],
  [/volcano|kirishima/i, "volcano aerial clouds"],
  [/market/i, "outdoor market crowd"],
  [/positano|amalfi/i, "amalfi coast"],
  [/cliff|uluwatu|bali/i, "sea cliffs sunset"],
  [/driving|road|rice|mx-5/i, "driving countryside road"],
  [/goal|match|football|soccer/i, "football stadium"],
  [/temple|yonggungsa|busan/i, "temple by the sea"],
  [/glacier|kayak|lagoon|alaska|hubbard/i, "glacier ice kayak"],
  [/northern lights|aurora/i, "northern lights"],
  [/iceland/i, "iceland landscape"],
  [/festival|parade|first friday|arts district/i, "street festival parade"],
  [/lock|rhine|canal/i, "river lock boat aerial"],
  [/rave|concert|live in|musik|gigi|dj/i, "concert crowd lights"],
  [/falls|waterfall/i, "powerful waterfall"],
  [/misty|clouds|mountain|greek|hiked/i, "misty mountains hiking"],
  [/moon/i, "moon night sky"],
  [/kickboxing|fight|boxing/i, "kickboxing training"],
  [/breathe|born|doctor|nightmare|hunger|whisper|watches|eren|glamour|film|sprite/i, "cinematic night portrait"],
];
const fallback = "aerial travel landscape";

const catalog = JSON.parse(readFileSync(new URL("../src/catalog.json", import.meta.url)));
const videos = [...new Map(catalog.map((v) => [v.id, v])).values()];

// raw API results per query, cached 24 h (selection rules can change without re-querying)
let raw = {};
if (existsSync(cacheFile)) {
  try {
    const cached = JSON.parse(readFileSync(cacheFile, "utf8"));
    if (cached.raw && Date.now() - cached.at < DAY) raw = cached.raw;
  } catch {
    /* unreadable cache: query again */
  }
}
let queried = 0;

const cache = new Map(); // query -> clips (one request per topic, well under 100 req / 60 s)
const everything = new Map(); // query -> every usable clip, not only the light ones (hero picks)
async function search(query) {
  if (cache.has(query)) return cache.get(query);
  if (!raw[query]) {
    const url = `https://pixabay.com/api/videos/?key=${key}&q=${encodeURIComponent(query)}&video_type=film&safesearch=true&per_page=30`;
    const res = await fetch(url);
    if (res.status === 429) throw new Error("Pixabay rate limit reached, try again in a minute.");
    if (!res.ok) throw new Error(`${res.status} for "${query}"`);
    raw[query] = (await res.json()).hits;
    queried++;
  }
  const clips = raw[query]
    .filter((v) => v.duration >= 5 && v.duration <= 40)
    .map((v) => {
      // "tiny" is ~640–960 px and well under a few MB: right for a hover preview;
      // fall back to "small" when tiny is too narrow
      const r = [v.videos.tiny, v.videos.small]
        .filter((x) => x?.url && x.width >= 540 && x.width >= x.height)
        .sort((a, b) => a.size - b.size)[0];
      return (
        r && {
          source: "pixabay",
          remoteId: v.id,
          // the clip's source resolution (its largest rendition); hero videos need a 4K source
          srcWidth: Math.max(...Object.values(v.videos).map((x) => x?.width ?? 0)),
          mp4: r.url,
          // cover: the sharpest frame Pixabay offers for this clip (medium ≈ 1920 px), resized below
          poster: v.videos.medium?.thumbnail || v.videos.large?.thumbnail || r.thumbnail,
          width: r.width,
          height: r.height,
          bytes: r.size,
          page: v.pageURL,
          author: v.user,
          authorUrl: `https://pixabay.com/users/${encodeURIComponent(v.user)}-${v.user_id}/`,
          // high quality for the full-screen hero: the largest rendition up to Full HD (for 4K sources
          // Pixabay calls the 1920 one "small")
          hd: (() => {
            const h = [v.videos.large, v.videos.medium, v.videos.small].filter((x) => x?.url && x.width <= 1920).sort((p, q) => q.width - p.width)[0];
            return h ? { mp4: h.url, width: h.width, height: h.height, bytes: h.size } : undefined;
          })(),
        }
      );
    })
    .filter(Boolean);
  // hover previews must start fast: keep light clips (≤ 4.5 MB), lightest first among the relevant ones;
  // if a topic has none that light, fall back to its lightest clips
  const light = clips.filter((c) => c.bytes <= 4.5e6);
  const pool = (light.length ? light : [...clips].sort((a, b) => a.bytes - b.bytes)).slice(0, 12);
  cache.set(query, pool);
  everything.set(query, clips);
  return pool;
}


if (store) mkdirSync(new URL("../public/previews/", import.meta.url), { recursive: true });
// stable picks: a video keeps the clip it already has while that clip is still offered, so a rerun
// doesn't reshuffle every cover. No clip is ever used twice, even across queries (different topics
// can return the same clip).
let previous = {};
try {
  previous = JSON.parse(readFileSync(outFile, "utf8"));
} catch {
  /* first run */
}
// the home hero rotates these (featured first, then top picks, five at most: see Home.tsx). They play
// full screen, so their clip must come from a 4K source (3840 px or more), the lightest such clip of
// the topic first; when a topic has none, the usual pool is used
const flag = (id, key) => catalog.some((row) => row.id === id && row[key]);
const heroIds = new Set(
  [...videos.filter((v) => flag(v.id, "featured")), ...videos.filter((v) => flag(v.id, "topPick") && !flag(v.id, "featured"))]
    .slice(0, 5)
    .map((v) => v.id),
);
// picked by eye, where the automatic choice is technically fine but weak (catalog id → Pixabay id)
const pinned = {
  ad5u0u: 236098, // Gigi Ros, live: a crowd dancing under the stage lights (4K), not a dark aerial
};
const pools = new Map();
for (const v of videos) {
  const query = topics.find(([re]) => re.test(v.title))?.[1] ?? fallback;
  const pool = await search(query);
  const pin = pinned[v.id] && (everything.get(query) ?? []).find((c) => c.remoteId === pinned[v.id]);
  if (pin) {
    pools.set(v.id, { query, clips: [pin] });
    continue;
  }
  if (heroIds.has(v.id)) {
    const uhd = (everything.get(query) ?? []).filter((c) => c.srcWidth >= 3840).sort((a, b) => a.bytes - b.bytes);
    pools.set(v.id, { query, clips: uhd.length ? uhd : pool });
  } else {
    pools.set(v.id, { query, clips: pool });
  }
}
const taken = new Set();
const picks = new Map();
for (const v of videos) {
  const { clips } = pools.get(v.id);
  const kept = clips.find((c) => c.remoteId === previous[v.id]?.remoteId);
  if (kept && !taken.has(kept.remoteId)) {
    picks.set(v.id, kept);
    taken.add(kept.remoteId);
  }
}
const out = {};
for (const v of videos) {
  const { query, clips } = pools.get(v.id);
  let chosen = picks.get(v.id);
  if (!chosen) {
    chosen = clips.find((c) => !taken.has(c.remoteId));
    if (!chosen) {
      console.warn(`${v.id}  no unused clip for "${query}", skipped`);
      continue;
    }
    taken.add(chosen.remoteId);
  }
  const { srcWidth, ...picked } = chosen;
  void srcWidth;
  const clip = { query, ...picked };
  if (store) {
    const file = new URL(`../public/previews/${v.id}.mp4`, import.meta.url);
    const res = await fetch(clip.mp4);
    if (!res.ok) throw new Error(`download ${res.status} for ${clip.mp4}`);
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    clip.mp4 = `/previews/${v.id}.mp4`;
  }
  out[v.id] = clip;
  console.log(`${v.id}  ${query.padEnd(28)}  ${clip.width}px  ${(clip.bytes / 1e6).toFixed(1)} MB  by ${clip.author}`);
}
// Cover images: each clip's poster frame, saved locally (Pixabay doesn't allow permanent hotlinking of
// images). Named after the clip, so a frame is only downloaded again when the clip changes.
const postersDir = new URL("../public/posters/", import.meta.url);
mkdirSync(postersDir, { recursive: true });
const hasCwebp = spawnSync("cwebp", ["-version"]).status === 0;
const keep = new Set();
for (const [id, clip] of Object.entries(out)) {
  const base = `${id}-${clip.remoteId}-hd`;
  const jpg = new URL(`${base}.jpg`, postersDir);
  if (!existsSync(jpg)) {
    const res = await fetch(clip.poster);
    if (!res.ok) throw new Error(`poster ${res.status} for ${clip.poster}`);
    writeFileSync(jpg, Buffer.from(await res.arrayBuffer()));
  }
  keep.add(`${base}.jpg`);
  const cover = { jpg: `/posters/${base}.jpg`, width: 1280, height: 720 };
  // WebP versions: made with cwebp when it's installed; without it, existing ones are kept (never deleted)
  let webpOk = true;
  for (const [suffix, w] of [["", 1280], ["-640", 640]]) {
    const webp = new URL(`${base}${suffix}.webp`, postersDir);
    if (!existsSync(webp) && hasCwebp) {
      const args = ["-quiet", "-q", "80", "-m", "6", ...(w ? ["-resize", String(w), "0"] : []), fileURLToPath(jpg), "-o", fileURLToPath(webp)];
      if (spawnSync("cwebp", args).status !== 0) throw new Error(`cwebp failed for ${base}`);
    }
    if (existsSync(webp)) keep.add(`${base}${suffix}.webp`);
    else webpOk = false;
  }
  if (webpOk) {
    cover.webp = `/posters/${base}.webp`;
    cover.webp640 = `/posters/${base}-640.webp`;
  } else {
    console.warn(`${id}  no WebP cover (install cwebp to make one), JPEG only`);
  }
  clip.cover = cover;
}
for (const f of readdirSync(postersDir)) if (!keep.has(f)) rmSync(new URL(f, postersDir)); // frames of replaced clips

writeFileSync(outFile, JSON.stringify(out, null, 2) + "\n");
if (queried) {
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(cacheFile, JSON.stringify({ at: Date.now(), raw }));
}
const total = Object.values(out).reduce((n, c) => n + c.bytes, 0);
console.log(`\nWrote ${Object.keys(out).length} previews (${(total / 1e6).toFixed(0)} MB total, ${queried} API calls, rest from 24 h cache)${store ? ", files in public/previews/" : ""}`);
