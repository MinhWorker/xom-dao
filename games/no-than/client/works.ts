/** What the player builds and shoots with, sculpted in code: weapons look along +x, feet at 0. */
import type { ArmId, BuildId } from '../server/game/content.js';
import { hash, type Joint, Model, type Three } from './model.js';

type Pair = [string, string];
const WOOD: Pair = ['#5b3722', '#a5703f'];
const BAMBOO: Pair = ['#7f8f3a', '#cfd07a'];
const THATCH: Pair = ['#8a6128', '#e6bd62'];
const BRONZE: Pair = ['#7a4a1c', '#f0b94e'];
const VERDIGRIS: Pair = ['#24594f', '#5fb59a'];
const CLAY: Pair = ['#8c3f22', '#d9793f'];
const STONE: Pair = ['#6a6f78', '#b9bfc4'];
const SIDES = [-1, 1] as const;
/** Turns with a shot: `bite` of a pose is how far. */
const kick = (at: Three, by: number, axis: 'x' | 'y' | 'z' = 'z'): Joint => ({
  ...{ at, axis, by },
  drive: 'bite',
});

/** A roof whose ridge bows like a boat, as the houses on the bronze drums have. */
export function boatRoof(
  m: Model,
  at: Three,
  long: number,
  wide: number,
  tall: number,
  color: Pair = THATCH,
) {
  const [x, y, z] = at;
  const steps = 8;
  for (let i = 0; i < steps; i++) {
    const edge = (n: number) => {
      const t = (n / steps) * 2 - 1;
      return {
        u: t * long,
        ridge: y + tall + t * t * tall * 0.75,
        eave: y + t * t * tall * 0.12,
        out: 1 + t * t * 0.18,
      };
    };
    const [a, b] = [edge(i), edge(i + 1)];
    for (const s of SIDES)
      m.sheet(color, [
        [x + a.u * 0.86, a.eave, z + wide * s],
        [x + b.u * 0.86, b.eave, z + wide * s],
        [x + b.u * b.out, b.ridge, z],
        [x + a.u * a.out, a.ridge, z],
      ]);
  }
  for (const s of SIDES)
    m.tube(BRONZE, [x + s * long * 1.2, y + tall * 1.95, z], [0.05, 0, 0.2], {
      sides: 5,
      turn: [0, 0, -0.5 * s],
    });
}

function choi(m: Model) {
  for (const sx of SIDES)
    for (const sz of SIDES)
      m.tube(BAMBOO, [0.24 * sx, 0.36, 0.24 * sz], [0.04, 0.035, 0.74], {
        sides: 6,
        turn: [-0.09 * sz, 0, 0.09 * sx],
      });
  m.box(WOOD, [0, 0.72, 0], [0.66, 0.07, 0.66]);
  for (const s of SIDES) {
    m.box(BAMBOO, [0, 0.86, 0.31 * s], [0.62, 0.05, 0.04]);
    for (const x of [-0.27, 0.27])
      m.tube(BAMBOO, [x, 1.0, 0.28 * s], [0.025, 0.025, 0.56], { sides: 5 });
  }
  boatRoof(m, [0, 1.25, 0], 0.44, 0.42, 0.24);
}
/** The archer turns apart from the hut. */
function archer(m: Model) {
  m.ball(['#8c2f22', '#c84a2f'], [0, 0.88, 0], [0.1, 0.14, 0.1]);
  m.ball('#d99b6c', [0.02, 1.06, 0], 0.075);
  m.tube(BRONZE, [0, 1.13, 0], [0.09, 0.02, 0.08], { sides: 8 });
  m.group({ joint: kick([0, 0.95, 0], 0.25) }, () => {
    m.add(bow(0.22), BRONZE, { at: [0.2, 0.95, 0], turn: [Math.PI / 2, 0, 0] });
    m.box('#fff0c4', [0.16, 0.95, 0], [0.34, 0.015, 0.015]);
  });
}

/** The arc of a bow in the xy plane, its belly to +x. */
function bow(r: number) {
  const inner = new Model();
  const steps = 9;
  for (let i = 0; i < steps; i++) {
    const a = ((i + 0.5) / steps - 0.5) * 2.3;
    inner.rod(
      '#fff',
      [Math.cos(a) * r - r * 0.7, Math.sin(a) * r, 0],
      0.022 * (1.5 - Math.abs(a) * 0.6),
      r * 0.24,
      { turn: [0, 0, a] },
    );
  }
  const shape = inner.build();
  for (const name of ['color', 'aPivot', 'aSwing', 'aExtra']) shape.deleteAttribute(name);
  return shape;
}

function coi(m: Model) {
  m.lathe(
    STONE,
    [0, 0, 0],
    [
      [0.36, 0],
      [0.38, 0.14],
      [0.3, 0.2],
    ],
    { flat: true },
    8,
  );
  for (const s of SIDES) m.box(WOOD, [0, 0.38, 0.22 * s], [0.12, 0.44, 0.07]);
  m.tube(BRONZE, [0, 0.55, 0], [0.04, 0.04, 0.54], { turn: [Math.PI / 2, 0, 0] });
  m.group({ joint: kick([0, 0.55, 0], -1.5) }, () => {
    m.box(WOOD, [-0.12, 0.6, 0], [0.8, 0.08, 0.09], { turn: [0, 0, -0.18] });
    m.lathe(
      BRONZE,
      [-0.5, 0.66, 0],
      [
        [0.04, 0],
        [0.14, 0.05],
        [0.17, 0.12],
      ],
      {},
      10,
    );
    m.ball(STONE, [-0.5, 0.78, 0], 0.12, { flat: true });
    m.box(CLAY, [0.26, 0.46, 0], [0.16, 0.24, 0.24]);
  });
}

function be(m: Model) {
  m.lathe(
    CLAY,
    [0, 0, 0],
    [
      [0.4, 0],
      [0.42, 0.18],
      [0.3, 0.5],
      [0.2, 0.66],
      [0.24, 0.74],
    ],
    {},
    14,
  );
  for (const y of [0.16, 0.4])
    m.ring(BRONZE, [0, y, 0], y < 0.3 ? 0.42 : 0.345, 0.025, { turn: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5;
    m.ball('#ffb53d', [Math.cos(a) * 0.37, 0.25, Math.sin(a) * 0.37], [0.075, 0.09, 0.075], {
      glow: 1.4,
    });
  }
  m.ball('#ff7a2e', [0, 0.7, 0], [0.19, 0.06, 0.19], { glow: 1.6 });
  for (const s of SIDES)
    m.tube(WOOD, [-0.42, 0.32, 0.14 * s], [0.075, 0.075, 0.5], {
      joint: kick([-0.42, 0.1, 0.14 * s], 0.25),
    });
}

/** The face of a bronze drum: rings, a sun of rays and a band of birds. */
export function drumFace(m: Model, at: Three, r: number, turn: Three = [0, 0, 0]) {
  m.group({ at, turn }, () => {
    m.tube(BRONZE, [0, 0, 0], [r, r, 0.03], { sides: 24 });
    for (const k of [0.95, 0.66, 0.4])
      m.ring(VERDIGRIS, [0, 0.018, 0], r * k, r * 0.03, { turn: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      m.tube(
        '#fff0c4',
        [Math.cos(a) * r * 0.2, 0.02, Math.sin(a) * r * 0.2],
        [r * 0.055, 0, r * 0.3],
        { sides: 3, turn: [0, -a, -Math.PI / 2] },
      );
      m.box(
        '#fff0c4',
        [Math.cos(a) * r * 0.8, 0.02, Math.sin(a) * r * 0.8],
        [r * 0.1, 0.01, r * 0.2],
        { turn: [0, -a, 0] },
      );
    }
  });
}

function chieng(m: Model) {
  m.box(WOOD, [0, 0.05, 0], [0.4, 0.1, 0.9]);
  for (const s of SIDES) {
    m.tube(WOOD, [0, 0.52, 0.4 * s], [0.05, 0.045, 0.95], { sides: 7 });
    m.ball(BRONZE, [0, 1.02, 0.4 * s], 0.07);
  }
  m.box(WOOD, [0, 0.96, 0], [0.09, 0.09, 1.0]);
  m.group({ joint: kick([0, 0.94, 0], 0.5) }, () => {
    for (const s of SIDES) m.rod('#c84a2f', [0, 0.85, 0.12 * s], 0.012, 0.14);
    m.group({ at: [0, 0.52, 0], turn: [0, 0, -Math.PI / 2] }, () => {
      m.lathe(
        BRONZE,
        [0, -0.05, 0],
        [
          [0.3, 0],
          [0.31, 0.09],
          [0.15, 0.1],
        ],
        {},
        20,
      );
      drumFace(m, [0, 0.06, 0], 0.29);
      m.ball(BRONZE, [0, 0.08, 0], [0.09, 0.07, 0.09]);
    });
  });
}

export function elephant(m: Model) {
  const hide: Pair = ['#5f6675', '#a7afbd'];
  for (const [i, x] of [0.3, -0.3].entries())
    for (const s of SIDES)
      m.tube(hide, [x, 0.2, 0.19 * s], [0.1, 0.11, 0.42], {
        joint: {
          at: [x, 0.42, 0.19 * s],
          axis: 'z',
          by: 0.6,
          late: (i + (s > 0 ? 1 : 0)) * Math.PI,
        },
      });
  m.ball(hide, [0, 0.62, 0], [0.5, 0.34, 0.33]);
  m.ball(hide, [0.5, 0.74, 0], [0.25, 0.26, 0.23]);
  for (const s of SIDES) {
    m.ball(['#8a90a0', '#d8a9a4'], [0.38, 0.74, 0.28 * s], [0.05, 0.22, 0.2], {
      joint: { at: [0.38, 0.8, 0.18 * s], axis: 'y', by: 0.35 * s, drive: 'idle' },
    });
    m.tube(['#fff6d8', '#fff'], [0.76, 0.5, 0.12 * s], [0.04, 0, 0.42], {
      turn: [0.15 * s, 0, -1.15],
    });
    m.ball('#1a0f12', [0.68, 0.8, 0.15 * s], 0.03);
  }
  for (let i = 0; i < 7; i++)
    m.ball(hide, [0.72 + Math.sin(i * 0.42) * 0.16, 0.66 - i * 0.085, 0], 0.085 - i * 0.006, {
      joint: { at: [0.7, 0.7, 0], axis: 'z', by: 0.2 },
    });
  // A red cloth, a seat and a rider with a spear.
  m.ball(['#8c2f22', '#d8492f'], [-0.02, 0.7, 0], [0.32, 0.3, 0.345]);
  m.ring(BRONZE, [-0.02, 0.7, 0], 0.34, 0.02, { turn: [0, Math.PI / 2, 0] });
  m.box(WOOD, [-0.04, 1.0, 0], [0.34, 0.1, 0.3]);
  m.ball(['#24594f', '#5fb59a'], [-0.02, 1.16, 0], [0.09, 0.14, 0.1]);
  m.ball('#d99b6c', [0, 1.34, 0], 0.075);
  m.tube(BRONZE, [-0.01, 1.42, 0], [0.09, 0.015, 0.09], { sides: 8 });
  m.tube(WOOD, [0.12, 1.24, 0.13], [0.014, 0.014, 0.8], { turn: [0, 0, -1.1], sides: 5 });
  m.tube(BRONZE, [0.5, 1.43, 0.13], [0.04, 0, 0.16], { turn: [0, 0, -1.1], sides: 4 });
}

function voi(m: Model) {
  for (const sx of SIDES)
    for (const sz of SIDES)
      m.tube(WOOD, [0.36 * sx, 0.45, 0.36 * sz], [0.05, 0.045, 0.9], { sides: 6 });
  for (const s of SIDES)
    for (const y of [0.25, 0.48]) m.box(BAMBOO, [0, y, 0.37 * s], [0.78, 0.05, 0.04]);
  m.box(BAMBOO, [-0.38, 0.35, 0], [0.04, 0.06, 0.74]);
  m.ball(THATCH, [-0.1, 0.06, 0], [0.3, 0.08, 0.28], { flat: true });
  boatRoof(m, [0, 0.88, 0], 0.54, 0.54, 0.3);
}

/** Sharp stakes over one cell, leaning towards who comes. */
function chong(m: Model) {
  for (let i = 0; i < 9; i++) {
    const x = ((i % 3) - 1) * 0.31 + (hash(i, 1) - 0.5) * 0.12;
    const z = (Math.floor(i / 3) - 1) * 0.31 + (hash(i, 2) - 0.5) * 0.12;
    const tall = 0.32 + hash(i, 3) * 0.14;
    const turn: Three = [(hash(i, 4) - 0.5) * 0.35, 0, -0.32 - hash(i, 5) * 0.2];
    m.tube(['#8a6128', '#e8d79a'], [x, tall * 0.42, z], [0.04, 0, tall], { sides: 5, turn });
  }
}

/** Reeds and pebbles on the lip of a trench of oil. */
function dau(m: Model) {
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + hash(i, 9) * 0.6;
    m.ball(CLAY, [Math.cos(a) * 0.43, 0.02, Math.sin(a) * 0.43], [0.08, 0.05, 0.07], {
      flat: true,
    });
  }
}

const nothing = () => {};
export const WORKS: Record<BuildId, (m: Model) => void> = {
  ...{ choi, coi, be, chieng, voi, chong, dau },
  ...{ luy: nothing, hao: nothing, go: nothing },
};

/** The player's weapons, larger than all others; they turn on their platform. */
export const MAIN: Record<ArmId, (m: Model) => void> = {
  no(m) {
    m.box(WOOD, [0.05, 0.34, 0], [1.5, 0.14, 0.18]);
    m.box(BRONZE, [0.05, 0.425, 0], [1.46, 0.035, 0.07]);
    // The turtle's claw is the trigger.
    m.ball(VERDIGRIS, [-0.5, 0.5, 0], [0.2, 0.12, 0.17]);
    m.ball('#ffe14d', [-0.5, 0.58, 0], [0.09, 0.05, 0.08], { glow: 1.2 });
    for (const s of SIDES) {
      m.group({ joint: kick([0.62, 0.36, 0.05 * s], 0.28 * s, 'y') }, () => {
        // The limb bends back towards the string.
        const bend = (k: number): [number, number] => [0.7 - k * k * 0.46, (0.06 + k * 0.98) * s];
        for (let i = 0; i < 5; i++) {
          const [a, b] = [bend(i / 5), bend((i + 1) / 5)];
          const thick = 0.085 - i * 0.011;
          m.rod(
            i % 2 ? '#e0a044' : BRONZE,
            [(a[0] + b[0]) / 2, 0.37, (a[1] + b[1]) / 2],
            thick,
            0.26,
            {
              turn: [0, Math.atan2(a[1] - b[1], b[0] - a[0]), -Math.PI / 2],
            },
          );
        }
        const [x, z] = bend(1);
        m.ball('#ffe9b0', [x, 0.37, z], [0.09, 0.07, 0.07]);
        const nock = -0.3;
        m.rod('#fff6d8', [(x + nock) / 2, 0.45, z / 2], 0.014, Math.hypot(x - nock, z), {
          turn: [0, Math.atan2(z, nock - x), -Math.PI / 2],
        });
      });
    }
    m.box(BRONZE, [0.68, 0.37, 0], [0.16, 0.2, 0.3]);
    for (const z of [-0.07, 0, 0.07])
      m.tube(['#d8dfe0', '#fff6d8'], [0.72, 0.47, z], [0.022, 0, 0.32], {
        sides: 4,
        turn: [0, 0, -Math.PI / 2],
      });
    m.tube(WOOD, [0, 0.14, 0], [0.24, 0.12, 0.3], { sides: 8 });
  },
  da(m) {
    for (const s of SIDES) {
      m.box(WOOD, [0, 0.12, 0.32 * s], [1.3, 0.13, 0.12]);
      m.box(WOOD, [0.1, 0.5, 0.32 * s], [0.12, 0.76, 0.1], { turn: [0, 0, 0.18] });
      m.tube(BRONZE, [-0.4, 0.14, 0.42 * s], [0.17, 0.17, 0.07], {
        turn: [Math.PI / 2, 0, 0],
        sides: 12,
      });
      m.tube(BRONZE, [0.44, 0.14, 0.42 * s], [0.17, 0.17, 0.07], {
        turn: [Math.PI / 2, 0, 0],
        sides: 12,
      });
    }
    m.tube(BRONZE, [0.06, 0.8, 0], [0.05, 0.05, 0.76], { turn: [Math.PI / 2, 0, 0] });
    m.group({ joint: kick([0.06, 0.8, 0], -1.7) }, () => {
      m.box(WOOD, [-0.26, 0.68, 0], [1.1, 0.09, 0.1], { turn: [0, 0, 0.35] });
      m.lathe(
        BRONZE,
        [-0.75, 0.52, 0],
        [
          [0.05, 0],
          [0.2, 0.06],
          [0.24, 0.17],
        ],
        {},
        12,
      );
      m.ball(STONE, [-0.75, 0.7, 0], 0.17, { flat: true });
      m.box(CLAY, [0.36, 0.72, 0], [0.24, 0.36, 0.34]);
    });
  },
  lua(m) {
    m.tube(WOOD, [0, 0.16, 0], [0.28, 0.14, 0.32], { sides: 8 });
    m.group({ joint: kick([0, 0.4, 0], 0.05) }, () => {
      m.tube(BRONZE, [0.1, 0.44, 0], [0.13, 0.17, 1.0], { turn: [0, 0, -Math.PI / 2], sides: 12 });
      for (const x of [-0.25, 0.05, 0.35])
        m.ring(VERDIGRIS, [x, 0.44, 0], 0.165, 0.03, { turn: [0, Math.PI / 2, 0] });
      m.ball(CLAY, [-0.52, 0.46, 0], [0.24, 0.23, 0.23]);
      // A tiger's head at the mouth.
      m.ball(['#c8622a', '#ffb53d'], [0.62, 0.5, 0], [0.2, 0.2, 0.22]);
      m.ball('#ff7a2e', [0.8, 0.44, 0], [0.06, 0.09, 0.11], { glow: 1.6 });
      for (const s of SIDES) {
        m.ball(['#c8622a', '#ffb53d'], [0.54, 0.7, 0.13 * s], [0.04, 0.08, 0.07]);
        m.ball('#fff6d8', [0.77, 0.6, 0.09 * s], 0.04, { glow: 0.8 });
        m.tube('#fff', [0.83, 0.53, 0.06 * s], [0.02, 0, 0.09], {
          sides: 4,
          turn: [Math.PI, 0, 0],
        });
        for (const i of [0, 1])
          m.box('#3a1c14', [0.56 - i * 0.08, 0.62, 0.16 * s], [0.03, 0.12, 0.06]);
      }
    });
  },
  set(m) {
    for (const s of SIDES) {
      m.box(WOOD, [0, 0.3, 0.52 * s], [0.12, 0.6, 0.1]);
      m.box(WOOD, [0, 0.06, 0.52 * s], [0.6, 0.12, 0.12]);
    }
    m.group({ at: [0, 0.56, 0], turn: [0, 0, -0.55], joint: kick([0, 0.56, 0], 0.16) }, () => {
      m.lathe(
        VERDIGRIS,
        [0, -0.36, 0],
        [
          [0.36, 0],
          [0.3, 0.18],
          [0.31, 0.34],
          [0.43, 0.46],
          [0.42, 0.6],
        ],
        {},
        22,
      );
      drumFace(m, [0, 0.25, 0], 0.43);
      m.ball('#bfe9ff', [0, 0.27, 0], [0.08, 0.03, 0.08], { glow: 1.6 });
    });
  },
};

export const shapeOf = (make: (m: Model) => void) => {
  const model = new Model();
  make(model);
  return model.build();
};
export const archerShape = () => shapeOf(archer);
