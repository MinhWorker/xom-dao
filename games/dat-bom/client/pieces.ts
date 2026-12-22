/** The arena's models, built from primitives in code and merged so each is one draw call. */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  Matrix4,
  Quaternion,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';

type Three = readonly [number, number, number];

interface Placing {
  at?: Three;
  turn?: Three;
  scale?: Three | number;
  /** Faceted instead of smooth. */
  flat?: boolean;
}

/** Gathers coloured shapes into one geometry. */
class Model {
  private place: number[] = [];
  private facing: number[] = [];
  private colors: number[] = [];

  /** Add from the inside out: what is added last is drawn first, so what it hides costs no shading. */
  add(shape: BufferGeometry, color: string, { at, turn, scale, flat }: Placing = {}) {
    const s = scale ?? 1;
    const g = shape.index ? shape.toNonIndexed() : shape.clone();
    g.applyMatrix4(
      new Matrix4().compose(
        new Vector3(...(at ?? [0, 0, 0])),
        new Quaternion().setFromEuler(new Euler(...(turn ?? [0, 0, 0]))),
        typeof s === 'number' ? new Vector3(s, s, s) : new Vector3(...s),
      ),
    );
    if (flat) g.computeVertexNormals();
    const { array: place, count } = g.getAttribute('position');
    const { r, g: green, b } = new Color(color);
    this.place = [...place, ...this.place];
    this.facing = [...g.getAttribute('normal').array, ...this.facing];
    this.colors = [...Array.from({ length: count }, () => [r, green, b]).flat(), ...this.colors];
    g.dispose();
    return this;
  }

  /** Drops the faces no camera of ours sees, underneath and behind, of what never turns round. */
  trim() {
    for (let i = this.facing.length - 9; i >= 0; i -= 9) {
      if ((this.facing[i + 1] as number) > -0.5 && (this.facing[i + 2] as number) > -0.5) continue;
      for (const list of [this.place, this.facing, this.colors]) list.splice(i, 9);
    }
    return this;
  }

  /** `shade` darkens it towards the floor: that much at `y` 0, nothing from `clear` up. */
  build(shade = 0, clear = 0.6) {
    const g = new BufferGeometry();
    const colors = this.colors.map((c, i) => {
      const y = this.place[i - (i % 3) + 1] as number;
      return c * (1 - shade * Math.max(0, 1 - y / clear));
    });
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.place), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.facing), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
    return g;
  }
}

const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
const ball = (r: number) =>
  r < 0.05
    ? new SphereGeometry(r, 7, 5)
    : r < 0.12
      ? new SphereGeometry(r, 10, 7)
      : new SphereGeometry(r, 16, 11);
const dome = (r: number) => new SphereGeometry(r, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2);
/** A square block that narrows from `wide` to `top`. */
const taper = (wide: number, top: number, h: number) =>
  new CylinderGeometry(top / Math.SQRT2, wide / Math.SQRT2, h, 4, 1).rotateY(Math.PI / 4);

const WOOD = { board: '#c88b4a', beam: '#e6b06c', gap: '#8a5528' };
export const SPLINTERS = ['#c88b4a', '#e6b06c', '#a26a36', '#f0c689'];

/** A wooden crate a cell wide: boards in a frame, crossed on its lid and its front. */
export function crateModel() {
  const m = new Model();
  const half = 0.42;
  const tall = 0.76;
  m.add(box(0.78, tall - 0.04, 0.78), WOOD.gap, { at: [0, tall / 2, 0] });
  for (const i of [-1, 0, 1]) {
    m.add(box(0.215, 0.03, 0.8), WOOD.board, { at: [i * 0.235, tall - 0.02, 0] });
    for (const side of [-1, 1]) {
      m.add(box(0.8, 0.19, 0.03), WOOD.board, { at: [0, tall / 2 + i * 0.215, side * 0.39] });
      m.add(box(0.03, 0.19, 0.8), WOOD.board, { at: [side * 0.39, tall / 2 + i * 0.215, 0] });
    }
  }
  const beam = 0.1;
  for (const a of [-1, 1]) {
    for (const y of [beam / 2, tall - beam / 2 + 0.02]) {
      m.add(box(half * 2 + 0.03, beam, beam), WOOD.beam, { at: [0, y, a * (half - 0.035)] });
      m.add(box(beam, beam, half * 2 - 0.16), WOOD.beam, { at: [a * (half - 0.035), y, 0] });
    }
    for (const b of [-1, 1])
      m.add(box(beam, tall, beam), WOOD.beam, {
        at: [a * (half - 0.034), tall / 2, b * (half - 0.034)],
      });
    m.add(box(0.94, 0.03, 0.085), WOOD.beam, {
      at: [0, tall + 0.005, 0],
      turn: [0, (a * Math.PI) / 4, 0],
    });
  }
  m.add(box(0.9, 0.085, 0.03), WOOD.beam, { at: [0, tall / 2, 0.415], turn: [0, 0, 0.72] });
  return m.trim().build(0.42);
}

/** A stone pillar: a block with a worn edge and a carved top. */
export function pillarModel() {
  return new Model()
    .add(taper(0.98, 0.92, 0.12), '#5d6680', { at: [0, 0.06, 0], flat: true })
    .add(box(0.86, 0.62, 0.86), '#7a849f', { at: [0, 0.42, 0] })
    .add(taper(0.96, 0.96, 0.12), '#96a0ba', { at: [0, 0.76, 0], flat: true })
    .add(taper(0.96, 0.84, 0.07), '#b9c2d8', { at: [0, 0.855, 0], flat: true })
    .add(taper(0.6, 0.6, 0.012), '#8892ad', { at: [0, 0.893, 0], flat: true })
    .add(taper(0.46, 0.46, 0.012), '#a9b3cb', { at: [0, 0.9, 0], flat: true })
    .trim()
    .build(0.4);
}

/** One block of the wall round the arena, a cell long. */
export function wallModel() {
  return new Model()
    .add(box(0.97, 0.42, 0.6), '#454d66', { at: [0, 0.05, 0] })
    .add(box(1, 0.08, 0.68), '#5f6884', { at: [0, 0.29, 0] })
    .add(box(0.94, 0.04, 0.58), '#717b98', { at: [0, 0.345, 0] })
    .build(0.35, 0.3);
}

/** What stands in the wall's four corners: a post with a bowl of embers on it. */
export function lampModel() {
  const m = new Model()
    .add(taper(0.92, 0.84, 0.5), '#5c6580', { at: [0, 0.2, 0], flat: true })
    .add(taper(0.94, 0.7, 0.12), '#949eb9', { at: [0, 0.5, 0], flat: true })
    .add(new CylinderGeometry(0.33, 0.2, 0.2, 12), '#2e2a38', { at: [0, 0.64, 0], flat: true })
    .add(new TorusGeometry(0.31, 0.04, 6, 16), '#57506a', {
      at: [0, 0.74, 0],
      turn: [Math.PI / 2, 0, 0],
    })
    .add(new CylinderGeometry(0.29, 0.29, 0.02, 12), '#ff7a1c', { at: [0, 0.74, 0] });
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    const far = i ? 0.16 : 0;
    m.add(new SphereGeometry(0.1, 6, 4), i % 3 ? '#ffc04a' : '#ff8a2a', {
      at: [Math.sin(a) * far, 0.77, Math.cos(a) * far],
      flat: true,
    });
  }
  return m.build();
}
/** Where a brazier's light is over the floor. */
export const LAMP_Y = 0.95;

/** Barrels, bushes and spare crates round the arena, for the yard it stands in. */
export function yardModel(halfW: number, halfH: number) {
  const m = new Model();
  const barrel = (x: number, z: number) => {
    m.add(new CylinderGeometry(0.3, 0.3, 0.72, 10), '#6e4a30', { at: [x, 0.05, z] });
    m.add(new CylinderGeometry(0.34, 0.34, 0.26, 10), '#7d5638', { at: [x, 0.05, z] });
    for (const y of [-0.16, 0.26])
      m.add(new CylinderGeometry(0.335, 0.335, 0.05, 10), '#3b3a48', { at: [x, y, z] });
    m.add(new CylinderGeometry(0.25, 0.25, 0.02, 10), '#54361f', { at: [x, 0.42, z] });
  };
  const crate = (x: number, z: number, turn: number, y = 0) => {
    m.add(box(0.8, 0.7, 0.8), '#7a5330', { at: [x, y + 0.04, z], turn: [0, turn, 0] });
    m.add(box(0.86, 0.09, 0.86), '#946a40', { at: [x, y + 0.36, z], turn: [0, turn, 0] });
    m.add(box(0.7, 0.1, 0.7), '#7a5330', { at: [x, y + 0.37, z], turn: [0, turn, 0] });
  };
  const bush = (x: number, z: number, size: number) => {
    for (const [dx, dz, s, c] of [
      [0, 0, 1, '#2f5347'],
      [0.42, 0.16, 0.72, '#28473f'],
      [-0.36, 0.22, 0.66, '#386152'],
    ] as const)
      m.add(new SphereGeometry(0.5, 7, 5), c, {
        at: [x + dx * size, -0.1 + s * 0.12, z + dz * size],
        scale: [s * size, s * size * 0.85, s * size],
        flat: true,
      });
  };
  barrel(-halfW - 1.7, -halfH + 1.6);
  barrel(-halfW - 1.45, -halfH + 2.4);
  crate(halfW + 1.8, -halfH + 2.2, 0.3);
  crate(halfW + 1.6, -halfH + 3.4, -0.15);
  barrel(halfW + 1.55, halfH - 3.1);
  for (const [x, z, s] of [
    [-halfW - 2.2, 0.4, 1],
    [-halfW - 1.8, halfH - 1, 1.2],
    [-halfW - 3.6, -1.8, 1.4],
    [halfW + 2.6, 0.9, 1.1],
    [halfW + 1.9, halfH - 0.9, 0.9],
    [halfW + 3.9, -1.2, 1.4],
    [-halfW + 1.5, -halfH - 1.7, 1.1],
    [-1.2, -halfH - 1.9, 1.2],
    [halfW - 2.2, -halfH - 1.7, 1],
    [halfW + 1.2, -halfH - 1.9, 1.3],
  ] as const)
    bush(x, z, s);
  return m.build();
}

export const FUSE_PARTS = 7;
/** The points a fuse's `FUSE_PARTS` pieces lie between, from the bomb up to its tip. */
export const FUSE = Array.from({ length: FUSE_PARTS + 1 }, (_, i) => {
  const k = i / FUSE_PARTS;
  return new Vector3(Math.sin(k * 2.2) * 0.17, 0.69 + k * 0.24, k * k * 0.1);
});

/** A bomb with a band in its owner's colour. */
export function bombModel(color: string) {
  return new Model()
    .add(new SphereGeometry(0.33, 22, 16), '#2a2e40', { at: [0, 0.34, 0] })
    .add(new TorusGeometry(0.322, 0.035, 8, 28), color, {
      at: [0, 0.34, 0],
      turn: [Math.PI / 2 + 0.3, 0.2, 0],
    })
    .add(new CylinderGeometry(0.1, 0.12, 0.09, 12), '#8d93a8', { at: [0, 0.675, 0] })
    .add(ball(0.07), '#cfd8f2', {
      at: [-0.13, 0.56, 0.17],
      scale: [1.2, 0.7, 1],
      turn: [0.6, 0, 0.5],
    })
    .add(ball(0.03), '#cfd8f2', { at: [-0.22, 0.46, 0.19] })
    .build(0.3, 0.4);
}

/** A stretch of fuse one unit tall, laid between two points of `FUSE`. */
export const fuseModel = () =>
  new Model().add(new CylinderGeometry(0.028, 0.028, 1, 6), '#e8d3a6').build();

const SKIN = '#ffd9b3';
const DARK = '#2a2636';

/** The parts of a character facing +z; each limb's origin is the joint it swings from. */
export interface FighterModel {
  body: BufferGeometry;
  head: BufferGeometry;
  hat: BufferGeometry;
  arm: BufferGeometry;
  leg: BufferGeometry;
}
export const JOINTS = { hip: 0.2, legX: 0.1, shoulder: 0.46, armX: 0.21, neck: 0.72 };

const darker = (color: string, by: number) =>
  `#${new Color(color).offsetHSL(0, 0.02, -by).getHexString()}`;
const lighter = (color: string, by: number) =>
  `#${new Color(color).offsetHSL(0, 0, by).getHexString()}`;

/** Each seat's own hat, so characters differ by more than their colour: a miner's helmet, a bobble hat, a nón lá and a frog hood. */
function hatModel(seat: number, color: string) {
  const m = new Model();
  switch (seat % 4) {
    case 0:
      return m
        .add(dome(0.285), color, { at: [0, 0.03, 0], scale: [1, 0.95, 1.05] })
        .add(new CylinderGeometry(0.34, 0.35, 0.04, 20), darker(color, 0.1), {
          at: [0, 0.04, 0.03],
        })
        .add(box(0.08, 0.05, 0.5), lighter(color, 0.14), { at: [0, 0.29, -0.01], turn: [0, 0, 0] })
        .add(new CylinderGeometry(0.085, 0.085, 0.07, 12), '#4a4658', {
          at: [0, 0.17, 0.28],
          turn: [Math.PI / 2 - 0.4, 0, 0],
        })
        .add(new CylinderGeometry(0.062, 0.062, 0.08, 12), '#fff2b8', {
          at: [0, 0.175, 0.29],
          turn: [Math.PI / 2 - 0.4, 0, 0],
        })
        .build();
    case 1:
      return m
        .add(dome(0.275), color, { at: [0, 0.04, -0.01], scale: [1, 1.05, 1] })
        .add(new TorusGeometry(0.255, 0.055, 8, 22), '#f4f1ea', {
          at: [0, 0.06, -0.01],
          turn: [Math.PI / 2, 0, 0],
        })
        .add(ball(0.095), '#f4f1ea', { at: [0, 0.37, -0.01] })
        .build();
    case 2:
      return m
        .add(new ConeGeometry(0.43, 0.27, 22), '#ffdc7a', { at: [0, 0.2, 0] })
        .add(new ConeGeometry(0.3, 0.19, 22), '#fff0b5', { at: [0, 0.249, 0] })
        .add(new TorusGeometry(0.42, 0.018, 6, 26), '#c79a35', {
          at: [0, 0.068, 0],
          turn: [Math.PI / 2, 0, 0],
        })
        .add(new TorusGeometry(0.265, 0.018, 6, 20), color, {
          at: [0, 0, 0.01],
          turn: [0, Math.PI / 2, 0],
        })
        .build();
    default:
      return m
        .add(dome(0.29), color, { at: [0, -0.02, -0.02], scale: [1.02, 1.05, 1] })
        .add(ball(0.095), color, { at: [-0.15, 0.27, 0.07] })
        .add(ball(0.095), color, { at: [0.15, 0.27, 0.07] })
        .add(ball(0.062), '#ffffff', { at: [-0.155, 0.31, 0.12] })
        .add(ball(0.062), '#ffffff', { at: [0.155, 0.31, 0.12] })
        .add(ball(0.034), DARK, { at: [-0.155, 0.335, 0.165] })
        .add(ball(0.034), DARK, { at: [0.155, 0.335, 0.165] })
        .build();
  }
}

export function fighterModel(seat: number, color: string): FighterModel {
  const deep = darker(color, 0.14);
  const body = new Model()
    .add(new CapsuleGeometry(0.185, 0.14, 6, 14), color, { at: [0, 0.38, 0] })
    .add(new CylinderGeometry(0.195, 0.195, 0.055, 16), DARK, { at: [0, 0.29, 0] })
    .add(box(0.08, 0.06, 0.03), '#ffd257', { at: [0, 0.29, 0.195] })
    .add(new TorusGeometry(0.13, 0.05, 8, 16), lighter(color, 0.16), {
      at: [0, 0.54, 0],
      turn: [Math.PI / 2, 0, 0],
    })
    .add(box(0.24, 0.24, 0.12), deep, { at: [0, 0.4, -0.2] })
    .add(box(0.2, 0.07, 0.14), lighter(color, 0.1), { at: [0, 0.5, -0.2] })
    .build(0.3, 0.5);
  const head = new Model().add(ball(0.26), SKIN, { scale: [1.04, 0.96, 1] });
  for (const x of [-0.095, 0.095]) {
    head
      .add(ball(0.042), DARK, { at: [x, 0.005, 0.238], scale: [0.85, 1.35, 0.6] })
      .add(ball(0.014), '#ffffff', { at: [x + 0.012, 0.03, 0.264] })
      .add(ball(0.04), '#ff9c85', { at: [x * 1.75, -0.07, 0.19], scale: [1, 0.6, 0.6] });
  }
  return {
    body,
    head: head.build(),
    hat: hatModel(seat, color),
    arm: new Model()
      .add(new CapsuleGeometry(0.06, 0.1, 4, 10), color, { at: [0, -0.07, 0] })
      .add(ball(0.068), SKIN, { at: [0, -0.17, 0] })
      .build(),
    leg: new Model()
      .add(new CapsuleGeometry(0.075, 0.05, 4, 10), '#3b3f58', { at: [0, -0.06, 0] })
      .add(box(0.14, 0.1, 0.22), DARK, { at: [0, -0.15, 0.03] })
      .build(),
  };
}

/** A small flat heart facing +z. */
export function heartShape() {
  const s = new Shape();
  s.moveTo(0, -0.5);
  s.bezierCurveTo(-0.9, 0.1, -0.5, 0.62, 0, 0.25);
  s.bezierCurveTo(0.5, 0.62, 0.9, 0.1, 0, -0.5);
  return new ShapeGeometry(s, 6);
}
