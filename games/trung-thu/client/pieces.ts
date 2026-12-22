/** The pond's models, built from primitives in code and merged so each is one draw call. */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  Matrix4,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import { type FishKind, jettyOf, POND } from '../server/game/model.js';

type Three = readonly [number, number, number];

interface Placing {
  at?: Three;
  turn?: Three;
  scale?: Three | number;
  /** Faceted instead of smooth. */
  flat?: boolean;
  /** Lit from above on every face, whichever way it was wound. */
  up?: boolean;
}

/** Shares the corners that are the same in every way, so each is worked out once. */
function weld(g: BufferGeometry) {
  const lists = ['position', 'normal', 'color'].flatMap((name) => {
    const list = g.getAttribute(name);
    return list ? [{ name, from: list.array, to: [] as number[] }] : [];
  });
  const seen = new Map<string, number>();
  const index: number[] = [];
  const count = g.getAttribute('position').count;
  for (let i = 0; i < count; i++) {
    let key = '';
    for (const { from } of lists)
      for (let k = 0; k < 3; k++) key += `${Math.round((from[i * 3 + k] as number) * 2000)},`;
    let at = seen.get(key);
    if (at === undefined) {
      at = seen.size;
      seen.set(key, at);
      for (const { from, to } of lists)
        for (let k = 0; k < 3; k++) to.push(from[i * 3 + k] as number);
    }
    index.push(at);
  }
  const made = new BufferGeometry();
  for (const { name, to } of lists)
    made.setAttribute(name, new BufferAttribute(new Float32Array(to), 3));
  made.setIndex(index);
  g.dispose();
  return made;
}

/** Gathers coloured shapes into one geometry; a shape with its own `color` keeps it. */
class Model {
  private readonly parts: { place: Float32Array; facing: Float32Array; color: Float32Array }[] = [];

  add(shape: BufferGeometry, color: string, { at, turn, scale, flat, up }: Placing = {}) {
    const s = scale ?? 1;
    const g = shape.index ? shape.toNonIndexed() : shape.clone();
    g.applyMatrix4(
      new Matrix4().compose(
        new Vector3(...(at ?? [0, 0, 0])),
        new Quaternion().setFromEuler(new Euler(...(turn ?? [0, 0, 0]))),
        typeof s === 'number' ? new Vector3(s, s, s) : new Vector3(...s),
      ),
    );
    if (flat) g.computeVertexNormals();
    const place = g.getAttribute('position');
    const facing = new Float32Array(g.getAttribute('normal').array);
    if (up)
      for (let i = 0; i < facing.length; i += 3)
        if ((facing[i + 1] as number) < 0)
          for (let k = 0; k < 3; k++) facing[i + k] = -(facing[i + k] as number);
    const own = g.getAttribute('color');
    const paint = new Float32Array(place.count * 3);
    const { r, g: green, b } = new Color(color);
    if (own) paint.set(own.array);
    else for (let i = 0; i < place.count; i++) paint.set([r, green, b], i * 3);
    this.parts.push({
      place: new Float32Array(place.array),
      facing,
      color: paint,
    });
    g.dispose();
    return this;
  }

  /** `shade` darkens it towards the ground: that much at `y` 0, nothing from `clear` up. */
  build(shade = 0, clear = 0.6) {
    const size = this.parts.reduce((n, p) => n + p.place.length, 0);
    const place = new Float32Array(size);
    const facing = new Float32Array(size);
    const color = new Float32Array(size);
    let n = 0;
    for (const p of this.parts) {
      place.set(p.place, n);
      facing.set(p.facing, n);
      color.set(p.color, n);
      n += p.place.length;
    }
    if (shade)
      for (let i = 0; i < size; i++) {
        const y = place[i - (i % 3) + 1] as number;
        color[i] = (color[i] as number) * (1 - shade * Math.min(1, Math.max(0, 1 - y / clear)));
      }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(place, 3));
    g.setAttribute('normal', new BufferAttribute(facing, 3));
    g.setAttribute('color', new BufferAttribute(color, 3));
    return weld(g);
  }
}

const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
const rod = (top: number, bottom: number, h: number, sides = 8) =>
  new CylinderGeometry(top, bottom, h, sides);
const ball = (r: number, detail = r < 0.07 ? 7 : 14) =>
  new SphereGeometry(r, detail, Math.ceil(detail * 0.7));

/** A steady number from 0 to 1, for what should differ between things but not move. */
export const quirk = (n: number, salt = 0) => {
  const s = Math.sin(n * 127.1 + salt * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const mixed = (a: string, b: string, k: number) => new Color(a).lerp(new Color(b), k);
const hex = (c: Color) => `#${c.getHexString()}`;
const darker = (color: string, by: number) => hex(new Color(color).offsetHSL(0, 0.02, -by));
const lighter = (color: string, by: number) => hex(new Color(color).offsetHSL(0, 0, by));

/** Triangles from rows of points, each with a colour. */
function sheet(rows: { p: Three; c: Color }[][], closed = false) {
  const wide = rows[0]?.length ?? 0;
  const g = new BufferGeometry();
  const points = rows.flat();
  g.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(points.flatMap(({ p }) => [...p])), 3),
  );
  g.setAttribute(
    'color',
    new BufferAttribute(new Float32Array(points.flatMap(({ c }) => [c.r, c.g, c.b])), 3),
  );
  const index: number[] = [];
  for (let i = 0; i + 1 < rows.length; i++)
    for (let j = 0; j < (closed ? wide : wide - 1); j++) {
      const k = (j + 1) % wide;
      const [a, b, c, d] = [i * wide + j, i * wide + k, (i + 1) * wide + j, (i + 1) * wide + k];
      index.push(a, c, b, b, c, d);
    }
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------------------------------- Fish

interface FishLook {
  /** Half its width and height at its thickest, for a body one unit long. */
  wide: number;
  tall: number;
  back: string;
  side: string;
  belly: string;
  fin: string;
  /** How long its tail and fins are. */
  flow: number;
  /** Colours a spot `u` along (0 nose, 1 tail) and `up` (1 back, -1 belly); null keeps the base. */
  mark?: (u: number, up: number, side: number) => string | null;
}

const blot = (u: number, side: number, at: number, size: number, lean: number) =>
  Math.hypot((u - at) / size, (side - lean) / 1.3) < 1;

const FISH: Record<FishKind, FishLook> = {
  gold: {
    wide: 0.135,
    tall: 0.175,
    back: '#ff9d0a',
    side: '#ffc21f',
    belly: '#fff0a0',
    fin: '#ffd85a',
    flow: 1.55,
    mark: (u, up) => (up > 0.2 && Math.sin(u * 46) > 0.55 ? '#ffe680' : null),
  },
  carp: {
    wide: 0.125,
    tall: 0.155,
    back: '#fbf3e6',
    side: '#fff8ee',
    belly: '#ffffff',
    fin: '#ffd9c4',
    flow: 1.15,
    mark: (u, up, side) =>
      up > -0.25 &&
      (blot(u, side, 0.14, 0.12, 0) ||
        blot(u, side, 0.44, 0.13, 0.35) ||
        blot(u, side, 0.76, 0.11, -0.3))
        ? '#f0431f'
        : null,
  },
  perch: {
    wide: 0.115,
    tall: 0.2,
    back: '#93a63c',
    side: '#dfd668',
    belly: '#fbf6c0',
    fin: '#ffa84a',
    flow: 0.85,
    mark: (u, up) => (up > -0.3 && u > 0.22 && Math.sin(u * 34) > 0.35 ? '#4f7434' : null),
  },
  fry: {
    wide: 0.085,
    tall: 0.12,
    back: '#7fb2d6',
    side: '#d6ecfa',
    belly: '#ffffff',
    fin: '#b8d8ec',
    flow: 0.9,
  },
};

/** A fin as a fan of points round its root, seen from both sides. */
function fin(root: Three, tips: Three[], color: string, tip: string) {
  const a = new Color(color);
  const b = new Color(tip);
  const rows = tips.map((p) => [
    { p: root, c: a },
    { p, c: b },
  ]);
  return sheet(rows);
}

/** A fish one unit long from its nose (+x) to its tail's root, the tail beyond; +y is its back. */
export function fishModel(kind: FishKind) {
  const look = FISH[kind];
  const slices = 18;
  const around = 14;
  const rows = Array.from({ length: slices + 1 }, (_, i) => {
    const u = i / slices;
    // Thickest a third of the way back, tapering to the tail's root.
    const thick = Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.02) ** 0.62) ** 0.8;
    const girth = Math.max(0.02, thick) * (1 - 0.1 * u);
    return Array.from({ length: around }, (_, j) => {
      const a = (j / around) * Math.PI * 2;
      const up = Math.cos(a);
      const side = Math.sin(a);
      const base =
        up > 0 ? mixed(look.side, look.back, up ** 0.7) : mixed(look.side, look.belly, -up);
      const mark = look.mark?.(u, up, side);
      return {
        p: [0.5 - u * 0.86, up * girth * look.tall, side * girth * look.wide] as Three,
        c: mark ? new Color(mark) : base,
      };
    });
  });
  const m = new Model().add(sheet(rows, true), '#ffffff');
  const pale = lighter(look.fin, 0.12);
  const f = look.flow;
  // The tail: two lobes, spread enough to be seen from above.
  for (const s of [-1, 1])
    m.add(
      fin(
        [-0.33, 0, 0],
        [
          [-0.4 - 0.08 * f, 0.01, s * 0.02],
          [-0.42 - 0.2 * f, 0.05 * f, s * 0.07 * f],
          [-0.42 - 0.27 * f, 0.1 * f, s * 0.15 * f],
          [-0.38 - 0.16 * f, 0.07 * f, s * 0.15 * f],
          [-0.33, 0.02, s * 0.03],
        ],
        look.fin,
        pale,
      ),
      '#ffffff',
    );
  for (const s of [-1, 1])
    m.add(
      fin(
        [0.2, -0.04, s * look.wide * 0.8],
        [
          [0.17, -0.05, s * (look.wide + 0.1 * f)],
          [0.08, -0.05, s * (look.wide + 0.13 * f)],
          [0.02, -0.05, s * (look.wide + 0.08 * f)],
          [0.08, -0.04, s * look.wide * 0.7],
        ],
        look.fin,
        pale,
      ),
      '#ffffff',
    );
  m.add(
    fin(
      [0.02, look.tall * 0.8, 0],
      [
        [0.16, look.tall * 0.9, 0],
        [0.09, look.tall + 0.07 * f, 0.004],
        [-0.02, look.tall + 0.075 * f, -0.004],
        [-0.16, look.tall * 0.8 + 0.02, 0],
      ],
      look.fin,
      pale,
    ),
    '#ffffff',
  );
  for (const s of [-1, 1]) {
    const at: Three = [0.385, look.tall * 0.3, s * look.wide * 0.68];
    m.add(ball(0.034), '#fdfdf5', { at });
    m.add(ball(0.024), '#15131f', { at: [at[0] + 0.006, at[1] + 0.012, at[2] + s * 0.014] });
  }
  return m.build();
}

/** An old sandal (dép tổ ong), as long as a small fish and pointing the same way. */
export function sandalModel() {
  const m = new Model()
    .add(rod(0.2, 0.19, 0.08, 16), '#f0e2b6', { scale: [2, 1, 0.86] })
    .add(rod(0.19, 0.19, 0.03, 16), '#a9834e', { at: [0, -0.05, 0], scale: [2, 1, 0.86] });
  for (let i = 0; i < 10; i++)
    m.add(rod(0.022, 0.022, 0.02, 6), '#8f7142', {
      at: [-0.28 + (i % 5) * 0.1, 0.04, i < 5 ? -0.05 : 0.05],
    });
  m.add(new TorusGeometry(0.15, 0.045, 6, 12, Math.PI), '#d8c48c', {
    at: [0.12, 0.03, 0],
    turn: [0, Math.PI / 2, 0],
    scale: [1, 1, 2.6],
  });
  return m.build();
}

// -------------------------------------------------------------------------------------- Anglers

const SKIN = '#ffd9b3';
const DARK = '#2a2230';

/** The parts of an angler facing +z, about one unit tall; an arm hangs down -y from its shoulder. */
export interface AnglerModel {
  body: BufferGeometry;
  head: BufferGeometry;
  arm: BufferGeometry;
}
export const JOINTS = { neck: 0.6, shoulderX: 0.17, shoulderY: 0.5, arm: 0.3 };

/** Each seat's own headdress: a nón lá, the Jade Rabbit, a lion dancer and the Moon Toad. */
function headdress(m: Model, seat: number, color: string) {
  switch (seat % 4) {
    case 0:
      return m
        .add(new ConeGeometry(0.47, 0.3, 26, 1, true), '#f6dfa0', { at: [0, 0.4, 0] })
        .add(new ConeGeometry(0.465, 0.02, 26), '#b98d43', { at: [0, 0.255, 0] })
        .add(new TorusGeometry(0.462, 0.016, 6, 30), '#c79a4a', {
          at: [0, 0.254, 0],
          turn: [Math.PI / 2, 0, 0],
        })
        .add(new TorusGeometry(0.29, 0.012, 5, 26), '#d9b466', {
          at: [0, 0.365, 0],
          turn: [Math.PI / 2, 0, 0],
        })
        .add(new TorusGeometry(0.145, 0.014, 5, 20), color, {
          at: [0, 0.458, 0],
          turn: [Math.PI / 2, 0, 0],
        });
    case 1: {
      m.add(ball(0.275), '#f7f4fb', { at: [0, 0.14, -0.035], scale: [1.04, 1.02, 0.98] });
      for (const s of [-1, 1])
        m.add(new CapsuleGeometry(0.07, 0.26, 4, 12), '#f7f4fb', {
          at: [s * 0.13, 0.52, -0.05],
          turn: [-0.12, 0, s * -0.2],
          scale: [1, 1, 0.6],
        }).add(new CapsuleGeometry(0.036, 0.2, 4, 10), '#ff9fb4', {
          at: [s * 0.13, 0.52, -0.018],
          turn: [-0.12, 0, s * -0.2],
          scale: [1, 1, 0.6],
        });
      return m.add(new TorusGeometry(0.21, 0.035, 8, 22), color, {
        at: [0, -0.05, -0.01],
        turn: [Math.PI / 2, 0, 0],
      });
    }
    case 2: {
      m.add(ball(0.29), color, { at: [0, 0.16, -0.04], scale: [1.06, 1, 1] })
        .add(new TorusGeometry(0.245, 0.065, 8, 26), '#fff6e2', {
          at: [0, 0.1, 0.06],
          turn: [0.25, 0, 0],
        })
        .add(new ConeGeometry(0.07, 0.2, 10), '#e23d2e', { at: [0, 0.5, 0.02] })
        .add(ball(0.07), '#e23d2e', { at: [0, 0.32, 0.2] });
      for (const s of [-1, 1])
        m.add(ball(0.085), '#ffffff', { at: [s * 0.14, 0.34, 0.14] })
          .add(ball(0.045), DARK, { at: [s * 0.145, 0.355, 0.205] })
          .add(new ConeGeometry(0.1, 0.2, 10), '#e23d2e', {
            at: [s * 0.3, 0.28, -0.04],
            turn: [0, 0, s * -1.15],
            scale: [1, 1, 0.5],
          });
      for (let i = 0; i < 4; i++)
        m.add(ball(0.06), i % 2 ? '#fff6e2' : '#e23d2e', {
          at: [0, 0.37 - i * 0.115, -0.2 - Math.sin(i * 0.8 + 0.3) * 0.1],
        });
      return m;
    }
    default: {
      m.add(ball(0.285), color, { at: [0, 0.14, -0.04], scale: [1.1, 0.98, 1] });
      for (const s of [-1, 1])
        m.add(ball(0.1), color, { at: [s * 0.16, 0.37, 0.05] })
          .add(ball(0.07), '#fffbe0', { at: [s * 0.165, 0.4, 0.1] })
          .add(ball(0.036), DARK, { at: [s * 0.165, 0.42, 0.155] });
      for (const [x, y, z] of [
        [-0.13, 0.32, -0.2],
        [0.09, 0.36, -0.18],
        [0.18, 0.2, -0.24],
        [-0.02, 0.2, -0.32],
        [-0.21, 0.16, -0.2],
      ] as const)
        m.add(ball(0.04), lighter(color, 0.14), { at: [x, y, z] });
      return m;
    }
  }
}

export function anglerModel(seat: number, color: string): AnglerModel {
  const deep = darker(color, 0.13);
  const body = new Model()
    .add(new CapsuleGeometry(0.18, 0.14, 6, 16), color, { at: [0, 0.36, 0], scale: [1, 1, 0.92] })
    .add(rod(0.2, 0.235, 0.14, 16), color, { at: [0, 0.235, 0], scale: [1, 1, 0.92] })
    .add(rod(0.2, 0.2, 0.05, 16), '#ffd257', { at: [0, 0.31, 0], scale: [1, 1, 0.94] })
    .add(box(0.03, 0.2, 0.02), deep, { at: [0, 0.44, 0.165], turn: [-0.12, 0, 0] })
    .add(new TorusGeometry(0.105, 0.035, 8, 16), lighter(color, 0.16), {
      at: [0, 0.545, 0],
      turn: [Math.PI / 2, 0, 0],
    });
  for (const s of [-1, 1])
    body
      .add(rod(0.075, 0.065, 0.16), '#f3ead8', { at: [s * 0.095, 0.11, 0] })
      .add(box(0.12, 0.05, 0.2), '#6b4326', { at: [s * 0.095, 0.025, 0.03] });
  const head = new Model().add(ball(0.24, 18), SKIN, { at: [0, 0.12, 0], scale: [1.04, 0.96, 1] });
  for (const x of [-0.09, 0.09]) {
    head
      .add(ball(0.04), DARK, { at: [x, 0.125, 0.22], scale: [0.85, 1.35, 0.6] })
      .add(ball(0.014), '#ffffff', { at: [x + 0.012, 0.15, 0.245] })
      .add(ball(0.04), '#ff9c85', { at: [x * 1.75, 0.055, 0.175], scale: [1, 0.6, 0.6] });
  }
  headdress(head, seat, color);
  return {
    body: body.build(0.3, 0.4),
    head: head.build(),
    arm: new Model()
      .add(new CapsuleGeometry(0.055, 0.2, 4, 10), color, { at: [0, -0.12, 0] })
      .add(ball(0.062), SKIN, { at: [0, -JOINTS.arm, 0] })
      .build(),
  };
}

// ----------------------------------------------------------------------------- What stands around

/** The jetties' boards, and how high the bank is over the water. */
export const DECK_Y = 0.3;
export const BANK_Y = 0.12;

/** A point on the bank, `out` metres from the water's edge, at angle `a` (0 is right, down is near). */
const rim = (a: number, out: number) =>
  [Math.cos(a) * (POND.rx + out), Math.sin(a) * (POND.rz + out)] as const;

/** The rope along the far bank: how high at its ends, how far it sags, and how far back. */
const ROPE = { y: 1.24, sag: 0.34, z: -5.85 };

/** Where the silk lanterns hang along the far bank, and their colours. */
export const SILK = Array.from({ length: 9 }, (_, i) => {
  const k = (i + 0.5) / 9;
  return {
    x: -7.6 + k * 15.2,
    y: ROPE.y - 0.24 - Math.sin(k * Math.PI) * ROPE.sag,
    z: ROPE.z,
    color: ['#ff4a2e', '#ffb02e', '#ff5f8a', '#ff7a2e', '#ff4a2e'][i % 5] as string,
  };
});

/** Where the paper lotuses float, clear of the middle where most casts go. */
export const LOTUS = [
  [-6.3, 1.5],
  [-5.3, -2.7],
  [-1.7, -4.3],
  [2.5, -4.2],
  [6.0, -2.2],
  [6.5, 1.3],
] as const;

/** Where a seat's star lantern hangs from its pole, beside its jetty. */
export const starAt = (seat: number, count: number): Three => {
  const end = jettyOf(seat, count);
  return [end.x - 0.66, 1.32, end.z + 0.5];
};

/** Where a seat's basket stands on its jetty. */
export const basketAt = (seat: number, count: number): Three => {
  const end = jettyOf(seat, count);
  return [end.x + 0.36, DECK_Y, end.z + 1.12];
};

/** The lights of the scene: the sky over the ground, the moon and the lanterns behind. */
export const LIGHTS = {
  sky: '#cfdcff',
  ground: '#3f5a66',
  ambient: 2.1,
  moon: { color: '#fff3d6', power: 1.9, from: [-5, 11, 7] },
  lamps: { color: '#ff9c52', power: 1.1, from: [1, 3, -9] },
} as const;

/** Paints `LIGHTS` into the colours of what never moves, so it costs no lighting to draw. */
export function bake(g: BufferGeometry) {
  const color = g.getAttribute('color');
  const facing = g.getAttribute('normal');
  const [sky, ground] = [new Color(LIGHTS.sky), new Color(LIGHTS.ground)];
  const suns = [LIGHTS.moon, LIGHTS.lamps].map(({ color, power, from }) => ({
    color: new Color(color).multiplyScalar(power),
    from: new Vector3(...from).normalize(),
  }));
  const n = new Vector3();
  const light = new Color();
  for (let i = 0; i < color.count; i++) {
    n.fromBufferAttribute(facing, i);
    light.lerpColors(ground, sky, n.y * 0.5 + 0.5).multiplyScalar(LIGHTS.ambient);
    for (const sun of suns) {
      const k = Math.max(0, n.dot(sun.from));
      light.r += sun.color.r * k;
      light.g += sun.color.g * k;
      light.b += sun.color.b * k;
    }
    light.multiplyScalar(1 / Math.PI);
    color.setXYZ(i, color.getX(i) * light.r, color.getY(i) * light.g, color.getZ(i) * light.b);
  }
  g.deleteAttribute('normal');
  return weld(g.toNonIndexed());
}

/** The night garden round the pond: ground, bank, stones, reeds, lilies, bamboo and the jetties. */
export function shoreModel(count: number) {
  const m = new Model();
  const jetties = Array.from({ length: count }, (_, seat) => jettyOf(seat, count));
  const clear = (x: number, z: number, by: number) =>
    z < 0 || jetties.every((j) => Math.abs(x - j.x) > by);
  addGround(m);
  for (const [i, j] of jetties.entries()) addJetty(m, j.x, j.z, i);
  addStones(m, clear);
  addReeds(m, clear);
  addLilies(m);
  addGrove(m);
  const pole = '#5a3a26';
  for (const s of [-1, 1]) {
    m.add(rod(0.055, 0.075, ROPE.y), pole, { at: [s * 7.6, ROPE.y / 2 + 0.06, ROPE.z] });
    m.add(ball(0.1), '#d8a13e', { at: [s * 7.6, ROPE.y + 0.1, ROPE.z] });
  }
  const top = (x: number) => {
    const k = (x + 7.6) / 15.2;
    return ROPE.y - Math.sin(Math.min(1, Math.max(0, k)) * Math.PI) * ROPE.sag;
  };
  for (let i = 0; i < 18; i++) {
    const [a, b] = [-7.6 + (i / 18) * 15.2, -7.6 + ((i + 1) / 18) * 15.2];
    const [ya, yb] = [top(a), top(b)];
    m.add(rod(0.014, 0.014, Math.hypot(b - a, yb - ya), 4), '#8a6a48', {
      at: [(a + b) / 2, (ya + yb) / 2, ROPE.z],
      turn: [0, 0, Math.PI / 2 + Math.atan2(yb - ya, b - a)],
    });
  }
  return bake(m.build());
}

/** Grass falling to the bank in rings, lit warm under the lanterns and cool elsewhere. */
function addGround(m: Model) {
  const outs = [-0.35, -0.05, 0.12, 0.3, 0.8, 1.5, 2.4, 3.6, 5.5, 9, 16, 30];
  const highs = [-0.5, -0.06, 0.08, BANK_Y, BANK_Y, 0.12, 0.13, 0.14, 0.14, 0.14, 0.14, 0.14];
  const around = 120;
  const rows = outs.map((out, i) =>
    Array.from({ length: around }, (_, j) => {
      const a = (j / around) * Math.PI * 2;
      const wander = i > 2 && i < 5 ? (quirk(j, i) - 0.5) * 0.12 : 0;
      const [x, z] = rim(a, out + wander);
      const patch =
        Math.sin(x * 1.3 + Math.sin(z * 0.9) * 1.7) * Math.sin(z * 1.1 + Math.sin(x * 0.7) * 1.3);
      const c =
        i < 3
          ? mixed('#3f7a70', '#77664a', (i + quirk(j, 9) * 0.5) / 2.5)
          : mixed('#2c6148', '#1f4a3f', 0.5 + patch * 0.5);
      if (i >= 3) {
        const warm = Math.exp(-(((z + 6.1) / 2.2) ** 2)) * Math.exp(-((x / 8.5) ** 4));
        c.lerp(new Color('#8a6a3a'), warm * 0.55);
        const far = Math.min(1, Math.max(0, (Math.hypot(x / 1.35, z) - 7) / 9));
        c.lerp(new Color('#0d2430'), far * 0.9);
      }
      return { p: [x, highs[i] as number, z] as Three, c };
    }),
  );
  // Wound so that its faces look up.
  m.add(sheet(rows.reverse(), true), '#ffffff', { up: true });
  for (let i = 0; i < 190; i++) {
    const a = quirk(i) * Math.PI * 2;
    const out = 0.5 + quirk(i, 1) ** 1.6 * 4.4;
    const [x, z] = rim(a, out);
    if (z > 0 && Math.abs(x) < 6 && out < 3) continue;
    const c = mixed('#4b9163', '#2f6b52', quirk(i, 2));
    const near = Math.exp(-(((z + 6.1) / 2.2) ** 2));
    c.lerp(new Color('#c79a4a'), near * 0.4);
    for (let b = -1; b <= 1; b++)
      m.add(new ConeGeometry(0.035, 0.2 + quirk(i, 3) * 0.16, 3), hex(c), {
        at: [x + b * 0.07, BANK_Y + 0.1, z],
        turn: [0, 0, b * -0.45],
        flat: true,
      });
  }
}

/** Boards on two beams, held up by posts in the water; from the end at `z` back over the bank. */
function addJetty(m: Model, x: number, z: number, seat: number) {
  const wide = 1.24;
  const long = 5.2;
  for (const s of [-1, 1])
    m.add(box(0.1, 0.1, long), '#4a3020', { at: [x + s * 0.46, 0.18, z + long / 2] });
  const boards = 17;
  for (let i = 0; i < boards; i++) {
    const c = mixed('#a5713f', '#7f5230', quirk(i, seat + 3));
    m.add(box(wide + (quirk(i, seat + 5) - 0.5) * 0.09, 0.07, long / boards - 0.03), hex(c), {
      at: [x + (quirk(i, seat + 7) - 0.5) * 0.04, DECK_Y - 0.035, z + ((i + 0.5) * long) / boards],
      turn: [0, (quirk(i, seat + 11) - 0.5) * 0.025, 0],
    });
  }
  for (const s of [-1, 1])
    for (const back of [0.14, 1.9]) {
      m.add(rod(0.075, 0.085, 1.05), '#5c3c26', {
        at: [x + s * (wide / 2 + 0.02), -0.06, z + back],
      });
      m.add(rod(0.08, 0.08, 0.06), '#d2a566', { at: [x + s * (wide / 2 + 0.02), 0.48, z + back] });
    }
  // The bent bamboo that carries the star lantern.
  const px = x - wide / 2 - 0.04;
  m.add(rod(0.026, 0.034, 1.42, 6), '#9a8a3e', { at: [px, 0.95, z + 0.5] });
  m.add(rod(0.02, 0.024, 0.2, 6), '#9a8a3e', {
    at: [px + 0.03, 1.68, z + 0.5],
    turn: [0, 0, -0.5],
  });
}

function addStones(m: Model, clear: (x: number, z: number, by: number) => boolean) {
  for (let i = 0; i < 74; i++) {
    const a = (i / 74) * Math.PI * 2 + (quirk(i, 4) - 0.5) * 0.06;
    const s = 0.16 + quirk(i, 5) ** 2 * 0.26;
    const [x, z] = rim(a, 0.12 + quirk(i, 6) * 0.18);
    if (!clear(x, z, 0.78 + s)) continue;
    m.add(ball(s, 9), hex(mixed('#8792a4', '#5d6a80', quirk(i, 7))), {
      at: [x, 0.04 + s * 0.15, z],
      scale: [1.15, 0.62 + quirk(i, 8) * 0.2, 0.95],
      turn: [0, quirk(i, 9) * 3, 0],
    });
  }
}

function addReeds(m: Model, clear: (x: number, z: number, by: number) => boolean) {
  for (const a of [2.86, 3.02, 3.62, 3.8, 4.28, 5.2, 5.66, 5.86, 6.2, 0.22, 0.46]) {
    const [cx, cz] = rim(a, -0.12);
    if (!clear(cx, cz, 1.1)) continue;
    for (let i = 0; i < 9; i++) {
      const h = 0.55 + quirk(i, a) * 0.65;
      const lean = (quirk(i, a + 1) - 0.5) * 0.5;
      const x = cx + (quirk(i, a + 2) - 0.5) * 0.7;
      const z = cz + (quirk(i, a + 3) - 0.5) * 0.4;
      m.add(new ConeGeometry(0.032, h, 4), hex(mixed('#6aa85a', '#3d7a50', quirk(i, a + 4))), {
        at: [x - lean * h * 0.5, h / 2 - 0.05, z],
        turn: [0, 0, lean],
      });
      if (i % 4 === 0)
        m.add(new CapsuleGeometry(0.04, 0.14, 3, 7), '#8a5a34', {
          at: [x - lean * h, h, z],
          turn: [0, 0, lean],
        });
    }
  }
}

/** Lily pads and pink lotuses near the bank. */
function addLilies(m: Model) {
  const pad = (x: number, z: number, r: number, turn: number, tone: number) => {
    const rim_ = 16;
    const c = mixed('#5fae62', '#3b8458', tone);
    const edge = mixed('#8fcf7a', '#5aa066', tone);
    const points = Array.from({ length: rim_ + 1 }, (_, i) => {
      const a = turn + 0.22 + (i / rim_) * (Math.PI * 2 - 0.44);
      return [
        { p: [x, 0.03, z] as Three, c },
        { p: [x + Math.cos(a) * r, 0.045, z + Math.sin(a) * r] as Three, c: edge },
      ];
    });
    m.add(sheet(points), '#ffffff', { up: true });
  };
  const flower = (x: number, z: number, s: number) => {
    for (const [n, lean, r, c] of [
      [8, 1.05, 0.13, '#ff8fb0'],
      [6, 0.6, 0.075, '#ffc0d2'],
    ] as const)
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        m.add(new ConeGeometry(0.06 * s, 0.24 * s, 5), c, {
          at: [x + Math.cos(a) * r * s, 0.12 * s, z + Math.sin(a) * r * s],
          turn: [Math.sin(a) * lean, 0, -Math.cos(a) * lean],
        });
      }
    m.add(ball(0.05 * s), '#ffe27a', { at: [x, 0.12 * s, z] });
  };
  for (const [x, z, s] of [
    [-6.75, -0.6, 1],
    [6.7, -0.55, 1.05],
    [-3.6, -4.1, 0.9],
    [4.55, -3.65, 0.95],
    [0.4, -4.85, 0.8],
  ] as const) {
    pad(x, z, 0.44 * s, x, 0.2);
    pad(x + 0.62 * s, z - 0.22, 0.31 * s, x + 2, 0.8);
    pad(x - 0.45 * s, z + 0.4 * s, 0.27 * s, x + 4, 0.5);
    flower(x + 0.12, z - 0.02, 1.05 * s);
  }
}

/** Bamboo and round bushes behind the lanterns and at the sides. */
function addGrove(m: Model) {
  for (let i = 0; i < 30; i++) {
    const x = -13 + (i / 29) * 26 + (quirk(i, 21) - 0.5) * 0.8;
    const z = -7.6 - quirk(i, 22) * 2.4;
    const s = 0.55 + quirk(i, 23) * 0.7;
    for (const [dx, dz, k] of [
      [0, 0, 1],
      [0.55, 0.2, 0.7],
      [-0.5, 0.25, 0.65],
    ] as const)
      m.add(ball(s * k, 9), hex(mixed('#2c6450', '#17403e', quirk(i, 24 + k))), {
        at: [x + dx * s, 0.1 + s * k * 0.45, z + dz * s],
        scale: [1, 0.85, 1],
        flat: true,
      });
  }
  for (const [cx, cz, seed] of [
    [-10.4, -4.4, 1],
    [10.5, -4.2, 2],
    [-11, 0.6, 3],
    [11.2, 1.2, 4],
    [-8.6, -7.4, 5],
    [8.8, -7.3, 6],
  ] as const)
    for (let i = 0; i < 7; i++) {
      const h = 2.2 + quirk(i, seed) * 1.8;
      const lean = (quirk(i, seed + 10) - 0.5) * 0.22;
      const x = cx + (quirk(i, seed + 20) - 0.5) * 1.5;
      const z = cz + (quirk(i, seed + 30) - 0.5) * 1.3;
      m.add(rod(0.045, 0.06, h, 6), hex(mixed('#7fae52', '#4f8a4c', quirk(i, seed + 40))), {
        at: [x - (lean * h) / 2, h / 2, z],
        turn: [0, 0, lean],
      });
      for (let l = 0; l < 9; l++) {
        const y = h * (0.45 + (l / 9) * 0.55);
        const a = quirk(l, seed + i) * Math.PI * 2;
        m.add(new ConeGeometry(0.06, 0.52, 3), l % 2 ? '#4e9a5c' : '#75b562', {
          at: [x - lean * y + Math.cos(a) * 0.24, y, z + Math.sin(a) * 0.24],
          turn: [Math.sin(a) * 1.9, 0, -Math.cos(a) * 1.9],
          scale: [1, 1, 0.4],
        });
      }
    }
}

/** What shines by itself: the silk lanterns on their string. */
export function silkModel() {
  const m = new Model();
  for (const { x, y, z, color } of SILK) {
    const ribs = 10;
    const rows = Array.from({ length: 9 }, (_, i) => {
      const u = i / 8;
      const r = Math.sin(Math.PI * (0.12 + u * 0.76)) * 0.25;
      return Array.from({ length: ribs * 2 }, (_, j) => {
        const a = (j / (ribs * 2)) * Math.PI * 2;
        const wide = r * (j % 2 ? 1 : 0.92);
        const c = mixed(color, '#ffe9a8', Math.sin(u * Math.PI) ** 2 * (j % 2 ? 0.5 : 0.18));
        return { p: [Math.cos(a) * wide, (u - 0.5) * 0.4, Math.sin(a) * wide] as Three, c };
      });
    });
    m.add(sheet(rows, true), '#ffffff', { at: [x, y, z] });
    for (const s of [-1, 1])
      m.add(rod(0.1, 0.1, 0.045, 10), '#ffd257', { at: [x, y + s * 0.21, z] });
    m.add(rod(0.02, 0.045, 0.2, 6), '#ffb02e', { at: [x, y - 0.33, z] });
  }
  return m.build();
}

/** A five-pointed star lantern (đèn ông sao) in its hoop, white where its seat's colour goes. */
export function starModel() {
  const m = new Model();
  const c = new Color('#ffffff');
  const deep = new Color('#b9b9b9');
  for (const s of [-1, 1])
    for (let i = 0; i < 10; i++) {
      const p = (n: number): Three => {
        const a = (n / 10) * Math.PI * 2 + Math.PI / 2;
        const r = n % 2 ? 0.13 : 0.31;
        return [Math.cos(a) * r, Math.sin(a) * r, 0];
      };
      const rows = [
        [
          { p: [0, 0, s * 0.09] as Three, c },
          { p: [0, 0, s * 0.09] as Three, c },
        ],
        [
          { p: p(i), c: i % 2 ? deep : c },
          { p: p(i + 1), c: i % 2 ? c : deep },
        ],
      ];
      m.add(sheet(rows), '#ffffff');
    }
  return m
    .add(new TorusGeometry(0.33, 0.016, 5, 30), '#fff3c4')
    .add(rod(0.012, 0.03, 0.18, 5), '#fff3c4', { at: [0, -0.43, 0] })
    .build();
}

/** A paper lotus with a candle in it (hoa đăng). */
export function lotusModel() {
  const m = new Model();
  for (const [n, lean, r, y, size, c, tip] of [
    [9, 1.12, 0.17, 0.05, 1, '#ff6f9c', '#ffc2d4'],
    [7, 0.68, 0.11, 0.09, 0.85, '#ff9ab9', '#ffe3ea'],
  ] as const)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const dir: Three = [Math.cos(a), 0, Math.sin(a)];
      const out = (d: number, side: number, h: number): Three => [
        dir[0] * d - dir[2] * side,
        h,
        dir[2] * d + dir[0] * side,
      ];
      const reach = r + Math.sin(lean) * 0.2 * size;
      const high = y + Math.cos(lean) * 0.22 * size;
      const [base, end] = [new Color(c), new Color(tip)];
      m.add(
        sheet([
          [
            { p: out(r * 0.35, 0, y - 0.03), c: base },
            { p: out(r * 0.35, 0, y - 0.03), c: base },
          ],
          [
            { p: out((r + reach) / 2, 0.075 * size, (y + high) / 2 - 0.01), c: base },
            { p: out((r + reach) / 2, -0.075 * size, (y + high) / 2 - 0.01), c: base },
          ],
          [
            { p: out(reach, 0, high), c: end },
            { p: out(reach, 0, high), c: end },
          ],
        ]),
        '#ffffff',
      );
    }
  return m
    .add(rod(0.05, 0.055, 0.13), '#fff2c8', { at: [0, 0.12, 0] })
    .add(new ConeGeometry(0.036, 0.12, 7), '#ffd23c', { at: [0, 0.24, 0] })
    .build();
}

/** A paper sky lantern (đèn trời), lit from inside. */
export function skyModel() {
  const rows = Array.from({ length: 6 }, (_, i) => {
    const u = i / 5;
    const r = 0.16 + Math.sin(u * 2.4) * 0.12;
    return Array.from({ length: 12 }, (_, j) => {
      const a = (j / 12) * Math.PI * 2;
      const c = mixed('#fff0a8', '#ff7a2e', u);
      return { p: [Math.cos(a) * r, u * 0.55, Math.sin(a) * r] as Three, c };
    });
  });
  return new Model()
    .add(sheet(rows, true), '#ffffff')
    .add(rod(0.2, 0.26, 0.06, 12), '#ff8a3e', { at: [0, 0.56, 0] })
    .build();
}

/** A woven basket the catch goes in. */
export function basketModel() {
  const rows = Array.from({ length: 7 }, (_, i) => {
    const u = i / 6;
    const r = 0.17 + Math.sin(u * 2.3) * 0.07;
    return Array.from({ length: 18 }, (_, j) => {
      const a = (j / 18) * Math.PI * 2;
      return {
        p: [Math.cos(a) * r, u * 0.32, Math.sin(a) * r] as Three,
        c: new Color((i + j) % 2 ? '#e0b468' : '#b98440'),
      };
    });
  });
  return new Model()
    .add(sheet(rows.reverse(), true), '#ffffff')
    .add(new TorusGeometry(0.225, 0.026, 6, 20), '#8a5c2c', {
      at: [0, 0.32, 0],
      turn: [Math.PI / 2, 0, 0],
    })
    .add(rod(0.2, 0.2, 0.01, 16), '#3a2418', { at: [0, 0.22, 0] })
    .build(0.35, 0.3);
}

/** A float: white above, its seat's colour in a band, and a red tip. White takes the seat's colour. */
export function floatModel() {
  return new Model()
    .add(ball(0.1), '#ffffff', { at: [0, 0.03, 0], scale: [1, 1.05, 1] })
    .add(rod(0.103, 0.103, 0.035, 14), '#1f2434', { at: [0, 0.02, 0] })
    .add(rod(0.018, 0.024, 0.2, 6), '#ffffff', { at: [0, 0.2, 0] })
    .add(ball(0.035), '#ffffff', { at: [0, 0.31, 0] })
    .build();
}
