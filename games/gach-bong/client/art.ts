/** Paints cement tiles, the floor they go on and what stands in their way. */

/** One dye of a tile. `chalk` is its colour as a number on the floor. */
export interface Dye {
  ground: string;
  accent: string;
  light: string;
  dark: string;
  side: string;
  chalk: string;
}

export const DYES = {
  la: {
    ground: '#2f7a5c',
    accent: '#e3b23c',
    light: '#f3e8cd',
    dark: '#17402f',
    side: '#1b4a38',
    chalk: '#9fe3bd',
  },
  son: {
    ground: '#b8432c',
    accent: '#f0b33a',
    light: '#f6e6ca',
    dark: '#591c13',
    side: '#6d2416',
    chalk: '#ffb09a',
  },
  cham: {
    ground: '#2d5f94',
    accent: '#e98a4b',
    light: '#eef0e2',
    dark: '#152f4e',
    side: '#1b3c60',
    chalk: '#a5d5ff',
  },
  nghe: {
    ground: '#dc9a26',
    accent: '#a83a26',
    light: '#fdf0cd',
    dark: '#5d3a0c',
    side: '#85590f',
    chalk: '#ffe07a',
  },
} as const satisfies Record<string, Dye>;
export type DyeId = keyof typeof DYES;

type Ctx = CanvasRenderingContext2D;

export function sheet(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(w));
  canvas.height = Math.max(1, Math.ceil(h));
  return [canvas, canvas.getContext('2d') as Ctx];
}

/** The same chance for the same place, 0 to 1. */
export function chance(a: number, b = 0, c = 0): number {
  let h = Math.imul(a + 11, 374761393) ^ Math.imul(b + 7, 668265263) ^ Math.imul(c + 3, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const disc = (g: Ctx, x: number, y: number, r: number, fill: string) => {
  g.fillStyle = fill;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
};

const shape = (g: Ctx, points: readonly (readonly [number, number])[], fill: string) => {
  g.fillStyle = fill;
  g.beginPath();
  for (const [x, y] of points) g.lineTo(x, y);
  g.closePath();
  g.fill();
};

/** `n` petals around the middle, from `from` out to `to`. */
function petals(g: Ctx, n: number, from: number, to: number, width: number, fill: string, off = 0) {
  g.fillStyle = fill;
  for (let i = 0; i < n; i++) {
    g.save();
    g.rotate(((i + off) / n) * Math.PI * 2);
    g.beginPath();
    g.moveTo(from, 0);
    g.quadraticCurveTo((from + to) / 2, -width, to, 0);
    g.quadraticCurveTo((from + to) / 2, width, from, 0);
    g.fill();
    g.restore();
  }
}

const star = (points: number, out: number, inner: number, turn = 0) =>
  Array.from({ length: points * 2 }, (_, i): [number, number] => {
    const a = turn + (i / (points * 2)) * Math.PI * 2;
    const r = i % 2 ? inner : out;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });

const CORNERS = [
  [-0.5, -0.5],
  [0.5, -0.5],
  [0.5, 0.5],
  [-0.5, 0.5],
] as const;

/** The patterns, each on a tile of side 1 around the middle. Edges meet the next tile's. */
const PATTERNS = {
  bong(g: Ctx, d: Dye) {
    for (const [x, y] of CORNERS) {
      disc(g, x, y, 0.3, d.light);
      disc(g, x, y, 0.235, d.ground);
      disc(g, x, y, 0.15, d.accent);
      disc(g, x, y, 0.07, d.dark);
    }
    petals(g, 4, 0.05, 0.43, 0.17, d.light);
    petals(g, 4, 0.12, 0.34, 0.075, d.accent);
    petals(g, 4, 0.04, 0.27, 0.1, d.light, 0.5);
    disc(g, 0, 0, 0.085, d.dark);
    disc(g, 0, 0, 0.045, d.accent);
  },
  sao(g: Ctx, d: Dye) {
    for (const [x, y] of CORNERS) {
      g.save();
      g.translate(x, y);
      shape(g, star(4, 0.3, 0.12, 0), d.light);
      shape(g, star(4, 0.17, 0.07, 0), d.dark);
      g.restore();
    }
    shape(g, star(8, 0.44, 0.27, Math.PI / 8), d.light);
    shape(g, star(8, 0.34, 0.2, Math.PI / 8), d.ground);
    shape(g, star(8, 0.25, 0.11, 0), d.accent);
    disc(g, 0, 0, 0.09, d.light);
    disc(g, 0, 0, 0.045, d.dark);
  },
  khe(g: Ctx, d: Dye) {
    for (const [x, y] of CORNERS) {
      g.save();
      g.translate(x, y);
      g.rotate(Math.PI / 4);
      g.fillStyle = d.dark;
      g.fillRect(-0.15, -0.15, 0.3, 0.3);
      g.fillStyle = d.accent;
      g.fillRect(-0.085, -0.085, 0.17, 0.17);
      g.restore();
    }
    for (const r of [0.235, 0.175, 0.12]) {
      const fill = r > 0.2 ? d.light : r > 0.15 ? d.dark : d.light;
      for (const [x, y] of [
        [0.215, 0],
        [-0.215, 0],
        [0, 0.215],
        [0, -0.215],
      ] as const)
        disc(g, x, y, r, fill);
      if (r > 0.2) disc(g, 0, 0, 0.2, fill);
    }
    shape(g, star(4, 0.27, 0.13, Math.PI / 4), d.accent);
    disc(g, 0, 0, 0.075, d.dark);
  },
  vong(g: Ctx, d: Dye) {
    for (const [x, y] of CORNERS) {
      disc(g, x, y, 0.5, d.light);
      disc(g, x, y, 0.42, d.ground);
      disc(g, x, y, 0.32, d.light);
      disc(g, x, y, 0.26, d.accent);
      disc(g, x, y, 0.13, d.dark);
    }
    shape(g, star(4, 0.3, 0.085, Math.PI / 4), d.dark);
    shape(g, star(4, 0.22, 0.09, 0), d.light);
    disc(g, 0, 0, 0.05, d.accent);
  },
  gio(g: Ctx, d: Dye) {
    for (let i = 0; i < 4; i++) {
      g.save();
      g.rotate((i * Math.PI) / 2);
      shape(
        g,
        [
          [0, 0],
          [0.5, 0],
          [0.5, 0.5],
        ],
        d.light,
      );
      shape(
        g,
        [
          [0, 0],
          [0.5, 0],
          [0.25, 0.25],
        ],
        d.dark,
      );
      shape(
        g,
        [
          [0.5, 0],
          [0.5, 0.25],
          [0.375, 0.125],
        ],
        d.accent,
      );
      g.restore();
    }
    disc(g, 0, 0, 0.13, d.light);
    petals(g, 8, 0.02, 0.115, 0.03, d.ground);
  },
  thoi(g: Ctx, d: Dye) {
    const diamond = (r: number, fill: string) =>
      shape(
        g,
        [
          [r, 0],
          [0, r],
          [-r, 0],
          [0, -r],
        ],
        fill,
      );
    for (const [x, y] of CORNERS) {
      g.save();
      g.translate(x, y);
      petals(g, 4, 0.02, 0.3, 0.11, d.accent, 0.5);
      disc(g, 0, 0, 0.07, d.light);
      g.restore();
    }
    diamond(0.5, d.light);
    diamond(0.42, d.dark);
    diamond(0.37, d.ground);
    diamond(0.27, d.light);
    petals(g, 4, 0.03, 0.2, 0.09, d.ground);
    petals(g, 4, 0.03, 0.14, 0.06, d.accent, 0.5);
    disc(g, 0, 0, 0.035, d.dark);
  },
  canh(g: Ctx, d: Dye) {
    petals(g, 4, 0.04, 0.69, 0.3, d.light, 0.5);
    petals(g, 4, 0.14, 0.6, 0.18, d.ground, 0.5);
    petals(g, 4, 0.2, 0.53, 0.08, d.accent, 0.5);
    for (const [x, y] of [
      [0.5, 0],
      [-0.5, 0],
      [0, 0.5],
      [0, -0.5],
    ] as const) {
      g.save();
      g.translate(x, y);
      shape(g, star(4, 0.17, 0.09, 0), d.accent);
      disc(g, 0, 0, 0.055, d.dark);
      g.restore();
    }
    disc(g, 0, 0, 0.1, d.dark);
    petals(g, 8, 0.02, 0.09, 0.03, d.light);
  },
  /** What fills the cells left over: a plain tile. */
  tron(g: Ctx, d: Dye) {
    for (const [x, y] of CORNERS) {
      g.save();
      g.translate(x, y);
      g.rotate(Math.PI / 4);
      g.fillStyle = d.dark;
      g.fillRect(-0.11, -0.11, 0.22, 0.22);
      g.restore();
    }
  },
} as const;
export type PatternId = keyof typeof PATTERNS;

const PLAIN: Dye = {
  ground: '#e9dcc0',
  accent: '#c9b891',
  light: '#f6eedb',
  dark: '#a08f70',
  side: '#8d7d60',
  chalk: '#fff',
};

/** Specks of a cement surface, drawn once and laid over everything. */
let grain: HTMLCanvasElement | null = null;
function specks(): HTMLCanvasElement {
  if (grain) return grain;
  const [canvas, g] = sheet(256, 256);
  const image = g.createImageData(256, 256);
  for (let i = 0; i < 256 * 256; i++) {
    const n = chance(i, 5) - 0.5;
    image.data.fill(n > 0 ? 255 : 0, i * 4, i * 4 + 3);
    image.data[i * 4 + 3] = Math.abs(n) ** 2 * 150;
  }
  g.putImageData(image, 0, 0);
  grain = canvas;
  return canvas;
}

const tiles = new Map<string, HTMLCanvasElement>();

/** One tile of `size` device px. */
export function tile(pattern: PatternId, dye: DyeId | null, size: number): HTMLCanvasElement {
  const px = Math.max(4, Math.round(size));
  const key = `${pattern}/${dye}/${px}`;
  const made = tiles.get(key);
  if (made) return made;
  const d = dye ? DYES[dye] : PLAIN;
  const [canvas, g] = sheet(px, px);
  g.save();
  g.scale(px, px);
  g.translate(0.5, 0.5);
  g.fillStyle = d.ground;
  g.fillRect(-0.5, -0.5, 1, 1);
  PATTERNS[pattern](g, d);
  g.restore();
  g.fillStyle = g.createPattern(specks(), 'repeat') as CanvasPattern;
  g.globalAlpha = 0.5;
  g.fillRect(0, 0, px, px);
  g.globalAlpha = 1;
  const joint = Math.max(1, px * 0.028);
  g.strokeStyle = 'rgb(40 28 18 / 0.55)';
  g.lineWidth = joint;
  g.strokeRect(0, 0, px, px);
  if (tiles.size > 160) tiles.clear();
  tiles.set(key, canvas);
  return canvas;
}

/** The screed the whole room is made of. */
export function screed(g: Ctx, w: number, h: number, px: number) {
  g.fillStyle = '#5f5a53';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) {
    const x = chance(i, 1) * w;
    const y = chance(i, 2) * h;
    const r = (0.08 + chance(i, 3) * 0.22) * Math.max(w, h);
    const tone = chance(i, 4) > 0.5 ? '255 240 214' : '24 18 14';
    const spot = g.createRadialGradient(x, y, 0, x, y, r);
    spot.addColorStop(0, `rgb(${tone} / 0.05)`);
    spot.addColorStop(1, `rgb(${tone} / 0)`);
    g.fillStyle = spot;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // The long sweeps of the float that smoothed it.
  g.lineWidth = px;
  for (let i = 0; i < 70; i++) {
    const x = chance(i, 8) * w * 1.2 - w * 0.1;
    const y = chance(i, 9) * h * 1.2;
    const r = (60 + chance(i, 10) * 200) * px;
    const a = chance(i, 11) * 6.28;
    g.strokeStyle = i % 2 ? 'rgb(255 244 224 / 0.045)' : 'rgb(20 14 10 / 0.07)';
    g.beginPath();
    g.arc(x, y, r, a, a + 0.5 + chance(i, 12));
    g.stroke();
  }
  g.save();
  g.scale(px, px);
  g.globalAlpha = 0.55;
  g.fillStyle = g.createPattern(specks(), 'repeat') as CanvasPattern;
  g.fillRect(0, 0, w / px, h / px);
  g.restore();
}

/** A cell of fresh mortar, combed by the notched trowel. */
export function mortar(g: Ctx, x: number, y: number, s: number, seed: number) {
  g.save();
  g.beginPath();
  g.rect(x, y, s, s);
  g.clip();
  g.fillStyle = chance(seed, 21) > 0.5 ? '#96948d' : '#918f88';
  g.fillRect(x, y, s, s);
  const flip = chance(seed, 22) > 0.5 ? 1 : -1;
  const cx = x + s / 2 - flip * s * (0.9 + chance(seed, 23) * 0.5);
  const cy = y + s * (0.6 + chance(seed, 24) * 0.8);
  for (let r = s * 0.2; r < s * 2.4; r += s * 0.17) {
    g.lineWidth = s * 0.085;
    g.strokeStyle = 'rgb(38 38 42 / 0.3)';
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = s * 0.03;
    g.strokeStyle = 'rgb(255 255 250 / 0.3)';
    g.beginPath();
    g.arc(cx, cy, r - s * 0.055, 0, Math.PI * 2);
    g.stroke();
  }
  g.globalAlpha = 0.6;
  g.fillStyle = g.createPattern(specks(), 'repeat') as CanvasPattern;
  g.fillRect(x, y, s, s);
  g.restore();
}

/** What stands where no tile goes: a pot, a drain or the foot of a pillar. */
export function obstacle(g: Ctx, x: number, y: number, s: number, seed: number) {
  g.save();
  g.translate(x + s / 2, y + s / 2);
  g.scale(s, s);
  g.fillStyle = '#3d3934';
  g.fillRect(-0.5, -0.5, 1, 1);
  g.fillStyle = 'rgb(255 244 224 / 0.07)';
  g.fillRect(-0.46, -0.46, 0.92, 0.92);
  const kind = Math.floor(chance(seed, 31) * 3);
  g.shadowColor = 'rgb(0 0 0 / 0.6)';
  g.shadowBlur = s * 0.09;
  g.shadowOffsetY = s * 0.045;
  if (kind === 0) {
    disc(g, 0, 0, 0.39, '#a4512f');
    g.shadowColor = 'transparent';
    disc(g, 0, -0.012, 0.35, '#c56a41');
    disc(g, 0, 0, 0.3, '#3b2a1d');
    for (const [n, out, wide, fill, off] of [
      [7, 0.43, 0.15, '#2c6b3e', 0],
      [7, 0.36, 0.12, '#3f8b4c', 0.5],
      [5, 0.24, 0.1, '#74b45a', 0.2],
    ] as const) {
      g.save();
      g.rotate(chance(seed, 32) * 6);
      petals(g, n, 0, out, wide, fill, off);
      g.restore();
    }
    disc(g, 0.02, -0.02, 0.05, '#e9c84a');
  } else if (kind === 1) {
    disc(g, 0, 0, 0.4, '#85827b');
    g.shadowColor = 'transparent';
    disc(g, 0, 0, 0.36, '#a5a198');
    disc(g, 0, 0, 0.31, '#6b6861');
    g.fillStyle = '#1b1917';
    for (let i = -2; i <= 2; i++) {
      const half = Math.sqrt(0.27 ** 2 - (i * 0.1) ** 2);
      g.beginPath();
      g.roundRect(-half, i * 0.1 - 0.027, half * 2, 0.054, 0.027);
      g.fill();
    }
  } else {
    g.fillStyle = '#b9ad94';
    g.fillRect(-0.4, -0.4, 0.8, 0.8);
    g.shadowColor = 'transparent';
    g.fillStyle = '#d3c8ae';
    g.fillRect(-0.35, -0.36, 0.7, 0.68);
    g.shadowColor = 'rgb(0 0 0 / 0.5)';
    disc(g, 0, 0, 0.27, '#a89c82');
    g.shadowColor = 'transparent';
    disc(g, 0, -0.015, 0.24, '#e6dcc4');
    disc(g, 0, -0.015, 0.2, '#d9ceb4');
  }
  g.restore();
}

/** Planks of the crate the pieces come in. */
export function crate(g: Ctx, x: number, y: number, w: number, h: number, px: number) {
  g.save();
  g.shadowColor = 'rgb(0 0 0 / 0.55)';
  g.shadowBlur = 18 * px;
  g.shadowOffsetY = 6 * px;
  g.fillStyle = '#4b2f1b';
  g.beginPath();
  g.roundRect(x, y, w, h, 5 * px);
  g.fill();
  g.shadowColor = 'transparent';
  g.clip();
  const board = Math.max(34 * px, h / Math.max(3, Math.round(h / (62 * px))));
  for (let i = 0, top = y; top < y + h; i++, top += board) {
    const tone = 0.9 + chance(i, 41) * 0.2;
    g.fillStyle = `rgb(${116 * tone} ${78 * tone} ${47 * tone})`;
    g.fillRect(x, top, w, board - 2.5 * px);
    g.save();
    g.beginPath();
    g.rect(x, top, w, board - 2.5 * px);
    g.clip();
    g.lineWidth = px;
    for (let j = 0; j < 9; j++) {
      const v = top + chance(i, j, 42) * board;
      const bend = (chance(i, j, 43) - 0.5) * 16 * px;
      g.strokeStyle = j % 3 ? 'rgb(52 28 12 / 0.24)' : 'rgb(255 214 160 / 0.1)';
      g.beginPath();
      g.moveTo(x, v);
      g.bezierCurveTo(x + w * 0.3, v + bend, x + w * 0.65, v - bend, x + w, v + bend * 0.4);
      g.stroke();
    }
    g.restore();
    g.fillStyle = 'rgb(255 222 176 / 0.13)';
    g.fillRect(x, top, w, px);
    for (const nx of [x + 7 * px, x + w - 7 * px])
      disc(g, nx, top + board / 2, 1.9 * px, '#2a1a10');
  }
  const inner = g.createLinearGradient(0, y, 0, y + h);
  inner.addColorStop(0, 'rgb(20 8 0 / 0.38)');
  inner.addColorStop(0.12, 'rgb(20 8 0 / 0)');
  g.fillStyle = inner;
  g.fillRect(x, y, w, h);
  g.strokeStyle = 'rgb(30 15 6 / 0.75)';
  g.lineWidth = 7 * px;
  g.strokeRect(x, y, w, h);
  g.restore();
}

/** A pointing hand whose fingertip is at the origin, about 1 high. */
export function hand(g: Ctx) {
  const outline = new Path2D(
    'M-.075 .08 A.075 .075 0 0 1 .075 .08 V.42 L.34 .47 Q.44 .49 .43 .6 L.38 .9 Q.36 1 .26 1 H-.02 Q-.1 1 -.15 .93 L-.33 .66 Q-.37 .58 -.3 .54 Q-.24 .51 -.18 .57 L-.075 .67 Z',
  );
  g.save();
  g.shadowColor = 'rgb(0 0 0 / 0.5)';
  g.shadowBlur = 8;
  g.shadowOffsetY = 3;
  g.fillStyle = '#fff6e4';
  g.fill(outline);
  g.restore();
  g.strokeStyle = '#2b211a';
  g.lineWidth = 0.05;
  g.lineJoin = 'round';
  g.stroke(outline);
}
