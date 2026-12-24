/**
 * The computer player. It reads the whole State but only uses what its seat may know: its own hand
 * and role, what lies open, and `malice`, how everyone has treated the Chủ công so far.
 */
import type { Rng } from '@xomdao/sdk';
import { faceOf, infoOf, isRed, type Kind, type Suit } from './cards.js';
import type { GeneralId, SkillId } from './generals.js';
import type { Fighter, State } from './model.js';
import {
  aim,
  alive,
  answersFor,
  around,
  formsOf,
  gearCards,
  gearOf,
  has,
  maySlash,
  reach,
  refusal,
  skillAim,
  skillReady,
} from './rules.js';

export function chooseGeneral(s: State, seat: number, rng: Rng): GeneralId {
  const { offer } = s.fighters[seat] as Fighter;
  return offer[Math.floor(rng() * offer.length)] as GeneralId;
}

/** How much `seat` wants `other` gone: 1 a sure enemy, −1 a sure friend. */
export function hate(s: State, seat: number, other: number): number {
  if (seat === other) return -1;
  const me = s.fighters[seat] as Fighter;
  const it = s.fighters[other] as Fighter;
  if (s.mode === 'doi') return me.role === it.role ? -1 : 1;
  const evil = Math.max(-1, Math.min(1, (s.malice[other] ?? 0) / 2));
  switch (me.role) {
    case 'chua':
      return 0.65 + 0.3 * evil;
    case 'phan':
      return it.role === 'chua' ? 1 : evil > 0.3 ? -0.3 * evil : 0.4 - 0.5 * evil;
    default: {
      // Nội gián keeps the sides even and the Chủ công alive until the two of them are left.
      const left = alive(s).length;
      if (left === 2) return 1;
      if (it.role !== 'chua') return left === 3 ? 0.9 : 0.35 + 0.5 * evil;
      return it.hp <= 2 ? -0.8 : -0.15;
    }
  }
}

const VALUE: Partial<Record<Kind, number>> = {
  dao: 9,
  'vo-giai': 6.5,
  thiem: 5.5,
  'vo-trung': 7,
  'lac-bat': 6,
  'thuan-thu': 6,
  'qua-ha': 5,
  sat: 3.6,
  'bat-quai': 6,
  'lien-no': 5,
};
const worth = (card: number) => VALUE[faceOf(card).kind] ?? 4.2;
const cheapest = (cards: readonly number[]) => [...cards].sort((a, b) => worth(a) - worth(b));

/** What hitting someone is worth: the hated, the weak and the unguarded first. */
function prey(s: State, seat: number, other: number) {
  const f = s.fighters[other] as Fighter;
  const h = hate(s, seat, other);
  const kill = f.hp <= 1 ? 1.5 : f.hp === 2 ? 1.2 : 1;
  const guard = gearOf(f, 'armor') === 'bat-quai' ? 0.7 : 1;
  const sting = has(f, 'cuong-liet') || has(f, 'gian-hung') ? 0.85 : 1;
  return h * kill * guard * sting * (1.15 - 0.05 * Math.min(6, f.hand.length));
}

const best = (seats: readonly number[], score: (s: number) => number) =>
  [...seats].sort((a, b) => score(b) - score(a))[0];

type Move = { event: 'play' | 'skill' | 'end' | 'answer'; payload?: Record<string, unknown> };

export function decide(s: State, seat: number, rng: Rng): Move | null {
  const { ask } = s;
  const me = s.fighters[seat] as Fighter;
  if (!ask) return null;
  const say = (payload: Record<string, unknown> = {}): Move => ({ event: 'answer', payload });
  const h = (other: number) => hate(s, seat, other);
  switch (ask.kind) {
    case 'turn':
      return ownTurn(s, seat);
    case 'discard':
      return say({ cards: cheapest(me.hand).slice(0, ask.n) });
    case 'need': {
      const ways = answersFor(me, ask.need).filter((w) => w.length === 1 || me.hand.length > 3);
      const way = ways[0];
      const enough = ways.length >= ask.left || (ask.left === 1 && ways.length > 0);
      if (!way || !enough) return say();
      const single = way[0] as number;
      // A friend's Quyết Đấu is let go, and a Đào is not burnt for a life it could give back.
      if (ask.as === 'quyet-dau' && h(ask.from) < -0.5 && me.hp > 1) return say();
      if (faceOf(single).kind === 'dao' && me.hp > 1) return say();
      return say({ cards: way });
    }
    case 'chase': {
      const way = answersFor(me, 'sat')[0];
      return say(way && h(ask.to) > 0.2 ? { cards: way } : {});
    }
    case 'shield': {
      const card = answersFor(me, 'vo-giai')[0];
      if (!card) return say();
      const kindly = ['dao-vien', 'ngu-coc', 'vo-trung'].includes(ask.as);
      const foe = h(ask.to);
      const mine = ask.to === seat;
      let harm = kindly ? foe : -foe;
      if (ask.as === 'ngu-coc') harm = foe > 0.7 ? 0.2 : 0;
      if (ask.as === 'dao-vien') harm *= 0.7;
      if (['nam-man', 'van-tien'].includes(ask.as)) {
        const it = s.fighters[ask.to] as Fighter;
        const ready = mine && answersFor(it, ask.as === 'nam-man' ? 'sat' : 'thiem').length > 0;
        harm *= ready ? 0 : it.hp <= 1 ? 1.2 : 0.55;
      }
      if (ask.negated) harm = -harm;
      return say(harm > 0.5 + rng() * 0.2 ? { cards: card } : {});
    }
    case 'save': {
      const card = answersFor(me, 'dao')[0];
      return say(card && (ask.dying === seat || h(ask.dying) < -0.45) ? { cards: card } : {});
    }
    case 'take': {
      const from = s.fighters[ask.from] as Fighter;
      const friend = h(ask.from) < 0;
      const bad = from.fates.find((c) => faceOf(c).kind === 'lac-bat') ?? from.fates[0];
      if (friend && bad !== undefined) return say({ card: bad });
      if (!friend && from.gear.armor !== null) return say({ card: from.gear.armor });
      if (!friend && from.hand.length <= 1 && gearCards(from).length)
        return say({ card: cheapest(gearCards(from)).at(-1) });
      if (from.hand.length) return say({ card: -1 });
      return say({ card: gearCards(from)[0] ?? bad });
    }
    case 'harvest':
      return say({ card: cheapest(s.open).at(-1) });
    case 'revenge':
      return say({ yes: h(ask.from) > 0 });
    case 'pay': {
      const spare = cheapest([...me.hand, ...gearCards(me)]).slice(0, 2);
      const dear = spare.reduce((sum, c) => sum + worth(c), 0);
      return say(me.hp <= 2 || dear < 9 ? { cards: spare } : {});
    }
    case 'suit':
      return say({ suit: Math.floor(rng() * 4) as Suit });
    case 'stars':
      return say(arrange(s, seat, ask.cards));
  }
}

/** Quan Tinh: first what the waiting judgements want, then the best cards; the rest goes under. */
function arrange(s: State, seat: number, cards: readonly number[]) {
  const me = s.fighters[seat] as Fighter;
  const rest = [...cards].sort((a, b) => worth(b) - worth(a));
  const top: number[] = [];
  for (const fate of [...me.fates].reverse()) {
    const wanted = rest.filter((c) =>
      faceOf(fate).kind === 'lac-bat' ? faceOf(c).suit === 1 : faceOf(c).suit !== 0,
    );
    const pick = wanted.at(-1) ?? rest.at(-1);
    if (pick === undefined) break;
    top.push(pick);
    rest.splice(rest.indexOf(pick), 1);
  }
  top.push(...rest.splice(0, 2));
  const bottom = rest.filter((c) => worth(c) < 5);
  return { top: [...top, ...rest.filter((c) => !bottom.includes(c))], bottom };
}

function ownTurn(s: State, seat: number): Move {
  const me = s.fighters[seat] as Fighter;
  const others = alive(s).filter((x) => x !== seat);
  const h = (other: number) => hate(s, seat, other);
  const foes = others.filter((x) => h(x) > 0.2);
  const play = (card: number | number[], as: Kind, targets: number[] = []): Move => ({
    event: 'play',
    payload: { as, cards: [card].flat(), targets },
  });
  const skill = (id: SkillId, cards: number[], targets: number[]): Move => ({
    event: 'skill',
    payload: { skill: id, cards, targets },
  });
  const ready = (id: SkillId) => has(me, id) && skillReady(s, seat, id);
  const holding = (kind: Kind) =>
    me.hand.filter((c) => faceOf(c).kind === kind && !refusal(s, seat, kind, [c]));

  for (const c of holding('vo-trung')) return play(c, 'vo-trung');
  for (const c of holding('dao')) if (me.hp <= me.max - 1) return play(c, 'dao');

  // Gear: anything into an empty place, a farther weapon when nobody is in reach.
  for (const c of me.hand) {
    const { kind } = faceOf(c);
    const { slot, range = 0 } = infoOf(kind);
    if (!slot) continue;
    const old = me.gear[slot];
    if (old === null || has(me, 'kieu-co')) return play(c, kind);
    if (slot === 'weapon' && kind !== gearOf(me, 'weapon')) {
      const sats = answersFor(me, 'sat').length;
      if (
        kind === 'lien-no'
          ? sats >= 3
          : range > reach(me) && !aim(s, seat, 'sat').list.some((x) => h(x) > 0.2)
      )
        return play(c, kind);
    }
  }

  const grab = (as: 'thuan-thu' | 'qua-ha') => {
    for (const c of holding(as)) {
      const { list } = aim(s, seat, as);
      const caught = list.find((x) => h(x) < -0.4 && (s.fighters[x] as Fighter).fates.length > 0);
      if (caught !== undefined) return play(c, as, [caught]);
      const at = best(
        list.filter((x) => h(x) > 0.2 && hasGoods(s.fighters[x] as Fighter)),
        (x) => prey(s, seat, x),
      );
      if (at !== undefined) return play(c, as, [at]);
    }
    return null;
  };
  const got = grab('thuan-thu') ?? grab('qua-ha');
  if (got) return got;

  for (const c of holding('lac-bat')) {
    const at = best(
      aim(s, seat, 'lac-bat').list.filter((x) => h(x) > 0.3),
      (x) => h(x) + (s.fighters[x] as Fighter).hand.length * 0.15,
    );
    if (at !== undefined) return play(c, 'lac-bat', [at]);
  }

  if (ready('ket-nhan') && me.hand.length >= 2) {
    const { list = [] } = skillAim(s, seat, 'ket-nhan') ?? {};
    const friend = list.find((x) => h(x) < -0.3) ?? (me.hp < me.max ? list[0] : undefined);
    if (friend !== undefined && (me.hp < me.max || h(friend) < -0.3))
      return skill('ket-nhan', cheapest(me.hand).slice(0, 2), [friend]);
  }
  if (ready('ly-gian')) {
    const men = (skillAim(s, seat, 'ly-gian')?.list ?? []).filter((x) => h(x) > 0.2);
    men.sort((a, b) => prey(s, seat, b) - prey(s, seat, a));
    // The second one is hit first: the likelier victim goes there.
    if (men.length >= 2)
      return skill('ly-gian', cheapest(me.hand).slice(0, 1), [men[1] as number, men[0] as number]);
  }
  if (ready('phan-gian') && me.hand.length > 1) {
    const at = best(foes, (x) => prey(s, seat, x));
    if (at !== undefined && worth(cheapest(me.hand).at(-1) as number) < 9)
      return skill('phan-gian', [], [at]);
  }

  // Everyone else suffers these: worth it when more foes than friends stand there.
  for (const kind of ['nam-man', 'van-tien'] as const)
    for (const c of holding(kind)) {
      const sum = others.reduce((n, x) => {
        const f = s.fighters[x] as Fighter;
        const grave = h(x) < 0 && f.hp <= 1 ? 3 : 1;
        return n + h(x) * grave;
      }, 0);
      if (sum > 0.25) return play(c, kind);
    }
  for (const c of holding('quyet-dau')) {
    const mine = answersFor(me, 'sat').length + (has(me, 'vo-song') ? 2 : 0);
    const at = best(
      aim(s, seat, 'quyet-dau').list.filter((x) => h(x) > 0.3),
      (x) => prey(s, seat, x) - 0.12 * (s.fighters[x] as Fighter).hand.length,
    );
    if (at !== undefined && mine >= (s.fighters[at] as Fighter).hand.length * 0.3)
      return play(c, 'quyet-dau', [at]);
  }

  if (maySlash(me)) {
    const ways = answersFor(me, 'sat').filter((way) => {
      if (way.length > 1) return me.hand.length > me.hp;
      const { kind } = faceOf(way[0] as number);
      return (
        kind === 'sat' || (kind !== 'dao' && worth(way[0] as number) < 6.4) || me.hp === me.max
      );
    });
    for (const way of ways) {
      if (!formsOf(me, way).includes('sat')) continue;
      const { list, max } = aim(s, seat, 'sat', way);
      const black = way.every((c) => !isRed(c));
      const open = list.filter(
        (x) => h(x) > 0.2 && !(black && gearOf(s.fighters[x] as Fighter, 'armor') === 'nhan-vuong'),
      );
      open.sort((a, b) => prey(s, seat, b) - prey(s, seat, a));
      if (open.length) return play(way, 'sat', open.slice(0, max));
    }
  }

  for (const c of holding('dao-vien')) {
    const sum = [seat, ...others].reduce((n, x) => {
      const f = s.fighters[x] as Fighter;
      return n - (f.hp < f.max ? h(x) : 0);
    }, 0);
    if (sum > 0.2) return play(c, 'dao-vien');
  }
  for (const c of holding('ngu-coc')) return play(c, 'ngu-coc');
  for (const c of holding('thiem-dien')) if (foes.length >= 2) return play(c, 'thiem-dien');

  if (ready('nhan-duc') && me.given < 2) {
    const friend = around(s, seat).find((x) => x !== seat && h(x) < -0.4);
    const over = me.hand.length - me.hp;
    const gift = cheapest(me.hand).slice(0, Math.max(2 - me.given, over));
    if (friend !== undefined && (over > 0 || me.hp < me.max) && gift.length + me.given >= 2)
      return skill('nhan-duc', gift, [friend]);
    // With no friend in sight, an extra pair still buys a life back.
    if (friend === undefined && me.hp <= 2 && over > 0 && others.length) {
      const at = best(others, (x) => -h(x));
      if (at !== undefined && gift.length >= 2) return skill('nhan-duc', gift.slice(0, 2), [at]);
    }
  }
  if (ready('che-hanh')) {
    const poor = me.hand.filter((c) => worth(c) < 5);
    if (poor.length) return skill('che-hanh', poor, []);
  }
  return { event: 'end' };
}

const hasGoods = (f: Fighter) => f.hand.length + gearCards(f).length > 0;
