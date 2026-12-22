/** The textures, painted once: the cards, the chips' tops, the felt, the lacquered rail and the
 * floor. Everything is drawn from paths, so a card looks the same on every device. */
import { CanvasTexture, NoColorSpace, RepeatWrapping, SRGBColorSpace } from 'three';
import { type Card, isRed, RANKS, rankOf } from '../server/game/cards.js';
import { ROUND, type TableLayout } from './layout.js';

type Pen = CanvasRenderingContext2D;
export const FONT = '"Be Vietnam Pro", system-ui, sans-serif';

/** A seeded random source, so everyone sees the same table. */
export function dice(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function sheet(w: number, h = w) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, g: canvas.getContext('2d') as Pen };
}

const box = (g: Pen, x: number, y: number, w: number, h: number, r: number) => {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
};

// ------------------------------------------------------------------------------------- The cards

/** The atlas: 8 cards across, 7 down; the back comes after the 52 faces. */
export const ATLAS = { across: 8, down: 7, back: 52 } as const;
const CW = 256;
const CH = 358;
const RED = '#c4242b';
const BLACK = '#211d2b';

/** A suit's shape, `s` tall, round the origin: 0 ♣, 1 ♠, 2 ♥, 3 ♦. */
function suit(g: Pen, kind: number, s: number) {
  const u = s / 2;
  g.beginPath();
  if (kind === 3) {
    g.moveTo(0, -u);
    g.quadraticCurveTo(u * 0.32, -u * 0.38, u * 0.76, 0);
    g.quadraticCurveTo(u * 0.32, u * 0.38, 0, u);
    g.quadraticCurveTo(-u * 0.32, u * 0.38, -u * 0.76, 0);
    g.quadraticCurveTo(-u * 0.32, -u * 0.38, 0, -u);
  } else if (kind === 2) {
    g.moveTo(0, u * 0.95);
    g.bezierCurveTo(-u * 0.35, u * 0.45, -u, u * 0.1, -u, -u * 0.4);
    g.bezierCurveTo(-u, -u * 1.05, -u * 0.18, -u * 1.1, 0, -u * 0.42);
    g.bezierCurveTo(u * 0.18, -u * 1.1, u, -u * 1.05, u, -u * 0.4);
    g.bezierCurveTo(u, u * 0.1, u * 0.35, u * 0.45, 0, u * 0.95);
  } else {
    if (kind === 1) {
      g.moveTo(0, -u);
      g.bezierCurveTo(u * 0.3, -u * 0.5, u * 0.95, -u * 0.2, u * 0.95, u * 0.28);
      g.bezierCurveTo(u * 0.95, u * 0.8, u * 0.25, u * 0.82, u * 0.05, u * 0.4);
      g.lineTo(-u * 0.05, u * 0.4);
      g.bezierCurveTo(-u * 0.25, u * 0.82, -u * 0.95, u * 0.8, -u * 0.95, u * 0.28);
      g.bezierCurveTo(-u * 0.95, -u * 0.2, -u * 0.3, -u * 0.5, 0, -u);
    } else {
      const r = u * 0.46;
      for (const [x, y] of [
        [0, -u * 0.52],
        [-u * 0.52, u * 0.2],
        [u * 0.52, u * 0.2],
      ] as const) {
        g.moveTo(x + r, y);
        g.arc(x, y, r, 0, Math.PI * 2);
      }
      g.rect(-u * 0.16, -u * 0.3, u * 0.32, u * 0.6);
    }
    g.moveTo(-u * 0.07, u * 0.2);
    g.quadraticCurveTo(-u * 0.04, u * 0.8, -u * 0.36, u);
    g.lineTo(u * 0.36, u);
    g.quadraticCurveTo(u * 0.04, u * 0.8, u * 0.07, u * 0.2);
  }
  g.closePath();
  g.fill();
}

/** Where a number card's pips go: columns -1, 0, 1 and rows from the top (0) to the bottom (1). */
const PIPS: Record<number, readonly (readonly [number, number])[]> = (() => {
  const pair = (y: number) => [[-1, y] as const, [1, y] as const];
  const four = [...pair(0), ...pair(1)];
  const eight = [...pair(0), ...pair(1 / 3), ...pair(2 / 3), ...pair(1)];
  return {
    2: [
      [0, 0],
      [0, 1],
    ],
    3: [
      [0, 0],
      [0, 0.5],
      [0, 1],
    ],
    4: four,
    5: [...four, [0, 0.5]],
    6: [...four, ...pair(0.5)],
    7: [...four, ...pair(0.5), [0, 0.25]],
    8: [...four, ...pair(0.5), [0, 0.25], [0, 0.75]],
    9: [...eight, [0, 0.5]],
    10: [...eight, [0, 1 / 6], [0, 5 / 6]],
  };
})();

const LINE = '#2a1a22';
const SKIN = '#f6d3ae';

const shape = (g: Pen, fill: string, path: () => void, line = 3) => {
  g.beginPath();
  path();
  g.fillStyle = fill;
  g.fill();
  if (line) {
    g.lineWidth = line;
    g.strokeStyle = LINE;
    g.stroke();
  }
};

interface Dress {
  robe: string;
  deep: string;
  gold: string;
  sash: string;
}
const DRESS: Record<number, Dress> = {
  0: { robe: '#2f6f63', deep: '#1d4a45', gold: '#e6b84f', sash: '#c4412f' },
  1: { robe: '#2e4a86', deep: '#1c2f5c', gold: '#e6b84f', sash: '#c4412f' },
  2: { robe: '#c9372f', deep: '#8f1f22', gold: '#f0c25a', sash: '#2f6f63' },
  3: { robe: '#d98a22', deep: '#a45a14', gold: '#f7d777', sash: '#a3262b' },
};

/** The face every court card shares, round (0, 0). */
function face(g: Pen, rank: number) {
  shape(g, SKIN, () => g.ellipse(0, 0, 27, 32, 0, 0, Math.PI * 2));
  g.fillStyle = 'rgba(224, 96, 84, 0.35)';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(s * 15, 10, 6, 4.5, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = LINE;
  g.lineCap = 'round';
  g.lineWidth = 3;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(s * 6, -10 - (rank === 11 ? 1 : 0));
    g.quadraticCurveTo(s * 12, rank === 12 ? -17 : -15, s * 19, -9);
    g.stroke();
    g.fillStyle = LINE;
    g.beginPath();
    g.ellipse(s * 11.5, -1, 3.2, 3.8, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(-1, 0);
  g.quadraticCurveTo(-5, 10, 1, 11);
  g.stroke();
  if (rank === 11) {
    g.fillStyle = '#c4242b';
    g.beginPath();
    g.ellipse(0, 19, 6, 3.6, 0, 0, Math.PI * 2);
    g.fill();
  } else {
    g.beginPath();
    g.moveTo(-6, 19);
    g.quadraticCurveTo(0, 23, 6, 19);
    g.stroke();
  }
}

/** A cloud-and-disc roundel sewn on a robe. */
function roundel(g: Pen, x: number, y: number, r: number, d: Dress) {
  shape(g, d.deep, () => g.arc(x, y, r, 0, Math.PI * 2), 2.5);
  g.strokeStyle = d.gold;
  g.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    g.beginPath();
    g.arc(x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42, r * 0.34, a - 1.4, a + 1.9);
    g.stroke();
  }
}

/** The upper half of a court figure, in a frame 164 wide whose middle is (0, 0): J a guard in a
 * pointed hat, Q a lady in a great turban, K a king under a beaded crown. */
function figure(g: Pen, rank: number, d: Dress) {
  const headY = -62;
  shape(g, d.robe, () => {
    g.moveTo(-84, 14);
    g.bezierCurveTo(-82, -22, -48, -32, -20, -36);
    g.lineTo(20, -36);
    g.bezierCurveTo(48, -32, 82, -22, 84, 14);
    g.lineTo(84, 60);
    g.lineTo(-84, 60);
  });
  g.strokeStyle = d.deep;
  g.lineWidth = 5;
  for (const s of [-1, 1])
    for (const r of [0, 1]) {
      g.beginPath();
      g.moveTo(s * (54 + r * 15), -18 + r * 7);
      g.quadraticCurveTo(s * (46 + r * 16), 10, s * (52 + r * 14), 50);
      g.stroke();
    }
  if (rank === 12) {
    // The king: a wide collar, a roundel and a long beard.
    shape(g, d.gold, () => {
      g.moveTo(-38, -34);
      g.quadraticCurveTo(0, 8, 38, -34);
      g.lineTo(22, -38);
      g.quadraticCurveTo(0, -14, -22, -38);
    });
    roundel(g, 0, 24, 21, d);
    shape(g, d.gold, () => {
      g.moveTo(-31, headY - 12);
      g.lineTo(-35, headY - 40);
      g.lineTo(35, headY - 40);
      g.lineTo(31, headY - 12);
    });
    shape(g, '#3b2b33', () => {
      g.moveTo(-14, headY + 25);
      g.quadraticCurveTo(-12, headY + 46, 0, headY + 56);
      g.quadraticCurveTo(12, headY + 46, 14, headY + 25);
      g.quadraticCurveTo(0, headY + 34, -14, headY + 25);
    });
  } else if (rank === 11) {
    // The lady: hair, a halo of a turban, earrings and a lotus at her breast.
    shape(g, '#2a1f2b', () => g.ellipse(0, headY + 3, 35, 38, 0, 0, Math.PI * 2));
    shape(g, d.gold, () => {
      g.ellipse(0, headY - 11, 57, 43, 0, Math.PI * 0.94, Math.PI * 2.06);
      g.ellipse(0, headY + 4, 31, 34, 0, Math.PI * 2.0, Math.PI, true);
    });
    g.strokeStyle = d.sash;
    g.lineWidth = 5;
    for (const r of [0.38, 0.72]) {
      g.beginPath();
      g.ellipse(0, headY - 7, 31 + 25 * r, 34 + 13 * r, 0, Math.PI * 1.04, Math.PI * 1.96);
      g.stroke();
    }
    shape(g, d.sash, () => {
      g.moveTo(-17, -36);
      g.lineTo(-10, -22);
      g.lineTo(10, -22);
      g.lineTo(17, -36);
    });
    for (let i = -2; i <= 2; i++) {
      g.save();
      g.translate(0, 34);
      g.rotate(i * 0.5);
      shape(
        g,
        i % 2 ? '#f7c9cf' : '#fbe3e2',
        () => {
          g.moveTo(0, 4);
          g.quadraticCurveTo(-13, -16, 0, -36);
          g.quadraticCurveTo(13, -16, 0, 4);
        },
        2.5,
      );
      g.restore();
    }
  } else {
    // The guard: a spear, a scarf and a pointed hat with a tuft.
    g.strokeStyle = LINE;
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(58, 60);
    g.lineTo(58, -84);
    g.stroke();
    g.strokeStyle = '#a8683a';
    g.lineWidth = 4;
    g.stroke();
    shape(g, '#dfe6e8', () => {
      g.moveTo(58, -122);
      g.quadraticCurveTo(71, -98, 58, -80);
      g.quadraticCurveTo(45, -98, 58, -122);
    });
    shape(g, d.sash, () => {
      g.moveTo(-24, -40);
      g.quadraticCurveTo(0, -18, 24, -40);
      g.lineTo(26, -24);
      g.quadraticCurveTo(0, -2, -26, -24);
    });
    shape(g, d.gold, () => g.roundRect(-30, 2, 60, 40, 7));
    g.strokeStyle = d.deep;
    g.lineWidth = 4;
    for (const y of [15, 28]) {
      g.beginPath();
      g.moveTo(-22, y);
      g.lineTo(22, y);
      g.stroke();
    }
  }
  g.save();
  g.translate(0, headY);
  face(g, rank);
  if (rank === 12) {
    shape(
      g,
      '#3b2b33',
      () => {
        g.moveTo(-20, 13);
        g.quadraticCurveTo(-8, 9, 0, 14);
        g.quadraticCurveTo(8, 9, 20, 13);
        g.quadraticCurveTo(10, 21, 0, 17);
        g.quadraticCurveTo(-10, 21, -20, 13);
      },
      0,
    );
    // The crown's flat board and its strings of beads.
    shape(g, d.sash, () => g.roundRect(-30, -33, 60, 14, 4));
    shape(g, d.deep, () => g.roundRect(-52, -46, 104, 12, 4));
    g.fillStyle = d.gold;
    for (const x of [-46, -36, 36, 46])
      for (let i = 0; i < 4; i++) {
        g.beginPath();
        g.arc(x, -29 + i * 9, 3.4, 0, Math.PI * 2);
        g.fill();
      }
  } else if (rank === 11) {
    for (const s of [-1, 1]) shape(g, d.gold, () => g.arc(s * 29, 18, 5, 0, Math.PI * 2), 2);
  } else {
    shape(g, d.gold, () => {
      g.moveTo(-44, -15);
      g.quadraticCurveTo(-14, -30, 0, -58);
      g.quadraticCurveTo(14, -30, 44, -15);
      g.quadraticCurveTo(0, -6, -44, -15);
    });
    g.lineWidth = 2.5;
    g.strokeStyle = d.deep;
    for (const r of [0.4, 0.72]) {
      g.beginPath();
      g.moveTo(-44 * r, -58 + 41 * r);
      g.quadraticCurveTo(0, -58 + 51 * r, 44 * r, -58 + 41 * r);
      g.stroke();
    }
    shape(g, d.sash, () => g.ellipse(0, -60, 6, 9, 0, 0, Math.PI * 2), 2.5);
  }
  g.restore();
}

function paintFace(g: Pen, card: Card) {
  const rank = rankOf(card);
  const kind = card % 4;
  const ink = isRed(card) ? RED : BLACK;
  const corner = () => {
    g.fillStyle = ink;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    const name = RANKS[rank] as string;
    g.font = `900 ${name === '10' ? 54 : 66}px ${FONT}`;
    if (name === '10') g.letterSpacing = '-5px';
    g.fillText(name, name === '10' ? 34 : 36, 66);
    g.letterSpacing = '0px';
    g.save();
    g.translate(35, 95);
    suit(g, kind, 40);
    g.restore();
  };
  corner();
  g.save();
  g.translate(CW, CH);
  g.rotate(Math.PI);
  corner();
  g.restore();

  const midX = CW / 2;
  const midY = CH / 2;
  if (rank >= 10) {
    const d = DRESS[kind] as Dress;
    const [fw, fh] = [122, 292];
    g.save();
    box(g, midX - fw / 2, midY - fh / 2, fw, fh, 10);
    g.fillStyle = '#fdf0d2';
    g.fill();
    g.clip();
    for (const turn of [0, Math.PI]) {
      g.save();
      g.translate(midX, midY);
      g.rotate(turn);
      g.beginPath();
      g.rect(-fw, -fh, fw * 2, fh);
      g.clip();
      g.translate(0, -32);
      g.scale(0.94, 0.94);
      figure(g, rank, d);
      g.restore();
    }
    g.fillStyle = d.gold;
    g.fillRect(midX - fw / 2, midY - 6, fw, 12);
    g.fillStyle = LINE;
    g.fillRect(midX - fw / 2, midY - 7.5, fw, 3);
    g.fillRect(midX - fw / 2, midY + 4.5, fw, 3);
    g.restore();
    g.strokeStyle = ink;
    g.lineWidth = 3;
    box(g, midX - fw / 2, midY - fh / 2, fw, fh, 10);
    g.stroke();
  } else if (rank === 0) {
    g.strokeStyle = '#d9a94c';
    g.lineWidth = 3;
    g.save();
    g.translate(midX, midY);
    for (let i = 0; i < 12; i++) {
      g.rotate(Math.PI / 6);
      g.beginPath();
      g.moveTo(0, -74);
      g.quadraticCurveTo(15, -88, 0, -104);
      g.quadraticCurveTo(-15, -88, 0, -74);
      g.stroke();
    }
    g.beginPath();
    g.arc(0, 0, 72, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = ink;
    suit(g, kind, 104);
    g.restore();
  } else {
    const many = rank + 1;
    const size = many > 8 ? 42 : 48;
    for (const [col, row] of PIPS[many] ?? []) {
      g.save();
      g.translate(midX + col * 41, 60 + row * (CH - 120));
      if (row > 0.5) g.rotate(Math.PI);
      g.fillStyle = ink;
      suit(g, kind, size);
      g.restore();
    }
  }
}

/** One apricot blossom of five petals. */
function blossom(g: Pen, r: number, petal: string, heart: string) {
  for (let i = 0; i < 5; i++) {
    g.save();
    g.rotate((i / 5) * Math.PI * 2);
    g.fillStyle = petal;
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(-r * 0.75, -r * 0.4, -r * 0.5, -r * 1.05, 0, -r * 0.94);
    g.bezierCurveTo(r * 0.5, -r * 1.05, r * 0.75, -r * 0.4, 0, 0);
    g.fill();
    g.restore();
  }
  g.fillStyle = heart;
  g.beginPath();
  g.arc(0, 0, r * 0.2, 0, Math.PI * 2);
  g.fill();
}

/** The back: red lacquer, a gold lattice of coins and a medallion, the same either way up. */
function paintBack(g: Pen) {
  g.save();
  box(g, 15, 15, CW - 30, CH - 30, 14);
  g.fillStyle = '#a81f24';
  g.fill();
  g.clip();
  g.strokeStyle = 'rgba(246, 206, 120, 0.5)';
  g.lineWidth = 2.4;
  const step = 37.7;
  for (let y = -1; y < 11; y++)
    for (let x = -1; x < 8; x++) {
      g.beginPath();
      g.arc(CW / 2 + (x - 3) * step, CH / 2 + (y - 4) * step, step * 0.71, 0, Math.PI * 2);
      g.stroke();
    }
  g.restore();
  g.strokeStyle = '#efc66d';
  g.lineWidth = 4;
  box(g, 15, 15, CW - 30, CH - 30, 14);
  g.stroke();
  g.save();
  g.translate(CW / 2, CH / 2);
  for (const [r, color] of [
    [64, '#efc66d'],
    [59, '#8b161c'],
    [51, '#efc66d'],
    [48, '#a81f24'],
  ] as const) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();
  }
  blossom(g, 40, '#f8d987', '#a81f24');
  g.restore();
}

/** Every card on one sheet, each cell filled to its edge (the shape cuts the corners). */
export function cardAtlas(cell: number, anisotropy: number) {
  const k = cell / CW;
  const { canvas, g } = sheet(cell * ATLAS.across, Math.round(CH * k) * ATLAS.down);
  g.fillStyle = '#fffaf0';
  g.fillRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i <= ATLAS.back; i++) {
    g.save();
    g.translate((i % ATLAS.across) * cell, Math.floor(i / ATLAS.across) * Math.round(CH * k));
    g.scale(k, k);
    g.beginPath();
    g.rect(0, 0, CW, CH);
    g.clip();
    if (i === ATLAS.back) paintBack(g);
    else paintFace(g, i);
    g.restore();
  }
  const t = new CanvasTexture(canvas);
  t.colorSpace = NoColorSpace;
  t.flipY = false;
  t.anisotropy = anisotropy;
  return t;
}

// ------------------------------------------------------------------------------------- The chips

/** Each chip's colour, by what its stack is worth; the dealer's token comes last. */
export const CHIPS = [
  { value: 5, face: '#efe6d2', ink: '#3a2c1e' },
  { value: 10, face: '#c8332f', ink: '#fff3dc' },
  { value: 20, face: '#2b62ab', ink: '#fff3dc' },
  { value: 0, face: '#e2ae45', ink: '#6a1716' },
] as const;
export const TOKEN = 3;

/** The chips' tops, four in a square. */
export function chipAtlas() {
  const n = 256;
  const { canvas, g } = sheet(n * 2);
  for (const [i, chip] of CHIPS.entries()) {
    g.save();
    g.translate((i % 2) * n + n / 2, Math.floor(i / 2) * n + n / 2);
    g.beginPath();
    g.rect(-n / 2, -n / 2, n, n);
    g.clip();
    g.fillStyle = chip.face;
    g.fillRect(-n / 2, -n / 2, n, n);
    if (i === TOKEN) {
      g.fillStyle = '#8b161c';
      g.beginPath();
      g.arc(0, 0, 98, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#f8d987';
      g.lineWidth = 5;
      g.beginPath();
      g.arc(0, 0, 88, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#ffe6a6';
      g.font = `900 82px ${FONT}`;
    } else {
      g.fillStyle = i ? '#fff3dc' : '#c8332f';
      for (let k = 0; k < 6; k++) {
        g.save();
        g.rotate((k / 6) * Math.PI * 2);
        g.fillRect(-19, -n / 2, 38, 34);
        g.restore();
      }
      g.strokeStyle = chip.ink;
      g.globalAlpha = 0.7;
      g.lineWidth = 4;
      g.beginPath();
      g.arc(0, 0, 80, 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 1;
      g.fillStyle = chip.ink;
      g.font = `900 100px ${FONT}`;
    }
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillText(i === TOKEN ? 'CÁI' : String(chip.value), 0, i === TOKEN ? 30 : 36);
    g.restore();
  }
  const t = new CanvasTexture(canvas);
  t.colorSpace = NoColorSpace;
  t.flipY = false;
  t.anisotropy = 4;
  return t;
}

// ------------------------------------------------------------------------------------- The table

const srgb = (canvas: HTMLCanvasElement, anisotropy = 4) => {
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
};

const GOLD = '#e2b75c';

/** The felt, painted for one table: a pool of lamplight, a gold line along the edge, a medallion
 * under the deck, a frame for each hand and blossoms in the corners. */
export function feltTexture(t: TableLayout, px: number) {
  const { a, b } = t;
  const scale = px / (2 * Math.max(a, b));
  const { canvas, g } = sheet(Math.round(a * 2 * scale), Math.round(b * 2 * scale));
  g.scale(scale, scale);
  g.translate(a, b);
  g.save();
  g.scale(a, b);
  const pool = g.createRadialGradient(0, -0.08, 0.05, 0, 0, 1.12);
  pool.addColorStop(0, '#1b6e58');
  pool.addColorStop(0.5, '#135746');
  pool.addColorStop(1, '#08312b');
  g.fillStyle = pool;
  g.fillRect(-1, -1, 2, 2);
  g.restore();

  // The nap of the cloth: short soft strokes, lighter and darker.
  const rand = dice(11);
  g.lineCap = 'round';
  for (let i = 0; i < 5200; i++) {
    const [x, z] = [(rand() * 2 - 1) * a, (rand() * 2 - 1) * b];
    const turn = rand() * 0.7 - 0.1;
    g.strokeStyle = i % 2 ? 'rgba(255, 255, 220, 0.045)' : 'rgba(0, 20, 14, 0.075)';
    g.lineWidth = 0.018 + rand() * 0.02;
    g.beginPath();
    g.moveTo(x, z);
    g.lineTo(x + Math.cos(turn) * 0.16, z + Math.sin(turn) * 0.16);
    g.stroke();
  }

  g.strokeStyle = GOLD;
  const oval = (inset: number) => {
    g.beginPath();
    for (let i = 0; i <= 160; i++) {
      const q = (i / 160) * Math.PI * 2;
      const [s, c] = [Math.sin(q), Math.cos(q)];
      const p = 2 / ROUND;
      g.lineTo(
        Math.sign(s) * Math.abs(s) ** p * (a - inset),
        Math.sign(c) * Math.abs(c) ** p * (b - inset),
      );
    }
    g.stroke();
  };
  g.globalAlpha = 0.6;
  g.lineWidth = 0.035;
  oval(0.32);
  g.globalAlpha = 0.3;
  g.lineWidth = 0.02;
  oval(0.42);

  g.save();
  g.translate(t.deck.x, t.deck.z);
  g.globalAlpha = 0.5;
  for (const [r, w] of [
    [1.26, 0.03],
    [1.18, 0.014],
    [0.94, 0.02],
  ] as const) {
    g.lineWidth = w;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.stroke();
  }
  g.fillStyle = GOLD;
  for (let i = 0; i < 24; i++) {
    g.save();
    g.rotate((i / 24) * Math.PI * 2);
    g.beginPath();
    g.moveTo(0, -1.15);
    g.lineTo(0.07, -0.97);
    g.lineTo(-0.07, -0.97);
    g.fill();
    g.restore();
  }
  g.restore();

  for (const s of t.seats) {
    const near = s.side === 'near';
    const w = 2 * s.gap + s.scale + 0.3;
    const h = s.scale * 1.4 + 0.3;
    g.globalAlpha = near ? 0.34 : 0.26;
    g.lineWidth = 0.028;
    box(g, s.x - w / 2, s.z - h / 2, w, h, 0.18);
    g.stroke();
    g.globalAlpha = 0.34;
    g.beginPath();
    g.arc(s.bet.x, s.bet.z, 0.6, 0, Math.PI * 2);
    g.stroke();
  }

  // A spray of blossoms in each corner the hands leave free.
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    g.save();
    g.translate(sx * a * 0.66, sz * b * (t.tall ? 0.72 : 0.62));
    g.scale(sx, sz);
    g.globalAlpha = 0.42;
    g.lineWidth = 0.035;
    g.beginPath();
    g.moveTo(-1.15, 0.72);
    g.bezierCurveTo(-0.5, 0.75, 0.35, 0.4, 0.62, -0.62);
    g.moveTo(-0.2, 0.55);
    g.quadraticCurveTo(-0.15, 0.1, -0.5, -0.12);
    g.stroke();
    for (const [x, z, r] of [
      [-0.95, 0.72, 0.2],
      [-0.3, 0.6, 0.27],
      [0.24, 0.24, 0.3],
      [0.56, -0.36, 0.22],
      [-0.5, -0.12, 0.2],
    ] as const) {
      g.save();
      g.translate(x, z);
      g.rotate(x * 5);
      blossom(g, r, GOLD, '#135746');
      g.restore();
    }
    g.restore();
  }
  return srgb(canvas, 8);
}

/** The rail: black-red lacquer inlaid with a vine of mother-of-pearl. It repeats along u. */
export function railTexture() {
  const [w, h] = [1024, 192];
  const { canvas, g } = sheet(w, h);
  const wood = g.createLinearGradient(0, 0, 0, h);
  wood.addColorStop(0, '#3a0f0d');
  wood.addColorStop(0.5, '#4d1512');
  wood.addColorStop(1, '#2a0908');
  g.fillStyle = wood;
  g.fillRect(0, 0, w, h);
  const rand = dice(23);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(${i % 2 ? '120, 40, 26' : '18, 3, 3'}, ${0.05 + rand() * 0.1})`;
    g.fillRect(rand() * w, rand() * h, 60 + rand() * 240, 1 + rand() * 2);
  }
  const pearl = ['#f4f1e4', '#cfe9df', '#f1d9e4', '#d7e0f5', '#f5e6c4'];
  g.lineCap = 'round';
  g.strokeStyle = '#d8d9c4';
  g.lineWidth = 3;
  const wave = (x: number) => 96 + Math.sin((x / w) * Math.PI * 4) * 20;
  g.beginPath();
  for (let x = 0; x <= w; x += 8) g.lineTo(x, wave(x));
  g.stroke();
  for (let i = 0; i < 16; i++) {
    const x = (i + 0.5) * (w / 16);
    g.save();
    g.translate(x, wave(x));
    if (i % 4 === 1) blossom(g, 32, pearl[i % 5] as string, '#d6a23f');
    else {
      const s = i % 2 ? 1 : -1;
      g.scale(1, s);
      g.fillStyle = pearl[i % 5] as string;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(2, -26, 26, -34);
      g.quadraticCurveTo(26, -8, 0, 0);
      g.fill();
      g.beginPath();
      g.moveTo(-6, 0);
      g.quadraticCurveTo(-26, 4, -34, 22);
      g.quadraticCurveTo(-10, 22, -6, 0);
      g.fill();
    }
    g.restore();
  }
  const t = srgb(canvas, 8);
  t.wrapS = RepeatWrapping;
  return t;
}

/** The floor under the table: cement tiles in two blues and cream, worn. */
export function floorTexture() {
  const n = 512;
  const { canvas, g } = sheet(n);
  g.fillStyle = '#cfc2a2';
  g.fillRect(0, 0, n, n);
  for (const [x, y] of [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ] as const) {
    g.save();
    g.translate((x + 0.5) * 256, (y + 0.5) * 256);
    g.fillStyle = '#2d5a6a';
    for (let i = 0; i < 4; i++) {
      g.save();
      g.rotate((i * Math.PI) / 2);
      g.beginPath();
      g.moveTo(-128, -128);
      g.lineTo(-38, -128);
      g.quadraticCurveTo(-48, -48, -128, -38);
      g.fill();
      g.beginPath();
      g.moveTo(0, -14);
      g.bezierCurveTo(-46, -46, -30, -92, 0, -116);
      g.bezierCurveTo(30, -92, 46, -46, 0, -14);
      g.fill();
      g.restore();
    }
    g.fillStyle = '#a4472f';
    for (let i = 0; i < 4; i++) {
      g.save();
      g.rotate((i * Math.PI) / 2 + Math.PI / 4);
      g.beginPath();
      g.ellipse(0, -62, 13, 34, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    g.beginPath();
    g.arc(0, 0, 17, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(30, 24, 18, 0.6)';
    g.lineWidth = 3;
    g.strokeRect(-128, -128, 256, 256);
    g.restore();
  }
  const rand = dice(5);
  for (let i = 0; i < 500; i++) {
    g.fillStyle = `rgba(40, 30, 20, ${rand() * 0.08})`;
    g.beginPath();
    g.arc(rand() * n, rand() * n, 4 + rand() * 26, 0, Math.PI * 2);
    g.fill();
  }
  const t = srgb(canvas, 8);
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}
