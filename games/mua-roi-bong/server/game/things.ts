/**
 * The household things that are held before the lamp. Sizes are in units of the wall, as large as the
 * shadow is with the thing halfway to the lamp; x is to the right, y up, z towards the lamp.
 */
import { cos, sin } from '@xomdao/solo';
import { Builder, curve, type Mesh, outline, type Point, type Vec } from './mesh.js';

export interface Thing {
  name: string;
  /** The axis it turns about to show another side: upright, or lying along the wall. */
  axis: 'x' | 'y';
  build(b: Builder): Builder;
}

const DEG = 0.017453292519943295;
const arc = (r: number, from: number, to: number, n: number, x = 0, y = 0): Point[] =>
  Array.from({ length: n + 1 }, (_, i): Point => {
    const a = (from + ((to - from) * i) / n) * DEG;
    return [x + cos(a) * r, y + sin(a) * r];
  });
const flat = (points: readonly Point[], z = 0): Vec[] => points.map(([x, y]): Vec => [x, y, z]);

/** A folded paper fan's rim, in and out pleat by pleat. */
function pleats(r: number, from: number, to: number, n: number): Point[] {
  return Array.from({ length: n + 1 }, (_, i): Point => {
    const a = (from + ((to - from) * i) / n) * DEG;
    const far = i % 2 ? r * 0.955 : r;
    return [cos(a) * far, sin(a) * far];
  });
}

export const THINGS = {
  non: {
    name: 'Nón lá',
    axis: 'x',
    build: (b) =>
      b
        .lathe(
          [
            [0, -0.5],
            [1.9, -0.72],
            [1.92, -0.66],
            [0.95, 0.12],
            [0, 0.92],
          ],
          { seg: 32 },
        )
        .wear(1)
        .lathe(
          [
            [0.93, 0.1],
            [1, 0.1],
            [0.95, 0.17],
            [0.9, 0.17],
          ],
          { seg: 32 },
        ),
  },
  bat: {
    name: 'Cái bát',
    axis: 'x',
    build: (b) =>
      b
        .lathe(
          [
            [0, -0.75],
            [0.55, -0.78],
            [0.6, -0.6],
            [1.02, -0.35],
            [1.3, 0.05],
            [1.44, 0.55],
            [1.36, 0.55],
            [1.2, 0.05],
            [0.9, -0.3],
            [0, -0.5],
          ],
          { seg: 32 },
        )
        .wear(1)
        .lathe(
          [
            [1.26, -0.06],
            [1.33, 0.02],
            [1.39, 0.2],
            [1.33, 0.22],
          ],
          { seg: 32 },
        ),
  },
  buoi: {
    name: 'Quả bưởi',
    axis: 'y',
    build: (b) =>
      b
        .ball(1.08, 1.08, 1.08, { seg: 28 })
        .wear(1)
        .tube(
          [
            [0, 1.02, 0],
            [0.04, 1.2, 0],
          ],
          0.07,
        ),
  },
  trung: {
    name: 'Quả trứng',
    axis: 'x',
    build: (b) =>
      b.lathe(
        [
          [0, -0.8],
          [0.36, -0.7],
          [0.58, -0.42],
          [0.64, -0.1],
          [0.58, 0.24],
          [0.4, 0.58],
          [0.2, 0.76],
          [0, 0.82],
        ],
        { seg: 24 },
      ),
  },
  dua: {
    name: 'Chiếc đũa',
    axis: 'x',
    build: (b) =>
      b
        .tube(
          [
            [0, -2.1, 0],
            [0, 1.2, 0],
          ],
          [0.075, 0.13],
        )
        .wear(1)
        .tube(
          [
            [0, 1.2, 0],
            [0, 2.1, 0],
          ],
          [0.13, 0.15],
        ),
  },
  muoi: {
    name: 'Cái muôi',
    axis: 'y',
    build: (b) =>
      b
        .tube(
          curve([
            [0, -0.95, 0.12],
            [0, -0.4, 0.12],
            [0, 0.8, 0.02],
            [0, 1.7, -0.12],
            [0, 2.05, 0.02],
          ]),
          0.11,
        )
        .ball(0.68, 0.6, 0.42, { y: -1.45, z: 0.32, seg: 20 }),
  },
  quat: {
    name: 'Quạt giấy',
    axis: 'y',
    build: (b) => {
      b.board([...arc(0.62, 165, 15, 10), ...pleats(2.25, 15, 165, 20)], 0.06);
      b.wear(1);
      for (let i = 0; i <= 6; i++) {
        const a = (15 + i * 25) * DEG;
        b.tube(
          [
            [cos(a) * -0.15, sin(a) * -0.15, 0.05],
            [cos(a) * 2, sin(a) * 2, 0.05],
          ],
          [0.09, 0.03],
          { seg: 5 },
        );
      }
      return b;
    },
  },
  quatmo: {
    name: 'Quạt mo',
    axis: 'y',
    build: (b) =>
      b
        .board(
          outline([
            [-0.2, -0.75],
            [-1.05, -0.35],
            [-1.3, 0.55],
            [-0.9, 1.4],
            [0, 1.68],
            [0.9, 1.4],
            [1.3, 0.55],
            [1.05, -0.35],
            [0.2, -0.75],
          ]),
          0.1,
        )
        .wear(1)
        .tube(
          [
            [0, -2, 0],
            [0, 0.9, 0.05],
          ],
          [0.15, 0.08],
        ),
  },
  liem: {
    name: 'Lưỡi liềm',
    axis: 'y',
    build: (b) =>
      b
        .board([...arc(1.68, -62, 156, 22), ...arc(1.24, 150, -62, 20, -0.2, -0.1)], 0.07)
        .wear(1)
        .tube(
          [
            [0.68, -1.32, 0],
            [0.2, -2.1, 0],
          ],
          [0.17, 0.2],
        ),
  },
  keo: {
    name: 'Cái kéo',
    axis: 'y',
    build: (b) => {
      for (const s of [-1, 1]) {
        b.wear(0).board(
          [
            [s * 0.14, -0.42],
            [-s * 0.12, -0.35],
            [-s * 0.62, 1.95],
            [-s * 0.32, 1.2],
          ],
          0.06,
          { z: s * 0.05 },
        );
        b.wear(1).tube(
          [
            [0, -0.3, s * 0.05],
            [s * 0.35, -0.95, s * 0.05],
          ],
          0.11,
        );
        b.tube(flat(arc(0.52, 0, 340, 17, s * 0.6, -1.4), s * 0.05), 0.12, { loop: true });
      }
      return b;
    },
  },
  luoc: {
    name: 'Cái lược',
    axis: 'x',
    build: (b) => {
      const teeth: Point[] = [];
      for (let i = 0; i < 9; i++) {
        const x = 1.42 - i * 0.34;
        teeth.push([x + 0.1, 0.1], [x + 0.05, -0.72], [x - 0.05, -0.72], [x - 0.1, 0.1]);
      }
      return b.board(
        [...arc(2.4, 128, 52, 12, 0, -1.68), [1.55, 0.05], ...teeth, [-1.55, 0.05]],
        0.13,
      );
    },
  },
  am: {
    name: 'Ấm trà',
    axis: 'y',
    build: (b) =>
      b
        .lathe(
          [
            [0, -0.92],
            [0.7, -0.92],
            [1.08, -0.5],
            [1.16, -0.05],
            [0.95, 0.42],
            [0.5, 0.68],
            [0.5, 0.76],
            [0.12, 0.88],
            [0.1, 0.95],
            [0.18, 1.06],
            [0.1, 1.18],
            [0, 1.2],
          ],
          { seg: 28 },
        )
        .tube(
          curve([
            [0.85, -0.4, 0],
            [1.4, -0.15, 0],
            [1.6, 0.4, 0],
            [1.95, 0.62, 0],
          ]),
          [
            0.34, 0.32, 0.3, 0.28, 0.25, 0.22, 0.2, 0.18, 0.17, 0.16, 0.15, 0.14, 0.14, 0.13, 0.13,
            0.13,
          ],
        )
        .wear(1)
        .tube(
          curve([
            [-0.95, 0.3, 0],
            [-1.6, 0.42, 0],
            [-1.78, -0.1, 0],
            [-1.45, -0.55, 0],
            [-1, -0.55, 0],
          ]),
          0.12,
        ),
  },
  dep: {
    name: 'Chiếc dép',
    axis: 'y',
    build: (b) =>
      b
        .board(
          outline([
            [-0.42, -1.55],
            [-0.52, -0.9],
            [-0.42, -0.1],
            [-0.68, 0.8],
            [-0.45, 1.55],
            [0.12, 1.72],
            [0.6, 1.3],
            [0.62, 0.5],
            [0.46, -0.2],
            [0.5, -1],
            [0.36, -1.55],
            [0, -1.7],
          ]),
          0.26,
        )
        .wear(1)
        .tube(
          curve([
            [-0.55, -0.1, 0.1],
            [-0.32, 0.55, 0.5],
            [0.05, 1.05, 0.3],
            [0.35, 0.5, 0.5],
            [0.5, -0.1, 0.1],
          ]),
          0.09,
          { seg: 6 },
        ),
  },
  chuoi: {
    name: 'Quả chuối',
    axis: 'y',
    build: (b) =>
      b
        .tube(
          flat(arc(1.75, 205, 335, 13, 0, 1.05)),
          [0.1, 0.17, 0.27, 0.35, 0.4, 0.42, 0.43, 0.43, 0.42, 0.4, 0.35, 0.27, 0.17, 0.1],
          { seg: 10 },
        )
        .wear(1)
        .tube(
          [
            [1.58, 0.33, 0],
            [1.7, 0.72, 0],
          ],
          [0.11, 0.1],
        ),
  },
  ot: {
    name: 'Quả ớt',
    axis: 'y',
    build: (b) =>
      b
        .tube(
          curve([
            [-1.25, -0.5, 0],
            [-0.5, -0.42, 0],
            [0.25, -0.05, 0],
            [0.75, 0.45, 0],
          ]),
          [
            0.02, 0.05, 0.08, 0.11, 0.14, 0.17, 0.2, 0.22, 0.24, 0.26, 0.28, 0.29, 0.3, 0.3, 0.28,
            0.2,
          ],
        )
        .wear(1)
        .tube(
          curve([
            [0.72, 0.42, 0],
            [0.95, 0.7, 0],
            [1.2, 0.8, 0],
          ]),
          [0.2, 0.16, 0.1, 0.08, 0.07, 0.07, 0.07, 0.07, 0.07, 0.07, 0.08],
          { seg: 6 },
        ),
  },
  banh: {
    name: 'Bánh chưng',
    axis: 'y',
    build: (b) => {
      const s = 1.02;
      b.board(
        [
          [-s, -s + 0.1],
          [-s + 0.1, -s],
          [s - 0.1, -s],
          [s, -s + 0.1],
          [s, s - 0.1],
          [s - 0.1, s],
          [-s + 0.1, s],
          [-s, s - 0.1],
        ],
        0.8,
      ).wear(1);
      for (const k of [-0.36, 0.36]) {
        for (const z of [-0.4, 0.4]) {
          b.tube(
            [
              [k, -s, z],
              [k, s, z],
            ],
            0.045,
            { seg: 5 },
          ).tube(
            [
              [-s, k, z],
              [s, k, z],
            ],
            0.045,
            { seg: 5 },
          );
        }
      }
      return b;
    },
  },
  chai: {
    name: 'Chai nước mắm',
    axis: 'x',
    build: (b) =>
      b
        .lathe(
          [
            [0, -1.8],
            [0.62, -1.8],
            [0.66, -1.7],
            [0.66, 0.1],
            [0.52, 0.5],
            [0.24, 0.86],
            [0.22, 1.5],
          ],
          { seg: 24 },
        )
        .wear(1)
        .lathe(
          [
            [0.27, 1.48],
            [0.27, 1.78],
            [0, 1.8],
          ],
          { seg: 20 },
        ),
  },
  vong: {
    name: 'Chiếc vòng',
    axis: 'y',
    build: (b) => b.tube(flat(arc(1.05, 0, 345, 23)), 0.15, { loop: true }),
  },
  choi: {
    name: 'Chổi đót',
    axis: 'y',
    build: (b) =>
      b
        .board(
          [
            [0.16, 0.1],
            [0.42, -0.4],
            [1.2, -1.75],
            [0.92, -1.62],
            [0.78, -1.95],
            [0.5, -1.7],
            [0.28, -2.05],
            [0, -1.75],
            [-0.28, -2.05],
            [-0.5, -1.7],
            [-0.78, -1.95],
            [-0.92, -1.62],
            [-1.2, -1.75],
            [-0.42, -0.4],
            [-0.16, 0.1],
          ],
          0.34,
        )
        .wear(1)
        .tube(
          [
            [0, -0.3, 0],
            [0, 1.95, 0],
          ],
          [0.2, 0.11],
        ),
  },
  khe: {
    name: 'Quả khế',
    axis: 'y',
    build: (b) => {
      const star = (r: number): Point[] =>
        Array.from({ length: 10 }, (_, i): Point => {
          const a = (90 + i * 36) * DEG;
          const far = i % 2 ? r * 0.46 : r;
          return [cos(a) * far, sin(a) * far];
        });
      const rows: [number, number][] = [
        [-1.45, 0.12],
        [-1.15, 0.62],
        [-0.6, 0.98],
        [0, 1.08],
        [0.6, 0.98],
        [1.15, 0.62],
        [1.45, 0.12],
      ];
      for (let i = 1; i < rows.length; i++) {
        const [z0, r0] = rows[i - 1] as [number, number];
        const [z1, r1] = rows[i] as [number, number];
        b.sleeve(star(r0), z0, star(r1), z1);
      }
      return b;
    },
  },
  pheu: {
    name: 'Cái phễu',
    axis: 'x',
    build: (b) =>
      b.lathe(
        [
          [0.14, -1.55],
          [0.2, -0.45],
          [1.18, 0.75],
          [1.22, 0.95],
          [1.12, 0.95],
          [0, -0.3],
        ],
        { seg: 26 },
      ),
  },
  moc: {
    name: 'Móc áo',
    axis: 'y',
    build: (b) =>
      b.tube(
        flat([
          [0, 0.55],
          [-1.95, -0.55],
          [-1.9, -0.72],
          [1.9, -0.72],
          [1.95, -0.55],
          [0, 0.55],
          [0, 0.85],
          ...arc(0.3, -60, 180, 8, 0, 1.12),
        ]),
        0.1,
      ),
  },
  bua: {
    name: 'Cái búa',
    axis: 'y',
    build: (b) =>
      b
        .tube(
          [
            [0, -1.9, 0],
            [0, 1.1, 0],
          ],
          [0.17, 0.13],
        )
        .wear(1)
        .board(
          [
            [-0.95, 0.72],
            [0.5, 0.72],
            [0.62, 0.62],
            [0.8, 0.62],
            [0.8, 1.42],
            [0.62, 1.42],
            [0.5, 1.32],
            [-0.3, 1.32],
            [-0.95, 0.95],
          ],
          0.5,
        ),
  },
  kep: {
    name: 'Kẹp phơi đồ',
    axis: 'y',
    build: (b) => {
      for (const s of [-1, 1]) {
        b.wear(0).board(
          [
            [s * 0.06, 1.25],
            [s * 0.02, 0.5],
            [s * 0.1, 0.1],
            [s * 0.42, -1.25],
            [s * 0.72, -1.25],
            [s * 0.46, 0.2],
            [s * 0.36, 1.25],
          ],
          0.34,
        );
      }
      return b.wear(1).tube(flat(arc(0.22, 0, 330, 11, 0, 0.15)), 0.06, { loop: true, seg: 5 });
    },
  },
  la: {
    name: 'Lá trầu',
    axis: 'y',
    build: (b) =>
      b
        .board(
          outline([
            [0, 0.72],
            [0.55, 1.05],
            [1.12, 0.72],
            [1.18, 0.05],
            [0.72, -0.8],
            [0, -1.7],
            [-0.72, -0.8],
            [-1.18, 0.05],
            [-1.12, 0.72],
            [-0.55, 1.05],
          ]),
          0.05,
        )
        .wear(1)
        .tube(
          curve([
            [0, -1.3, 0.04],
            [0, 0.7, 0.04],
            [0.12, 1.5, 0],
          ]),
          0.06,
          { seg: 5 },
        ),
  },
  toi: {
    name: 'Củ hành',
    axis: 'x',
    build: (b) =>
      b
        .lathe(
          [
            [0, -0.95],
            [0.5, -0.9],
            [0.92, -0.5],
            [0.98, -0.12],
            [0.76, 0.32],
            [0.36, 0.68],
            [0.16, 1.05],
            [0.06, 1.5],
            [0, 1.52],
          ],
          { seg: 24 },
        )
        .wear(1)
        .lathe(
          [
            [0, -1.06],
            [0.22, -1.04],
            [0.26, -0.9],
          ],
          { seg: 12 },
        ),
  },
  cole: {
    name: 'Cờ lê',
    axis: 'y',
    build: (b) =>
      b.board(
        [
          [-0.2, -1.75],
          [0.2, -1.75],
          [0.26, 0.35],
          [0.72, 0.75],
          [0.78, 1.35],
          [0.5, 1.9],
          [0.3, 1.72],
          [0.32, 1.1],
          [-0.32, 1.1],
          [-0.3, 1.72],
          [-0.5, 1.9],
          [-0.78, 1.35],
          [-0.72, 0.75],
          [-0.26, 0.35],
        ],
        0.3,
      ),
  },
  ghe: {
    name: 'Ghế đẩu',
    axis: 'y',
    build: (b) => {
      b.board(
        [
          [-1.45, 0.42],
          [1.45, 0.42],
          [1.45, 0.75],
          [-1.45, 0.75],
        ],
        1.5,
      ).wear(1);
      for (const x of [-1, 1]) {
        for (const z of [-0.5, 0.5]) {
          b.tube(
            [
              [x * 1.12, 0.45, z],
              [x * 1.32, -1, z * 1.1],
            ],
            [0.17, 0.14],
            { seg: 6 },
          );
        }
      }
      return b;
    },
  },
} satisfies Record<string, Thing>;

export type ThingId = keyof typeof THINGS;

const built = new Map<ThingId, Mesh>();
export function meshOf(id: ThingId): Mesh {
  let mesh = built.get(id);
  if (!mesh) {
    mesh = THINGS[id].build(new Builder()).mesh;
    built.set(id, mesh);
  }
  return mesh;
}
