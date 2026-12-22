/** The garden's things, built from primitives in code and merged so each is one draw call. */
import {
  BoxGeometry,
  type BufferGeometry,
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  IcosahedronGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import { type BombKind, COLS, type ItemKind, ROWS } from '../server/game/model.js';
import { flower } from './buddies.js';
import { ball, darker, lighter, Model, quirk, type Three } from './model.js';

const HALF_W = COLS / 2;
const HALF_H = ROWS / 2;

const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
const drum = (top: number, bottom: number, h: number, sides = 14) =>
  new CylinderGeometry(top, bottom, h, sides);
const lump = (r: number, detail = 1) => new IcosahedronGeometry(r, detail);
/** A square block that narrows from `wide` to `top`. */
const taper = (wide: number, top: number, h: number) =>
  new CylinderGeometry(top / Math.SQRT2, wide / Math.SQRT2, h, 4, 1).rotateY(Math.PI / 4);

/** The ways the camera and the sun look at what never turns; the camera only ever slides and closes in. */
const SEEN: readonly Three[] = [
  [0, 1, 0.15],
  [0, 0.55, 1],
  [-1, 0.9, 0.7],
  [1, 0.9, 0.7],
  [-0.7, 1, 0.1],
  [0.7, 1, 0.1],
  [-7, 11, 6],
];

const WOOD = { board: '#c98a48', beam: '#e9b46e', gap: '#865024' };
export const SPLINTERS = ['#c98a48', '#e9b46e', '#a2662f', '#f3cb8e'];

/** A wooden crate a cell wide: boards in a frame, crossed on its lid and its front. */
export function crateModel() {
  const m = new Model();
  const tall = 0.74;
  m.add(box(0.78, tall - 0.04, 0.78), WOOD.gap, { at: [0, tall / 2, 0] });
  for (const i of [-1, 0, 1]) {
    m.add(box(0.215, 0.03, 0.8), WOOD.board, { at: [i * 0.235, tall - 0.02, 0] });
    for (const side of [-1, 1]) {
      m.add(box(0.8, 0.19, 0.03), WOOD.board, { at: [0, tall / 2 + i * 0.215, side * 0.39] });
      m.add(box(0.03, 0.19, 0.8), WOOD.board, { at: [side * 0.39, tall / 2 + i * 0.215, 0] });
    }
  }
  for (const a of [-1, 1]) {
    for (const y of [0.05, tall - 0.03]) {
      m.add(box(0.87, 0.1, 0.1), WOOD.beam, { at: [0, y, a * 0.385] });
      m.add(box(0.1, 0.1, 0.68), WOOD.beam, { at: [a * 0.385, y, 0] });
    }
    for (const b of [-1, 1])
      m.add(box(0.1, tall, 0.1), WOOD.beam, { at: [a * 0.386, tall / 2, b * 0.386] });
    m.add(box(0.94, 0.03, 0.085), WOOD.beam, {
      at: [0, tall + 0.005, 0],
      turn: [0, (a * Math.PI) / 4, 0],
    });
  }
  m.add(box(0.9, 0.085, 0.03), WOOD.beam, { at: [0, tall / 2, 0.415], turn: [0, 0, 0.72] });
  return m.build(0.4);
}

export const FRUIT = ['#ff8a2a', '#ffb43a', '#e8452f', '#f7d046', '#7fbf4a'];

/** A bamboo basket heaped with fruit. */
export function basketModel() {
  const m = new Model();
  m.add(drum(0.4, 0.31, 0.5, 16), '#a87a35', { at: [0, 0.26, 0] });
  for (let row = 0; row < 4; row++) {
    const y = 0.07 + row * 0.125;
    const r = 0.325 + row * 0.027;
    for (let i = 0; i < 16; i++) {
      if ((i + row) % 2) continue;
      const a = ((i + 0.5) / 16) * Math.PI * 2;
      if (Math.sin(a) < -0.75) continue;
      m.add(box(0.13, 0.105, 0.035), row % 2 ? '#e3bd68' : '#d3a84e', {
        at: [Math.cos(a) * r, y, Math.sin(a) * r],
        turn: [0, Math.PI / 2 - a, 0],
      });
    }
  }
  m.add(new TorusGeometry(0.41, 0.045, 6, 20), '#efcf82', {
    at: [0, 0.52, 0],
    turn: [Math.PI / 2, 0, 0],
  });
  m.add(drum(0.38, 0.38, 0.03, 16), '#7a5424', { at: [0, 0.5, 0] });
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const far = i < 2 ? 0.05 + i * 0.1 : 0.25;
    const at: Three = [Math.cos(a) * far, i < 2 ? 0.68 : 0.57, Math.sin(a) * far];
    m.add(
      new SphereGeometry(0.135, 9, 5, 0, Math.PI * 2, 0, 1.9),
      FRUIT[i % FRUIT.length] as string,
      { at },
    );
    m.add(box(0.02, 0.05, 0.02), '#5a7a2c', { at: [at[0], at[1] + 0.14, at[2]] });
  }
  return m.build(0.4);
}

export const LATERITE = ['#c0693a', '#9a4a28', '#d98a52', '#7d3a20'];

/** A block of laterite ("đá ong"), pocked like a honeycomb. */
export function stoneModel() {
  const m = new Model()
    .add(box(0.95, 0.76, 0.95), '#b8622f', { at: [0, 0.38, 0] })
    .add(taper(0.95, 0.86, 0.1), '#d0793f', { at: [0, 0.81, 0], flat: true });
  for (let i = 0; i < 15; i++) {
    const [u, v] = [(quirk(i, 1) - 0.5) * 0.7, (quirk(i, 2) - 0.5) * 0.7];
    m.add(drum(0.045 + quirk(i, 3) * 0.045, 0.05, 0.012, 7), '#8a4320', { at: [u, 0.861, v] });
  }
  for (let i = 0; i < 12; i++) {
    const [u, v] = [(quirk(i, 4) - 0.5) * 0.76, 0.1 + quirk(i, 5) * 0.56];
    m.add(drum(0.04 + quirk(i, 6) * 0.045, 0.05, 0.012, 7), '#7d3a1b', {
      at: [u, v, 0.476],
      turn: [Math.PI / 2, 0, 0],
    });
  }
  return m.build(0.35);
}

const PETALS = ['#ff8fb4', '#ffffff', '#ffd23d', '#ff7a5a', '#c79bf2'];

/** A stone pillar with moss and a few flowers grown over its top; each `n` differs. */
function pillar(m: Model, x: number, z: number, n: number) {
  const tone = 0.95 + quirk(n, 1) * 0.1;
  const one = new Model()
    .add(taper(0.98, 0.94, 0.13), '#8f9187', { at: [0, 0.065, 0], flat: true })
    .add(box(0.8, 0.62, 0.8), '#7d8078', { at: [0, 0.42, 0] })
    .add(box(0.86, 0.25, 0.86), '#b6b8aa', { at: [0, 0.27, 0] })
    .add(box(0.86, 0.25, 0.86), '#bfc1b2', { at: [0, 0.55, 0] })
    .add(taper(0.96, 0.96, 0.13), '#d5d6c6', { at: [0, 0.745, 0], flat: true })
    .add(taper(0.95, 0.83, 0.05), '#e3e3d3', { at: [0, 0.835, 0], flat: true })
    .add(taper(0.8, 0.7, 0.07), '#6fae46', { at: [0, 0.88, 0], flat: true });
  for (let i = 0; i < 6; i++) {
    const [u, v] = [(quirk(n * 7 + i, 2) - 0.5) * 0.56, (quirk(n * 7 + i, 3) - 0.5) * 0.56];
    const size = 0.1 + quirk(n * 7 + i, 4) * 0.075;
    one.add(lump(size), ['#7fbf4f', '#90cd5c', '#67a843'][i % 3] as string, {
      at: [u, 0.91, v],
      scale: [1.15, 0.6, 1.15],
      flat: true,
    });
  }
  // Moss that has crept over the edge.
  one.add(lump(0.12), '#74b349', {
    at: [(quirk(n, 8) - 0.5) * 0.6, 0.8, 0.44],
    scale: [1.5, 1, 0.35],
    flat: true,
  });
  for (let i = 0; i < 1 + (n % 3); i++) {
    const petal = PETALS[Math.floor(quirk(n + i, 5) * PETALS.length)] as string;
    flower(
      one,
      [(quirk(n + i * 3, 6) - 0.5) * 0.5, 0.86, (quirk(n + i * 3, 7) - 0.5) * 0.5],
      petal,
      1.1,
    );
  }
  m.put(one.build(0.42), { at: [x, 0, z] }, tone);
}

/** A cell's length of brick wall under a roof of tiles. */
function wallModel(n: number) {
  const m = new Model().add(box(1, 0.4, 0.46), '#7a3524', { at: [0, 0.02, 0] });
  for (const [row, shift] of [
    [0, 0],
    [1, 0.25],
  ] as const) {
    for (let i = 0; i < 2; i++) {
      const at = -0.25 + i * 0.5 + (shift ? shift - 0.25 : 0);
      m.add(box(0.47, 0.15, 0.5), quirk(n * 3 + i, row) < 0.5 ? '#c5674a' : '#b65a3f', {
        at: [at, -0.06 + row * 0.17, 0],
      });
    }
  }
  m.add(box(1, 0.06, 0.66), '#7d3b2a', { at: [0, 0.23, 0] });
  for (const side of [-1, 1]) {
    m.add(box(1, 0.05, 0.36), '#8a4230', { at: [0, 0.3, side * 0.17], turn: [side * 0.42, 0, 0] });
    for (let i = 0; i < 4; i++)
      m.add(drum(0.075, 0.075, 0.38, 8), i % 2 ? '#a9543c' : '#b8604a', {
        at: [-0.375 + i * 0.25, 0.315, side * 0.17],
        turn: [Math.PI / 2 + side * 0.42, 0, 0],
      });
  }
  m.add(new CapsuleGeometry(0.075, 0.86, 3, 8), '#c97055', {
    at: [0, 0.42, 0],
    turn: [0, 0, Math.PI / 2],
  });
  return m.build(0.3, 0.25);
}

/** A corner post with a glazed pot of flowers on it. */
function cornerModel(n: number) {
  const m = new Model()
    .add(taper(0.86, 0.82, 0.62), '#b65a3f', { at: [0, 0.18, 0], flat: true })
    .add(taper(0.98, 0.94, 0.1), '#e6ddc6', { at: [0, 0.52, 0], flat: true })
    .add(drum(0.33, 0.21, 0.3), '#2f8f8a', { at: [0, 0.71, 0] })
    .add(new TorusGeometry(0.325, 0.045, 7, 18), '#46b0a6', {
      at: [0, 0.86, 0],
      turn: [Math.PI / 2, 0, 0],
    });
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    const far = i ? 0.2 : 0;
    m.add(lump(0.19), i % 2 ? '#5fa643' : '#74bd50', {
      at: [Math.cos(a) * far, i ? 1 : 1.14, Math.sin(a) * far],
      flat: true,
    });
  }
  const petal = PETALS[n % PETALS.length] as string;
  for (let i = 0; i < 8; i++) {
    const a = i * 0.9 + n;
    const far = 0.1 + quirk(i + n, 4) * 0.2;
    m.add(ball(0.055), i % 3 ? petal : lighter(petal, 0.1), {
      at: [Math.cos(a) * far, 1.24 - far * 0.65, Math.sin(a) * far],
    });
  }
  return m.build(0.3);
}

const LEAVES = ['#5da040', '#6fb54c', '#4e8f3a'];

function bush(m: Model, x: number, z: number, size: number, petal?: string) {
  for (const [dx, dz, s, c] of [
    [0, 0, 1, 0],
    [0.42, 0.14, 0.74, 1],
    [-0.38, 0.2, 0.68, 2],
    [0.06, 0.36, 0.6, 1],
  ] as const)
    m.add(lump(0.5), LEAVES[c] as string, {
      at: [x + dx * size, -0.12 + s * 0.16 * size, z + dz * size],
      scale: [s * size, s * size * 0.82, s * size],
      flat: true,
    });
  if (!petal) return;
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4 + x;
    const far = (0.12 + quirk(i + x, 2) * 0.38) * size;
    m.add(ball(0.065), i % 4 ? petal : '#ffffff', {
      at: [x + Math.cos(a) * far, 0.42 * size - far * 0.4, z + 0.12 + Math.sin(a) * far * 0.8],
    });
  }
}

/** A clump of bamboo, its leaves in sprays. */
function bamboo(m: Model, x: number, z: number, count: number) {
  for (let i = 0; i < count; i++) {
    const [dx, dz] = [(quirk(i + x, 1) - 0.5) * 1.3, (quirk(i + x, 2) - 0.5) * 0.9];
    const lean = (quirk(i + x, 3) - 0.5) * 0.3;
    const tall = 1.7 + quirk(i + x, 4) * 0.9;
    const green = i % 2 ? '#8fbf4d' : '#a5cc5c';
    for (let k = 0; k < 5; k++) {
      const y = (k + 0.5) * (tall / 5);
      m.add(drum(0.055, 0.06, tall / 5 - 0.025, 7), green, {
        at: [x + dx - lean * y, y - 0.3, z + dz],
        turn: [0, 0, lean],
      });
    }
    for (let k = 0; k < 6; k++) {
      const a = k * 1.05 + i;
      const y = tall * (0.62 + (k % 3) * 0.19) - 0.3;
      m.add(new ConeGeometry(0.07, 0.52, 4), LEAVES[k % 3] as string, {
        at: [x + dx - lean * y + Math.cos(a) * 0.24, y, z + dz + Math.sin(a) * 0.24],
        turn: [Math.sin(a) * 1.75, 0, -Math.cos(a) * 1.75],
        scale: [1, 1, 0.35],
      });
    }
  }
}

/** A banana plant: a thick stem and broad drooping leaves. */
function banana(m: Model, x: number, z: number, size: number) {
  m.add(drum(0.1, 0.17, 1.1, 9), '#a9c069', { at: [x, 0.25 * size, z], scale: size });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const green = ['#7cc04e', '#6bb145', '#8fcf5b'][i % 3] as string;
    for (const [far, y, tilt, long] of [
      [0.34, 1.0, 0.35, 0.62],
      [0.8, 0.94, -0.45, 0.56],
    ] as const) {
      m.add(new SphereGeometry(0.5, 8, 5), far > 0.5 ? darker(green, 0.04) : green, {
        at: [x + c * far * size, y * size, z + s * far * size],
        turn: [0, -a, tilt],
        scale: [long * size, 0.05, 0.36 * size],
      });
    }
  }
}

/** A clay water jar. */
function jar(m: Model, x: number, z: number, size: number, water: boolean) {
  const clay = '#9c5a38';
  m.add(drum(0.4, 0.26, 0.3), clay, { at: [x, 0.0, z], scale: size })
    .add(drum(0.34, 0.4, 0.26), lighter(clay, 0.05), { at: [x, 0.28 * size, z], scale: size })
    .add(new TorusGeometry(0.33, 0.05, 7, 18), lighter(clay, 0.12), {
      at: [x, 0.42 * size, z],
      turn: [Math.PI / 2, 0, 0],
      scale: size,
    })
    .add(drum(0.31, 0.31, 0.02), water ? '#6cc3e0' : '#4a2a1c', {
      at: [x, 0.42 * size, z],
      scale: size,
    });
  if (!water) return;
  m.add(drum(0.13, 0.13, 0.02, 9), '#5faa48', { at: [x - 0.1, 0.44 * size, z + 0.06] });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    m.add(ball(0.055), '#ff9cc0', {
      at: [x + 0.1 + Math.cos(a) * 0.055, 0.5 * size, z - 0.04 + Math.sin(a) * 0.055],
      scale: [1, 1.3, 1],
    });
  }
}

/** Toys left out on the grass: blocks, a striped ball, a spinning top. */
function toys(m: Model) {
  const block = (x: number, y: number, z: number, turn: number, color: string) => {
    m.add(box(0.6, 0.6, 0.6), color, { at: [x, y, z], turn: [0, turn, 0] });
    m.add(box(0.44, 0.02, 0.44), lighter(color, 0.16), {
      at: [x, y + 0.305, z],
      turn: [0, turn, 0],
    });
    m.add(box(0.44, 0.44, 0.02), lighter(color, 0.16), {
      at: [x + Math.sin(turn) * 0.302, y, z + Math.cos(turn) * 0.302],
      turn: [0, turn, 0],
    });
  };
  const [bx, bz] = [-HALF_W - 2.5, HALF_H - 2.6];
  block(bx, 0, bz, 0.35, '#e2574c');
  block(bx + 0.72, 0, bz + 0.2, -0.2, '#3f9ad6');
  block(bx + 0.34, 0.6, bz + 0.08, 0.1, '#f4bf3a');

  const [sx, sz] = [HALF_W + 2.3, -HALF_H + 3.7];
  for (let i = 0; i < 6; i++) {
    const wedge = new SphereGeometry(0.44, 4, 12, (i / 6) * Math.PI * 2, Math.PI / 3);
    m.add(wedge, ['#ffffff', '#ee5a4a', '#ffffff', '#f7c53c', '#ffffff', '#3f9ad6'][i] as string, {
      at: [sx, 0.14, sz],
      turn: [0.5, 0, 0.35],
    });
  }

  const [tx, tz] = [HALF_W + 1.75, HALF_H - 2.4];
  m.add(new ConeGeometry(0.34, 0.42, 16), '#d9503c', {
    at: [tx, 0.0, tz],
    turn: [Math.PI + 0.35, 0, 0.3],
  })
    .add(drum(0.34, 0.34, 0.09, 16), '#ffd66a', {
      at: [tx + 0.07, 0.24, tz + 0.08],
      turn: [0.35, 0, -0.3],
    })
    .add(drum(0.045, 0.045, 0.24, 7), '#e9b46e', {
      at: [tx + 0.12, 0.4, tz + 0.14],
      turn: [0.35, 0, -0.3],
    });
}

/** A small pond with lily pads and a lotus. */
function pond(m: Model, x: number, z: number) {
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * Math.PI * 2;
    m.add(lump(0.24, 0), i % 2 ? '#b9bcb0' : '#a3a69b', {
      at: [x + Math.cos(a) * 1.18, -0.26, z + Math.sin(a) * 0.82],
      scale: [1.1, 0.7, 0.9],
      flat: true,
    });
  }
  m.add(new CylinderGeometry(1, 1, 0.02, 24), '#5fbfe0', {
    at: [x, -0.24, z],
    scale: [1.12, 1, 0.78],
  });
  m.add(new CylinderGeometry(0.7, 0.7, 0.02, 20), '#7fd4ee', {
    at: [x - 0.15, -0.235, z - 0.1],
    scale: [1.05, 1, 0.7],
  });
  for (const [dx, dz, r] of [
    [0.45, 0.2, 0.22],
    [-0.4, 0.32, 0.18],
    [0.12, -0.35, 0.16],
  ] as const)
    m.add(new CylinderGeometry(r, r, 0.025, 12, 1, false, 0.4, 5.6), '#66b04c', {
      at: [x + dx, -0.215, z + dz],
    });
  for (let i = 0; i < 10; i++) {
    const a = i * 1.256;
    const far = i < 5 ? 0.12 : 0.055;
    m.add(ball(0.075), i < 5 ? '#ff8fb8' : '#ffc4d8', {
      at: [x + 0.45 + Math.cos(a) * far, i < 5 ? -0.16 : -0.1, z + 0.2 + Math.sin(a) * far],
      scale: [0.8, 1.3, 0.8],
    });
  }
}

/** Where the pinwheels stand, and how high their wheels turn. */
export const PINWHEELS: readonly Three[] = [
  [-HALF_W - 1.5, 1.02, HALF_H - 4.0],
  [HALF_W + 1.45, 1.02, -HALF_H + 1.2],
  [HALF_W + 1.9, 0.92, HALF_H - 0.7],
];

/** Everything that never moves, as one mesh: wall, pillars, and the garden round them. */
export function gardenModel() {
  const m = new Model();
  toys(m);
  pond(m, HALF_W + 3.6, HALF_H - 3.9);
  bamboo(m, -HALF_W - 2.6, -HALF_H + 0.9, 7);
  bamboo(m, -HALF_W + 2.4, -HALF_H - 2.4, 4);
  banana(m, HALF_W + 3.1, -HALF_H + 0.5, 1.25);
  banana(m, HALF_W - 2.6, -HALF_H - 2.1, 1);
  jar(m, -HALF_W - 1.6, -HALF_H + 3.1, 1, true);
  jar(m, -HALF_W - 2.45, -HALF_H + 3.7, 0.8, false);
  for (const [x, z, size, petal] of [
    [-HALF_W - 1.7, HALF_H - 0.4, 1.1, 0],
    [-HALF_W - 3.9, HALF_H - 1.6, 1.4, 4],
    [-HALF_W - 4.6, -0.6, 1.3, 2],
    [HALF_W + 3.4, HALF_H - 0.9, 1.25, 3],
    [HALF_W + 4.9, 0.2, 1.4, 1],
    [HALF_W + 4.9, -HALF_H + 2.2, 1.2, 0],
    [-1.4, -HALF_H - 1.7, 1.05, 0],
    [1.0, -HALF_H - 1.9, 1.15, 2],
    [-HALF_W - 0.2, -HALF_H - 1.9, 1.2, 3],
    [HALF_W + 0.7, -HALF_H - 1.7, 1.1, 4],
    [-HALF_W - 5.6, -HALF_H + 1.4, 1.5, 1],
    [-HALF_W + 1.4, HALF_H + 1.9, 0.95, 2],
    [0.8, HALF_H + 2.2, 1, 0],
    [HALF_W - 1.2, HALF_H + 1.9, 1, 4],
  ] as const)
    bush(m, x, z, size, PETALS[petal]);
  for (let i = 0; i < 46; i++) {
    const side = i % 4;
    const along = quirk(i, 1) * 2 - 1;
    const out = 0.95 + quirk(i, 2) * 4.2;
    const x = side < 2 ? (side ? 1 : -1) * (HALF_W + out) : along * (HALF_W + 1);
    const z = side < 2 ? along * (HALF_H + 1) : (side === 2 ? 1 : -1) * (HALF_H + out * 0.6);
    flower(m, [x, -0.31, z], PETALS[i % PETALS.length] as string, 1.3);
  }
  for (const [x, y, z] of PINWHEELS)
    m.add(drum(0.03, 0.035, y + 0.31, 6), '#e9c98a', { at: [x, (y - 0.31) / 2, z - 0.05] });

  let n = 0;
  for (let x = 0; x < COLS; x++)
    for (const side of [-1, 1])
      m.put(wallModel(n++), { at: [x + 0.5 - HALF_W, 0, side * (HALF_H + 0.34)] });
  for (let y = 0; y < ROWS; y++)
    for (const side of [-1, 1])
      m.put(wallModel(n++), {
        at: [side * (HALF_W + 0.34), 0, y + 0.5 - HALF_H],
        turn: [0, Math.PI / 2, 0],
      });
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      m.put(cornerModel(n++), { at: [x * (HALF_W + 0.36), 0, z * (HALF_H + 0.36)] });
  for (let y = 1; y < ROWS; y += 2)
    for (let x = 1; x < COLS; x += 2) pillar(m, x + 0.5 - HALF_W, y + 0.5 - HALF_H, y * COLS + x);
  return m.shed(SEEN).build();
}

/** A pinwheel's four sails, facing +z. */
export function pinwheelModel() {
  const m = new Model();
  const colors = ['#ee5a4a', '#f7c53c', '#3f9ad6', '#5fbf5a'];
  for (let i = 0; i < 4; i++) {
    const sail = new Shape();
    sail.moveTo(0, 0);
    sail.lineTo(0.44, 0.06);
    sail.quadraticCurveTo(0.42, 0.34, 0.2, 0.36);
    sail.closePath();
    const shape = new ExtrudeGeometry(sail, { depth: 0.025, bevelEnabled: false });
    m.add(shape, colors[i] as string, { turn: [0, 0, (i * Math.PI) / 2] });
  }
  return m.add(ball(0.065), '#fff6e0', { at: [0, 0, 0.03] }).build();
}

/** Half a butterfly, its hinge along z at x 0. */
export function wingModel() {
  return new Model()
    .add(new SphereGeometry(0.1, 7, 4), '#ffffff', { at: [0.09, 0, -0.04], scale: [1, 0.08, 0.85] })
    .add(new SphereGeometry(0.07, 7, 4), '#ffe9c4', { at: [0.07, 0, 0.07], scale: [1, 0.08, 0.9] })
    .build();
}

export const FUSE_PARTS = 7;
/** The points a fuse's `FUSE_PARTS` pieces lie between, from the bomb up to its tip. */
export const FUSE = Array.from({ length: FUSE_PARTS + 1 }, (_, i) => {
  const k = i / FUSE_PARTS;
  return new Vector3(Math.sin(k * 2.2) * 0.17, 0.7 + k * 0.24, k * k * 0.1);
});

/** A stretch of fuse one unit tall, laid between two points of `FUSE`. */
export const fuseModel = () => new Model().add(drum(0.03, 0.03, 1, 6), '#f4e2b8').build();

const SKINS: Record<BombKind, string> = {
  plain: '#2c3040',
  fire: '#c22d1c',
  water: '#2b7fd8',
  lightning: '#f0b91e',
  wind: '#43ad66',
};

/** A bomb of `kind`, its collar in its owner's colour. */
export function bombModel(kind: BombKind, color: string): BufferGeometry {
  const skin = SKINS[kind];
  const m = new Model().add(new SphereGeometry(0.34, 22, 16), skin, { at: [0, 0.35, 0] });
  const onBall = (up: number, round: number, r = 0.338): Three => [
    Math.cos(up) * Math.sin(round) * r,
    0.35 + Math.sin(up) * r,
    Math.cos(up) * Math.cos(round) * r,
  ];
  if (kind === 'plain') {
    m.add(new TorusGeometry(0.33, 0.036, 8, 28), color, {
      at: [0, 0.35, 0],
      turn: [Math.PI / 2 + 0.3, 0.2, 0],
    });
  } else if (kind === 'fire') {
    // Tongues of flame licking up its sides.
    for (let i = 0; i < 7; i++) {
      const round = (i / 7) * Math.PI * 2;
      const high = i % 2 ? 0.3 : 0.55;
      m.add(ball(0.1), '#ff7a1f', {
        at: onBall(high - 0.35, round, 0.285),
        scale: [0.85, 1.5, 0.85],
      });
      m.add(ball(0.07), '#ffc23d', {
        at: onBall(high - 0.5, round, 0.305),
        scale: [0.8, 1.4, 0.8],
      });
    }
  } else if (kind === 'water') {
    for (let i = 0; i < 12; i++) {
      const round = (i / 12) * Math.PI * 2;
      m.add(ball(0.075), i % 2 ? '#e2f7ff' : '#8fd6ff', {
        at: onBall(i % 2 ? 0.02 : 0.14, round, 0.315),
        scale: [1.2, 0.8, 1.2],
      });
    }
    for (const [up, round] of [
      [0.75, 0.5],
      [0.62, -0.7],
      [-0.4, 0.3],
    ] as const)
      m.add(ball(0.04), '#a9e2ff', { at: onBall(up, round, 0.325) });
  } else if (kind === 'lightning') {
    for (let i = 0; i < 10; i++) {
      const round = (i / 10) * Math.PI * 2;
      m.add(box(0.075, 0.24, 0.04), '#3b2a14', {
        at: onBall(0.02, round, 0.33),
        turn: [0, round, i % 2 ? 0.75 : -0.75],
      });
    }
  } else {
    for (let i = 0; i < 3; i++)
      m.add(new TorusGeometry(0.33, 0.034, 6, 20, 2.5), '#eefff0', {
        at: [0, 0.35, 0],
        turn: [Math.PI / 2 + 0.5, 0, (i / 3) * Math.PI * 2],
      });
  }
  return m
    .add(drum(0.13, 0.155, 0.07, 14), color, { at: [0, 0.68, 0] })
    .add(drum(0.09, 0.1, 0.07, 12), '#aab0c2', { at: [0, 0.73, 0] })
    .add(ball(0.075), '#ffffff', {
      at: [-0.14, 0.57, 0.18],
      scale: [1.2, 0.7, 1],
      turn: [0.6, 0, 0.5],
    })
    .build(0.32, 0.4);
}

/** A flat shape made solid, centred and facing +z. */
const slab = (shape: Shape, depth: number) =>
  new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize: 0.03,
    bevelThickness: 0.03,
    bevelSegments: 2,
    curveSegments: 10,
  }).translate(0, 0, -depth / 2);

/** What a pickup gives, about half a cell wide, facing +z. */
export function itemModel(kind: ItemKind): BufferGeometry {
  const m = new Model();
  if (kind === 'heal') {
    const s = new Shape();
    s.moveTo(0, -0.22);
    s.bezierCurveTo(-0.42, 0.05, -0.23, 0.3, 0, 0.12);
    s.bezierCurveTo(0.23, 0.3, 0.42, 0.05, 0, -0.22);
    return m
      .add(slab(s, 0.1), '#ff4f72')
      .add(ball(0.04), '#ffd3dc', { at: [-0.11, 0.09, 0.085], scale: [1.2, 0.8, 0.5] })
      .build();
  }
  if (kind === 'range') {
    const arrow = new Shape();
    arrow.moveTo(-0.045, 0.06);
    arrow.lineTo(-0.045, 0.15);
    arrow.lineTo(-0.115, 0.15);
    arrow.lineTo(0, 0.28);
    arrow.lineTo(0.115, 0.15);
    arrow.lineTo(0.045, 0.15);
    arrow.lineTo(0.045, 0.06);
    arrow.closePath();
    for (let i = 0; i < 4; i++)
      m.add(slab(arrow, 0.05), '#ff8d1f', { turn: [0, 0, (i * Math.PI) / 2] });
    return m.add(ball(0.09), '#ffe27a').build();
  }
  if (kind === 'bomb') {
    m.add(ball(0.2), '#2c3040', { at: [-0.03, -0.04, 0] })
      .add(drum(0.06, 0.07, 0.06, 10), '#aab0c2', { at: [0.045, 0.15, 0], turn: [0, 0, -0.4] })
      .add(ball(0.04), '#ffffff', { at: [-0.12, 0.05, 0.13] })
      .add(ball(0.05), '#ffb02e', { at: [0.1, 0.24, 0] });
    for (const turn of [0, Math.PI / 2])
      m.add(box(0.21, 0.075, 0.06), '#ffe04a', { at: [0.15, -0.11, 0.17], turn: [0, 0, turn] });
    return m.build();
  }
  const chevron = new Shape();
  chevron.moveTo(-0.08, 0.2);
  chevron.lineTo(0.02, 0.2);
  chevron.lineTo(0.14, 0);
  chevron.lineTo(0.02, -0.2);
  chevron.lineTo(-0.08, -0.2);
  chevron.lineTo(0.03, 0);
  chevron.closePath();
  return m
    .add(slab(chevron, 0.07), '#ffd400', { at: [0.1, 0, 0] })
    .add(slab(chevron, 0.07), '#ffef8a', { at: [-0.12, 0, 0] })
    .build();
}

/** A spike of ice one unit tall. */
export function crystalModel() {
  return new Model()
    .add(new CylinderGeometry(0.2, 0.15, 0.66, 6), '#7fcdf0', { at: [0, 0.33, 0], flat: true })
    .add(new ConeGeometry(0.2, 0.34, 6), '#f2fdff', { at: [0, 0.83, 0], flat: true })
    .build(0.35, 0.8);
}
