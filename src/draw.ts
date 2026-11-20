import type { Program } from "./data";

const mono = '"IBM Plex Mono", ui-monospace, monospace';

export function drawFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  program: Program,
  time: number,
  eye: number,
  yaw: number,
) {
  ctx.fillStyle = program.field;
  ctx.fillRect(0, 0, w, h);

  const shift = eye * Math.min(w, h) * 0.028 + (yaw * Math.PI / 180) * w * 0.42;
  for (const extra of [-w, 0, w]) {
    ctx.save();
    ctx.translate(shift + extra, 0);
    drawMotif(ctx, w, h, program, time);
    drawLabel(ctx, w, h, program);
    ctx.restore();
  }

  vignette(ctx, w, h);
  ticks(ctx, w, h, program.ink);
  grain(ctx, w, h, time);
}

function drawMotif(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  program: Program,
  time: number,
) {
  switch (program.motif) {
    case "rule":
      drawRule(ctx, w, h, program, time);
      break;
    case "circle":
      drawCircle(ctx, w, h, program, time);
      break;
    case "cross":
      drawCross(ctx, w, h, program, time);
      break;
    case "arc":
      drawArc(ctx, w, h, program, time);
      break;
    case "grid":
      drawGrid(ctx, w, h, program, time);
      break;
    case "slash":
      drawSlash(ctx, w, h, program, time);
      break;
  }
}

function drawRule(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  program: Program,
  time: number,
) {
  const band = w * 0.085;
  const x = ((time * 22 + w * 0.62) % (w + band)) - band;
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = program.accent;
  ctx.fillRect(x, 0, band, h);
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = program.ink;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.64);
  ctx.lineTo(w, h * 0.64);
  ctx.stroke();
  const scan = ((time * 0.06) % 1) * h;
  ctx.globalAlpha = 0.28;
  ctx.beginPath();
  ctx.moveTo(0, scan);
  ctx.lineTo(w, scan);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawCircle(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  program: Program,
  time: number,
) {
  const cx = w * 0.5;
  const cy = h * 0.48;
  const r = Math.min(w, h) * 0.28;
  ctx.strokeStyle = program.ink;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.28, -0.5, Math.PI * 0.85);
  ctx.stroke();
  const ox = Math.sin(time * 0.32) * r * 0.48 + r * 0.2;
  const oy = Math.cos(time * 0.21) * r * 0.12;
  ctx.globalAlpha = 1;
  ctx.fillStyle = program.accent;
  ctx.beginPath();
  ctx.arc(cx + ox, cy + oy, r * 0.26, 0, Math.PI * 2);
  ctx.fill();
}

function drawCross(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  program: Program,
  time: number,
) {
  ctx.strokeStyle = program.ink;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  ctx.moveTo(w * 0.1, h * 0.5);
  ctx.lineTo(w * 0.9, h * 0.5);
  ctx.moveTo(w * 0.5, h * 0.14);
  ctx.lineTo(w * 0.5, h * 0.86);
  ctx.stroke();
  const px = w * 0.5 + Math.sin(time * 0.38) * w * 0.16;
  const py = h * 0.5 + Math.cos(time * 0.24) * h * 0.14;
  ctx.globalAlpha = 1;
  ctx.strokeStyle = program.accent;
  ctx.strokeRect(px - 8, py - 8, 16, 16);
  ctx.fillStyle = program.ink;
  ctx.globalAlpha = 0.72;
  ctx.font = `500 ${Math.max(11, w * 0.018)}px ${mono}`;
  ctx.fillText(`X ${Math.round(px).toString().padStart(4, "0")}`, w * 0.1, h * 0.22);
  ctx.fillText(`Y ${Math.round(py).toString().padStart(4, "0")}`, w * 0.1, h * 0.22 + Math.max(16, w * 0.022));
  ctx.globalAlpha = 1;
}

function drawArc(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  program: Program,
  time: number,
) {
  const cx = w * 0.5;
  const cy = h * 0.96;
  const r = Math.min(w, h) * 0.78;
  ctx.strokeStyle = program.accent;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = Math.max(24, w * 0.038);
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI, Math.PI * 2);
  ctx.stroke();
  const sweep = 0.55 + ((time * 0.28) % (Math.PI - 0.55));
  ctx.globalAlpha = 1;
  ctx.strokeStyle = program.ink;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI, Math.PI + sweep);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w * 0.08, h * 0.62);
  ctx.lineTo(w * 0.92, h * 0.62);
  ctx.stroke();
}

function drawGrid(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  program: Program,
  time: number,
) {
  const step = Math.max(32, Math.round(Math.min(w, h) / 9));
  ctx.strokeStyle = program.ink;
  ctx.globalAlpha = 0.26;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = step; x < w; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let y = step; y < h; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();
  const cols = Math.max(1, Math.floor(w / step));
  const rows = Math.max(1, Math.floor(h / step));
  const i = Math.floor(time * 0.7);
  const col = 1 + ((i * 3) % Math.max(1, cols - 2));
  const row = 1 + (Math.floor(i / 2) % Math.max(1, rows - 2));
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = program.accent;
  ctx.fillRect(col * step, row * step, step, step);
  ctx.globalAlpha = 1;
}

function drawSlash(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  program: Program,
  time: number,
) {
  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);
  ctx.rotate(-0.42);
  const travel = ((time * 26 + w * 0.15) % (w + 180)) - w * 0.55;
  ctx.fillStyle = program.accent;
  ctx.globalAlpha = 0.9;
  ctx.fillRect(travel, -h, w * 0.07, h * 2);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = program.ink;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-w, h * 0.08);
  ctx.lineTo(w, h * 0.08);
  ctx.stroke();
  ctx.restore();
}

function drawLabel(ctx: CanvasRenderingContext2D, w: number, h: number, program: Program) {
  ctx.save();
  ctx.fillStyle = program.ink;
  ctx.globalAlpha = 0.82;
  ctx.font = `500 ${Math.max(12, w * 0.02)}px ${mono}`;
  ctx.fillText(program.index, 22, 34);
  ctx.globalAlpha = 0.48;
  ctx.font = `400 ${Math.max(10, w * 0.014)}px ${mono}`;
  const tag = program.live ? "LIVE" : program.optics === "flat" ? "FLAT" : `${program.optics}°`;
  ctx.fillText(tag, 22, h - 20);
  ctx.restore();
}

function ticks(ctx: CanvasRenderingContext2D, w: number, h: number, ink: string) {
  const margin = 14;
  const length = 9;
  const corners = [
    [margin, margin, 1, 1],
    [w - margin, margin, -1, 1],
    [margin, h - margin, 1, -1],
    [w - margin, h - margin, -1, -1],
  ] as const;
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.globalAlpha = 0.32;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const [x, y, sx, sy] of corners) {
    ctx.moveTo(x, y + length * sy);
    ctx.lineTo(x, y);
    ctx.lineTo(x + length * sx, y);
  }
  ctx.stroke();
  ctx.restore();
}

function vignette(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const gradient = ctx.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.72);
  gradient.addColorStop(0, "rgba(0,0,0,0)");
  gradient.addColorStop(1, "rgba(0,0,0,0.38)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
}

const posters = new Map<string, HTMLImageElement>();

export function posterOf(src: string) {
  let image = posters.get(src);
  if (!image) {
    image = new Image();
    image.src = src;
    posters.set(src, image);
  }
  return image;
}

export function drawPoster(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  w: number,
  h: number,
  time: number,
  yaw: number,
) {
  if (!image.complete || image.naturalWidth < 2) return false;
  ctx.fillStyle = "#070708";
  ctx.fillRect(0, 0, w, h);
  const cover = Math.max(w / image.naturalWidth, h / image.naturalHeight) * 1.08;
  const dw = image.naturalWidth * cover;
  const dh = image.naturalHeight * cover;
  const drift = Math.sin(time * 0.12) * Math.min(18, w * 0.02);
  const ox = (w - dw) / 2 + yaw * 0.35 + drift;
  const oy = (h - dh) / 2;
  ctx.drawImage(image, ox, oy, dw, dh);
  vignette(ctx, w, h);
  return true;
}

function grain(ctx: CanvasRenderingContext2D, w: number, h: number, time: number) {
  let seed = Math.floor(time * 8) * 997 + 13;
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < 70; i += 1) {
    seed = (seed * 16807 + 11) % 2147483647;
    const x = ((seed % 10000) / 10000) * w;
    seed = (seed * 16807 + 11) % 2147483647;
    const y = ((seed % 10000) / 10000) * h;
    ctx.globalAlpha = 0.045;
    ctx.fillRect(x, y, 1.4, 1.4);
  }
  ctx.globalAlpha = 1;
}
