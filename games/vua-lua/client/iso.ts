/**
 * Drawing in the isometric view, in the manner of a woodblock print: flat colours in ink outlines.
 * A point is (u, v, z): `u` runs down to the right, `v` down to the left, `z` up. One unit is 64 px
 * wide and 32 px tall on the ground.
 */
import { INK } from './icons.js';

export type Ctx = CanvasRenderingContext2D;
export type P3 = readonly [u: number, v: number, z: number];

export const UNIT = 32;
export const isoX = (u: number, v: number) => (u - v) * UNIT;
export const isoY = (u: number, v: number, z = 0) => ((u + v) * UNIT) / 2 - z;

/** A repeatable scatter: the same seed always paints the same tuft. */
export function scatter(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

export class Iso {
  constructor(
    readonly c: Ctx,
    readonly line = 1.7,
  ) {
    c.lineJoin = 'round';
    c.lineCap = 'round';
  }

  path(points: readonly P3[]) {
    this.c.beginPath();
    for (const [i, [u, v, z]] of points.entries()) {
      if (i) this.c.lineTo(isoX(u, v), isoY(u, v, z));
      else this.c.moveTo(isoX(u, v), isoY(u, v, z));
    }
  }

  poly(points: readonly P3[], fill: string, line = this.line) {
    this.path(points);
    this.c.closePath();
    this.c.fillStyle = fill;
    this.c.fill();
    this.ink(line);
  }

  ink(width = this.line, color = INK) {
    if (width <= 0) return;
    this.c.lineWidth = width;
    this.c.strokeStyle = color;
    this.c.stroke();
  }

  lines(points: readonly (readonly [P3, P3])[], color: string, width: number) {
    const { c } = this;
    c.beginPath();
    for (const [a, b] of points) {
      c.moveTo(isoX(a[0], a[1]), isoY(...a));
      c.lineTo(isoX(b[0], b[1]), isoY(...b));
    }
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }

  /** A block from (u0, v0) to (u1, v1), with its lit left, dark right and top faces. */
  box(
    [u0, v0, u1, v1]: readonly [number, number, number, number],
    z0: number,
    z1: number,
    [left, right, top]: readonly [string, string, string],
  ) {
    this.poly(
      [
        [u0, v1, z0],
        [u1, v1, z0],
        [u1, v1, z1],
        [u0, v1, z1],
      ],
      left,
    );
    this.poly(
      [
        [u1, v1, z0],
        [u1, v0, z0],
        [u1, v0, z1],
        [u1, v1, z1],
      ],
      right,
    );
    this.poly(
      [
        [u0, v0, z1],
        [u1, v0, z1],
        [u1, v1, z1],
        [u0, v1, z1],
      ],
      top,
    );
  }

  /** A round thing standing on the ground: a jar, a pot, a millstone. */
  drum(u: number, v: number, z: number, r: number, h: number, side: string, top: string) {
    const { c } = this;
    const x = isoX(u, v);
    const y = isoY(u, v, z);
    c.beginPath();
    c.ellipse(x, y, r, r / 2, 0, 0, Math.PI);
    c.lineTo(x - r, y - h);
    c.ellipse(x, y - h, r, r / 2, 0, Math.PI, 0, true);
    c.closePath();
    c.fillStyle = side;
    c.fill();
    this.ink();
    c.beginPath();
    c.ellipse(x, y - h, r, r / 2, 0, 0, Math.PI * 2);
    c.fillStyle = top;
    c.fill();
    this.ink();
  }

  oval(x: number, y: number, rx: number, ry: number, fill: string, line = this.line) {
    this.c.beginPath();
    this.c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    this.c.fillStyle = fill;
    this.c.fill();
    this.ink(line);
  }

  /** Any shape from SVG path data, in px around a point of the ground. */
  shape(d: string, fill: string | null, x = 0, y = 0, line = this.line, scale = 1) {
    const { c } = this;
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    const path = new Path2D(d);
    if (fill) {
      c.fillStyle = fill;
      c.fill(path);
    }
    if (line > 0) {
      c.lineWidth = line / scale;
      c.strokeStyle = INK;
      c.stroke(path);
    }
    c.restore();
  }
}

const mix3 = (a: P3, b: P3, t: number): P3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

export type RoofKind = 'rom' | 'ngoi';
const ROOFS = {
  rom: { lit: '#ecc766', dark: '#c99a3f', mark: '#a9741d', ridge: '#d9ab4c' },
  ngoi: { lit: '#c25638', dark: '#96402a', mark: '#7c2f1d', ridge: '#8c3a26' },
};

/** One slope of a roof, a to b along the eave and c to d along the ridge, thatched or tiled. */
function slope(iso: Iso, [a, b, c, d]: readonly [P3, P3, P3, P3], kind: RoofKind, fill: string) {
  const { mark } = ROOFS[kind];
  if (kind === 'rom') {
    const n = 13;
    const edge: P3[] = [];
    for (let i = 0; i <= n; i++) {
      const [u, v, z] = mix3(a, b, i / n);
      edge.push([u, v, z - (i % 2 ? 4.5 : 0)]);
    }
    iso.poly([...edge, c, d], fill);
    const strokes: [P3, P3][] = [];
    for (let i = 1; i < n; i++) {
      const low = mix3(a, b, i / n);
      const high = mix3(d, c, i / n);
      strokes.push([mix3(low, high, 0.06), mix3(low, high, i % 3 ? 0.42 : 0.62)]);
      if (i % 2) strokes.push([mix3(low, high, 0.62), mix3(low, high, 0.88)]);
    }
    iso.lines(strokes, mark, 1.1);
    return;
  }
  iso.poly([a, b, c, d], fill);
  const rows: [P3, P3][] = [];
  for (let r = 1; r < 5; r++) rows.push([mix3(a, d, r / 5), mix3(b, c, r / 5)]);
  for (let r = 0; r < 5; r++) {
    for (let i = 0; i < 9; i++) {
      const t = (i + (r % 2 ? 0.5 : 0)) / 9;
      if (t <= 0.02) continue;
      const low = mix3(a, b, t);
      const high = mix3(d, c, t);
      rows.push([mix3(low, high, r / 5), mix3(low, high, (r + 0.75) / 5)]);
    }
  }
  iso.lines(rows, mark, 1);
}

export interface House {
  /** Its footprint: centred, `w` along u and `d` along v. */
  w: number;
  d: number;
  h: number;
  /** How far the ridge is over the walls. */
  rise: number;
  roof: RoofKind;
  wall: 'tre' | 'gach' | 'voi';
  /** Posts instead of walls. */
  open?: boolean;
  /** Along u, where the door of the left wall is; none without it. */
  door?: number;
  window?: boolean;
  chimney?: boolean;
}

const WALLS = {
  tre: { lit: '#e0bf7c', dark: '#b98f50', mark: '#96703a' },
  gach: { lit: '#cc7f5a', dark: '#a35d3f', mark: '#83452c' },
  voi: { lit: '#f0dca6', dark: '#cbb072', mark: '#b39654' },
};

/** A village house with a gabled roof, its ridge along u. */
export function house(iso: Iso, h: House) {
  const [u0, u1, v0, v1] = [-h.w / 2, h.w / 2, -h.d / 2, h.d / 2];
  const wall = WALLS[h.wall];
  const roof = ROOFS[h.roof];
  if (h.open) {
    iso.poly(
      [
        [u0, v0, 3],
        [u1, v0, 3],
        [u1, v1, 3],
        [u0, v1, 3],
      ],
      '#cda873',
    );
    iso.poly(
      [
        [u0, v0, 3],
        [u1, v0, 3],
        [u1, v0, h.h],
        [u0, v0, h.h],
      ],
      wall.dark,
    );
    iso.poly(
      [
        [u0, v0, 3],
        [u0, v1, 3],
        [u0, v1, h.h],
        [u0, v0, h.h],
      ],
      wall.dark,
    );
  } else {
    iso.poly(
      [
        [u0, v1, 0],
        [u1, v1, 0],
        [u1, v1, h.h],
        [u0, v1, h.h],
      ],
      wall.lit,
    );
    iso.poly(
      [
        [u1, v1, 0],
        [u1, v0, 0],
        [u1, v0, h.h],
        [u1, 0, h.h + h.rise],
        [u1, v1, h.h],
      ],
      wall.dark,
    );
    const marks: [P3, P3][] = [];
    if (h.wall === 'tre') {
      for (let i = 1; i < 12; i++) {
        const u = u0 + ((u1 - u0) * i) / 12;
        marks.push([
          [u, v1, 0],
          [u, v1, h.h],
        ]);
      }
      for (let i = 1; i < 9; i++) {
        const v = v0 + ((v1 - v0) * i) / 9;
        marks.push([
          [u1, v, 0],
          [u1, v, h.h + h.rise * (1 - Math.abs(v) / v1) - 2],
        ]);
      }
    } else if (h.wall === 'gach') {
      for (let z = 6; z < h.h; z += 6) {
        marks.push(
          [
            [u0, v1, z],
            [u1, v1, z],
          ],
          [
            [u1, v0, z],
            [u1, v1, z],
          ],
        );
        for (let i = 0; i < 7; i++) {
          const t = (i + (z % 12 ? 0.5 : 0.1)) / 7;
          marks.push([
            [u0 + (u1 - u0) * t, v1, z - 6],
            [u0 + (u1 - u0) * t, v1, z],
          ]);
        }
      }
    } else
      marks.push(
        [
          [u0, v1, 7],
          [u1, v1, 7],
        ],
        [
          [u1, v0, 7],
          [u1, v1, 7],
        ],
      );
    iso.lines(marks, wall.mark, 0.9);
    if (h.door !== undefined) {
      const at = h.door;
      const top = h.h * 0.78;
      iso.poly(
        [
          [at - 0.24, v1, 0],
          [at + 0.24, v1, 0],
          [at + 0.24, v1, top],
          [at - 0.24, v1, top],
        ],
        '#6b3a22',
      );
      iso.lines(
        [
          [
            [at, v1, 0],
            [at, v1, top],
          ],
        ],
        INK,
        1.2,
      );
    }
    if (h.window) {
      const z = h.h * 0.36;
      const pane = (a: P3, b: P3) =>
        iso.poly([a, b, [b[0], b[1], z + 13], [a[0], a[1], z + 13]], '#4c6b63');
      const at = (h.door ?? 0) > 0 ? u0 * 0.5 : u1 * 0.5;
      pane([at - 0.2, v1, z], [at + 0.2, v1, z]);
      pane([u1, 0.22, z], [u1, -0.22, z]);
    }
  }
  const o = 0.2;
  const drop = (h.rise / (h.d / 2)) * o;
  const ridge = h.h + h.rise + 2;
  const eave = h.h - drop + 2;
  const [ru0, ru1] = [u0 - o, u1 + o];
  slope(
    iso,
    [
      [ru0, v0 - o, eave],
      [ru1, v0 - o, eave],
      [ru1, 0, ridge],
      [ru0, 0, ridge],
    ],
    h.roof,
    roof.dark,
  );
  if (h.open) {
    for (const [u, v] of [
      [u0, v1],
      [u1, v0],
      [u1, v1],
    ] as const)
      post(iso, u, v, h.h + 1);
  }
  slope(
    iso,
    [
      [ru0, v1 + o, eave],
      [ru1, v1 + o, eave],
      [ru1, 0, ridge],
      [ru0, 0, ridge],
    ],
    h.roof,
    roof.lit,
  );
  iso.poly(
    [
      [ru1, v1 + o, eave],
      [ru1, 0, ridge],
      [ru1, v0 - o, eave],
      [ru1, v0 - o + 0.06, eave - 3],
      [ru1, 0, ridge - 7],
      [ru1, v1 + o - 0.06, eave - 3],
    ],
    roof.ridge,
  );
  iso.lines(
    [
      [
        [ru0, 0, ridge],
        [ru1, 0, ridge],
      ],
    ],
    INK,
    4.4,
  );
  iso.lines(
    [
      [
        [ru0, 0, ridge],
        [ru1, 0, ridge],
      ],
    ],
    roof.ridge,
    2,
  );
  if (h.chimney) {
    const u = u0 * 0.45;
    const at = [u - 0.15, 0.12, u + 0.15, 0.42] as const;
    iso.box(at, ridge - 10, ridge + 17, ['#b5674a', '#8a4a33', '#3b2a22']);
  }
}

export function post(iso: Iso, u: number, v: number, h: number, color = '#8a5a35') {
  iso.lines(
    [
      [
        [u, v, 0],
        [u, v, h],
      ],
    ],
    INK,
    5.6,
  );
  iso.lines(
    [
      [
        [u, v, 1],
        [u, v, h - 1],
      ],
    ],
    color,
    2.8,
  );
}
