import { optionsSchema, testGame } from '@xomdao/sdk';
import { describe, expect, it } from 'vitest';
import manifest from '../../manifest.js';
import { DECK, faceOf, type Kind, type Suit } from './cards.js';
import type { GeneralId } from './generals.js';
import type { State, View } from './model.js';
import { distance } from './rules.js';
import { TamQuocSatGame } from './TamQuocSatGame.js';

const ids = ['a', 'b', 'c', 'd'];
const options = (more = {}) => optionsSchema(manifest).parse(more);

/** Finds a card by kind and maybe suit that is not yet used in this test. */
function dealer() {
  const used = new Set<number>();
  return (kind: Kind, suit?: Suit) => {
    const at = DECK.findIndex(
      (c, i) => !used.has(i) && c.kind === kind && (suit === undefined || c.suit === suit),
    );
    if (at < 0) throw new Error(`No ${kind} left`);
    used.add(at);
    return at;
  };
}

/** A Match on a's turn (2 against 2: a and c, b and d) with the given generals and hands. */
function table(
  generals: GeneralId[],
  hands: number[][],
  change: (state: State) => void = () => {},
  deck: number[] = [],
) {
  class Arranged extends TamQuocSatGame {
    override onStart(ctx: Parameters<TamQuocSatGame['onStart']>[0]): State {
      const s = super.onStart(ctx);
      s.phase = 'play';
      s.turn = 0;
      s.turns = 5;
      s.step = 'play';
      s.ask = { kind: 'turn', seats: [0] };
      for (const [i, f] of s.fighters.entries()) {
        f.general = generals[i] as GeneralId;
        f.hp = f.max = 4;
        f.hand = [...(hands[i] ?? [])];
      }
      change(s);
      const held = new Set([
        ...s.fighters.flatMap((f) => [...f.hand, ...f.fates, ...Object.values(f.gear)]),
        ...deck,
      ]);
      s.deck = [...s.deck.filter((c) => !held.has(c)), ...[...deck].reverse()];
      return s;
    }
  }
  return testGame(new Arranged(), ids, { options: options({ mode: 'doi' }) });
}
const PLAIN: GeneralId[] = ['quan-vu', 'trieu-van', 'truong-phi', 'chu-du'];

describe('Tam Quốc Sát', () => {
  it('has no card twice', () => {
    expect(DECK).toHaveLength(104);
  });

  it('hides roles, offers and hands from the others', () => {
    const game = testGame(new TamQuocSatGame(), ids, { options: options() });
    expect(game.state.fighters.map((f) => f.role).sort()).toEqual(['chua', 'noi', 'phan', 'phan']);
    for (const [i, id] of ids.entries()) {
      const view = game.view(id) as View;
      expect(view.fighters[(i + 1) % 4]?.offer).toEqual([]);
      const known = view.fighters.filter((f) => f.role !== null);
      expect(known.length).toBeLessThanOrEqual(2);
    }
    for (const [i, id] of ids.entries())
      game.send(id, 'choose', { general: game.state.fighters[i]?.offer[0] });
    expect(game.state.phase).toBe('play');
    const view = game.view(null) as View;
    expect(view.fighters.every((f) => f.hand.every((c) => c === -1))).toBe(true);
    expect(view.log.flatMap((h) => (h.e === 'draw' ? h.cards : [])).every((c) => c === -1)).toBe(
      true,
    );
  });

  it('gives the Chủ công one more life and the first turn', () => {
    const game = testGame(new TamQuocSatGame(), ids, { options: options({ offers: 1 }) });
    const { fighters, turn } = game.state;
    expect(fighters[turn]?.role).toBe('chua');
    expect(game.state.phase).toBe('play');
  });

  it('lets a Sát be dodged, and only one be played a turn', () => {
    const card = dealer();
    const [s1, s2, t] = [card('sat', 0), card('sat', 0), card('thiem')];
    const game = table(PLAIN, [[s1, s2], [t], [], []]);
    expect(game.error('a', 'play', { as: 'sat', cards: [s1], targets: [2] })).toBeTruthy();
    game.send('a', 'play', { as: 'sat', cards: [s1], targets: [1] });
    expect(game.state.ask).toMatchObject({ kind: 'need', seats: [1], need: 'thiem' });
    game.send('b', 'answer', { cards: [t] });
    expect(game.state.fighters[1]?.hp).toBe(4);
    expect(game.error('a', 'play', { as: 'sat', cards: [s2], targets: [1] })).toBe(
      'Mỗi lượt chỉ đánh một Sát',
    );
  });

  it('counts horses in the distance', () => {
    const card = dealer();
    const far = card('dich-lu');
    const near = card('xich-tho');
    const game = table(PLAIN, [], (s) => {
      (s.fighters[1] as State['fighters'][0]).gear.far = far;
    });
    expect(distance(game.state, 0, 1)).toBe(2);
    expect(distance(game.state, 0, 2)).toBe(2);
    (game.state.fighters[0] as State['fighters'][0]).gear.near = near;
    expect(distance(game.state, 0, 2)).toBe(1);
  });

  it('stops a trick with Vô Giải, which another Vô Giải undoes', () => {
    const card = dealer();
    const [v, g1, g2] = [card('vo-trung'), card('vo-giai'), card('vo-giai')];
    const keep = card('sat');
    const game = table(PLAIN, [[v, g2], [g1], [keep], [keep + 1]]);
    game.send('a', 'play', { as: 'vo-trung', cards: [v] });
    expect((game.view('c') as View).ask).toMatchObject({ kind: 'shield', seats: [] });
    game.send('b', 'answer', { cards: [g1] });
    expect(game.state.ask).toMatchObject({ kind: 'shield', seats: [0], negated: true });
    game.send('a', 'answer', { cards: [g2] });
    expect(game.state.fighters[0]?.hand).toHaveLength(2);
  });

  it('asks everyone for Sát in Nam Man, and goes on after a pass for all', () => {
    const card = dealer();
    const [n, s, g] = [card('nam-man'), card('sat'), card('vo-giai')];
    const game = table(PLAIN, [[n], [s], [g], []]);
    game.send('a', 'play', { as: 'nam-man', cards: [n] });
    game.send('c', 'answer', { all: true });
    game.send('b', 'answer', { cards: [s] });
    expect(game.state.ask).toMatchObject({ kind: 'need', seats: [2] });
    game.send('c', 'answer');
    expect(game.state.fighters.map((f) => f.hp)).toEqual([4, 4, 3, 3]);
  });

  it('lets a dying fighter be saved, and ends the Match when a side is gone', () => {
    const card = dealer();
    const [s1, s2, d] = [card('sat', 0), card('sat', 0), card('dao')];
    const game = table(['truong-phi', 'trieu-van', 'quan-vu', 'chu-du'], [[s1, s2], [d]], (s) => {
      (s.fighters[1] as State['fighters'][0]).hp = 1;
      (s.fighters[3] as State['fighters'][0]).dead = true;
    });
    game.send('a', 'play', { as: 'sat', cards: [s1], targets: [1] });
    game.send('b', 'answer');
    expect(game.state.ask).toMatchObject({ kind: 'save', seats: [1], dying: 1 });
    game.send('b', 'answer', { cards: [d] });
    expect(game.state.fighters[1]?.hp).toBe(1);
    game.send('a', 'play', { as: 'sat', cards: [s2], targets: [1] });
    expect(game.state.phase).toBe('over');
    expect(game.result?.seats.map((s) => s.place)).toEqual([1, 3, 1, 3]);
  });

  it('turns red cards into Sát for Quan Vũ and Sát into Thiểm for Triệu Vân', () => {
    const card = dealer();
    const [d, s] = [card('dao'), card('sat')];
    const game = table(PLAIN, [[d], [s]]);
    game.send('a', 'play', { as: 'sat', cards: [d], targets: [1] });
    game.send('b', 'answer', { cards: [s] });
    expect(game.state.fighters[1]?.hp).toBe(4);
    const said = game.state.log.flatMap((h) => (h.e === 'skill' ? [h.skill] : []));
    expect(said).toEqual(['vo-thanh', 'long-dam']);
  });

  it('needs two Thiểm against Lữ Bố', () => {
    const card = dealer();
    const [s, t1, t2] = [card('sat'), card('thiem'), card('thiem')];
    const game = table(['lu-bo', 'luu-bi', 'quan-vu', 'chu-du'], [[s], [t1, t2]]);
    game.send('a', 'play', { as: 'sat', cards: [s], targets: [1] });
    game.send('b', 'answer', { cards: [t1] });
    game.send('b', 'answer');
    expect(game.state.fighters[1]?.hp).toBe(3);
  });

  it('gives Tào Tháo the card that hurt, and lets Hạ Hầu Đôn strike back', () => {
    const card = dealer();
    const [s1, s2, black, keep] = [card('sat'), card('sat'), card('thanh-cong'), card('thiem')];
    const game = table(
      ['truong-phi', 'tao-thao', 'quan-vu', 'ha-hau-don'],
      [[s1, s2], [keep], [], [card('thiem')]],
      () => {},
      [black],
    );
    game.send('a', 'play', { as: 'sat', cards: [s1], targets: [1] });
    game.send('b', 'answer');
    expect(game.state.fighters[1]?.hand).toContain(s1);
    game.send('a', 'play', { as: 'sat', cards: [s2], targets: [3] });
    game.send('d', 'answer');
    game.send('d', 'answer', { yes: true });
    expect(game.state.fighters[0]?.hp).toBe(3);
  });

  it('makes two men fight for Điêu Thuyền, but not Gia Cát Lượng without a hand', () => {
    const card = dealer();
    const [c1, s] = [card('thiem'), card('sat')];
    const game = table(['dieu-thuyen', 'lu-bo', 'gia-cat-luong', 'quan-vu'], [[c1], [s], [], []]);
    game.send('a', 'skill', { skill: 'ly-gian', cards: [c1], targets: [1, 3] });
    expect(game.state.fighters[3]?.hp).toBe(3);
    const slash = table(['quan-vu', 'gia-cat-luong', 'lu-bo', 'chu-du'], [[s], []]);
    expect(slash.error('a', 'play', { as: 'sat', cards: [s], targets: [1] })).toBeTruthy();
  });

  it('shows the cards of Quan Tinh only to Gia Cát Lượng and deals them as arranged', () => {
    const card = dealer();
    const next = [card('sat'), card('dao'), card('thiem'), card('vo-trung')];
    const game = table(
      ['quan-vu', 'gia-cat-luong', 'lu-bo', 'chu-du'],
      [[], [card('sat')]],
      () => {},
      next,
    );
    game.send('a', 'end');
    expect((game.view('b') as View).ask).toMatchObject({ kind: 'stars', cards: next });
    expect((game.view('a') as View).ask).toMatchObject({ kind: 'stars', cards: [] });
    const [w, x, y, z] = next as [number, number, number, number];
    game.send('b', 'answer', { top: [x, z], bottom: [w, y] });
    expect(game.state.fighters[1]?.hand.slice(-2)).toEqual([x, z]);
  });

  it('loses the play step to Lạc Bất Tư Thục and three lives to Thiểm Điện', () => {
    const card = dealer();
    const [l, t] = [card('lac-bat'), card('thiem-dien')];
    const spade = DECK.findIndex((c) => c.kind === 'sat' && c.suit === 0 && c.rank === 8);
    const club = DECK.findIndex((c) => c.kind === 'sat' && c.suit === 2 && c.rank === 8);
    const game = table(
      PLAIN,
      [[l]],
      (s) => {
        (s.fighters[1] as State['fighters'][0]).fates = [t];
      },
      [club, spade],
    );
    game.send('a', 'play', { as: 'lac-bat', cards: [l], targets: [1] });
    game.send('a', 'end');
    expect(game.state.fighters[1]?.hp).toBe(1);
    expect(game.state.log.some((h) => h.e === 'skip')).toBe(true);
  });

  it('plays on by itself when time runs out', () => {
    const game = testGame(new TamQuocSatGame(), ids, { options: options(), seed: 4 });
    for (let i = 0; i < 400 && !game.result; i++) game.fireTimer();
    expect(game.state.turns).toBeGreaterThan(20);
  });

  it('is played to its end by the computer, with every card accounted for', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const mode = seed % 2 ? 'than-phan' : 'doi';
      const game = testGame(new TamQuocSatGame(), ids, { options: options({ mode }), seed });
      for (let i = 0; i < 4000 && !game.result; i++) {
        const id = ids.find((x) => game.bot(x)) as string;
        const move = game.bot(id);
        game.send(id, move?.event as string, move?.payload as object);
      }
      expect(game.result).not.toBeNull();
      const { deck, pile, fighters } = game.state;
      const all = [
        ...deck,
        ...pile,
        ...fighters.flatMap((f) => [...f.hand, ...f.fates, ...Object.values(f.gear)]),
      ].filter((c) => c !== null);
      expect(new Set(all).size).toBe(104);
      expect(all.every((c) => faceOf(c))).toBe(true);
    }
  });
});
