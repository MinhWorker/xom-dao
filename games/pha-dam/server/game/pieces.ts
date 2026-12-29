/** Everything that has weight: what it is made of, its shape, and how much it takes to break it. */
import { measure, POLYGON, type Shape } from './physics.js';

export const STUFFS = {
  /** Bamboo: light, bends before it breaks. */
  t: { density: 0.6, hp: 8, tough: 2, friction: 0.62, bounce: 0.08 },
  /** Glazed earthenware: any good knock breaks it. */
  s: { density: 0.75, hp: 3.4, tough: 1.2, friction: 0.5, bounce: 0.05 },
  /** Stone: heavy, and only heavy things hurt it. */
  d: { density: 1.5, hp: 20, tough: 3.8, friction: 0.7, bounce: 0.03 },
} as const;
export type Stuff = keyof typeof STUFFS;

/** Width and height; a wheel's is its diameter twice. */
export const FORMS = {
  p: [0.4, 2],
  h: [0.4, 1.2],
  b: [2.4, 0.4],
  l: [3.6, 0.4],
  k: [0.8, 0.8],
  c: [1.4, 0.7],
  r: [2.6, 1],
  o: [0.9, 0.9],
} as const satisfies Record<string, readonly [number, number]>;
export type Form = keyof typeof FORMS;

/** The rats of the wedding: the small ones, the fat ones, the guards in helmets, bride and groom. */
export const RATS = {
  m: { radius: 0.42, hp: 1.3, tough: 0.9 },
  M: { radius: 0.62, hp: 7, tough: 1.5 },
  H: { radius: 0.5, hp: 10, tough: 2.2 },
  Q: { radius: 0.6, hp: 9, tough: 1.6 },
  K: { radius: 0.8, hp: 20, tough: 2.4 },
} as const;
export type Rat = keyof typeof RATS;

/** The jar of stolen gold, a box of firecrackers, and a drum that throws back what hits it. */
export const THINGS = {
  g: { form: [0.7, 0.8], density: 0.7, hp: 0.6, tough: 0.7, friction: 0.6, bounce: 0.05 },
  x: { form: [0.8, 0.8], density: 0.5, hp: 1, tough: 1.2, friction: 0.6, bounce: 0.05 },
  z: { form: [1.1, 0.9], density: 0.5, hp: 60, tough: 5, friction: 0.6, bounce: 0.95 },
} as const;
export type Thing = keyof typeof THINGS;

/** The fruit in the order they join: orange, chilli, longans, durian, banana, jackfruit. */
export const FRUITS = {
  cam: { letter: 'c', name: 'Cam', radius: 0.36, density: 2.5, bounce: 0.4 },
  ot: { letter: 'o', name: 'Ớt', radius: 0.31, density: 2.7, bounce: 0.15 },
  nhan: { letter: 'n', name: 'Nhãn', radius: 0.34, density: 2.2, bounce: 0.3 },
  sau: { letter: 's', name: 'Sầu riêng', radius: 0.52, density: 3.1, bounce: 0.05 },
  chuoi: { letter: 'u', name: 'Chuối', radius: 0.36, density: 2.6, bounce: 0.2 },
  mit: { letter: 'j', name: 'Mít', radius: 0.54, density: 2.1, bounce: 0.1 },
} as const;
export type Fruit = keyof typeof FRUITS;
export const FRUIT_LIST = Object.keys(FRUITS) as Fruit[];
/** One longan of a bunch that has come apart. */
export const SEED = 'hat';

/** What a fruit does to a stuff, times the force of its blow; 1 when it is not listed. */
export const BITE: Record<string, Partial<Record<Stuff, number>>> = {
  cam: { t: 1, s: 1.2, d: 0.5 },
  ot: { t: 2.6, s: 1.2, d: 0.4 },
  nhan: { t: 0.6, s: 2, d: 0.3 },
  hat: { t: 0.6, s: 4, d: 0.3 },
  sau: { t: 1.6, s: 1.6, d: 2.4 },
  chuoi: { t: 1.7, s: 1.6, d: 0.6 },
  mit: { t: 1, s: 1, d: 1 },
};

export interface Piece {
  shape: Shape;
  hp: number;
  /** A push weaker than this does nothing. */
  tough: number;
  what: 'block' | 'rat' | 'thing' | 'fruit';
  stuff: Stuff | null;
  /** Width and height as it lies. */
  size: readonly [number, number];
}

function make(
  what: Piece['what'],
  stuff: Stuff | null,
  corners: [number, number][] | null,
  size: readonly [number, number],
  { density, hp, tough, friction, bounce, drag }: Record<string, number>,
): Piece {
  const radius = corners
    ? Math.max(...corners.map(([x, y]) => Math.sqrt(x * x + y * y)))
    : size[0] / 2;
  const { area, turn } = corners
    ? measure(corners)
    : { area: Math.PI * radius * radius, turn: (radius * radius) / 2 };
  const mass = area * (density as number);
  return {
    what,
    stuff,
    size,
    hp: hp as number,
    tough: tough as number,
    shape: {
      corners: corners ?? [],
      radius,
      mass,
      inertia: mass * turn,
      friction: friction as number,
      bounce: bounce as number,
      drag: drag ?? (corners ? 0.05 : 1.2),
    },
  };
}

const PIECES = new Map<string, Piece>();
for (const [stuff, own] of Object.entries(STUFFS))
  for (const [form, size] of Object.entries(FORMS)) {
    const [w, h] = size;
    const corners: [number, number][] | null =
      form === 'o'
        ? null
        : form === 'r'
          ? [
              [-w / 2, -h / 3],
              [w / 2, -h / 3],
              [0, (h * 2) / 3],
            ]
          : POLYGON(w, h);
    const bulk = 0.55 + w * h * 0.6;
    PIECES.set(
      stuff + form,
      make('block', stuff as Stuff, corners, size, { ...own, hp: own.hp * bulk }),
    );
  }
for (const [rat, { radius, hp, tough }] of Object.entries(RATS))
  PIECES.set(
    rat,
    make('rat', null, null, [radius * 2, radius * 2], {
      ...{ density: 0.8, friction: 0.8, bounce: 0.15, drag: 5 },
      hp,
      tough,
    }),
  );
for (const [thing, { form, ...own }] of Object.entries(THINGS))
  PIECES.set(thing, make('thing', null, POLYGON(form[0], form[1]), form, own));
for (const [fruit, { radius, density, bounce }] of Object.entries(FRUITS))
  PIECES.set(
    fruit,
    make('fruit', null, null, [radius * 2, radius * 2], {
      ...{ hp: 1, tough: 1, friction: 0.6, drag: 2.2 },
      density,
      bounce,
    }),
  );
PIECES.set(
  SEED,
  make('fruit', null, null, [0.5, 0.5], {
    ...{ hp: 1, tough: 1, friction: 0.6, drag: 2.2 },
    density: 2.4,
    bounce: 0.35,
  }),
);

export function pieceOf(kind: string): Piece {
  const piece = PIECES.get(kind);
  if (!piece) throw new Error(`no piece "${kind}"`);
  return piece;
}
export const shapeOf = (kind: string): Shape => pieceOf(kind).shape;
export const isPiece = (kind: string) => PIECES.has(kind);
