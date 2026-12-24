/** What the screen says and allows, worked out from a View: pure, so that it can be tested. */
import { faceOf, infoOf, type Kind, SUITS } from '../server/game/cards.js';
import { SKILLS, type SkillId, skillOf } from '../server/game/generals.js';
import {
  type Ask,
  type Blow,
  type Happening,
  type Logged,
  paceOf,
  type Role,
  type View,
} from '../server/game/model.js';
import {
  aim,
  alive,
  answersFor,
  formsOf,
  gearCards,
  gearOf,
  has,
  maySlash,
  refusal,
  skillAim,
  skillReady,
} from '../server/game/rules.js';

/** A long name goes by its first two words, as players call it. */
export const shortName = (kind: Kind) => infoOf(kind).name.split(' ').slice(0, 2).join(' ');
export const blowName = (by: Blow) =>
  by in SKILLS ? skillOf(by as SkillId).name : infoOf(by as Kind).name;

/** What happened since `seen`. A client that was away for too long starts from the last view. */
export const fresh = (v: View, seen: number) => v.log.filter((h) => h.id > seen);
export const lengthOf = (list: readonly Logged[]) => list.reduce((ms, h) => ms + paceOf(h), 0);

// ------------------------------------------------------------------------- What a happening changes

const less = (list: number[], card: number) => {
  const at = list.includes(card) ? list.indexOf(card) : list.indexOf(-1);
  return at < 0 ? list : list.filter((_, i) => i !== at);
};

/** `me`'s view after one more thing has happened: the client shows things one by one with it. */
export function apply(view: View, h: Happening, me: number): View {
  const v: View = { ...view, fighters: view.fighters.map((f) => ({ ...f, gear: { ...f.gear } })) };
  const f = (seat: number) => v.fighters[seat] as View['fighters'][number];
  const lift = (seat: number, cards: readonly number[]) => {
    const it = f(seat);
    for (const card of cards) {
      if (card >= 0 && it.fates.includes(card)) {
        it.fates = it.fates.filter((c) => c !== card);
        continue;
      }
      const slot = (['weapon', 'armor', 'far', 'near'] as const).find(
        (s) => card >= 0 && it.gear[s] === card,
      );
      if (slot) it.gear[slot] = null;
      else it.hand = less(it.hand, card);
    }
  };
  const give = (seat: number, cards: readonly number[]) => {
    f(seat).hand = [...f(seat).hand, ...cards.map((c) => (seat === me ? c : -1))];
  };
  const lay = (cards: readonly number[]) => {
    v.pile = [...v.pile.filter((c) => !cards.includes(c)), ...cards.filter((c) => c >= 0)];
  };
  /** A delayed card lies on the table once its turn has come; Thiểm Điện may go on from there. */
  const settled = (seat: number, by: Blow) => {
    const gone = f(seat).fates.filter((c) => faceOf(c).kind === by);
    f(seat).fates = f(seat).fates.filter((c) => !gone.includes(c));
    v.table = [...v.table, ...gone];
  };
  switch (h.e) {
    case 'turn':
      v.turn = h.seat;
      v.table = [];
      v.bound = false;
      break;
    case 'draw':
      give(h.seat, h.cards);
      v.deck = Math.max(0, v.deck - h.cards.length);
      break;
    case 'use':
      lift(h.seat, h.cards);
      v.table = [...h.cards];
      break;
    case 'answer':
      lift(h.seat, h.cards);
      lay(h.cards);
      break;
    case 'judge':
      if (h.for === 'phan-gian') {
        lift(v.turn, [h.card]);
        give(h.seat, [h.card]);
      } else {
        lay([h.card]);
        v.deck = Math.max(0, v.deck - 1);
        settled(h.seat, h.for);
      }
      break;
    case 'foiled':
      settled(h.seat, h.as);
      break;
    case 'hurt':
    case 'heal':
      f(h.seat).hp = h.hp;
      break;
    case 'die': {
      const it = f(h.seat);
      lay([...it.hand, ...gearCards(it), ...it.fates]);
      Object.assign(it, { dead: true, hp: 0, role: h.role, hand: [], fates: [] });
      it.gear = { weapon: null, armor: null, far: null, near: null };
      break;
    }
    case 'toss':
      lift(h.seat, h.cards);
      lay(h.cards);
      break;
    case 'pass': {
      // Gian Hùng takes the card that struck from the table.
      if (h.from === h.seat) v.table = v.table.filter((c) => !h.cards.includes(c));
      else lift(h.from, h.cards);
      give(h.seat, h.cards);
      break;
    }
    case 'equip': {
      const slot = infoOf(faceOf(h.card).kind).slot;
      lift(h.seat, [h.card]);
      if (slot) f(h.seat).gear[slot] = h.card;
      break;
    }
    case 'fate':
      if (v.table.includes(h.card)) v.table = v.table.filter((c) => c !== h.card);
      else lift(h.from, [h.card]);
      f(h.seat).fates = [...f(h.seat).fates.filter((c) => c !== h.card), h.card];
      break;
    case 'open':
      v.open = h.cards;
      v.deck = Math.max(0, v.deck - h.cards.length);
      break;
    case 'pick':
      v.open = v.open.filter((c) => c !== h.card);
      give(h.seat, [h.card]);
      break;
    case 'skip':
      v.bound = true;
      break;
    case 'end':
      v.winners = h.winners;
      break;
  }
  return v;
}

// ------------------------------------------------------------------------------- What a player picks

/** Two cards as one Sát (Xà Mâu) is picked like a skill. */
export type Tool = SkillId | 'xa-mau';
export interface Choice {
  cards: number[];
  as: Kind | null;
  tool: Tool | null;
  targets: number[];
}
export const nothing = (): Choice => ({ cards: [], as: null, tool: null, targets: [] });

export const asked = (v: View, me: number): Ask | null =>
  v.phase === 'play' && v.ask?.seats.includes(me) ? v.ask : null;

/** What the hand's cards could answer this with; null when it isn't a question of one card. */
const wanted = (ask: Ask): Kind | null => {
  if (ask.kind === 'need') return ask.need;
  if (ask.kind === 'chase') return 'sat';
  if (ask.kind === 'shield') return 'vo-giai';
  return ask.kind === 'save' ? 'dao' : null;
};

/** The buttons for skills, on one's own turn. */
export function toolsOf(v: View, me: number): Tool[] {
  const f = v.fighters[me];
  if (!f?.general || asked(v, me)?.kind !== 'turn') return [];
  const skills = (Object.keys(SKILLS) as SkillId[]).filter(
    (s) => skillOf(s).active && has(f, s) && skillReady(v, me, s),
  );
  const pair = gearOf(f, 'weapon') === 'xa-mau' && maySlash(f) && f.hand.length >= 2;
  return pair && aim(v, me, 'sat').list.length ? [...skills, 'xa-mau'] : skills;
}

/** The ways a card can start something on one's turn. */
const waysOf = (v: View, me: number, card: number): Kind[] => {
  const f = v.fighters[me];
  return f ? formsOf(f, [card]).filter((as) => !refusal(v, me, as, [card])) : [];
};

/** Which cards of the hand can be picked now. */
export function usable(v: View, me: number, choice: Choice): Set<number> {
  const f = v.fighters[me];
  const ask = asked(v, me);
  if (!f || !ask) return new Set();
  const all = new Set(f.hand);
  if (ask.kind === 'turn') {
    if (choice.tool === 'xa-mau') return all;
    if (choice.tool) return (skillAim(v, me, choice.tool)?.cards[1] ?? 0) > 0 ? all : new Set();
    return new Set(f.hand.filter((c) => waysOf(v, me, c).length > 0));
  }
  if (ask.kind === 'discard' || ask.kind === 'pay') return all;
  const need = wanted(ask);
  return need ? new Set(answersFor(f, need).flat()) : new Set();
}

/** How many cards may be held up at once. */
export function room(v: View, me: number, choice: Choice): number {
  const ask = asked(v, me);
  if (!ask) return 0;
  if (ask.kind === 'discard') return ask.n;
  if (ask.kind === 'pay') return 2;
  if (ask.kind === 'turn' && choice.tool)
    return choice.tool === 'xa-mau' ? 2 : (skillAim(v, me, choice.tool)?.cards[1] ?? 0);
  const need = wanted(ask);
  const f = v.fighters[me];
  return need && f ? Math.max(1, ...answersFor(f, need).map((way) => way.length)) : 1;
}

/** What the picked cards may be played as now: more than one makes a switch. */
export const formsNow = (v: View, me: number, choice: Choice): Kind[] =>
  asked(v, me)?.kind === 'turn' && !choice.tool && choice.cards.length === 1
    ? waysOf(v, me, choice.cards[0] as number)
    : [];

/** Taps a card: it goes up, down, or takes the place of the one that was up. */
export function tapCard(v: View, me: number, choice: Choice, card: number): Choice {
  if (choice.cards.includes(card)) {
    const cards = choice.cards.filter((c) => c !== card);
    return choice.tool ? { ...choice, cards } : { ...choice, cards, as: null, targets: [] };
  }
  const most = room(v, me, choice);
  const cards = [...choice.cards, card].slice(-Math.max(1, most));
  if (choice.tool) return { ...choice, cards };
  const as = formsNow(v, me, { ...choice, cards })[0] ?? null;
  return { cards, as, tool: null, targets: [] };
}

/** Whom the choice can be aimed at. */
export function aimNow(v: View, me: number, { cards, as, tool }: Choice) {
  const none = { min: 0, max: 0, list: [] as number[] };
  if (asked(v, me)?.kind !== 'turn') return none;
  if (tool === 'xa-mau') return cards.length === 2 ? aim(v, me, 'sat', cards) : none;
  if (tool) {
    const wants = skillAim(v, me, tool);
    if (!wants || cards.length < (wants.cards[0] ?? 0)) return none;
    return { min: wants.targets, max: wants.targets, list: wants.list };
  }
  return as && cards.length ? aim(v, me, as, cards) : none;
}

/** Taps someone's painting while aiming; the newest replaces the oldest past the limit. */
export function tapTarget(v: View, me: number, choice: Choice, seat: number): Choice {
  const { max, list } = aimNow(v, me, choice);
  if (!list.includes(seat)) return choice;
  const targets = choice.targets.includes(seat)
    ? choice.targets.filter((t) => t !== seat)
    : [...choice.targets, seat].slice(-max);
  return { ...choice, targets };
}

export interface Move {
  event: 'play' | 'skill' | 'answer' | 'end';
  payload: Record<string, unknown>;
}

/** The move the choice stands for once it is complete. */
export function moveOf(v: View, me: number, choice: Choice): Move | null {
  const ask = asked(v, me);
  const f = v.fighters[me];
  if (!ask || !f) return null;
  const { cards, as, tool, targets } = choice;
  if (ask.kind === 'turn') {
    const { min, max } = aimNow(v, me, choice);
    if (targets.length < min || targets.length > max) return null;
    if (tool === 'xa-mau')
      return cards.length === 2 ? { event: 'play', payload: { as: 'sat', cards, targets } } : null;
    if (tool) {
      const [least = 0, most = 0] = skillAim(v, me, tool)?.cards ?? [];
      const right = cards.length >= least && cards.length <= most;
      return right ? { event: 'skill', payload: { skill: tool, cards, targets } } : null;
    }
    return as && cards.length ? { event: 'play', payload: { as, cards, targets } } : null;
  }
  if (ask.kind === 'discard')
    return cards.length === ask.n ? { event: 'answer', payload: { cards } } : null;
  const need = wanted(ask);
  return need && cards.length && formsOf(f, cards).includes(need)
    ? { event: 'answer', payload: { cards } }
    : null;
}

/** The answer that is held up as soon as a question comes. */
export function ready(v: View, me: number): Choice {
  const ask = asked(v, me);
  const f = v.fighters[me];
  const need = ask && wanted(ask);
  return { ...nothing(), cards: (need && f && answersFor(f, need)[0]) || [] };
}

/** There is nothing to answer with, so the question can only be let go by. */
export function helpless(v: View, me: number) {
  const ask = asked(v, me);
  const f = v.fighters[me];
  if (!ask || !f || (ask.kind !== 'need' && ask.kind !== 'chase')) return false;
  return !answersFor(f, ask.kind === 'need' ? ask.need : 'sat').length;
}

// ------------------------------------------------------------------------------------ What it says

type NameOf = (seat: number) => string;

/** The line over the buttons: what is asked, or who is being waited for. */
export function promptOf(v: View, me: number, choice: Choice, nameOf: NameOf): string {
  if (v.phase !== 'play' || !v.ask) return '';
  const ask = asked(v, me);
  const it = ask ?? v.ask;
  const blow = it.kind === 'need' || it.kind === 'shield' ? infoOf(it.as).name : '';
  if (!ask) {
    const who = nameOf(it.seats[0] ?? -1);
    switch (it.kind) {
      case 'turn':
        return `Lượt của ${who}`;
      case 'discard':
        return `${who} bỏ bài thừa`;
      case 'need':
        return `${who} đang đỡ ${blow}`;
      case 'shield':
        return `${blow}: có ai chặn?`;
      case 'save':
        return `${nameOf(it.dying)} đang hấp hối`;
      case 'stars':
        return `${who} đang xem sao`;
      case 'harvest':
        return `${who} chọn Ngũ Cốc`;
      default:
        return `${who} đang chọn`;
    }
  }
  switch (ask.kind) {
    case 'turn': {
      if (choice.tool === 'xa-mau') return 'Chọn 2 lá làm Sát';
      if (choice.tool) {
        const wants = skillAim(v, me, choice.tool);
        const [least = 0, most = 0] = wants?.cards ?? [];
        const { name } = skillOf(choice.tool);
        if (choice.cards.length < least)
          return least === most ? `${name}: chọn ${least} lá` : `${name}: chọn bài`;
        const left = (wants?.targets ?? 0) - choice.targets.length;
        return left > 0 ? `${name}: chọn ${left} người` : name;
      }
      const card = choice.cards[0];
      if (card === undefined) return 'Lượt của bạn';
      const info = infoOf(choice.as ?? faceOf(card).kind);
      return `${info.name}: ${info.text}`;
    }
    case 'discard':
      return `Bỏ ${ask.n} lá, còn ${ask.n - choice.cards.length}`;
    case 'need': {
      const what = infoOf(ask.need).name;
      const from = ask.from === me ? '' : ` của ${nameOf(ask.from)}`;
      return `${blow}${from}: cần ${ask.left > 1 ? `${ask.left} ` : ''}${what}`;
    }
    case 'chase':
      return `Đuổi theo ${nameOf(ask.to)} bằng một Sát nữa?`;
    case 'shield': {
      const at = ask.to === me ? 'bạn' : nameOf(ask.to);
      if (ask.negated) return `${blow} nhắm ${at} đã bị chặn. Phá lại?`;
      return ask.from === ask.to
        ? `${nameOf(ask.from)} dùng ${blow}. Chặn?`
        : `${nameOf(ask.from)} dùng ${blow} lên ${at}. Chặn?`;
    }
    case 'save':
      return ask.dying === me ? 'Bạn đang hấp hối!' : `Cứu ${nameOf(ask.dying)}?`;
    case 'revenge':
      return `Cương Liệt với ${nameOf(ask.from)}?`;
    case 'harvest':
      return 'Chọn một lá';
    default:
      return '';
  }
}

export const cardName = (card: number) => {
  const { kind, suit } = faceOf(card);
  return `${infoOf(kind).name} ${SUITS[suit]}`;
};

/** The result's title for a player, and who won. */
export function verdict(v: View, me: number): { title: string; side: string } {
  const roles = v.winners.map((s) => v.fighters[s]?.role);
  const names: Record<Role, string> = {
    chua: 'Chủ công bình định thiên hạ',
    phan: 'Phản tặc lật đổ Chủ công',
    noi: 'Nội gián đoạt cả thiên hạ',
    do: 'Phe Đỏ toàn thắng',
    xanh: 'Phe Xanh toàn thắng',
  };
  const role = roles[0];
  const title = me < 0 ? 'Kết thúc' : v.winners.includes(me) ? 'Chiến thắng' : 'Thất bại';
  return { title, side: role ? names[role] : '' };
}

/** Whether two seats are openly on the same side, for the colour of their names. */
export const allies = (v: View, a: number, b: number) =>
  v.mode === 'doi' && v.fighters[a]?.role === v.fighters[b]?.role;

export const living = (v: View) => alive(v);
