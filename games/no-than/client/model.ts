/** Builds one mesh out of many coloured shapes, some of which turn on joints in the vertex shader (`crowd.ts`). */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  Color,
  ConeGeometry,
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

export type Three = readonly [number, number, number];

/** What drives a joint: walking, an idle beat that never stops, or a bite. */
export const DRIVES = { walk: 0, idle: 1, bite: 2 } as const;

export interface Joint {
  at: Three;
  axis: 'x' | 'y' | 'z';
  /** Radians either way, and how far behind the beat. */
  by: number;
  late?: number;
  drive?: keyof typeof DRIVES;
}

export interface Placing {
  at?: Three;
  turn?: Three;
  scale?: Three | number;
  /** Faceted instead of smooth. */
  flat?: boolean;
  joint?: Joint;
  /** How much it shines by itself. */
  glow?: number;
  /** Swings it sideways, more the farther back it is: tails and snakes. */
  wave?: number;
}

type Paint = string | readonly [string, string];

export class Model {
  private readonly places: number[] = [];
  private readonly facings: number[] = [];
  private readonly colours: number[] = [];
  private readonly pivots: number[] = [];
  private readonly swings: number[] = [];
  private readonly extras: number[] = [];
  /** Put on all that is added from now on. */
  private base = new Matrix4();
  private common: Placing = {};

  /** Adds what `make` adds, moved as a whole, with this for what it leaves open. */
  group(placing: Placing, make: (model: Model) => void): this {
    const { base, common } = this;
    this.base = base.clone().multiply(matrix(placing));
    this.common = { ...common, ...placing };
    make(this);
    this.base = base;
    this.common = common;
    return this;
  }

  /** `color` may be a pair: from the shape's foot to its top. */
  add(shape: BufferGeometry, color: Paint, placing: Placing = {}): this {
    const g = shape.index ? shape.toNonIndexed() : shape;
    g.computeBoundingBox();
    const { min, max } = g.boundingBox ?? { min: new Vector3(), max: new Vector3() };
    const [foot, top] = (typeof color === 'string' ? [color, color] : color).map(
      (c) => new Color(c),
    ) as [Color, Color];
    const joint = placing.joint ?? this.common.joint;
    const glow = placing.glow ?? this.common.glow ?? 0;
    const wave = placing.wave ?? this.common.wave ?? 0;
    const position = g.getAttribute('position');
    const mixed = new Color();
    for (let i = 0; i < position.count; i++) {
      mixed.lerpColors(foot, top, (position.getY(i) - min.y) / (max.y - min.y || 1));
      this.colours.push(mixed.r, mixed.g, mixed.b);
      this.pivots.push(...(joint?.at ?? [0, 0, 0]));
      this.swings.push(
        joint ? { x: 0, y: 1, z: 2 }[joint.axis] : 0,
        joint?.by ?? 0,
        joint?.late ?? 0,
        DRIVES[joint?.drive ?? 'walk'],
      );
      this.extras.push(glow, wave);
    }
    g.applyMatrix4(this.base.clone().multiply(matrix(placing)));
    if (placing.flat ?? this.common.flat) g.computeVertexNormals();
    for (const v of g.getAttribute('position').array) this.places.push(v);
    for (const v of g.getAttribute('normal').array) this.facings.push(v);
    g.dispose();
    shape.dispose();
    return this;
  }

  ball(color: Paint, at: Three, r: number | Three, more: Placing = {}): this {
    const [x, y, z] = typeof r === 'number' ? [r, r, r] : r;
    const big = Math.max(x, y, z);
    const [around, down] = big < 0.06 ? [7, 5] : big < 0.16 ? [10, 7] : [16, 11];
    return this.add(new SphereGeometry(1, around, down), color, { ...more, at, scale: [x, y, z] });
  }

  /** `foot` and `top` are its two radii. */
  tube(
    color: Paint,
    at: Three,
    [foot, top, tall]: Three,
    { sides = 9, ...more }: Placing & { sides?: number } = {},
  ): this {
    const shape =
      top === 0
        ? new ConeGeometry(foot, tall, sides)
        : new CylinderGeometry(top, foot, tall, sides);
    return this.add(shape, color, { ...more, at });
  }

  box(color: Paint, at: Three, size: Three, more: Placing = {}): this {
    return this.add(new BoxGeometry(...size), color, { flat: true, ...more, at });
  }

  /** A rounded rod; `long` between the middles of its ends. */
  rod(color: Paint, at: Three, r: number, long: number, more: Placing = {}): this {
    return this.add(new CapsuleGeometry(r, long, 3, 8), color, { ...more, at });
  }

  ring(color: Paint, at: Three, r: number, thick: number, more: Placing = {}): this {
    return this.add(new TorusGeometry(r, thick, 6, 20), color, { ...more, at });
  }

  /** A shape turned on a lathe: radius and height, from the foot up. */
  lathe(
    color: Paint,
    at: Three,
    line: readonly (readonly [number, number])[],
    more: Placing = {},
    sides = 16,
  ): this {
    return this.add(
      new LatheGeometry(
        line.map(([r, y]) => new Vector2(r, y)),
        sides,
      ),
      color,
      { ...more, at },
    );
  }

  /** A flat leaf, wing or cloth between points, seen from both sides. */
  sheet(color: Paint, points: readonly Three[], more: Placing = {}): this {
    const spots: number[] = [];
    for (let i = 1; i + 1 < points.length; i++) {
      const [a, b, c] = [points[0], points[i], points[i + 1]] as [Three, Three, Three];
      spots.push(...a, ...b, ...c, ...a, ...c, ...b);
    }
    const shape = new BufferGeometry();
    shape.setAttribute('position', new BufferAttribute(Float32Array.from(spots), 3));
    shape.computeVertexNormals();
    return this.add(shape, color, more);
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    const put = (name: string, list: number[], size: number) =>
      g.setAttribute(name, new BufferAttribute(Float32Array.from(list), size));
    put('position', this.places, 3);
    put('normal', this.facings, 3);
    put('color', this.colours, 3);
    put('aPivot', this.pivots, 3);
    put('aSwing', this.swings, 4);
    put('aExtra', this.extras, 2);
    return g;
  }
}

function matrix({ at, turn, scale = 1 }: Placing) {
  return new Matrix4().compose(
    new Vector3(...(at ?? [0, 0, 0])),
    new Quaternion().setFromEuler(new Euler(...(turn ?? [0, 0, 0]))),
    typeof scale === 'number' ? new Vector3(scale, scale, scale) : new Vector3(...scale),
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
