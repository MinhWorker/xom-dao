/** Paints the river of a market: water, traders' boats, water hyacinth and palm leaves around the board. */
import type { Box } from './layout.js';
import { type Look, lookOf } from './looks.js';
import { type Ctx, dice, weeds } from './sprites.js';

const LINE = '#2b1712';

/** Water: a wash, patches of depth and light, and ripples. */
export function water(g: Ctx, w: number, h: number, look: Look, unit: number, seed: number) {
  const next = dice(seed + 11);
  const wash = g.createLinearGradient(0, 0, w * 0.15, h);
  wash.addColorStop(0, look.water[0]);
  wash.addColorStop(1, look.water[1]);
  g.fillStyle = wash;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) {
    const [x, y] = [next() * w, next() * h];
    const r = (0.8 + next() * 2.4) * unit;
    const patch = g.createRadialGradient(0, 0, 0, 0, 0, r);
    patch.addColorStop(0, i % 3 ? look.deep : look.glint);
    patch.addColorStop(1, 'transparent');
    g.save();
    g.translate(x, y);
    g.scale(2.6, 0.7);
    g.globalAlpha = i % 3 ? 0.16 : 0.13;
    g.fillStyle = patch;
    g.fillRect(-r, -r, r * 2, r * 2);
    g.restore();
  }
  g.lineCap = 'round';
  const ripples = Math.min(900, Math.round((w * h) / (unit * unit * 0.2)));
  for (let i = 0; i < ripples; i++) {
    const [x, y] = [next() * w, next() * h];
    const long = (0.12 + next() ** 2 * 0.65) * unit;
    const light = next() < 0.6;
    g.strokeStyle = light ? look.glint : look.deep;
    g.globalAlpha = light ? 0.1 + next() * 0.24 : 0.08 + next() * 0.12;
    g.lineWidth = unit * (0.018 + next() * 0.022);
    g.beginPath();
    g.moveTo(x - long, y);
    g.quadraticCurveTo(x - long / 2, y - unit * 0.07, x, y);
    g.quadraticCurveTo(x + long / 2, y + unit * 0.05, x + long, y - unit * 0.01);
    g.stroke();
  }
  g.globalAlpha = 1;
}

type Cargo = 'melon' | 'pumpkin' | 'pineapple' | 'dragon' | 'coconut' | 'cabbage' | 'orange';
const CARGO: Cargo[] = ['melon', 'pumpkin', 'pineapple', 'dragon', 'coconut', 'cabbage', 'orange'];

function fruit(g: Ctx, kind: Cargo, r: number) {
  const ball = (a: string, b: string, rx = r, ry = r) => {
    const shade = g.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r * 1.1);
    shade.addColorStop(0, a);
    shade.addColorStop(1, b);
    g.fillStyle = shade;
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, 7);
    g.fill();
    g.lineWidth = r * 0.14;
    g.strokeStyle = LINE;
    g.stroke();
  };
  const ribs = (colour: string, width: number) => {
    g.strokeStyle = colour;
    g.lineWidth = r * width;
    for (const bend of [-0.8, 0, 0.8]) {
      g.beginPath();
      g.moveTo(0, -r * 0.85);
      g.quadraticCurveTo(r * bend, 0, 0, r * 0.85);
      g.stroke();
    }
  };
  switch (kind) {
    case 'melon':
      ball('#7ccf52', '#2f8a34', r * 1.15);
      ribs('#1d5f27', 0.2);
      break;
    case 'pumpkin':
      ball('#ffb347', '#dd6a12', r * 1.12, r * 0.95);
      ribs('#b04c08', 0.12);
      g.fillStyle = '#4e7a27';
      g.fillRect(-r * 0.15, -r * 0.2, r * 0.3, r * 0.4);
      break;
    case 'pineapple':
      ball('#ffd75a', '#d18a17', r * 0.82, r * 1.1);
      ribs('#8f5a0c', 0.08);
      g.fillStyle = '#3f9140';
      for (const a of [-0.7, 0, 0.7]) {
        g.save();
        g.translate(0, -r * 0.85);
        g.rotate(a);
        g.beginPath();
        g.ellipse(0, -r * 0.35, r * 0.17, r * 0.5, 0, 0, 7);
        g.fill();
        g.restore();
      }
      break;
    case 'dragon':
      ball('#ff6fae', '#cf1f6d');
      g.strokeStyle = '#8bcf4f';
      g.lineWidth = r * 0.18;
      for (const a of [0.4, 1.9, 3.4, 4.9]) {
        g.beginPath();
        g.moveTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5);
        g.lineTo(Math.cos(a + 0.3) * r * 1.05, Math.sin(a + 0.3) * r * 1.05);
        g.stroke();
      }
      break;
    case 'coconut':
      ball('#8fc65a', '#3f7d2f');
      g.fillStyle = '#e9d6a5';
      g.beginPath();
      g.arc(0, -r * 0.2, r * 0.3, 0, 7);
      g.fill();
      break;
    case 'cabbage':
      ball('#dff5a5', '#7fb84a');
      ribs('rgb(255 255 230 / 0.7)', 0.1);
      break;
    case 'orange':
      ball('#ffc04a', '#ef7d12', r * 0.85, r * 0.85);
      break;
  }
}

/** A trader's boat seen from above, `long` px from end to end, its bow to the right. */
export function trader(g: Ctx, long: number, look: Look, seed: number) {
  const next = dice(seed + 5);
  const u = long / 10;
  const wide = 1.35 * u;
  const outline = (grow: number) => {
    const l = 5 * u + grow;
    const b = wide + grow;
    g.beginPath();
    g.moveTo(l, 0);
    g.bezierCurveTo(l * 0.75, -b * 0.95, l * 0.35, -b, 0, -b);
    g.bezierCurveTo(-l * 0.5, -b, -l * 0.85, -b * 0.8, -l * 0.97, -b * 0.35);
    g.lineTo(-l * 0.97, b * 0.35);
    g.bezierCurveTo(-l * 0.85, b * 0.8, -l * 0.5, b, 0, b);
    g.bezierCurveTo(l * 0.35, b, l * 0.75, b * 0.95, l, 0);
    g.closePath();
  };
  g.save();
  g.translate(u * 0.15, u * 0.4);
  g.fillStyle = look.deep;
  g.globalAlpha = 0.45;
  outline(u * 0.1);
  g.fill();
  g.restore();
  outline(0);
  g.fillStyle = look.hull[0];
  g.fill();
  g.lineWidth = u * 0.1;
  g.strokeStyle = LINE;
  g.stroke();
  outline(-u * 0.28);
  g.fillStyle = '#9b6536';
  g.fill();
  g.lineWidth = u * 0.07;
  g.stroke();
  g.save();
  g.clip();
  g.strokeStyle = 'rgb(60 28 8 / 0.5)';
  g.beginPath();
  for (let x = -5; x < 5; x += 0.55) {
    g.moveTo(x * u, -wide);
    g.lineTo(x * u, wide);
  }
  g.stroke();
  g.restore();
  // The heap of what it sells, before the roof.
  const kind = CARGO[Math.floor(next() * CARGO.length)] as Cargo;
  const heap: [number, number][] = [];
  for (let x = 0.55; x < 3.7; x += 0.62)
    for (let y = -0.78; y <= 0.8; y += 0.6) {
      if (Math.abs(y) > 1.05 - Math.max(0, x - 1.6) * 0.36) continue;
      heap.push([x + (next() - 0.5) * 0.2, y + (next() - 0.5) * 0.2]);
    }
  heap.sort((a, b) => a[1] - b[1]);
  for (const [x, y] of heap) {
    g.save();
    g.translate(x * u, y * u);
    g.rotate((next() - 0.5) * 1.4);
    fruit(g, kind, u * 0.4);
    g.restore();
  }
  // The roof of woven leaves.
  const roof = g.createLinearGradient(0, -wide, 0, wide);
  roof.addColorStop(0, '#8a6a3e');
  roof.addColorStop(0.35, '#d9b87c');
  roof.addColorStop(1, '#6d4c28');
  g.fillStyle = roof;
  g.beginPath();
  g.roundRect(-3.1 * u, -wide * 1.02, 3.3 * u, wide * 2.04, u * 0.2);
  g.fill();
  g.lineWidth = u * 0.1;
  g.strokeStyle = LINE;
  g.stroke();
  g.lineWidth = u * 0.06;
  g.strokeStyle = 'rgb(70 40 12 / 0.6)';
  g.beginPath();
  for (let x = -2.6; x < 0; x += 0.52) {
    g.moveTo(x * u, -wide);
    g.lineTo(x * u, wide);
  }
  g.stroke();
  // Whoever rows it, under a palm hat.
  g.strokeStyle = '#5b3518';
  g.lineWidth = u * 0.16;
  g.beginPath();
  g.moveTo(-3.8 * u, 0);
  g.lineTo(-4.6 * u, wide * 2.1);
  g.stroke();
  g.fillStyle = next() < 0.5 ? '#7a3fa0' : '#2c7f86';
  g.beginPath();
  g.ellipse(-3.8 * u, 0, u * 0.42, u * 0.75, 0, 0, 7);
  g.fill();
  const hat = g.createRadialGradient(-3.9 * u, -0.15 * u, 0, -3.8 * u, 0, 0.62 * u);
  hat.addColorStop(0, '#fff6d5');
  hat.addColorStop(1, '#cf9c4f');
  g.fillStyle = hat;
  g.beginPath();
  g.arc(-3.8 * u, 0, 0.6 * u, 0, 7);
  g.fill();
  g.lineWidth = u * 0.07;
  g.strokeStyle = LINE;
  g.stroke();
  // Its eyes, on both sides of the bow.
  for (const side of [-1, 1]) {
    g.fillStyle = '#fff';
    g.beginPath();
    g.ellipse(4.05 * u, side * 0.5 * u, u * 0.2, u * 0.13, side * -0.45, 0, 7);
    g.fill();
    g.fillStyle = LINE;
    g.beginPath();
    g.arc(4.1 * u, side * 0.5 * u, u * 0.08, 0, 7);
    g.fill();
  }
  if (look.lamps) lamp(g, 0.35 * u, 0, u);
}

/** A lantern and its light on the water. */
export function lamp(g: Ctx, x: number, y: number, u: number) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  const glow = g.createRadialGradient(x, y, 0, x, y, u * 4);
  glow.addColorStop(0, 'rgb(255 170 60 / 0.6)');
  glow.addColorStop(0.35, 'rgb(255 120 40 / 0.2)');
  glow.addColorStop(1, 'transparent');
  g.fillStyle = glow;
  g.fillRect(x - u * 4, y - u * 4, u * 8, u * 8);
  g.restore();
  g.fillStyle = '#ffdf7a';
  g.strokeStyle = LINE;
  g.lineWidth = u * 0.08;
  g.beginPath();
  g.arc(x, y, u * 0.34, 0, 7);
  g.fill();
  g.stroke();
}

/** A leaf of the nipa palms that line the banks, growing from (0, 0) to the right. */
export function palm(g: Ctx, long: number, seed: number, shade: number) {
  const next = dice(seed + 17);
  const greens = [
    ['#2f7a3a', '#1f5a2e'],
    ['#4c9a3c', '#2f7030'],
    ['#6fb544', '#418a35'],
  ][shade] as [string, string];
  const bend = (t: number) => ({ x: t * long, y: t * t * long * 0.16 });
  for (const side of [-1, 1])
    for (let i = 26; i >= 2; i--) {
      const t = i / 26;
      const { x, y } = bend(t);
      const blade = long * 0.36 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.12)) + long * 0.03;
      g.save();
      g.translate(x, y);
      g.rotate(side * (0.95 - t * 0.55) + t * 0.25 + (next() - 0.5) * 0.12);
      g.fillStyle = greens[i % 2] as string;
      g.beginPath();
      g.moveTo(0, -long * 0.012);
      g.quadraticCurveTo(blade * 0.5, -long * 0.026, blade, 0);
      g.quadraticCurveTo(blade * 0.5, long * 0.026, 0, long * 0.012);
      g.fill();
      g.restore();
    }
  g.strokeStyle = '#a9c95e';
  g.lineWidth = long * 0.012;
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(long * 0.5, 0, long, long * 0.16);
  g.stroke();
}

/** The whole picture behind a board; `clear` are the places to keep free of things. */
export function river(
  g: Ctx,
  w: number,
  h: number,
  market: number,
  unit: number,
  clear: Box[],
  seed: number,
) {
  const look = lookOf(market);
  water(g, w, h, look, unit, seed);
  const next = dice(seed + 29);
  const gap = (x: number, y: number) =>
    Math.min(
      ...clear.map((b) =>
        Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h)),
      ),
    );
  const taken: { x: number; y: number; r: number }[] = [];
  const free = (x: number, y: number, r: number) =>
    gap(x, y) > r && taken.every((t) => Math.hypot(t.x - x, t.y - y) > t.r + r);
  const at = (x: number, y: number, turn: number, paint: () => void) => {
    g.save();
    g.translate(x, y);
    g.rotate(turn);
    paint();
    g.restore();
  };
  const long = Math.max(unit * 3.2, 120);
  for (let i = 0; i < 160; i++) {
    const [x, y] = [next() * w, next() * h];
    const r = long * 0.3;
    if (!free(x, y, r)) continue;
    taken.push({ x, y, r: long * 0.56 });
    const turn = (next() < 0.5 ? 0 : Math.PI) + (next() - 0.5) * 0.7;
    // Rows beside the board, never across it.
    const upright = gap(x + long * 0.5, y) < 4 || gap(x - long * 0.5, y) < 4;
    at(x, y, turn + (upright ? Math.PI / 2 : 0), () => trader(g, long, look, seed * 7 + i));
  }
  for (let i = 0; i < 70; i++) {
    const [x, y] = [next() * w, next() * h];
    const s = unit * (0.45 + next() * 0.4);
    if (!free(x, y, s * 0.55)) continue;
    taken.push({ x, y, r: s * 0.5 });
    at(x, y, next() * 6, () => {
      g.scale(s, s);
      weeds(g, seed + i);
    });
  }
  // Palms lean in from the corners and stay under the board.
  const reach = Math.min(w, h) * 0.34;
  for (const [cx, cy, a] of [
    [0, h, -0.8],
    [w, h, -2.35],
    [w, 0, 2.35],
  ] as const)
    for (let i = 0; i < 5; i++)
      at(
        cx + (next() - 0.5) * reach * 0.2,
        cy + (next() - 0.5) * reach * 0.2,
        a + (i - 2) * 0.42,
        () => palm(g, reach * (0.75 + next() * 0.35), seed + i, i % 3),
      );
  g.fillStyle = look.dusk;
  g.fillRect(0, 0, w, h);
}
