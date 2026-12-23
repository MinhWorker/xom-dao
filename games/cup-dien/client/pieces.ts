/** The things on the board, built in code: slabs, junction boxes, houses, transformers, puddles. */
import * as THREE from 'three';
import type { Line } from '../server/game/model.js';
import { at, hash, lathe, Model } from './build.js';
import { REACH } from './layout.js';

export const LINE_GLOW = ['#ff9f2e', '#2fc4ff'] as const;
export const LINE_PAINT = ['#d98a1c', '#2b9fc4'] as const;

/** The top of a slab, and the height of the wires. */
export const SLAB_Y = 0.2;
export const WIRE_Y = 0.42;

const CONCRETE = ['#5d6878', '#586373', '#626c7a'];
const PAVING = '#77706a';
const PORCELAIN = '#f3e2be';
const COPPER = '#d07a42';
const BRASS = '#d9a94e';
const IRON = '#5a4b46';
const RUST = '#8a4b30';

/** A hexagon's lathe needs its corners half a side round when the board stands upright. */
const corner = (tall: boolean) => (tall ? 0 : Math.PI / 6);

export function slab(out: Model, x: number, z: number, tall: boolean, seed: number, kind: string) {
  const paint = kind === 'box' ? (CONCRETE[Math.floor(hash(seed, 3) * 3)] as string) : PAVING;
  const lathed = (profile: [number, number][], colour: string) =>
    out.add(flatten(lathe(profile, 6, corner(tall))), colour, at(x, 0, z));
  if (kind === 'puddle') {
    lathed(
      [
        [0.96, 0],
        [0.94, 0.17],
        [0.9, 0.2],
        [0.74, 0.17],
        [0.62, 0.1],
        [0, 0.09],
      ],
      '#3d4a52',
    );
    return;
  }
  lathed(
    [
      [0.96, 0],
      [0.95, 0.15],
      [0.9, SLAB_Y],
      [0, SLAB_Y],
    ],
    paint,
  );
  if (kind !== 'box') {
    // Paving joints, so a yard does not read as a box's slab.
    lathed(
      [
        [0.8, SLAB_Y + 0.001],
        [0.78, SLAB_Y + 0.012],
        [0, SLAB_Y + 0.012],
      ],
      '#8a8178',
    );
  }
}

/** Faceted normals for a shape with corners. */
export function flatten(shape: THREE.BufferGeometry): THREE.BufferGeometry {
  const flat = shape.toNonIndexed();
  flat.computeVertexNormals();
  shape.dispose();
  return flat;
}

const DISC: [number, number][] = [
  [0.74, SLAB_Y],
  [0.75, SLAB_Y + 0.07],
  [0.72, SLAB_Y + 0.12],
  [0.66, SLAB_Y + 0.13],
  [0.62, SLAB_Y + 0.09],
  [0.24, SLAB_Y + 0.09],
  [0.2, SLAB_Y + 0.15],
  [0, SLAB_Y + 0.15],
];

/** The porcelain a plain box turns on. */
export function pot(): THREE.BufferGeometry {
  return new Model().add(lathe(DISC, 40), PORCELAIN).build();
}

/** A box screwed to its slab: iron plate, six bolts, no porcelain rim to grab. */
export function boltedPot(tall: boolean): THREE.BufferGeometry {
  const out = new Model();
  out.add(
    flatten(
      lathe(
        [
          [0.86, SLAB_Y],
          [0.86, SLAB_Y + 0.06],
          [0.82, SLAB_Y + 0.09],
          [0, SLAB_Y + 0.09],
        ],
        6,
        corner(tall),
      ),
    ),
    IRON,
  );
  out.add(
    lathe(
      [
        [0.5, SLAB_Y + 0.09],
        [0.48, SLAB_Y + 0.12],
        [0, SLAB_Y + 0.12],
      ],
      6,
      corner(tall),
    ),
    '#6d5a50',
  );
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + (tall ? Math.PI / 2 : 0);
    const [x, z] = [Math.cos(a) * 0.66, Math.sin(a) * 0.66];
    out.post(0.115, 0.03, x, SLAB_Y + 0.09, z, RUST, 14);
    out.post(0.08, 0.1, x, SLAB_Y + 0.1, z, '#a8a29a', 6, 0.07);
  }
  return out.build();
}

export const TEETH = 12;

/** A box on a cogwheel that reaches its partner's. */
export function gearPot(): THREE.BufferGeometry {
  const out = new Model();
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / TEETH;
  for (let i = 0; i < TEETH; i++) {
    const a = i * step;
    for (const [part, r] of [
      [-0.3, 0.8],
      [-0.17, 0.935],
      [0.17, 0.935],
      [0.3, 0.8],
    ] as const) {
      const [x, y] = [Math.cos(a + part * step) * r, Math.sin(a + part * step) * r];
      if (i === 0 && part === -0.3) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
  }
  shape.closePath();
  const wheel = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false });
  wheel.rotateX(-Math.PI / 2);
  out.add(wheel, '#3f8f78', at(0, SLAB_Y + 0.02, 0));
  out.add(
    lathe(
      DISC.map(([r, y]) => [r * 0.9, y + 0.02]),
      40,
    ),
    PORCELAIN,
  );
  return out.build();
}

/** One arm of a wire, from the middle to the side it looks at, along +x. */
export function arm(): THREE.BufferGeometry {
  const out = new Model();
  out.box(0.8, 0.075, 0.15, 0.4, WIRE_Y - 0.06, 0, COPPER);
  out.box(0.1, 0.11, 0.24, REACH - 0.055, WIRE_Y - 0.08, 0, BRASS);
  out.post(0.12, 0.13, 0, WIRE_Y - 0.09, 0, BRASS, 16);
  return out.build();
}

/** The top of the arch where a wire crosses over another. */
const ARCH = 0.27;

function archPath(): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, WIRE_Y + ARCH, 0),
    new THREE.Vector3(0.16, WIRE_Y + ARCH - 0.02, 0),
    new THREE.Vector3(0.42, WIRE_Y + 0.05, 0),
    new THREE.Vector3(0.56, WIRE_Y - 0.02, 0),
    new THREE.Vector3(REACH - 0.02, WIRE_Y - 0.02, 0),
  ]);
}

/** An arm of the upper of two crossing wires: it climbs over the middle in a black sleeve. */
export function archArm(): THREE.BufferGeometry {
  const out = new Model();
  out.add(new THREE.TubeGeometry(archPath(), 18, 0.06, 8), COPPER);
  const sleeve = new THREE.CatmullRomCurve3(
    [0, 0.1, 0.22, 0.34, 0.42].map((t) => archPath().getPointAt(t)),
  );
  out.add(new THREE.TubeGeometry(sleeve, 10, 0.095, 10), '#23262e');
  // Rounds off the bend where the two arms of the sleeve meet.
  out.add(new THREE.SphereGeometry(0.096, 12, 10), '#23262e', at(0, WIRE_Y + ARCH, 0));
  out.box(0.1, 0.11, 0.24, REACH - 0.055, WIRE_Y - 0.08, 0, BRASS);
  return out.build();
}

/** What lights up on an arm. */
export function armCore(arch: boolean): THREE.BufferGeometry {
  if (arch) return new THREE.TubeGeometry(archPath(), 14, 0.068, 6);
  const core = new THREE.BoxGeometry(REACH, 0.05, 0.165);
  core.translate(REACH / 2, WIRE_Y, 0);
  return core;
}

/** The light around an arm: a flat strip, soft at its edges. */
export function armHalo(arch: boolean): THREE.BufferGeometry {
  const halo = new THREE.PlaneGeometry(REACH + 0.34, 0.95);
  halo.rotateX(-Math.PI / 2);
  halo.translate(REACH / 2 - 0.02, arch ? WIRE_Y + 0.2 : WIRE_Y + 0.05, 0);
  return halo;
}

/** A lamp that is dark or lit: a pane, and which house or part of town it belongs to. */
export interface Panes {
  model: Model;
  /** `[first corner, corners, owner]` */
  runs: [number, number, number][];
}

export function pane(
  { model, runs }: Panes,
  owner: number,
  [w, h]: [number, number],
  place: THREE.Matrix4,
  paint: string,
) {
  const first = model.size;
  model.add(new THREE.PlaneGeometry(w, h), paint, place);
  runs.push([first, model.size - first, owner]);
}

const FACADES = ['#e3b04b', '#5fb3a5', '#d98a80', '#e6d6ae', '#86aecb', '#a3bf78', '#c9835a'];
const ROOFS = ['#a5483a', '#7a4238', '#5d6b78', '#8c5a3c'];
const WARM = ['#ffd27a', '#ffc25c', '#ffe2a6'];

/** A narrow town house facing the player: a few floors, a shutter, a balcony, a roof of its own. */
export function house(out: Model, panes: Panes, owner: number, x: number, z: number, line: Line) {
  const r = (n: number) => hash(owner, Math.round(x * 10), Math.round(z * 10), n);
  const floors = 2 + (r(1) > 0.62 ? 1 : 0);
  const w = 0.74 + r(2) * 0.12;
  const d = 0.62;
  const storey = 0.42;
  const wall = FACADES[Math.floor(r(3) * FACADES.length)] as string;
  const glow = WARM[Math.floor(r(4) * WARM.length)] as string;
  const base = SLAB_Y + 0.01;
  const zc = z - 0.1;
  const front = zc + d / 2;
  const top = base + floors * storey;
  out.box(w, floors * storey, d, x, base, zc, wall);
  out.box(w + 0.05, 0.05, d + 0.06, x, base, zc, '#6b625c');
  for (let f = 1; f <= floors; f++) {
    out.box(w + 0.05, 0.04, d + 0.05, x, base + f * storey - 0.03, zc, '#f1e9d6');
  }
  // Ground floor: a wide opening with a folding shutter, under an awning in the line's colour.
  out.box(w * 0.78, 0.31, 0.02, x, base + 0.02, front, '#3a3431');
  pane(panes, owner, [w * 0.7, 0.27], at(x, base + 0.17, front + 0.022), glow);
  for (const side of [-1, 1]) {
    out.box(0.07, 0.29, 0.05, x + side * w * 0.33, base + 0.02, front + 0.03, '#4f7f86');
  }
  const awning = new THREE.BoxGeometry(w * 0.96, 0.025, 0.24);
  awning.rotateX(0.42);
  out.add(awning, LINE_PAINT[line], at(x, base + 0.38, front + 0.1));
  // Upper floors: windows, and a balcony on the first.
  for (let f = 1; f < floors; f++) {
    const y = base + f * storey;
    const wide = r(10 + f) > 0.5;
    const xs = wide ? [0] : [-0.19, 0.19];
    for (const dx of xs) {
      const ww = wide ? 0.36 : 0.2;
      out.box(ww + 0.06, 0.27, 0.02, x + dx, y + 0.07, front, '#efe7d6');
      pane(panes, owner, [ww, 0.21], at(x + dx, y + 0.205, front + 0.022), glow);
      out.box(0.015, 0.21, 0.012, x + dx, y + 0.1, front + 0.024, '#5a5048');
    }
    if (f === 1) {
      out.box(w * 0.92, 0.03, 0.16, x, y + 0.01, front + 0.07, '#d9d0be');
      out.box(w * 0.92, 0.018, 0.018, x, y + 0.13, front + 0.14, '#4a5560');
      for (let i = 0; i < 7; i++) {
        out.box(0.012, 0.1, 0.012, x + (i / 6 - 0.5) * w * 0.88, y + 0.03, front + 0.14, '#4a5560');
      }
    }
  }
  for (const side of [-1, 1]) {
    const place = at(x + side * (w / 2 + 0.004), base + storey * 1.45, zc, (side * Math.PI) / 2);
    pane(panes, owner, [0.2, 0.2], place, glow);
  }
  roof(out, r(5), x, top, zc, w, d, ROOFS[Math.floor(r(6) * ROOFS.length)] as string);
  marks(out, x, z, line);
}

function roof(
  out: Model,
  pick: number,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  paint: string,
) {
  if (pick < 0.45) {
    const gable = new THREE.CylinderGeometry(0.001, 0.72, 0.26, 4, 1);
    gable.rotateY(Math.PI / 4);
    gable.scale((w + 0.16) / 1.02, 1, (d + 0.16) / 1.02);
    out.add(flatten(gable), paint, at(x, y + 0.13, z));
    return;
  }
  // A flat roof with a parapet, a water tank and some washing or an aerial.
  for (const side of [-1, 1]) {
    out.box(0.04, 0.09, d, x + side * (w / 2 - 0.02), y, z, '#d8ccb4');
    out.box(w, 0.09, 0.04, x, y, z + side * (d / 2 - 0.02), '#d8ccb4');
  }
  const tank = new THREE.CylinderGeometry(0.1, 0.1, 0.26, 14);
  tank.rotateZ(Math.PI / 2);
  out.add(tank, '#c9d3da', at(x - w * 0.16, y + 0.2, z - 0.1));
  out.box(0.2, 0.09, 0.14, x - w * 0.16, y, z - 0.1, '#6b7078');
  if (pick < 0.75) {
    out.box(0.3, 0.2, 0.24, x + w * 0.22, y, z - 0.1, '#cfc3aa');
    out.box(0.34, 0.03, 0.28, x + w * 0.22, y + 0.2, z - 0.1, paint);
  } else {
    out.post(0.01, 0.34, x + w * 0.3, y, z, '#9aa3ab', 6);
    out.box(0.2, 0.012, 0.012, x + w * 0.3, y + 0.32, z, '#9aa3ab');
    out.box(0.14, 0.012, 0.012, x + w * 0.3, y + 0.26, z, '#9aa3ab');
  }
}

/** One stud for the first line, two for the second, at the near edge of the slab. */
function marks(out: Model, x: number, z: number, line: Line) {
  const xs = line === 0 ? [0] : [-0.1, 0.1];
  for (const dx of xs) {
    out.post(0.07, 0.05, x + dx, SLAB_Y, z + 0.7, LINE_PAINT[line], 16, 0.06);
  }
}

/** The transformer a line comes from: two poles, a deck, a finned tank and its insulators. */
export function source(out: Model, panes: Panes, owner: number, x: number, z: number, line: Line) {
  const y = SLAB_Y + 0.01;
  const zc = z - 0.12;
  for (const side of [-1, 1]) {
    out.post(0.05, 1.3, x + side * 0.4, y, zc, '#a9a296', 10, 0.038);
    out.box(0.16, 0.08, 0.16, x + side * 0.4, y, zc, '#7d776e');
  }
  out.box(0.98, 0.05, 0.34, x, y + 0.42, zc, '#6d5a48');
  out.box(0.46, 0.42, 0.28, x, y + 0.47, zc, '#7c8f8a');
  for (let i = 0; i < 6; i++) {
    out.box(0.022, 0.34, 0.36, x - 0.19 + i * 0.076, y + 0.5, zc, '#93a5a0');
  }
  out.box(0.5, 0.04, 0.32, x, y + 0.89, zc, '#64756f');
  for (const dx of [-0.14, 0, 0.14]) {
    out.post(0.035, 0.13, x + dx, y + 0.93, zc, PORCELAIN, 10, 0.022);
    out.post(0.045, 0.02, x + dx, y + 0.97, zc, PORCELAIN, 10);
  }
  out.box(1.02, 0.05, 0.06, x, y + 1.2, zc, '#6d5a48');
  for (const dx of [-0.3, 0, 0.3]) {
    out.post(0.035, 0.08, x + dx, y + 1.25, zc, PORCELAIN, 10, 0.025);
    out.box(0.012, 0.24, 0.012, x + dx * 0.73, y + 1.02, zc, '#2a2d33');
  }
  // The sign every one of them carries, and a lamp that is always on.
  const sign = new THREE.CylinderGeometry(0.115, 0.115, 0.015, 3);
  sign.rotateX(Math.PI / 2);
  out.add(flatten(sign), '#f0c52e', at(x, y + 0.64, zc + 0.19));
  out.box(0.02, 0.075, 0.01, x, y + 0.62, zc + 0.196, '#1d1d1d');
  out.box(0.9, 0.07, 0.05, x, y + 0.4, zc + 0.17, LINE_PAINT[line]);
  for (const side of [-1, 1]) {
    const lamp = at(x + side * 0.4, y + 0.435, zc + 0.197);
    pane(panes, owner, [0.07, 0.05], lamp, LINE_GLOW[line]);
  }
  marks(out, x, z, line);
}

/** Where a wire enters a house or leaves a transformer. */
export function socket(out: Model, x: number, z: number, angle: number, line: Line) {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const block = new THREE.BoxGeometry(0.14, 0.18, 0.27);
  out.add(block, LINE_PAINT[line], at(x + c * 0.58, SLAB_Y + 0.13, z + s * 0.58, -angle));
}

/** A paper boat, on some of the puddles. */
export function boat(out: Model, x: number, z: number, turn: number) {
  const hull = new THREE.Shape();
  hull.moveTo(-0.27, 0.13);
  hull.lineTo(0.27, 0.13);
  hull.lineTo(0.16, 0);
  hull.lineTo(-0.16, 0);
  const sail = new THREE.Shape();
  sail.moveTo(-0.13, 0.1);
  sail.lineTo(0.13, 0.1);
  sail.lineTo(0, 0.31);
  const place = at(x, 0.12, z, turn, 1.35);
  for (const [shape, depth, paint] of [
    [hull, 0.13, '#f4f0e6'],
    [sail, 0.04, '#dcd6c8'],
  ] as const) {
    const solid = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    solid.translate(0, 0, -depth / 2);
    out.add(solid, paint, place);
  }
}

/** A house of the town around the board: only its shape, and windows that wait for the current. */
export function neighbour(
  out: Model,
  panes: Panes,
  owner: number,
  { x, z, w, d, h }: { x: number; z: number; w: number; d: number; h: number },
) {
  const r = (n: number) => hash(Math.round(x * 100), Math.round(z * 100), n);
  const wall = new THREE.Color(FACADES[Math.floor(r(1) * FACADES.length)]).multiplyScalar(0.42);
  const paint = `#${wall.getHexString()}`;
  out.box(w, h, d, x, 0, z, paint);
  if (r(2) < 0.5) {
    const gable = new THREE.CylinderGeometry(0.001, 0.71, 0.4, 4, 1);
    gable.rotateY(Math.PI / 4);
    gable.scale(w + 0.12, 1, d + 0.12);
    out.add(flatten(gable), '#5a3a36', at(x, h + 0.2, z));
  } else {
    out.box(w * 0.4, 0.2, d * 0.4, x - w * 0.15, h, z, '#5b6068');
    out.box(w + 0.04, 0.05, d + 0.04, x, h, z, '#6d675e');
  }
  const cols = Math.max(1, Math.round(w / 0.45));
  const rows = Math.max(1, Math.floor(h / 0.5));
  for (let c = 0; c < cols; c++) {
    for (let f = 0; f < rows; f++) {
      if (r(20 + c * 7 + f) < 0.3) continue;
      const wx = x + ((c + 0.5) / cols - 0.5) * w;
      const glow = WARM[Math.floor(r(50 + c * 5 + f) * 3)] as string;
      pane(panes, owner, [0.2, 0.24], at(wx, 0.28 + f * 0.5, z + d / 2 + 0.012), glow);
    }
  }
}
