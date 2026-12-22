/** The shapes on the table: pieces and crowns, the board's frame, the trays and the drinks. */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Euler,
  LatheGeometry,
  Matrix4,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';
import { BOARD, dice } from './art.js';
import { STACK_GAP } from './motion.js';

export const DISC_R = 0.4;
export const DISC_H = 0.17;
export const FRAME_H = 0.42;
/** The board's top is at 0, so this is where the table is. */
export const TABLE_Y = -FRAME_H;
export const TABLE_R = 10.4;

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

const lathe = (points: readonly (readonly [number, number])[], sides: number) =>
  new LatheGeometry(
    points.map(([x, y]) => new Vector2(x, y)),
    sides,
  );

/** A turned disc: a round edge, a raised rim and a shallow dish; its texture lies flat on it. */
export function discGeometry() {
  const [r, h] = [DISC_R, DISC_H];
  const bevel = 0.045;
  const edge = Array.from({ length: 5 }, (_, i) => {
    const a = (i / 4) * (Math.PI / 2);
    return [r - bevel + Math.cos(a) * bevel, h - bevel + Math.sin(a) * bevel] as const;
  });
  const g = lathe(
    [
      [0, 0],
      [r - 0.03, 0],
      [r, 0.03],
      [r - 0.012, h * 0.45],
      [r, h * 0.55],
      ...edge,
      [r * 0.84, h],
      [r * 0.79, h - 0.028],
      [r * 0.3, h - 0.028],
      [r * 0.27, h - 0.012],
      [0, h - 0.008],
    ],
    36,
  );
  const place = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  for (let i = 0; i < place.count; i++)
    uv.setXY(i, 0.5 + (place.getX(i) / r) * 0.499, 0.5 - (place.getZ(i) / r) * 0.499);
  return g;
}

/** A brass crown that stands on a king: a band and five points tipped with beads. */
export function crownGeometry() {
  const m = new Model();
  const r = 0.2;
  const brass = '#e8b04a';
  m.add(new TorusGeometry(r, 0.03, 8, 30), brass, [0, 0.03, 0], [Math.PI / 2, 0, 0]);
  m.add(new CylinderGeometry(r + 0.022, r, 0.1, 30, 1, true), brass, [0, 0.08, 0]);
  m.add(new CylinderGeometry(r - 0.02, r - 0.03, 0.1, 30), '#9c2a1c', [0, 0.06, 0]);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const [x, z] = [Math.cos(a), Math.sin(a)];
    m.add(
      new CylinderGeometry(0, 0.085, 0.15, 4),
      brass,
      [x * (r + 0.012), 0.19, z * (r + 0.012)],
      [0, -a, -0.16],
      [0.3, 1, 1],
    );
    m.add(new SphereGeometry(0.034, 8, 6), '#fff0c8', [x * (r + 0.03), 0.275, z * (r + 0.03)]);
  }
  return m.build();
}

/** What stands on the table and never moves: the board's sides, a phin of coffee, fallen leaves. */
export function stillGeometry() {
  const m = new Model();
  m.add(new BoxGeometry(BOARD, FRAME_H - 0.08, BOARD), '#4b1f14', [0, -(FRAME_H + 0.06) / 2, 0]);
  // The bevel between the top and the sides.
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const out = BOARD / 2 - 0.035;
    m.add(
      new BoxGeometry(BOARD - 0.02, 0.1, 0.1),
      '#74341f',
      [Math.sin(a) * out, -0.075, Math.cos(a) * out],
      [Math.PI / 4, a, 0],
    );
  }
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      m.add(new SphereGeometry(0.16, 12, 8), '#c9973f', [
        (x * BOARD) / 2.06,
        TABLE_Y + 0.02,
        (z * BOARD) / 2.06,
      ]);

  addPhin(m, 7.75, 2.7);
  addSaucer(m, -7.7, -2.9);

  const rand = dice(17);
  for (let i = 0; i < 17; i++) {
    const a = rand() * Math.PI * 2;
    const out = 6.5 + rand() * 3.3;
    const [x, z] = [Math.cos(a) * out, Math.sin(a) * out * 0.85];
    if (Math.abs(x) < 6.4 && Math.abs(z) < 6.3) continue;
    if (Math.hypot(x - 7.75, z - 2.7) < 1.9 || Math.hypot(x + 7.7, z + 2.9) < 1.7) continue;
    addLeaf(m, x, z, rand() * 6.3, ['#c8892e', '#b8602a', '#8b8b35', '#d6a63f'][i % 4] as string);
  }
  return m.build();
}

/** A fallen leaf, folded along its rib. */
function addLeaf(m: Model, x: number, z: number, turn: number, color: string) {
  for (const way of [-1, 1]) {
    const points: number[] = [];
    const steps = 6;
    const at = (i: number) => {
      const k = i / steps;
      return [Math.sin(k * Math.PI) ** 0.8 * 0.19 * way, k * 0.85 - 0.42] as const;
    };
    for (let i = 0; i < steps; i++) {
      const [ax, az] = at(i);
      const [bx, bz] = at(i + 1);
      const [ribA, ribB] = [0.02 + Math.abs(az) * 0.1, 0.02 + Math.abs(bz) * 0.1];
      const quad = [
        [0, ribA, az],
        [0, ribB, bz],
        [bx, ribB + 0.07, bz],
        [0, ribA, az],
        [bx, ribB + 0.07, bz],
        [ax, ribA + 0.07, az],
      ];
      if (way < 0) quad.reverse();
      points.push(...quad.flat());
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(points), 3));
    g.computeVertexNormals();
    m.add(g, color, [x, TABLE_Y + 0.01, z], [0, turn, 0]);
  }
}

/** A tin coffee filter on its glass, on a saucer, with a spoon. */
function addPhin(m: Model, x: number, z: number) {
  const y = TABLE_Y;
  const tin = '#c3c8ca';
  m.add(
    lathe(
      [
        [0, 0],
        [0.75, 0],
        [1.2, 0.13],
        [1.24, 0.13],
        [1.2, 0.17],
        [0.76, 0.06],
        [0, 0.06],
      ],
      40,
    ),
    '#e9e4d6',
    [x, y, z],
  );
  m.add(new TorusGeometry(1.12, 0.022, 6, 44), '#2c5f86', [x, y + 0.155, z], [Math.PI / 2, 0, 0]);
  m.add(new CylinderGeometry(0.6, 0.5, 0.42, 30), '#efe0c0', [x, y + 0.28, z]);
  m.add(new CylinderGeometry(0.66, 0.6, 0.5, 30), '#3a1c0e', [x, y + 0.72, z]);
  m.add(
    lathe(
      [
        [0, 0],
        [0.98, 0],
        [1.0, 0.03],
        [0.98, 0.06],
        [0, 0.06],
      ],
      40,
    ),
    tin,
    [x, y + 1.3, z],
  );
  m.add(
    lathe(
      [
        [0.56, 0],
        [0.62, 0.72],
        [0.67, 0.74],
        [0.67, 0.78],
        [0.6, 0.78],
      ],
      36,
    ),
    tin,
    [x, y + 1.34, z],
  );
  m.add(
    lathe(
      [
        [0.7, 0],
        [0.7, 0.05],
        [0.62, 0.1],
        [0, 0.13],
      ],
      36,
    ),
    '#a9afb2',
    [x, y + 2.1, z],
  );
  m.add(new SphereGeometry(0.1, 14, 10), '#23201e', [x, y + 2.3, z]);
  m.add(
    new CylinderGeometry(0.035, 0.03, 1.5, 8),
    tin,
    [x - 1.25, y + 0.2, z + 0.5],
    [Math.PI / 2, 0.5, 0],
  );
  m.add(
    new SphereGeometry(0.17, 14, 10),
    tin,
    [x - 1.62, y + 0.2, z - 0.24],
    [0, 0.5, 0],
    [0.9, 0.3, 1.5],
  );
}

/** A blue-rimmed dish of roasted sunflower seeds. */
function addSaucer(m: Model, x: number, z: number) {
  const y = TABLE_Y;
  m.add(
    lathe(
      [
        [0, 0],
        [0.7, 0],
        [1.22, 0.24],
        [1.28, 0.26],
        [1.24, 0.3],
        [0.72, 0.07],
        [0, 0.07],
      ],
      44,
    ),
    '#ebe6d8',
    [x, y, z],
  );
  m.add(new TorusGeometry(1.2, 0.03, 6, 48), '#2c5f86', [x, y + 0.285, z], [Math.PI / 2, 0, 0]);
  const rand = dice(41);
  for (let i = 0; i < 150; i++) {
    const a = rand() * Math.PI * 2;
    const out = Math.sqrt(rand()) * 0.85;
    const high = 0.1 + (1 - (out / 0.85) ** 2) * 0.3 * rand() + 0.04;
    m.add(
      new SphereGeometry(0.1, 5, 4),
      i % 4 ? '#2b2624' : '#d9cfb8',
      [x + Math.cos(a) * out, y + high, z + Math.sin(a) * out],
      [rand() - 0.5, rand() * 6.3, rand() - 0.5],
      [0.5, 0.35, 1],
    );
  }
}

/** The tray for taken pieces, along z. */
export function trayGeometry() {
  const m = new Model();
  const [long, wide, tall] = [STACK_GAP * 4 + 0.14, 1.06, 0.12];
  m.add(new BoxGeometry(wide, 0.06, long), '#3a1a11', [0, TABLE_Y + 0.03, 0]);
  for (const s of [-1, 1]) {
    m.add(new BoxGeometry(0.07, tall, long + 0.07), '#74341f', [
      (s * wide) / 2,
      TABLE_Y + tall / 2,
      0,
    ]);
    m.add(new BoxGeometry(wide, tall, 0.07), '#74341f', [0, TABLE_Y + tall / 2, (s * long) / 2]);
  }
  return m.build();
}
/** Where the pieces in a tray lie from. */
export const TRAY_FLOOR = TABLE_Y + 0.06;

/** The round stone table's side; its top is a flat disc of its own. */
export const tableSide = () =>
  lathe(
    [
      [TABLE_R - 0.4, TABLE_Y - 1.1],
      [TABLE_R, TABLE_Y - 0.9],
      [TABLE_R + 0.12, TABLE_Y - 0.35],
      [TABLE_R + 0.06, TABLE_Y - 0.08],
      [TABLE_R - 0.05, TABLE_Y],
    ],
    96,
  );
