/** The tiles' faces, the felt and the table's console, painted on canvases. */
import { DRAGONS, EAST, FACES, KINDS, RED, rankOf, suitOf, WINDS } from '../server/game/tiles.js';

export const ATLAS = { columns: 8, rows: 6 };
export const IVORY = '#faf4e4';
const RED_INK = '#c2202c';
const GREEN = '#127a45';
const BLUE = '#1d3f8f';
const INK = '#1c2230';
export const HAN = 'Tiles Han';
const VIET = '"Be Vietnam Pro", system-ui, sans-serif';

type G = CanvasRenderingContext2D;
const W = 100;
const H = 136;

const DIGITS = '一二三四五六七八九';
const HONORS = '東南西北中發';
const PLANTS = '春夏秋冬梅蘭菊竹';

function glyph(g: G, text: string, x: number, y: number, size: number, color: string) {
  g.font = `900 ${size}px "${HAN}"`;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillStyle = color;
  const m = g.measureText(text);
  g.fillText(text, x, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
}

function label(g: G, text: string, x: number, y: number, size: number, color: string) {
  g.font = `900 ${size}px ${VIET}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(text, x, y);
}

const disc = (g: G, x: number, y: number, r: number, color: string) => {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
};

/** One coin of the Văn suit: a ring of petals round a heart. */
function coin(g: G, x: number, y: number, r: number, color: string, heart = RED_INK) {
  disc(g, x, y, r, color);
  disc(g, x, y, r * 0.8, IVORY);
  disc(g, x, y, r * 0.68, color);
  g.fillStyle = IVORY;
  const petals = r > 26 ? 12 : 8;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    disc(g, x + Math.cos(a) * r * 0.48, y + Math.sin(a) * r * 0.48, (r * 0.95) / petals, IVORY);
  }
  disc(g, x, y, r * 0.25, heart === color ? IVORY : heart);
}

const COINS: [number, number, string][][] = [
  [],
  [],
  [
    [50, 37, GREEN],
    [50, 99, BLUE],
  ],
  [
    [25, 29, BLUE],
    [50, 68, RED_INK],
    [75, 107, GREEN],
  ],
  [
    [28, 37, BLUE],
    [72, 37, GREEN],
    [28, 99, GREEN],
    [72, 99, BLUE],
  ],
  [
    [25, 31, BLUE],
    [75, 31, GREEN],
    [50, 68, RED_INK],
    [25, 105, GREEN],
    [75, 105, BLUE],
  ],
  [
    [30, 28, GREEN],
    [70, 28, GREEN],
    [30, 71, RED_INK],
    [70, 71, RED_INK],
    [30, 109, RED_INK],
    [70, 109, RED_INK],
  ],
  [
    [22, 23, GREEN],
    [50, 36, GREEN],
    [78, 49, GREEN],
    [32, 80, RED_INK],
    [68, 80, RED_INK],
    [32, 113, RED_INK],
    [68, 113, RED_INK],
  ],
  [23, 53, 83, 113].flatMap((y) => [
    [32, y, BLUE],
    [68, y, BLUE],
  ]) as [number, number, string][],
  [28, 68, 108].flatMap((y, i) => [21, 50, 79].map((x) => [x, y, [GREEN, RED_INK, BLUE][i]])) as [
    number,
    number,
    string,
  ][],
];
const COIN_R = [0, 36, 24, 19, 19, 17.5, 17, 14.5, 13.5, 13.5];

/** One stick of bamboo, `turn` from upright. */
function stick(g: G, x: number, y: number, h: number, color: string, turn = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  const w = 11.5;
  g.fillStyle = color;
  for (const dy of [-h / 4, h / 4]) {
    g.beginPath();
    g.roundRect(-w / 2, dy - h / 4 + 0.6, w, h / 2 - 1.2, 4.6);
    g.fill();
  }
  for (const dy of [-h / 2 + 1.6, 0, h / 2 - 1.6]) {
    g.beginPath();
    g.roundRect(-w * 0.64, dy - 2, w * 1.28, 4, 2);
    g.fill();
  }
  g.fillStyle = 'rgb(255 255 255 / 0.62)';
  for (const dy of [-h / 4, h / 4]) {
    g.beginPath();
    g.roundRect(-1.5, dy - h / 9, 3, h / 4.5, 1.5);
    g.fill();
  }
  g.restore();
}

function sticks(g: G, n: number) {
  const s = (x: number, y: number, c = GREEN, h = 46, turn = 0) => stick(g, x, y, h, c, turn);
  const row = (xs: number[], y: number, c: string[] = [], h = 46) => {
    for (const [i, x] of xs.entries()) s(x, y, c[i] ?? GREEN, h);
  };
  if (n === 2) {
    s(50, 40, GREEN, 48);
    s(50, 96, BLUE, 48);
  } else if (n === 3) {
    s(50, 40, GREEN, 48);
    row([30, 70], 96, [], 48);
  } else if (n === 4) {
    row([30, 70], 40, [GREEN, BLUE], 48);
    row([30, 70], 96, [BLUE, GREEN], 48);
  } else if (n === 5) {
    row([24, 76], 38, [GREEN, BLUE]);
    s(50, 68, RED_INK);
    row([24, 76], 98, [BLUE, GREEN]);
  } else if (n === 6) {
    row([25, 50, 75], 40, [], 48);
    row([25, 50, 75], 96, [BLUE, BLUE, BLUE], 48);
  } else if (n === 7) {
    s(50, 27, RED_INK, 33);
    row([25, 50, 75], 67, [GREEN, BLUE, GREEN], 33);
    row([25, 50, 75], 107, [GREEN, BLUE, GREEN], 33);
  } else if (n === 8) {
    for (const [y, c, way] of [
      [40, GREEN, 1],
      [96, BLUE, -1],
    ] as const) {
      s(20, y, c);
      s(80, y, c);
      s(40, y, c, 44, 0.42 * way);
      s(60, y, c, 44, -0.42 * way);
    }
  } else for (const y of [27, 68, 109]) row([25, 50, 75], y, [GREEN, RED_INK, BLUE], 34);
}

/** 1 Sách: a bird with a fan of tail feathers. */
function bird(g: G) {
  const feather = (a: number, length: number, color: string) => {
    g.save();
    g.translate(55, 86);
    g.rotate(a);
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(-3, 0);
    g.quadraticCurveTo(-10, -length * 0.7, 0, -length);
    g.quadraticCurveTo(10, -length * 0.7, 3, 0);
    g.fill();
    disc(g, 0, -length + 12, 5.6, IVORY);
    disc(g, 0, -length + 12, 3.6, RED_INK);
    g.restore();
  };
  for (const [i, a] of [-0.15, 0.25, 0.65, 1.05].entries())
    feather(a, 58 - i * 3, i % 2 ? BLUE : GREEN);
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(43, 104);
  g.lineTo(41, 121);
  g.lineTo(33, 121);
  g.moveTo(53, 104);
  g.lineTo(54, 121);
  g.lineTo(46, 121);
  g.stroke();
  g.fillStyle = GREEN;
  g.beginPath();
  g.moveTo(66, 88);
  g.quadraticCurveTo(62, 112, 42, 108);
  g.quadraticCurveTo(24, 103, 25, 78);
  g.quadraticCurveTo(25, 62, 20, 54);
  g.quadraticCurveTo(18, 40, 31, 38);
  g.quadraticCurveTo(43, 38, 42, 54);
  g.quadraticCurveTo(42, 74, 66, 88);
  g.fill();
  g.fillStyle = BLUE;
  g.beginPath();
  g.moveTo(33, 78);
  g.quadraticCurveTo(48, 78, 61, 91);
  g.quadraticCurveTo(48, 106, 36, 96);
  g.fill();
  g.strokeStyle = IVORY;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(40, 86);
  g.lineTo(54, 91);
  g.moveTo(40, 93);
  g.lineTo(50, 96);
  g.stroke();
  g.fillStyle = RED_INK;
  g.beginPath();
  g.moveTo(20, 48);
  g.lineTo(9, 53);
  g.lineTo(20, 56);
  g.fill();
  for (const [x, y] of [
    [27, 33],
    [34, 31],
    [40, 34],
  ] as const)
    disc(g, x, y, 3, RED_INK);
  disc(g, 28, 48, 4.4, IVORY);
  disc(g, 28, 48, 2.4, INK);
}

/** A blossom of `n` petals. */
function blossom(g: G, x: number, y: number, r: number, n: number, color: string, heart: string) {
  g.fillStyle = color;
  for (let i = 0; i < n; i++) {
    g.save();
    g.translate(x, y);
    g.rotate((i / n) * Math.PI * 2);
    g.beginPath();
    g.ellipse(0, -r * 0.62, r * (n > 7 ? 0.17 : 0.36), r * 0.46, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  disc(g, x, y, r * 0.24, heart);
}

function leaf(g: G, x: number, y: number, length: number, a: number, color: string, fat = 0.2) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(-length * fat, -length * 0.55, 0, -length);
  g.quadraticCurveTo(length * fat, -length * 0.55, 0, 0);
  g.fill();
  g.restore();
}

function branch(g: G, points: number[], width: number, color: string) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(points[0] as number, points[1] as number);
  g.quadraticCurveTo(
    points[2] as number,
    points[3] as number,
    points[4] as number,
    points[5] as number,
  );
  g.stroke();
}

const PINK = '#e0476f';
const GOLD = '#e09a1c';
const PLANT: ((g: G) => void)[] = [
  // Spring: a flowering twig.
  (g) => {
    branch(g, [18, 124, 40, 96, 82, 62], 3.4, '#6b4128');
    blossom(g, 72, 72, 17, 5, '#ee7d9b', '#fbe27a');
    blossom(g, 38, 98, 15, 5, '#f3a3b7', '#fbe27a');
    leaf(g, 58, 88, 22, 2.2, GREEN);
  },
  // Summer: a lotus on its pads.
  (g) => {
    branch(g, [52, 124, 50, 104, 52, 92], 3.2, GREEN);
    for (const a of [-1.1, -0.55, 0, 0.55, 1.1])
      leaf(g, 52, 98, 38, a, Math.abs(a) > 0.8 ? '#f3a3b7' : PINK, 0.3);
    g.fillStyle = GREEN;
    g.beginPath();
    g.ellipse(34, 118, 20, 6, 0, 0, Math.PI * 2);
    g.ellipse(74, 121, 16, 5, 0, 0, Math.PI * 2);
    g.fill();
  },
  // Autumn: maple leaves.
  (g) => {
    for (const [x, y, s, c] of [
      [60, 98, 1, '#d8521f'],
      [28, 112, 0.6, GOLD],
    ] as const) {
      for (const a of [-1.9, -1, 0, 1, 1.9]) leaf(g, x, y, (30 - Math.abs(a) * 5) * s, a, c, 0.36);
      branch(g, [x, y, x + 2 * s, y + 10 * s, x - 4 * s, y + 20 * s], 2.6 * s, '#8a3a16');
    }
  },
  // Winter: a crystal of snow.
  (g) => {
    g.save();
    g.translate(54, 96);
    g.strokeStyle = '#3a78c2';
    g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      g.rotate(Math.PI / 3);
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, -28);
      g.moveTo(-8, -25);
      g.lineTo(0, -16);
      g.lineTo(8, -25);
      g.stroke();
    }
    g.restore();
  },
  // Plum.
  (g) => {
    branch(g, [84, 126, 66, 98, 30, 66], 4.4, '#4d3022');
    branch(g, [66, 104, 74, 88, 78, 72], 3, '#4d3022');
    for (const [x, y, r] of [
      [36, 78, 15],
      [76, 76, 14],
      [58, 104, 16],
    ] as const)
      blossom(g, x, y, r, 5, RED_INK, '#fbe27a');
  },
  // Orchid.
  (g) => {
    for (const [a, l] of [
      [-0.9, 48],
      [-0.4, 58],
      [0.5, 56],
      [1.05, 46],
    ] as const)
      leaf(g, 50, 126, l, a, GREEN, 0.1);
    for (const [x, y] of [
      [50, 76],
      [68, 92],
    ] as const) {
      for (const a of [-1.5, -0.6, 0.6, 1.5, Math.PI]) leaf(g, x, y, 15, a, '#7b4fb0', 0.36);
      disc(g, x, y, 3, '#fbe27a');
    }
  },
  // Chrysanthemum.
  (g) => {
    branch(g, [54, 128, 56, 112, 54, 100], 3.4, GREEN);
    leaf(g, 54, 124, 22, -1.2, GREEN, 0.3);
    leaf(g, 54, 122, 22, 1.2, GREEN, 0.3);
    blossom(g, 54, 90, 28, 16, GOLD, '#b8600c');
    blossom(g, 54, 90, 17, 12, '#f4c04a', '#b8600c');
  },
  // Bamboo.
  (g) => {
    for (const [x, top] of [
      [38, 62],
      [58, 74],
    ] as const)
      for (let y = 126; y > top; y -= 17) {
        g.fillStyle = GREEN;
        g.beginPath();
        g.roundRect(x - 4, y - 16, 8, 15, 3);
        g.fill();
      }
    for (const [x, y, a] of [
      [42, 78, 1],
      [62, 90, 1.2],
      [62, 90, 0.5],
      [34, 92, -1.1],
      [42, 78, 0.35],
    ] as const)
      leaf(g, x, y, 25, a, '#2b9a5c', 0.2);
  },
];

function face(g: G, kind: number, numbers: boolean) {
  const rank = rankOf(kind);
  const suit = suitOf(kind);
  if (kind >= KINDS) {
    const i = kind - KINDS;
    const color = i < 4 ? RED_INK : BLUE;
    glyph(g, PLANTS[i] as string, 27, 28, 34, color);
    label(g, String((i % 4) + 1), 80, 25, 27, color);
    PLANT[i]?.(g);
    return;
  }
  if (kind >= RED + 2) {
    g.strokeStyle = BLUE;
    g.lineWidth = 6;
    g.beginPath();
    g.roundRect(18, 20, 64, numbers ? 78 : 96, 7);
    g.stroke();
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(26, 28, 48, numbers ? 62 : 80, 3);
    g.stroke();
  } else if (kind >= EAST) {
    const i = kind - EAST;
    const color = i === 4 ? RED_INK : i === 5 ? GREEN : INK;
    glyph(g, HONORS[i] as string, 50, numbers ? 57 : 68, 80, color);
  }
  if (kind >= EAST) {
    const name = kind >= RED ? DRAGONS[kind - RED] : WINDS[kind - EAST];
    const color = [INK, INK, INK, INK, RED_INK, GREEN, BLUE][kind - EAST] as string;
    if (numbers) label(g, name as string, 50, 118, 23, color);
    return;
  }
  if (suit === 0) {
    glyph(g, DIGITS[rank - 1] as string, numbers ? 58 : 50, 37, 47, INK);
    glyph(g, '萬', 50, 96, 60, RED_INK);
  } else if (suit === 1) {
    if (rank === 1) bird(g);
    else {
      if (numbers) {
        g.translate(9, 9);
        g.scale(0.9, 0.92);
      }
      sticks(g, rank);
    }
  } else if (rank === 1) coin(g, 52, 70, 36, GREEN);
  else {
    if (numbers) {
      g.translate(9, 9);
      g.scale(0.9, 0.92);
    }
    for (const [x, y, c] of COINS[rank] as [number, number, string][])
      coin(g, x, y, COIN_R[rank] as number, c, c);
  }
}

/** All 42 faces on one sheet; the last cell is blank. `numbers` adds the small numbers. */
export function paintFaces(cell: number, numbers: boolean): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const k = cell / W;
  const h = Math.round(H * k);
  canvas.width = cell * ATLAS.columns;
  canvas.height = h * ATLAS.rows;
  const g = canvas.getContext('2d') as G;
  g.fillStyle = IVORY;
  g.fillRect(0, 0, canvas.width, canvas.height);
  for (let kind = 0; kind < FACES; kind++) {
    g.save();
    g.translate((kind % ATLAS.columns) * cell, Math.floor(kind / ATLAS.columns) * h);
    g.scale(k, k);
    // Within the tile's rounded edge.
    g.translate(5, 6.8);
    g.scale(0.9, 0.9);
    g.save();
    face(g, kind, numbers);
    g.restore();
    if (numbers && kind < EAST)
      label(g, String(rankOf(kind)), 11, 14, 25, [RED_INK, GREEN, BLUE][suitOf(kind)] as string);
    g.restore();
  }
  return canvas;
}

/** The felt, `x` by `z` tiles half-way across, with an inlaid border and a cloud at each corner. */
export function paintFelt(x: number, z: number, px: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const k = px / (2 * Math.max(x, z));
  canvas.width = Math.round(2 * x * k);
  canvas.height = Math.round(2 * z * k);
  const g = canvas.getContext('2d') as G;
  g.fillStyle = '#17564f';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.scale(k, k);
  g.translate(x, z);
  const glow = g.createRadialGradient(0, -1, 1, 0, 0, Math.max(x, z) * 1.1);
  glow.addColorStop(0, 'rgb(74 158 140 / 0.55)');
  glow.addColorStop(0.55, 'rgb(23 86 79 / 0)');
  glow.addColorStop(1, 'rgb(3 24 26 / 0.7)');
  g.fillStyle = glow;
  g.fillRect(-x, -z, 2 * x, 2 * z);
  // Short fibres of wool, light and dark.
  for (let i = 0; i < 9000; i++) {
    const a = Math.random() * Math.PI;
    const fx = (Math.random() * 2 - 1) * x;
    const fz = (Math.random() * 2 - 1) * z;
    g.strokeStyle = i % 2 ? 'rgb(255 255 255 / 0.045)' : 'rgb(0 0 0 / 0.075)';
    g.lineWidth = 0.025;
    g.beginPath();
    g.moveTo(fx, fz);
    g.lineTo(fx + Math.cos(a) * 0.16, fz + Math.sin(a) * 0.16);
    g.stroke();
  }
  g.strokeStyle = 'rgb(233 196 116 / 0.5)';
  for (const [inset, width] of [
    [0.32, 0.055],
    [0.48, 0.02],
  ] as const) {
    g.lineWidth = width;
    g.beginPath();
    g.roundRect(-x + inset, -z + inset, 2 * (x - inset), 2 * (z - inset), 0.7);
    g.stroke();
  }
  return canvas;
}

export interface ConsoleLook {
  /** The seat wind at each side, near, right, far, left (0 Đông …). */
  winds: readonly number[];
  /** Whose turn it is (−1: nobody's). */
  turn: number;
  big: string;
  small: string;
  urgent: boolean;
}

/** The machine in the middle of the table: whose turn, the winds, the clock, the wall. */
export function paintConsole(canvas: HTMLCanvasElement, look: ConsoleLook) {
  const g = canvas.getContext('2d') as G;
  const S = canvas.width;
  g.setTransform(S / 200, 0, 0, S / 200, 0, 0);
  g.fillStyle = '#10181c';
  g.fillRect(0, 0, 200, 200);
  for (let side = 0; side < 4; side++) {
    const on = side === look.turn;
    const wind = look.winds[side];
    g.save();
    g.translate(100, 100);
    g.rotate((-side * Math.PI) / 2);
    g.beginPath();
    g.moveTo(-86, 94);
    g.lineTo(86, 94);
    g.lineTo(52, 60);
    g.lineTo(-52, 60);
    g.closePath();
    g.fillStyle = on ? '#f0bd4f' : '#21323a';
    g.fill();
    g.translate(0, 77);
    // Every letter stands upright for the viewer.
    g.rotate((side * Math.PI) / 2);
    label(
      g,
      wind === undefined ? '' : (WINDS[wind] as string),
      0,
      1,
      side % 2 ? 15 : 25,
      on ? '#2b1a0c' : wind === 0 ? '#ff9d86' : '#a9c4c4',
    );
    g.restore();
  }
  g.fillStyle = '#0a1013';
  g.beginPath();
  g.roundRect(50, 50, 100, 100, 14);
  g.fill();
  label(g, look.big, 100, 90, 52, look.urgent ? '#ff7a66' : '#f6e6bf');
  label(g, look.small, 100, 129, 19, '#8fb3b1');
}
