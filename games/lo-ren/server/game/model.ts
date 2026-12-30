import { z } from 'zod';

export const TICK_RATE = 60;
/** A weapon's metal is worked in so many cells along its length. */
export const CELLS = 12;
/** Metals the pot holds at first and with every upgrade. */
export const LEAST_SLOTS = 3;
export const MOST_SLOTS = 5;

/** The four steps of the work, in order; each earns a mark from 0 to 1. */
export const STEPS = ['melt', 'shape', 'quench', 'edge'] as const;
export type Step = (typeof STEPS)[number];

export const ELEMENTS = ['lua', 'bang', 'set', 'doc', 'thieng'] as const;
export type Element = (typeof ELEMENTS)[number];

export const KINDS = ['dao', 'kiem', 'giao', 'riu', 'bua', 'dai-dao'] as const;
export type Kind = (typeof KINDS)[number];

export const BATHS = ['nuoc', 'dau', 'ruou'] as const;
export type Bath = (typeof BATHS)[number];

/** What a weapon is made of. Ids are of `content.ts`. */
export interface Mix {
  metals: string[];
  grip: string;
  /** What gives the weapon its element; none is fine. */
  charm: string | null;
  bath: Bath;
}

export interface Stats {
  /** What a blow takes. */
  sharp: number;
  /** How many blows it stands. */
  tough: number;
  /** Heavy goes through hides and misses quick beasts. */
  weight: number;
  element: Element | null;
  power: number;
  /** Hurts ghosts. */
  holy: boolean;
}

/** One weapon being made. */
export interface Job {
  mix: Mix;
  kind: Kind;
  step: Step;
  /** Ticks until the step begins: the last one's result is being shown. */
  rest: number;
  /** Marks of the steps done. */
  marks: number[];
  /** Heat: of the pot, then of the metal. 0 is cold and 1 as hot as it should ever get. */
  heat: number;
  /** The bellows are blown, the metal is in the coals, under water or on the stone. */
  on: boolean;
  /** Melting: how fast the heat changes. Quenching: how long it has been under. */
  flow: number;
  /** Ticks this step has run. */
  time: number;
  /** Seconds the pot was at the right heat, and seconds it was not after it first got there. */
  good: number;
  bad: number;
  /** How far each cell has been worked: 1 is right. Shaping, then the edge. */
  cells: number[];
  /** What shaping left of the outline, for the finished weapon's looks. */
  outline: number[];
  /** Heat of each cell on the stone. */
  warm: number[];
  /** Mistakes: cold blows, burns. */
  faults: number;
  /** Times back in the coals. */
  heats: number;
  /** Tick of the last blow. */
  last: number;
  /** Where the metal touches the stone, 0 to `CELLS`; -1 when lifted. */
  at: number;
}

export interface Weapon {
  kind: Kind;
  mix: Mix;
  marks: number[];
  quality: number;
  stats: Stats;
  outline: number[];
}

/** One moment of a fight, `at` seconds in. */
export interface Blow {
  at: number;
  by: 'hero' | 'beast';
  /** `soak`: most of it was lost on the hide. `snap`: the weapon broke with this blow. */
  kind: 'hit' | 'miss' | 'soak' | 'snap';
  hurt: number;
  /** What is left of the one who was hit. */
  left: number;
}

/** Why a fight was lost. */
export type Fault = 'snap' | 'soak' | 'miss' | 'ghost' | 'blunt';

export interface Fight {
  won: boolean;
  blows: Blow[];
  hero: number;
  beast: number;
  fault: Fault | null;
  seconds: number;
}

/** What the last fight brought. */
export interface Spoils {
  level: number;
  seals: number;
  fresh: number;
  coins: number;
  scales: number;
  loot: [id: string, count: number][];
}

export interface State {
  rng: number;
  coins: number;
  /** What tools are paid with. */
  scales: number;
  stock: Record<string, number>;
  tools: Record<string, number>;
  /** Alloys found, in order. */
  alloys: string[];
  /** Seals of every level beaten, as bits of `SEALS`. */
  seals: number[];
  level: number;
  job: Job | null;
  /** Finished and not given away yet, or with the hero of `fight`. */
  weapon: Weapon | null;
  fight: Fight | null;
  spoils: Spoils | null;
  /** The mix of the last weapon, to start the next from. */
  before: Mix | null;
  /** Weapons that won, newest first: they hang on the wall. */
  wall: Pick<Weapon, 'kind' | 'mix' | 'outline' | 'quality'>[];
  made: number;
}

/** Bits of a level's seals. */
export const WON = 1;
export const WISHED = 2;
export const FINE = 4;

const id = z.string().min(1).max(24);
const Mix = z.object({
  metals: z.array(id).min(LEAST_SLOTS).max(MOST_SLOTS),
  grip: id,
  charm: id.nullable(),
  bath: z.enum(BATHS),
});

export const Input = z.discriminatedUnion('act', [
  z.object({ act: z.literal('level'), n: z.int().min(0).max(9999) }),
  z.object({ act: z.literal('buy'), id }),
  z.object({ act: z.literal('tool'), id }),
  z.object({ act: z.literal('forge'), mix: Mix }),
  /** Bellows, coals, the bath: held or let go. */
  z.object({ act: z.literal('hold'), on: z.boolean() }),
  /** A blow at `x` thousandths of the length, with `p` hundredths of the arm. */
  z.object({
    act: z.literal('hit'),
    x: z.int().min(0).max(1000),
    p: z.int().min(0).max(100),
  }),
  /** The metal on the stone at `x` thousandths of the length, or lifted (-1). */
  z.object({ act: z.literal('grind'), x: z.int().min(-1).max(1000) }),
  /** Done with this step. */
  z.object({ act: z.literal('done') }),
  /** The apprentice does this step. */
  z.object({ act: z.literal('helper') }),
  /** Hands the weapon over: the fight. */
  z.object({ act: z.literal('fight') }),
  /** Back to the shop after it. */
  z.object({ act: z.literal('home') }),
]);
export type Input = z.infer<typeof Input>;

export type Event =
  | { kind: 'buy'; id: string }
  | { kind: 'tool'; id: string }
  | { kind: 'no' }
  | { kind: 'begin' }
  | { kind: 'hit'; x: number; p: number; soft: number; cold: boolean; over: boolean }
  | { kind: 'hold'; on: boolean }
  | { kind: 'burn' }
  | { kind: 'mark'; step: Step; mark: number }
  | { kind: 'made'; alloys: string[] }
  | { kind: 'fight' }
  | { kind: 'home' };
