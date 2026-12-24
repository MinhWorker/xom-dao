/**
 * Solids built from triangles, for the household things. The rules cast their shadows and the client
 * draws them, so everything here uses only arithmetic that is the same everywhere.
 */
import { cos, sin } from '@xomdao/solo';

export type Vec = readonly [number, number, number];
export type Point = readonly [number, number];

export interface Mesh {
  /** x, y, z of each corner. */
  readonly at: number[];
  /** Three corners a triangle. */
  readonly faces: number[];
  /** The paint of each triangle: a place in the thing's own list of colours. */
  readonly paint: number[];
}

const TAU = 6.283185307179586;

export class Builder {
  readonly mesh: Mesh = { at: [], faces: [], paint: [] };
  private colour = 0;

  /** What follows wears colour `n`. */
  wear(n: number): this {
    this.colour = n;
    return this;
  }

  private corner(x: number, y: number, z: number): number {
    this.mesh.at.push(x, y, z);
    return this.mesh.at.length / 3 - 1;
  }

  private face(a: number, b: number, c: number) {
    this.mesh.faces.push(a, b, c);
    this.mesh.paint.push(this.colour);
  }

  private quad(a: number, b: number, c: number, d: number) {
    this.face(a, b, c);
    this.face(a, c, d);
  }

  /** A profile of [radius, height] from bottom to top, turned about the upright axis. */
  lathe(profile: readonly Point[], { seg = 24, x = 0, y = 0, z = 0, deep = 1 } = {}): this {
    const rings = profile.map(([r, h]) => {
      if (r === 0) return [this.corner(x, y + h, z)];
      const ring: number[] = [];
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * TAU;
        ring.push(this.corner(x + sin(a) * r, y + h, z + cos(a) * r * deep));
      }
      return ring;
    });
    for (let k = 1; k < rings.length; k++) {
      const low = rings[k - 1] as number[];
      const high = rings[k] as number[];
      for (let i = 0; i < seg; i++) {
        const j = (i + 1) % seg;
        const [a, b] = [low[i] ?? (low[0] as number), low[j] ?? (low[0] as number)];
        const [d, c] = [high[i] ?? (high[0] as number), high[j] ?? (high[0] as number)];
        if (low.length === 1) this.face(a, c, d);
        else if (high.length === 1) this.face(a, b, d);
        else this.quad(a, b, c, d);
      }
    }
    return this;
  }

  ball(rx: number, ry: number, rz: number, { x = 0, y = 0, z = 0, seg = 20 } = {}): this {
    const rows = Math.round(seg * 0.6);
    const profile: Point[] = [];
    for (let i = 0; i <= rows; i++) {
      const a = (i / rows) * (TAU / 2);
      profile.push([i === 0 || i === rows ? 0 : sin(a) * rx, -cos(a) * ry]);
    }
    return this.lathe(profile, { seg, x, y, z, deep: rz / rx });
  }

  /** A round rod along a path; `radii` is one for all or one for each point. */
  tube(
    path: readonly Vec[],
    radii: number | readonly number[],
    { seg = 8, loop = false } = {},
  ): this {
    const n = path.length;
    const point = (i: number) => path[loop ? (i + n) % n : Math.max(0, Math.min(n - 1, i))] as Vec;
    const rings: number[][] = [];
    for (let i = 0; i < n; i++) {
      const [a, b, p] = [point(i - 1), point(i + 1), point(i)];
      const along = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
      const side = unit(cross(along, Math.abs(along[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]));
      const up = cross(side, along);
      const r = typeof radii === 'number' ? radii : (radii[i] as number);
      const ring: number[] = [];
      for (let k = 0; k < seg; k++) {
        const c = cos((k / seg) * TAU) * r;
        const s = sin((k / seg) * TAU) * r;
        ring.push(
          this.corner(
            p[0] + side[0] * c + up[0] * s,
            p[1] + side[1] * c + up[1] * s,
            p[2] + side[2] * c + up[2] * s,
          ),
        );
      }
      rings.push(ring);
    }
    for (let i = 0; i < (loop ? n : n - 1); i++) {
      const [a, b] = [rings[i] as number[], rings[(i + 1) % n] as number[]];
      for (let k = 0; k < seg; k++) {
        const j = (k + 1) % seg;
        this.quad(a[k] as number, a[j] as number, b[j] as number, b[k] as number);
      }
    }
    if (!loop) {
      for (const [ring, flip] of [
        [rings[0], true],
        [rings[n - 1], false],
      ] as [number[], boolean][]) {
        for (let k = 1; k < seg - 1; k++) {
          const [a, b, c] = [ring[0], ring[k], ring[k + 1]] as [number, number, number];
          if (flip) this.face(a, c, b);
          else this.face(a, b, c);
        }
      }
    }
    return this;
  }

  /** A flat outline (either way round) as a board `thick` deep, its middle at depth `z`. */
  board(outline: readonly Point[], thick: number, { z = 0 } = {}): this {
    const line = area(outline) < 0 ? [...outline].reverse() : outline;
    const front = line.map(([x, y]) => this.corner(x, y, z + thick / 2));
    const back = line.map(([x, y]) => this.corner(x, y, z - thick / 2));
    for (const [a, b, c] of triangles(line)) {
      this.face(front[a] as number, front[b] as number, front[c] as number);
      this.face(back[a] as number, back[c] as number, back[b] as number);
    }
    for (let i = 0; i < line.length; i++) {
      const j = (i + 1) % line.length;
      this.quad(front[i] as number, back[i] as number, back[j] as number, front[j] as number);
    }
    return this;
  }

  /** The skin between two outlines of as many corners, at two depths. */
  sleeve(near: readonly Point[], z0: number, far: readonly Point[], z1: number): this {
    const a = near.map(([x, y]) => this.corner(x, y, z0));
    const b = far.map(([x, y]) => this.corner(x, y, z1));
    a.forEach((p, i) => {
      const j = (i + 1) % a.length;
      this.quad(p, a[j] as number, b[j] as number, b[i] as number);
    });
    return this;
  }
}

const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = ([x, y, z]: Vec): Vec => {
  const l = Math.sqrt(x * x + y * y + z * z) || 1;
  return [x / l, y / l, z / l];
};

function area(line: readonly Point[]): number {
  let sum = 0;
  line.forEach(([x, y], i) => {
    const [u, v] = line[(i + 1) % line.length] as Point;
    sum += x * v - u * y;
  });
  return sum / 2;
}

const turnOf = (a: Point, b: Point, c: Point) =>
  (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

/** Cuts a counterclockwise outline into triangles, ear by ear. */
export function triangles(line: readonly Point[]): [number, number, number][] {
  const left = line.map((_, i) => i);
  const out: [number, number, number][] = [];
  const at = (i: number) => line[i] as Point;
  while (left.length > 3) {
    let cut = -1;
    for (let k = 0; k < left.length && cut < 0; k++) {
      const a = left[(k + left.length - 1) % left.length] as number;
      const b = left[k] as number;
      const c = left[(k + 1) % left.length] as number;
      if (turnOf(at(a), at(b), at(c)) <= 1e-9) continue;
      const clear = left.every(
        (i) =>
          i === a ||
          i === b ||
          i === c ||
          turnOf(at(a), at(b), at(i)) < 0 ||
          turnOf(at(b), at(c), at(i)) < 0 ||
          turnOf(at(c), at(a), at(i)) < 0,
      );
      if (clear) {
        out.push([a, b, c]);
        cut = k;
      }
    }
    left.splice(cut < 0 ? 0 : cut, 1);
  }
  out.push(left as [number, number, number]);
  return out;
}

/** A smooth curve through points, `per` steps between each two (Catmull-Rom). */
export function curve(points: readonly Vec[], per = 5, loop = false): Vec[] {
  const n = points.length;
  const get = (i: number) => points[loop ? (i + n) % n : Math.max(0, Math.min(n - 1, i))] as Vec;
  const out: Vec[] = [];
  for (let i = 0; i < (loop ? n : n - 1); i++) {
    const [a, b, c, d] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const mix = (j: 0 | 1 | 2) =>
        b[j] +
        0.5 *
          t *
          (c[j] -
            a[j] +
            t * (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j] + t * (3 * (b[j] - c[j]) + d[j] - a[j])));
      out.push([mix(0), mix(1), mix(2)]);
    }
  }
  if (!loop) out.push(get(n - 1));
  return out;
}

/** The same for a closed flat outline. */
export const outline = (points: readonly Point[], per = 4): Point[] =>
  curve(
    points.map(([x, y]): Vec => [x, y, 0]),
    per,
    true,
  ).map(([x, y]): Point => [x, y]);
