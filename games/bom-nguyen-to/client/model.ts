/** Builds one mesh out of many coloured shapes, so a model is one draw call. */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Euler,
  Matrix4,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three';

export type Three = readonly [number, number, number];

export interface Placing {
  at?: Three;
  turn?: Three;
  scale?: Three | number;
  /** Faceted instead of smooth. */
  flat?: boolean;
  /** The joint it moves with (`buddies.ts`). */
  joint?: number;
}

interface Part {
  /** Three corners to a triangle, as indices into this part's points. */
  corners: Uint32Array;
  place: Float32Array;
  facing: Float32Array;
  colors: Float32Array;
  joint: number;
}

const cornersOf = (g: BufferGeometry) =>
  Uint32Array.from(g.index ? g.index.array : g.getAttribute('position').array.keys()).subarray(
    0,
    g.index ? g.index.count : g.getAttribute('position').count,
  );

const matrixOf = ({ at, turn, scale }: Placing) => {
  const s = scale ?? 1;
  return new Matrix4().compose(
    new Vector3(...(at ?? [0, 0, 0])),
    new Quaternion().setFromEuler(new Euler(...(turn ?? [0, 0, 0]))),
    typeof s === 'number' ? new Vector3(s, s, s) : new Vector3(...s),
  );
};

/** Gathers coloured shapes into one geometry. */
export class Model {
  private readonly parts: Part[] = [];

  /** Add from the inside out: what is added last is drawn first, so what it hides costs no shading. */
  add(shape: BufferGeometry, color: string, placing: Placing = {}) {
    const g = placing.flat && shape.index ? shape.toNonIndexed() : shape.clone();
    g.applyMatrix4(matrixOf(placing));
    if (placing.flat) g.computeVertexNormals();
    const place = g.getAttribute('position').array as Float32Array;
    const { r, g: green, b } = new Color(color);
    const colors = new Float32Array(place.length);
    for (let i = 0; i < colors.length; i += 3) colors.set([r, green, b], i);
    this.parts.push({
      corners: cornersOf(g),
      place,
      facing: g.getAttribute('normal').array as Float32Array,
      colors,
      joint: placing.joint ?? 0,
    });
    g.dispose();
    return this;
  }

  /** Adds a built model whole, its colours times `tone`. */
  put(model: BufferGeometry, placing: Placing = {}, tone = 1) {
    const g = model.clone().applyMatrix4(matrixOf(placing));
    this.parts.push({
      corners: cornersOf(g),
      place: g.getAttribute('position').array as Float32Array,
      facing: g.getAttribute('normal').array as Float32Array,
      colors: (g.getAttribute('color').array as Float32Array).map((c) => c * tone),
      joint: 0,
    });
    g.dispose();
    return this;
  }

  /** Drops the triangles that face none of the ways `seen` from: what never turns needs no back. */
  shed(seen: readonly Three[]) {
    const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
    for (const part of this.parts) {
      const kept: number[] = [];
      for (let i = 0; i < part.corners.length; i += 3) {
        const three = part.corners.subarray(i, i + 3);
        const [p, q, r] = three as unknown as Three;
        a.fromArray(part.place, p * 3);
        b.fromArray(part.place, q * 3).sub(a);
        c.fromArray(part.place, r * 3).sub(a);
        b.cross(c);
        if (seen.some(([x, y, z]) => b.x * x + b.y * y + b.z * z > 0)) kept.push(...three);
      }
      part.corners = Uint32Array.from(kept);
    }
    return this;
  }

  /** `shade` darkens it towards the grass: that much at `y` 0, nothing from `clear` up. */
  build(shade = 0, clear = 0.6, joints = false) {
    const parts = [...this.parts].reverse();
    const size = parts.reduce((n, p) => n + p.place.length, 0);
    const [place, facing, colors] = [0, 0, 0].map(() => new Float32Array(size)) as [
      Float32Array,
      Float32Array,
      Float32Array,
    ];
    const corners = new Uint32Array(parts.reduce((n, p) => n + p.corners.length, 0));
    const moves = joints ? new Uint16Array((size / 3) * 4) : null;
    let from = 0;
    let drawn = 0;
    for (const part of parts) {
      for (const corner of part.corners) corners[drawn++] = corner + from / 3;
      place.set(part.place, from);
      facing.set(part.facing, from);
      colors.set(part.colors, from);
      for (let i = 0; moves && i < part.place.length / 3; i++)
        moves[(from / 3 + i) * 4] = part.joint;
      from += part.place.length;
    }
    for (let i = 0; i < size; i++) {
      const y = place[i - (i % 3) + 1] as number;
      colors[i] = (colors[i] as number) * (1 - shade * Math.max(0, 1 - Math.max(0, y) / clear));
    }
    const g = new BufferGeometry();
    g.setIndex(new BufferAttribute(corners, 1));
    g.setAttribute('position', new BufferAttribute(place, 3));
    g.setAttribute('normal', new BufferAttribute(facing, 3));
    g.setAttribute('color', new BufferAttribute(colors, 3));
    if (moves) {
      const weights = new Float32Array(moves.length);
      for (let i = 0; i < weights.length; i += 4) weights[i] = 1;
      g.setAttribute('skinIndex', new BufferAttribute(moves, 4));
      g.setAttribute('skinWeight', new BufferAttribute(weights, 4));
    }
    return g;
  }
}

/** A ball with as many faces as its size deserves, times `detail` each way. */
export const ball = (r: number, detail = 1) => {
  const [around, down] = r < 0.08 ? [7, 5] : r < 0.12 ? [10, 7] : [16, 11];
  return new SphereGeometry(r, around * detail, down * detail);
};

export const darker = (color: string, by: number) =>
  `#${new Color(color).offsetHSL(0, 0.02, -by).getHexString()}`;
export const lighter = (color: string, by: number) =>
  `#${new Color(color).offsetHSL(0, 0, by).getHexString()}`;

/** A steady number from 0 to 1 for `n`, for what should differ between things but not move. */
export const quirk = (n: number, salt = 0) => {
  const s = Math.sin(n * 127.1 + salt * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
