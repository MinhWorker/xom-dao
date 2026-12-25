import { optionsSchema, seededRng, testGame } from '@xomdao/sdk';
import { describe, expect, it } from 'vitest';
import manifest from '../../manifest.js';
import { choose } from './bot.js';
import { CARDS, cardOf, GOLD, GUESTS } from './cards.js';
import { MOST_GEMS, type State, type View } from './model.js';
import { noGems, placesOf, priceOf, sum } from './rules.js';
import { ThuongHoiNgocGame } from './ThuongHoiNgocGame.js';

const IDS = ['a', 'b', 'c', 'd'];

/** A Match whose first state `change` alters; seat 0 begins. */
function match(seats = 2, change: (s: State) => Partial<State> = () => ({}), target = 15) {
  class Set_ extends ThuongHoiNgocGame {
    override onStart(ctx: Parameters<ThuongHoiNgocGame['onStart']>[0]) {
      const s = { ...super.onStart(ctx), first: 0, turn: 0 };
      return { ...s, ...change(s) };
    }
  }
  return testGame(new Set_(), IDS.slice(0, seats), {
    options: optionsSchema(manifest).parse({ target }),
  });
}

/** The state with seat 0's shop altered. */
const mine = (shop: Partial<State['shops'][number]>) => (s: State) => ({
  shops: s.shops.map((x, i) => (i ? x : { ...x, ...shop })),
});
const none = noGems();

describe('cards', () => {
  it('prices every kind the same in every gem', () => {
    expect(CARDS).toHaveLength(75);
    for (const c of CARDS) expect(sum(c.cost)).toBe(sum(cardOf(c.id - c.gem).cost));
    expect(new Set(CARDS.map((c) => c.cost.join())).size).toBe(75);
    expect(cardOf(0).cost).toEqual([0, 2, 0, 1, 0]);
    expect(cardOf(1).cost).toEqual([0, 0, 2, 0, 1]);
  });
});

describe('taking gems', () => {
  it('takes up to three different gems, or two of one from a full enough pile', () => {
    const game = match();
    const refuse = (gems: number[]) => game.error('a', 'take', { gems, back: none });
    expect(refuse([0, 0, 0, 0, 0, 0])).toBe('Chọn ngọc đã');
    expect(refuse([1, 1, 1, 1, 0, 0])).toBe('Chỉ lấy tối đa 3 viên');
    expect(refuse([2, 1, 0, 0, 0, 0])).toContain('không lấy thêm');
    expect(refuse([3, 0, 0, 0, 0, 0])).not.toBeNull();
    expect(game.error('b', 'take', { gems: [1, 1, 1, 0, 0, 0], back: none })).toBe(
      'Chưa tới lượt bạn',
    );
    game.send('a', 'take', { gems: [2, 0, 0, 0, 0, 0], back: none });
    expect(game.state.shops[0]?.gems).toEqual([2, 0, 0, 0, 0, 0]);
    expect(game.state.bank).toEqual([3, 5, 5, 5, 5, 5]);
    expect(game.error('b', 'take', { gems: [2, 0, 0, 0, 0, 0], back: none })).toContain('Phải còn');
  });

  it('never hands out gold', () => {
    const game = match();
    expect(game.error('a', 'take', { gems: [0, 0, 0, 0, 0, 1], back: none })).not.toBeNull();
    expect(game.error('a', 'take', { gems: [1, 1, 0, 0, 0, 1], back: none })).not.toBeNull();
  });

  it('gives back what is over ten', () => {
    const game = match(2, mine({ gems: [4, 4, 1, 0, 0, 0] }));
    const gems = [0, 0, 1, 1, 1, 0];
    expect(game.error('a', 'take', { gems, back: none })).toContain('Trả lại 2 viên');
    expect(game.error('a', 'take', { gems, back: [0, 0, 0, 0, 0, 2] })).toContain('Không có');
    game.send('a', 'take', { gems, back: [1, 1, 0, 0, 0, 0] });
    expect(game.state.shops[0]?.gems).toEqual([3, 3, 2, 1, 1, 0]);
  });
});

describe('jewels', () => {
  it('puts one aside with a gold, three at most, and fills the stall', () => {
    const game = match(2, mine({ held: [70, 71] }));
    const card = game.state.market[0]?.[1] as number;
    const next = game.state.decks[0]?.[0];
    game.send('a', 'hold', { card, back: none });
    expect(game.state.shops[0]).toMatchObject({ held: [70, 71, card], gems: [0, 0, 0, 0, 0, 1] });
    expect(game.state.bank[GOLD]).toBe(4);
    expect(game.state.market[0]?.[1]).toBe(next);
    game.send('b', 'take', { gems: [1, 1, 1, 0, 0, 0], back: none });
    const other = game.state.market[0]?.[0] as number;
    expect(game.error('a', 'hold', { card: other, back: none })).toBe('Chỉ giữ chỗ được 3 món');
    expect(game.error('b', 'buy', { card })).toBe('Chưa tới lượt bạn');
  });

  it('buys with the shop’s jewels, then gems, then gold', () => {
    // Vương miện ngọc bích (70): 3 ngọc bích, 3 tử ngọc and 7 bạch ngọc.
    const shop = { held: [70], cards: [4, 9, 14, 0], gems: [2, 1, 0, 3, 3, 1] };
    const game = match(2, mine(shop));
    expect(priceOf(game.state.shops[0] as State['shops'][number], cardOf(70)).short).toBe(0);
    game.send('a', 'buy', { card: 70 });
    expect(game.state.shops[0]).toMatchObject({ held: [], gems: [0, 1, 0, 0, 0, 0], points: 5 });
    expect(game.state.bank).toEqual([7, 5, 5, 8, 8, 6]);
    expect(game.state.deed).toMatchObject({ did: 'buy', paid: [2, 0, 0, 3, 3, 1], held: true });
  });

  it('refuses what is not on sale or too dear', () => {
    const game = match();
    const deep = game.state.decks[2]?.[0] as number;
    expect(game.error('a', 'buy', { card: deep })).toBe('Món này không còn trên quầy');
    expect(game.error('a', 'buy', { card: game.state.market[0]?.[0] })).toBe('Chưa đủ ngọc để mua');
    expect(game.error('a', 'pass', {})).toBe('Bạn vẫn còn nước đi');
  });

  it('brings the guests it pleases', () => {
    const princess = GUESTS.findIndex((g) => g.name === 'Công Chúa');
    const game = match(2, (s) => ({
      ...mine({ cards: [0, 5, 1, 6, 2, 7, 3, 8, 4], held: [9], gems: [2, 2, 2, 2, 2, 0] })(s),
      guests: [princess, 0],
    }));
    game.send('a', 'buy', { card: 9 });
    expect(game.state.shops[0]).toMatchObject({ guests: [princess], points: 4 });
    expect(game.state.guests).toEqual([0]);
  });
});

describe('the Match', () => {
  it('hides the order of the decks', () => {
    const game = match(3);
    for (const viewer of ['a', 'b', null]) {
      expect((game.view(viewer) as View).decks).toEqual([31, 21, 11]);
      game.assertHidden(viewer, ...game.state.decks);
    }
  });

  it('plays the round out once someone has the points', () => {
    const rich = { points: 10, held: [70], cards: [4, 9, 14], gems: [3, 0, 0, 3, 4, 0] };
    const game = match(3, mine(rich));
    game.send('a', 'buy', { card: 70 });
    expect(game.state).toMatchObject({ last: true, phase: 'play' });
    game.send('b', 'take', { gems: [1, 1, 1, 0, 0, 0], back: none });
    expect(game.result).toBeNull();
    game.send('c', 'take', { gems: [1, 1, 1, 0, 0, 0], back: none });
    expect(game.state.phase).toBe('over');
    expect(game.result?.seats.map((s) => [s.place, s.score])).toEqual([
      [1, 15],
      [2, 0],
      [2, 0],
    ]);
  });

  it('breaks a tie by the fewest jewels', () => {
    const shop = { gems: none, held: [], guests: [] };
    const shops = [
      { ...shop, points: 15, cards: [1, 2, 3] },
      { ...shop, points: 15, cards: [4, 5] },
      { ...shop, points: 9, cards: [] },
    ];
    expect(placesOf(shops)).toEqual([2, 1, 3]);
  });

  it('ends when nobody can move', () => {
    const shop = { gems: noGems(), cards: [], held: [70, 71, 72], guests: [], points: 1 };
    const game = match(2, () => ({ bank: noGems(), shops: [shop, { ...shop, points: 2 }] }));
    game.send('a', 'pass', {});
    game.send('b', 'pass', {});
    expect(game.result?.seats.map((s) => s.place)).toEqual([2, 1]);
  });

  it('the computer plays a turn whose time is up', () => {
    const game = match();
    game.fireTimer();
    expect(game.state).toMatchObject({ turn: 1, step: 1 });
    expect(game.state.deed?.late).toBe(true);
  });

  it.each([2, 3, 4])('computers finish a Match of %i, keeping every gem', (seats) => {
    const game = match(seats, undefined, 10);
    const rng = seededRng(7);
    const all = sum(game.state.bank);
    let turns = 0;
    while (!game.result && turns++ < 400) {
      const { event, payload } = choose(game.state, 'hard', rng);
      game.send(IDS[game.state.turn] as string, event, payload);
      const { bank, shops } = game.state;
      expect(sum(bank) + sum(shops.map((s) => sum(s.gems)))).toBe(all);
      expect(Math.min(...bank, ...shops.flatMap((s) => s.gems))).toBeGreaterThanOrEqual(0);
      expect(Math.max(...shops.map((s) => sum(s.gems)))).toBeLessThanOrEqual(MOST_GEMS);
    }
    expect(game.result).not.toBeNull();
    expect(Math.max(...game.state.shops.map((s) => s.points))).toBeGreaterThanOrEqual(10);
  });
});
