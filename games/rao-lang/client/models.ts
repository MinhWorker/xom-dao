/** What stands in the yard, built in code from coloured shapes: animals, fences and the village. */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  IcosahedronGeometry,
  LatheGeometry,
  Matrix4,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { dice } from './art.js';

type Three = readonly [number, number, number];

/** Coloured shapes joined into one mesh. */
class Model {
  private readonly parts: BufferGeometry[] = [];

  add(
    shape: BufferGeometry,
    color: string,
    at: Three = [0, 0, 0],
    turn: Three = [0, 0, 0],
    size: Three = [1, 1, 1],
  ) {
    const g = shape.index ? shape.toNonIndexed() : shape;
    g.applyMatrix4(
      new Matrix4().compose(
        new Vector3(...at),
        new Quaternion().setFromEuler(new Euler(...turn, 'YXZ')),
        new Vector3(...size),
      ),
    );
    const { r, g: green, b } = new Color(color);
    const count = g.getAttribute('position').count;
    const paint = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) paint.set([r, green, b], i * 3);
    g.setAttribute('color', new BufferAttribute(paint, 3));
    this.parts.push(g);
    return this;
  }

  /** Puts a whole model into this one. */
  join(other: Model, at: Three, turn = 0, size = 1) {
    const place = new Matrix4().compose(
      new Vector3(...at),
      new Quaternion().setFromEuler(new Euler(0, turn, 0)),
      new Vector3(size, size, size),
    );
    for (const part of other.parts) this.parts.push(part.clone().applyMatrix4(place));
    return this;
  }

  build() {
    const out = new BufferGeometry();
    for (const name of ['position', 'normal', 'color']) {
      const arrays = this.parts.map((p) => p.getAttribute(name).array);
      const all = new Float32Array(arrays.reduce((n, a) => n + a.length, 0));
      let n = 0;
      for (const a of arrays) {
        all.set(a, n);
        n += a.length;
      }
      out.setAttribute(name, new BufferAttribute(all, 3));
    }
    for (const p of this.parts) p.dispose();
    return out;
  }
}

const ball = (r: number, detail = 18) => new SphereGeometry(r, detail, Math.round(detail * 0.7));
const stick = (top: number, bottom: number, high: number, sides = 10) =>
  new CylinderGeometry(top, bottom, high, sides);
const tube = (points: Three[], r: number, sides = 8) =>
  new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), 16, r, sides);

/** Eyes on both sides of a head. */
function eyes(m: Model, x: number, y: number, z: number, r = 0.035) {
  for (const side of [-1, 1]) {
    m.add(ball(r, 10), '#1c1614', [x * side, y, z]);
    m.add(ball(r * 0.36, 6), '#ffffff', [x * side * 1.05, y + r * 0.5, z + r * 0.72]);
  }
}

/** A scarf round the neck in the player's colour, with its knot. */
function scarf(m: Model, color: string, at: Three, r: number, tip = 0) {
  m.add(new TorusGeometry(r, 0.045, 8, 22), color, at, [Math.PI / 2 + tip, 0, 0]);
  m.add(
    new ConeGeometry(0.07, 0.16, 4),
    color,
    [at[0] + r * 0.55, at[1] - 0.09, at[2] + r * 0.8],
    [0.3, 0, 0.35],
  );
}

/** Every animal looks towards +z, stands on 0 and fits a plot. */
const MAKERS: ((color: string) => Model)[] = [
  // Gà
  (color) => {
    const m = new Model();
    m.add(ball(0.25), '#c9682c', [0, 0.33, -0.02], [-0.25, 0, 0], [0.88, 0.92, 1.16]);
    m.add(ball(0.17), '#e39a3c', [0, 0.5, 0.16], [0.2, 0, 0], [0.88, 1.35, 0.88]);
    m.add(ball(0.125), '#eeb04c', [0, 0.72, 0.2]);
    eyes(m, 0.095, 0.745, 0.27, 0.028);
    m.add(new ConeGeometry(0.045, 0.13, 8), '#f4c542', [0, 0.71, 0.36], [Math.PI / 2, 0, 0]);
    for (const [z, y, r] of [
      [0.27, 0.85, 0.05],
      [0.19, 0.885, 0.062],
      [0.11, 0.86, 0.055],
    ] as const)
      m.add(ball(r, 10), '#d3251c', [0, y, z], [0, 0, 0], [0.5, 1.25, 1]);
    m.add(ball(0.045, 8), '#d3251c', [0, 0.62, 0.32], [0, 0, 0], [0.6, 1.4, 0.7]);
    for (const side of [-1, 1])
      m.add(ball(0.17), '#8c3d1c', [0.19 * side, 0.36, -0.05], [-0.35, 0, 0], [0.4, 0.75, 1.2]);
    for (const [i, turn] of [-0.5, -0.25, 0, 0.25, 0.5].entries())
      m.add(
        tube(
          [
            [0, 0.38, -0.2],
            [turn * 0.2, 0.66 + (i % 2) * 0.05, -0.36],
            [turn * 0.42, 0.7 - Math.abs(turn) * 0.2, -0.56],
          ],
          0.05,
        ),
        i % 2 ? '#1f5a4a' : '#17343f',
      );
    for (const side of [-1, 1]) {
      m.add(stick(0.022, 0.022, 0.16, 6), '#e9b13a', [0.09 * side, 0.07, 0]);
      m.add(new BoxGeometry(0.09, 0.025, 0.14), '#e9b13a', [0.09 * side, 0.013, 0.04]);
    }
    scarf(m, color, [0, 0.57, 0.17], 0.15, -0.15);
    return m;
  },
  // Vịt
  (color) => {
    const m = new Model();
    m.add(ball(0.28), '#fbf3df', [0, 0.27, -0.04], [0.1, 0, 0], [0.9, 0.78, 1.18]);
    m.add(new ConeGeometry(0.12, 0.24, 12), '#fbf3df', [0, 0.38, -0.36], [-1.05, 0, 0]);
    m.add(new CapsuleGeometry(0.095, 0.2, 6, 14), '#fbf3df', [0, 0.52, 0.18], [0.12, 0, 0]);
    m.add(ball(0.155), '#fbf3df', [0, 0.7, 0.22]);
    eyes(m, 0.115, 0.735, 0.305, 0.03);
    m.add(ball(0.1, 14), '#ee8a1d', [0, 0.675, 0.39], [0.12, 0, 0], [0.95, 0.34, 1.15]);
    for (const side of [-1, 1]) {
      m.add(
        ball(0.19),
        '#e8dcc0',
        [0.22 * side, 0.31, -0.07],
        [-0.25, 0.1 * side, 0],
        [0.36, 0.66, 1.2],
      );
      m.add(ball(0.09, 10), '#ee8a1d', [0.11 * side, 0.025, 0.08], [0, 0, 0], [0.9, 0.3, 1.3]);
    }
    scarf(m, color, [0, 0.5, 0.18], 0.115, -0.12);
    return m;
  },
  // Heo
  (color) => {
    const m = new Model();
    const skin = '#f5a9ac';
    m.add(ball(0.3), skin, [0, 0.35, -0.08], [0, 0, 0], [0.94, 0.9, 1.14]);
    m.add(ball(0.225), skin, [0, 0.47, 0.22]);
    m.add(stick(0.095, 0.105, 0.1, 16), '#e9858d', [0, 0.44, 0.45], [Math.PI / 2, 0, 0]);
    for (const side of [-1, 1]) {
      m.add(ball(0.02, 8), '#9c3f4c', [0.036 * side, 0.44, 0.5]);
      m.add(
        new ConeGeometry(0.095, 0.17, 4),
        '#ea8f96',
        [0.14 * side, 0.665, 0.2],
        [0.45, 0, -0.45 * side],
      );
      for (const z of [0.1, -0.26])
        m.add(stick(0.065, 0.055, 0.16, 10), '#e58d93', [0.15 * side, 0.08, z]);
    }
    eyes(m, 0.115, 0.545, 0.39, 0.03);
    m.add(new TorusGeometry(0.05, 0.018, 6, 14), '#e58d93', [0, 0.45, -0.44], [0, 1.2, 0]);
    scarf(m, color, [0, 0.4, 0.12], 0.23, -0.35);
    return m;
  },
  // Trâu
  (color) => {
    const m = new Model();
    const hide = '#8a90a3';
    m.add(ball(0.31), hide, [0, 0.42, -0.1], [0, 0, 0], [0.92, 0.86, 1.16]);
    m.add(ball(0.2), hide, [0, 0.55, 0.27], [0.35, 0, 0], [0.92, 0.9, 1.2]);
    m.add(ball(0.125), '#b3b7c4', [0, 0.46, 0.45], [0.2, 0, 0], [1.1, 0.8, 0.8]);
    for (const side of [-1, 1]) {
      m.add(ball(0.018, 8), '#22232a', [0.045 * side, 0.47, 0.545]);
      m.add(
        ball(0.08, 10),
        '#6d7286',
        [0.22 * side, 0.57, 0.2],
        [0, 0, 0.3 * side],
        [1.4, 0.55, 0.6],
      );
      m.add(
        tube(
          [
            [0.08 * side, 0.68, 0.24],
            [0.3 * side, 0.74, 0.17],
            [0.38 * side, 0.88, 0.08],
            [0.27 * side, 1.0, 0.03],
          ],
          0.042,
        ),
        '#e6dcc4',
      );
      m.add(ball(0.042, 8), '#c9bb9a', [0.27 * side, 1.0, 0.03]);
      for (const z of [0.1, -0.3]) {
        m.add(stick(0.075, 0.065, 0.24, 10), '#737990', [0.16 * side, 0.13, z]);
        m.add(stick(0.07, 0.075, 0.05, 10), '#25262d', [0.16 * side, 0.025, z]);
      }
    }
    eyes(m, 0.125, 0.62, 0.43, 0.032);
    m.add(
      tube(
        [
          [0, 0.5, -0.44],
          [0.03, 0.36, -0.52],
          [0.05, 0.22, -0.5],
        ],
        0.02,
      ),
      '#3f424f',
    );
    scarf(m, color, [0, 0.47, 0.13], 0.225, -0.5);
    return m;
  },
];

export const animalGeometry = (seat: number, color: string) =>
  (MAKERS[seat % MAKERS.length] as (typeof MAKERS)[number])(color).build().scale(1.16, 1.16, 1.16);

export const FENCE_LONG = 1.84;
export const FENCE_HIGH = 0.54;
const PICKETS = 9;
const picketX = (i: number) => (i / (PICKETS - 1) - 0.5) * (FENCE_LONG - 0.1);

/** A bamboo fence along x: pickets cut slantwise on two rails. */
export function fenceGeometry() {
  const m = new Model();
  const rand = dice(5);
  const greens = ['#f0d469', '#e2c65a', '#f7e07f', '#d6bb50'];
  for (let i = 0; i < PICKETS; i++) {
    const high = FENCE_HIGH * (0.88 + rand() * 0.2);
    const r = 0.062;
    const x = picketX(i);
    const color = greens[i % greens.length] as string;
    m.add(stick(r, r, high, 8), color, [x, high / 2 - 0.03, 0], [0, 0, (rand() - 0.5) * 0.06]);
    m.add(new TorusGeometry(r, 0.008, 5, 8), '#b09a3c', [x, high * 0.6, 0], [Math.PI / 2, 0, 0]);
    m.add(stick(r * 0.72, r * 0.98, 0.03, 8), '#fff0ae', [x, high - 0.02, 0]);
  }
  for (const y of [0.14, 0.33])
    for (const side of [-1, 1])
      m.add(stick(0.03, 0.03, FENCE_LONG, 8), '#c09f42', [0, y, 0.07 * side], [0, 0, Math.PI / 2]);
  return m.build();
}

/** The caps its builder puts on a fence's posts: white, to be tinted. */
export function tieGeometry() {
  const m = new Model();
  for (const i of [0, 4, 8]) {
    m.add(new CylinderGeometry(0.075, 0.095, 0.15, 12), '#ffffff', [picketX(i), FENCE_HIGH, 0]);
    m.add(ball(0.075, 12), '#ffffff', [picketX(i), FENCE_HIGH + 0.075, 0], [0, 0, 0], [1, 0.6, 1]);
  }
  return m.build();
}

/** The stones round the yard. */
export function rimGeometry(half: number) {
  const m = new Model();
  const rand = dice(17);
  for (let side = 0; side < 4; side++) {
    for (let i = 0; i <= 18; i++) {
      const along = (i / 18) * half * 2 - half;
      const high = i % 2 ? 0.1 : 0.17;
      const [x, z] = [
        [along, -half],
        [half, along],
        [-along, half],
        [-half, -along],
      ][side] as [number, number];
      m.add(
        ball(0.13 + rand() * 0.035, 8),
        i % 2 ? '#a89c88' : '#c1b59f',
        [x, high * 0.3, z],
        [0, rand() * 3, 0],
        [1.5, 0.75, 1.1],
      );
    }
  }
  return m.build();
}

const lathe = (points: readonly (readonly [number, number])[], sides: number) =>
  new LatheGeometry(
    points.map(([x, y]) => new Vector2(x, y)),
    sides,
  );

function hut() {
  const m = new Model();
  m.add(new BoxGeometry(2.6, 1.05, 1.7), '#e3c58f', [0, 0.52, 0]);
  m.add(new BoxGeometry(2.7, 0.14, 1.8), '#8b6a48', [0, 0.05, 0]);
  for (const x of [-1.28, -0.45, 0.45, 1.28])
    m.add(stick(0.06, 0.06, 1.15, 8), '#6d4a2c', [x, 0.56, 0.92]);
  m.add(new BoxGeometry(0.7, 0.86, 0.08), '#5a3a22', [0, 0.45, 0.86]);
  for (const side of [-1, 1]) {
    m.add(new BoxGeometry(0.5, 0.42, 0.08), '#4b6b58', [0.86 * side, 0.62, 0.86]);
    for (let i = 0; i < 5; i++)
      m.add(
        new BoxGeometry(3.3, 0.13, 0.46),
        i % 2 ? '#b98f4c' : '#a67c3e',
        [0, 1.1 + i * 0.2, side * (1.22 - i * 0.27)],
        [side * 0.62, 0, 0],
      );
  }
  m.add(new BoxGeometry(3.3, 0.16, 0.3), '#8d6731', [0, 2.06, 0]);
  return m;
}

function bamboo(seed: number) {
  const m = new Model();
  const rand = dice(seed);
  for (let i = 0; i < 8; i++) {
    const a = rand() * Math.PI * 2;
    const r = rand() * 0.45;
    const high = 2.2 + rand() * 1.5;
    const lean = 0.35 + rand() * 0.5;
    const foot: Three = [Math.cos(a) * r, 0, Math.sin(a) * r];
    const top: Three = [foot[0] + Math.cos(a) * lean, high, foot[2] + Math.sin(a) * lean];
    m.add(
      tube(
        [foot, [(foot[0] * 2 + top[0]) / 3, high * 0.5, (foot[2] * 2 + top[2]) / 3], top],
        0.045,
        6,
      ),
      i % 2 ? '#7f9a3e' : '#93a94a',
    );
    for (let j = 0; j < 5; j++) {
      const t = 0.5 + j * 0.125;
      const b = rand() * Math.PI * 2;
      m.add(
        new IcosahedronGeometry(0.3 + rand() * 0.2, 0),
        ['#5c8a35', '#6f9c3f', '#4c7a31'][j % 3] as string,
        [
          foot[0] + (top[0] - foot[0]) * t + Math.cos(b) * 0.24,
          high * t,
          foot[2] + (top[2] - foot[2]) * t + Math.sin(b) * 0.24,
        ],
        [rand() * 3, rand() * 3, 0],
        [1, 0.62, 1],
      );
    }
  }
  return m;
}

function banana(seed: number) {
  const m = new Model();
  const rand = dice(seed);
  m.add(stick(0.1, 0.15, 1.3, 9), '#a9b266', [0, 0.65, 0]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + rand() * 0.4;
    const droop = 0.35 + rand() * 0.45;
    m.add(
      ball(0.5, 10),
      i % 2 ? '#5f9a3c' : '#77ad47',
      [Math.cos(a) * 0.52, 1.55 - droop * 0.35, Math.sin(a) * 0.52],
      [0, -a, -droop],
      [1.15, 0.07, 0.34],
    );
  }
  return m;
}

function haystack() {
  const m = new Model();
  m.add(
    lathe(
      [
        [0.95, 0],
        [1.12, 0.35],
        [1.02, 0.85],
        [0.66, 1.4],
        [0.22, 1.78],
        [0, 1.84],
      ],
      18,
    ),
    '#ddb052',
  );
  for (const [y, r] of [
    [0.4, 1.11],
    [0.8, 1.03],
    [1.2, 0.8],
  ] as const)
    m.add(new TorusGeometry(r, 0.035, 6, 24), '#c08f35', [0, y, 0], [Math.PI / 2, 0, 0]);
  m.add(stick(0.045, 0.045, 2.3, 6), '#7a5a35', [0, 1.15, 0]);
  return m;
}

function jar() {
  const profile = [
    [0.2, 0],
    [0.36, 0.22],
    [0.4, 0.44],
    [0.3, 0.68],
    [0.27, 0.72],
    [0.32, 0.77],
    [0.24, 0.77],
    [0.22, 0.66],
    [0, 0.62],
  ] as const;
  return new Model()
    .add(lathe(profile, 20), '#a4552f')
    .add(stick(0.23, 0.23, 0.02, 18), '#4f8fa0', [0, 0.67, 0]);
}

/** The village round the yard. */
export function villageGeometry() {
  const m = new Model();
  m.join(hut(), [-8.6, 0, -6.4], 0.55, 1.15);
  m.join(hut(), [9.1, 0, -5.4], -0.75, 1.05);
  m.join(haystack(), [7.1, 0, -1.6], 0, 1);
  m.join(haystack(), [-7.4, 0, 5.4], 0, 0.85);
  for (const [i, [x, z, size]] of (
    [
      [-5.2, -7.4, 1.1],
      [-2.4, -8.2, 1.25],
      [0.9, -8, 1.1],
      [3.9, -7.8, 1.25],
      [6.6, -8.2, 1.2],
      [-11.4, -2.4, 1.2],
      [11.6, -0.6, 1.2],
      [-10.8, 3, 1.1],
      [11, 4.6, 1.1],
    ] as const
  ).entries())
    m.join(bamboo(11 + i * 7), [x, 0, z], i, size);
  m.join(banana(3), [-6.5, 0, -2.9], 0.3, 1.05);
  m.join(banana(4), [-7.4, 0, -1.7], 1.3, 0.85);
  m.join(banana(9), [7.2, 0, 3.6], 0.8, 1.05);
  m.join(banana(12), [8.3, 0, 4.7], 0.1, 0.9);
  m.join(jar(), [-6.3, 0, 1.2], 0, 1);
  m.join(jar(), [-6.8, 0, 2.1], 1, 0.8);
  m.join(jar(), [6.4, 0, 1.4], 0, 0.85);
  return m.build();
}
