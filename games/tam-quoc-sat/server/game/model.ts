/**
 * What Tam Quốc Sát remembers and what each player sees.
 *
 * A Match opens with everyone picking a general (`pick`), then goes turn by turn. What is still to
 * be settled lies on `stack` (the last frame first); the server works through it until someone has
 * to answer (`ask`). `log` tells what happened, in order: the client plays its animations from it.
 */
import type { ManifestOptions } from '@xomdao/sdk';
import type manifest from '../../manifest.js';
import type { Kind, Slot } from './cards.js';
import type { GeneralId, SkillId } from './generals.js';

export const SEATS = 4;
export type Options = ManifestOptions<typeof manifest>;

/** Chủ công, two Phản tặc and a Nội gián; or the two sides of 2 against 2. */
export type Role = 'chua' | 'phan' | 'noi' | 'do' | 'xanh';
export const ROLE_NAMES: Record<Role, string> = {
  chua: 'Chủ công',
  phan: 'Phản tặc',
  noi: 'Nội gián',
  do: 'Phe Đỏ',
  xanh: 'Phe Xanh',
};

export interface Fighter {
  general: GeneralId | null;
  /** The generals they may pick from; only they see them. */
  offer: GeneralId[];
  /** null in a view of someone who has not shown it. */
  role: Role | null;
  hp: number;
  max: number;
  /** A view has −1 for each card of someone else. */
  hand: number[];
  gear: Record<Slot, number | null>;
  /** Delayed cards that wait for this one's turn; the last comes first. */
  fates: number[];
  dead: boolean;
  /** Sát played this turn, cards given away this turn, and skills already used in it. */
  slashes: number;
  given: number;
  used: SkillId[];
}

/** A card as it is played: `cards` are the real ones, none for a skill's duel. */
export interface Use {
  from: number;
  as: Kind;
  cards: number[];
  targets: number[];
}

/** What is still to be settled. */
export type Frame =
  /** The use reaches its `at`th target; past the last one its cards leave the table. */
  | { t: 'each'; use: Use; at: number }
  /** Others may stop a trick; `negated` while the last word was a Vô Giải. */
  | {
      t: 'shield';
      as: Kind;
      from: number;
      to: number;
      negated: boolean;
      by: number;
      go: Frame;
      stopped: Frame | null;
    }
  | { t: 'effect'; use: Use; to: number }
  | {
      t: 'need';
      seat: number;
      need: 'sat' | 'thiem';
      left: number;
      from: number;
      use: Use;
      /** The Bát Quái has been tried for this one. */
      tried: boolean;
    }
  | { t: 'chase'; seat: number; to: number }
  | { t: 'take'; seat: number; from: number; as: 'qua-ha' | 'thuan-thu' }
  | { t: 'harvest'; seat: number }
  | { t: 'sweep' }
  | { t: 'hurt'; seat: number; from: number | null; n: number; by: Blow; cards: number[] }
  | { t: 'after'; seat: number; from: number | null; cards: number[] }
  | { t: 'dying'; seat: number; from: number | null; order: number[] }
  | { t: 'pay'; seat: number; to: number }
  | { t: 'suit'; seat: number; from: number }
  | { t: 'stars'; seat: number; cards: number[] }
  | { t: 'fate'; seat: number; card: number }
  | { t: 'judged'; seat: number; card: number; foiled: boolean };

/** What took the life: a card, or a skill. */
export type Blow = Kind | SkillId;

/** Who has to answer, and what. */
export type Ask =
  | { kind: 'turn'; seats: number[] }
  | { kind: 'discard'; seats: number[]; n: number }
  | {
      kind: 'need';
      seats: number[];
      need: 'sat' | 'thiem';
      left: number;
      from: number;
      as: Kind;
    }
  | { kind: 'chase'; seats: number[]; to: number }
  | { kind: 'shield'; seats: number[]; as: Kind; from: number; to: number; negated: boolean }
  | { kind: 'save'; seats: number[]; dying: number }
  | { kind: 'take'; seats: number[]; from: number; as: 'qua-ha' | 'thuan-thu' }
  | { kind: 'harvest'; seats: number[] }
  | { kind: 'revenge'; seats: number[]; from: number }
  | { kind: 'pay'; seats: number[]; to: number }
  | { kind: 'suit'; seats: number[]; from: number }
  /** `cards` is empty for everyone but the one who looks. */
  | { kind: 'stars'; seats: number[]; cards: number[] };

/** Something that happened. Cards that a viewer must not know are −1. */
export type Happening =
  | { e: 'begin' }
  | { e: 'turn'; seat: number }
  | { e: 'draw'; seat: number; cards: number[] }
  | { e: 'use'; seat: number; as: Kind; cards: number[]; targets: number[] }
  | { e: 'answer'; seat: number; as: Kind; cards: number[]; to: number | null }
  | { e: 'skill'; seat: number; skill: SkillId; targets: number[]; first: boolean }
  | { e: 'judge'; seat: number; card: number; for: Blow; good: boolean }
  | { e: 'evade'; seat: number; from: number; by: 'thiem' | 'bat-quai' | 'nhan-vuong' }
  | { e: 'foiled'; seat: number; as: Kind }
  | { e: 'hurt'; seat: number; from: number | null; n: number; by: Blow; hp: number }
  | { e: 'heal'; seat: number; n: number; by: Blow; hp: number }
  | { e: 'dying'; seat: number }
  | { e: 'die'; seat: number; from: number | null; role: Role }
  | { e: 'toss'; seat: number; cards: number[]; by: number }
  /** Cards go from `from` to `seat`; `open` when everyone saw which they were. */
  | { e: 'pass'; seat: number; from: number; cards: number[]; open?: boolean }
  | { e: 'equip'; seat: number; card: number }
  | { e: 'fate'; seat: number; card: number; from: number }
  | { e: 'open'; cards: number[] }
  | { e: 'pick'; seat: number; card: number }
  | { e: 'skip'; seat: number }
  | { e: 'end'; winners: number[] };

export type Logged = Happening & { id: number };

export type Step = 'start' | 'judge' | 'draw' | 'play' | 'discard' | 'end';

export interface State {
  phase: 'pick' | 'play' | 'over';
  mode: Options['mode'];
  seconds: number;
  turn: number;
  /** Turns begun, from 1. */
  turns: number;
  step: Step;
  /** The play part of this turn is lost (Lạc Bất Tư Thục). */
  bound: boolean;
  fighters: Fighter[];
  /** Face down; the next card is the last. */
  deck: number[];
  /** Face up; the newest is the last. */
  pile: number[];
  /** Cards of what is being settled. */
  table: number[];
  /** Ngũ Cốc's open cards. */
  open: number[];
  stack: Frame[];
  ask: Ask | null;
  /** Goes up with every new `ask`. */
  asks: number;
  /** Who lets the trick being settled go by for all of its targets. */
  muted: number[];
  /** How much each seat has gone against the Chủ công in plain sight; the computer judges by it. */
  malice: number[];
  log: Logged[];
  logged: number;
  /** How long the client needs to show what just happened (ms). */
  busy: number;
  winners: number[];
  /** Skills that have had their scene. */
  staged: SkillId[];
}

export interface View
  extends Omit<State, 'deck' | 'stack' | 'malice' | 'muted' | 'busy' | 'logged' | 'staged'> {
  deck: number;
}

/** How long the client shows each thing (ms); the computer and the clock wait for it. */
export const PACE: Record<Happening['e'], number> = {
  begin: 2600,
  turn: 520,
  draw: 340,
  use: 820,
  answer: 620,
  skill: 620,
  judge: 1450,
  evade: 420,
  foiled: 420,
  hurt: 640,
  heal: 460,
  dying: 700,
  die: 2300,
  toss: 260,
  pass: 420,
  equip: 420,
  fate: 420,
  open: 520,
  pick: 360,
  skip: 360,
  end: 1200,
};
/** A skill's scene, played the first time it is used in a Match (`first`). */
export const SCENE_MS = 1700;
/** Tricks that sweep over the whole table take longer. */
export const GRAND_MS = 1350;
const GRAND: readonly Kind[] = ['nam-man', 'van-tien', 'dao-vien', 'ngu-coc', 'quyet-dau'];
export function paceOf(h: Happening) {
  if (h.e === 'skill' && h.first) return SCENE_MS;
  return h.e === 'use' && GRAND.includes(h.as) ? GRAND_MS : PACE[h.e];
}

/** What `log` keeps. */
export const LOG = 80;
