/** Every food from above. Each painter draws around 0, 0 in map units. */
import type { Kind } from '../server/game/content.js';
import {
  body,
  type Ctx,
  curve,
  type Dye,
  dice,
  disc,
  gloss,
  line,
  lump,
  oval,
  slab,
  smooth,
  specks,
} from './paint.js';

interface Look {
  /** Half its size, along and across: the ants that carry it stand around this. */
  rx: number;
  ry: number;
  paint(c: Ctx): void;
}

const RICE: Dye = ['#ffffff', '#f6efdd', '#cdbf9c'];
const CRUMB: Dye = ['#fff3cf', '#f0d596', '#c79a52'];
const PORK: Dye = ['#f7d9b8', '#e9b892', '#bd7f5a'];
const LEAF: Dye = ['#7fa94a', '#44752c', '#1f4517'];
const BRASS: Dye = ['#ffe9a3', '#d9a13a', '#8a5412'];
const PLATE: Dye = ['#ffffff', '#f3f1ea', '#b9b8b4'];

const grain = (c: Ctx, x: number, y: number, turn: number, size = 1, dye = RICE) => {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(size, size);
  body(c, oval(0, 0, 9, 4.2), 0, 0, 8, dye);
  gloss(c, -2, -1.4, 4, 1.3, 0, 0.8);
  c.restore();
};

/** A porcelain plate with a blue band, for what is served on the feast tray. */
function plate(c: Ctx, r: number) {
  body(c, disc(0, 0, r), 0, 0, r, PLATE);
  c.strokeStyle = '#2f5fa6';
  c.lineWidth = r * 0.045;
  c.stroke(disc(0, 0, r * 0.9));
  c.lineWidth = r * 0.02;
  c.stroke(disc(0, 0, r * 0.82));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    c.fillStyle = '#3f74bd';
    c.fill(oval(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86, r * 0.035, r * 0.018, a));
  }
  const g = c.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 0.74);
  g.addColorStop(0, '#fbfaf5');
  g.addColorStop(0.85, '#e9e6dc');
  g.addColorStop(1, '#fdfcf8');
  c.fillStyle = g;
  c.fill(disc(0, 0, r * 0.74));
}

function sprig(c: Ctx, x: number, y: number, turn: number, size: number) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(size, size);
  line(c, '#4d7d2c', 1.2, -8, 0, 7, 0);
  for (const [lx, ly, a] of [
    [-3, -3, -0.8],
    [-3, 3, 0.8],
    [3, -3.4, -0.7],
    [3, 3.4, 0.7],
    [9, 0, 0],
  ] as const)
    body(c, oval(lx, ly, 4.4, 2.3, a), lx, ly, 4, LEAF);
  c.restore();
}

export const LOOKS: Record<Kind, Look> = {
  // One bit each: it lies in heaps, and an ant carries one.
  com: { rx: 9, ry: 5, paint: (c) => grain(c, 0, 0, 0) },
  duong: {
    rx: 6,
    ry: 6,
    paint(c) {
      body(c, slab(-5, -5, 10, 10, 1.5), 0, 0, 7, ['#ffffff', '#eef4f7', '#a9bccb']);
      c.fillStyle = '#ffffff';
      c.fill(curve('M-4 -4 L3 -4 L0 0 L-4 2 Z'));
      line(c, '#c6d5df', 0.7, 0, 0, 4.4, 4.4);
    },
  },
  vun: { rx: 8, ry: 7, paint: (c) => crumb(c, CRUMB, 11) },
  dua: {
    rx: 9,
    ry: 5,
    paint(c) {
      const seed = curve('M-9 0 C-6 -6 4 -6 9 -1.6 C10 -0.6 10 0.6 9 1.6 C4 6 -6 6 -9 0 Z');
      body(c, seed, 0, 0, 8, ['#d8574a', '#8d1d1c', '#3f0a0c']);
      c.save();
      c.clip(seed);
      c.fillStyle = '#1f0a0a';
      c.fill(oval(8, 0, 4, 5));
      c.restore();
      gloss(c, -2, -2, 5, 1.4, 0, 0.7);
    },
  },
  snack: { rx: 8, ry: 7, paint: (c) => crumb(c, ['#ffd87a', '#f29a26', '#b0560c'], 23) },
  ngo: {
    rx: 8,
    ry: 7,
    paint(c) {
      const k = curve('M-8 0 C-6 -5 2 -8 7 -5 C9 -2 9 2 7 5 C2 8 -6 5 -8 0 Z');
      body(c, k, 0, 0, 8, ['#ffec8a', '#f2b91f', '#b0700a']);
      c.fillStyle = '#fff6cf';
      c.fill(oval(-5, 0, 2.6, 2.4));
      gloss(c, 1, -2.4, 4, 1.5, 0, 0.8);
    },
  },
  trung: {
    rx: 7,
    ry: 5,
    paint(c) {
      body(c, oval(0, 0, 7.5, 5), 0, 0, 7, ['#ffffff', '#f3ead9', '#c9b38f']);
      gloss(c, -2, -1.8, 3.4, 1.4, 0, 0.9);
    },
  },
  vung: {
    rx: 7,
    ry: 4,
    paint(c) {
      body(c, curve('M-7 0 C-4 -5 4 -5 7 0 C4 5 -4 5 -7 0 Z'), 0, 0, 6, [
        '#fff7df',
        '#ecd6a0',
        '#b08d4e',
      ]);
    },
  },
  xoi: {
    rx: 9,
    ry: 6,
    paint(c) {
      grain(c, 1, 2, 0.4, 0.9, ['#ffab6b', '#ea5a24', '#9c2a0b']);
      grain(c, -1, -2, -0.3, 0.9, ['#ffb87a', '#f06a2c', '#a8330e']);
    },
  },
  // Carried whole.
  lac: {
    rx: 24,
    ry: 14,
    paint(c) {
      const shell = curve(
        'M-24 0 C-24 -13 -12 -15 -3 -10 C5 -13 24 -14 24 0 C24 13 6 14 -2 10 C-12 15 -24 12 -24 0 Z',
      );
      body(c, shell, 0, 0, 22, ['#f4dba2', '#d0a35c', '#8d6229']);
      c.save();
      c.clip(shell);
      for (let i = -4; i <= 4; i++) line(c, 'rgba(120,78,30,.45)', 1, -22, i * 3.4, 22, i * 3);
      for (let i = -6; i <= 6; i++)
        line(c, 'rgba(120,78,30,.3)', 0.9, i * 3.8, -13, i * 3.6 + 1, 13);
      c.restore();
      gloss(c, -10, -6, 9, 3, -0.2, 0.5);
    },
  },
  ruoi: {
    rx: 22,
    ry: 14,
    paint(c) {
      for (const s of [-1, 1]) {
        line(c, '#20242c', 1.6, 4, 5 * s, 9, 12 * s, 15, 14 * s);
        line(c, '#20242c', 1.6, 0, 5 * s, -2, 13 * s, -7, 16 * s);
        line(c, '#20242c', 1.6, 7, 4 * s, 15, 8 * s, 20, 7 * s);
      }
      body(c, oval(-7, 0, 13, 8), -7, 0, 11, ['#8fd0b4', '#2c5f58', '#0f2426']);
      for (let i = 0; i < 4; i++) line(c, 'rgba(8,20,22,.5)', 1.2, -14 + i * 4, -7, -14 + i * 4, 7);
      body(c, disc(7, 0, 7.5), 7, 0, 7, ['#6b7683', '#343c48', '#12161c']);
      for (const s of [-1, 1]) {
        body(c, oval(15, 4.2 * s, 4.6, 4), 15, 4 * s, 4, ['#ff7b5a', '#b3271c', '#4d0808']);
        const wing = oval(-9, 8 * s, 15, 5.4, 0.28 * s);
        c.fillStyle = 'rgba(214,228,238,.62)';
        c.fill(wing);
        c.strokeStyle = 'rgba(70,86,100,.6)';
        c.lineWidth = 0.8;
        c.stroke(wing);
        line(c, 'rgba(70,86,100,.5)', 0.7, 4, 3 * s, -20, 10 * s);
      }
    },
  },
  tep: {
    rx: 29,
    ry: 15,
    paint(c) {
      for (let i = 0; i < 6; i++) line(c, '#c65d35', 1.3, -10 + i * 6, 4, -13 + i * 6.4, 14);
      line(c, '#d77a4b', 1, 22, -6, 34, -14, 44, -12);
      line(c, '#d77a4b', 1, 23, -4, 38, -5, 46, 0);
      const shell = curve(
        'M-26 9 C-28 -4 -14 -15 4 -14 C16 -14 26 -8 30 -2 C20 4 10 6 2 5 C-8 4 -15 6 -19 13 C-22 14 -25 13 -26 9 Z',
      );
      body(c, shell, 0, -3, 24, ['#ffb98a', '#e8733f', '#99351a']);
      c.save();
      c.clip(shell);
      for (const [x, k] of [
        [-20, 5],
        [-13, -2],
        [-5, -5],
        [3, -5],
        [11, -5],
      ] as const) {
        c.strokeStyle = 'rgba(140,42,16,.6)';
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(x - 9, k + 4, 13, -1.2, 0.8);
        c.stroke();
      }
      c.restore();
      for (const a of [2.2, 2.7])
        body(c, oval(-26, 13, 8, 3.4, a), -26, 13, 7, ['#ffb98a', '#dc6235', '#8f2f17']);
      c.fillStyle = '#1c0d08';
      c.fill(disc(22, -6, 1.9));
      gloss(c, 0, -10, 13, 2.6, 0.02, 0.6);
    },
  },
  bun: {
    rx: 30,
    ry: 12,
    paint(c) {
      const noodle = new Path2D('M-29 4 C-20 -14 -8 -10 0 0 C8 11 18 12 29 -6');
      c.lineCap = 'round';
      for (const [w, color, y] of [
        [9, '#b9ad93', 0.6],
        [7.6, '#f7f2e4', 0],
        [2.4, '#ffffff', -1.6],
      ] as const) {
        c.lineWidth = w;
        c.strokeStyle = color;
        c.save();
        c.translate(0, y);
        c.stroke(noodle);
        c.restore();
      }
    },
  },
  lapxuong: {
    rx: 26,
    ry: 22,
    paint(c) {
      const cut = oval(0, 0, 26, 21, -0.2);
      body(c, cut, 0, 0, 25, ['#e0503c', '#b3261f', '#6b0e0d']);
      c.save();
      c.clip(cut);
      specks(c, 5, 26, 22, ['#ffd9cd', '#f6b7a6', '#ffe9de'], [1.4, 3.6], 0.8);
      specks(c, 8, 20, 22, ['#7d1111'], [0.8, 2], 0.8);
      c.restore();
      gloss(c, -8, -8, 13, 5, -0.5, 0.5);
    },
  },
  nhen: {
    rx: 26,
    ry: 20,
    paint(c) {
      // On its back, legs folded in.
      for (const s of [-1, 1])
        for (let i = 0; i < 4; i++)
          line(c, '#3b2a22', 2.6, 4 - i * 2, 5 * s, 14 - i * 9, 19 * s, 6 - i * 3, 8 * s);
      body(c, oval(-12, 0, 15, 13), -12, 0, 14, ['#a58b74', '#5f4738', '#2a1b14']);
      body(c, oval(9, 0, 10, 8.4), 9, 0, 9, ['#8c7360', '#4d392e', '#21150f']);
      c.fillStyle = 'rgba(240,220,190,.35)';
      c.fill(oval(-13, -1, 6, 3));
    },
  },
  keo: {
    rx: 30,
    ry: 14,
    paint(c) {
      for (const s of [-1, 1]) {
        const twist = curve(
          `M${12 * s} -4 L${30 * s} -13 L${27 * s} 0 L${31 * s} 12 L${12 * s} 4 Z`,
        );
        body(c, twist, 21 * s, 0, 12, ['#ffffff', '#bfe3c0', '#5f9c6b']);
        line(c, '#5f9c6b', 0.9, 14 * s, 0, 27 * s, -6);
        line(c, '#5f9c6b', 0.9, 14 * s, 0, 27 * s, 7);
      }
      const roll = slab(-16, -12, 32, 24, 7);
      body(c, roll, 0, 0, 18, ['#ffffff', '#dff2dc', '#86b98a']);
      c.save();
      c.clip(roll);
      c.fillStyle = '#2f8a48';
      c.fillRect(-16, -5, 32, 10);
      c.fillStyle = '#fff3c9';
      for (let i = 0; i < 5; i++) c.fill(disc(-11 + i * 5.5, 0, 1.7));
      c.restore();
      gloss(c, -3, -8, 12, 2.6, 0, 0.8);
    },
  },
  quy: {
    rx: 36,
    ry: 26,
    paint(c) {
      const biscuit = new Path2D();
      for (let i = 0; i < 44; i++) {
        const a = (i / 44) * Math.PI * 2;
        const k = i % 2 ? 1 : 0.95;
        const x = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.45 * 36 * k;
        const y = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.45 * 25 * k;
        if (i) biscuit.lineTo(x, y);
        else biscuit.moveTo(x, y);
      }
      biscuit.closePath();
      body(c, biscuit, 0, 0, 34, ['#ffdf9e', '#e6ab52', '#a2661d']);
      c.strokeStyle = 'rgba(150,90,24,.6)';
      c.lineWidth = 1.3;
      c.stroke(slab(-26, -16, 52, 32, 5));
      c.fillStyle = 'rgba(122,68,16,.75)';
      for (let i = -2; i <= 2; i++)
        for (const y of [-9, 0, 9]) c.fill(disc(i * 9.4 + (y ? 0 : 0), y, 1.5));
    },
  },
  duoi: {
    rx: 32,
    ry: 12,
    paint(c) {
      const tail = curve(
        'M26 -9 C14 -10 4 2 -8 2 C-18 2 -24 -6 -34 -8 C-26 3 -18 11 -6 11 C8 11 16 8 28 8 C31 3 30 -5 26 -9 Z',
      );
      body(c, tail, 0, 2, 26, ['#f3dcb8', '#c79c74', '#7e5338']);
      for (let i = 0; i < 7; i++)
        line(c, 'rgba(110,66,40,.55)', 2, 22 - i * 8, -4 + i * 1.2, 21 - i * 8, 7);
      body(c, oval(27, 0, 3.4, 8), 27, 0, 7, ['#ff9c8a', '#d2473d', '#8a1c1c']);
    },
  },
  sau: {
    rx: 33,
    ry: 12,
    paint(c) {
      for (let i = 0; i < 7; i++) {
        const x = -26 + i * 8.4;
        const y = Math.sin(i * 0.9) * 3.4;
        for (const s of [-1, 1]) line(c, '#4f7a1c', 2, x, y, x + 1, y + 12 * s);
        body(c, disc(x, y, 9.4), x, y, 9, ['#e0f59a', '#8cc63b', '#477a17']);
        c.fillStyle = '#f7e06a';
        c.fill(disc(x - 0.5, y - 1, 1.7));
      }
      body(c, disc(31, 1, 7.6), 31, 1, 7.4, ['#ffcf74', '#d98324', '#7f420d']);
      c.fillStyle = '#23130a';
      c.fill(disc(34, -2, 1.4));
      c.fill(disc(34, 4, 1.4));
    },
  },
  chauchau: {
    rx: 34,
    ry: 14,
    paint(c) {
      for (const s of [-1, 1]) {
        line(c, '#4c7a22', 4.6, -2, 5 * s, -20, 15 * s);
        line(c, '#4c7a22', 1.9, -20, 15 * s, 4, 20 * s);
        line(c, '#5d8c2c', 1.7, 14, 5 * s, 20, 13 * s, 28, 14 * s);
        line(c, '#5d8c2c', 1, 30, 2 * s, 44, 9 * s);
      }
      body(c, curve('M-34 0 C-22 -9 8 -9 14 -7 L14 7 C8 9 -22 9 -34 0 Z'), -8, 0, 24, [
        '#cfe58a',
        '#86b43c',
        '#466f18',
      ]);
      line(c, '#567f22', 1.2, -32, 0, 14, 0);
      body(c, slab(10, -7.6, 13, 15.2, 5), 16, 0, 9, ['#d9eb98', '#7fae35', '#406a14']);
      body(c, oval(27, 0, 7, 6.4), 27, 0, 7, ['#dcef9f', '#8cb93f', '#4a7419']);
      for (const s of [-1, 1]) {
        c.fillStyle = '#2b1a10';
        c.fill(oval(28.5, 4.6 * s, 2.8, 2));
      }
    },
  },
  nhan: {
    rx: 26,
    ry: 25,
    paint(c) {
      line(c, '#6b4724', 3, 19, -17, 29, -27);
      body(c, disc(0, 0, 25), 0, 0, 25, ['#ecc78a', '#b98546', '#6e451c']);
      c.save();
      c.clip(disc(0, 0, 25));
      specks(c, 41, 90, 24, ['rgba(110,66,24,.35)', 'rgba(255,230,180,.35)'], [0.6, 1.6]);
      c.restore();
      // A split in the skin shows the flesh and the black stone.
      body(c, oval(5, 6, 13, 9, 0.6), 5, 6, 12, ['#ffffff', '#eef0ea', '#b3b8ae']);
      body(c, disc(7, 7, 6), 7, 7, 6, ['#6a4a3a', '#24130d', '#0c0504']);
      gloss(c, 5, 4.6, 2.4, 1.4, -0.7, 0.9);
    },
  },
  trungcut: {
    rx: 28,
    ry: 21,
    paint(c) {
      const egg = curve(
        'M-27 0 C-27 -14 -10 -21 4 -20 C19 -19 28 -10 28 0 C28 10 19 19 4 20 C-10 21 -27 14 -27 0 Z',
      );
      body(c, egg, 0, 0, 26, ['#fffbe9', '#ecdfbd', '#a8926a']);
      c.save();
      c.clip(egg);
      const roll = dice(9);
      for (let i = 0; i < 38; i++) {
        c.fillStyle = i % 3 ? 'rgba(74,46,26,.85)' : 'rgba(120,84,50,.7)';
        c.fill(lump(roll() * 54 - 27, roll() * 40 - 20, 0.8 + roll() ** 3 * 6, 0.4, i, 6));
      }
      c.restore();
      gloss(c, -8, -9, 11, 4.4, -0.3, 0.75);
    },
  },
  cachua: {
    rx: 32,
    ry: 30,
    paint(c) {
      body(c, disc(0, 0, 31), 0, 0, 31, ['#ff7a55', '#e0341f', '#971209']);
      c.fillStyle = '#ff8d6b';
      c.fill(disc(0, 0, 26));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.3;
        c.save();
        c.rotate(a);
        body(c, curve('M6 0 C9 -9 21 -11 24 -5 C25 -1 25 1 24 5 C21 11 9 9 6 0 Z'), 16, 0, 11, [
          '#ffb267',
          '#ea4a22',
          '#b31f0d',
        ]);
        for (const [x, y] of [
          [13, -2],
          [18, 3],
          [19, -4],
        ] as const) {
          c.fillStyle = '#ffe9a8';
          c.fill(oval(x, y, 2.4, 1.5, 0.4));
        }
        c.restore();
      }
      gloss(c, -9, -12, 13, 5, -0.7, 0.5);
    },
  },
  toi: {
    rx: 23,
    ry: 14,
    paint(c) {
      body(
        c,
        curve(
          'M-23 2 C-20 -10 -4 -17 10 -11 C18 -8 22 -5 25 -7 C24 2 16 13 2 13 C-10 14 -20 10 -23 2 Z',
        ),
        0,
        0,
        21,
        ['#ffffff', '#f3ead9', '#bfa98f'],
      );
      for (const y of [-5, 0, 5]) {
        c.strokeStyle = 'rgba(178,120,150,.45)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(-19, 2 + y * 0.4);
        c.quadraticCurveTo(0, y * 1.7 - 2, 20, -5 + y * 0.3);
        c.stroke();
      }
    },
  },
  mut: {
    rx: 26,
    ry: 14,
    paint(c) {
      body(c, slab(-25, -12, 50, 24, 7), 0, 0, 24, ['#fdfff4', '#d8e8b8', '#94ad6a']);
      c.save();
      c.clip(slab(-25, -12, 50, 24, 7));
      specks(c, 31, 70, 25, ['#ffffff', '#f7fbe8'], [0.7, 1.7], 0.5);
      c.restore();
      gloss(c, -7, -7, 14, 3, 0, 0.7);
    },
  },
  nem: {
    rx: 35,
    ry: 13,
    paint(c) {
      const roll = slab(-34, -13, 68, 26, 10);
      body(c, roll, 0, 0, 30, ['#f6bd68', '#c87a28', '#7a3d0c']);
      c.save();
      c.clip(roll);
      specks(c, 17, 60, 34, ['rgba(255,214,140,.55)', 'rgba(110,50,10,.35)'], [1, 3], 0.4);
      line(c, 'rgba(110,54,14,.6)', 1.4, -30, 5, 0, 8, 32, 3);
      c.restore();
      gloss(c, -6, -7, 20, 3, 0, 0.5);
    },
  },
  // The trophies.
  chay: {
    rx: 56,
    ry: 46,
    paint(c) {
      const crust = lump(0, 0, 52, 0.12, 12, 12);
      body(c, crust, 0, 0, 52, ['#f6cf87', '#cf8d38', '#7f4713']);
      c.save();
      c.clip(crust);
      const roll = dice(77);
      for (let i = 0; i < 170; i++) {
        const a = roll() * 7;
        const d = Math.sqrt(roll()) * 50;
        const toast = d / 50 + roll() * 0.5;
        grain(
          c,
          Math.cos(a) * d,
          Math.sin(a) * d,
          roll() * 3.1,
          0.72,
          toast > 1
            ? ['#d69a48', '#a7641f', '#653409']
            : toast > 0.65
              ? ['#ffe3a4', '#e3ac55', '#a76a20']
              : ['#fffbe8', '#f4e2b2', '#cfa761'],
        );
      }
      c.restore();
    },
  },
  dui: {
    rx: 72,
    ry: 38,
    paint(c) {
      body(c, slab(26, -7, 48, 14, 6), 50, 0, 20, ['#fffdf4', '#efe3c8', '#b39c78']);
      body(c, disc(74, -6, 8.4), 74, -6, 8, ['#fffdf4', '#efe3c8', '#b39c78']);
      body(c, disc(74, 6, 8.4), 74, 6, 8, ['#fffdf4', '#eaddc0', '#a98f68']);
      const meat = curve(
        'M-72 2 C-74 -26 -44 -40 -14 -36 C12 -32 30 -14 46 -9 L46 9 C30 14 10 34 -16 37 C-44 40 -70 28 -72 2 Z',
      );
      body(c, meat, -18, 0, 52, ['#f9bd63', '#c06a1f', '#6c2f08']);
      c.save();
      c.clip(meat);
      c.translate(-18, 0);
      specks(c, 3, 110, 56, ['rgba(255,206,120,.35)', 'rgba(96,36,6,.28)'], [1.2, 4.4], 0.7);
      c.restore();
      for (let i = 0; i < 4; i++)
        line(
          c,
          'rgba(96,38,8,.35)',
          1.6,
          38 - i * 5,
          -8 - i * 2,
          41 - i * 6,
          0,
          38 - i * 5,
          8 + i * 2,
        );
      gloss(c, -34, -18, 24, 8, -0.25, 0.65);
      gloss(c, 4, -16, 14, 4, 0.35, 0.4);
    },
  },
  kem: {
    rx: 80,
    ry: 38,
    paint(c) {
      // Melting away on the floor.
      c.fillStyle = 'rgba(255,196,206,.85)';
      c.fill(
        smooth([-76, -20, -50, -42, -14, -38, 2, -18, 8, 14, -8, 38, -44, 44, -76, 30, -86, 4]),
      );
      const cone = curve('M-2 -27 L78 -4 C82 -2 82 2 78 4 L-2 27 Z');
      body(c, cone, 30, 0, 40, ['#ffd58c', '#dc9a42', '#91571a']);
      c.save();
      c.clip(cone);
      for (let i = -6; i < 12; i++) {
        line(c, 'rgba(140,82,24,.6)', 1.6, i * 10 - 20, -32, i * 10 + 30, 32);
        line(c, 'rgba(140,82,24,.6)', 1.6, i * 10 - 20, 32, i * 10 + 30, -32);
      }
      c.restore();
      const cream = smooth([
        -70, -4, -62, -30, -36, -36, -10, -34, 8, -24, 4, -10, 10, 2, 3, 14, 8, 26, -12, 34, -38,
        35, -62, 26,
      ]);
      body(c, cream, -32, 0, 40, ['#fff2f0', '#ffb3bf', '#d3697f']);
      c.save();
      c.clip(cream);
      c.translate(-32, 0);
      specks(c, 29, 16, 34, ['#d63f58', '#b8263f'], [1.6, 3.4]);
      c.restore();
      gloss(c, -44, -16, 16, 7, -0.4, 0.8);
    },
  },
  xoai: {
    rx: 72,
    ry: 48,
    paint(c) {
      line(c, '#5e4322', 5, 66, -12, 80, -20);
      const fruit = curve(
        'M-72 14 C-74 -18 -40 -46 2 -46 C42 -46 72 -30 72 -8 C72 16 44 32 16 42 C-18 54 -68 48 -72 14 Z',
      );
      body(c, fruit, 0, 0, 66, ['#ffe27a', '#f6a821', '#c2570e']);
      c.save();
      c.clip(fruit);
      const blush = c.createRadialGradient(46, -16, 4, 46, -16, 64);
      blush.addColorStop(0, 'rgba(210,54,30,.75)');
      blush.addColorStop(1, 'rgba(210,54,30,0)');
      c.fillStyle = blush;
      c.fillRect(-80, -60, 160, 120);
      specks(c, 51, 80, 66, ['rgba(120,60,10,.35)', 'rgba(255,240,170,.4)'], [0.8, 1.9], 0.7);
      c.restore();
      gloss(c, -24, -22, 27, 9, -0.4, 0.75);
      body(
        c,
        curve('M78 -20 C92 -38 118 -36 128 -22 C112 -12 92 -10 78 -20 Z'),
        102,
        -24,
        24,
        LEAF,
      );
      line(c, '#a9c96f', 1.3, 80, -20, 122, -23);
    },
  },
  banhmi: {
    rx: 98,
    ry: 34,
    paint(c) {
      const loaf = curve(
        'M-98 0 C-94 -22 -60 -34 0 -34 C60 -34 94 -22 98 0 C94 22 60 34 0 34 C-60 34 -94 22 -98 0 Z',
      );
      body(c, loaf, 0, 0, 78, ['#ffd084', '#d68d38', '#8a4a12']);
      c.save();
      c.clip(loaf);
      for (const x of [-52, -4, 44]) {
        body(c, oval(x, 0, 27, 9, -0.28), x, 0, 24, ['#fff0c4', '#f0c77d', '#b9752a']);
        line(c, 'rgba(122,62,14,.7)', 2.2, x - 25, 5, x - 6, -4, x + 26, -10);
      }
      c.restore();
      gloss(c, -30, -22, 46, 5, 0, 0.55);
    },
  },
  dianem: {
    rx: 58,
    ry: 58,
    paint(c) {
      plate(c, 58);
      for (const [x, y, a] of [
        [-12, 14, 0.35],
        [8, 22, 0.35],
        [-6, -10, 0.5],
        [16, 0, 0.45],
        [2, -20, 0.3],
      ] as const) {
        c.save();
        c.translate(x, y);
        c.rotate(a);
        c.scale(0.66, 0.66);
        c.shadowColor = 'rgba(60,20,0,.5)';
        c.shadowBlur = 5;
        c.shadowOffsetY = 3;
        LOOKS.nem.paint(c);
        c.restore();
      }
      sprig(c, -30, -22, -0.6, 1.2);
    },
  },
  diaxoi: {
    rx: 58,
    ry: 58,
    paint(c) {
      plate(c, 58);
      body(c, lump(0, 0, 38, 0.05, 6, 14), 0, 0, 38, ['#ff9a55', '#e4531f', '#8f2408']);
      const roll = dice(61);
      for (let i = 0; i < 120; i++) {
        const a = roll() * 7;
        const d = Math.sqrt(roll()) * 36;
        grain(c, Math.cos(a) * d, Math.sin(a) * d, roll() * 3, 0.55, [
          '#ffb87a',
          '#ee6428',
          '#a3300c',
        ]);
      }
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * 6.283 + 0.4;
        body(c, oval(Math.cos(a) * 20, Math.sin(a) * 20, 6, 4, a), 0, 0, 24, [
          '#8c5136',
          '#4a2314',
          '#200c05',
        ]);
      }
    },
  },
  gio: {
    rx: 58,
    ry: 58,
    paint(c) {
      plate(c, 58);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const x = i ? Math.cos(a) * 24 : 0;
        const y = i ? Math.sin(a) * 24 : 0;
        c.save();
        c.shadowColor = 'rgba(90,40,10,.4)';
        c.shadowBlur = 4;
        c.shadowOffsetY = 2;
        body(c, disc(x, y, 17), x, y, 17, PORK);
        c.restore();
        c.strokeStyle = '#8fae6a';
        c.lineWidth = 1.6;
        c.stroke(disc(x, y, 16.4));
        c.save();
        c.translate(x, y);
        specks(c, i + 3, 12, 13, ['rgba(255,244,230,.9)', 'rgba(170,104,70,.4)'], [0.8, 1.6]);
        c.restore();
      }
      sprig(c, 0, 0, 0.8, 1.1);
    },
  },
  banhchung: {
    rx: 54,
    ry: 54,
    paint(c) {
      const cake = slab(-52, -52, 104, 104, 9);
      body(c, cake, 0, 0, 60, ['#8db552', '#4f7f2d', '#234a16']);
      c.save();
      c.clip(cake);
      for (let i = 0; i < 9; i++)
        line(c, 'rgba(30,66,20,.4)', 1.1, -52 + i * 13, -52, -56 + i * 14, 52);
      c.fillStyle = 'rgba(190,220,120,.18)';
      c.fill(curve('M-52 -52 L52 -52 L-52 30 Z'));
      c.restore();
      for (const k of [-26, 0, 26]) {
        for (const [a, b] of [
          [1, 0],
          [0, 1],
        ] as const) {
          const [x0, y0, x1, y1] = a ? [k, -52, k, 52] : [-52, k, 52, k];
          line(
            c,
            'rgba(20,40,10,.4)',
            4,
            x0 + 1.4 * a + b * 0,
            y0 + 1.6 * b,
            x1 + 1.4 * a,
            y1 + 1.6 * b,
          );
          line(c, '#e8cf8e', 2.8, x0, y0, x1, y1);
        }
      }
      gloss(c, -24, -28, 24, 9, -0.6, 0.35);
    },
  },
  ga: {
    rx: 86,
    ry: 62,
    paint(c) {
      const G: Dye = ['#fff0a8', '#f2c14a', '#b87a16'];
      // Legs and feet, then wings tucked along the body, neck and head held up by the beak.
      for (const s of [-1, 1]) {
        line(c, '#e0a52c', 8, -62, 20 * s, -88, 26 * s);
        for (const a of [-0.5, 0, 0.5]) line(c, '#d39422', 3.6, -88, 26 * s, -98, 26 * s + a * 20);
        body(c, oval(-42, 28 * s, 36, 22, -0.25 * s), -42, 28 * s, 32, G);
      }
      line(c, '#c98f1e', 19, 48, 0, 70, -14, 74, -30);
      line(c, '#f3c654', 15, 48, 0, 70, -14, 74, -30);
      const bird = curve(
        'M-66 0 C-66 -32 -34 -48 8 -44 C40 -40 58 -20 58 0 C58 20 40 40 8 44 C-34 48 -66 32 -66 0 Z',
      );
      body(c, bird, 0, 0, 58, G);
      c.save();
      c.clip(bird);
      specks(c, 13, 130, 58, ['rgba(176,112,16,.3)', 'rgba(255,248,200,.5)'], [0.7, 1.7], 0.8);
      line(c, 'rgba(160,100,16,.45)', 2.4, -52, 0, 40, 0);
      c.restore();
      for (const s of [-1, 1])
        body(
          c,
          curve(
            `M34 ${30 * s} C10 ${54 * s} -20 ${50 * s} -30 ${36 * s} C-10 ${34 * s} 16 ${26 * s} 34 ${30 * s} Z`,
          ),
          4,
          40 * s,
          28,
          G,
        );
      body(c, oval(76, -38, 13, 11, -0.6), 76, -38, 12, G);
      body(c, smooth([64, -50, 70, -60, 76, -54, 82, -60, 85, -50, 78, -46]), 75, -52, 11, [
        '#ff6a4c',
        '#d1261b',
        '#7e0d0b',
      ]);
      body(c, curve('M86 -44 L101 -48 L88 -36 Z'), 92, -43, 8, ['#ffe28a', '#e59b1f', '#9b5b0a']);
      // A rose in its beak, as on any feast tray.
      line(c, '#3f7a2c', 2.4, 92, -46, 104, -30);
      body(c, disc(108, -26, 9), 108, -26, 9, ['#ff8b8b', '#d3202f', '#7a0917']);
      line(c, '#8e0f1c', 1.3, 104, -26, 108, -30, 112, -25, 107, -22);
      gloss(c, -10, -22, 30, 9, -0.15, 0.7);
    },
  },
  mam: {
    rx: 232,
    ry: 232,
    paint(c) {
      body(c, disc(0, 0, 230), 0, 0, 230, BRASS);
      const well = c.createRadialGradient(-70, -90, 20, 0, 0, 206);
      well.addColorStop(0, '#ffeeb0');
      well.addColorStop(0.5, '#dfa945');
      well.addColorStop(1, '#b37a25');
      c.fillStyle = well;
      c.fill(disc(0, 0, 204));
      for (const [r, w, a] of [
        [212, 3, 0.55],
        [203, 5, 0.6],
        [168, 1.6, 0.5],
        [160, 1.6, 0.5],
        [62, 1.6, 0.5],
        [56, 1.6, 0.5],
      ] as const) {
        c.strokeStyle = `rgba(110,64,12,${a})`;
        c.lineWidth = w;
        c.stroke(disc(0, 0, r));
        c.strokeStyle = 'rgba(255,244,196,.5)';
        c.lineWidth = w * 0.5;
        c.stroke(disc(1, 1.6, r));
      }
      c.strokeStyle = 'rgba(110,64,12,.55)';
      c.lineWidth = 1.8;
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        const [x, y] = [Math.cos(a), Math.sin(a)];
        c.stroke(oval(x * 185, y * 185, 15, 7, a));
      }
      // The sun of a bronze drum.
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        c.save();
        c.rotate(a);
        c.fillStyle = 'rgba(122,72,14,.5)';
        c.fill(curve('M0 -7 L52 0 L0 7 Z'));
        c.restore();
      }
      body(c, disc(0, 0, 17), 0, 0, 17, BRASS);
    },
  },
};

function crumb(c: Ctx, dye: Dye, seed: number) {
  body(c, lump(0, 0, 7.4, 0.22, seed, 7), 0, 0, 7.4, dye);
  c.fillStyle = dye[2];
  c.globalAlpha = 0.4;
  c.fill(disc(1.6, 1, 1.3));
  c.fill(disc(-2, 2.4, 0.9));
  c.globalAlpha = 1;
}
