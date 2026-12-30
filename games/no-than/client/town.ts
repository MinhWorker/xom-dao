/** What never moves: the city of Cổ Loa behind its wall, the woods around the field and what blocks the way. */
import { H } from '../server/game/model.js';
import type { BlockId, TreeId } from './looks.js';
import { hash, Model, type Three } from './model.js';
import { boatRoof, drumFace } from './works.js';

/** How high the bow stands. */
export const PLATFORM = 1.62;
const SIDES = [-1, 1] as const;

export function city(): Model {
  const m = new Model();
  const tones = ['#a8583a', '#b96a45', '#99503a', '#c27a52'];
  // The wall: courses of laterite, with teeth.
  for (let z = -11; z < 23; z += 1) {
    if (Math.abs(z + 0.5 - H / 2) < 1.4) continue;
    for (let y = 0; y < 3; y++) {
      const tone = tones[Math.floor(hash(z, y) * 4)] as string;
      m.box(tone, [2.44 - y * 0.03, 0.2 + y * 0.38, z + 0.5 + (y % 2) * 0.24], [0.9, 0.36, 0.97]);
    }
    m.box('#d9966a', [2.38, 1.18, z + 0.5], [0.94, 0.09, 1.02]);
    if (z % 1 === 0)
      m.box(tones[Math.floor(hash(z, 7) * 4)] as string, [2.68, 1.36, z + 0.5], [0.28, 0.3, 0.56]);
  }
  // Moss at its foot.
  for (let i = 0; i < 40; i++) {
    const z = -10 + i * 0.85;
    if (Math.abs(z - H / 2) > 1.8)
      m.ball('#6f8a3c', [2.92, 0.05, z], [0.1, 0.06 + hash(i, 3) * 0.08, 0.3 + hash(i, 4) * 0.25], {
        flat: true,
      });
  }
  // The bastion under the bow, like a drum of bronze and stone.
  const middle = H / 2;
  m.lathe(
    ['#8f4a33', '#c27a52'],
    [1.5, 0, middle],
    [
      [1.62, 0],
      [1.42, 0.5],
      [1.36, 1.1],
      [1.5, 1.42],
      [1.5, 1.52],
    ],
    { flat: true },
    20,
  );
  m.group({ at: [1.5, 1.52, middle] }, () => drumFace(m, [0, 0.04, 0], 1.42));
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * 2.9;
    if (Math.abs(a) < 0.3) continue;
    m.box(
      '#b96a45',
      [1.5 + Math.cos(a) * 1.4, 1.64, middle + Math.sin(a) * 1.4],
      [0.2, 0.2, 0.36],
      { turn: [0, -a, 0] },
    );
  }
  // Torches.
  for (const z of TORCHES) {
    m.tube(['#4a2d1c', '#7a4a2a'], [2.72, 1.5, z], [0.04, 0.06, 0.66], { sides: 6 });
    m.ball('#ffb53d', [2.72, 1.9, z], [0.09, 0.13, 0.09], { glow: 1.8 });
  }
  // Houses on stilts, their ridges bowed like boats.
  const houses: [number, number, number][] = [
    [-0.9, 1.2, 1],
    [-1.2, 10.7, 1.05],
    [-3.4, 4.3, 1.25],
    [-3.6, 8.4, 1.1],
    [-2.4, -2.4, 1],
    [-2.6, 14.6, 1.1],
    [-6, 1.2, 1.2],
    [-6.2, 11.4, 1.2],
    [-6.4, 6.4, 1.4],
  ];
  for (const [i, [x, z, k]] of houses.entries())
    m.group(
      { at: [x, 0, z], turn: [0, Math.PI / 2 + (hash(i, 2) - 0.5) * 0.3, 0], scale: k },
      () => {
        for (const sx of SIDES)
          for (const sz of SIDES)
            m.tube(['#4a2d1c', '#7a4a2a'], [0.7 * sx, 0.25, 0.4 * sz], [0.06, 0.06, 0.5], {
              sides: 6,
            });
        m.box(['#8a5a34', '#b98350'], [0, 0.75, 0], [1.6, 0.6, 0.95]);
        m.box('#3a2016', [0, 0.72, 0.48], [0.3, 0.42, 0.02]);
        for (const s of SIDES)
          m.box('#ffd27a', [0.5 * s, 0.78, 0.48], [0.22, 0.2, 0.02], { glow: 0.9 });
        boatRoof(m, [0, 1.02, 0], 0.95, 0.75, 0.55, ['#9a4a2c', '#dd8a4a']);
      },
    );
  for (const [x, z] of [
    [-0.7, 3.4],
    [-0.8, 8.6],
    [-4.8, 9.9],
    [-4.9, 2.7],
    [-1.9, 12.7],
  ] as const)
    m.group({ at: [x, 0, z] }, () => TREES.cau(m, Math.floor(z * 10)));
  return m;
}
export const TORCHES = [-4.4, -1.2, 1.8, 10.2, 13.2, 16.4];

const leaves = (
  m: Model,
  dark: string,
  light: string,
  spots: readonly (readonly [number, number, number, number])[],
) => {
  for (const [x, y, z, r] of spots)
    m.ball([dark, light], [x, y, z], [r, r * 0.85, r], { flat: true });
};

export const TREES: Record<TreeId, (m: Model, seed: number) => void> = {
  da(m, seed) {
    m.tube(['#5b3a26', '#8a5f3c'], [0, 0.5, 0], [0.2, 0.12, 1], { sides: 7, flat: true });
    const t = hash(seed, 1) * 0.3;
    leaves(m, '#4a7a38', '#a2bd4e', [
      [0, 1.35 + t, 0, 0.62],
      [0.42, 1.15, 0.2, 0.42],
      [-0.4, 1.2, -0.12, 0.45],
      [0.05, 1.1, -0.42, 0.4],
      [-0.1, 1.72 + t, 0.1, 0.4],
    ]);
  },
  cau(m, seed) {
    const lean = (hash(seed, 5) - 0.5) * 0.25;
    for (let i = 0; i < 6; i++)
      m.tube(['#8a7350', '#c2a878'], [lean * i * 0.28, 0.2 + i * 0.38, 0], [0.075, 0.065, 0.4], {
        sides: 7,
        turn: [0, 0, -lean * 0.6],
      });
    const top: Three = [lean * 1.7, 2.3, 0];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + hash(seed, i);
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const at = (far: number, up: number, side: number): Three => [
        top[0] + c * far - s * side,
        top[1] + up,
        top[2] + s * far + c * side,
      ];
      m.sheet(
        ['#4f8a3c', '#b4cf5a'],
        [
          at(0, 0.02, 0),
          at(0.35, 0.26, 0.11),
          at(0.8, 0.12, 0.09),
          at(1.08, -0.28, 0),
          at(0.8, 0.12, -0.09),
          at(0.35, 0.26, -0.11),
        ],
      );
    }
    for (const a of [0, 2, 4])
      m.ball('#d98a2c', [top[0] + Math.cos(a) * 0.12, 2.2, Math.sin(a) * 0.12], 0.08);
  },
  tre(m, seed) {
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4 + seed;
      const r = 0.1 + (i % 3) * 0.13;
      const tall = 1.7 + hash(seed, i) * 0.9;
      const lean = 0.12 + hash(seed, i, 2) * 0.16;
      m.group(
        {
          at: [Math.cos(a) * r, 0, Math.sin(a) * r],
          turn: [Math.sin(a) * lean, 0, -Math.cos(a) * lean],
        },
        () => {
          m.tube(['#6f8f34', '#c0cf62'], [0, tall / 2, 0], [0.045, 0.03, tall], { sides: 6 });
          for (let j = 1; j < 4; j++)
            m.ring('#e3e29a', [0, (tall * j) / 4, 0], 0.042, 0.012, { turn: [Math.PI / 2, 0, 0] });
          for (let j = 0; j < 4; j++) {
            const b = j * 1.7 + i;
            const y = tall * (0.62 + j * 0.12);
            m.sheet(
              ['#4f8a3c', '#9cc552'],
              [
                [0, y, 0],
                [Math.cos(b) * 0.3, y + 0.1, Math.sin(b) * 0.3 + 0.06],
                [Math.cos(b) * 0.55, y - 0.12, Math.sin(b) * 0.55],
                [Math.cos(b) * 0.3, y + 0.02, Math.sin(b) * 0.3 - 0.06],
              ],
            );
          }
        },
      );
    }
  },
  thong(m, seed) {
    m.tube(['#4a3028', '#7a5540'], [0, 0.5, 0], [0.13, 0.08, 1], { sides: 6 });
    for (let i = 0; i < 4; i++)
      m.tube(['#2f5a4a', '#6f9a62'], [0, 0.8 + i * 0.42, 0], [0.62 - i * 0.13, 0.06, 0.56], {
        sides: 8,
        flat: true,
        turn: [0, hash(seed, i), 0],
      });
  },
  kho(m, seed) {
    m.tube(['#4a3a34', '#8a7566'], [0, 0.6, 0], [0.17, 0.08, 1.2], {
      sides: 6,
      flat: true,
      turn: [0, 0, 0.08],
    });
    for (let i = 0; i < 6; i++) {
      const a = i * 1.7 + seed;
      m.group(
        { at: [0, 0.7 + i * 0.11, 0], turn: [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9] },
        () => m.tube(['#6d5a4e', '#a08c7c'], [0, 0.32, 0], [0.05, 0.01, 0.64], { sides: 5 }),
      );
    }
  },
  bui(m, seed) {
    leaves(m, '#4f7a35', '#a9c050', [
      [0, 0.2, 0, 0.32],
      [0.26, 0.16, 0.1, 0.24],
      [-0.22, 0.15, 0.12, 0.25],
      [0.05, 0.14, -0.24, 0.22],
    ]);
    for (let i = 0; i < 4; i++)
      m.ball(
        i % 2 ? '#ffd9e0' : '#ffe14d',
        [Math.cos(i * 1.8 + seed) * 0.28, 0.33, Math.sin(i * 1.8 + seed) * 0.26],
        0.045,
      );
  },
  lau(m, seed) {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + seed;
      const [x, z] = [Math.cos(a) * 0.05 * i, Math.sin(a) * 0.05 * i];
      const tall = 0.7 + hash(seed, i) * 0.5;
      m.tube(['#6f8a3c', '#c9c77a'], [x, tall / 2, z], [0.02, 0.012, tall], {
        sides: 4,
        turn: [Math.sin(a) * 0.16, 0, -Math.cos(a) * 0.16],
      });
      m.ball(
        '#f0dcc0',
        [x + Math.cos(a) * tall * 0.12, tall, z + Math.sin(a) * tall * 0.12],
        [0.045, 0.14, 0.045],
      );
    }
  },
};

/** One cell wide, for what nothing passes. */
export const BLOCKS: Record<BlockId, (m: Model, seed: number) => void> = {
  da(m, seed) {
    for (const [i, [x, z, r]] of (
      [
        [0, 0, 0.46],
        [0.26, 0.22, 0.26],
        [-0.28, 0.18, 0.22],
      ] as const
    ).entries())
      m.ball(
        ['#6e6a66', '#bdb6a6'],
        [x, r * 0.55, z],
        [r, r * (0.9 + hash(seed, i) * 0.4), r * 0.92],
        { flat: true, turn: [0, hash(seed, i, 1) * 3, 0.1] },
      );
    m.ball('#7d9a45', [-0.02, 0.6, 0], [0.24, 0.07, 0.22], { flat: true });
  },
  tre: (m, seed) => TREES.tre(m, seed),
  goc(m, seed) {
    m.tube(['#463529', '#7d624a'], [0, 0.28, 0], [0.42, 0.28, 0.56], { sides: 8, flat: true });
    m.tube('#c9a877', [0, 0.57, 0], [0.27, 0.27, 0.02], { sides: 8 });
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + seed;
      m.tube(
        ['#463529', '#6d5540'],
        [Math.cos(a) * 0.4, 0.09, Math.sin(a) * 0.4],
        [0.1, 0.03, 0.44],
        { sides: 5, turn: [Math.sin(a) * 1.25, 0, -Math.cos(a) * 1.25] },
      );
    }
    for (const a of [1, 2.2])
      m.ball('#e0563a', [Math.cos(a) * 0.36, 0.34, Math.sin(a) * 0.36], [0.11, 0.05, 0.11]);
  },
  nui(m, seed) {
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + seed;
      const tall = 1.1 + hash(seed, i) * 0.9;
      m.tube(
        ['#5e5560', '#b3a3a0'],
        [Math.cos(a) * 0.17, tall * 0.42, Math.sin(a) * 0.17],
        [0.36, 0.05 + hash(seed, i, 4) * 0.08, tall],
        { sides: 5, flat: true, turn: [0.08, a, 0.06] },
      );
    }
  },
};
