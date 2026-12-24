/** Builds one mesh out of many coloured shapes, so that a model is one draw call. */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  Euler,
  ExtrudeGeometry,
  Matrix4,
  Quaternion,
  Shape,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import type { Sign } from './looks.js';

export type Three = readonly [number, number, number];

export interface Placing {
  at?: Three;
  turn?: Three;
  scale?: Three | number;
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

  get size() {
    return this.places.length;
  }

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
      mixed.lerpColors(foot, top, (position.getY(i) - min.y) / (max.y - min.y || 1));
      this.colours.push(mixed.r, mixed.g, mixed.b);
    }
    g.applyMatrix4(placed(placing));
    for (const v of g.getAttribute('position').array) this.places.push(v);
    for (const v of g.getAttribute('normal').array) this.facings.push(v);
    g.dispose();
    shape.dispose();
    return this;
  }

  box(w: number, h: number, d: number, color: string, at: Three, turn?: Three) {
    return this.add(new BoxGeometry(w, h, d), color, { at, turn });
  }

  /** A round bar between two points. */
  bar(from: Three, to: Three, r: number, color: string, end = r, sides = 8) {
    const [a, b] = [new Vector3(...from), new Vector3(...to)];
    const shape = new CylinderGeometry(end, r, a.distanceTo(b), sides);
    shape.applyQuaternion(
      new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), b.clone().sub(a).normalize()),
    );
    shape.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    return this.add(shape, color);
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    const put = (name: string, list: number[]) =>
      g.setAttribute(name, new BufferAttribute(Float32Array.from(list), 3));
    put('position', this.places);
    put('normal', this.facings);
    put('color', this.colours);
    return g;
  }
}

export const ball = (r: number) => {
  const [around, down] = r < 0.05 ? [6, 5] : r < 0.12 ? [10, 7] : r < 0.5 ? [14, 10] : [20, 14];
  return new SphereGeometry(r, around, down);
};

export const disc = (r: number, h: number, sides = 20) => new CylinderGeometry(r, r, h, sides);

/** A slab lying flat with round corners and a soft rim: `w` along x, `d` along z, its foot at 0. */
export function slab(w: number, h: number, d: number, r: number, soft = 0.03) {
  const s = new Shape();
  const [x, y] = [w / 2 - soft, d / 2 - soft];
  const c = Math.min(r, x, y);
  s.moveTo(-x + c, -y);
  s.lineTo(x - c, -y);
  s.quadraticCurveTo(x, -y, x, -y + c);
  s.lineTo(x, y - c);
  s.quadraticCurveTo(x, y, x - c, y);
  s.lineTo(-x + c, y);
  s.quadraticCurveTo(-x, y, -x, y - c);
  s.lineTo(-x, -y + c);
  s.quadraticCurveTo(-x, -y, -x + c, -y);
  const g = new ExtrudeGeometry(s, {
    depth: Math.max(0.001, h - soft * 2),
    bevelEnabled: true,
    bevelSize: soft,
    bevelThickness: soft,
    bevelSegments: 2,
    curveSegments: 5,
  });
  return g.rotateX(-Math.PI / 2).translate(0, soft, 0);
}

/** A bent bar through some points. */
export const bent = (points: readonly Three[], r: number, long = 14, round = 7) =>
  new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), long, r, round);

/** A sign as a flat plate about `r` wide each way, its foot at 0. */
export function plate(sign: Sign, r: number, h: number) {
  const s = new Shape();
  const ring = (n: number, at: (i: number) => [number, number]) => {
    for (let i = 0; i < n; i++) {
      const [x, y] = at(i);
      if (i) s.lineTo(x * r, y * r);
      else s.moveTo(x * r, y * r);
    }
  };
  switch (sign) {
    case 'star':
      ring(10, (i) => {
        const a = Math.PI / 2 + (i * Math.PI) / 5;
        const k = i % 2 ? 0.46 : 1.08;
        return [Math.cos(a) * k, Math.sin(a) * k];
      });
      break;
    case 'triangle':
      ring(3, (i) => {
        const a = Math.PI / 2 + (i * Math.PI * 2) / 3;
        return [Math.cos(a) * 1.12, Math.sin(a) * 1.12 - 0.18];
      });
      break;
    case 'square':
      ring(4, (i) => [i === 0 || i === 3 ? -0.8 : 0.8, i < 2 ? -0.8 : 0.8]);
      break;
    case 'leaf':
      s.moveTo(-0.85 * r, -0.85 * r);
      s.quadraticCurveTo(-1.05 * r, 0.8 * r, 0.9 * r, 0.9 * r);
      s.quadraticCurveTo(1.05 * r, -0.8 * r, -0.85 * r, -0.85 * r);
      break;
    case 'moon':
      s.absarc(0, 0, r * 0.98, Math.PI * 0.3, Math.PI * 1.7, false);
      s.quadraticCurveTo(-0.35 * r, 0, Math.cos(Math.PI * 0.3) * r, Math.sin(Math.PI * 0.3) * r);
      break;
    case 'heart':
      s.moveTo(0, -0.95 * r);
      s.bezierCurveTo(-1.7 * r, 0.25 * r, -0.75 * r, 1.4 * r, 0, 0.5 * r);
      s.bezierCurveTo(0.75 * r, 1.4 * r, 1.7 * r, 0.25 * r, 0, -0.95 * r);
      break;
    case 'ring': {
      s.absarc(0, 0, r * 0.95, 0, Math.PI * 2, false);
      const hole = new Shape();
      hole.absarc(0, 0, r * 0.45, 0, Math.PI * 2, true);
      s.holes.push(hole);
      break;
    }
  }
  return new ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 10 }).rotateX(
    -Math.PI / 2,
  );
}

/** The same small number in [0, 1) every time for the same things. */
export function hash(...parts: number[]): number {
  let h = 2166136261;
  for (const part of parts) {
    h = Math.imul(h ^ (part | 0), 16777619);
    h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  }
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
