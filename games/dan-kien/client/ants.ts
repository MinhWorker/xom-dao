/** Ants of every kind, their enemies, and what comes down on them. Heads point along +x. */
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

export type Caste = 'tho' | 'linh' | 'lua' | 'chua';

const SKIN: Record<Caste, { back: Dye; head: Dye; leg: string }> = {
  tho: {
    back: ['#a9582f', '#5a2413', '#230b06'],
    head: ['#b8653a', '#6a2c17', '#2b0f08'],
    leg: '#3a170c',
  },
  linh: {
    back: ['#6f5a5c', '#2d2024', '#0e080a'],
    head: ['#ef6a3a', '#a92a16', '#4d0c07'],
    leg: '#1f1214',
  },
  lua: {
    back: ['#ff8a4a', '#d9361a', '#7c1008'],
    head: ['#ffa05c', '#e5481f', '#8a160a'],
    leg: '#8e1c0c',
  },
  chua: {
    back: ['#c98a3a', '#7a3d14', '#321407'],
    head: ['#c9763a', '#7a3517', '#331208'],
    leg: '#421b0c',
  },
};

/** Steps of the gait in the atlas; `STEPS` itself is an ant on its back. */
export const STEPS = 6;

/** An ant 100 long at one step of its gait. */
export function ant(c: Ctx, caste: Caste, step: number) {
  const { back, head, leg } = SKIN[caste];
  const flat = step === STEPS;
  const big = caste === 'linh' ? 1.32 : 1;
  const beat = (step / STEPS) * Math.PI * 2;
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      // Three legs reach while three push.
      const swing = flat ? 0 : Math.sin(beat + ((k + (s > 0 ? 1 : 0)) % 2) * Math.PI);
      const x = 13 - k * 8;
      const reach = [22, 2, -22][k] as number;
      const knee = [x + reach * 0.55 + swing * 4, (flat ? 13 : 19) * s];
      const foot = flat
        ? [x + reach * 0.25, 7 * s]
        : [x + reach * 1.25 + swing * 9, (33 - (k === 1 ? 0 : 2)) * s];
      line(c, leg, 3.6, x, 4 * s, knee[0] as number, knee[1] as number);
      line(c, leg, 2.4, knee[0] as number, knee[1] as number, foot[0] as number, foot[1] as number);
    }
    const wave = flat ? 0 : Math.sin(beat + s) * 2.4;
    line(c, leg, 2.2, 36, 4 * s, 43, 13 * s + wave, 55, 11 * s + wave * 1.6);
  }
  const rear = caste === 'chua' ? 31 : 20;
  const x = caste === 'chua' ? -37 : -28;
  body(c, oval(x, 0, rear, caste === 'chua' ? 17 : 13.5), x, 0, rear * 0.84, back);
  c.save();
  c.clip(oval(x, 0, rear, 17));
  for (let i = 0; i < 4; i++) {
    c.strokeStyle = 'rgba(20,4,0,.42)';
    c.lineWidth = 1.8;
    c.beginPath();
    c.arc(x + rear * 0.9 - i * rear * 0.44, 0, 17, Math.PI * 0.62, Math.PI * 1.38);
    c.stroke();
  }
  c.restore();
  gloss(c, x - 3, -5, rear * 0.55, 4, 0, 0.7);
  body(c, disc(-5, 0, 4.4), -5, 0, 4, back);
  body(c, oval(7, 0, 12, 7.4), 7, 0, 10, back);
  gloss(c, 6, -2.6, 6, 2, 0, 0.45);
  for (const s of [-1, 1]) {
    line(c, leg, caste === 'linh' ? 5 : 3, 38, 5 * s * big, 45 + big * 3, 5.6 * s * big);
    line(c, leg, caste === 'linh' ? 3.6 : 2, 45 + big * 3, 5.6 * s * big, 49 + big * 3, 1.4 * s);
  }
  body(c, oval(30, 0, 11.5 * big, 10 * big), 30, 0, 10 * big, head);
  gloss(c, 28, -4, 5.4 * big, 2.6, 0, 0.55);
  for (const s of [-1, 1]) {
    c.fillStyle = '#0d0503';
    c.fill(oval(32, 7.4 * s * big, 2.8, 2.1));
  }
  if (caste !== 'chua') return;
  c.fillStyle = '#ffd34d';
  c.strokeStyle = '#8a5410';
  c.lineWidth = 1.4;
  const crown = curve('M20 -9 L31 -12 L26 -5 L36 -2 L26 1 L31 9 L20 7 Z');
  c.fill(crown);
  c.stroke(crown);
}

export function spider(c: Ctx, step: number) {
  const lift = step ? 1 : -1;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const a = [0.5, 1.15, 1.95, 2.65][i] as number;
      const k = (i + (s > 0 ? 1 : 0)) % 2 ? lift * 0.09 : -lift * 0.09;
      const [x, y] = [Math.cos(a + k), Math.sin(a + k) * s];
      const [fx, fy] = [Math.cos(a + k * 1.8), Math.sin(a + k * 1.8) * s];
      line(c, '#2c1d16', 5, 8 + x * 8, y * 8, 8 + x * 34, y * 34);
      line(c, '#4a3427', 3.2, 8 + x * 34, y * 34, 8 + fx * 66, fy * 62);
      line(c, '#c9a67e', 2.4, 8 + x * 30, y * 30, 8 + x * 35, y * 35);
    }
  }
  body(c, oval(-20, 0, 27, 22), -20, 0, 25, ['#c9ab8b', '#6e503d', '#261811']);
  c.fillStyle = 'rgba(248,224,180,.75)';
  for (const [x, r] of [
    [-34, 3],
    [-26, 4.6],
    [-15, 5.6],
  ] as const)
    for (const s of [-1, 1]) c.fill(oval(x, 6 * s, r, r * 0.6, 0.5 * s));
  body(c, oval(13, 0, 15, 13), 13, 0, 14, ['#a98a70', '#57402f', '#1f140e']);
  for (const [x, y, r] of [
    [22, -3.4, 2.7],
    [22, 3.4, 2.7],
    [18, -7.4, 1.8],
    [18, 7.4, 1.8],
  ] as const) {
    c.fillStyle = '#0a0504';
    c.fill(disc(x, y, r));
    c.fillStyle = '#ffffff';
    c.fill(disc(x - r * 0.3, y - r * 0.35, r * 0.34));
  }
  for (const s of [-1, 1]) line(c, '#2c1d16', 4, 25, 4 * s, 33, 5 * s, 35, 1.5 * s);
}

/** The spider's web: threads from a middle, and rings between them. */
export function web(c: Ctx) {
  const ends = Array.from({ length: 11 }, (_, i) => {
    const a = (i / 11) * Math.PI * 2 + (i % 2) * 0.14;
    const r = 92 + ((i * 37) % 20);
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  });
  for (const [x, y] of ends) line(c, 'rgba(255,255,255,.75)', 1.3, 0, 0, x, y);
  for (let k = 1; k <= 7; k++) {
    c.strokeStyle = `rgba(255,255,255,${0.75 - k * 0.05})`;
    c.lineWidth = 1.1;
    c.beginPath();
    for (let i = 0; i <= ends.length; i++) {
      const [x, y] = ends[i % ends.length] as readonly [number, number];
      const [px, py] = ends[(i + ends.length - 1) % ends.length] as readonly [number, number];
      const m = k / 7.4;
      if (!i) c.moveTo(x * m, y * m);
      else c.quadraticCurveTo((x + px) * m * 0.42, (y + py) * m * 0.42, x * m, y * m);
    }
    c.stroke();
  }
}

export function gecko(c: Ctx, step: number) {
  const k = step ? 1 : -1;
  const skin: Dye = ['#f7e4c6', '#cfa67e', '#85593c'];
  for (const [x, s, way] of [
    [26, 1, k],
    [26, -1, -k],
    [-24, 1, -k],
    [-24, -1, k],
  ] as const) {
    const fx = x + (x > 0 ? 12 : -10) + way * 9;
    line(c, '#a97c58', 9, x, 8 * s, x + way * 5, 24 * s, fx, 35 * s);
    line(c, '#dcb890', 6, x, 8 * s, x + way * 5, 24 * s, fx, 35 * s);
    for (let i = -2; i <= 2; i++) {
      const tip = [fx + 4 + i * 5, (44 - Math.abs(i) * 2.4) * s] as const;
      line(c, '#c79a72', 3, fx, 35 * s, ...tip);
      c.fillStyle = '#e9caa4';
      c.fill(disc(tip[0], tip[1], 2.7));
    }
  }
  const spine = curve(
    `M74 0 C70 -13 56 -15 46 -10 C30 -19 -14 -19 -34 -9 C-62 ${-8 + k * 8} -84 ${k * 16} -112 ${-k * 9} C-86 ${k * 26} -58 ${10 + k * 9} -34 10 C-14 19 30 19 46 10 C56 15 70 13 74 0 Z`,
  );
  body(c, spine, 4, 0, 60, skin);
  c.save();
  c.clip(spine);
  for (let i = 0; i < 9; i++)
    line(c, 'rgba(120,72,42,.42)', 5, 40 - i * 15, -20, 34 - i * 15, 0, 40 - i * 15, 20);
  specks(c, 7, 80, 70, ['rgba(255,246,226,.5)', 'rgba(110,66,38,.35)'], [0.8, 2.2], 0.25);
  c.restore();
  for (const s of [-1, 1]) {
    body(c, oval(57, 10 * s, 6, 5), 57, 10 * s, 5.4, ['#f6f0a0', '#b09b28', '#4b3c0a']);
    c.fillStyle = '#120a04';
    c.fill(oval(57.5, 10 * s, 3.4, 1.1));
  }
  gloss(c, 22, -7, 30, 4, 0, 0.35);
}

/** A chick from above; at step 1 it pecks. */
export function chick(c: Ctx, step: number) {
  const down: Dye = ['#fff6b0', '#ffd23f', '#d18d12'];
  for (const s of [-1, 1]) {
    const x = step ? -4 : 8 * s;
    for (const a of [-0.5, 0, 0.5]) line(c, '#e07b1c', 3.4, x, 22 * s, x + 17, 22 * s + a * 18);
  }
  body(
    c,
    smooth([-54, 0, -44, -10, -30, -28, 0, -34, 24, -26, 32, 0, 24, 26, 0, 34, -30, 28, -44, 10]),
    -8,
    0,
    38,
    down,
  );
  for (const s of [-1, 1])
    body(c, oval(-12, 27 * s, 24, 11, 0.2 * s), -12, 27 * s, 20, ['#ffeea0', '#f4bf2b', '#c07d0c']);
  c.save();
  c.translate(-8, 0);
  specks(c, 3, 60, 32, ['rgba(255,255,220,.6)', 'rgba(214,142,20,.3)'], [1, 2.6]);
  c.restore();
  const x = step ? 50 : 34;
  body(c, curve(`M${x + 14} -7 L${x + 36} 0 L${x + 14} 7 Z`), x + 20, 0, 11, [
    '#ffc169',
    '#ee7d1a',
    '#9c4407',
  ]);
  body(c, disc(x, 0, 21), x, 0, 21, down);
  for (const s of [-1, 1]) {
    c.fillStyle = '#1b0f06';
    c.fill(oval(x + 8, 13.5 * s, 4, 3.4));
    c.fillStyle = '#fff';
    c.fill(disc(x + 7, 13 * s - 1, 1.2));
  }
}

/** The sole of a rubber sandal, coming down. */
export function sandal(c: Ctx) {
  const sole = curve(
    'M-128 -4 C-132 -44 -96 -58 -60 -48 C-20 -38 20 -56 66 -60 C108 -62 134 -34 132 2 C130 40 104 58 66 56 C20 54 -20 36 -60 46 C-98 54 -126 34 -128 -4 Z',
  );
  body(c, sole, 0, 0, 120, ['#7fc4e8', '#2f7fb4', '#123f63']);
  c.save();
  c.clip(sole);
  c.lineWidth = 5;
  for (let i = -9; i <= 9; i++) {
    c.strokeStyle = 'rgba(12,44,74,.5)';
    const x = i * 15;
    c.stroke(new Path2D(`M${x} -64 l8 16 l-8 16 l8 16 l-8 16 l8 16 l-8 16 l8 16 l-8 16`));
    c.strokeStyle = 'rgba(180,228,250,.4)';
    c.stroke(new Path2D(`M${x + 3.4} -64 l8 16 l-8 16 l8 16 l-8 16 l8 16 l-8 16 l8 16 l-8 16`));
  }
  c.restore();
  for (const [x, y] of [
    [76, 0],
    [-22, -30],
    [-22, 30],
  ] as const) {
    body(c, disc(x, y, 9), x, y, 9, ['#ffffff', '#e2e6e8', '#8d979c']);
    c.fillStyle = '#6d7a80';
    c.fill(disc(x, y, 3));
  }
  c.strokeStyle = 'rgba(8,34,58,.55)';
  c.lineWidth = 5;
  c.stroke(sole);
}

/** The foot of a glass coming down. */
export function glass(c: Ctx) {
  c.fillStyle = 'rgba(196,224,222,.62)';
  c.fill(disc(0, 0, 118));
  body(c, disc(0, 0, 96), 0, 0, 96, ['#e9b769', '#b5651d', '#5d2708'], 0.6);
  for (let i = 0; i < 4; i++) {
    c.save();
    c.translate([-30, 34, 8, -14][i] as number, [-22, -8, 36, 20][i] as number);
    c.rotate(i * 0.9);
    c.fillStyle = 'rgba(255,250,236,.55)';
    c.fill(slab(-19, -19, 38, 38, 8));
    c.strokeStyle = 'rgba(255,255,255,.7)';
    c.lineWidth = 2.4;
    c.stroke(slab(-19, -19, 38, 38, 8));
    c.restore();
  }
  for (const [r, w, a] of [
    [116, 6, 0.8],
    [98, 3, 0.55],
    [106, 2, 0.35],
  ] as const) {
    c.strokeStyle = `rgba(255,255,255,${a})`;
    c.lineWidth = w;
    c.stroke(disc(0, 0, r));
  }
  gloss(c, -56, -62, 46, 14, -0.8, 0.85);
}

export function honeyDrop(c: Ctx) {
  const drop = lump(0, 0, 30, 0.1, 5, 9);
  body(c, drop, 0, 0, 30, ['#ffe680', '#f7a814', '#b05a04']);
  body(c, disc(33, 16, 7), 33, 16, 7, ['#ffe680', '#f7a814', '#b05a04']);
  body(c, disc(-28, 25, 4.6), -28, 25, 4.6, ['#ffe680', '#f7a814', '#b05a04']);
  gloss(c, -9, -12, 13, 6, -0.7, 0.95);
  gloss(c, 11, 13, 9, 3, -0.7, 0.4);
}

/** The nest from above: pellets of earth carried out and dropped around a hole. */
export function mound(c: Ctx) {
  const roll = dice(12);
  const base = c.createRadialGradient(0, 0, 10, 0, 0, 66);
  base.addColorStop(0, '#6b3f22');
  base.addColorStop(0.5, 'rgba(128,80,46,.9)');
  base.addColorStop(1, 'rgba(128,80,46,0)');
  c.fillStyle = base;
  c.fill(lump(0, 0, 64, 0.1, 3, 13));
  const dyes: Dye[] = [
    ['#e2b183', '#b27a4b', '#6e4323'],
    ['#d29c6a', '#9c6638', '#5b3519'],
    ['#edc69c', '#c18c5c', '#7f5230'],
  ];
  const pellets = Array.from({ length: 520 }, () => {
    const a = roll() * Math.PI * 2;
    // Thickest halfway out, thinning towards the edge.
    const d = 15 + (roll() + roll() * roll()) * 27;
    return { x: Math.cos(a) * d, y: Math.sin(a) * d, d, r: 1.7 + roll() * 2.7, k: roll() };
  }).sort((p, q) => q.d - p.d);
  for (const { x, y, r, k } of pellets) {
    c.fillStyle = 'rgba(48,24,10,.4)';
    c.fill(disc(x + r * 0.4, y + r * 0.55, r));
    // The slope that faces the light is brighter.
    const lit = -x - y > 10 ? 2 : k > 0.5 ? 0 : 1;
    body(c, disc(x, y, r), x, y, r, dyes[lit] as Dye, 0);
  }
  const hole = c.createRadialGradient(1, 2, 4, 0, 0, 19);
  hole.addColorStop(0, '#0e0502');
  hole.addColorStop(0.72, '#1c0c05');
  hole.addColorStop(1, 'rgba(48,24,11,0)');
  c.fillStyle = hole;
  c.fill(lump(0, 0, 19, 0.06, 8, 9));
}
