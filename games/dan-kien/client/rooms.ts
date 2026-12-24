/** The nest from the side: one picture of each room, fuller the higher its level. */
import type { RoomId } from '../server/game/content.js';
import { ant, type Caste, mound } from './ants.js';
import { LOOKS } from './foods.js';
import {
  body,
  type Ctx,
  canvasOf,
  curve,
  type Dye,
  dice,
  disc,
  gloss,
  line,
  lump,
  oval,
  slab,
  specks,
} from './paint.js';

/** Units of a picture; the floor of the room is at `GROUND`. */
export const ROOM = { w: 200, h: 118 };
const GROUND = 92;

const EGG: Dye = ['#ffffff', '#f7ecd2', '#c9ab78'];

function place(c: Ctx, caste: Caste, x: number, y: number, long: number, turn = 0, step = 1) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(long / 100, long / 100);
  ant(c, caste, step);
  c.restore();
}

function pot(c: Ctx, x: number, y: number, size: number, glow: string) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  const g = c.createRadialGradient(0, -26, 2, 0, -26, 34);
  g.addColorStop(0, glow);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.fillRect(-40, -66, 80, 80);
  body(c, curve('M-9 -26 C-20 -20 -18 0 -9 0 L9 0 C18 0 20 -20 9 -26 Z'), 0, -12, 17, [
    '#e8a878',
    '#a85c34',
    '#552510',
  ]);
  c.fillStyle = '#d24aa4';
  c.fill(oval(0, -26, 9, 3));
  c.restore();
}

const PAINT: Record<RoomId, (c: Ctx, level: number) => void> = {
  tho(c, level) {
    const roll = dice(4);
    const n = Math.min(34, 3 + level);
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / 12);
      const x = 46 + (i % 12) * 9.6 + row * 4 + roll() * 3;
      const y = GROUND - 4 - row * 8;
      body(c, oval(x, y, 6.4, 4.8, roll() - 0.5), x, y, 6, EGG);
    }
    place(c, 'tho', 154, 66, 38, 2.6);
    if (level > 8) place(c, 'tho', 44, 62, 34, 0.5, 3);
    if (level > 20) place(c, 'tho', 98, 44, 32, 1.5, 2);
  },
  ham(c, level) {
    // A whetstone, and seeds bitten in two.
    body(c, slab(62, 74, 76, 18, 5), 100, 82, 40, ['#dfe3e0', '#9aa3a2', '#525c5e']);
    line(c, 'rgba(255,255,255,.6)', 1.6, 68, 78, 130, 78);
    place(c, 'tho', 78, 60, 50, 0.5, 2);
    if (level > 5) place(c, 'tho', 138, 62, 46, 2.75, 4);
    const roll = dice(8);
    for (let i = 0; i < Math.min(9, 1 + level / 2); i++) {
      c.save();
      c.translate(i % 2 ? 36 + roll() * 22 : 146 + roll() * 20, GROUND - 4 + roll() * 3);
      c.rotate(roll() * 3);
      c.scale(0.6, 0.6);
      LOOKS.ngo.paint(c);
      c.restore();
    }
    c.fillStyle = '#ffe28a';
    for (let i = 0; i < 5; i++) c.fill(disc(106 + i * 4, 66 - ((i * 7) % 13), 1.3));
  },
  chan(c, level) {
    const n = Math.min(4, 1 + Math.floor(level / 3));
    for (let i = 0; i < n; i++) {
      const x = 150 - i * 34;
      const y = 74 - (i % 2) * 16;
      for (const k of [-6, 0, 6])
        line(c, 'rgba(255,240,210,.35)', 1.5, x - 26, y + k, x - 42 + Math.abs(k), y + k);
      place(c, 'tho', x, y, 40, 0, i);
    }
  },
  cua(c, level) {
    const g = c.createLinearGradient(0, 0, 0, 100);
    g.addColorStop(0, 'rgba(255,240,190,.95)');
    g.addColorStop(1, 'rgba(255,220,150,0)');
    const wide = 15 + level * 1.7;
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(100 - wide, 4);
    c.lineTo(100 + wide, 4);
    c.lineTo(100 + wide * 2.1, 96);
    c.lineTo(100 - wide * 2.1, 96);
    c.fill();
    const n = Math.min(6, 2 + Math.floor(level / 2));
    for (let i = 0; i < n; i++)
      place(c, 'tho', 100 + (i % 2 ? 1 : -1) * (4 + i * 3.4), 84 - i * 13, 32, -Math.PI / 2, i);
  },
  mui(c, level) {
    for (let i = 0; i <= level; i++)
      pot(c, 100 + (i - level / 2) * 31, GROUND, 1.05, 'rgba(236,92,190,.65)');
    if (!level) place(c, 'tho', 146, 74, 36, 3);
  },
  chua(c, level) {
    body(c, oval(100, 90, 58, 9), 100, 90, 46, ['#ffe6a8', '#d9a95a', '#8a5a22']);
    if (!level) {
      body(c, oval(100, 74, 21, 14), 100, 74, 19, EGG);
      return;
    }
    place(c, 'chua', 102, 64, 82, 0, 1);
    for (let i = 0; i < Math.min(8, level); i++) {
      const x = 34 + i * 6;
      body(c, oval(x, 90 - (i % 2) * 5, 5, 4), x, 88, 5, EGG);
    }
  },
  linh(c, level) {
    if (!level) {
      line(c, '#d9b078', 3, 66, GROUND, 82, 40);
      line(c, '#d9b078', 3, 134, GROUND, 118, 40);
      return;
    }
    const n = Math.min(10, 1 + Math.floor(level / 2));
    for (let i = n - 1; i >= 0; i--)
      place(
        c,
        'linh',
        58 + (i % 4) * 32 + (i >= 4 ? 12 : 0),
        82 - Math.floor(i / 4) * 18,
        38,
        0,
        i,
      );
  },
  trinhsat(c, level) {
    line(c, '#8a5a2a', 6, 100, GROUND + 2, 104, 34);
    line(c, '#8a5a2a', 3.4, 102, 60, 124, 46);
    for (let i = 0; i < level; i++)
      body(c, oval(126 + (i % 2) * 9, 45 - i * 7, 9, 5, -0.6), 126, 45 - i * 7, 8, [
        '#bfe07a',
        '#75a53a',
        '#365f18',
      ]);
    if (level) place(c, 'tho', 103, 32, 38, -0.35, 2);
    else place(c, 'tho', 70, 80, 34, 0, 0);
  },
};

export function drawRoom(id: RoomId, level: number, locked: boolean, dots: number) {
  const { canvas, ctx: c } = canvasOf(ROOM.w * dots, ROOM.h * dots);
  c.scale(dots, dots);
  const seed = id.length * 31 + id.charCodeAt(0);
  const hole = lump(100, 57, 78, 0.05, seed, 14);
  c.save();
  c.translate(100, 57);
  c.scale(1.2, 0.68);
  c.translate(-100, -57);
  if (locked) {
    c.globalAlpha = 0.5;
    c.setLineDash([9, 8]);
    c.lineWidth = 3;
    c.strokeStyle = '#d5a269';
    c.stroke(hole);
    c.restore();
    return canvas;
  }
  c.save();
  c.shadowColor = 'rgba(0,0,0,.7)';
  c.shadowBlur = 8 * dots;
  const g = c.createRadialGradient(100, 40, 10, 100, 57, 92);
  g.addColorStop(0, '#6d4024');
  g.addColorStop(0.7, '#41200f');
  g.addColorStop(1, '#241007');
  c.fillStyle = g;
  c.fill(hole);
  c.restore();
  c.clip(hole);
  c.fillStyle = '#7f4d2a';
  c.fill(curve('M0 108 C50 96 150 98 200 106 L200 140 L0 140 Z'));
  c.save();
  c.translate(100, 60);
  specks(c, seed, 70, 92, ['rgba(214,160,104,.3)', 'rgba(20,8,2,.35)'], [0.8, 2.6]);
  c.restore();
  c.restore();
  PAINT[id](c, level);
  gloss(c, 60, 24, 36, 8, -0.2, 0.08);
  return canvas;
}

/** The heap over the nest, for its button. */
export function drawMound(dots: number) {
  const { canvas, ctx: c } = canvasOf(140 * dots, 140 * dots);
  c.scale(dots, dots);
  c.translate(70, 70);
  mound(c);
  return canvas;
}

/** A whole food as a picture `size` wide; in the dark while nobody has carried one home. */
export function drawFood(kind: keyof typeof LOOKS, size: number, known: boolean, dots: number) {
  const { canvas, ctx: c } = canvasOf(size * dots, size * 0.8 * dots);
  const { rx, ry, paint } = LOOKS[kind];
  const fit = Math.min(size / (rx * 2.5), (size * 0.8) / (ry * 2.5), 1.5);
  c.scale(dots, dots);
  c.translate(size / 2, size * 0.4);
  c.scale(fit, fit);
  paint(c);
  if (known) return canvas;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = '#3a2013';
  c.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}
