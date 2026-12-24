/** Small things that fly: mud, water, straw, feathers and petals, in one draw call. */
import {
  Color,
  Euler,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
} from 'three';

const MOST = 260;
const GONE = new Matrix4().makeScale(0, 0, 0);

interface Way {
  color: readonly string[];
  size: number;
  /** How it is stretched: straw is long, feathers flat. */
  shape: readonly [number, number, number];
  /** Up and outwards, cells a second. */
  up: number;
  out: number;
  fall: number;
  long: number;
}

export const WAYS = {
  mud: {
    color: ['#7d4f2f', '#9a6640', '#5f3b24'],
    size: 0.06,
    shape: [1, 1, 1],
    up: 2.6,
    out: 1.7,
    fall: 9,
    long: 0.6,
  },
  water: {
    color: ['#bfeaff', '#7fd0ee', '#ffffff'],
    size: 0.055,
    shape: [1, 1.3, 1],
    up: 3.6,
    out: 1.5,
    fall: 9,
    long: 0.7,
  },
  straw: {
    color: ['#f5c84f', '#e0a62f', '#ffe08a'],
    size: 0.05,
    shape: [0.35, 0.35, 3],
    up: 2.8,
    out: 1.8,
    fall: 6,
    long: 0.9,
  },
  feather: {
    color: ['#ffffff', '#f2ecd8'],
    size: 0.06,
    shape: [0.9, 0.2, 1.7],
    up: 1.8,
    out: 1,
    fall: 2,
    long: 1.1,
  },
  petal: {
    color: ['#ff6b6b', '#ffd23f', '#4fc3f7', '#8be04e', '#ff9ff3'],
    size: 0.065,
    shape: [1.2, 0.25, 1.2],
    up: 4.6,
    out: 1.6,
    fall: 5,
    long: 1.6,
  },
  puff: { color: ['#fff6e0'], size: 0.09, shape: [1, 1, 1], up: 0.7, out: 1, fall: 0, long: 0.35 },
} as const satisfies Record<string, Way>;

interface Bit {
  way: Way;
  at: Vector3;
  speed: Vector3;
  spin: Vector3;
  age: number;
  long: number;
  size: number;
}

const place = new Matrix4();
const turn = new Quaternion();
const angles = new Euler();
const size = new Vector3();
const paint = new Color();

export class Bits {
  readonly mesh = new InstancedMesh(new IcosahedronGeometry(1, 1), new MeshLambertMaterial(), MOST);
  private readonly bits: (Bit | null)[] = new Array(MOST).fill(null);
  private next = 0;
  busy = false;
  low = false;

  constructor() {
    this.mesh.frustumCulled = false;
    this.clear();
  }

  clear() {
    this.bits.fill(null);
    for (let i = 0; i < MOST; i++) this.mesh.setMatrixAt(i, GONE);
    for (let i = 0; i < MOST; i++) this.mesh.setColorAt(i, paint.set('#fff'));
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.visible = false;
    this.busy = false;
  }

  /** `towards` pushes them all one way. */
  burst(
    kind: keyof typeof WAYS,
    x: number,
    y: number,
    z: number,
    count: number,
    towards = { x: 0, z: 0 },
  ) {
    const way: Way = WAYS[kind];
    for (let n = 0; n < (this.low ? count / 2 : count); n++) {
      const i = this.next;
      this.next = (this.next + 1) % MOST;
      const a = Math.random() * Math.PI * 2;
      const out = way.out * (0.3 + Math.random() * 0.9);
      this.bits[i] = {
        way,
        at: new Vector3(x + Math.cos(a) * 0.12, y, z + Math.sin(a) * 0.12),
        speed: new Vector3(
          Math.cos(a) * out + towards.x,
          way.up * (0.4 + Math.random() * 0.7),
          Math.sin(a) * out + towards.z,
        ),
        spin: new Vector3(Math.random() * 9 - 4.5, Math.random() * 9 - 4.5, Math.random() * 6),
        age: 0,
        long: way.long * (0.7 + Math.random() * 0.6),
        size: way.size * (0.6 + Math.random() * 0.8),
      };
      this.mesh.setColorAt(
        i,
        paint.set(way.color[Math.floor(Math.random() * way.color.length)] ?? '#fff'),
      );
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.busy = true;
    this.mesh.visible = true;
  }

  move(dt: number) {
    if (!this.busy) return;
    this.busy = false;
    for (const [i, bit] of this.bits.entries()) {
      if (!bit) continue;
      bit.age += dt;
      if (bit.age >= bit.long) {
        this.bits[i] = null;
        this.mesh.setMatrixAt(i, GONE);
        this.busy = true;
        continue;
      }
      this.busy = true;
      bit.speed.y -= bit.way.fall * dt;
      bit.speed.multiplyScalar(1 - Math.min(1, dt * 1.2));
      bit.at.addScaledVector(bit.speed, dt);
      if (bit.at.y < 0.03) {
        bit.at.y = 0.03;
        bit.speed.set(0, 0, 0);
        bit.spin.set(0, 0, 0);
      }
      const { x, y, z } = bit.spin;
      const k = Math.min(1, (bit.long - bit.age) * 5) * bit.size;
      turn.setFromEuler(angles.set(x * bit.age, y * bit.age, z * bit.age));
      const [w, h, d] = bit.way.shape;
      this.mesh.setMatrixAt(i, place.compose(bit.at, turn, size.set(w * k, h * k, d * k)));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.visible = this.busy;
  }
}
