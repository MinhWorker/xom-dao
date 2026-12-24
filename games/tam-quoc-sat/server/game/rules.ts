/** What may be played, by whom and at whom. Shared by the referee, the computer and the client, so
 * it works on a State and on a View alike. */
import { faceOf, infoOf, isRed, type Kind } from './cards.js';
import { generalOf, type SkillId } from './generals.js';
import type { Fighter } from './model.js';

export interface Board {
  fighters: Fighter[];
  turn: number;
}

export const has = (f: Fighter | undefined, skill: SkillId) =>
  !!f?.general && generalOf(f.general).skills.includes(skill);

export const isWoman = (f: Fighter) => !!f.general && !!generalOf(f.general).woman;
export const gearOf = (f: Fighter, slot: keyof Fighter['gear']): Kind | null => {
  const card = f.gear[slot];
  return card === null ? null : faceOf(card).kind;
};
export const gearCards = (f: Fighter) =>
  [f.gear.weapon, f.gear.armor, f.gear.far, f.gear.near].filter((c) => c !== null);
export const alive = (b: Board) =>
  b.fighters.flatMap((f, seat) => (f.dead || !f.general ? [] : [seat]));

/** Everyone alive in turn order, starting at `from` (or the next one alive). */
export function around(b: Board, from: number) {
  const n = b.fighters.length;
  return Array.from({ length: n }, (_, i) => (from + i) % n).filter((s) => !b.fighters[s]?.dead);
}

/** Steps from one seat to another, horses counted. */
export function distance(b: Board, from: number, to: number) {
  if (from === to) return 0;
  const ring = alive(b);
  const gap = Math.abs(ring.indexOf(from) - ring.indexOf(to));
  const steps = Math.min(gap, ring.length - gap);
  const near = b.fighters[from]?.gear.near == null ? 0 : 1;
  const far = b.fighters[to]?.gear.far == null ? 0 : 1;
  return Math.max(1, steps - near + far);
}

export const reach = (f: Fighter) => {
  const weapon = gearOf(f, 'weapon');
  return weapon ? (infoOf(weapon).range ?? 1) : 1;
};

/** What a set of cards from the hand may be played as. */
export function formsOf(f: Fighter, cards: readonly number[]): Kind[] {
  if (!cards.length || cards.some((c) => c < 0 || !f.hand.includes(c))) return [];
  if (cards.length === 2) return gearOf(f, 'weapon') === 'xa-mau' ? ['sat'] : [];
  if (cards.length > 2) return [];
  const card = cards[0] as number;
  const { kind } = faceOf(card);
  const forms: Kind[] = [kind];
  if (kind !== 'sat' && has(f, 'vo-thanh') && isRed(card)) forms.push('sat');
  if (kind === 'thiem' && has(f, 'long-dam')) forms.push('sat');
  if (kind === 'sat' && has(f, 'long-dam')) forms.push('thiem');
  return forms;
}

/** Every way a fighter could answer with `need` now, cheapest first. */
export function answersFor(f: Fighter, need: Kind): number[][] {
  const single = f.hand.filter((c) => c >= 0 && formsOf(f, [c]).includes(need));
  single.sort((a, b) => Number(faceOf(b).kind === need) - Number(faceOf(a).kind === need));
  const ways = single.map((c) => [c]);
  if (need === 'sat' && gearOf(f, 'weapon') === 'xa-mau' && f.hand.length >= 2)
    ways.push(f.hand.slice(0, 2));
  return ways;
}

export const maySlash = (f: Fighter) =>
  f.slashes < 1 || has(f, 'bao-hao') || gearOf(f, 'weapon') === 'lien-no';

/** Nobody can be asked to fight behind an open, empty city. */
const openCity = (f: Fighter) => has(f, 'khong-thanh') && f.hand.length === 0;

/** Whom a card may be aimed at, and how many of them; `max` 0 needs no choice. */
export function aim(b: Board, seat: number, as: Kind, cards: readonly number[] = []) {
  const me = b.fighters[seat] as Fighter;
  const others = alive(b).filter((s) => s !== seat);
  const at = (s: number) => b.fighters[s] as Fighter;
  const holds = (s: number) => {
    const f = at(s);
    return f.hand.length + gearCards(f).length + f.fates.length > 0;
  };
  const one = (list: number[]) => ({ min: 1, max: 1, list });
  switch (as) {
    case 'sat': {
      const last = gearOf(me, 'weapon') === 'hoa-kich' && me.hand.every((c) => cards.includes(c));
      const list = others.filter((s) => distance(b, seat, s) <= reach(me) && !openCity(at(s)));
      return { min: 1, max: last ? Math.min(3, list.length) : 1, list };
    }
    case 'quyet-dau':
      return one(others.filter((s) => !openCity(at(s))));
    case 'qua-ha':
      return one(others.filter(holds));
    case 'thuan-thu':
      return one(others.filter((s) => holds(s) && distance(b, seat, s) <= 1));
    case 'lac-bat':
      return one(others.filter((s) => !at(s).fates.some((c) => faceOf(c).kind === 'lac-bat')));
    default:
      return { min: 0, max: 0, list: [] };
  }
}

/** Why a fighter can't start this play on their turn now; null when they can. */
export function refusal(b: Board, seat: number, as: Kind, cards: readonly number[]): string | null {
  const me = b.fighters[seat] as Fighter;
  if (!formsOf(me, cards).includes(as)) return 'Lá này không dùng như vậy được';
  switch (as) {
    case 'thiem':
      return 'Thiểm chỉ để đỡ đòn';
    case 'vo-giai':
      return 'Vô Giải chỉ để chặn cẩm nang';
    case 'dao':
      return me.hp >= me.max ? 'Máu đang đầy' : null;
    case 'dao-vien':
      return b.fighters.some((f) => !f.dead && f.hp < f.max) ? null : 'Chưa ai bị thương';
    case 'thiem-dien':
      return me.fates.some((c) => faceOf(c).kind === 'thiem-dien')
        ? 'Bạn đang có Thiểm Điện rồi'
        : null;
    case 'sat':
      if (!maySlash(me)) return 'Mỗi lượt chỉ đánh một Sát';
      return aim(b, seat, as, cards).list.length ? null : 'Không có ai trong tầm';
    default: {
      const { min, list } = aim(b, seat, as, cards);
      return min > list.length ? 'Không có ai để nhắm' : null;
    }
  }
}

/** What a button skill asks for: how many cards, and whom. */
export function skillAim(b: Board, seat: number, skill: SkillId) {
  const me = b.fighters[seat] as Fighter;
  const others = alive(b).filter((s) => s !== seat);
  const men = others.filter((s) => !isWoman(b.fighters[s] as Fighter));
  const all = me.hand.length;
  switch (skill) {
    case 'nhan-duc':
      return { cards: [1, all], targets: 1, list: others };
    case 'che-hanh':
      return { cards: [1, all], targets: 0, list: [] };
    case 'phan-gian':
      return { cards: [0, 0], targets: 1, list: others };
    case 'ket-nhan': {
      const list = men.filter((s) => {
        const f = b.fighters[s] as Fighter;
        return f.hp < f.max;
      });
      return { cards: [2, 2], targets: 1, list };
    }
    case 'ly-gian':
      return { cards: [1, 1], targets: 2, list: men };
    default:
      return null;
  }
}

export function skillReady(b: Board, seat: number, skill: SkillId) {
  const me = b.fighters[seat] as Fighter;
  const wants = skillAim(b, seat, skill);
  if (!wants || !has(me, skill)) return false;
  if (skill !== 'nhan-duc' && me.used.includes(skill)) return false;
  const least = Math.max(wants.cards[0] as number, skill === 'phan-gian' ? 1 : 0);
  return me.hand.length >= least && wants.list.length >= wants.targets;
}

/** Who has won, or null while it goes on. */
export function winnersOf(fighters: readonly Fighter[]): number[] | null {
  const seats = (test: (f: Fighter) => boolean) => fighters.flatMap((f, s) => (test(f) ? [s] : []));
  const living = fighters.filter((f) => !f.dead);
  if (fighters.some((f) => f.role === 'do')) {
    for (const side of ['do', 'xanh'] as const)
      if (living.every((f) => f.role === side)) return seats((f) => f.role === side);
    return null;
  }
  if (fighters.find((f) => f.role === 'chua')?.dead) {
    const alone = living.length === 1 && living[0]?.role === 'noi';
    return seats((f) => f.role === (alone ? 'noi' : 'phan'));
  }
  return living.length === 1 ? seats((f) => f.role === 'chua') : null;
}
