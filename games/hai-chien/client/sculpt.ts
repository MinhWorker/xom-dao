/** Coloured solids gathered into one mesh, each part with the joint it turns on. */
import { BufferAttribute, BufferGeometry } from 'three';
import { linear } from './light.js';

export type Vec = readonly [number, number, number];
type Flat = readonly (readonly [number, number])[];

/** What a part does by itself: a radar spins, a turret trains round, a wing beats. */
export const TURNS = { none: 0, spin: 1, train: 2, flap: 3 } as const;

/** A slice of a hull at `x`: half its width and its height, at the deck and at the waterline. */
export interface Rib {
  x: number;
  deck: number;
  water: number;
  top: number;
}

export class Sculpt {
  private readonly place: number[] = [];
  private readonly face: number[] = [];
  private readonly tint: number[] = [];
  private readonly joint: number[] = [];
  private readonly owner: number[] = [];
  private turn: [number, number, number] = [0, 0, 0];
  private shift: Vec = [0, 0, 0];
  private aim = 0;
  id = 0;

  /** Everything `build` adds is moved by `at` and turned by `heading` about y. */
  put(at: Vec, build: () => void, heading = 0) {
    const [shift, aim] = [this.shift, this.aim];
    const [x, y, z] = this.move(at);
    this.shift = [x, y, z];
    this.aim += heading;
    build();
    this.shift = shift;
    this.aim = aim;
  }

  /** Everything `build` adds turns by itself about the upright line through `x`, `z`. */
  joined(kind: keyof typeof TURNS, x: number, z: number, build: () => void) {
    const [px, , pz] = this.move([x, 0, z]);
    this.turn = [px, pz, TURNS[kind]];
    build();
    this.turn = [0, 0, 0];
  }

  private move([x, y, z]: Vec): [number, number, number] {
    const c = Math.cos(this.aim);
    const s = Math.sin(this.aim);
    return [this.shift[0] + c * x + s * z, this.shift[1] + y, this.shift[2] + c * z - s * x];
  }

  /** A flat face, its corners anticlockwise from outside. */
  poly(corners: readonly Vec[], color: string) {
    const at = corners.map((c) => this.move(c));
    const [a, b] = at as number[][] as [number[], number[]];
    let n = [0, 1, 0];
    for (let i = 2; i < at.length; i++) {
      const c = at[i] as number[];
      const u = [0, 1, 2].map((k) => (b[k] as number) - (a[k] as number)) as number[];
      const v = [0, 1, 2].map((k) => (c[k] as number) - (a[k] as number)) as number[];
      const w = [
        (u[1] as number) * (v[2] as number) - (u[2] as number) * (v[1] as number),
        (u[2] as number) * (v[0] as number) - (u[0] as number) * (v[2] as number),
        (u[0] as number) * (v[1] as number) - (u[1] as number) * (v[0] as number),
      ];
      const size = Math.hypot(...w);
      if (size > 1e-7) {
        n = w.map((k) => k / size);
        break;
      }
    }
    const rgb = linear(color);
    for (let i = 2; i < at.length; i++) {
      for (const p of [at[0], at[i - 1], at[i]] as number[][]) {
        this.place.push(...p);
        this.face.push(...n);
        this.tint.push(...rgb);
        this.joint.push(...this.turn);
        this.owner.push(this.id);
      }
    }
  }

  /** An outline (seen from above, clockwise on screen) raised from `low` to `high`. */
  prism(outline: Flat, low: number, high: number, side: string, top = side, inset = 0) {
    const cx = outline.reduce((s, p) => s + p[0], 0) / outline.length;
    const cz = outline.reduce((s, p) => s + p[1], 0) / outline.length;
    const upper = outline.map(
      ([x, z]) => [cx + (x - cx) * (1 - inset), cz + (z - cz) * (1 - inset)] as const,
    );
    this.poly(
      [...upper].reverse().map(([x, z]) => [x, high, z] as const),
      top,
    );
    for (const [i, [x, z]] of outline.entries()) {
      const j = (i + 1) % outline.length;
      const [nx, nz] = outline[j] as readonly [number, number];
      const [ux, uz] = upper[i] as readonly [number, number];
      const [vx, vz] = upper[j] as readonly [number, number];
      this.poly(
        [
          [x, low, z],
          [ux, high, uz],
          [vx, high, vz],
          [nx, low, nz],
        ],
        side,
      );
    }
  }

  /** A box standing on `at`; `inset` narrows its top. */
  box(at: Vec, size: Vec, color: string, top = color, inset = 0) {
    const [x, y, z] = at;
    const [w, h, d] = [size[0] / 2, size[1], size[2] / 2];
    this.prism(
      [
        [x - w, z - d],
        [x + w, z - d],
        [x + w, z + d],
        [x - w, z + d],
      ],
      y,
      y + h,
      color,
      top,
      inset,
    );
  }

  /** A round post standing on `at`. */
  post(at: Vec, radius: number, high: number, color: string, top = color, inset = 0, sides = 10) {
    this.prism(
      Array.from({ length: sides }, (_, i) => {
        const a = (i / sides) * Math.PI * 2;
        return [at[0] + Math.cos(a) * radius, at[2] + Math.sin(a) * radius] as const;
      }),
      at[1],
      at[1] + high,
      color,
      top,
      inset,
    );
  }

  /** A hull through its ribs, stern first: a painted foot, sides, a rail and the deck inside it. */
  hull(ribs: readonly Rib[], paint: { side: string; foot: string; rail: string; deck: string }) {
    for (let i = 1; i < ribs.length; i++) {
      const a = ribs[i - 1] as Rib;
      const b = ribs[i] as Rib;
      for (const s of [1, -1] as const) {
        const strip = (
          low: (r: Rib) => readonly [number, number],
          high: (r: Rib) => readonly [number, number],
          color: string,
        ) => {
          const [la, ha, lb, hb] = [low(a), high(a), low(b), high(b)];
          const quad: Vec[] = [
            [a.x, la[1], la[0] * s],
            [b.x, lb[1], lb[0] * s],
            [b.x, hb[1], hb[0] * s],
            [a.x, ha[1], ha[0] * s],
          ];
          this.poly(s > 0 ? quad : quad.reverse(), color);
        };
        const line = (r: Rib) => [mix(r.water, r.deck, 0.3), r.top * 0.3] as const;
        strip((r) => [r.water * 0.7, -0.22], line, paint.foot);
        strip(line, (r) => [r.deck, r.top], paint.side);
        strip(
          (r) => [r.deck, r.top],
          (r) => [r.deck * 0.86, r.top + 0.004],
          paint.rail,
        );
        strip(
          (r) => [r.deck * 0.86, r.top],
          (r) => [0, r.top + 0.012],
          paint.deck,
        );
      }
    }
    const stern = ribs[0] as Rib;
    this.poly(
      [
        [stern.x, -0.22, -stern.water * 0.7],
        [stern.x, -0.22, stern.water * 0.7],
        [stern.x, stern.top, stern.deck],
        [stern.x, stern.top, -stern.deck],
      ],
      paint.side,
    );
  }

  build() {
    const geometry = new BufferGeometry();
    for (const [name, from, size] of [
      ['position', this.place, 3],
      ['normal', this.face, 3],
      ['tint', this.tint, 3],
      ['joint', this.joint, 3],
      ['owner', this.owner, 1],
    ] as const)
      geometry.setAttribute(name, new BufferAttribute(new Float32Array(from), size));
    return geometry;
  }
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
