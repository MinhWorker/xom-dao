/** The four kinds of vehicle, built in code. The nose points along +x, the middle is 0, a cell is 1 long. */
import {
  BoxGeometry,
  type BufferGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import type { Kind } from '../server/game/lot.js';
import { PAINTS } from './looks.js';
import { ball, bent, disc, Model, plate, slab, type Three } from './model.js';

const RUBBER = '#2c2d35';
const STEEL = '#c9ced6';
const DARK = '#3a3c47';
const SEAT = '#5a3524';
const CREAM = '#fff6dc';

type Paint = (typeof PAINTS)[number];

function wheel(m: Model, x: number, z: number, r: number, tube: number) {
  m.add(new TorusGeometry(r - tube, tube, 6, 18), RUBBER, { at: [x, r, z] });
  m.add(disc(r * 0.5, tube * 1.1, 12), STEEL, { at: [x, r, z], turn: [Math.PI / 2, 0, 0] });
}

/** A mudguard over a wheel. */
const guard = (m: Model, x: number, z: number, r: number, wide: number, paint: string) =>
  m.add(new TorusGeometry(r + 0.03, 0.05, 6, 14, Math.PI * 0.86), paint, {
    at: [x, r, z],
    turn: [0, 0, Math.PI * 0.07],
    scale: [1, 1, wide / 0.05],
  });

/** The white badge with the paint's own sign. */
export function badge(m: Model, { sign, paint, dark }: Paint, r: number, at: Three, turn?: Three) {
  const ink = sign === 'ring' ? dark : paint;
  m.add(disc(r * 1.42, 0.035, 24), dark, { at, turn });
  m.add(disc(r * 1.3, 0.05, 24), '#ffffff', { at, turn });
  m.add(plate(sign, r, 0.036), ink, { at, turn });
}

const lamp = (m: Model, x: number, y: number, r: number) => {
  m.add(ball(r), STEEL, { at: [x - 0.02, y, 0], scale: [0.7, 1, 1] });
  m.add(ball(r * 0.86), CREAM, { at: [x + 0.012, y, 0], scale: [0.7, 1, 1] });
};

/** Handlebars with grips and round mirrors. */
function bars(m: Model, x: number, y: number, half: number, mirrors = true) {
  m.add(
    bent(
      [
        [x - 0.09, y + 0.02, -half],
        [x, y, -half * 0.45],
        [x, y, half * 0.45],
        [x - 0.09, y + 0.02, half],
      ],
      0.026,
    ),
    STEEL,
  );
  for (const side of [-1, 1]) {
    m.bar(
      [x - 0.035, y + 0.012, side * half * 0.68],
      [x - 0.12, y + 0.022, side * (half + 0.03)],
      0.042,
      DARK,
    );
    if (!mirrors) continue;
    m.bar([x, y, side * half * 0.55], [x + 0.01, y + 0.17, side * half * 0.86], 0.014, DARK);
    m.add(disc(0.062, 0.025, 14), '#a9d4e6', {
      at: [x, y + 0.18, side * half * 0.9],
      turn: [0, 0, 1.2],
    });
  }
}

function motorbike(p: Paint) {
  const m = new Model();
  wheel(m, 0.61, 0, 0.235, 0.082);
  wheel(m, -0.56, 0, 0.235, 0.082);
  guard(m, 0.61, 0, 0.235, 0.115, p.paint);
  for (const z of [-0.105, 0.105]) m.bar([0.61, 0.24, z], [0.4, 0.74, z * 0.8], 0.024, STEEL);
  // The shield before the knees, broad as a Cub's.
  m.add(ball(1), [p.dark, p.paint], { at: [0.36, 0.52, 0], scale: [0.1, 0.27, 0.27] });
  m.add(ball(1), p.paint, { at: [0.43, 0.79, 0], scale: [0.14, 0.12, 0.15] });
  lamp(m, 0.55, 0.79, 0.085);
  bars(m, 0.38, 0.88, 0.33);
  m.add(slab(0.62, 0.12, 0.28, 0.06), DARK, { at: [0.08, 0.25, 0] });
  m.add(ball(1), [p.dark, p.paint], { at: [-0.42, 0.46, 0], scale: [0.46, 0.2, 0.225] });
  m.add(slab(0.62, 0.13, 0.29, 0.13, 0.045), SEAT, { at: [-0.2, 0.58, 0], turn: [0, 0, 0.04] });
  m.bar([-0.35, 0.3, 0.2], [-0.8, 0.27, 0.24], 0.04, STEEL, 0.055);
  m.add(ball(0.055), '#ff3b2f', { at: [-0.87, 0.5, 0], scale: [0.6, 1, 1.6] });
  badge(m, p, 0.165, [-0.68, 0.7, 0], [0, -Math.PI / 2, 0]);
  return m.build();
}

function bicycle(p: Paint) {
  const m = new Model();
  for (const x of [-0.27, 0.29]) {
    m.add(new TorusGeometry(0.175, 0.036, 7, 20), RUBBER, { at: [x, 0.21, 0] });
    m.add(disc(0.045, 0.1, 10), STEEL, { at: [x, 0.21, 0], turn: [Math.PI / 2, 0, 0] });
    guard(m, x, 0, 0.2, 0.062, p.paint);
  }
  const tube = (a: Three, b: Three) => m.bar(a, b, 0.036, p.paint);
  tube([0.22, 0.56, 0], [-0.04, 0.24, 0]);
  tube([0.21, 0.6, 0], [-0.13, 0.5, 0]);
  tube([-0.14, 0.56, 0], [-0.04, 0.24, 0]);
  tube([-0.27, 0.22, 0.045], [-0.04, 0.24, 0.03]);
  tube([-0.27, 0.22, -0.045], [-0.13, 0.48, -0.03]);
  m.bar([0.29, 0.21, 0], [0.19, 0.7, 0], 0.03, STEEL);
  bars(m, 0.19, 0.72, 0.25, false);
  m.add(slab(0.2, 0.07, 0.15, 0.07, 0.025), SEAT, { at: [-0.13, 0.57, 0] });
  // A basket of cane with something green in it.
  const [w, d, h] = [0.2, 0.27, 0.17];
  for (const y of [0.5, 0.57, 0.64])
    for (const [bw, bd, x, z] of [
      [w, 0.02, 0, d / 2],
      [w, 0.02, 0, -d / 2],
      [0.02, d, w / 2, 0],
      [0.02, d, -w / 2, 0],
    ] as const)
      m.box(bw, 0.045, bd, '#e0b064', [0.38 + x, y + 0.02, z]);
  m.box(w, 0.02, d, '#b98a45', [0.38, 0.49, 0]);
  m.add(ball(0.09), '#58b947', { at: [0.38, 0.49 + h, 0.05] });
  m.add(ball(0.07), '#ff9b2f', { at: [0.37, 0.49 + h, -0.07] });
  m.bar([-0.14, 0.44, 0], [-0.4, 0.44, 0], 0.02, STEEL);
  badge(m, p, 0.14, [-0.36, 0.5, 0], [0, -Math.PI / 2, 0]);
  return m.build();
}

function cyclo(p: Paint) {
  const m = new Model();
  for (const z of [-0.38, 0.38]) {
    wheel(m, 0.36, z, 0.265, 0.045);
    guard(m, 0.36, z, 0.265, 0.07, p.paint);
  }
  wheel(m, -0.6, 0, 0.265, 0.045);
  guard(m, -0.6, 0, 0.265, 0.075, p.paint);
  // The passenger's armchair on its front axle.
  m.add(slab(0.52, 0.12, 0.56, 0.08), '#b3262b', { at: [0.4, 0.36, 0] });
  m.add(slab(0.44, 0.1, 0.56, 0.08), '#d43a3a', { at: [0.14, 0.42, 0], turn: [0, 0, 1.25] });
  for (const z of [-0.3, 0.3]) {
    m.add(
      bent(
        [
          [0.62, 0.36, z],
          [0.6, 0.6, z],
          [0.3, 0.64, z],
          [0.08, 0.8, z],
        ],
        0.03,
      ),
      STEEL,
    );
    m.bar([0.12, 0.7, z * 0.95], [0.1, 0.98, z * 0.95], 0.02, STEEL);
  }
  m.add(slab(0.26, 0.05, 0.42, 0.05), DARK, { at: [0.76, 0.2, 0] });
  m.add(
    bent(
      [
        [0.62, 0.3, -0.18],
        [0.9, 0.24, -0.18],
        [0.9, 0.24, 0.18],
        [0.62, 0.3, 0.18],
      ],
      0.024,
    ),
    STEEL,
  );
  // The hood.
  m.add(new SphereGeometry(1, 22, 8, 0, Math.PI * 2, 0, Math.PI / 2), [p.dark, p.paint], {
    at: [0.16, 0.93, 0],
    scale: [0.36, 0.21, 0.42],
  });
  m.add(disc(1, 0.03, 22), CREAM, { at: [0.16, 0.93, 0], scale: [0.375, 1, 0.435] });
  badge(m, p, 0.17, [0.14, 1.125, 0], [0, -Math.PI / 2, 0]);
  // The driver's end.
  m.bar([-0.6, 0.27, 0], [-0.42, 0.72, 0], 0.03, p.paint);
  m.bar([-0.46, 0.6, 0], [0.12, 0.4, 0], 0.035, p.paint);
  m.bar([-0.3, 0.28, 0], [-0.46, 0.6, 0], 0.03, p.paint);
  m.bar([-0.6, 0.27, 0], [-0.3, 0.28, 0], 0.025, STEEL);
  m.add(disc(0.075, 0.03, 14), STEEL, { at: [-0.3, 0.28, 0.05], turn: [Math.PI / 2, 0, 0] });
  m.add(slab(0.26, 0.08, 0.2, 0.09, 0.03), SEAT, { at: [-0.44, 0.71, 0] });
  m.add(
    bent(
      [
        [-0.06, 0.74, -0.3],
        [-0.02, 0.76, 0],
        [-0.06, 0.74, 0.3],
      ],
      0.028,
    ),
    DARK,
  );
  return m.build();
}

function carrier(p: Paint) {
  const m = new Model();
  wheel(m, 1, 0, 0.24, 0.085);
  guard(m, 1, 0, 0.24, 0.12, p.paint);
  for (const z of [-0.11, 0.11]) m.bar([1, 0.24, z], [0.8, 0.78, z], 0.026, STEEL);
  m.add(ball(1), p.paint, { at: [0.83, 0.8, 0], scale: [0.13, 0.12, 0.15] });
  lamp(m, 0.94, 0.8, 0.09);
  bars(m, 0.76, 0.9, 0.36);
  m.add(ball(1), [p.dark, p.paint], { at: [0.5, 0.56, 0], scale: [0.27, 0.15, 0.17] });
  m.add(slab(0.4, 0.12, 0.28, 0.1, 0.04), SEAT, { at: [0.22, 0.56, 0] });
  m.box(0.9, 0.1, 0.18, DARK, [0.4, 0.3, 0]);
  // What it shoves with.
  for (const y of [0.26, 0.44]) m.bar([1.33, y, -0.36], [1.33, y, 0.36], 0.045, '#ffd21f');
  for (const z of [-0.24, 0, 0.24])
    m.box(0.1, 0.095, 0.075, DARK, [1.33, 0.44, z]).box(0.1, 0.095, 0.075, DARK, [1.33, 0.26, z]);
  for (const z of [-0.2, 0.2]) {
    m.bar([1.33, 0.35, z], [0.6, 0.32, z * 0.6], 0.028, STEEL);
    m.bar([1.33, 0.24, z * 1.5], [1.33, 0.46, z * 1.5], 0.035, '#ffd21f');
  }
  // The bed and its load.
  for (const z of [-0.36, 0.36]) wheel(m, -0.72, z, 0.23, 0.07);
  m.box(1.36, 0.06, 0.8, '#a87646', [-0.66, 0.43, 0]);
  for (const z of [-0.41, 0.41]) m.box(1.4, 0.2, 0.05, p.paint, [-0.66, 0.53, z]);
  for (const x of [-1.34, 0.02]) m.box(0.05, 0.2, 0.86, p.paint, [x, 0.53, 0]);
  for (const x of [-1.34, -0.66, 0.02])
    for (const z of [-0.42, 0.42]) m.box(0.06, 0.26, 0.06, p.dark, [x, 0.54, z]);
  for (const [x, z, h] of [
    [-0.25, -0.18, 0.24],
    [-0.25, 0.18, 0.3],
    [-1.06, -0.19, 0.28],
    [-1.06, 0.18, 0.22],
  ] as const) {
    m.add(slab(0.4, h, 0.34, 0.12, 0.07), h > 0.25 ? '#e9d9b4' : '#d8bf8c', { at: [x, 0.46, z] });
  }
  m.add(slab(0.5, 0.34, 0.7, 0.08, 0.05), [p.dark, p.paint], { at: [-0.66, 0.46, 0] });
  badge(m, p, 0.19, [-0.66, 0.83, 0], [0, -Math.PI / 2, 0]);
  return m.build();
}

const MAKE: Record<Kind, (p: Paint) => BufferGeometry> = {
  may: motorbike,
  dap: bicycle,
  lo: cyclo,
  gac: carrier,
};
const made = new Map<string, BufferGeometry>();

/** The shape of a kind in a colour, made once. */
export function vehicle(kind: Kind, colour: number): BufferGeometry {
  const key = kind + colour;
  let shape = made.get(key);
  if (!shape) {
    shape = MAKE[kind](PAINTS[colour] ?? PAINTS[0]);
    made.set(key, shape);
  }
  return shape;
}

/** How high a rider sits, and how far from the middle. */
export const SADDLE: Record<Kind, { x: number; y: number }> = {
  may: { x: -0.12, y: 0.5 },
  dap: { x: -0.1, y: 0.44 },
  lo: { x: -0.42, y: 0.58 },
  gac: { x: 0.24, y: 0.5 },
};

/** Where a locked one's chain is, along it, and where its padlock lies. */
export const SHACKLED: Record<Kind, { wheel: number; x: number; y: number }> = {
  may: { wheel: 0.61, x: 0.06, y: 0.72 },
  dap: { wheel: 0.29, x: 0.1, y: 0.72 },
  lo: { wheel: -0.6, x: -0.5, y: 0.78 },
  gac: { wheel: 1, x: 0.42, y: 0.78 },
};

/** The chain round a wheel. */
export function chain(): BufferGeometry {
  const m = new Model();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    m.add(new TorusGeometry(0.062, 0.023, 5, 8), i % 2 ? '#e9edf2' : '#aeb6c2', {
      at: [Math.cos(a) * 0.29, 0.34 + Math.sin(a) * 0.27, 0],
      turn: [i % 2 ? Math.PI / 2 : 0, 0, a + Math.PI / 2],
      scale: [1.35, 1, 1],
    });
  }
  return m.build();
}

/** A big padlock facing the viewer, white round its edge so that it shows on every colour. */
export function padlock(): BufferGeometry {
  const m = new Model();
  const body = (w: number, h: number, r: number) => {
    const s = new Shape();
    s.moveTo(-w + r, -h);
    s.lineTo(w - r, -h);
    s.quadraticCurveTo(w, -h, w, -h + r);
    s.lineTo(w, h);
    s.lineTo(-w, h);
    s.lineTo(-w, -h + r);
    s.quadraticCurveTo(-w, -h, -w + r, -h);
    return s;
  };
  const slice = (s: Shape, depth: number) =>
    new ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 6 });
  const tilt: Three = [-0.95, 0, 0];
  const put = (shape: BufferGeometry, color: string, y: number, z: number) =>
    m.add(shape.translate(0, y, z), color, { turn: tilt });
  put(slice(body(0.25, 0.195, 0.08), 0.05), '#ffffff', -0.07, -0.05);
  put(new TorusGeometry(0.125, 0.085, 6, 16, Math.PI), '#ffffff', 0.13, -0.05);
  put(slice(body(0.205, 0.15, 0.05), 0.07), '#1d2a4f', -0.07, 0);
  put(new TorusGeometry(0.125, 0.042, 6, 16, Math.PI), '#1d2a4f', 0.1, 0.03);
  put(new CylinderGeometry(0.05, 0.05, 0.02, 12).rotateX(Math.PI / 2), '#ffcf2e', -0.04, 0.075);
  put(new BoxGeometry(0.045, 0.12, 0.02), '#ffcf2e', -0.11, 0.075);
  return m.build();
}
