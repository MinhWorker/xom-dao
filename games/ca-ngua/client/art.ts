/**
 * Textures painted on canvases: the lacquered board with its mother-of-pearl track, the bronze
 * drum face the die is thrown on, the dark wood table and the night behind it.
 */
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { HOME } from '../server/game/model.js';
import { type Cell, GRID, homeCells, LOOP, startCell, turnCell } from './layout.js';
import { GOLD, lacquerOf } from './pieces.js';

function canvas(size: number) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return { c, ctx: c.getContext('2d') as CanvasRenderingContext2D };
}

function texture(c: HTMLCanvasElement) {
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** A small seeded random, so the board looks the same every time. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function rounded(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function shade(hex: string, k: number) {
  const n = Number.parseInt(hex.slice(1), 16);
  const f = (v: number) =>
    Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/** Gold cloud scrolls (the lacquer painter's motif) at `x, y`. */
function cloud(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, alpha: number) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = r * 0.09;
  ctx.lineCap = 'round';
  for (const [dx, dy, s] of [
    [0, 0, 1],
    [r * 1.1, r * 0.15, 0.75],
    [-r * 1.0, r * 0.25, 0.7],
  ] as const) {
    ctx.beginPath();
    for (let t = 0; t < Math.PI * 3.2; t += 0.08) {
      const rr = s * r * (1 - t / (Math.PI * 3.6));
      const px = x + dx + Math.cos(t + Math.PI) * rr;
      const py = y + dy + Math.sin(t + Math.PI) * rr * 0.8;
      if (t === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** The board's face, red's yard at the top-left. */
export function boardTexture() {
  const size = 2048;
  const { c, ctx } = canvas(size);
  const u = size / GRID;
  const rand = seeded(7);

  const bg = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.05,
    size / 2,
    size / 2,
    size * 0.75,
  );
  bg.addColorStop(0, '#4d1510');
  bg.addColorStop(0.6, '#2c0b08');
  bg.addColorStop(1, '#170504');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 26; i++) {
    cloud(ctx, rand() * size, rand() * size, u * (0.35 + rand() * 0.4), 0.08 + rand() * 0.06);
  }

  for (let color = 0; color < 4; color++) {
    const corner = turnCell({ x: 0, y: 0 }, color);
    const x0 = (corner.x === 0 ? 0 : GRID - 6) * u;
    const y0 = (corner.y === 0 ? 0 : GRID - 6) * u;
    const base = lacquerOf(color);
    const g = ctx.createLinearGradient(x0, y0, x0 + 6 * u, y0 + 6 * u);
    g.addColorStop(0, shade(base, -0.15));
    g.addColorStop(1, shade(base, -0.5));
    rounded(ctx, x0 + u * 0.18, y0 + u * 0.18, u * 5.64, u * 5.64, u * 0.5);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = u * 0.07;
    ctx.strokeStyle = GOLD;
    ctx.stroke();
    ctx.save();
    ctx.clip();
    ctx.globalAlpha = 0.12;
    ctx.strokeStyle = '#000';
    ctx.lineWidth = u * 0.05;
    for (let k = -6; k < 12; k++) {
      ctx.beginPath();
      ctx.moveTo(x0 + k * u * 0.6, y0);
      ctx.lineTo(x0 + k * u * 0.6 + 6 * u, y0 + 6 * u);
      ctx.stroke();
    }
    ctx.restore();
    rounded(ctx, x0 + u * 0.7, y0 + u * 0.7, u * 4.6, u * 4.6, u * 0.9);
    ctx.fillStyle = 'rgba(20,6,4,0.55)';
    ctx.fill();
    ctx.lineWidth = u * 0.035;
    ctx.strokeStyle = shade(GOLD, -0.2);
    ctx.stroke();
  }

  const tile = (cell: Cell, fill: string | null, mark?: (cx: number, cy: number) => void) => {
    const x = cell.x * u;
    const y = cell.y * u;
    const pad = u * 0.06;
    rounded(ctx, x + pad, y + pad, u - pad * 2, u - pad * 2, u * 0.16);
    if (fill) {
      const g = ctx.createLinearGradient(x, y, x + u, y + u);
      g.addColorStop(0, shade(fill, 0.18));
      g.addColorStop(1, shade(fill, -0.2));
      ctx.fillStyle = g;
    } else {
      const g = ctx.createLinearGradient(x, y, x + u, y + u);
      const hue = 30 + rand() * 40;
      g.addColorStop(0, `hsl(${hue + 160}, 35%, 93%)`);
      g.addColorStop(0.45, '#f4ead4');
      g.addColorStop(1, `hsl(${hue}, 40%, 80%)`);
      ctx.fillStyle = g;
    }
    ctx.fill();
    ctx.lineWidth = u * 0.03;
    ctx.strokeStyle = 'rgba(90,50,20,0.65)';
    ctx.stroke();
    ctx.save();
    ctx.clip();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(x + u * 0.35, y + u * 0.28, u * 0.32, u * 0.12, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    mark?.(x + u / 2, y + u / 2);
  };

  for (const cell of LOOP) tile(cell, null);
  for (let color = 0; color < 4; color++) {
    const start = startCell(color);
    const next = LOOP[(color * 13 + 1) % LOOP.length] as Cell;
    tile(start, lacquerOf(color), (cx, cy) => {
      const a = Math.atan2(next.y - start.y, next.x - start.x);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.fillStyle = 'rgba(255,248,225,0.92)';
      ctx.beginPath();
      ctx.moveTo(u * 0.28, 0);
      ctx.lineTo(-u * 0.16, -u * 0.24);
      ctx.lineTo(-u * 0.05, 0);
      ctx.lineTo(-u * 0.16, u * 0.24);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
    const gate = LOOP[(color * 13 + 51) % LOOP.length] as Cell;
    tile(gate, null, (cx, cy) => {
      ctx.beginPath();
      ctx.arc(cx, cy, u * 0.16, 0, Math.PI * 2);
      ctx.fillStyle = lacquerOf(color);
      ctx.fill();
      ctx.lineWidth = u * 0.03;
      ctx.strokeStyle = GOLD;
      ctx.stroke();
    });
    for (const [i, cell] of homeCells(color).entries()) {
      tile(cell, lacquerOf(color), (cx, cy) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((color * Math.PI) / 2);
        ctx.font = `900 ${u * 0.5}px "Be Vietnam Pro", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillText(String(i + 1), u * 0.025, u * 0.04);
        ctx.fillStyle = i === HOME - 1 ? '#fff3c4' : 'rgba(255,246,225,0.92)';
        ctx.fillText(String(i + 1), 0, 0);
        ctx.restore();
      });
    }
  }

  const mid = 7.5 * u;
  ctx.save();
  ctx.translate(mid, mid);
  const rays = 16;
  ctx.beginPath();
  for (let i = 0; i <= rays * 2; i++) {
    const r = i % 2 ? u * 0.18 : u * 0.48;
    const a = (i / (rays * 2)) * Math.PI * 2;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const star = ctx.createRadialGradient(0, 0, 0, 0, 0, u * 0.5);
  star.addColorStop(0, '#fff2bf');
  star.addColorStop(1, GOLD);
  ctx.fillStyle = star;
  ctx.fill();
  ctx.restore();
  for (const [dx, dy] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    const cx = mid + dx * u;
    const cy = mid + dy * u;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = shade(GOLD, -0.25);
    ctx.fillRect(-u * 0.16, -u * 0.16, u * 0.32, u * 0.32);
    ctx.restore();
  }
  return texture(c);
}

/** The face of a bronze drum: a sun star in the middle, rings of patterns, flying birds. */
export function drumTexture() {
  const size = 1024;
  const { c, ctx } = canvas(size);
  const m = size / 2;
  const g = ctx.createRadialGradient(m * 0.8, m * 0.7, 20, m, m, m);
  g.addColorStop(0, '#c88d4a');
  g.addColorStop(0.7, '#8d5a2a');
  g.addColorStop(1, '#5b3615');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const light = '#f0c27a';
  const dark = '#4a2a10';
  ctx.translate(m, m);
  ctx.fillStyle = light;
  ctx.beginPath();
  const rays = 14;
  for (let i = 0; i <= rays * 2; i++) {
    const r = i % 2 ? m * 0.08 : m * 0.24;
    const a = (i / (rays * 2)) * Math.PI * 2;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.fill();
  ctx.fillStyle = '#fff0c8';
  ctx.beginPath();
  ctx.arc(0, 0, m * 0.07, 0, Math.PI * 2);
  ctx.fill();
  const ring = (r: number, w: number, color = dark) => {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.lineWidth = w;
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  ring(m * 0.29, 6);
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.arc(m * 0.34, 0, m * 0.022, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ring(m * 0.39, 5);
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.strokeStyle = light;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(m * 0.41, 0);
    ctx.lineTo(m * 0.47, m * 0.03);
    ctx.stroke();
    ctx.restore();
  }
  ring(m * 0.5, 5);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    ctx.save();
    ctx.rotate(a);
    ctx.translate(m * 0.62, 0);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.moveTo(-m * 0.09, 0);
    ctx.quadraticCurveTo(-m * 0.02, -m * 0.06, 0, -m * 0.02);
    ctx.quadraticCurveTo(m * 0.02, -m * 0.06, m * 0.09, 0);
    ctx.quadraticCurveTo(m * 0.02, -m * 0.01, m * 0.015, m * 0.06);
    ctx.lineTo(-m * 0.015, m * 0.06);
    ctx.quadraticCurveTo(-m * 0.02, -m * 0.01, -m * 0.09, 0);
    ctx.fill();
    ctx.restore();
  }
  ring(m * 0.74, 5);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.strokeStyle = light;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(m * 0.8, 0, m * 0.03, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ring(m * 0.86, 6);
  ring(m * 0.97, 10, '#3a200b');
  return texture(c);
}

/** Dark wood planks, repeated under the board. */
export function woodTexture() {
  const size = 1024;
  const { c, ctx } = canvas(size);
  const rand = seeded(3);
  const planks = 6;
  const h = size / planks;
  for (let p = 0; p < planks; p++) {
    const base = 18 + rand() * 8;
    ctx.fillStyle = `hsl(20, 38%, ${base}%)`;
    ctx.fillRect(0, p * h, size, h);
    for (let i = 0; i < 40; i++) {
      const y = p * h + rand() * h;
      ctx.strokeStyle = `hsla(18, 40%, ${base + (rand() - 0.5) * 12}%, 0.5)`;
      ctx.lineWidth = 1 + rand() * 3;
      ctx.beginPath();
      const amp = rand() * 6;
      const freq = 0.004 + rand() * 0.01;
      for (let x = 0; x <= size; x += 16) {
        const yy = y + Math.sin(x * freq + i) * amp;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, p * h, size, 4);
  }
  const t = texture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(4, 4);
  return t;
}

/** The night behind the table: warm at the horizon, dark above. */
export function skyTexture() {
  const { c, ctx } = canvas(512);
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#07040c');
  g.addColorStop(0.55, '#1c0c14');
  g.addColorStop(1, '#3a1610');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  return texture(c);
}
