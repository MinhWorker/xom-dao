/** What stands in a yard, built in code: crates, barrels, plates, gates, and the walls of each place. */
import * as THREE from 'three';
import { ball, hash, Model, shade, type Three, taper } from './model.js';

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const tube = (r: number, h: number, n = 14, top = r) => new THREE.CylinderGeometry(top, r, h, n);
const line = (...p: Three[]) => new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q)));

export const CRATE = 0.84;
/** Lower than it is wide, so that who stands behind it is seen. */
export const TALL = 0.68;
/** A ball of few faces, for things there are many of. */
const bead = (r: number, around = 9) =>
  new THREE.SphereGeometry(r, around, Math.ceil(around * 0.7));

/** A wooden crate standing on 0: boards in a frame, braced. */
export function crate(): THREE.BufferGeometry {
  const m = new Model();
  const [wood, light, dark] = ['#d9964e', '#f0b974', '#8d5527'];
  const half = CRATE / 2;
  const mid = TALL / 2;
  m.add(box(CRATE - 0.09, TALL - 0.07, CRATE - 0.09), dark, { at: [0, mid, 0] });
  // Boards on top and on the four sides.
  for (let i = 0; i < 4; i++) {
    const at = (i - 1.5) * 0.187;
    const tone = shade(wood, (hash(i, 4) - 0.5) * 0.07);
    m.add(box(0.17, 0.03, CRATE - 0.08), tone, { at: [at, TALL - 0.035, 0] });
    for (const s of [-1, 1]) {
      m.add(box(0.17, TALL - 0.1, 0.03), shade(wood, (hash(i, s) - 0.5) * 0.07), {
        at: [at, mid, s * (half - 0.05)],
      });
      m.add(box(0.03, TALL - 0.1, 0.17), shade(wood, (hash(i, s, 2) - 0.5) * 0.07), {
        at: [s * (half - 0.05), mid, at],
      });
    }
  }
  const beam = 0.115;
  const far = half - beam / 2;
  for (const a of [-1, 1])
    for (const c of [-1, 1]) {
      m.add(box(beam, TALL, beam), light, { at: [a * far, mid, c * far] });
      for (const y of [beam / 2, TALL - beam / 2]) {
        m.add(box(CRATE - beam * 2, beam, beam), light, { at: [0, y, c * far] });
        if (a > 0) m.add(box(beam, beam, CRATE - beam * 2), light, { at: [c * far, y, 0] });
      }
      m.add(tube(0.018, 0.012, 8), '#6b5a4c', { at: [a * far, TALL + 0.003, c * far] });
      m.add(tube(0.018, 0.012, 8), '#6b5a4c', {
        at: [a * far, TALL - beam / 2, half + 0.002],
        turn: [Math.PI / 2, 0, 0],
      });
    }
  const long = (CRATE - beam * 1.7) * Math.SQRT2;
  m.add(box(long, 0.05, 0.1), light, { at: [0, TALL - 0.03, 0], turn: [0, Math.PI / 4, 0] });
  const slope = Math.atan2(TALL - beam * 1.7, CRATE - beam * 1.7);
  const brace = Math.hypot(TALL - beam * 1.7, CRATE - beam * 1.7);
  for (const s of [-1, 1]) {
    m.add(box(brace, 0.1, 0.05), light, {
      at: [0, mid, s * (half - 0.035)],
      turn: [0, 0, s * slope],
    });
    m.add(box(0.05, 0.1, brace), light, {
      at: [s * (half - 0.035), mid, 0],
      turn: [s * slope, 0, 0],
    });
  }
  return m.build();
}

export const BARREL = 0.37;

/** An oil drum lying along x, its middle at 0. */
export function barrel(): THREE.BufferGeometry {
  const m = new Model();
  const [blue, rim] = ['#2f86d6', '#1f5f9f'];
  const lie: Three = [0, 0, Math.PI / 2];
  m.add(tube(BARREL - 0.02, 0.78, 30), blue, { turn: lie });
  for (const x of [-0.39, -0.13, 0.13, 0.39])
    m.add(new THREE.TorusGeometry(BARREL - 0.022, 0.026, 8, 32), Math.abs(x) > 0.3 ? rim : blue, {
      at: [x, 0, 0],
      turn: [0, Math.PI / 2, 0],
    });
  // A band and a label, to see it turn by.
  m.add(new THREE.CylinderGeometry(BARREL - 0.013, BARREL - 0.013, 0.17, 30, 1, true), '#ffd23f', {
    turn: lie,
  });
  for (let i = 0; i < 6; i++)
    m.add(
      new THREE.CylinderGeometry(
        BARREL - 0.007,
        BARREL - 0.007,
        0.172,
        5,
        1,
        true,
        (i / 6) * Math.PI * 2,
        Math.PI / 6,
      ),
      '#2a2f3c',
      { turn: lie },
    );
  for (const s of [-1, 1]) {
    m.add(tube(BARREL - 0.05, 0.01, 26), shade(blue, 0.07), { at: [s * 0.387, 0, 0], turn: lie });
    m.add(tube(0.045, 0.03, 12), '#f3f5f7', { at: [s * 0.395, 0.2, 0], turn: lie });
    m.add(tube(0.028, 0.03, 12), '#f3f5f7', { at: [s * 0.395, -0.21, 0.05], turn: lie });
  }
  return m.build();
}

/** The frame round a plate (dyed as it is pressed), standing for a box of `CRATE`. */
export function plateRim(): THREE.BufferGeometry {
  const m = new Model();
  for (const [x, z, w, d] of [
    [0, -0.445, 0.98, 0.09],
    [0, 0.445, 0.98, 0.09],
    [-0.445, 0, 0.09, 0.8],
    [0.445, 0, 0.09, 0.8],
  ] as const)
    m.add(box(w, 0.05, d), '#ffffff', { at: [x, 0.02, z] });
  // Four arrows that point at the middle: here goes a box.
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    m.add(tube(0.1, 0.02, 3), '#ffffff', {
      at: [Math.sin(a) * 0.25, 0.058, Math.cos(a) * 0.25],
      turn: [0, a + Math.PI, 0],
    });
  }
  return m.build();
}
export function plateTop(): THREE.BufferGeometry {
  return new Model().add(box(0.8, 0.05, 0.8), '#59606e', { at: [0, 0.025, 0] }).build();
}

/** The posts of a gate, which sink into the floor as it opens. */
export const GATE = 0.52;
export function gatePosts(): THREE.BufferGeometry {
  const m = new Model();
  for (const [x, z] of POSTS) {
    for (let i = 0; i < 4; i++)
      m.add(tube(0.105, GATE / 4, 16), i % 2 ? '#fff7ea' : '#e8402f', {
        at: [x, (GATE / 4) * (i + 0.5), z],
      });
    m.add(ball(0.105), '#e8402f', { at: [x, GATE, z], scale: [1, 0.55, 1] });
  }
  return m.build();
}
const POSTS = [
  [-0.3, -0.3],
  [0, -0.3],
  [0.3, -0.3],
  [-0.3, 0],
  [0.3, 0],
  [-0.3, 0.3],
  [0, 0.3],
  [0.3, 0.3],
] as const;
/** The steel it comes out of. */
export function gateBase(m: Model, x: number, z: number) {
  m.add(box(0.96, 0.03, 0.96), '#5a6170', { at: [x, 0.004, z] });
  for (const [px, pz] of POSTS)
    m.add(new THREE.TorusGeometry(0.115, 0.018, 6, 18), '#ffcf3f', {
      at: [x + px, 0.022, z + pz],
      turn: [Math.PI / 2, 0, 0],
    });
}

/* Walls: each fills its cell and is low enough to see over. */

const PAINTS = ['#f6c453', '#6fc2b4', '#f08a72', '#8fb8e8', '#f3e3c3', '#b7d676'] as const;
const pick = <T>(list: readonly T[], k: number) => list[Math.floor(k * list.length)] as T;

/** A pot with something growing in it. */
export function pot(m: Model, x: number, y: number, z: number, seed: number, big = 1) {
  m.add(tube(0.1 * big, 0.17 * big, 14, 0.135 * big), ['#a34a26', '#d2703c'], {
    at: [x, y + 0.085 * big, z],
  });
  m.add(new THREE.TorusGeometry(0.135 * big, 0.022 * big, 6, 18), '#dd7d47', {
    at: [x, y + 0.17 * big, z],
    turn: [Math.PI / 2, 0, 0],
  });
  const bloom = pick(['#ff5f8f', '#ffd23f', '#ff7a3d', '#ffffff'], hash(seed, 9));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + seed;
    const r = 0.1 * big;
    m.add(bead(0.09 * big, 10), i % 2 ? '#4fa83d' : '#6cc04a', {
      at: [x + Math.cos(a) * r, y + (0.27 + hash(seed, i) * 0.1) * big, z + Math.sin(a) * r],
      scale: [1, 0.85, 1],
    });
    if (i % 2)
      m.add(bead(0.043 * big, 7), bloom, {
        at: [
          x + Math.cos(a) * r * 1.2,
          y + (0.37 + hash(seed, i) * 0.08) * big,
          z + Math.sin(a) * r * 1.2,
        ],
      });
  }
}

/** A garden wall with a tiled cap, some with pots or a cat's bowl on it. */
function brickwork(m: Model, x: number, z: number, seed: number) {
  const paint = pick(PAINTS, hash(seed, 1));
  m.add(box(1, 0.46, 1), [shade(paint, -0.1), paint], { at: [x, 0.23, z] });
  m.add(box(1.002, 0.1, 1.002), shade(paint, -0.17), { at: [x, 0.05, z] });
  for (let i = 0; i < 5; i++)
    m.add(tube(0.105, 1.04, 10), i % 2 ? '#c7552f' : '#da6a3d', {
      at: [x + (i - 2) * 0.205, 0.475, z],
      turn: [Math.PI / 2, 0, 0],
      scale: [1, 1, 0.7],
    });
  if (hash(seed, 2) < 0.45) pot(m, x + (hash(seed, 3) - 0.5) * 0.35, 0.52, z, seed, 1.15);
}

function hedge(m: Model, x: number, z: number, seed: number) {
  if (hash(seed, 1) < 0.22) {
    m.add(new THREE.IcosahedronGeometry(0.44, 1), ['#7c8288', '#c1c6c4'], {
      at: [x, 0.2, z],
      scale: [1.08, 0.95, 1.05],
      turn: [0.2, seed, 0.1],
      flat: true,
    });
    m.add(ball(0.22), '#7cbf4b', { at: [x - 0.06, 0.55, z - 0.02], scale: [1.2, 0.35, 1] });
    return;
  }
  m.add(box(0.9, 0.3, 0.9), '#2f7f3a', { at: [x, 0.15, z] });
  for (let i = 0; i < 9; i++) {
    const [dx, dz] = [(i % 3) - 1, Math.floor(i / 3) - 1];
    m.add(bead(0.23 + hash(seed, i) * 0.05, 14), ['#2f8a3d', '#86cf55'], {
      at: [x + dx * 0.29, 0.34 + hash(seed, i, 2) * 0.1, z + dz * 0.29],
    });
    if (hash(seed, i, 3) < 0.3)
      m.add(bead(0.05, 7), pick(['#ffffff', '#ff7fae', '#ffe04a'], hash(seed, 7)), {
        at: [x + dx * 0.31, 0.6 + hash(seed, i, 2) * 0.1, z + dz * 0.31 + 0.08],
      });
  }
}

/** Sacks of rice on a pallet. */
function sacks(m: Model, x: number, z: number, seed: number) {
  for (let i = 0; i < 3; i++)
    m.add(box(0.96, 0.05, 0.22), '#a9753f', { at: [x, 0.09, z + (i - 1) * 0.35] });
  m.add(box(0.94, 0.06, 0.94), '#6d4724', { at: [x, 0.03, z] });
  const cloth = pick(['#e2cda0', '#d9bf8c', '#efe0bd'], hash(seed, 1));
  const band = pick(['#d5492f', '#2f7fc2', '#3a9a56'], hash(seed, 2));
  const across = hash(seed, 3) < 0.5;
  for (let row = 0; row < 2; row++)
    for (let i = 0; i < 2; i++) {
      const off = (i - 0.5) * 0.47;
      const way = across === (row === 0);
      const at: Three = [x + (way ? off : 0), 0.24 + row * 0.24, z + (way ? 0 : off)];
      const bag = new THREE.CapsuleGeometry(0.2, 0.46, 6, 14);
      m.add(bag, [shade(cloth, -0.12), cloth], {
        at,
        turn: way ? [Math.PI / 2, 0, 0] : [0, 0, Math.PI / 2],
        scale: way ? [1.12, 1, 0.72] : [0.72, 1, 1.12],
      });
      m.add(new THREE.TorusGeometry(0.203, 0.02, 6, 20), band, {
        at,
        turn: way ? [0, 0, 0] : [0, Math.PI / 2, 0],
        scale: [1.12, 0.74, 1],
      });
    }
}

/** A piece of a shipping container; those side by side are one, in one colour. */
function container(m: Model, x: number, z: number, seed: number, joins: [boolean, boolean]) {
  const paint = pick(['#d4502f', '#2f7fb8', '#e9a92c', '#3f9a68'], hash(seed, 1));
  const dark = shade(paint, -0.1);
  const [left, right] = joins;
  const [from, to] = [left ? -0.5 : -0.47, right ? 0.5 : 0.47];
  const [mid, long] = [(from + to) / 2, to - from];
  m.add(box(long, 0.6, 0.92), paint, { at: [x + mid, 0.3, z] });
  for (let i = 0; i < 5; i++) {
    const at = (i - 2) * 0.2;
    m.add(box(0.1, 0.03, 0.84), shade(paint, 0.05), { at: [x + at, 0.605, z] });
    m.add(box(0.09, 0.44, 0.03), dark, { at: [x + at, 0.3, z + 0.465] });
  }
  for (const s of [-1, 1])
    for (const y of [0.035, 0.595])
      m.add(box(long, 0.07, 0.07), dark, { at: [x + mid, y, z + s * 0.445] });
  for (const [end, at] of [
    [left, from],
    [right, to],
  ] as const) {
    if (end) continue;
    const s = Math.sign(at);
    for (const dz of [-0.44, 0.44])
      m.add(box(0.08, 0.64, 0.08), dark, { at: [x + at - s * 0.03, 0.32, z + dz] });
    m.add(box(0.08, 0.07, 0.9), dark, { at: [x + at - s * 0.03, 0.6, z] });
  }
}

/** A stall of the night market: goods under a striped awning. */
function stall(m: Model, x: number, z: number, seed: number) {
  const paint = pick(['#ff5a4d', '#ffb02e', '#2fb39a', '#ff7fb0'], hash(seed, 1));
  m.add(box(0.94, 0.26, 0.94), ['#6b3f2a', '#9a6240'], { at: [x, 0.13, z] });
  const goods = pick(['#ff8a2b', '#ffe04a', '#8fd14f', '#ff5470'], hash(seed, 2));
  if (hash(seed, 4) < 0.55) {
    // Heaps of fruit in baskets.
    for (const [dx, dz] of [
      [-0.23, -0.23],
      [0.23, -0.23],
      [-0.23, 0.23],
      [0.23, 0.23],
    ] as const) {
      const color = dx * dz > 0 ? goods : pick(['#ff5a4d', '#b7e05a', '#ffc02e'], hash(seed, 5));
      m.add(tube(0.17, 0.12, 16, 0.215), ['#b87b3a', '#e6b062'], { at: [x + dx, 0.32, z + dz] });
      for (let i = 0; i < 7; i++) {
        const a = (i / 6) * Math.PI * 2;
        const r = i === 6 ? 0 : 0.115;
        m.add(bead(0.075), color, {
          at: [x + dx + Math.cos(a) * r, i === 6 ? 0.47 : 0.4, z + dz + Math.sin(a) * r],
        });
      }
    }
    return;
  }
  for (let i = 0; i < 5; i++)
    m.add(box(0.2, 0.03, 0.56), i % 2 ? '#fff6e0' : paint, {
      at: [x + (i - 2) * 0.2, 0.6, z + 0.24],
      turn: [0.42, 0, 0],
    }).add(box(0.2, 0.03, 0.56), i % 2 ? '#fff6e0' : paint, {
      at: [x + (i - 2) * 0.2, 0.6, z - 0.24],
      turn: [-0.42, 0, 0],
    });
  for (const dx of [-0.42, 0.42])
    for (const dz of [-0.42, 0.42])
      m.add(tube(0.022, 0.32, 7), '#e8c998', { at: [x + dx, 0.38, z + dz] });
}

export function wall(
  m: Model,
  kind: 'house' | 'hedge' | 'sacks' | 'container' | 'stall',
  x: number,
  z: number,
  seed: number,
  joins: [boolean, boolean],
) {
  if (kind === 'house') brickwork(m, x, z, seed);
  else if (kind === 'hedge') hedge(m, x, z, seed);
  else if (kind === 'sacks') sacks(m, x, z, seed);
  else if (kind === 'container') container(m, x, z, seed, joins);
  else stall(m, x, z, seed);
}

/* What stands around the yards. */

/** A narrow town house, its front to +z. */
export function house(m: Model, x: number, z: number, wide: number, seed: number) {
  const paint = pick(PAINTS, hash(seed, 1));
  const tall = 1.7 + hash(seed, 2) * 1.1;
  const deep = 1.8;
  const front = z + deep / 2;
  m.add(box(wide - 0.06, tall, deep), [shade(paint, -0.06), paint], { at: [x, tall / 2, z] });
  m.add(box(wide + 0.04, 0.12, deep + 0.1), '#fff3de', { at: [x, tall, z] });
  const roof = pick(['#c7552f', '#4c87a8', '#7c9a56'], hash(seed, 3));
  for (let i = 0; i < Math.round(wide / 0.24); i++)
    m.add(tube(0.12, deep, 8), i % 2 ? roof : shade(roof, 0.06), {
      at: [x - wide / 2 + 0.14 + i * 0.24, tall + 0.1, z],
      turn: [Math.PI / 2 - 0.1, 0, 0],
    });
  const wood = pick(['#3e7a6a', '#8a4b2c', '#34648f'], hash(seed, 4));
  const door = hash(seed, 5) < 0.5 ? -1 : 1;
  m.add(box(0.5, 0.9, 0.05), wood, { at: [x + door * wide * 0.2, 0.45, front] });
  m.add(box(0.03, 0.84, 0.06), shade(wood, -0.1), {
    at: [x + door * wide * 0.2, 0.45, front + 0.005],
  });
  for (const [dx, y] of [
    [-door * wide * 0.22, 0.62],
    [-wide * 0.22, tall - 0.45],
    [wide * 0.22, tall - 0.45],
  ] as const) {
    m.add(box(0.42, 0.42, 0.04), '#ffe9a8', { at: [x + dx, y, front] });
    for (const s of [-1, 1])
      m.add(box(0.13, 0.46, 0.05), wood, { at: [x + dx + s * 0.27, y, front + 0.02] });
  }
  const stripe = pick(['#e5473c', '#2f8fe0', '#37a868'], hash(seed, 6));
  const n = Math.max(4, Math.round(wide / 0.26));
  for (let i = 0; i < n; i++)
    m.add(box(wide / n, 0.03, 0.6), i % 2 ? '#fff8ea' : stripe, {
      at: [x - wide / 2 + (i + 0.5) * (wide / n), 1.12, front + 0.26],
      turn: [0.42, 0, 0],
    });
}

export function palm(m: Model, x: number, z: number, seed: number) {
  const tall = 1.9 + hash(seed, 1) * 0.8;
  const lean = (hash(seed, 2) - 0.5) * 0.9;
  const top: Three = [x + lean, tall, z];
  m.add(taper(line([x, -0.05, z], [x + lean * 0.35, tall * 0.5, z], top), 0.12, 0.065, 10, 8), [
    '#8b6a4a',
    '#b89468',
  ]);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + hash(seed, 3) * 2;
    const leaf = new THREE.PlaneGeometry(1, 0.27, 7, 2);
    const at = leaf.getAttribute('position');
    for (let v = 0; v < at.count; v++) {
      const k = at.getX(v) + 0.5;
      const w = at.getY(v) * Math.sin(Math.min(1, k * 1.15 + 0.12) * Math.PI) ** 0.7;
      at.setXYZ(v, k * 1.1, 0.42 * k - 1.15 * k * k - Math.abs(w) * 0.5, w);
    }
    leaf.computeVertexNormals();
    m.add(leaf, ['#3f8f35', '#9ad650'], { at: top, turn: [0, a, 0] });
  }
  for (let i = 0; i < 3; i++)
    m.add(ball(0.1), '#8fae3f', {
      at: [top[0] + Math.cos(i * 2.1) * 0.13, tall - 0.08, z + Math.sin(i * 2.1) * 0.13],
    });
}

export function tree(m: Model, x: number, z: number, seed: number) {
  m.add(tube(0.14, 0.9, 9, 0.09), '#8a5a34', { at: [x, 0.4, z] });
  for (const [dx, dy, dz, s] of [
    [0, 1.35, 0, 0.62],
    [0.42, 1.1, 0.12, 0.42],
    [-0.4, 1.15, -0.05, 0.44],
    [0.05, 1.05, 0.4, 0.4],
  ] as const)
    m.add(ball(s * (0.9 + hash(seed, 1) * 0.25)), ['#3f8f3c', '#a4dc56'], {
      at: [x + dx, dy, z + dz],
      scale: [1, 0.85, 1],
    });
}

/** A sampan, lying along x. */
export function boat(m: Model, x: number, y: number, z: number, seed: number) {
  const hull = new THREE.SphereGeometry(0.5, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  m.add(hull, ['#5d3a22', '#a8703f'], { at: [x, y + 0.14, z], scale: [2.3, 0.55, 0.85] });
  m.add(tube(0.43, 0.02, 24), '#d6a467', { at: [x, y + 0.13, z], scale: [2.45, 1, 0.8] });
  m.add(
    new THREE.CylinderGeometry(0.4, 0.4, 0.9, 16, 1, false, 0, Math.PI),
    pick(['#c98f2c', '#4f9a86'], hash(seed, 1)),
    { at: [x - 0.1, y + 0.14, z], turn: [0, 0, Math.PI / 2], scale: [1, 1, 0.9] },
  );
}

/** Steel shelves full of parcels, their front to +z. */
export function shelves(m: Model, x: number, z: number, wide: number, seed: number) {
  for (const s of [-1, 1])
    for (const d of [-0.32, 0.32])
      m.add(box(0.07, 2.1, 0.07), '#3d6fa5', { at: [x + s * (wide / 2 - 0.05), 1.05, z + d] });
  for (let row = 0; row < 3; row++) {
    const y = 0.12 + row * 0.72;
    m.add(box(wide, 0.07, 0.74), '#e98b2f', { at: [x, y, z] });
    let at = -wide / 2 + 0.14;
    for (let i = 0; at < wide / 2 - 0.4; i++) {
      const w = 0.28 + hash(seed, row, i) * 0.3;
      const h = 0.25 + hash(seed, row, i, 2) * 0.27;
      const paper = pick(['#d8a66a', '#c48e52', '#e9c793', '#7fa7c9'], hash(seed, row, i, 3));
      m.add(box(w, h, 0.5), paper, { at: [x + at + w / 2, y + 0.035 + h / 2, z] });
      m.add(box(0.06, h + 0.01, 0.51), '#fff1d6', { at: [x + at + w / 2, y + 0.035 + h / 2, z] });
      at += w + 0.05;
    }
  }
}

/** A round lamp for a string of them; glows by itself. */
export function lantern(m: Model, x: number, y: number, z: number, color: string) {
  m.add(ball(0.17), color, { at: [x, y, z], scale: [1, 0.86, 1] });
  m.add(tube(0.07, 0.05, 10), '#ffe9a8', { at: [x, y + 0.15, z] });
  m.add(tube(0.07, 0.05, 10), '#ffe9a8', { at: [x, y - 0.15, z] });
  m.add(tube(0.014, 0.13, 5), '#ffe9a8', { at: [x, y - 0.23, z] });
}
export { box, line, tube };
