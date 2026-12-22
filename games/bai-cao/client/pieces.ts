/** The shapes on the table: a card that can be peeled, a chip, the rail, and what stands about. */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  Euler,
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
import { CARD_H, CARD_W, edgeAt, RAIL } from './layout.js';

export const CHIP_R = 0.44;
export const CHIP_H = 0.115;

const geometry = (parts: Record<string, [number[], number]>, index?: number[]) => {
  const g = new BufferGeometry();
  for (const [name, [values, size]] of Object.entries(parts))
    g.setAttribute(name, new BufferAttribute(new Float32Array(values), size));
  if (index) g.setIndex(index);
  return g;
};

/** A flat card in the table's plane, face up, cut into rows and columns so that it bends. */
export function cardGeometry() {
  const r = 0.075;
  const across = 7;
  const corner = [0, 0.06, 0.2, 0.42, 0.7, 1].map((k) => k * r);
  const middle = 13;
  const rows = [
    ...corner,
    ...Array.from({ length: middle }, (_, i) => r + ((i + 1) / (middle + 1)) * (CARD_H - 2 * r)),
    ...corner.map((c) => CARD_H - c).reverse(),
  ];
  const at: number[] = [];
  const index: number[] = [];
  for (const [j, d] of rows.entries()) {
    const fromEnd = Math.min(d, CARD_H - d);
    const inset = fromEnd < r ? r - Math.sqrt(r * r - (r - fromEnd) ** 2) : 0;
    const half = CARD_W / 2 - inset;
    for (let i = 0; i <= across; i++) {
      at.push(((i / across) * 2 - 1) * half, 0, d - CARD_H / 2);
      if (j && i) {
        const n = j * (across + 1) + i;
        const [a, b, c, e] = [n - across - 2, n - across - 1, n - 1, n];
        index.push(a, c, b, b, c, e);
      }
    }
  }
  return geometry({ position: [at, 3] }, index);
}

/** A chip standing on y = 0: a rounded edge and a flat top, whose texture lies straight on it. */
export function chipGeometry() {
  const [r, h] = [CHIP_R, CHIP_H];
  const bevel = 0.022;
  const g = new LatheGeometry(
    [
      [r - bevel, 0],
      [r, bevel],
      [r, h - bevel],
      [r - bevel * 0.4, h - bevel * 0.4],
      [r - bevel, h],
      [r - bevel - 0.001, h],
      [0, h],
    ].map(([x, y]) => new Vector2(x, y)),
    28,
  );
  const at = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  for (let i = 0; i < at.count; i++)
    uv.setXY(i, 0.5 + at.getX(i) / r / 2, 0.5 + at.getZ(i) / r / 2);
  return g;
}

/** The felt's oval, its texture covering it from side to side. */
export function feltGeometry(a: number, b: number) {
  const n = 160;
  const at = [0, 0, 0];
  const uv = [0.5, 0.5];
  const up = [0, 1, 0];
  const index: number[] = [];
  for (let i = 0; i <= n; i++) {
    const p = edgeAt(a, b, (i / n) * Math.PI * 2, 0.03);
    at.push(p.x, 0, p.z);
    uv.push(0.5 + p.x / a / 2, 0.5 - p.z / b / 2);
    up.push(0, 1, 0);
    if (i) index.push(0, i, i + 1);
  }
  return geometry({ position: [at, 3], uv: [uv, 2], normal: [up, 3] }, index);
}

/** The rail round the felt: a padded curve swept along the edge. */
export function railGeometry(a: number, b: number) {
  const profile = [
    [0, 0],
    [0.01, 0.1],
    [0.07, 0.19],
    [0.18, 0.25],
    [0.31, 0.27],
    [0.44, 0.25],
    [0.55, 0.18],
    [RAIL, 0.05],
    [RAIL + 0.02, -0.7],
  ] as const;
  const n = 220;
  const at: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  let long = 0;
  let last = edgeAt(a, b, 0);
  const lengths: number[] = [];
  for (let i = 0; i <= n; i++) {
    const p = edgeAt(a, b, (i / n) * Math.PI * 2);
    long += Math.hypot(p.x - last.x, p.z - last.z);
    last = p;
    lengths.push(long);
  }
  const repeats = Math.round(long / 3.1);
  const wide = profile.length;
  for (let i = 0; i <= n; i++) {
    const angle = (i / n) * Math.PI * 2;
    for (const [j, [out, y]] of profile.entries()) {
      const p = edgeAt(a, b, angle, out + 1e-4);
      at.push(p.x, y, p.z);
      uv.push(((lengths[i] as number) / long) * repeats, j / (wide - 2));
      if (i && j) {
        const q = i * wide + j;
        index.push(q - wide - 1, q - wide, q - 1, q - 1, q - wide, q);
      }
    }
  }
  const g = geometry({ position: [at, 3], uv: [uv, 2] }, index);
  g.computeVertexNormals();
  return g;
}

/** A thin line of brass where the felt meets the rail. */
export function trimGeometry(a: number, b: number) {
  const points = Array.from({ length: 160 }, (_, i) => {
    const p = edgeAt(a, b, (i / 160) * Math.PI * 2, -0.02);
    return new Vector3(p.x, 0.03, p.z);
  });
  return new TubeGeometry(new CatmullRomCurve3(points, true), 260, 0.035, 6, true);
}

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

const lathe = (points: readonly (readonly [number, number])[], sides = 40) =>
  new LatheGeometry(
    points.map(([x, y]) => new Vector2(x, y)),
    sides,
  );

const CLAY = '#7c3a22';
const CHINA = '#efe9da';
const BLUE = '#28548c';

/** A clay teapot and two cups on a round tray, about 1.2 wide each way from its middle. */
export function teaGeometry() {
  const m = new Model();
  m.add(
    lathe([
      [0, 0],
      [1.24, 0],
      [1.32, 0.1],
      [1.26, 0.12],
      [1.2, 0.05],
      [0, 0.05],
    ]),
    '#3b1a10',
  );
  const pot: Three = [-0.28, 0.05, -0.2];
  m.add(
    lathe([
      [0, 0],
      [0.36, 0],
      [0.6, 0.18],
      [0.66, 0.4],
      [0.56, 0.64],
      [0.36, 0.74],
      [0.34, 0.78],
      [0, 0.78],
    ]),
    CLAY,
    pot,
  );
  m.add(
    lathe([
      [0.35, 0],
      [0.33, 0.05],
      [0.16, 0.12],
      [0, 0.14],
    ]),
    '#94492c',
    [pot[0], pot[1] + 0.78, pot[2]],
  );
  m.add(new SphereGeometry(0.09, 14, 10), '#94492c', [pot[0], pot[1] + 0.98, pot[2]]);
  const spout = new CatmullRomCurve3([
    new Vector3(0.5, 0.3, 0),
    new Vector3(0.76, 0.42, 0),
    new Vector3(0.86, 0.68, 0),
    new Vector3(1.0, 0.76, 0),
  ]);
  m.add(new TubeGeometry(spout, 14, 0.085, 10), CLAY, pot, [0, -0.7, 0]);
  m.add(
    new TorusGeometry(0.27, 0.055, 10, 24, Math.PI * 1.15),
    CLAY,
    [pot[0] - 0.48, pot[1] + 0.42, pot[2] - 0.4],
    [0, -0.7, Math.PI * 0.42],
  );
  for (const [x, z] of [
    [0.62, 0.42],
    [-0.12, 0.8],
  ] as const) {
    m.add(
      lathe(
        [
          [0, 0],
          [0.12, 0],
          [0.24, 0.12],
          [0.27, 0.27],
          [0.245, 0.27],
          [0.21, 0.14],
          [0, 0.13],
        ],
        28,
      ),
      CHINA,
      [x, 0.05, z],
    );
    m.add(new TorusGeometry(0.258, 0.014, 6, 30), BLUE, [x, 0.32, z], [Math.PI / 2, 0, 0]);
    m.add(new CylinderGeometry(0.235, 0.235, 0.01, 24), '#a4641c', [x, 0.25, z]);
  }
  return m.build();
}

/** A blue-rimmed dish of dyed melon seeds with two red envelopes beside it. */
export function seedsGeometry() {
  const m = new Model();
  m.add(
    lathe([
      [0, 0],
      [0.5, 0],
      [0.92, 0.2],
      [0.98, 0.22],
      [0.94, 0.26],
      [0.54, 0.07],
      [0, 0.07],
    ]),
    CHINA,
  );
  m.add(new TorusGeometry(0.92, 0.026, 6, 44), BLUE, [0, 0.245, 0], [Math.PI / 2, 0, 0]);
  const rand = dice(41);
  for (let i = 0; i < 150; i++) {
    const a = rand() * Math.PI * 2;
    const out = Math.sqrt(rand()) * 0.68;
    const y = 0.1 + (1 - (out / 0.68) ** 2) * 0.26 * rand() + 0.03;
    m.add(
      new SphereGeometry(0.085, 6, 4),
      ['#b3202a', '#8f1520', '#cc3a35'][i % 3] as string,
      [Math.cos(a) * out, y, Math.sin(a) * out],
      [rand() - 0.5, rand() * 6.3, rand() - 0.5],
      [0.62, 0.3, 1],
    );
  }
  for (const [i, turn] of [0.5, 0.86].entries()) {
    const at: Three = [-1.25 + i * 0.12, 0.02 + i * 0.03, 0.62 + i * 0.08];
    m.add(new BoxGeometry(0.72, 0.024, 1.16), '#c3242a', at, [0, turn, 0]);
    m.add(new CylinderGeometry(0.17, 0.17, 0.008, 28), '#efc25c', [at[0], at[1] + 0.015, at[2]]);
    m.add(
      new BoxGeometry(0.72, 0.006, 0.03),
      '#efc25c',
      [at[0] - Math.sin(turn) * 0.36, at[1] + 0.014, at[2] - Math.cos(turn) * 0.36],
      [0, turn, 0],
    );
  }
  return m.build();
}
