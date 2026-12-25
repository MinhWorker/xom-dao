/** The kid and the puppies: each one mesh on a few joints. */
import {
  Bone,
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
import { ball, Model, type Placing, shade, type Three, taper } from './model.js';

type Joints = Record<string, readonly [string | null, Three]>;

export interface Rig<J extends string> {
  /** Stands on the floor at its middle. */
  group: Group;
  /** Turns and is squashed inside it. */
  spin: Group;
  joints: Record<J, Bone>;
}

/** Leans everyone back a little, so that a camera from above sees their faces. */
const LEAN = -0.24;
const INK = '#2a1c1c';

/** Hangs `shape` on its joints: each names its parent and where it is, standing. */
function rigged<J extends string>(
  table: Joints,
  shape: BufferGeometry,
  skin: Material,
  size: number,
): Rig<J> {
  const mesh = new SkinnedMesh(shape, skin);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  const names = Object.keys(table) as J[];
  const joints = Object.fromEntries(names.map((n) => [n, new Bone()])) as Record<J, Bone>;
  for (const name of names) {
    const [parent, [x, y, z]] = table[name] as Joints[string];
    const [px, py, pz] = parent ? (table[parent] as Joints[string])[1] : [0, 0, 0];
    joints[name].position.set(x - px, y - py, z - pz);
    if (parent) joints[parent as J].add(joints[name]);
    else mesh.add(joints[name]);
  }
  mesh.updateMatrixWorld(true);
  mesh.bind(new Skeleton(names.map((name) => joints[name])));
  const [spin, tilt, group] = [new Group(), new Group(), new Group()];
  tilt.rotation.x = LEAN;
  tilt.scale.setScalar(size);
  spin.add(mesh);
  tilt.add(spin);
  group.add(tilt);
  return { group, spin, joints };
}

/** Gathers shapes joint by joint. */
class Body<J extends string> {
  readonly m = new Model();
  private readonly names: string[];
  constructor(table: Joints) {
    this.names = Object.keys(table);
  }
  on(joint: J, shape: BufferGeometry, color: string | [string, string], placing: Placing = {}) {
    this.m.add(shape, color, { ...placing, joint: this.names.indexOf(joint) });
    return this;
  }
  /** The same on both sides: `at` and `turn` are the right one's. */
  both(joint: (side: 'L' | 'R') => J, shape: () => BufferGeometry, color: string, p: Placing) {
    const [x, y, z] = p.at ?? [0, 0, 0];
    const [rx, ry, rz] = p.turn ?? [0, 0, 0];
    this.on(joint('R'), shape(), color, p);
    return this.on(joint('L'), shape(), color, { ...p, at: [-x, y, z], turn: [rx, -ry, -rz] });
  }
}

const curve = (...points: Three[]) => new CatmullRomCurve3(points.map((p) => new Vector3(...p)));

/* The kid. */

const KID = {
  body: [null, [0, 0.22, 0]],
  legL: ['body', [-0.07, 0.24, 0]],
  legR: ['body', [0.07, 0.24, 0]],
  armL: ['body', [-0.15, 0.42, 0]],
  armR: ['body', [0.15, 0.42, 0]],
  head: ['body', [0, 0.47, 0]],
  tailL: ['head', [-0.2, 0.74, -0.08]],
  tailR: ['head', [0.2, 0.74, -0.08]],
  eyes: ['head', [0, 0.645, 0.2]],
  happy: ['head', [0, 0.645, 0.2]],
  brows: ['head', [0, 0.73, 0.2]],
  mouth: ['head', [0, 0.545, 0.21]],
  smile: ['head', [0, 0.55, 0.21]],
} as const satisfies Joints;
export type KidJoint = keyof typeof KID;
export type KidRig = Rig<KidJoint>;

const SKIN = '#ffcfa6';
const HAIR = '#33222b';
const SHIRT = '#ffc42e';
const SHORTS = '#2f6fd0';
const BAG = '#e5473c';

function kid(): BufferGeometry {
  const b = new Body<KidJoint>(KID);
  b.both(
    (s) => `leg${s}`,
    () => new CapsuleGeometry(0.052, 0.1, 5, 12),
    SKIN,
    { at: [0.075, 0.13, 0] },
  );
  b.both(
    (s) => `leg${s}`,
    () => new CylinderGeometry(0.068, 0.082, 0.12, 14),
    SHORTS,
    { at: [0.074, 0.22, 0] },
  );
  b.both(
    (s) => `leg${s}`,
    () => ball(0.066),
    '#f4f0ea',
    { at: [0.075, 0.04, 0.025], scale: [0.95, 0.62, 1.4] },
  );
  b.both(
    (s) => `leg${s}`,
    () => ball(0.066),
    BAG,
    { at: [0.075, 0.052, 0.035], scale: [0.85, 0.6, 1.2] },
  );
  b.on('body', new CapsuleGeometry(0.13, 0.1, 8, 20), SHIRT, {
    at: [0, 0.37, 0],
    scale: [1.05, 1, 0.86],
  });
  b.on('body', new TorusGeometry(0.128, 0.013, 6, 26), '#fff6df', {
    at: [0, 0.335, 0],
    turn: [Math.PI / 2, 0, 0],
    scale: [1.08, 0.9, 1],
  });
  // The bag on its back, for the biscuits.
  b.on('body', ball(0.125), BAG, { at: [0, 0.385, -0.13], scale: [0.95, 1.12, 0.62] });
  b.on('body', ball(0.075), shade(BAG, -0.1), { at: [0, 0.345, -0.195], scale: [1, 0.72, 0.5] });
  b.both(
    () => 'body',
    () => new TorusGeometry(0.1, 0.014, 6, 16, Math.PI),
    BAG,
    { at: [0.085, 0.4, 0.02], turn: [0, Math.PI / 2, 0], scale: [1.05, 1, 1] },
  );
  b.both(
    (s) => `arm${s}`,
    () => new CapsuleGeometry(0.043, 0.13, 5, 12),
    SKIN,
    { at: [0.175, 0.325, 0], turn: [0, 0, 0.16] },
  );
  b.both(
    (s) => `arm${s}`,
    () => ball(0.066),
    SHIRT,
    { at: [0.155, 0.41, 0], scale: [1, 1.05, 1] },
  );
  b.both(
    (s) => `arm${s}`,
    () => ball(0.047),
    SKIN,
    { at: [0.192, 0.24, 0.005] },
  );
  // A big round head.
  b.on('head', ball(0.225), SKIN, { at: [0, 0.655, 0], scale: [1.04, 0.95, 0.98] });
  b.both(
    () => 'head',
    () => ball(0.045),
    SKIN,
    { at: [0.228, 0.635, 0] },
  );
  const hair = new SphereGeometry(0.245, 28, 14, 0, Math.PI * 2, 0, 1.75);
  b.on('head', hair, HAIR, { at: [0, 0.672, -0.022], turn: [-0.5, 0, 0], scale: [1.03, 0.98, 1] });
  for (const [x, turn, r] of [
    [-0.13, 0.5, 0.078],
    [-0.045, 0.18, 0.082],
    [0.05, -0.16, 0.08],
    [0.135, -0.5, 0.075],
  ] as const)
    b.on('head', ball(r), HAIR, {
      at: [x, 0.79 - Math.abs(x) * 0.25, 0.168 - Math.abs(x) * 0.35],
      scale: [0.95, 0.82, 0.5],
      turn: [-0.55, 0, turn],
    });
  b.both(
    (s) => `tail${s}`,
    () => ball(0.085),
    HAIR,
    { at: [0.275, 0.7, -0.09], scale: [0.85, 1.35, 0.85], turn: [0, 0, 0.45] },
  );
  b.both(
    (s) => `tail${s}`,
    () => new TorusGeometry(0.034, 0.017, 7, 14),
    BAG,
    { at: [0.218, 0.765, -0.08], turn: [0, Math.PI / 2, 0.6] },
  );
  b.both(
    () => 'eyes',
    () => ball(0.035),
    INK,
    { at: [0.085, 0.64, 0.205], scale: [0.85, 1.25, 0.5], turn: [0, 0.35, 0] },
  );
  b.both(
    () => 'eyes',
    () => ball(0.0125),
    '#ffffff',
    { at: [0.094, 0.658, 0.224] },
  );
  b.both(
    () => 'happy',
    () => new TorusGeometry(0.034, 0.011, 6, 14, Math.PI),
    INK,
    { at: [0.085, 0.635, 0.214], turn: [0, 0.3, 0] },
  );
  b.both(
    () => 'brows',
    () => new CapsuleGeometry(0.0085, 0.04, 4, 7),
    HAIR,
    { at: [0.088, 0.71, 0.2], turn: [0, 0.3, Math.PI / 2 - 0.12] },
  );
  b.both(
    () => 'head',
    () => ball(0.034),
    '#ff9f8c',
    { at: [0.142, 0.585, 0.172], scale: [1.1, 0.7, 0.4], turn: [0, 0.6, 0] },
  );
  b.on('smile', new TorusGeometry(0.036, 0.009, 6, 14, Math.PI * 0.86), INK, {
    at: [0, 0.578, 0.219],
    turn: [0.2, 0, Math.PI * 1.07],
  });
  b.on('mouth', ball(0.034), '#8c2433', { at: [0, 0.55, 0.212], scale: [1.1, 1, 0.4] });
  return b.m.build(true);
}

/* The puppies. */

const PUP = {
  body: [null, [0, 0.12, 0]],
  legFL: ['body', [-0.075, 0.15, 0.1]],
  legFR: ['body', [0.075, 0.15, 0.1]],
  legBL: ['body', [-0.075, 0.15, -0.1]],
  legBR: ['body', [0.075, 0.15, -0.1]],
  tail: ['body', [0, 0.25, -0.17]],
  head: ['body', [0, 0.27, 0.13]],
  earL: ['head', [-0.13, 0.47, 0.13]],
  earR: ['head', [0.13, 0.47, 0.13]],
  eyes: ['head', [0, 0.4, 0.28]],
  happy: ['head', [0, 0.4, 0.28]],
  jaw: ['head', [0, 0.315, 0.27]],
  tongue: ['head', [0, 0.31, 0.32]],
} as const satisfies Joints;
export type PupJoint = keyof typeof PUP;
export type PupRig = Rig<PupJoint>;

/** Coat, belly, ears and patch of each puppy in a yard. */
const COATS = [
  { fur: '#f0a848', light: '#fff0d2', ear: '#b9682a', patch: null },
  { fur: '#fffaf0', light: '#ffffff', ear: '#4b3b3c', patch: '#4b3b3c' },
  { fur: '#8a5638', light: '#f3d9b6', ear: '#5b3523', patch: null },
] as const;
export const COLLARS = ['#e5473c', '#2f8fe0', '#37b36a'] as const;

function pup(index: number): BufferGeometry {
  const { fur, light, ear, patch } = COATS[index % COATS.length] as (typeof COATS)[number];
  const collar = COLLARS[index % COLLARS.length] as string;
  const b = new Body<PupJoint>(PUP);
  b.on('body', ball(0.15), [light, fur], { at: [0, 0.2, -0.02], scale: [0.95, 0.88, 1.3] });
  if (patch) b.on('body', ball(0.09), patch, { at: [0.05, 0.27, -0.08], scale: [1, 0.62, 1.15] });
  for (const [leg, x, z] of [
    ['legFL', -0.078, 0.1],
    ['legFR', 0.078, 0.1],
    ['legBL', -0.082, -0.12],
    ['legBR', 0.082, -0.12],
  ] as const) {
    b.on(leg, new CapsuleGeometry(0.042, 0.06, 5, 11), fur, { at: [x, 0.1, z] });
    b.on(leg, ball(0.05), light, { at: [x, 0.035, z + 0.015], scale: [1, 0.68, 1.2] });
  }
  b.on(
    'tail',
    taper(curve([0, 0.25, -0.18], [0, 0.35, -0.26], [0, 0.45, -0.24]), 0.042, 0.02, 10, 9),
    fur,
  ).on('tail', ball(0.03), light, { at: [0, 0.455, -0.235] });
  b.on('body', new TorusGeometry(0.105, 0.024, 8, 22), collar, {
    at: [0, 0.275, 0.1],
    turn: [1.05, 0, 0],
  });
  b.on('body', ball(0.03), '#ffd23f', { at: [0, 0.205, 0.195] });
  // Mostly head.
  b.on('head', ball(0.17), fur, { at: [0, 0.4, 0.14], scale: [1.08, 0.96, 0.95] });
  b.on('head', ball(0.06), light, {
    at: [0, 0.455, 0.27],
    scale: [0.55, 1.35, 0.5],
    turn: [-0.35, 0, 0],
  });
  b.on('head', ball(0.085), light, { at: [0, 0.35, 0.275], scale: [1.12, 0.78, 0.85] });
  b.on('head', ball(0.033), INK, { at: [0, 0.388, 0.345], scale: [1.2, 0.8, 0.8] });
  if (patch)
    b.on('head', ball(0.066), patch, { at: [0.09, 0.425, 0.235], scale: [0.9, 1.05, 0.62] });
  b.both(
    (s) => `ear${s}`,
    () => ball(0.082),
    ear,
    { at: [0.185, 0.4, 0.13], scale: [0.5, 1.32, 0.86], turn: [0, 0, 0.28] },
  );
  b.both(
    () => 'eyes',
    () => ball(0.031),
    INK,
    { at: [0.078, 0.42, 0.284], scale: [0.9, 1.2, 0.55], turn: [0, 0.3, 0] },
  );
  b.both(
    () => 'eyes',
    () => ball(0.0115),
    '#ffffff',
    { at: [0.086, 0.436, 0.3] },
  );
  b.both(
    () => 'happy',
    () => new TorusGeometry(0.03, 0.0105, 6, 14, Math.PI),
    INK,
    { at: [0.078, 0.412, 0.296], turn: [0, 0.25, 0] },
  );
  b.on('jaw', ball(0.05), '#7c2733', { at: [0, 0.308, 0.305], scale: [0.95, 0.7, 0.6] });
  b.on('tongue', new CapsuleGeometry(0.022, 0.05, 5, 9), '#ff8295', {
    at: [0.012, 0.282, 0.335],
    scale: [1, 1, 0.5],
    turn: [-0.35, 0, 0],
  });
  return b.m.build(true);
}

const shapes = new Map<string, BufferGeometry>();
const kept = (key: string, make: () => BufferGeometry) => {
  const shape = shapes.get(key) ?? make();
  shapes.set(key, shape);
  return shape;
};

export const makeKid = (skin: Material): KidRig => rigged(KID, kept('kid', kid), skin, 1.12);
export const makePup = (index: number, skin: Material): PupRig =>
  rigged(
    PUP,
    kept(`pup${index}`, () => pup(index)),
    skin,
    1.22,
  );

/** A bone for the page of levels and the end of one is drawn in `dom.ts`; this one flies about. */
export function heart(): BufferGeometry {
  const m = new Model();
  for (const s of [-1, 1])
    m.add(ball(0.1), '#ff5470', { at: [s * 0.062, 0.05, 0], scale: [0.85, 0.85, 0.5] });
  m.add(new ConeGeometry(0.135, 0.2, 18), '#ff5470', {
    at: [0, -0.075, 0],
    turn: [Math.PI, 0, 0],
    scale: [1, 1, 0.42],
  });
  return m.build();
}
