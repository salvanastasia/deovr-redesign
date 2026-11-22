/*
 * Picks a small palette from an image for ambient backgrounds: the average colour of three
 * vertical bands (left, centre, right), pushed toward more saturation and kept dark enough for
 * white text on top. Same-origin images only (canvas read-back).
 */
export type Rgb = [number, number, number];

const cache = new Map<string, Rgb[]>();
const FALLBACK: Rgb[] = [
  [38, 40, 52],
  [52, 44, 40],
  [30, 36, 48],
];

function toHsl([r, g, b]: Rgb): [number, number, number] {
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === R ? (G - B) / d + (G < B ? 6 : 0) : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return [h / 6, s, l];
}

function fromHsl([h, s, l]: [number, number, number]): Rgb {
  if (s === 0) return [l * 255, l * 255, l * 255].map(Math.round) as Rgb;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map((v) => Math.round(v * 255)) as Rgb;
}

/** richer and much darker: a deep coloured glow behind white text */
function grade(c: Rgb): Rgb {
  const [h, s, l] = toHsl(c);
  return fromHsl([h, Math.min(1, s * 1.4 + 0.06), Math.min(0.26, Math.max(0.08, l * 0.5))]);
}

export function paletteOf(src: string): Promise<Rgb[]> {
  const hit = cache.get(src);
  if (hit) return Promise.resolve(hit);
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      try {
        const W = 48, H = 27;
        const canvas = document.createElement("canvas");
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return resolve(FALLBACK);
        ctx.drawImage(img, 0, 0, W, H);
        const data = ctx.getImageData(0, 0, W, H).data;
        // hue buckets weighted by saturation: the colours that give the picture its character
        const buckets = Array.from({ length: 12 }, () => ({ r: 0, g: 0, b: 0, w: 0, n: 0 }));
        let ar = 0, ag = 0, ab = 0;
        for (let i = 0; i < data.length; i += 4) {
          const c: Rgb = [data[i], data[i + 1], data[i + 2]];
          ar += c[0];
          ag += c[1];
          ab += c[2];
          const [h, sat, l] = toHsl(c);
          if (l < 0.08 || l > 0.94) continue; // ignore near-black / near-white
          const k = Math.min(11, Math.floor(h * 12));
          const w = 0.15 + sat;
          buckets[k].r += c[0] * w;
          buckets[k].g += c[1] * w;
          buckets[k].b += c[2] * w;
          buckets[k].w += w;
          buckets[k].n++;
        }
        const n = data.length / 4;
        const mean: Rgb = [ar / n, ag / n, ab / n].map(Math.round) as Rgb;
        const ranked = buckets
          .map((b, k) => ({ k, score: b.w, c: b.w ? ([b.r / b.w, b.g / b.w, b.b / b.w].map(Math.round) as Rgb) : mean }))
          .filter((b) => b.score > 0)
          .sort((a, b) => b.score - a.score);
        // first three that are at least two buckets apart on the hue wheel
        const picked: Rgb[] = [];
        const used: number[] = [];
        for (const b of ranked) {
          if (used.every((u) => Math.min(Math.abs(u - b.k), 12 - Math.abs(u - b.k)) >= 2)) {
            picked.push(b.c);
            used.push(b.k);
          }
          if (picked.length === 3) break;
        }
        // not enough distinct hues (e.g. monochrome footage): fill with darker / lighter variants
        while (picked.length < 3) {
          const base = picked[0] ?? mean;
          const [h, sat, l] = toHsl(base);
          picked.push(fromHsl([h, sat, picked.length === 1 ? l * 0.6 : Math.min(0.6, l * 1.3)]));
        }
        const bands = [picked[1], picked[0], picked[2]].map(grade);
        cache.set(src, bands);
        resolve(bands);
      } catch {
        resolve(FALLBACK);
      }
    };
    img.onerror = () => resolve(FALLBACK);
    img.src = src;
  });
}

export const rgb = (c: Rgb) => `rgb(${c[0]} ${c[1]} ${c[2]})`;
