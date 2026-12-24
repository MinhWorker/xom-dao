/** The stall itself, about 330 wide with its feet at the origin, and the van with the loudspeaker. */
import type { Shop } from '../server/game/model.js';
import { drawClosed } from './foods.js';
import { at, box, type Ctx, line, noise, oval, path, poly, sign, stroke } from './paint.js';
import { CREW_LOOKS, drawPerson, OWNER } from './people.js';

interface Style {
  body: string;
  dark: string;
  letters: string;
  shadow: string;
  a: string;
  b: string;
  roof: 'awning' | 'thatch' | 'tile' | 'dome';
}

const STYLES: readonly Style[] = [
  {
    body: '#d7372b',
    dark: '#a82318',
    letters: '#ffd23c',
    shadow: '#7c140c',
    a: '#ffd23c',
    b: '#d7372b',
    roof: 'awning',
  },
  {
    body: '#2f7fc4',
    dark: '#215f98',
    letters: '#fff3cf',
    shadow: '#143f69',
    a: '#fff8e6',
    b: '#ff7a3c',
    roof: 'awning',
  },
  {
    body: '#ffc93c',
    dark: '#d99a1e',
    letters: '#c22a1e',
    shadow: '#fff0c0',
    a: '#2f8a7a',
    b: '#fdf6e3',
    roof: 'awning',
  },
  {
    body: '#8d5a34',
    dark: '#6b4024',
    letters: '#ffe3a0',
    shadow: '#47270f',
    a: '#f0c33c',
    b: '#d98a2b',
    roof: 'awning',
  },
  {
    body: '#17a398',
    dark: '#0f7a72',
    letters: '#fffbe8',
    shadow: '#0a524c',
    a: '#e2bd6c',
    b: '#c49a48',
    roof: 'thatch',
  },
  {
    body: '#b5472f',
    dark: '#87301e',
    letters: '#ffdf6b',
    shadow: '#571a0e',
    a: '#7a3a34',
    b: '#5c2826',
    roof: 'tile',
  },
  {
    body: '#2f6b57',
    dark: '#1f4d3e',
    letters: '#fff0d0',
    shadow: '#12332a',
    a: '#b5533b',
    b: '#fdf0dc',
    roof: 'awning',
  },
  {
    body: '#7a2f45',
    dark: '#5a1f31',
    letters: '#ffe6b8',
    shadow: '#380f1d',
    a: '#7a2f45',
    b: '#fff3e0',
    roof: 'awning',
  },
  {
    body: '#26234f',
    dark: '#17153a',
    letters: '#ff7ac8',
    shadow: '#0b0a22',
    a: '#d7372b',
    b: '#26234f',
    roof: 'awning',
  },
  {
    body: '#dfe5ef',
    dark: '#b3bccd',
    letters: '#e8503c',
    shadow: '#ffffff',
    a: '#eef1f6',
    b: '#ffb52e',
    roof: 'dome',
  },
];

/** Where the three hands work, and the height of the counter's top. */
export const HANDS = [-58, 20, 98] as const;
export const TABLE = -84;

const wheel = (ctx: Ctx, x: number) => {
  oval(ctx, '#2a2430', x, -17, 25);
  oval(ctx, '#d9d3c4', x, -17, 18);
  oval(ctx, '#5a5360', x, -17, 14);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4 + 0.3;
    line(
      ctx,
      '#d9d3c4',
      2.6,
      x - Math.cos(a) * 15,
      -17 - Math.sin(a) * 15,
      x + Math.cos(a) * 15,
      -17 + Math.sin(a) * 15,
    );
  }
  oval(ctx, '#d9d3c4', x, -17, 5);
};

/** What stands behind the hands: posts, the menu board and shelves. */
export function stallBack(ctx: Ctx, place: number, level: number) {
  const s = STYLES[place] as Style;
  ctx.save();
  ctx.globalAlpha = 0.22;
  oval(ctx, '#1a1020', 0, 0, 200, 15);
  ctx.restore();
  if (level >= 25) {
    // Plastic stools and a table for those who stay.
    for (const [x, c] of [
      [228, '#d7372b'],
      [322, '#2f7fc4'],
    ] as const) {
      poly(ctx, c, x - 15, -30, x + 15, -30, x + 20, 0, x - 20, 0);
      box(ctx, c, x - 19, -35, 38, 8, 3);
      poly(ctx, 'rgba(0,0,0,0.25)', x - 7, -22, x + 7, -22, x + 10, 0, x - 10, 0);
    }
    box(ctx, '#e8edf0', 246, -56, 60, 8, 3);
    poly(ctx, '#c4ccd2', 256, -48, 296, -48, 304, 0, 294, 0, 288, -40, 264, -40, 258, 0, 248, 0);
    box(ctx, '#bfe0ea', 262, -72, 9, 16, 2);
    drawAt(ctx, 285, -62, 0.42);
  }
  box(ctx, s.dark, -152, -262, 304, 206, 4);
  box(ctx, 'rgba(255,255,255,0.07)', -152, -262, 304, 60);
  for (const x of [-160, 150]) box(ctx, '#e9e2d0', x, -270, 10, 262);
  // Shelves: jars of what goes in.
  for (let r = 0; r < 2; r++) {
    box(ctx, 'rgba(0,0,0,0.28)', -140, -196 + r * 44, 280, 5);
    for (let i = 0; i < 13; i++) {
      const c = ['#ff9a3d', '#f7e7c0', '#8ccf5e', '#d92626', '#ffdf6b', '#a8653c'][
        (i * 5 + r) % 6
      ] as string;
      const h = 17 + noise(i, r) * 9;
      box(ctx, c, -134 + i * 21.4, -196 + r * 44 - h, 15, h, 3);
      box(ctx, 'rgba(255,255,255,0.45)', -132 + i * 21.4, -194 + r * 44 - h, 3, h - 5, 1);
      box(ctx, '#efe8d6', -135 + i * 21.4, -199 + r * 44 - h, 17, 4, 1);
    }
  }
}

const drawAt = (ctx: Ctx, x: number, y: number, s: number) =>
  at(ctx, x, y, () => drawClosed(ctx, 0b1101101), s);

/** What stands before them: the counter with its sign, the glass case, the coals and the roof. */
export function stallFront(ctx: Ctx, place: number, level: number, line2: number) {
  const s = STYLES[place] as Style;
  if (place !== 9) {
    wheel(ctx, -104);
    wheel(ctx, 104);
  } else
    for (const x of [-110, 0, 110]) {
      oval(ctx, '#8d95a8', x, -8, 20, 9);
      box(ctx, '#8d95a8', x - 4, -26, 8, 20);
    }
  box(ctx, s.body, -166, TABLE, 332, 66, 7);
  box(ctx, s.dark, -166, -32, 332, 14, 5);
  box(ctx, 'rgba(255,255,255,0.16)', -162, TABLE + 4, 324, 4, 2);
  box(ctx, '#f1ead8', -174, TABLE - 7, 348, 11, 3);
  box(ctx, '#cfc5ae', -174, TABLE + 1, 348, 3);
  sign(ctx, 'BÁNH MÌ', s.shadow, 2.5, -45, 42);
  sign(ctx, 'BÁNH MÌ', s.letters, 0, -47.5, 42);
  // The glass case, full of bread.
  box(ctx, 'rgba(255,240,200,0.5)', -164, -152, 66, 62, 4);
  for (let r = 0; r < 3; r++)
    for (let i = 0; i < 2; i++) at(ctx, -146 + i * 29, -98 - r * 16, () => loaf(ctx), 0.52);
  box(ctx, 'rgba(255,255,255,0.32)', -160, -150, 8, 56, 3);
  ctx.strokeStyle = '#f1ead8';
  ctx.lineWidth = 5;
  ctx.strokeRect(-164, -152, 66, 62);
  // The box of coals.
  path(ctx, '#4a4450', 'M-92 -112H-24L-30 -88H-86Z');
  box(ctx, '#6b6472', -95, -114, 74, 6, 2);
  if (line2 >= 1) {
    box(ctx, '#3a3640', -20, -98, 178, 10, 5);
    for (let i = 0; i < 9; i++) oval(ctx, '#8d8896', -13 + i * 20.5, -93, 3.6);
  } else {
    box(ctx, '#c98f55', -10, -96, 62, 8, 2);
    box(ctx, '#e4b27a', -10, -98, 62, 5, 2);
    box(ctx, '#f7f3e6', 74, -100, 50, 12, 2);
    box(ctx, '#e0d9c4', 74, -94, 50, 6, 2);
  }
  // The roof.
  const y = -262;
  if (s.roof === 'dome') {
    path(ctx, '#c4ccdb', `M-186 ${y + 8}C-170 -384 170 -384 186 ${y + 8}Z`);
    path(ctx, s.a, `M-186 ${y + 2}C-176 -372 120 -392 170 ${y + 2}Z`);
    box(ctx, s.b, -190, y, 380, 14, 7);
    line(ctx, '#b3bccd', 5, 0, -352, 0, -392);
    oval(ctx, '#ff5a4a', 0, -396, 8);
  } else if (s.roof === 'tile') {
    path(
      ctx,
      s.a,
      `M-206 ${y + 12}L-150 -322H150L206 ${y + 12}L222 ${y - 10}L214 ${y + 22}H-214L-222 ${y - 10}Z`,
    );
    for (let i = -9; i <= 9; i++) line(ctx, s.b, 5, i * 16, -318, i * 22, y + 14);
    box(ctx, '#ffdf6b', -152, -328, 304, 8, 3);
  } else if (s.roof === 'thatch') {
    path(ctx, s.b, `M-206 ${y + 22}L-120 -330H120L206 ${y + 22}Z`);
    for (let i = 0; i < 74; i++) {
      const x = -186 + i * 5.1;
      const top = -326 + noise(i, 1) * 30;
      line(ctx, i % 3 ? s.a : '#d3a857', 5, x * 0.66, top, x, y + 16 + noise(i, 2) * 18);
    }
    box(ctx, '#a87c36', -124, -336, 248, 12, 5);
  } else {
    const n = 11;
    for (let i = 0; i < n; i++) {
      const c = i % 2 ? s.a : s.b;
      const x0 = -198 + (396 * i) / n;
      const x1 = -198 + (396 * (i + 1)) / n;
      poly(ctx, c, x0 * 0.76, -326, x1 * 0.76, -326, x1, y, x0, y);
      path(ctx, c, `M${x0} ${y - 0.5}H${x1}V${y + 8}Q${(x0 + x1) / 2} ${y + 26} ${x0} ${y + 8}Z`);
      path(
        ctx,
        'rgba(40,10,20,0.16)',
        `M${x0} ${y - 0.5}H${x1}V${y + 8}Q${(x0 + x1) / 2} ${y + 26} ${x0} ${y + 8}Z`,
      );
    }
    box(ctx, '#f1ead8', -153, -332, 306, 8, 3);
  }
  if (level >= 200)
    at(ctx, 0, -372, () => {
      line(ctx, '#8d6a2c', 6, -40, 46, -40, 6, 40, 6, 40, 46);
      at(
        ctx,
        0,
        -6,
        () => {
          drawClosed(ctx, 0b1101101);
        },
        2.1,
      );
    });
  else if (level >= 50 && s.roof !== 'dome')
    at(ctx, 0, -352, () => {
      line(ctx, '#6b6472', 5, -52, 26, -52, 4, 52, 4, 52, 26);
      box(ctx, '#2a1420', -74, -24, 148, 36, 8);
      ctx.strokeStyle = '#ff7ac8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-69, -19, 138, 26, 5);
      ctx.stroke();
      sign(ctx, 'NÓNG GIÒN', '#ffe08a', 0, -5.5, 17);
    });
}

const loaf = (ctx: Ctx) => {
  oval(ctx, '#a8621f', 0, 1, 27, 11);
  oval(ctx, '#dc9440', 0, -1, 26, 9.5);
  stroke(ctx, '#f7cf8a', 2.6, 'M-12 -5L-7 1M-1 -6L4 0M10 -5L14 0');
};

export interface Hustle {
  time: number;
  /** Seconds since each hand was last tapped along. */
  since: readonly number[];
  /** How busy the shop looks: rounds a second, at most so many. */
  pace: number;
  low: boolean;
}

/** The hands at work, between the back and the front. */
export function drawCrew(ctx: Ctx, shop: Shop, look: Hustle) {
  const at3 = Math.min(2, Math.floor(shop.done * 3));
  for (let i = 0; i < 3; i++) {
    const hired = i < shop.crew;
    const here = !hired && (shop.crew === 0 ? at3 === i : i === Math.max(shop.crew, at3));
    if (!hired && !here) continue;
    const busy = hired ? shop.crew >= 3 || shop.done * 3 < i + 1 : (look.since[i] ?? 9) < 0.35;
    const speed = hired ? 0.9 + Math.min(1.4, look.pace) : 3;
    at(ctx, HANDS[i] as number, -40, () =>
      drawPerson(ctx, hired ? (CREW_LOOKS[i] ?? OWNER) : OWNER, {
        arms: 'work',
        beat: busy ? look.time * speed + i * 0.3 : 0.1,
        mood: shop.line >= 2 ? 'glad' : 'calm',
        blink: (look.time + i * 1.3) % 3.7 < 0.13,
      }),
    );
  }
}

/** The bread on its way over the coals, the board and the paper; the robots, if there are any. */
export function drawWork(ctx: Ctx, shop: Shop, look: Hustle) {
  const { time } = look;
  // Embers.
  for (let i = 0; i < 9; i++) {
    ctx.save();
    ctx.globalAlpha = 0.65 + 0.35 * Math.sin(time * 5 + i * 1.7);
    oval(ctx, i % 2 ? '#ff7a2a' : '#ffb53c', -86 + i * 7.3, -113, 4.4, 2.6);
    ctx.restore();
  }
  if (shop.line >= 1) {
    const shift = (time * (26 + look.pace * 30)) % 44;
    for (let i = 0; i < 4; i++) {
      const x = -8 + shift + i * 44;
      if (x < 150) at(ctx, x, -104, () => drawClosed(ctx, shop.menu, x > 86), 0.62);
    }
    at(ctx, -58, -118, () => loaf(ctx), 0.8);
  } else {
    const t = Math.min(0.999, shop.done) * 3;
    const step = Math.floor(t);
    const part = t - step;
    if (step === 0)
      at(
        ctx,
        -58,
        -119 - Math.sin(part * 3.14) * 5,
        () => loaf(ctx),
        0.95,
        Math.sin(part * 3.14) * 0.12,
      );
    else
      at(
        ctx,
        step === 1 ? 20 : 98,
        -108 - Math.max(0, 0.25 - part) * 40,
        () => drawClosed(ctx, shop.menu, step === 2 && part > 0.4),
        0.92,
      );
  }
  if (shop.line >= 2)
    for (const [i, x] of [-20, 59, 132].entries()) {
      const a = Math.sin(time * (3 + look.pace * 2) + i * 2);
      const kx = x + 16 + a * 6;
      const hy = -138 + a * 14;
      line(ctx, '#7f8aa0', 9, x, -246, kx, -196);
      line(ctx, '#aab4c8', 7, kx, -196, x + a * 10, hy);
      oval(ctx, '#ffc93c', kx, -196, 7.5);
      oval(ctx, '#ffc93c', x, -246, 9);
      stroke(
        ctx,
        '#7f8aa0',
        4.6,
        `M${x + a * 10 - 8} ${hy + 12}Q${x + a * 10 - 10} ${hy} ${x + a * 10} ${hy}Q${x + a * 10 + 10} ${hy} ${x + a * 10 + 8} ${hy + 12}`,
      );
    }
}

/** Coloured lights along the roof. */
export function drawLights(ctx: Ctx, level: number, time: number) {
  if (level < 10) return;
  const colors = ['#ffd23c', '#ff5f7a', '#6fe0ff', '#8cff9a'];
  for (let i = 0; i < 15; i++) {
    const x = -182 + i * 26;
    const y = -236 + Math.sin((i % 5) * 0.78) * 9;
    const on = Math.sin(time * 4 + i * 1.9) > -0.2;
    if (on) {
      ctx.save();
      ctx.globalAlpha = 0.28;
      oval(ctx, colors[i % 4] as string, x, y, 11);
      ctx.restore();
    }
    oval(ctx, on ? (colors[i % 4] as string) : '#7a6a72', x, y, 4.4);
  }
  if (level >= 100)
    for (const x of [-150, 150]) {
      const sway = Math.sin(time * 1.4 + x) * 8;
      line(ctx, 'rgba(255,255,255,0.7)', 1.6, x, -262, x + sway, -376);
      for (const [dx, dy, c] of [
        [-14, -6, '#ff5f7a'],
        [14, -2, '#ffd23c'],
        [0, -26, '#4fc4ff'],
      ] as const) {
        oval(ctx, c, x + sway + dx, -390 + dy, 15, 18);
        oval(ctx, 'rgba(255,255,255,0.5)', x + sway + dx - 5, -397 + dy, 4, 6);
      }
    }
}

/** The motorbike with the loudspeaker, driving to the left; its wheels at the origin. */
export function drawVan(ctx: Ctx, time: number) {
  const bump = Math.abs(Math.sin(time * 9)) * 2.4;
  ctx.save();
  ctx.globalAlpha = 0.25;
  oval(ctx, '#1a1020', 10, 2, 92, 9);
  ctx.restore();
  for (const x of [-52, 58]) {
    oval(ctx, '#26222d', x, -20, 21);
    oval(ctx, '#b9b6c2', x, -20, 11);
    line(
      ctx,
      '#26222d',
      3,
      x - Math.cos(time * 14) * 10,
      -20 - Math.sin(time * 14) * 10,
      x + Math.cos(time * 14) * 10,
      -20 + Math.sin(time * 14) * 10,
    );
  }
  ctx.translate(0, -bump);
  at(
    ctx,
    2,
    -14,
    () =>
      drawPerson(
        ctx,
        { ...OWNER, head: 'helmet', hat: '#d7372b', top: '#fdf6e3', has: ['tash'] },
        { side: -1, arms: 'wave', beat: time * 0.4, mood: 'glad' },
      ),
    0.86,
  );
  box(ctx, '#ffc93c', 26, -104, 74, 58, 5);
  box(ctx, '#d7372b', 26, -86, 74, 20);
  sign(ctx, 'BÁNH MÌ', '#fff3cf', 63, -75, 14);
  at(ctx, 48, -110, () => loaf(ctx), 0.7);
  at(ctx, 78, -110, () => loaf(ctx), 0.7);
  path(
    ctx,
    '#2f8a7a',
    'M-70 -28C-66 -56 -46 -56 -34 -44C-28 -58 -18 -62 -6 -62H34V-24C20 -12 -18 -12 -30 -24C-40 -40 -56 -40 -60 -28ZM-50 -50L-60 -84L-44 -90L-32 -48Z',
  );
  line(ctx, '#26222d', 5, -52, -88, -38, -92);
  at(
    ctx,
    -52,
    -118,
    () => {
      poly(ctx, '#e8edf0', 20, -9, -16, -27, -16, 27, 20, 9);
      oval(ctx, '#b5bfc7', -16, 0, 9, 27);
      box(ctx, '#d7372b', 18, -11, 16, 22, 4);
    },
    1,
    0.1,
  );
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.globalAlpha = 1 - ((time * 1.6 + i / 3) % 1);
    const r = 24 + ((time * 1.6 + i / 3) % 1) * 46;
    ctx.strokeStyle = '#fff3a8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(-66, -118, r, 2.5, 3.8);
    ctx.stroke();
    ctx.restore();
  }
}
