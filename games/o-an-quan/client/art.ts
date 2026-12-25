/** Everything painted by code: the tiled yard with the chalked board, the banana leaves, the
 * pebbles and the two mandarins. All of it is painted once per window size. */
import type { Layout, Rect } from './layout.js';

/** A seeded random source in [0, 1), so that the yard looks the same on every visit. */
export function dice(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Canvas = HTMLCanvasElement;
type Ctx = CanvasRenderingContext2D;

export function canvasOf(width: number, height: number): [Canvas, Ctx] {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(width));
  canvas.height = Math.max(1, Math.ceil(height));
  return [canvas, canvas.getContext('2d') as Ctx];
}

/** Grain to lay over a surface: grey specks around the middle, for `overlay`. */
function grain(size: number, seed: number, strength: number) {
  const [canvas, ctx] = canvasOf(size, size);
  const image = ctx.createImageData(size, size);
  const rng = dice(seed);
  for (let i = 0; i < image.data.length; i += 4) {
    const v = 128 + (rng() - 0.5) * strength;
    image.data[i] = image.data[i + 1] = image.data[i + 2] = v;
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export interface Scenery {
  width: number;
  height: number;
  layout: Layout;
  leaves: Rect[];
  low: boolean;
}

/** The yard: worn terracotta tiles in the shade of a tree, the chalked board and the leaves. */
export function paintYard(ctx: Ctx, { width, height, layout, leaves, low }: Scenery) {
  const rng = dice(12);
  const tile = Math.max(70, layout.ch * 0.98);
  ctx.fillStyle = '#87452f';
  ctx.fillRect(0, 0, width, height);
  const cx = layout.board.x + layout.board.width / 2;
  const cy = layout.board.y + layout.board.height / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.PI / 4);
  const reach = Math.ceil(Math.hypot(width, height) / 2 / tile) + 1;
  const gap = tile * 0.022;
  for (let row = -reach; row < reach; row++) {
    for (let col = -reach; col < reach; col++) {
      const light = 46 + (rng() - 0.5) * 6;
      const hue = 14 + (rng() - 0.5) * 7;
      const [x, y] = [col * tile + gap, row * tile + gap];
      const side = tile - gap * 2;
      const face = ctx.createLinearGradient(x, y, x + side, y + side);
      face.addColorStop(0, `hsl(${hue} 43% ${light + 2}%)`);
      face.addColorStop(1, `hsl(${hue} 45% ${light - 3}%)`);
      ctx.fillStyle = face;
      ctx.beginPath();
      ctx.roundRect(x, y, side, side, tile * 0.03);
      ctx.fill();
      // Worn patches and a few nicks.
      for (let i = 0; i < 3; i++) {
        const r = side * (0.1 + rng() * 0.22);
        const [px, py] = [x + r + rng() * (side - r * 2), y + r + rng() * (side - r * 2)];
        const worn = ctx.createRadialGradient(px, py, 0, px, py, r);
        const tone = rng() < 0.5 ? '255 214 176' : '66 24 12';
        worn.addColorStop(0, `rgb(${tone} / 0.09)`);
        worn.addColorStop(1, `rgb(${tone} / 0)`);
        ctx.fillStyle = worn;
        ctx.fillRect(px - r, py - r, r * 2, r * 2);
      }
      for (let i = 0; i < 7; i++) {
        ctx.fillStyle = rng() < 0.5 ? 'rgb(60 20 10 / 0.28)' : 'rgb(255 220 190 / 0.16)';
        ctx.beginPath();
        ctx.arc(x + rng() * side, y + rng() * side, 0.5 + rng() * 1.1, 0, 7);
        ctx.fill();
      }
    }
  }
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = ctx.createPattern(grain(256, 5, 90), 'repeat') as CanvasPattern;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
  chalkBoard(ctx, layout);
  for (const [i, leaf] of leaves.entries()) paintLeaf(ctx, leaf, 31 + i, i === 1);
  if (!low) shade(ctx, width, height);
  const dusk = ctx.createRadialGradient(
    cx,
    cy,
    Math.min(width, height) * 0.45,
    cx,
    cy,
    Math.hypot(width, height) * 0.6,
  );
  dusk.addColorStop(0, 'rgb(24 10 12 / 0)');
  dusk.addColorStop(1, 'rgb(24 10 12 / 0.5)');
  ctx.fillStyle = dusk;
  ctx.fillRect(0, 0, width, height);
}

/** The shade of a banyan's leaves, with soft suns between them. */
function shade(ctx: Ctx, width: number, height: number) {
  const scale = 0.25;
  const [dark, d] = canvasOf(width * scale, height * scale);
  const rng = dice(77);
  const [w, h] = [dark.width, dark.height];
  d.fillStyle = '#5b3a4a';
  d.fillRect(0, 0, w, h);
  d.globalCompositeOperation = 'destination-out';
  d.filter = `blur(${Math.max(2, h * 0.018)}px)`;
  const unit = Math.min(w, h);
  for (let i = 0; i < 46; i++) {
    const r = unit * (0.05 + rng() * 0.13);
    d.globalAlpha = 0.35 + rng() * 0.5;
    d.beginPath();
    d.ellipse(rng() * w, rng() * h, r * 1.35, r, -0.6 + rng() * 0.4, 0, 7);
    d.fill();
  }
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = 0.4;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(dark, 0, 0, width, height);
  ctx.restore();
}

/** A line of chalk: a few strokes that miss each other a little, with crumbs beside it. */
function chalk(ctx: Ctx, points: [number, number][], thick: number, rng: () => number) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let pass = 0; pass < 5; pass++) {
    const off = () => (rng() - 0.5) * thick * 0.7;
    ctx.strokeStyle = `rgb(255 250 238 / ${0.3 + rng() * 0.14})`;
    ctx.lineWidth = thick * (0.35 + rng() * 0.4);
    ctx.setLineDash([thick * (5 + rng() * 14), thick * (0.1 + rng() * 0.5)]);
    ctx.beginPath();
    const [dx, dy] = [off(), off()];
    for (const [i, [x, y]] of points.entries()) {
      if (i) ctx.lineTo(x + dx + off() * 0.25, y + dy + off() * 0.25);
      else ctx.moveTo(x + dx, y + dy);
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgb(255 250 238 / 0.4)';
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1] as [number, number];
    const [bx, by] = points[i] as [number, number];
    const crumbs = Math.hypot(bx - ax, by - ay) / 5;
    for (let k = 0; k < crumbs; k++) {
      const p = rng();
      ctx.beginPath();
      ctx.arc(
        ax + (bx - ax) * p + (rng() - 0.5) * thick * 2.6,
        ay + (by - ay) * p + (rng() - 0.5) * thick * 2.6,
        rng() * thick * 0.18,
        0,
        7,
      );
      ctx.fill();
    }
  }
}

/** The way round a mandarin's half circle; `right` for place 5. */
export function halfRound({ board, cw, ch }: Layout, right: boolean, inset = 0) {
  const points: [number, number][] = [];
  const edge = right ? board.x + cw * 6 : board.x + cw;
  for (let i = 0; i <= 36; i++) {
    const a = -Math.PI / 2 + (i / 36) * Math.PI;
    const out = Math.cos(a) * (cw - inset);
    points.push([edge + (right ? out : -out), board.y + ch + Math.sin(a) * (ch - inset)]);
  }
  return points;
}

function chalkBoard(ctx: Ctx, layout: Layout) {
  const { board, cw, ch } = layout;
  const rng = dice(4);
  const thick = Math.max(2.6, ch * 0.04);
  const [left, right] = [board.x + cw, board.x + cw * 6];
  const [top, mid, bottom] = [board.y, board.y + ch, board.y + ch * 2];
  // Chalk dust rubbed into the tiles.
  ctx.fillStyle = 'rgb(255 240 220 / 0.045)';
  ctx.fillRect(left, top, right - left, bottom - top);
  /** A stroke by hand: it bends a little on its way. */
  const line = (ax: number, ay: number, bx: number, by: number) => {
    const points: [number, number][] = [];
    const bend = (rng() - 0.5) * thick * 1.3;
    for (let i = 0; i <= 12; i++) {
      const p = i / 12;
      const off = Math.sin(p * Math.PI) * bend;
      points.push([
        ax + (bx - ax) * p + (ay === by ? 0 : off),
        ay + (by - ay) * p + (ay === by ? off : 0),
      ]);
    }
    chalk(ctx, points, thick, rng);
  };
  const over = thick * 0.8;
  line(left - over, top, right + over, top);
  line(left - over, mid, right + over, mid);
  line(left - over, bottom, right + over, bottom);
  for (let i = 0; i <= 5; i++) line(left + cw * i, top - over, left + cw * i, bottom + over);
  chalk(ctx, halfRound(layout, false), thick, rng);
  chalk(ctx, halfRound(layout, true), thick, rng);
}

/** A piece of banana leaf to lay taken stones on. */
function paintLeaf(ctx: Ctx, { x, y, width, height }: Rect, seed: number, turned: boolean) {
  if (width < 20 || height < 16) return;
  const rng = dice(seed);
  const [canvas, c] = canvasOf(width * 2, height * 2);
  c.scale(2, 2);
  if (turned) {
    c.translate(width, height);
    c.rotate(Math.PI);
  }
  const mid = height * 0.52;
  const half = (p: number) =>
    height *
    0.45 *
    Math.min(1, Math.sin(Math.min(1, p * 1.25 + 0.16) * Math.PI * 0.5)) *
    (p > 0.72 ? Math.sqrt(Math.max(0, 1 - ((p - 0.72) / 0.28) ** 2)) : 1);
  const edge: [number, number][] = [];
  const along = 40;
  const tears = new Set(Array.from({ length: 5 }, () => 4 + Math.floor(rng() * (along - 12))));
  for (const side of [-1, 1]) {
    for (let k = 0; k <= along; k++) {
      const i = side < 0 ? k : along - k;
      const p = i / along;
      const torn = tears.has(side < 0 ? i : i + 3) ? 0.72 : 1;
      edge.push([width * (0.03 + p * 0.94), mid + side * half(p) * torn * (0.97 + rng() * 0.05)]);
    }
  }
  const shape = new Path2D();
  for (const [i, [px, py]] of edge.entries()) i ? shape.lineTo(px, py) : shape.moveTo(px, py);
  shape.closePath();
  const green = c.createLinearGradient(0, 0, 0, height);
  green.addColorStop(0, '#5f9a3f');
  green.addColorStop(0.5, '#8fbe58');
  green.addColorStop(0.54, '#6aa445');
  green.addColorStop(1, '#3e7a35');
  c.fillStyle = green;
  c.fill(shape);
  c.save();
  c.clip(shape);
  for (let i = 0; i < width / 3; i++) {
    const px = i * 3 + rng() * 2;
    c.strokeStyle = rng() < 0.5 ? 'rgb(28 70 22 / 0.2)' : 'rgb(214 240 150 / 0.17)';
    c.lineWidth = 0.6 + rng() * 0.8;
    c.beginPath();
    c.moveTo(px, mid);
    c.quadraticCurveTo(px + 8, mid - height * 0.25, px + 20, 0);
    c.moveTo(px, mid);
    c.quadraticCurveTo(px + 8, mid + height * 0.25, px + 20, height);
    c.stroke();
  }
  c.strokeStyle = '#d3e59a';
  c.lineWidth = Math.max(2.4, height * 0.045);
  c.beginPath();
  c.moveTo(0, mid);
  c.lineTo(width, mid);
  c.stroke();
  c.strokeStyle = 'rgb(50 90 30 / 0.5)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(0, mid + height * 0.03);
  c.lineTo(width, mid + height * 0.03);
  c.stroke();
  c.restore();
  c.strokeStyle = 'rgb(216 236 150 / 0.55)';
  c.lineWidth = 1;
  c.stroke(shape);
  ctx.save();
  ctx.shadowColor = 'rgb(30 8 4 / 0.6)';
  ctx.shadowBlur = height * 0.12;
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 4;
  ctx.drawImage(canvas, x, y, width, height);
  ctx.restore();
}

/** Body, light and dark of each kind of pebble. */
const PEBBLES: [string, string, string][] = [
  ['#a9aeb0', '#eef0ee', '#51585d'],
  ['#e8e0cd', '#ffffff', '#978a72'],
  ['#5f6a73', '#b3bfc6', '#262d34'],
  ['#d9b98a', '#fff1d3', '#80603a'],
  ['#8b9a8c', '#dbe6d8', '#414d44'],
  ['#f3efe6', '#ffffff', '#a59d90'],
  ['#4a4346', '#a0979b', '#1c181b'],
  ['#c9c5bd', '#fbfaf6', '#6d675e'],
];
export const LOOKS = PEBBLES.length * 2;

/** The outline of a pebble of radius 1: an uneven round, a little wider than high. */
function outline(ctx: Ctx, r: number, squash: number, wobble: number, rng: () => number) {
  const n = 9;
  const points = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const d = r * (1 - rng() * wobble);
    return [Math.cos(a) * d, Math.sin(a) * d * squash] as const;
  });
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = points[i] as readonly [number, number];
    const b = points[(i + 1) % n] as readonly [number, number];
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const;
    if (i) ctx.quadraticCurveTo(a[0], a[1], m[0], m[1]);
    else {
      const z = points[n - 1] as readonly [number, number];
      ctx.moveTo((z[0] + a[0]) / 2, (z[1] + a[1]) / 2);
      ctx.quadraticCurveTo(a[0], a[1], m[0], m[1]);
    }
  }
  ctx.closePath();
}

/** How far a sprite goes beyond its stone's radius. */
export const MARGIN = 1.25;

/** A pebble of radius `r` device px. */
export function paintPebble(r: number, look: number): Canvas {
  const size = r * MARGIN * 2;
  const [canvas, ctx] = canvasOf(size, size);
  const rng = dice(100 + look);
  const [body, light, dark] = PEBBLES[look % PEBBLES.length] as [string, string, string];
  ctx.translate(size / 2, size / 2);
  ctx.rotate(rng() * Math.PI);
  outline(ctx, r * 1.12, 0.84 + rng() * 0.1, 0.12, rng);
  ctx.rotate(0);
  const turn = ctx.getTransform();
  ctx.save();
  ctx.clip();
  ctx.setTransform(1, 0, 0, 1, size / 2, size / 2);
  const round = ctx.createRadialGradient(-r * 0.38, -r * 0.42, r * 0.05, 0, 0, r * 1.15);
  round.addColorStop(0, light);
  round.addColorStop(0.42, body);
  round.addColorStop(1, dark);
  ctx.fillStyle = round;
  ctx.fillRect(-size, -size, size * 2, size * 2);
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = rng() < 0.6 ? 'rgb(30 24 20 / 0.22)' : 'rgb(255 255 255 / 0.3)';
    ctx.beginPath();
    ctx.arc((rng() - 0.5) * r * 2, (rng() - 0.5) * r * 2, r * (0.02 + rng() * 0.05), 0, 7);
    ctx.fill();
  }
  if (rng() < 0.5) {
    ctx.strokeStyle = 'rgb(255 255 255 / 0.42)';
    ctx.lineWidth = r * 0.09;
    ctx.beginPath();
    const y = (rng() - 0.5) * r * 0.8;
    ctx.moveTo(-r * 1.2, y);
    ctx.quadraticCurveTo(0, y + r * (0.2 + rng() * 0.4), r * 1.2, y - r * 0.2);
    ctx.stroke();
  }
  // Light that comes back from the tiles.
  const back = ctx.createRadialGradient(r * 0.45, r * 0.6, 0, r * 0.45, r * 0.6, r * 0.7);
  back.addColorStop(0, 'rgb(236 138 90 / 0.3)');
  back.addColorStop(1, 'rgb(236 138 90 / 0)');
  ctx.fillStyle = back;
  ctx.fillRect(-size, -size, size * 2, size * 2);
  ctx.restore();
  ctx.setTransform(turn);
  ctx.setTransform(1, 0, 0, 1, size / 2, size / 2);
  gloss(ctx, r, 0.55);
  return canvas;
}

function gloss(ctx: Ctx, r: number, strength: number) {
  ctx.save();
  ctx.translate(-r * 0.36, -r * 0.42);
  ctx.rotate(-0.6);
  const shine = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.36);
  shine.addColorStop(0, `rgb(255 255 255 / ${strength})`);
  shine.addColorStop(1, 'rgb(255 255 255 / 0)');
  ctx.scale(1, 0.55);
  ctx.fillStyle = shine;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
}

/** A mandarin: a big polished stone, jade or lapis, veined with gold. */
export function paintQuan(r: number, which: 0 | 1): Canvas {
  const size = r * MARGIN * 2;
  const [canvas, ctx] = canvasOf(size, size);
  const rng = dice(which ? 912 : 905);
  const [light, body, dark] = which
    ? ['#7fa6e8', '#2f539f', '#101d47']
    : ['#8fe0b4', '#23805c', '#06301f'];
  ctx.translate(size / 2, size / 2);
  outline(ctx, r * 1.08, 0.95, 0.07, rng);
  ctx.save();
  ctx.clip();
  const round = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.05, 0, 0, r * 1.12);
  round.addColorStop(0, light as string);
  round.addColorStop(0.45, body as string);
  round.addColorStop(1, dark as string);
  ctx.fillStyle = round;
  ctx.fillRect(-size, -size, size * 2, size * 2);
  const vein = (tone: string, width: number) => {
    ctx.strokeStyle = tone;
    ctx.lineWidth = width;
    ctx.beginPath();
    let [x, y] = [-r * 1.2, (rng() - 0.5) * r * 1.6];
    ctx.moveTo(x, y);
    while (x < r * 1.2) {
      const [nx, ny] = [x + r * (0.2 + rng() * 0.3), y + (rng() - 0.45) * r * 0.5];
      ctx.quadraticCurveTo(x + r * 0.1, y + (rng() - 0.5) * r * 0.3, nx, ny);
      [x, y] = [nx, ny];
    }
    ctx.stroke();
  };
  for (let i = 0; i < 4; i++) vein('rgb(255 255 255 / 0.16)', r * 0.1);
  for (let i = 0; i < 3; i++) vein('rgb(255 214 122 / 0.8)', r * (0.025 + rng() * 0.035));
  const rim = ctx.createRadialGradient(0, 0, r * 0.8, 0, 0, r * 1.1);
  rim.addColorStop(0, 'rgb(0 0 0 / 0)');
  rim.addColorStop(1, 'rgb(0 0 0 / 0.35)');
  ctx.fillStyle = rim;
  ctx.fillRect(-size, -size, size * 2, size * 2);
  ctx.restore();
  gloss(ctx, r, 0.95);
  return canvas;
}

/** A soft round shadow of radius `r`. */
export function paintShadow(r: number): Canvas {
  const size = r * 3;
  const [canvas, ctx] = canvasOf(size, size);
  const soft = ctx.createRadialGradient(size / 2, size / 2, r * 0.35, size / 2, size / 2, r * 1.45);
  soft.addColorStop(0, 'rgb(38 10 6 / 0.62)');
  soft.addColorStop(0.55, 'rgb(38 10 6 / 0.36)');
  soft.addColorStop(1, 'rgb(38 10 6 / 0)');
  ctx.fillStyle = soft;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}
