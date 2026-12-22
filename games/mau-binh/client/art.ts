/** The textures, painted once: the cards, the woven mat, its wooden frame and the floor.
 * Everything is drawn from paths, so a card looks the same on every device. */
import { CanvasTexture, NoColorSpace, RepeatWrapping, SRGBColorSpace } from 'three';
import { ACE, type Card, RANKS, rankOf } from '../server/game/cards.js';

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
const [JACK, QUEEN, KING] = [9, 10, 11];
/** Each suit has a colour of its own, so that a thùng shows at a glance. */
const INK = ['#231f33', '#1d5a43', '#d8571a', '#c21f2c'] as const;

/** A suit's shape, `s` tall, round the origin: 0 ♠, 1 ♣, 2 ♦, 3 ♥. */
function suit(g: Pen, kind: number, s: number) {
  const u = s / 2;
  g.beginPath();
  if (kind === 2) {
    g.moveTo(0, -u);
    g.quadraticCurveTo(u * 0.32, -u * 0.38, u * 0.76, 0);
    g.quadraticCurveTo(u * 0.32, u * 0.38, 0, u);
    g.quadraticCurveTo(-u * 0.32, u * 0.38, -u * 0.76, 0);
    g.quadraticCurveTo(-u * 0.32, -u * 0.38, 0, -u);
  } else if (kind === 3) {
    g.moveTo(0, u * 0.95);
    g.bezierCurveTo(-u * 0.35, u * 0.45, -u, u * 0.1, -u, -u * 0.4);
    g.bezierCurveTo(-u, -u * 1.05, -u * 0.18, -u * 1.1, 0, -u * 0.42);
    g.bezierCurveTo(u * 0.18, -u * 1.1, u, -u * 1.05, u, -u * 0.4);
    g.bezierCurveTo(u, u * 0.1, u * 0.35, u * 0.45, 0, u * 0.95);
  } else {
    if (kind === 0) {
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
  0: { robe: '#2e4a86', deep: '#1c2f5c', gold: '#e6b84f', sash: '#c4412f' },
  1: { robe: '#2f6f63', deep: '#1d4a45', gold: '#e6b84f', sash: '#c4412f' },
  2: { robe: '#d98a22', deep: '#a45a14', gold: '#f7d777', sash: '#a3262b' },
  3: { robe: '#c9372f', deep: '#8f1f22', gold: '#f0c25a', sash: '#2f6f63' },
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
    g.moveTo(s * 6, -10 - (rank === QUEEN ? 1 : 0));
    g.quadraticCurveTo(s * 12, rank === KING ? -17 : -15, s * 19, -9);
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
  if (rank === QUEEN) {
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
  if (rank === KING) {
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
  } else if (rank === QUEEN) {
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
  if (rank === KING) {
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
  } else if (rank === QUEEN) {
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

/** A face: a number that reads at any size in the corner every overlap leaves free, and a
 * figure or one great suit below it. */
function paintFace(g: Pen, card: Card) {
  const rank = rankOf(card);
  const kind = card % 4;
  const ink = INK[kind] as string;
  if (rank >= JACK && rank <= KING) {
    const d = DRESS[kind] as Dress;
    g.save();
    const glow = g.createRadialGradient(160, 236, 20, 160, 236, 150);
    glow.addColorStop(0, `${d.gold}66`);
    glow.addColorStop(1, `${d.gold}00`);
    g.fillStyle = glow;
    g.fillRect(0, 0, CW, CH);
    g.translate(156, 296);
    g.scale(1.13, 1.13);
    figure(g, rank, d);
    g.restore();
    g.fillStyle = d.gold;
    g.fillRect(0, CH - 13, CW, 13);
    g.fillStyle = LINE;
    g.fillRect(0, CH - 15, CW, 3);
  } else {
    g.save();
    g.translate(158, 246);
    if (rank === ACE) {
      g.strokeStyle = '#d9a94c';
      g.lineWidth = 3.4;
      for (let i = 0; i < 12; i++) {
        g.rotate(Math.PI / 6);
        g.beginPath();
        g.moveTo(0, -72);
        g.quadraticCurveTo(14, -82, 0, -96);
        g.quadraticCurveTo(-14, -82, 0, -72);
        g.stroke();
      }
      g.beginPath();
      g.arc(0, 0, 70, 0, Math.PI * 2);
      g.stroke();
    }
    g.fillStyle = ink;
    suit(g, kind, rank === ACE ? 100 : 158);
    g.restore();
  }
  const name = RANKS[rank] as string;
  g.fillStyle = ink;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.font = `900 ${name === '10' ? 108 : 122}px ${FONT}`;
  if (name === '10') g.letterSpacing = '-11px';
  g.fillText(name, name === '10' ? 61 : 58, 108);
  g.letterSpacing = '0px';
  g.save();
  g.translate(56, 162);
  suit(g, kind, 70);
  g.restore();
}

/** The back: red lacquer, gold waves and a many-pointed star, the same either way up. */
function paintBack(g: Pen) {
  g.save();
  box(g, 14, 14, CW - 28, CH - 28, 15);
  g.fillStyle = '#a5262b';
  g.fill();
  g.clip();
  g.lineWidth = 2.6;
  // Waves of scales, mirrored about the middle.
  for (const turn of [0, Math.PI]) {
    g.save();
    g.translate(CW / 2, CH / 2);
    g.rotate(turn);
    g.beginPath();
    g.rect(-CW, -CH, CW * 2, CH);
    g.clip();
    for (let y = 0; y < 10; y++)
      for (let x = -4; x <= 4; x++) {
        const at = [x * 38 + (y % 2 ? 19 : 0), -y * 19] as const;
        for (const [r, color] of [
          [19, 'rgba(250, 212, 132, 0.62)'],
          [11, 'rgba(250, 212, 132, 0.34)'],
        ] as const) {
          g.strokeStyle = color;
          g.beginPath();
          g.arc(at[0], at[1], r, Math.PI, Math.PI * 2);
          g.stroke();
        }
      }
    g.restore();
  }
  g.restore();
  g.strokeStyle = '#efc66d';
  g.lineWidth = 4.5;
  box(g, 14, 14, CW - 28, CH - 28, 15);
  g.stroke();
  g.save();
  g.translate(CW / 2, CH / 2);
  for (const [r, color] of [
    [62, '#efc66d'],
    [57, '#7f1319'],
    [49, '#efc66d'],
    [46, '#a5262b'],
  ] as const) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();
  }
  star(g, 12, 40, 15, '#f8d987');
  g.restore();
}

/** A star of `points`, as cast in the middle of a bronze drum. */
function star(g: Pen, points: number, out: number, inner: number, color: string) {
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / points) * Math.PI;
    const r = i % 2 ? inner : out;
    g.lineTo(Math.sin(a) * r, -Math.cos(a) * r);
  }
  g.closePath();
  g.fill();
}

/** Every card on one sheet, each cell filled to its edge (the shape cuts the corners). */
export function cardAtlas(cell: number, anisotropy: number) {
  const k = cell / CW;
  const { canvas, g } = sheet(cell * ATLAS.across, Math.round(CH * k) * ATLAS.down);
  g.fillStyle = '#fff9ec';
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

// --------------------------------------------------------------------------------------- The mat

const srgb = (canvas: HTMLCanvasElement, anisotropy = 4) => {
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
};

/** The mat, half `a` wide and half `b` deep: dyed sedge laid across and bound by hemp, with
 * patterned bands along its ends and the star of a bronze drum in the middle. */
export function matTexture(a: number, b: number, px: number) {
  const scale = px / (2 * Math.max(a, b));
  const [w, h] = [Math.round(a * 2 * scale), Math.round(b * 2 * scale)];
  const { canvas, g } = sheet(w, h);
  g.fillStyle = '#1c4668';
  g.fillRect(0, 0, w, h);
  g.save();
  g.translate(w / 2, h / 2);
  g.scale(scale, scale);
  // The bands run across its shorter sides.
  g.save();
  if (b > a) g.rotate(Math.PI / 2);
  const [far, side] = [Math.max(a, b), Math.min(a, b)];

  // The bands at both ends, woven in madder, straw and black.
  for (const s of [-1, 1]) {
    g.save();
    g.scale(s, 1);
    for (const [x, wide, color] of [
      [far - 1.42, 0.1, '#d9b777'],
      [far - 1.27, 0.86, '#8f2a2b'],
      [far - 0.36, 0.1, '#d9b777'],
    ] as const) {
      g.fillStyle = color;
      g.fillRect(x, -side, wide, side * 2);
    }
    const step = 0.92;
    for (let z = -Math.ceil(side / step) * step; z <= side; z += step) {
      g.save();
      g.translate(far - 0.84, z);
      g.fillStyle = '#d9b777';
      g.beginPath();
      g.moveTo(0, -0.4);
      g.lineTo(0.34, 0);
      g.lineTo(0, 0.4);
      g.lineTo(-0.34, 0);
      g.fill();
      g.fillStyle = '#24161c';
      g.beginPath();
      g.moveTo(0, -0.26);
      g.lineTo(0.22, 0);
      g.lineTo(0, 0.26);
      g.lineTo(-0.22, 0);
      g.fill();
      g.fillStyle = '#d9b777';
      g.fillRect(-0.07, -0.07, 0.14, 0.14);
      g.restore();
    }
    g.restore();
  }
  g.restore();

  // The drum's face: its star, then ring after ring.
  g.save();
  const ring = (r: number, wide: number, alpha: number) => {
    g.strokeStyle = `rgba(226, 190, 122, ${alpha})`;
    g.lineWidth = wide;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.stroke();
  };
  star(g, 14, 1.02, 0.36, 'rgba(226, 190, 122, 0.44)');
  for (const [r, wide, alpha] of [
    [1.16, 0.03, 0.44],
    [1.24, 0.03, 0.44],
    [1.56, 0.03, 0.4],
    [2.36, 0.03, 0.36],
    [2.44, 0.05, 0.36],
    [2.82, 0.03, 0.3],
  ] as const)
    ring(r, wide, alpha);
  g.fillStyle = 'rgba(226, 190, 122, 0.4)';
  for (let i = 0; i < 36; i++) {
    const t = (i / 36) * Math.PI * 2;
    g.beginPath();
    g.arc(Math.sin(t) * 1.4, Math.cos(t) * 1.4, 0.07, 0, Math.PI * 2);
    g.fill();
  }
  // The birds that fly round it, beak forward.
  for (let i = 0; i < 12; i++) {
    g.save();
    g.rotate((i / 12) * Math.PI * 2);
    g.translate(0, -1.94);
    g.beginPath();
    g.moveTo(0.46, -0.02);
    g.quadraticCurveTo(0.24, -0.1, 0.12, -0.03);
    g.quadraticCurveTo(0.02, -0.3, -0.2, -0.32);
    g.quadraticCurveTo(-0.1, -0.12, -0.12, 0);
    g.quadraticCurveTo(-0.3, 0.02, -0.44, 0.16);
    g.quadraticCurveTo(-0.2, 0.16, -0.06, 0.1);
    g.quadraticCurveTo(-0.08, 0.24, -0.2, 0.32);
    g.quadraticCurveTo(0.06, 0.26, 0.14, 0.06);
    g.quadraticCurveTo(0.26, 0.04, 0.46, -0.02);
    g.fill();
    g.restore();
  }
  for (let i = 0; i < 60; i++) {
    g.save();
    g.rotate((i / 60) * Math.PI * 2);
    g.beginPath();
    g.moveTo(-0.1, -2.5);
    g.lineTo(0.1, -2.5);
    g.lineTo(0, -2.76);
    g.fill();
    g.restore();
  }
  g.restore();
  g.restore();

  // The weave over it all: each blade of sedge its own shade, the hemp a row of dimples.
  const rand = dice(17);
  const blade = Math.max(2, scale * 0.052);
  for (let y = 0; y < h; y += blade) {
    for (let x = -rand() * 500; x < w; ) {
      const long = 160 + rand() * 900;
      const v = rand();
      g.fillStyle =
        v < 0.5 ? `rgba(4, 16, 34, ${v * 0.4})` : `rgba(214, 232, 222, ${(v - 0.5) * 0.22})`;
      g.fillRect(x, y, long, blade);
      x += long;
    }
    g.fillStyle = 'rgba(2, 10, 24, 0.32)';
    g.fillRect(0, y, w, Math.max(0.8, blade * 0.24));
    g.fillStyle = 'rgba(255, 250, 226, 0.07)';
    g.fillRect(0, y + blade * 0.4, w, Math.max(0.6, blade * 0.24));
  }
  const cord = scale * 0.2;
  for (let x = cord / 2, i = 0; x < w; x += cord, i++) {
    g.fillStyle = 'rgba(2, 10, 24, 0.17)';
    for (let y = (i % 2) * blade; y < h; y += blade * 2) g.fillRect(x - 1, y, 2.4, blade);
    g.fillStyle = 'rgba(255, 250, 226, 0.05)';
    g.fillRect(x + 1.4, 0, 1.6, h);
  }
  return srgb(canvas, 8);
}

/** The frame: rosewood inlaid with a running fret of mother-of-pearl. It repeats along u. */
export function frameTexture() {
  const [w, h] = [1024, 192];
  const { canvas, g } = sheet(w, h);
  const wood = g.createLinearGradient(0, 0, 0, h);
  wood.addColorStop(0, '#3d1c12');
  wood.addColorStop(0.5, '#54291a');
  wood.addColorStop(1, '#2a120b');
  g.fillStyle = wood;
  g.fillRect(0, 0, w, h);
  const rand = dice(29);
  for (let i = 0; i < 320; i++) {
    g.fillStyle = `rgba(${i % 2 ? '142, 74, 44' : '20, 6, 3'}, ${0.05 + rand() * 0.12})`;
    g.fillRect(rand() * w, rand() * h, 80 + rand() * 300, 1 + rand() * 2.4);
  }
  const pearl = ['#f4f1e4', '#cfe9df', '#f1d9e4', '#d7e0f5'];
  g.lineWidth = 7;
  g.lineJoin = 'miter';
  for (let i = 0; i < 8; i++) {
    const x = i * 128;
    g.strokeStyle = pearl[i % 4] as string;
    g.beginPath();
    for (const [dx, dy] of [
      [6, 126],
      [6, 66],
      [84, 66],
      [84, 110],
      [44, 110],
      [44, 90],
      [62, 90],
    ] as const)
      g.lineTo(x + dx, dy);
    g.stroke();
    g.beginPath();
    g.moveTo(x + 6, 126);
    g.lineTo(x + 106, 126);
    g.lineTo(x + 106, 66);
    g.lineTo(x + 134, 66);
    g.stroke();
  }
  const t = srgb(canvas, 8);
  t.wrapS = RepeatWrapping;
  return t;
}
