/** The five buddies: a fox, a seal, a rabbit, a penguin and a cat, each one mesh on a few joints. */
import {
  Bone,
  BoxGeometry,
  type BufferGeometry,
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  MeshLambertMaterial,
  Skeleton,
  SkinnedMesh,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import type { Element } from '../server/game/model.js';
import { LOOKS } from './elements.js';
import { ball, darker, lighter, Model, type Placing, type Three } from './model.js';

/** What moves by itself, in the order of the mesh's bones. */
export const JOINTS = [
  'body',
  'head',
  'armL',
  'armR',
  'legL',
  'legR',
  'tail',
  'earL',
  'earR',
  'scarf',
] as const;
export type Joint = (typeof JOINTS)[number];

const NECK: Three = [0, 0.52, 0];
/** Where each joint sits, standing; what hangs on the head is a child of it. */
const PIVOTS: Record<Joint, Three> = {
  body: [0, 0.2, 0],
  head: NECK,
  armL: [-0.2, 0.44, 0.02],
  armR: [0.2, 0.44, 0.02],
  legL: [-0.1, 0.18, 0],
  legR: [0.1, 0.18, 0],
  tail: [0, 0.27, -0.17],
  earL: [-0.14, 0.9, 0],
  earR: [0.14, 0.9, 0],
  scarf: [0.06, 0.5, -0.17],
};
const ON_HEAD: readonly Joint[] = ['earL', 'earR'];
const ON_BODY: readonly Joint[] = ['head', 'armL', 'armR', 'tail', 'scarf'];

const DARK = '#2a2430';
const HEAD_Y = 0.74;

const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
const cone = (r: number, h: number, sides: number) => new ConeGeometry(r, h, sides);

class Body {
  readonly m = new Model();

  constructor(private readonly detail: number) {}

  ball(r: number) {
    return ball(r, this.detail);
  }

  on(joint: Joint, shape: BufferGeometry, color: string, placing: Placing = {}) {
    this.m.add(shape, color, { ...placing, joint: JOINTS.indexOf(joint) });
    return this;
  }

  /** The same on both sides; `at` and `turn` are the right one's. */
  pair(joint: 'arm' | 'leg' | 'ear', shape: BufferGeometry, color: string, placing: Placing) {
    const [x, y, z] = placing.at ?? [0, 0, 0];
    const [rx, ry, rz] = placing.turn ?? [0, 0, 0];
    this.on(`${joint}R`, shape, color, placing);
    this.on(`${joint}L`, shape, color, { ...placing, at: [-x, y, z], turn: [rx, -ry, -rz] });
    return this;
  }

  /** The same on both sides of one joint. */
  twice(joint: Joint, shape: BufferGeometry, color: string, placing: Placing) {
    const [x, y, z] = placing.at ?? [0, 0, 0];
    const [rx, ry, rz] = placing.turn ?? [0, 0, 0];
    this.on(joint, shape, color, placing);
    this.on(joint, shape, color, { ...placing, at: [-x, y, z], turn: [rx, -ry, -rz] });
    return this;
  }

  eyes(z = 0.232, x = 0.105) {
    return this.twice('head', this.ball(0.046), DARK, {
      at: [x, HEAD_Y + 0.02, z],
      scale: [0.85, 1.3, 0.55],
    })
      .on('head', this.ball(0.017), '#ffffff', { at: [x + 0.012, HEAD_Y + 0.05, z + 0.024] })
      .on('head', this.ball(0.017), '#ffffff', { at: [-x + 0.012, HEAD_Y + 0.05, z + 0.024] });
  }

  cheeks(color = '#ff9a8a', z = 0.19) {
    return this.twice('head', this.ball(0.042), color, {
      at: [0.175, HEAD_Y - 0.055, z],
      scale: [1, 0.62, 0.55],
    });
  }

  /** Trunk, belly, arms and legs of an animal on two feet. */
  animal(fur: string, belly: string, paws: string) {
    return this.on(
      'body',
      new CapsuleGeometry(0.175, 0.13, 6 * this.detail, 14 * this.detail),
      fur,
      { at: [0, 0.34, 0] },
    )
      .on('body', this.ball(0.14), belly, { at: [0, 0.33, 0.075], scale: [0.92, 1.18, 0.82] })
      .pair('arm', new CapsuleGeometry(0.055, 0.1, 4, 9), fur, {
        at: [0.225, 0.36, 0.03],
        turn: [0, 0, 0.35],
      })
      .pair('arm', this.ball(0.062), paws, { at: [0.25, 0.28, 0.035] })
      .pair('leg', new CapsuleGeometry(0.07, 0.04, 4, 10), fur, { at: [0.1, 0.13, 0] })
      .pair('leg', this.ball(0.078), paws, { at: [0.1, 0.055, 0.035], scale: [1, 0.7, 1.35] });
  }

  head(fur: string, wide = 1.08) {
    return this.on('head', this.ball(0.265), fur, {
      at: [0, HEAD_Y, 0],
      scale: [wide, 0.94, 0.98],
    });
  }

  /** The scarf in the seat's colour: what tells two of the same buddy apart. */
  scarf(color: string) {
    const deep = darker(color, 0.1);
    return this.on('body', new TorusGeometry(0.155, 0.058, 8, 18), color, {
      at: [0, 0.525, 0.005],
      turn: [Math.PI / 2, 0, 0],
      scale: [1.08, 1.02, 1],
    })
      .on('body', this.ball(0.062), deep, { at: [0.06, 0.52, -0.17] })
      .on('scarf', box(0.105, 0.24, 0.035), color, {
        at: [0.02, 0.4, -0.215],
        turn: [0.35, 0, 0.2],
      })
      .on('scarf', box(0.115, 0.05, 0.04), lighter(color, 0.16), {
        at: [-0.002, 0.3, -0.25],
        turn: [0.35, 0, 0.2],
      })
      .on('scarf', box(0.09, 0.2, 0.035), deep, {
        at: [0.1, 0.42, -0.2],
        turn: [0.3, 0, 0.5],
      });
  }
}

const BUILD: Record<Element, (b: Body, fur: string) => Body> = {
  fire: (b, fur) => {
    const cream = '#fff1dc';
    b.animal(fur, cream, '#5a2b22').head(fur);
    b.twice('head', b.ball(0.15), cream, {
      at: [0.11, HEAD_Y - 0.085, 0.115],
      scale: [1, 0.72, 0.82],
    })
      .on('head', cone(0.085, 0.17, 10), cream, {
        at: [0, HEAD_Y - 0.055, 0.27],
        turn: [Math.PI / 2 + 0.12, 0, 0],
        scale: [1, 1, 0.8],
      })
      .on('head', b.ball(0.036), DARK, { at: [0, HEAD_Y - 0.035, 0.352] });
    b.pair('ear', cone(0.115, 0.27, 4), fur, { at: [0.16, 0.99, 0], turn: [0.05, 0.75, -0.24] })
      .pair('ear', cone(0.068, 0.17, 4), '#ffd9b8', {
        at: [0.157, 0.965, 0.042],
        turn: [0.05, 0.75, -0.24],
      })
      .pair('ear', cone(0.05, 0.1, 4), '#5a2b22', {
        at: [0.181, 1.085, 0.002],
        turn: [0.05, 0.75, -0.24],
      });
    // A brush of a tail that ends in flame.
    b.on('tail', b.ball(0.12), fur, { at: [0, 0.34, -0.3], scale: [0.95, 1.1, 1.15] })
      .on('tail', b.ball(0.135), '#f2853a', { at: [0, 0.47, -0.39], scale: [0.95, 1.15, 1] })
      .on('tail', b.ball(0.11), '#ffb83d', { at: [0, 0.6, -0.41], scale: [0.9, 1.15, 0.95] })
      .on('tail', cone(0.085, 0.2, 9), '#ffe58a', { at: [0, 0.74, -0.4], turn: [0.12, 0, 0] });
    return b.eyes().cheeks('#ff8a6a');
  },
  water: (b, fur) => {
    const pale = '#e4f3ff';
    b.on('body', b.ball(0.235), fur, { at: [0, 0.31, -0.01], scale: [0.98, 1.16, 1] })
      .on('body', b.ball(0.19), pale, { at: [0, 0.29, 0.075], scale: [0.94, 1.12, 0.92] })
      .pair('arm', b.ball(0.1), fur, {
        at: [0.27, 0.32, 0.04],
        turn: [0, 0, 0.55],
        scale: [0.55, 1.4, 0.9],
      })
      .pair('leg', b.ball(0.105), darker(fur, 0.09), {
        at: [0.12, 0.045, 0.06],
        scale: [0.95, 0.42, 1.35],
      })
      .on('tail', b.ball(0.1), fur, { at: [0, 0.12, -0.24], scale: [0.9, 0.7, 1.3] });
    for (const x of [-0.09, 0.09])
      b.on('tail', b.ball(0.1), darker(fur, 0.09), {
        at: [x, 0.1, -0.38],
        turn: [0, x * 6, 0],
        scale: [0.62, 0.3, 1.15],
      });
    b.head(fur, 1.12);
    b.twice('head', b.ball(0.095), pale, {
      at: [0.062, HEAD_Y - 0.075, 0.225],
      scale: [1, 0.82, 0.8],
    }).on('head', b.ball(0.042), DARK, { at: [0, HEAD_Y - 0.025, 0.298], scale: [1.25, 0.8, 0.8] });
    for (const y of [0, 0.045])
      b.twice('head', box(0.15, 0.01, 0.01), '#f4fbff', {
        at: [0.205, HEAD_Y - 0.1 + y, 0.235],
        turn: [0, 0.45, (y - 0.02) * 5],
      });
    // A drop of water for a crest.
    b.on('head', b.ball(0.062), '#9fe0ff', { at: [0, HEAD_Y + 0.29, 0.0] }).on(
      'head',
      cone(0.053, 0.12, 9),
      '#9fe0ff',
      { at: [0, HEAD_Y + 0.365, 0.0] },
    );
    return b.eyes(0.225, 0.125).cheeks('#8fc4ff', 0.18);
  },
  lightning: (b, fur) => {
    const cream = '#fff7dd';
    b.animal(fur, cream, cream).head(fur, 1.06);
    b.on('head', b.ball(0.105), cream, { at: [0, HEAD_Y - 0.09, 0.185], scale: [1.25, 0.75, 0.75] })
      .on('head', b.ball(0.028), '#e8716a', {
        at: [0, HEAD_Y - 0.045, 0.262],
        scale: [1.2, 0.8, 0.8],
      })
      .on('head', box(0.045, 0.05, 0.02), '#ffffff', { at: [0, HEAD_Y - 0.13, 0.25] });
    b.pair('ear', new CapsuleGeometry(0.068, 0.3, 5, 10), fur, {
      at: [0.125, 1.1, -0.01],
      turn: [0, 0, -0.14],
      scale: [1, 1, 0.72],
    }).pair('ear', new CapsuleGeometry(0.036, 0.23, 4, 8), '#ffb9ad', {
      at: [0.124, 1.1, 0.03],
      turn: [0, 0, -0.14],
      scale: [1, 1, 0.7],
    });
    // The bolt on its brow.
    for (const [x, y, lean] of [
      [0.018, 0.19, -0.5],
      [-0.014, 0.125, -0.5],
    ] as const)
      b.on('head', box(0.04, 0.095, 0.03), '#f2801e', {
        at: [x, HEAD_Y + y, 0.238 - y * 0.42],
        turn: [-0.75, 0, lean],
      });
    return b
      .on('tail', b.ball(0.095), cream, { at: [0, 0.27, -0.23] })
      .eyes()
      .cheeks('#ff9d6a');
  },
  ice: (b) => {
    const [coat, white, beak] = ['#34406a', '#fbfdff', '#ffa12e'];
    b.on('body', b.ball(0.225), coat, { at: [0, 0.31, -0.01], scale: [0.98, 1.2, 0.98] })
      .on('body', b.ball(0.19), white, { at: [0, 0.29, 0.07], scale: [0.95, 1.16, 0.9] })
      .pair('arm', b.ball(0.095), coat, {
        at: [0.255, 0.33, 0.01],
        turn: [0, 0, 0.4],
        scale: [0.42, 1.55, 0.85],
      })
      .pair('leg', b.ball(0.09), beak, { at: [0.105, 0.035, 0.06], scale: [1, 0.42, 1.4] })
      .on('tail', cone(0.09, 0.16, 5), coat, { at: [0, 0.16, -0.22], turn: [-1.9, 0, 0] })
      .head(coat, 1.06);
    b.twice('head', b.ball(0.145), white, {
      at: [0.088, HEAD_Y - 0.01, 0.125],
      scale: [0.96, 1.12, 0.86],
    })
      .on('head', b.ball(0.13), white, { at: [0, HEAD_Y - 0.11, 0.13], scale: [1.2, 0.8, 0.85] })
      .on('head', cone(0.062, 0.13, 8), beak, {
        at: [0, HEAD_Y - 0.045, 0.3],
        turn: [Math.PI / 2 + 0.15, 0, 0],
        scale: [1.25, 1, 0.8],
      });
    // A crown of ice.
    for (const [x, tall, lean] of [
      [0, 0.24, 0],
      [0.095, 0.17, -0.4],
      [-0.095, 0.17, 0.4],
    ] as const)
      b.on('head', cone(0.055, tall, 5), x ? '#8fdcf5' : '#c4f2ff', {
        at: [x * 1.1, HEAD_Y + 0.24 + tall * 0.36, -0.01],
        turn: [0, 0, lean],
        flat: true,
      });
    return b.eyes(0.243, 0.1).cheeks('#ffb3b3', 0.21);
  },
  wind: (b, fur) => {
    const pale = '#f3ffe9';
    const deep = darker(fur, 0.16);
    b.animal(fur, pale, pale).head(fur, 1.1);
    b.twice('head', b.ball(0.075), pale, {
      at: [0.052, HEAD_Y - 0.085, 0.222],
      scale: [1, 0.78, 0.7],
    }).on('head', b.ball(0.026), '#ff8f9c', { at: [0, HEAD_Y - 0.045, 0.278] });
    b.pair('ear', cone(0.115, 0.22, 4), fur, { at: [0.165, 0.965, 0], turn: [0.05, 0.75, -0.3] })
      .pair('ear', cone(0.066, 0.135, 4), '#ffc2bb', {
        at: [0.162, 0.945, 0.044],
        turn: [0.05, 0.75, -0.3],
      })
      .twice('head', box(0.028, 0.02, 0.12), deep, {
        at: [0.07, HEAD_Y + 0.235, 0.085],
        turn: [0.4, 0, -0.25],
      })
      .on('head', box(0.03, 0.02, 0.15), deep, {
        at: [0, HEAD_Y + 0.247, 0.07],
        turn: [0.35, 0, 0],
      });
    for (const y of [0, 0.04])
      b.twice('head', box(0.15, 0.009, 0.01), '#ffffff', {
        at: [0.2, HEAD_Y - 0.095 + y, 0.215],
        turn: [0, 0.5, (y - 0.02) * 6],
      });
    // A tail curled like a breeze.
    b.on('tail', new TorusGeometry(0.17, 0.046, 7, 16, Math.PI * 1.35), fur, {
      at: [0, 0.42, -0.31],
      turn: [0, Math.PI / 2, 0],
    }).on('tail', b.ball(0.058), pale, { at: [0, 0.33, -0.165] });
    return b.eyes().cheeks('#ffb0a0');
  },
};

const shapes = new Map<string, BufferGeometry>();

/** An element's buddy with its scarf in `color`, standing and facing +z. */
function buddyShape(element: Element, color: string, detail: number) {
  const key = `${element}/${color}/${detail}`;
  let shape = shapes.get(key);
  if (!shape) {
    const body = BUILD[element](new Body(detail), LOOKS[element].color).scarf(color);
    shape = body.m.build(0.22, 0.4, true);
    shapes.set(key, shape);
  }
  return shape;
}

export interface Rig {
  /** Stands on the grass; `spin` inside it leans back towards the camera and turns. */
  group: Group;
  spin: Group;
  joints: Record<Joint, Bone>;
  material: MeshLambertMaterial;
}

/**
 * A buddy ready to move, leaning back by `lean` so a high camera sees its face. `detail` rounds it
 * further for a close-up.
 */
export function makeRig(element: Element, color: string, lean: number, detail = 1): Rig {
  const material = new MeshLambertMaterial({ vertexColors: true });
  const mesh = new SkinnedMesh(buddyShape(element, color, detail), material);
  mesh.frustumCulled = false;
  const joints = {} as Record<Joint, Bone>;
  for (const name of JOINTS) joints[name] = new Bone();
  for (const name of JOINTS) {
    const parent: Joint | null = ON_HEAD.includes(name)
      ? 'head'
      : ON_BODY.includes(name)
        ? 'body'
        : null;
    const [x, y, z] = PIVOTS[name];
    const [px, py, pz] = parent ? PIVOTS[parent] : [0, 0, 0];
    joints[name].position.set(x - px, y - py, z - pz);
    if (parent) joints[parent].add(joints[name]);
    else mesh.add(joints[name]);
  }
  mesh.updateMatrixWorld(true);
  mesh.bind(new Skeleton(JOINTS.map((name) => joints[name])));
  const spin = new Group();
  const tilt = new Group();
  const group = new Group();
  spin.add(mesh);
  tilt.add(spin);
  tilt.rotation.x = lean;
  group.add(tilt);
  return { group, spin, joints, material };
}

/** A tuft of petals on a stem, for a garden's own decoration. */
export const flower = (m: Model, at: Three, petal: string, size = 1) => {
  const [x, y, z] = at;
  m.add(new CylinderGeometry(0.012, 0.016, 0.16 * size, 5), '#4d8a3a', {
    at: [x, y + 0.08 * size, z],
  });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    m.add(new SphereGeometry(0.045 * size, 5, 3), petal, {
      at: [x + Math.cos(a) * 0.05 * size, y + 0.17 * size, z + Math.sin(a) * 0.05 * size],
      scale: [1, 0.5, 1],
    });
  }
  m.add(new SphereGeometry(0.032 * size, 5, 3), petal === '#ffd23d' ? '#ff9a3c' : '#ffd23d', {
    at: [x, y + 0.19 * size, z],
  });
};
