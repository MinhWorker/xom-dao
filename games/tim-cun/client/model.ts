/** Builds one mesh out of many coloured shapes, so a model is one draw call. */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  type Curve,
  Euler,
  Matrix4,
  Quaternion,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from 'three';

export type Three = readonly [number, number, number];

export interface Placing {
  at?: Three;
  turn?: Three;
  scale?: Three | number;
  /** Faceted instead of smooth. */
  flat?: boolean;
  /** The joint it moves with (`figures.ts`). */
  joint?: number;
}

export const placed = ({ at, turn, scale = 1 }: Placing) =>
  new Matrix4().compose(
    new Vector3(...(at ?? [0, 0, 0])),
    new Quaternion().setFromEuler(new Euler(...(turn ?? [0, 0, 0]))),
    typeof scale === 'number' ? new Vector3(scale, scale, scale) : new Vector3(...scale),
  );

/** Gathers coloured shapes into one geometry. */
export class Model {
  private readonly places: number[] = [];
  private readonly facings: number[] = [];
  private readonly colours: number[] = [];
  private readonly joints: number[] = [];

  /** `color` may be a pair: from the shape's foot to its top. */
  add(shape: BufferGeometry, color: string | readonly [string, string], placing: Placing = {}) {
    const g = shape.index ? shape.toNonIndexed() : shape;
    g.computeBoundingBox();
    const { min, max } = g.boundingBox ?? { min: new Vector3(), max: new Vector3() };
    const [foot, top] = (typeof color === 'string' ? [color, color] : color).map(
      (c) => new Color(c),
    ) as [Color, Color];
    const position = g.getAttribute('position');
    const mixed = new Color();
    for (let i = 0; i < position.count; i++) {
      const k = (position.getY(i) - min.y) / (max.y - min.y || 1);
      mixed.lerpColors(foot, top, k);
      this.colours.push(mixed.r, mixed.g, mixed.b);
      this.joints.push(placing.joint ?? 0);
    }
    g.applyMatrix4(placed(placing));
    if (placing.flat) g.computeVertexNormals();
    for (const v of g.getAttribute('position').array) this.places.push(v);
    for (const v of g.getAttribute('normal').array) this.facings.push(v);
    g.dispose();
    shape.dispose();
    return this;
  }

  build(jointed = false): BufferGeometry {
    const g = new BufferGeometry();
    const put = (name: string, list: number[]) =>
      g.setAttribute(name, new BufferAttribute(Float32Array.from(list), 3));
    put('position', this.places);
    put('normal', this.facings);
    put('color', this.colours);
    if (jointed) {
      const moves = new Uint16Array(this.joints.length * 4);
      const weights = new Float32Array(this.joints.length * 4);
      this.joints.forEach((joint, i) => {
        moves[i * 4] = joint;
        weights[i * 4] = 1;
      });
      g.setAttribute('skinIndex', new BufferAttribute(moves, 4));
      g.setAttribute('skinWeight', new BufferAttribute(weights, 4));
    }
    return g;
  }
}

/** A ball with as many faces as its size deserves. */
export const ball = (r: number) => {
  const [around, down] = r < 0.05 ? [9, 6] : r < 0.12 ? [14, 10] : [24, 16];
  return new SphereGeometry(r, around, down);
};

/** A tube along a curve that goes from one thickness to another. */
export function taper(curve: Curve<Vector3>, from: number, to: number, long = 14, round = 8) {
  const tube = new TubeGeometry(curve, long, 1, round);
  const at = tube.getAttribute('position');
  const spot = new Vector3();
  const middle = new Vector3();
  for (let i = 0; i <= long; i++) {
    curve.getPointAt(i / long, middle);
    const r = from + (to - from) * (i / long);
    for (let j = 0; j <= round; j++) {
      const n = i * (round + 1) + j;
      spot.fromBufferAttribute(at, n).sub(middle).multiplyScalar(r).add(middle);
      at.setXYZ(n, spot.x, spot.y, spot.z);
    }
  }
  return tube;
}

export const shade = (color: string, by: number) =>
  `#${new Color(color).offsetHSL(0, 0, by).getHexString()}`;

/** The same small number in [0, 1) every time for the same things. */
export function hash(...parts: number[]): number {
  let h = 2166136261;
  for (const part of parts) {
    h = Math.imul(h ^ (part | 0), 16777619);
    h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  }
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
