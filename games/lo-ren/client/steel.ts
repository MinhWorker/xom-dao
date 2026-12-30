/** Metal: the colour of its heat, the outline of each kind of weapon, and how a finished one looks. */
import { alloysIn, metalOf } from '../server/game/craft.js';
import { CELLS, type Element, type Kind, type Mix } from '../server/game/model.js';

export type Rgb = readonly [number, number, number];

export const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
export const css = ([r, g, b]: Rgb, alpha = 1): string =>
  `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)} / ${alpha})`;
export const rgb = (hex: string): Rgb => [
  Number.parseInt(hex.slice(1, 3), 16),
  Number.parseInt(hex.slice(3, 5), 16),
  Number.parseInt(hex.slice(5, 7), 16),
];

const GLOW: readonly [number, Rgb][] = [
  [0, [70, 66, 78]],
  [0.2, [92, 34, 32]],
  [0.36, [158, 36, 18]],
  [0.52, [226, 72, 16]],
  [0.68, [255, 128, 26]],
  [0.84, [255, 190, 62]],
  [1, [255, 238, 170]],
  [1.15, [255, 255, 238]],
];

/** What colour metal glows at a heat of 0 to 1.15. */
export function glow(heat: number): Rgb {
  let [low, from] = GLOW[0] as [number, Rgb];
  for (const [high, to] of GLOW) {
    if (heat <= high) return high === low ? to : mixRgb(from, to, (heat - low) / (high - low));
    low = high;
    from = to;
  }
  return from;
}

interface Outline {
  /** Half widths above and below the middle at each end of a cell, as shares of the length. */
  up: readonly number[];
  down: readonly number[];
  /** How far the tip rises, as a share of the length. */
  bend: number;
  /** Half the width of the bar it starts as. */
  rod: number;
}

const KIEM = [0.045, 0.052, 0.054, 0.054, 0.053, 0.052, 0.051, 0.05, 0.048, 0.046, 0.043, 0.034, 0];
const GIAO = [0.04, 0.045, 0.065, 0.105, 0.14, 0.155, 0.152, 0.14, 0.12, 0.095, 0.066, 0.034, 0];
const BUA = [0.2, 0.225, 0.225, 0.215, 0.19, 0.18, 0.18, 0.18, 0.19, 0.215, 0.225, 0.225, 0.2];

export const OUTLINE: Record<Kind, Outline> = {
  kiem: { up: KIEM, down: KIEM, bend: 0, rod: 0.024 },
  dao: {
    up: [0.045, 0.055, 0.06, 0.06, 0.06, 0.06, 0.06, 0.058, 0.054, 0.048, 0.038, 0.02, 0],
    down: [0.045, 0.08, 0.105, 0.12, 0.13, 0.136, 0.14, 0.14, 0.135, 0.124, 0.102, 0.064, 0],
    bend: 0.05,
    rod: 0.038,
  },
  giao: { up: GIAO, down: GIAO, bend: 0, rod: 0.05 },
  riu: {
    up: [0.14, 0.14, 0.13, 0.12, 0.115, 0.12, 0.135, 0.16, 0.19, 0.225, 0.26, 0.29, 0.3],
    down: [0.14, 0.14, 0.13, 0.13, 0.14, 0.16, 0.195, 0.24, 0.29, 0.34, 0.39, 0.43, 0.44],
    bend: 0,
    rod: 0.085,
  },
  bua: { up: BUA, down: BUA, bend: 0, rod: 0.1 },
  'dai-dao': {
    up: [0.04, 0.05, 0.056, 0.066, 0.095, 0.075, 0.066, 0.066, 0.066, 0.062, 0.05, 0.03, 0],
    down: [0.04, 0.06, 0.085, 0.112, 0.134, 0.148, 0.156, 0.158, 0.152, 0.136, 0.108, 0.066, 0],
    bend: 0.13,
    rod: 0.036,
  },
};

/** A bar no blow has touched is worked this far. */
const RAW = 0.34;

export interface Knot {
  x: number;
  up: number;
  down: number;
}

/** The outline a weapon's cells make, `long` units from end to end, `y` growing downwards. */
export function knots(kind: Kind, cells: readonly number[], long: number): Knot[] {
  const { up, down, bend, rod } = OUTLINE[kind];
  return Array.from({ length: CELLS + 1 }, (_, i) => {
    const a = cells[Math.max(0, i - 1)] ?? 1;
    const b = cells[Math.min(CELLS - 1, i)] ?? 1;
    const done = ((a + b) / 2 - RAW) / (1 - RAW);
    const t = Math.min(1, Math.max(0, done));
    const more = 1 + Math.max(0, done - 1) * 0.9;
    const half = (want: number) => {
      const end = i === CELLS && want === 0 ? rod * 0.55 : rod;
      return (end + (want - end) * t) * more + Math.max(0, done - 1) * 0.05;
    };
    const x = i / CELLS;
    const rise = bend * x * x * t;
    return {
      x: x * long,
      up: (-half(up[i] ?? 0) - rise) * long,
      down: (half(down[i] ?? 0) - rise) * long,
    };
  });
}

const RIGHT = Array(CELLS).fill(1);
/** The outline to reach. */
export const aim = (kind: Kind, long: number): Knot[] => knots(kind, RIGHT, long);

type Pen = Pick<
  CanvasRenderingContext2D,
  'moveTo' | 'quadraticCurveTo' | 'lineTo' | 'beginPath' | 'closePath'
>;

function along(pen: Pen, points: readonly (readonly [number, number])[]) {
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i] as [number, number];
    const [nx, ny] = points[i + 1] as [number, number];
    const last = i === points.length - 2;
    pen.quadraticCurveTo(x, y, last ? nx : (x + nx) / 2, last ? ny : (y + ny) / 2);
  }
}

/** Lays the outline down as a path; `half` keeps only what is above or below the middle. */
export function trace(pen: Pen, line: readonly Knot[], half?: 'up' | 'down') {
  const first = line[0] as Knot;
  const last = line[line.length - 1] as Knot;
  const up = line.map((k) => [k.x, k.up] as const);
  const down = line.map((k) => [k.x, k.down] as const).reverse();
  const mid = line.map((k) => [k.x, (k.up + k.down) / 2] as const);
  const bulge = (last.down - last.up) * 0.12;
  pen.beginPath();
  if (half === 'down') {
    pen.moveTo(first.x, (first.up + first.down) / 2);
    along(pen, mid);
  } else {
    pen.moveTo(first.x, first.up);
    along(pen, up);
  }
  if (half === 'up') {
    pen.lineTo(last.x, (last.up + last.down) / 2);
    along(pen, [...mid].reverse());
  } else {
    pen.quadraticCurveTo(last.x + bulge, (last.up + last.down) / 2, last.x, last.down);
    along(pen, down);
  }
  pen.closePath();
}

export interface Look {
  light: Rgb;
  dark: Rgb;
  /** The metal shows waves, as folded steel does. */
  waves: boolean;
}

const TINT: Record<string, string> = {
  sat: '#97a3b0',
  than: '#6a6572',
  dong: '#d08050',
  thiec: '#cbd6d6',
  chi: '#737b92',
  bac: '#e4ecf4',
  'cat-den': '#5f687e',
  vang: '#f0b93c',
  'huyen-thiet': '#48426a',
  'han-thiet': '#94d6ec',
  'van-thach': '#8674a0',
  'xich-dong': '#d9553c',
  thep: '#b4c2d0',
  'dong-thanh': '#dba850',
  gang: '#666f7c',
  'thau-chi': '#a87f68',
  'bac-rong': '#eef4fa',
  'thep-hoa': '#a4b0c4',
  'dong-den': '#4c4258',
  'thep-trang': '#e2f0f4',
  'huyen-cuong': '#5b5390',
  'tuyet-cuong': '#b0e8f8',
  'thien-cuong': '#a99ae0',
  'long-huyet': '#d03a4c',
  'ngu-kim': '#ffdc7a',
};

/** The id of what a pot is best known by: its best alloy, or the metal there is most of. */
export function mainOf(metals: readonly string[]): string {
  const alloy = alloysIn(metals)[0];
  if (alloy) return alloy.id;
  const many = (id: string) => metals.filter((m) => m === id).length;
  return [...metals].sort(
    (a, b) => many(b) - many(a) || (metalOf(b)?.price ?? 0) - (metalOf(a)?.price ?? 0),
  )[0] as string;
}

export function lookOf(metals: readonly string[]): Look {
  const id = mainOf(metals);
  const base = rgb(TINT[id] ?? '#97a3b0');
  return {
    light: mixRgb(base, [255, 255, 255], 0.28),
    dark: mixRgb(base, [30, 20, 50], 0.34),
    waves: id === 'thep-hoa' || id === 'thien-cuong' || id === 'long-huyet',
  };
}

export const ELEMENT: Record<Element, Rgb> = {
  lua: [255, 122, 26],
  bang: [127, 216, 240],
  set: [255, 226, 74],
  doc: [143, 216, 74],
  thieng: [255, 244, 200],
};

const GRIP: Record<string, readonly [string, string]> = {
  tre: ['#a9c45a', '#6f8a34'],
  lim: ['#8a4a30', '#5f2e20'],
  may: ['#d9b06a', '#a3773a'],
  sung: ['#5f5066', '#efe2d0'],
  'vay-rong': ['#2f9a80', '#f2c14e'],
};

/** The metal's length and the shaft's, in units of a hero 200 high. */
export const SIZE: Record<Kind, { metal: number; shaft: number }> = {
  dao: { metal: 58, shaft: 24 },
  kiem: { metal: 84, shaft: 22 },
  giao: { metal: 46, shaft: 128 },
  riu: { metal: 46, shaft: 92 },
  bua: { metal: 58, shaft: 92 },
  'dai-dao': { metal: 74, shaft: 104 },
};

/** Fills the metal's outline, lit from above; `heat` makes it glow. */
export function drawMetal(
  ctx: CanvasRenderingContext2D,
  line: readonly Knot[],
  look: Look,
  heat = 0,
) {
  const hot = Math.min(1, Math.max(0, (heat - 0.1) / 0.3));
  const shine = glow(heat);
  trace(ctx, line);
  ctx.fillStyle = css(mixRgb(look.dark, mixRgb(shine, [120, 10, 0], 0.18), hot));
  ctx.fill();
  trace(ctx, line, 'up');
  ctx.fillStyle = css(mixRgb(look.light, shine, hot));
  ctx.fill();
}

type Dressed = { kind: Kind; mix: Mix; outline: readonly number[] };

/** A finished weapon: the hand at the origin, the tip towards +x, `size` px a unit. */
export function drawWeapon(
  ctx: CanvasRenderingContext2D,
  it: Dressed,
  size: number,
  element?: Element | null,
) {
  const { kind, mix } = it;
  const { metal, shaft } = SIZE[kind];
  const look = lookOf(mix.metals);
  const [wood, band] = GRIP[mix.grip] ?? ['#8a4a30', '#5f2e20'];
  const line = knots(kind, it.outline, metal);
  const short = kind === 'dao' || kind === 'kiem';
  // How much of the shaft is behind the hand.
  const back = short ? shaft * 0.5 : shaft * 0.42;
  const front = shaft - back;
  const thick = short ? 6.5 : 6;
  ctx.save();
  ctx.scale(size, size);
  const bar = (x: number, y: number, w: number, h: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, Math.min(w, h) / 2.4);
    ctx.fill();
  };
  bar(-back, -thick / 2, shaft + 3, thick, wood);
  ctx.globalAlpha = 0.28;
  bar(-back, 0, shaft + 3, thick / 2, '#1c0f2e');
  ctx.globalAlpha = 1;
  for (const x of short ? [-back, front - 4] : [-back, -12, 12, front - 9])
    bar(x, -thick / 2 - 0.6, 3.6, thick + 1.2, band);
  ctx.save();
  if (kind === 'riu' || kind === 'bua') {
    ctx.translate(front - metal * 0.16, 0);
    ctx.rotate(Math.PI / 2);
    ctx.translate(kind === 'riu' ? -metal * 0.2 : -metal * 0.5, 0);
  } else ctx.translate(front - 1, 0);
  if (element) {
    ctx.shadowColor = css(ELEMENT[element]);
    ctx.shadowBlur = 9 * size;
  }
  drawMetal(ctx, line, look);
  ctx.shadowBlur = 0;
  if (element) {
    trace(ctx, line);
    ctx.strokeStyle = css(ELEMENT[element], 0.9);
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  if (look.waves) {
    ctx.save();
    trace(ctx, line);
    ctx.clip();
    ctx.strokeStyle = css(mixRgb(look.dark, [20, 10, 40], 0.2), 0.7);
    ctx.lineWidth = 0.9;
    for (let k = -4; k <= 4; k++) {
      ctx.beginPath();
      for (let x = 0; x <= metal; x += 3)
        ctx.lineTo(x, k * 3.2 + Math.sin(x * 0.32 + k * 1.3) * 1.5);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
  if (kind === 'kiem') {
    bar(front - 4, -11, 5, 22, band);
    bar(-back - 4, -4.5, 7, 9, band);
  }
  if (kind === 'giao') {
    ctx.fillStyle = '#d9463a';
    ctx.beginPath();
    ctx.moveTo(front - 2, -3);
    ctx.lineTo(front - 16, 13);
    ctx.lineTo(front - 9, 11);
    ctx.lineTo(front - 6, 17);
    ctx.lineTo(front + 2, 3);
    ctx.fill();
  }
  if (kind === 'dai-dao') bar(front - 5, -7, 6, 14, '#f2c14e');
  ctx.restore();
}

/** How far a weapon reaches from the hand, ahead, behind and to either side, in units. */
export function reach(kind: Kind) {
  const { metal, shaft } = SIZE[kind];
  const short = kind === 'dao' || kind === 'kiem';
  const back = shaft * (short ? 0.5 : 0.42);
  const across = kind === 'riu' || kind === 'bua';
  return {
    ahead: shaft - back + (across ? metal * 0.35 : metal),
    back: back + 5,
    side: across ? metal * 0.85 : metal * 0.32,
  };
}
