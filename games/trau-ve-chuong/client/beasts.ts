/** The buffaloes and the ducks: each one mesh on a few joints, and the faces they pull. */
import {
  Bone,
  BoxGeometry,
  type BufferGeometry,
  CapsuleGeometry,
  CatmullRomCurve3,
  ConeGeometry,
  CylinderGeometry,
  Group,
  type Material,
  Skeleton,
  SkinnedMesh,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import type { Kind } from '../server/game/herd.js';
import { emblem } from './emblems.js';
import { ball, Model, type Placing, shade, type Three, taper } from './model.js';

/** What moves by itself, by the joint it hangs on and where it sits, standing. */
const JOINTS = {
  body: [null, [0, 0.16, 0]],
  legFL: ['body', [-0.17, 0.2, 0.17]],
  legFR: ['body', [0.17, 0.2, 0.17]],
  legBL: ['body', [-0.17, 0.2, -0.2]],
  legBR: ['body', [0.17, 0.2, -0.2]],
  tail: ['body', [0, 0.42, -0.33]],
  head: ['body', [0, 0.5, 0.2]],
  earL: ['head', [-0.19, 0.6, 0.22]],
  earR: ['head', [0.19, 0.6, 0.22]],
  eyeL: ['head', [-0.092, 0.625, 0.385]],
  eyeR: ['head', [0.092, 0.625, 0.385]],
  pupilL: ['head', [-0.092, 0.625, 0.385]],
  pupilR: ['head', [0.092, 0.625, 0.385]],
  lidL: ['head', [-0.092, 0.625, 0.385]],
  lidR: ['head', [0.092, 0.625, 0.385]],
  browL: ['head', [-0.092, 0.715, 0.42]],
  browR: ['head', [0.092, 0.715, 0.42]],
  spiral: ['head', [0, 0.625, 0.45]],
  happy: ['head', [0, 0.625, 0.44]],
  smile: ['head', [0, 0.435, 0.555]],
  mouth: ['head', [0, 0.425, 0.545]],
  tongue: ['head', [0, 0.42, 0.55]],
  straw: ['head', [0.06, 0.44, 0.54]],
  drop: ['head', [0.2, 0.74, 0.3]],
  stars: ['head', [0, 0.95, 0.24]],
} as const satisfies Record<string, readonly [string | null, Three]>;
export type Joint = keyof typeof JOINTS;
const NAMES = Object.keys(JOINTS) as Joint[];

/** Hidden until a face needs them. */
const HIDDEN: readonly Joint[] = [
  'spiral',
  'happy',
  'smile',
  'mouth',
  'tongue',
  'straw',
  'drop',
  'stars',
];

/** The colours of the cloths and their pens, in the order of the herd. */
export const CLOTHS = ['#e23a35', '#2489e0', '#ffc21f', '#9a4fd0'] as const;

interface Hide {
  fur: string;
  belly: string;
  muzzle: string;
  horn: string;
}
/** Buffaloes come in more than one colour. */
const HIDES: Hide[] = [
  { fur: '#5d5a6b', belly: '#85808f', muzzle: '#a89da5', horn: '#e9dcc0' },
  { fur: '#8a6455', belly: '#b08a76', muzzle: '#d1ad99', horn: '#efe2c4' },
  { fur: '#e2b3a6', belly: '#f3d2c6', muzzle: '#f7ddd2', horn: '#cdb893' },
  { fur: '#5d5a6b', belly: '#85808f', muzzle: '#a89da5', horn: '#e9dcc0' },
];
const CALF: Hide = { fur: '#b58560', belly: '#dcb48e', muzzle: '#efd3b6', horn: '#e9dcc0' };
const STUBBORN: Hide = { fur: '#3e3a4c', belly: '#5d566b', muzzle: '#7d7385', horn: '#d8c7a4' };
const HOOF = '#2d2630';
const INK = '#1d1822';

const curve = (...points: Three[]) => new CatmullRomCurve3(points.map((p) => new Vector3(...p)));

class Body {
  readonly m = new Model();
  on(joint: Joint, shape: BufferGeometry, color: string | [string, string], placing: Placing = {}) {
    this.m.add(shape, color, { ...placing, joint: NAMES.indexOf(joint) });
    return this;
  }
  /** The same on both sides: `at` and `turn` are the right one's. */
  both(joint: (side: 'L' | 'R') => Joint, shape: () => BufferGeometry, color: string, p: Placing) {
    const [x, y, z] = p.at ?? [0, 0, 0];
    const [rx, ry, rz] = p.turn ?? [0, 0, 0];
    this.on(joint('R'), shape(), color, p);
    return this.on(joint('L'), shape(), color, { ...p, at: [-x, y, z], turn: [rx, -ry, -rz] });
  }
}

function spiral(): BufferGeometry {
  const points = Array.from({ length: 22 }, (_, i) => {
    const a = i * 0.62;
    const r = 0.008 + i * 0.0028;
    return new Vector3(Math.cos(a) * r, Math.sin(a) * r, 0);
  });
  return taper(new CatmullRomCurve3(points), 0.011, 0.011, 44, 5);
}

function beast(kind: Kind, index: number): BufferGeometry {
  const { fur, belly, muzzle, horn } =
    kind === 'nghe' ? CALF : kind === 'li' ? STUBBORN : (HIDES[index % HIDES.length] as Hide);
  const cloth = CLOTHS[index % CLOTHS.length] as string;
  const b = new Body();
  const dark = shade(fur, -0.07);
  // Trunk: a barrel with a belly, wider behind.
  b.on('body', ball(0.29), [belly, fur], { at: [0, 0.37, -0.05], scale: [0.98, 0.86, 1.16] });
  b.on('body', ball(0.2), fur, { at: [0, 0.44, 0.17], scale: [1, 0.95, 0.8] });
  for (const [leg, x, z] of [
    ['legFL', -0.17, 0.17],
    ['legFR', 0.17, 0.17],
    ['legBL', -0.17, -0.2],
    ['legBR', 0.17, -0.2],
  ] as const) {
    b.on(leg, new CapsuleGeometry(0.078, 0.1, 5, 12), dark, { at: [x, 0.17, z] });
    b.on(leg, new CylinderGeometry(0.08, 0.092, 0.075, 12), HOOF, { at: [x, 0.04, z] });
  }
  b.on(
    'tail',
    taper(curve([0, 0.45, -0.34], [0.01, 0.4, -0.44], [0.03, 0.26, -0.46]), 0.022, 0.014, 8, 6),
    dark,
  ).on('tail', ball(0.045), HOOF, { at: [0.035, 0.22, -0.46], scale: [0.8, 1.5, 0.8] });

  // The cloth on its back, with a fringe and the sign of its pen.
  const wrap = new SphereGeometry(0.303, 26, 8, 0, Math.PI * 2, 0, 1.12);
  b.on('body', wrap, cloth, { at: [0, 0.372, -0.07], scale: [1, 0.88, 0.86] });
  b.on('body', new TorusGeometry(0.273, 0.018, 6, 30), '#fff3d6', {
    at: [0, 0.489, -0.07],
    turn: [Math.PI / 2, 0, 0],
    scale: [1, 0.86, 1],
  });
  b.on('body', emblem(index, 0.115, 0.02), '#fff8e6', {
    at: [0, 0.632, -0.07],
    turn: [-Math.PI / 2, 0, 0],
  });

  // Head: a broad brow, a big soft muzzle.
  b.on('head', ball(0.2), fur, { at: [0, 0.6, 0.25], scale: [1.06, 0.98, 0.95] });
  b.on('head', ball(0.155), muzzle, { at: [0, 0.485, 0.41], scale: [1.18, 0.82, 0.95] });
  b.both(
    () => 'head',
    () => ball(0.026),
    INK,
    {
      at: [0.062, 0.53, 0.545],
      scale: [1, 0.75, 0.6],
      turn: [-0.4, 0.3, 0.3],
    },
  );
  b.both(
    (s) => `ear${s}`,
    () => ball(0.085),
    dark,
    { at: [0.265, 0.585, 0.215], scale: [1.35, 0.62, 0.45], turn: [0, 0, -0.32] },
  );
  b.both(
    (s) => `ear${s}`,
    () => ball(0.055),
    muzzle,
    {
      at: [0.272, 0.588, 0.242],
      scale: [1.35, 0.55, 0.35],
      turn: [0, 0, -0.32],
    },
  );
  if (kind === 'nghe') {
    b.both(
      () => 'head',
      () => new ConeGeometry(0.035, 0.09, 9),
      horn,
      {
        at: [0.105, 0.8, 0.21],
        turn: [0, 0, -0.35],
      },
    );
    for (const [x, lean] of [
      [-0.03, 0.4],
      [0, 0],
      [0.03, -0.4],
    ] as const)
      b.on('head', new ConeGeometry(0.03, 0.11, 6), shade(fur, -0.16), {
        at: [x, 0.815, 0.27],
        turn: [0.35, 0, lean],
      });
  } else {
    // A crescent of horns.
    for (const s of [-1, 1]) {
      const c = curve(
        [0.09 * s, 0.735, 0.22],
        [0.23 * s, 0.775, 0.19],
        [0.345 * s, 0.875, 0.16],
        [0.345 * s, 1.01, 0.15],
        [0.265 * s, 1.09, 0.17],
      );
      b.on('head', taper(c, 0.062, 0.01, 18, 10), horn);
      b.on('head', ball(0.034), cloth, { at: [0.265 * s, 1.09, 0.17] });
      for (const t of [0.12, 0.26, 0.4]) {
        const p = c.getPointAt(t);
        const q = c.getTangentAt(t);
        b.on('head', new TorusGeometry(0.06 - t * 0.052, 0.008, 5, 14), shade(horn, -0.16), {
          at: [p.x, p.y, p.z],
          turn: [0, Math.PI / 2, 0].map((v, i) => (i === 2 ? Math.atan2(q.y, q.x) : v)) as [
            number,
            number,
            number,
          ],
        });
      }
    }
  }
  if (kind === 'li') {
    b.on('head', new TorusGeometry(0.045, 0.011, 7, 18), '#ffcf4a', { at: [0, 0.475, 0.56] });
  }
  // Its colour shows from the front too: a scarf, tips on the horns and a cap with its sign.
  b.on('body', new TorusGeometry(0.155, 0.052, 9, 24), cloth, {
    at: [0, 0.41, 0.235],
    turn: [0.75, 0, 0],
    scale: [1.12, 1, 1],
  });
  b.on('body', new CylinderGeometry(0.03, 0.058, 0.09, 10), '#ffcb3d', { at: [0, 0.27, 0.385] });
  const cap = new SphereGeometry(0.212, 22, 8, 0, Math.PI * 2, 0, 0.98);
  b.on('head', cap, cloth, { at: [0, 0.605, 0.25], scale: [1.06, 1, 0.96], turn: [0.2, 0, 0] });
  b.on('head', emblem(index, 0.095, 0.02), '#fff8e6', {
    at: [0, 0.795, 0.32],
    turn: [-0.98, 0, 0],
  });

  const big = kind === 'nghe' ? 1.22 : 1;
  b.both(
    (s) => `eye${s}`,
    () => ball(0.068),
    '#ffffff',
    {
      at: [0.092, 0.625, 0.385],
      scale: [0.95 * big, 1.12 * big, 0.62],
    },
  );
  b.both(
    (s) => `pupil${s}`,
    () => ball(0.036),
    INK,
    {
      at: [0.084, 0.62, 0.424],
      scale: [big, 1.25 * big, 0.5],
    },
  );
  b.on('pupilR', ball(0.012), '#ffffff', { at: [0.096, 0.642, 0.442] });
  b.on('pupilL', ball(0.012), '#ffffff', { at: [-0.072, 0.642, 0.442] });
  // Lids hang over the eyes and are pulled down by their joint's height.
  b.both(
    (s) => `lid${s}`,
    () => new SphereGeometry(0.076, 16, 8, 0, Math.PI * 2, 0, 1.62),
    dark,
    {
      at: [0.092, 0.625, 0.385],
      scale: [0.98 * big, 1.1 * big, 0.72],
      turn: [-1.05, 0, 0],
    },
  );
  b.both(
    (s) => `brow${s}`,
    () => new CapsuleGeometry(0.014, 0.07, 4, 8),
    INK,
    {
      at: [0.092, 0.72, 0.425],
      turn: [0, 0, Math.PI / 2],
    },
  );
  for (const s of [-1, 1]) {
    b.on('spiral', new CylinderGeometry(0.08, 0.08, 0.012, 20), '#ffffff', {
      at: [0.092 * s, 0.63, 0.452],
      turn: [Math.PI / 2 - 0.1, 0, 0],
    });
    b.on('spiral', spiral(), INK, { at: [0.092 * s, 0.63, 0.464], scale: [s, 1, 1] });
  }
  for (const s of [-1, 1])
    b.on('happy', new TorusGeometry(0.052, 0.016, 7, 16, Math.PI), INK, {
      at: [0.095 * s, 0.605, 0.446],
      turn: [-0.15, s * 0.2, 0],
    });
  b.on('smile', new TorusGeometry(0.06, 0.011, 6, 16, Math.PI * 0.8), INK, {
    at: [0, 0.49, 0.556],
    turn: [0.35, 0, Math.PI * 1.1],
  });
  b.on('mouth', ball(0.05), '#6b1f2c', { at: [0, 0.425, 0.535], scale: [1.05, 1, 0.4] });
  b.on('tongue', new CapsuleGeometry(0.034, 0.07, 5, 10), '#ff7f8f', {
    at: [0.015, 0.385, 0.552],
    scale: [1, 1, 0.45],
    turn: [-0.15, 0, 0.12],
  });
  for (const [turn, long] of [
    [-0.9, 0.24],
    [-1.25, 0.2],
    [-0.55, 0.18],
  ] as const)
    b.on('straw', new CylinderGeometry(0.009, 0.009, long, 5), '#f2c14a', {
      at: [0.06 + long * 0.36, 0.445, 0.555],
      turn: [0, 0, turn],
    });
  b.on('drop', ball(0.04), '#7fd3ff', { at: [0.2, 0.74, 0.3] }).on(
    'drop',
    new ConeGeometry(0.033, 0.08, 9),
    '#7fd3ff',
    { at: [0.2, 0.788, 0.3] },
  );
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    b.on('stars', emblem(1, 0.062, 0.022), '#ffd633', {
      at: [Math.cos(a) * 0.27, 0.95 + (i % 2) * 0.03, 0.24 + Math.sin(a) * 0.27],
      turn: [-0.5, 0, i],
    });
  }
  return b.m.build(true);
}

export interface Rig {
  /** Stands on the mud at its middle. */
  group: Group;
  /** Turns, tips and is squashed inside it. */
  spin: Group;
  joints: Record<Joint, Bone>;
  mesh: SkinnedMesh;
}

const shapes = new Map<string, BufferGeometry>();

/** Leans everyone back a little, so that a camera from above sees their faces. */
const LEAN = -0.2;

export function makeBeast(kind: Kind, index: number, skin: Material): Rig {
  const key = `${kind}/${index}`;
  let shape = shapes.get(key);
  if (!shape) {
    shape = beast(kind, index);
    shapes.set(key, shape);
  }
  const mesh = new SkinnedMesh(shape, skin);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  const joints = {} as Record<Joint, Bone>;
  for (const name of NAMES) joints[name] = new Bone();
  for (const name of NAMES) {
    const [parent, [x, y, z]] = JOINTS[name];
    const [px, py, pz] = parent ? JOINTS[parent][1] : [0, 0, 0];
    joints[name].position.set(x - px, y - py, z - pz);
    if (parent) joints[parent].add(joints[name]);
    else mesh.add(joints[name]);
  }
  mesh.updateMatrixWorld(true);
  mesh.bind(new Skeleton(NAMES.map((name) => joints[name])));
  for (const name of HIDDEN) joints[name].scale.setScalar(0.001);
  const size = kind === 'nghe' ? 0.92 : kind === 'li' ? 1.2 : 1.16;
  joints.head.scale.setScalar(kind === 'nghe' ? 1.32 : 1.16);
  const tilt = new Group();
  tilt.rotation.x = LEAN;
  tilt.scale.setScalar(size);
  const spin = new Group();
  const group = new Group();
  spin.add(mesh);
  tilt.add(spin);
  group.add(tilt);
  return { group, spin, joints, mesh };
}

/** How a face looks. Everything is 0 (not at all) to 1, but `brow`, `lookX` and `lookY`: -1 to 1. */
export interface Face {
  lids: number;
  /** Up in wonder, or down in anger. */
  brow: number;
  lookX: number;
  lookY: number;
  wide: number;
  dizzy: number;
  /** Eyes shut with joy. */
  happy: number;
  smile: number;
  mouth: number;
  tongue: number;
  straw: number;
  sweat: number;
}

export const CALM: Face = {
  lids: 0,
  brow: 0,
  lookX: 0,
  lookY: 0,
  wide: 0,
  dizzy: 0,
  happy: 0,
  smile: 0,
  mouth: 0,
  tongue: 0,
  straw: 0,
  sweat: 0,
};

/** Puts a face on; `t` runs, for what goes round. */
export function wear({ joints }: Rig, face: Face, t: number) {
  const seen = (joint: Joint, k: number) => joints[joint].scale.setScalar(Math.max(0.001, k));
  const eyes = Math.max(0, 1 - face.dizzy - face.happy);
  for (const [s, side] of [
    [-1, 'L'],
    [1, 'R'],
  ] as const) {
    seen(`eye${side}`, eyes * (1 + face.wide * 0.32));
    // Shut lids are too thin to hide the light in a pupil.
    seen(`pupil${side}`, face.lids > 0.85 ? 0 : eyes * (1 - face.wide * 0.35));
    const pupil = joints[`pupil${side}`];
    const [, [hx, hy, hz]] = JOINTS.head;
    const [, [x, y, z]] = JOINTS[`pupil${side}`];
    pupil.position.set(
      x - hx + face.lookX * 0.03,
      y - hy + face.lookY * 0.032,
      z - hz + face.wide * 0.026,
    );
    const lid = joints[`lid${side}`];
    seen(`lid${side}`, eyes);
    lid.rotation.x = face.lids * 1.55;
    const brow = joints[`brow${side}`];
    brow.position.y =
      JOINTS.browL[1][1] - hy + Math.max(0, face.brow) * 0.055 + 0.02 - face.lids * 0.01;
    brow.rotation.z = s * (0.12 + Math.min(0, face.brow) * -0.5 - Math.max(0, face.brow) * 0.4);
  }
  seen('spiral', face.dizzy);
  seen('happy', face.happy);
  seen('stars', face.dizzy);
  joints.stars.rotation.y = t * 5;
  seen('smile', face.smile * (1 - Math.min(1, face.mouth * 3)));
  seen('mouth', face.mouth);
  seen('tongue', face.tongue);
  seen('straw', face.straw);
  joints.straw.rotation.z = Math.sin(t * 17) * 0.12;
  seen('drop', face.sweat);
  joints.drop.position.y = JOINTS.drop[1][1] - JOINTS.head[1][1] - ((t * 0.9) % 1) * 0.12;
}

/* Ducks. */

const DUCK_JOINTS = {
  body: [0, 0.12, 0],
  head: [0, 0.3, 0.1],
  wingL: [-0.13, 0.24, 0],
  wingR: [0.13, 0.24, 0],
  footL: [-0.06, 0.1, 0],
  footR: [0.06, 0.1, 0],
  beak: [0, 0.4, 0.24],
} as const satisfies Record<string, Three>;
export type DuckJoint = keyof typeof DUCK_JOINTS;
const DUCK_NAMES = Object.keys(DUCK_JOINTS) as DuckJoint[];

let duckShape: BufferGeometry | null = null;

function duck(): BufferGeometry {
  const m = new Model();
  const on = (joint: DuckJoint, shape: BufferGeometry, color: string, p: Placing = {}) =>
    m.add(shape, color, { ...p, joint: DUCK_NAMES.indexOf(joint) });
  const [white, beak] = ['#fffdf4', '#ff9d1e'];
  on('body', ball(0.17), white, { at: [0, 0.2, -0.02], scale: [0.95, 0.82, 1.22] });
  on('body', new ConeGeometry(0.075, 0.15, 10), white, {
    at: [0, 0.29, -0.23],
    turn: [-0.8, 0, 0],
  });
  on('head', ball(0.115), white, { at: [0, 0.41, 0.12] });
  on('body', ball(0.09), white, { at: [0, 0.31, 0.1], scale: [0.9, 1.1, 0.9] });
  for (const s of [-1, 1] as const) {
    const side = s < 0 ? 'L' : 'R';
    on(`wing${side}`, ball(0.12), '#ebe5d3', {
      at: [0.16 * s, 0.22, -0.04],
      scale: [0.32, 0.65, 1.15],
    });
    on('head', ball(0.026), INK, { at: [0.062 * s, 0.44, 0.205], scale: [0.8, 1.25, 0.6] });
    on('head', ball(0.009), '#ffffff', { at: [0.066 * s, 0.452, 0.22] });
    on(`foot${side}`, new BoxGeometry(0.08, 0.02, 0.12), beak, { at: [0.065 * s, 0.015, 0.03] });
    on(`foot${side}`, new CylinderGeometry(0.014, 0.014, 0.1, 6), beak, {
      at: [0.065 * s, 0.06, 0],
    });
  }
  on('head', ball(0.055), beak, { at: [0, 0.405, 0.235], scale: [1.15, 0.36, 1.25] });
  on('beak', ball(0.05), shade(beak, -0.1), { at: [0, 0.385, 0.225], scale: [1.05, 0.3, 1.1] });
  return m.build(true);
}

export interface DuckRig {
  group: Group;
  spin: Group;
  joints: Record<DuckJoint, Bone>;
}

export function makeDuck(skin: Material): DuckRig {
  duckShape ??= duck();
  const mesh = new SkinnedMesh(duckShape, skin);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  const joints = {} as Record<DuckJoint, Bone>;
  for (const name of DUCK_NAMES) {
    joints[name] = new Bone();
    const [x, y, z] = DUCK_JOINTS[name];
    joints[name].position.set(x, y, z);
    mesh.add(joints[name]);
  }
  mesh.updateMatrixWorld(true);
  mesh.bind(new Skeleton(DUCK_NAMES.map((name) => joints[name])));
  const spin = new Group();
  const tilt = new Group();
  tilt.rotation.x = LEAN;
  tilt.scale.setScalar(1.25);
  const group = new Group();
  spin.add(mesh);
  tilt.add(spin);
  group.add(tilt);
  return { group, spin, joints };
}
