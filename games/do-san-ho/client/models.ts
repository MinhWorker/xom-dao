/**
 * Everything that lives on the reef, sculpted from simple shapes. Corals are painted in greys, which each
 * one's own colour tints; the creatures lie flat enough for their number to be read from above.
 */
import * as THREE from 'three';
import type { Kind } from '../server/game/level.js';
import { at, hash, limb, Model } from './build.js';

const ball = (r: number, wide = 16, high = 10) => new THREE.SphereGeometry(r, wide, high);

/** The upper half of a small ball. */
const knob = (r: number, wide: number, high: number) =>
  new THREE.SphereGeometry(r, wide, high, 0, Math.PI * 2, 0, Math.PI / 2);
const bead = (r: number) => new THREE.IcosahedronGeometry(r, 0);

/** How far the edge of a hexagon with round corners is, a corner being 1 away. */
function edge(angle: number): number {
  const sector = Math.PI / 3;
  const a = ((((angle - Math.PI / 6) % sector) + sector) % sector) - sector / 2;
  const straight = Math.sqrt(3) / 2 / Math.cos(a);
  return Math.min(straight, 0.94 + 0.02 * Math.cos(a * 6));
}

/** A hexagonal slab with a rounded rim, from `[radius, height]` pairs, outermost first. */
function slab(profile: readonly (readonly [number, number])[], sides = 48): THREE.BufferGeometry {
  const positions: number[] = [];
  const index: number[] = [];
  profile.forEach(([r, y]) => {
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      positions.push(Math.cos(a) * edge(a) * r, y, Math.sin(a) * edge(a) * r);
    }
  });
  const top = profile[profile.length - 1]?.[1] ?? 0;
  positions.push(0, top, 0);
  for (let ring = 0; ring < profile.length - 1; ring++) {
    for (let s = 0; s < sides; s++) {
      const [a, b] = [ring * sides + s, ring * sides + ((s + 1) % sides)];
      index.push(a, a + sides, b, b, a + sides, b + sides);
    }
  }
  const last = (profile.length - 1) * sides;
  for (let s = 0; s < sides; s++)
    index.push(last + s, profile.length * sides, last + ((s + 1) % sides));
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  out.setIndex(index);
  out.computeVertexNormals();
  return out;
}

/** How high the bleached crust stands. */
export const CRUST = 0.44;
/** How high the open floor lies. */
export const FLOOR = 0.06;

/** Dead coral: a pale cushion with pores and small knobs. */
export function crustModel(): THREE.BufferGeometry {
  const out = new Model();
  out.add(
    slab([
      [0.95, 0],
      [0.96, 0.2],
      [0.92, 0.33],
      [0.83, 0.41],
      [0.7, CRUST],
      [0.3, CRUST + 0.015],
    ]),
    ['#8fa3ad', '#f4efe4'],
  );
  const knobs = [
    [0.02, 0.05, 0.17],
    [0.42, -0.2, 0.13],
    [-0.4, -0.24, 0.14],
    [0.3, 0.36, 0.13],
    [-0.32, 0.36, 0.12],
    [0.05, -0.5, 0.11],
    [0.62, 0.14, 0.09],
    [-0.63, 0.1, 0.1],
    [0.02, 0.62, 0.08],
  ] as const;
  for (const [x, z, r] of knobs) {
    out.add(knob(r, 10, 3), ['#cfd0cb', '#fffaf0'], at(x, CRUST - 0.02, z, { scale: [1, 0.5, 1] }));
    out.add(knob(r * 0.42, 6, 2), '#a9b1b2', at(x, CRUST + r * 0.42, z, { scale: [1, 0.35, 1] }));
  }
  return out.build();
}

/** The floor of an open cell: a shallow dish of sand. */
export function floorModel(): THREE.BufferGeometry {
  return new Model()
    .add(
      slab([
        [0.97, 0],
        [0.97, FLOOR],
        [0.9, FLOOR + 0.02],
        [0.8, FLOOR - 0.01],
        [0.3, FLOOR - 0.02],
      ]),
      '#ffffff',
    )
    .build();
}

const DARK = '#5c5c5c';
const PALE = '#ffffff';

/** Staghorn: a stem that keeps dividing. */
function staghorn(): THREE.BufferGeometry {
  const out = new Model();
  const branch = (
    x: number,
    y: number,
    z: number,
    dir: THREE.Vector3,
    size: number,
    depth: number,
    id: number,
  ) => {
    const end = new THREE.Vector3(x, y, z).addScaledVector(dir, size);
    const shade = (k: number) =>
      `#${new THREE.Color(DARK).lerp(new THREE.Color(PALE), k).getHexString()}`;
    out.add(
      limb(
        [
          [x, y, z],
          [(x + end.x) / 2 + (hash(id, 1) - 0.5) * 0.06, (y + end.y) / 2, (z + end.z) / 2],
          [end.x, end.y, end.z],
        ],
        0.085 * 0.8 ** depth,
        0.06 * 0.8 ** depth,
        { steps: 3, sides: 5 },
      ),
      [shade(depth * 0.26), shade(depth * 0.26 + 0.3)],
    );
    if (depth === 2) {
      out.add(bead(0.06), PALE, at(end.x, end.y, end.z));
      return;
    }
    const n = depth === 0 ? 4 : 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + hash(id, i, 3) * 1.6;
      const next = dir
        .clone()
        .multiplyScalar(0.8)
        .add(new THREE.Vector3(Math.cos(a) * 0.62, 0.35, Math.sin(a) * 0.62))
        .normalize();
      branch(end.x, end.y, end.z, next, size * 0.78, depth + 1, id * 7 + i + 1);
    }
  };
  branch(0, 0, 0, new THREE.Vector3(0, 1, 0), 0.32, 0, 1);
  return out.build();
}

/** Brain coral: a round lump with winding ridges. */
function brain(): THREE.BufferGeometry {
  const lump = new THREE.SphereGeometry(0.5, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = lump.attributes.position as THREE.BufferAttribute;
  const shades: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const ridge =
      Math.sin(x * 21 + Math.sin(z * 13) * 2.1) * Math.cos(z * 17 + Math.sin(x * 11 + y * 9) * 2);
    const k = 1 + ridge * 0.05;
    p.setXYZ(i, x * k, y * k * 0.85, z * k);
    shades.push(0.52 + (ridge * 0.5 + 0.5) * 0.36 + y * 0.35);
  }
  lump.computeVertexNormals();
  const flat = lump.toNonIndexed();
  const index = lump.index as THREE.BufferAttribute;
  const colours: number[] = [];
  for (let i = 0; i < index.count; i++) {
    const s = shades[index.getX(i)] ?? 1;
    colours.push(s, s, s);
  }
  flat.deleteAttribute('uv');
  flat.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  return flat;
}

/** Tube sponges: open pipes of several heights. */
function tubes(): THREE.BufferGeometry {
  const out = new Model();
  const pipes = [
    [0, 0, 0.78, 0.15],
    [0.25, 0.08, 0.55, 0.13],
    [-0.2, 0.16, 0.6, 0.13],
    [-0.12, -0.22, 0.48, 0.12],
    [0.16, -0.2, 0.36, 0.11],
  ] as const;
  for (const [x, z, h, r] of pipes) {
    const wall = [
      [r * 0.72, 0],
      [r * 0.9, h * 0.5],
      [r * 1.1, h * 0.93],
      [r * 1.08, h],
      [r * 0.82, h],
      [r * 0.66, h * 0.8],
    ].map(([a, b]) => new THREE.Vector2(a, b));
    const place = at(x, 0, z, { lean: z * 0.6, roll: -x * 0.6 });
    out.add(new THREE.LatheGeometry(wall, 10), [DARK, PALE], place);
    out.add(
      new THREE.CircleGeometry(r * 0.7, 10).rotateX(-Math.PI / 2),
      '#2c2c2c',
      place.clone().multiply(at(0, h * 0.8, 0)),
    );
  }
  return out.build();
}

/** A sea fan: branches in one plane, joined by a net, leaning back to show its face from above. */
function fan(): THREE.BufferGeometry {
  const out = new Model();
  for (let i = 0; i < 7; i++) {
    const a = ((i - 3) / 3) * 1.05;
    const size = 0.72 - Math.abs(i - 3) * 0.05;
    const tip = [Math.sin(a) * size, Math.cos(a) * size + 0.06, 0.03 * (i % 2)] as const;
    out.add(
      limb(
        [[0, 0, 0], [Math.sin(a) * size * 0.4, Math.cos(a) * size * 0.55, 0], tip],
        0.045,
        0.02,
        { steps: 5, sides: 5 },
      ),
      [DARK, PALE],
    );
    for (const k of [0.5, 0.68, 0.85]) {
      if (i === 6) continue;
      const b = ((i - 2) / 3) * 1.05;
      const other = 0.72 - Math.abs(i - 2) * 0.05;
      out.add(
        limb(
          [
            [Math.sin(a) * size * k, Math.cos(a) * size * k + 0.05, 0],
            [
              Math.sin((a + b) / 2) * size * (k + 0.05),
              Math.cos((a + b) / 2) * size * (k + 0.05) + 0.05,
              0,
            ],
            [Math.sin(b) * other * k, Math.cos(b) * other * k + 0.05, 0],
          ],
          0.02,
          0.02,
          { steps: 2, sides: 4 },
        ),
        k > 0.6 ? '#e6e6e6' : '#a8a8a8',
      );
    }
  }
  return out.build().rotateX(-0.8);
}

/** An anemone: a short trunk full of tentacles. */
function anemone(): THREE.BufferGeometry {
  const out = new Model();
  out.add(new THREE.CylinderGeometry(0.24, 0.2, 0.2, 12), [DARK, '#9a9a9a'], at(0, 0.1, 0));
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4;
    const r = Math.sqrt((i + 0.5) / 22);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const tip = [c * r * 0.5, 0.58 - r * 0.2, s * r * 0.5] as const;
    out.add(
      limb(
        [[c * r * 0.17, 0.18, s * r * 0.17], [c * r * 0.36, 0.38, s * r * 0.36], tip],
        0.045,
        0.034,
        { steps: 3, sides: 5 },
      ),
      ['#8a8a8a', '#dddddd'],
    );
    out.add(bead(0.055), PALE, at(...tip));
  }
  return out.build();
}

export const CORALS = [staghorn, brain, tubes, fan, anemone];
export const FAN = CORALS.indexOf(fan);

const eye = (out: Model, x: number, y: number, z: number, r: number) => {
  out.add(ball(r, 10, 8), '#ffffff', at(x, y, z));
  out.add(ball(r * 0.62, 8, 6), '#16202b', at(x, y + r * 0.5, z + r * 0.28));
};

/** Wide and low, claws to both sides: it only looks sideways. */
function crab(): THREE.BufferGeometry {
  const out = new Model();
  const shell = ['#b3261a', '#ff6a3c'] as const;
  out.add(ball(0.44, 28, 14), shell, at(0, 0.2, 0, { scale: [1.16, 0.52, 0.86] }));
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const z = 0.02 + i * 0.15;
      out.add(
        limb(
          [
            [side * 0.36, 0.18, z * 0.7],
            [side * 0.62, 0.3, z],
            [side * 0.76, 0.05, z * 1.35],
          ],
          0.05,
          0.025,
          { steps: 6, sides: 6 },
        ),
        ['#8f1d14', '#ef5430'],
      );
    }
    out.add(
      limb(
        [
          [side * 0.34, 0.2, -0.2],
          [side * 0.6, 0.26, -0.28],
          [side * 0.66, 0.24, -0.42],
        ],
        0.07,
        0.07,
        { steps: 6 },
      ),
      '#d43c22',
    );
    const claw = at(side * 0.68, 0.24, -0.5, { turn: side * 0.35 });
    out.add(
      ball(0.15, 14, 10),
      shell,
      claw.clone().multiply(at(0, 0, 0, { scale: [0.85, 0.7, 1.2] })),
    );
    out.add(
      limb(
        [
          [-0.06, 0, -0.08],
          [-0.13, 0, -0.22],
          [-0.03, 0, -0.32],
        ],
        0.055,
        0.02,
        { steps: 5 },
      ),
      '#ff7a48',
      claw,
    );
    out.add(
      limb(
        [
          [0.06, 0, -0.08],
          [0.11, 0, -0.2],
          [0.05, 0, -0.29],
        ],
        0.045,
        0.02,
        { steps: 5 },
      ),
      '#ff7a48',
      claw,
    );
    out.add(
      limb(
        [
          [side * 0.12, 0.3, -0.28],
          [side * 0.13, 0.42, -0.38],
        ],
        0.03,
        0.03,
        { steps: 2 },
      ),
      '#d43c22',
    );
    eye(out, side * 0.13, 0.44, -0.4, 0.062);
  }
  return out.build();
}

/** A bell from above, its frill and arms all around: it looks two steps every way. */
function jelly(): THREE.BufferGeometry {
  const out = new Model();
  out.add(
    new THREE.SphereGeometry(0.5, 32, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    ['#c2388f', '#ff9ed6'],
    at(0, 0.2, 0, { scale: [1, 0.72, 1] }),
  );
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    out.add(
      ball(0.1, 8, 6),
      ['#e05fb0', '#ffc4e6'],
      at(c * 0.48, 0.2, s * 0.48, { scale: [1, 0.7, 1] }),
    );
    const bend = i % 2 ? 0.1 : -0.1;
    const reach = i % 2 ? 0.82 : 0.7;
    out.add(
      limb(
        [
          [c * 0.46, 0.16, s * 0.46],
          [c * 0.6 - s * bend, 0.12, s * 0.6 + c * bend],
          [c * reach, 0.09, s * reach],
        ],
        0.036,
        0.014,
        { steps: 5, sides: 5 },
      ),
      '#ffb3de',
    );
  }
  return out.build();
}

/** Seen from above and looking along +x, with waves running ahead of it. */
function fish(): THREE.BufferGeometry {
  const out = new Model();
  out.add(
    ball(0.4, 28, 16),
    ['#e08a00', '#ffd23e'],
    at(-0.04, 0.24, 0, { scale: [1.24, 0.62, 0.82] }),
  );
  for (const [x, w] of [
    [-0.3, 0.075],
    [0.2, 0.06],
  ] as const)
    out.add(
      new THREE.TorusGeometry(Math.sqrt(1 - (x / 0.5) ** 2) * 0.325, w * 0.6, 6, 24),
      '#1d4f9e',
      at(x - 0.04, 0.24, 0, { turn: Math.PI / 2, scale: [1, 0.77, 1.1] }),
    );
  const flat = (points: [number, number][], paint: string, y: number) => {
    const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
    out.add(
      new THREE.ExtrudeGeometry(shape, { depth: 0.045, bevelEnabled: false }).rotateX(-Math.PI / 2),
      paint,
      at(0, y, 0),
    );
  };
  flat(
    [
      [-0.46, 0],
      [-0.84, -0.32],
      [-0.74, 0],
      [-0.84, 0.32],
    ],
    '#1d4f9e',
    0.22,
  );
  for (const s of [-1, 1]) {
    flat(
      [
        [0.12, s * 0.28],
        [-0.16, s * 0.58],
        [-0.2, s * 0.26],
      ],
      '#f0a010',
      0.18,
    );
    eye(out, 0.27, 0.38, s * 0.17, 0.068);
  }
  // An arrow head on the floor, where it is going.
  flat(
    [
      [0.9, 0],
      [0.62, -0.3],
      [0.62, 0.3],
    ],
    '#ffe98a',
    0.07,
  );
  return out.build();
}

/** A round head and arms held together. */
function octopus(): THREE.BufferGeometry {
  const out = new Model();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const arm = limb(
      [
        [c * 0.24, 0.16, s * 0.24],
        [c * 0.56, 0.1, s * 0.56],
        [c * 0.74 - s * 0.16, 0.08, s * 0.74 + c * 0.16],
        [c * 0.6 - s * 0.32, 0.1, s * 0.6 + c * 0.32],
      ],
      0.13,
      0.045,
      { steps: 10, sides: 8 },
    );
    out.add(arm, ['#4b238f', '#9a5cf0']);
  }
  out.add(ball(0.42, 28, 16), ['#5a2ba8', '#b27bff'], at(0, 0.3, -0.04, { scale: [1, 0.76, 1] }));
  for (const s of [-1, 1]) eye(out, s * 0.27, 0.42, 0.26, 0.075);
  return out.build();
}

/** Five arms that point away from each other. */
function star(): THREE.BufferGeometry {
  const out = new Model();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    out.add(
      limb(
        [
          [0, 0.17, 0],
          [c * 0.42, 0.15, s * 0.42],
          [c * 0.84, 0.1, s * 0.84],
        ],
        0.27,
        0.09,
        { steps: 8, sides: 10 },
      ),
      ['#0c7f6d', '#35d6b2'],
    );
    for (const k of [0.52, 0.66, 0.78])
      out.add(ball(0.04, 8, 6), '#d6fff0', at(c * k, 0.33 - k * 0.2, s * k));
  }
  out.add(ball(0.33, 20, 10), ['#12967f', '#3fe0bb'], at(0, 0.18, 0, { scale: [1, 0.65, 1] }));
  return out.build();
}

/** A clam shut tight. */
function clam(): THREE.BufferGeometry {
  const out = new Model();
  const shell = new THREE.SphereGeometry(0.5, 60, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = shell.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i) + 0.42];
    const rib = 1 + 0.045 * Math.cos(Math.atan2(x, z) * 15) * Math.min(1, z * 2.4);
    p.setXYZ(i, x * rib * 1.16, y * rib * 0.66, (z * rib - 0.42) * 1.02);
  }
  shell.computeVertexNormals();
  out.add(shell, ['#77809c', '#dfe2f0'], at(0, 0.07, 0));
  out.add(ball(0.11, 10, 8), '#aab0c8', at(0, 0.14, -0.46, { scale: [1.9, 0.8, 0.8] }));
  return out.build();
}

export const CREATURES: Record<Exclude<Kind, 'coral'>, () => THREE.BufferGeometry> = {
  crab,
  jelly,
  fish,
  octopus,
  star,
  clam,
};

/** How high each one's number floats. */
export const NUMBER_Y: Record<Kind, number> = {
  coral: 0.12,
  crab: 0.42,
  jelly: 0.56,
  fish: 0.48,
  octopus: 0.62,
  star: 0.38,
  clam: 0,
};

/** A sea urchin: a dark ball full of spines. */
export function urchinModel(): THREE.BufferGeometry {
  const out = new Model();
  out.add(ball(0.27, 16, 12), ['#1a0f2b', '#4d2a72'], at(0, 0.24, 0));
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 64; i++) {
    const y = 1 - (i / 63) * 1.35;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const a = i * 2.39996;
    const dir = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    const size = 0.34 + hash(i, 5) * 0.12;
    const spine = new THREE.ConeGeometry(0.026, size, 5).translate(0, 0.22 + size / 2, 0);
    out.add(
      spine,
      i % 3 ? '#6b3fa0' : '#a06be0',
      at(0, 0.24, 0).multiply(
        new THREE.Matrix4().makeRotationFromQuaternion(
          new THREE.Quaternion().setFromUnitVectors(up, dir),
        ),
      ),
    );
  }
  return out.build();
}

/** The buoy that marks an urchin: a life ring in red and white. */
export function buoyModel(): THREE.BufferGeometry {
  const out = new Model();
  const ring = (from: number, size: number, thick: number, paint: string) =>
    out.add(
      new THREE.TorusGeometry(0.4, thick, 12, 10, size).rotateZ(from).rotateX(-Math.PI / 2),
      paint,
      at(0, 0.13, 0),
    );
  for (let i = 0; i < 4; i++) {
    const from = (i * Math.PI) / 2;
    ring(from + 0.42, Math.PI / 2 - 0.84, 0.175, '#fff8ea');
    ring(from - 0.42, 0.84, 0.19, '#ff3d2e');
  }
  return out.build();
}

/** A small fish of a school, looking along +x. */
export function minnowModel(): THREE.BufferGeometry {
  const out = new Model();
  out.add(ball(0.2, 12, 8), ['#ffffff', '#b8c8d8'], at(0, 0, 0, { scale: [1.5, 0.9, 0.55] }));
  const tail = new THREE.ConeGeometry(0.15, 0.26, 4).rotateZ(-Math.PI / 2);
  out.add(tail, '#e8eef4', at(-0.38, 0, 0, { scale: [1, 1, 0.25] }));
  eye(out, 0.18, 0.05, 0.08, 0.035);
  return out.build();
}
