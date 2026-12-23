/**
 * Textures painted on canvases: the lacquered board with its mother-of-pearl track, the drum's
 * bronze face, the table's wood, a lantern's paper and a red envelope.
 */
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { HOME } from '../server/game/model.js';
import { GOLD, lacquerOf } from './colors.js';
import {
  type Cell,
  FRAME,
  GRID,
  homeCells,
  LOOP,
  startCell,
  turnCell,
  turnsFor,
  yardCentre,
} from './layout.js';

type Ctx = CanvasRenderingContext2D;

function canvas(w: number, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext('2d') as Ctx };
}

function texture(c: HTMLCanvasElement) {
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** A small seeded random, so everything looks the same every time. */
export function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** `hex` darker (`k` below 0) or lighter. */
function shade(hex: string, k: number) {
  const n = Number.parseInt(hex.slice(1), 16);
  const f = (v: number) =>
    Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/** A gold cloud, the lacquer painter's motif: three curls on a trailing line. */
function cloud(ctx: Ctx, x: number, y: number, r: number, turn = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.lineWidth = r * 0.1;
  ctx.lineCap = 'round';
  for (const [dx, dy, s] of [
    [0, 0, 1],
    [1.25, 0.3, 0.72],
    [-1.2, 0.34, 0.66],
  ] as const) {
    ctx.beginPath();
    for (let t = 0; t < 10; t += 0.1) {
      const k = s * r * (1 - t / 11.5);
      ctx.lineTo(dx * r + Math.cos(t + 2.6) * k, dy * r + Math.sin(t + 2.6) * k * 0.82);
    }
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-r * 2.4, r * 0.95);
  ctx.quadraticCurveTo(0, r * 1.35, r * 2.6, r * 0.85);
  ctx.stroke();
  ctx.restore();
}

/** The board's face with its frame, as `viewer` sees it: their yard at the near left, and every
 * number the right way up. */
export function boardTexture(viewer: number, size: number) {
  const { c, ctx } = canvas(size);
  const u = size / (FRAME * 2);
  const edge = (FRAME - GRID / 2) * u;
  const rand = seeded(7);
  const turned = (cell: Cell) => turnCell(cell, turnsFor(viewer));
  const gold = ctx.createLinearGradient(0, 0, size, size);
  for (const [at, color] of [
    [0, '#ffe09a'],
    [0.3, '#e2ab48'],
    [0.5, '#ffe6a8'],
    [0.72, '#d99f3c'],
    [1, '#f7d583'],
  ] as const)
    gold.addColorStop(at, color);

  const ground = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size * 0.72);
  ground.addColorStop(0, '#7a1c12');
  ground.addColorStop(0.55, '#5a120c');
  ground.addColorStop(1, '#3d0a08');
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, size, size);
  // Gold leaf dusted into the lacquer.
  for (let i = 0; i < 1500; i++) {
    ctx.fillStyle = `rgba(255, 205, 110, ${0.05 + rand() * 0.3})`;
    const s = (0.4 + rand() * 1.3) * (size / 2048) * 1.6;
    ctx.fillRect(rand() * size, rand() * size, s, s);
  }

  // The frame: a key fret between two gilt lines.
  ctx.strokeStyle = gold;
  const line = (inset: number, width: number) => {
    ctx.lineWidth = width * u;
    ctx.strokeRect(inset * u, inset * u, size - inset * 2 * u, size - inset * 2 * u);
  };
  line(0.14, 0.045);
  line(0.66, 0.045);
  ctx.lineWidth = u * 0.045;
  ctx.globalAlpha = 0.85;
  const count = 34;
  const pitch = (FRAME * 2 - 1.6) / count;
  for (let side = 0; side < 4; side++) {
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate((side * Math.PI) / 2);
    ctx.translate(-size / 2, -size / 2);
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const x = (0.8 + i * pitch) * u;
      const s = pitch * u;
      const [y0, y1] = [0.24 * u, 0.56 * u];
      ctx.moveTo(x + s * 0.06, y1);
      ctx.lineTo(x + s * 0.06, y0);
      ctx.lineTo(x + s * 0.8, y0);
      ctx.lineTo(x + s * 0.8, y1 - 0.02 * u);
      ctx.lineTo(x + s * 0.34, y1 - 0.02 * u);
      ctx.lineTo(x + s * 0.34, y0 + 0.13 * u);
      ctx.lineTo(x + s * 0.56, y0 + 0.13 * u);
    }
    ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.translate(edge, edge);

  for (let color = 0; color < 4; color++) {
    const middle = turned(yardCentre(color));
    const [cx, cy] = [(middle.x + 0.5) * u, (middle.y + 0.5) * u];
    const base = lacquerOf(color);
    ctx.save();
    ctx.translate(cx, cy);
    const half = 2.86 * u;
    ctx.beginPath();
    ctx.roundRect(-half, -half, half * 2, half * 2, u * 0.55);
    const g = ctx.createLinearGradient(-half, -half, half, half);
    g.addColorStop(0, shade(base, 0.1));
    g.addColorStop(1, shade(base, -0.28));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = gold;
    ctx.lineWidth = u * 0.09;
    ctx.stroke();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 228, 160, 0.4)';
    for (const [sx, sy] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const)
      cloud(ctx, sx * 2.2 * u, sy * 2.42 * u, 0.24 * u);
    ctx.restore();
    // The stable: a deeper dish whose rim is cut in at the corners.
    const dish = 2.02 * u;
    const cut = 0.5 * u;
    ctx.beginPath();
    ctx.moveTo(-dish + cut, -dish);
    ctx.lineTo(dish - cut, -dish);
    ctx.arc(dish, -dish, cut, Math.PI, Math.PI / 2, true);
    ctx.lineTo(dish, dish - cut);
    ctx.arc(dish, dish, cut, -Math.PI / 2, Math.PI, true);
    ctx.lineTo(-dish + cut, dish);
    ctx.arc(-dish, dish, cut, 0, -Math.PI / 2, true);
    ctx.lineTo(-dish, -dish + cut);
    ctx.arc(-dish, -dish, cut, Math.PI / 2, 0, true);
    ctx.closePath();
    const deep = ctx.createRadialGradient(0, 0, 0, 0, 0, dish * 1.35);
    deep.addColorStop(0, shade(base, -0.3));
    deep.addColorStop(1, shade(base, -0.62));
    ctx.fillStyle = deep;
    ctx.fill();
    ctx.strokeStyle = gold;
    ctx.lineWidth = u * 0.055;
    ctx.stroke();
    // A blossom in the middle.
    ctx.fillStyle = gold;
    ctx.globalAlpha = 0.9;
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate((i / 8) * Math.PI * 2);
      ctx.beginPath();
      ctx.ellipse(0.23 * u, 0, 0.15 * u, 0.07 * u, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // The dishes the horses stand in.
    for (const [sx, sy] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const) {
      ctx.beginPath();
      ctx.arc(sx * SLOT * u, sy * SLOT * u, 0.5 * u, 0, Math.PI * 2);
      ctx.fillStyle = shade(base, -0.72);
      ctx.fill();
    }
    ctx.restore();
  }

  const tile = (cell: Cell, fill: string | null, mark?: () => void) => {
    const at = turned(cell);
    const pad = u * 0.045;
    const side = u - pad * 2;
    ctx.save();
    ctx.translate(at.x * u, at.y * u);
    ctx.beginPath();
    ctx.roundRect(pad, pad, side, side, u * 0.17);
    ctx.save();
    ctx.shadowColor = 'rgba(20, 2, 0, 0.7)';
    ctx.shadowBlur = u * 0.1;
    ctx.shadowOffsetY = u * 0.035;
    const g = ctx.createLinearGradient(0, 0, u, u);
    if (fill) {
      g.addColorStop(0, shade(fill, 0.2));
      g.addColorStop(1, shade(fill, -0.12));
    } else {
      // Mother-of-pearl: cream with a cool and a warm sheen, each piece cut another way.
      const cool = 165 + rand() * 50;
      g.addColorStop(0, `hsl(${cool}, 32%, ${91 + rand() * 3}%)`);
      g.addColorStop(0.35 + rand() * 0.25, '#fff7e6');
      g.addColorStop(1, `hsl(${18 + rand() * 25}, 62%, ${88 + rand() * 3}%)`);
    }
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = u * 0.035;
    ctx.strokeStyle = gold;
    ctx.stroke();
    ctx.translate(u / 2, u / 2);
    mark?.();
    ctx.restore();
  };

  for (const cell of LOOP) tile(cell, null);
  for (let color = 0; color < 4; color++) {
    const start = startCell(color);
    const [here, next] = [start, LOOP[color * 13 + 1] as Cell].map(turned) as [Cell, Cell];
    tile(start, lacquerOf(color), () => {
      ctx.rotate(Math.atan2(next.y - here.y, next.x - here.x));
      ctx.strokeStyle = '#fff6dd';
      ctx.lineWidth = u * 0.1;
      ctx.lineJoin = ctx.lineCap = 'round';
      for (const x of [-0.16, 0.08]) {
        ctx.beginPath();
        ctx.moveTo(x * u, -0.2 * u);
        ctx.lineTo((x + 0.18) * u, 0);
        ctx.lineTo(x * u, 0.2 * u);
        ctx.stroke();
      }
    });
    tile(LOOP[(color * 13 + 51) % LOOP.length] as Cell, null, () => {
      ctx.fillStyle = lacquerOf(color);
      ctx.beginPath();
      ctx.arc(0, 0, 0.3 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 0.05 * u;
      ctx.strokeStyle = '#fff6dd';
      ctx.beginPath();
      ctx.arc(0, 0, 0.17 * u, 0, Math.PI * 2);
      ctx.stroke();
    });
    for (const [i, cell] of homeCells(color).entries())
      tile(cell, lacquerOf(color), () => {
        ctx.font = `900 ${u * 0.6}px "Be Vietnam Pro", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        // Light on red, blue and green; dark on yellow.
        const dark = color === 2;
        ctx.fillStyle = dark ? 'rgba(255, 244, 200, 0.6)' : 'rgba(40, 0, 0, 0.4)';
        ctx.fillText(String(i + 1), u * 0.02, u * 0.245);
        ctx.fillStyle = dark ? '#5c2403' : i >= HOME - 4 ? '#ffe9a6' : '#fff8e8';
        ctx.fillText(String(i + 1), 0, u * 0.215);
      });
  }

  // The middle: a gilt sun, and a cloud in each corner round it.
  ctx.translate(7.5 * u, 7.5 * u);
  ctx.fillStyle = gold;
  ctx.beginPath();
  for (let i = 0; i <= 32; i++) {
    const r = (i % 2 ? 0.24 : 0.5) * u;
    const a = (i / 32) * Math.PI * 2;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.fill();
  ctx.fillStyle = '#7a1c12';
  ctx.beginPath();
  ctx.arc(0, 0, 0.17 * u, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2 + Math.PI / 4);
    ctx.translate(Math.SQRT2 * u, 0);
    ctx.fillStyle = gold;
    ctx.beginPath();
    for (const [x, y] of [
      [0.3, 0],
      [0, 0.2],
      [-0.3, 0],
      [0, -0.2],
    ] as const)
      ctx.lineTo(x * u, y * u);
    ctx.fill();
    ctx.restore();
  }
  return texture(c);
}

/** How far a stable's dishes are from its middle. */
const SLOT = 0.95;

/** The face of a bronze drum: a sun in the middle, rings of patterns, birds flying round. */
export function drumTexture() {
  const size = 1024;
  const { c, ctx } = canvas(size);
  const m = size / 2;
  const g = ctx.createRadialGradient(m, m, 0, m, m, m);
  g.addColorStop(0, '#e2a55c');
  g.addColorStop(0.6, '#bb7c3a');
  g.addColorStop(1, '#8d5624');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const light = '#ffdc98';
  const dark = 'rgba(66, 32, 8, 0.85)';
  ctx.translate(m, m);
  ctx.fillStyle = light;
  ctx.beginPath();
  for (let i = 0; i <= 28; i++) {
    const r = m * (i % 2 ? 0.085 : 0.25);
    const a = (i / 28) * Math.PI * 2;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.fill();
  const ring = (r: number, w: number, color = dark) => {
    ctx.beginPath();
    ctx.arc(0, 0, r * m, 0, Math.PI * 2);
    ctx.lineWidth = w;
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  const round = (count: number, draw: () => void) => {
    for (let i = 0; i < count; i++) {
      ctx.save();
      ctx.rotate((i / count) * Math.PI * 2);
      draw();
      ctx.restore();
    }
  };
  ctx.lineCap = 'round';
  for (const r of [0.3, 0.4, 0.5, 0.75, 0.86]) {
    ring(r, 7);
    ring(r + 0.012, 2.5, light);
  }
  round(36, () => {
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.arc(m * 0.355, 0, m * 0.02, 0, Math.PI * 2);
    ctx.fill();
  });
  round(56, () => {
    ctx.strokeStyle = light;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(m * 0.425, 0);
    ctx.lineTo(m * 0.48, m * 0.025);
    ctx.stroke();
  });
  // The long-billed birds of the old drums.
  round(8, () => {
    ctx.translate(m * 0.625, 0);
    ctx.rotate(Math.PI / 2);
    ctx.scale(m * 0.115, m * 0.115);
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.moveTo(1.55, -0.1);
    ctx.quadraticCurveTo(0.9, -0.42, 0.6, -0.12);
    ctx.quadraticCurveTo(0.1, -0.2, -0.1, -0.85);
    ctx.quadraticCurveTo(-0.55, -0.4, -0.35, 0);
    ctx.lineTo(-1.45, 0.32);
    ctx.quadraticCurveTo(-0.6, 0.36, -0.3, 0.24);
    ctx.quadraticCurveTo(-0.3, 0.7, 0.15, 0.9);
    ctx.quadraticCurveTo(0.15, 0.4, 0.62, 0.06);
    ctx.closePath();
    ctx.fill();
  });
  round(44, () => {
    ctx.strokeStyle = light;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(m * 0.81, 0, m * 0.024, 0, Math.PI * 2);
    ctx.stroke();
  });
  round(72, () => {
    ctx.strokeStyle = light;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(m * 0.9, 0);
    ctx.lineTo(m * 0.955, 0);
    ctx.stroke();
  });
  return texture(c);
}

/** Boards of dark wood, repeated under everything. */
export function woodTexture() {
  const size = 1024;
  const { c, ctx } = canvas(size);
  const rand = seeded(3);
  const planks = 4;
  const h = size / planks;
  for (let p = 0; p < planks; p++) {
    const base = 30 + rand() * 6;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, p * h, size, h);
    ctx.clip();
    ctx.fillStyle = `hsl(${20 + rand() * 5}, 44%, ${base}%)`;
    ctx.fillRect(0, p * h, size, h);
    const knot = p * h + rand() * h;
    for (let i = 0; i < 70; i++) {
      const y = p * h + (i / 70) * h * 1.1;
      ctx.strokeStyle = `hsla(${16 + rand() * 8}, 46%, ${base + (rand() - 0.62) * 15}%, 0.55)`;
      ctx.lineWidth = 1 + rand() * 3.4;
      ctx.beginPath();
      // Whole waves across the picture, so it repeats with no seam.
      const [a, b] = [rand() * 6, 3 + rand() * 5];
      for (let x = 0; x <= size; x += 16) {
        const k = (x / size) * Math.PI * 2;
        const round = Math.exp(-(((y - knot) / 40) ** 2)) * Math.sin(k) * 22;
        ctx.lineTo(x, y + Math.sin(k + a) * b + Math.sin(k * 3 + a) * 1.5 + round);
      }
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(12, 4, 2, 0.75)';
    ctx.fillRect(0, p * h, size, 5);
    ctx.fillStyle = 'rgba(255, 210, 160, 0.12)';
    ctx.fillRect(0, p * h + 5, size, 3);
  }
  const t = texture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

/** Red paper stretched over ribs, brightest round its middle. */
export function lanternTexture() {
  const { c, ctx } = canvas(512, 256);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#7d0e0a');
  g.addColorStop(0.5, '#ff5a2c');
  g.addColorStop(1, '#8f120b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = 'rgba(80, 4, 0, 0.55)';
    ctx.fillRect(i * 32, 0, 3, 256);
    ctx.fillStyle = 'rgba(255, 220, 140, 0.35)';
    ctx.fillRect(i * 32 + 3, 0, 2, 256);
  }
  return texture(c);
}

/** A red envelope: a gilt border and a coin with a square hole. */
export function envelopeTexture() {
  const { c, ctx } = canvas(320, 512);
  ctx.fillStyle = '#d2201a';
  ctx.fillRect(0, 0, 320, 512);
  ctx.strokeStyle = ctx.fillStyle = GOLD;
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, 280, 472);
  ctx.lineWidth = 2;
  ctx.strokeRect(32, 32, 256, 448);
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(160, 256, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 7;
  ctx.strokeRect(134, 230, 52, 52);
  cloud(ctx, 160, 110, 30);
  cloud(ctx, 160, 420, 30, Math.PI);
  return texture(c);
}
