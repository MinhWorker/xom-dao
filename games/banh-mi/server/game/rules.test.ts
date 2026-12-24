import { type Run, replay } from '@xomdao/solo';
import { describe, expect, it } from 'vitest';
import {
  COMBOS,
  FILL_IDS,
  FILLINGS,
  type FillId,
  HEARTS,
  PLACES,
  REGULAR_IDS,
  REGULARS,
} from './content.js';
import { grants, wishesOf } from './guests.js';
import { type Event, Input, type State } from './model.js';
import { decide, guess, hands, treat } from './player.js';
import { goneFor, marksFor, newRun, step } from './rules.js';
import { SandwichGame } from './SandwichGame.js';
import { bestFor, COMBO_MASKS, combosIn, good, maskOf, size } from './sandwich.js';
import { income, levelCost, newShop, onePrice, slots } from './shops.js';
import { GUEST, SHOP, VAN } from './tuning.js';

const EVERYTHING = 2 ** FILL_IDS.length - 1;

const run = (state: State, seconds: number, inputs: Input[] = []) => {
  const events: Event[] = [];
  for (let i = 0; i < seconds * 10; i++) step(state, i ? [] : inputs, (e) => events.push(e));
  return events;
};
/** A chain that can afford to try things. */
const rich = () => {
  const state = newRun(1);
  Object.assign(state, { cash: 1e6, fills: EVERYTHING, ups: { o: 3 } });
  return state;
};
const kinds = (events: Event[]) => events.map((e) => e.kind);

describe('content', () => {
  it('has only recipes of their own that fit in a bread', () => {
    expect(new Set(COMBO_MASKS).size).toBe(COMBOS.length);
    expect(new Set(COMBOS.map((c) => c.name)).size).toBe(COMBOS.length);
    for (const [i, combo] of COMBOS.entries()) {
      expect(combosIn(maskOf(combo.needs)), combo.name).toContain(i);
      expect(combo.needs.length, combo.name).toBeLessThanOrEqual(5);
      expect(combo.times, combo.name).toBeGreaterThan(1);
    }
  });

  it('asks more for each place and filling than for the one before', () => {
    for (const list of [PLACES.map((p) => p.cost), FILL_IDS.map((id) => FILLINGS[id].cost)])
      for (let i = 1; i < list.length; i++)
        expect(list[i]).toBeGreaterThanOrEqual(list[i - 1] ?? 0);
    expect(FILL_IDS).toHaveLength(28);
  });

  it('gives every regular a gift, a story and lines', () => {
    for (const id of REGULAR_IDS) {
      const who = REGULARS[id];
      expect(who.story, id).toHaveLength(4);
      for (const lines of [who.asks, who.yums, who.nahs])
        expect(lines.length, id).toBeGreaterThan(1);
      expect(who.from).toBeLessThanOrEqual(PLACES.length);
    }
  });
});

describe('a shop', () => {
  it('sells by hand, one tap after another', () => {
    const state = newRun(1);
    const events = run(
      state,
      1,
      Array.from({ length: 4 }, () => ({ act: 'tap', place: 0 })),
    );
    expect(kinds(events)).toContain('sold');
    expect(state.cash).toBeGreaterThan(0);
  });

  it('does not count more taps than fingers can make', () => {
    const state = newRun(1);
    const taps = Array.from({ length: 200 }, (): Input => ({ act: 'tap', place: 0 }));
    expect(kinds(run(state, 0.1, taps)).filter((k) => k === 'tap')).toHaveLength(SHOP.taps);
  });

  it('goes as far as its hands reach, and by itself with three', () => {
    const state = rich();
    expect(kinds(run(state, 30))).not.toContain('sold');
    run(state, 30, [{ act: 'crew', place: 0 }]);
    expect(state.shops[0]?.done).toBeCloseTo(1 / 3);
    expect(income(state)).toBe(0);
    const events = run(state, 30, [
      { act: 'crew', place: 0 },
      { act: 'crew', place: 0 },
    ]);
    expect(kinds(events)).toContain('sold');
    expect(income(state)).toBeGreaterThan(0);
  });

  it('buys what the money allows and doubles at the marks', () => {
    const state = newRun(1);
    state.cash = levelCost(state, 0, 9) * 1.0001;
    const events = run(state, 0.1, [{ act: 'level', place: 0, count: 1000 }]);
    expect(state.shops[0]?.level).toBe(10);
    expect(state.cash).toBeLessThan(1);
    expect(events).toContainEqual({ kind: 'mark', place: 0, level: 10 });
  });

  it('lays a belt only with counters enough', () => {
    const state = rich();
    expect(kinds(run(state, 0.1, [{ act: 'line', place: 0 }]))).toContain('no');
    (state.shops[0] as { level: number }).level = 25;
    expect(kinds(run(state, 0.1, [{ act: 'line', place: 0 }]))).toContain('line');
  });
});

describe('the board', () => {
  const taste = (state: State, ...needs: FillId[]) => {
    const said = run(state, 0.1, [{ act: 'taste', menu: maskOf(needs) }]).find(
      (e) => e.kind === 'tasted',
    );
    return said?.kind === 'tasted' ? said : null;
  };

  it('writes a recipe down once, and every sandwich gets dearer', () => {
    const state = rich();
    const before = onePrice(state, 0, 3);
    const needs = COMBOS[0].needs;
    expect(taste(state, ...needs)?.found).toContain(0);
    expect(state.book).toContain(0);
    expect(onePrice(state, 0, 3)).toBeGreaterThan(before);
    expect(taste(state, ...needs)?.found).toEqual([]);
  });

  it('feels that one filling is missing, and whether it is at hand', () => {
    const state = rich();
    const [i, need] = [...COMBO_MASKS.entries()].find(([, m]) => size(m) >= 3) as [number, number];
    const last = 2 ** Math.floor(Math.log2(need));
    const near = () => {
      const said = run(state, 0.1, [{ act: 'taste', menu: need & ~last }]).find(
        (e) => e.kind === 'tasted',
      );
      return said?.kind === 'tasted' ? said.near : null;
    };
    expect(near()).toBe('have');
    state.book = COMBOS.map((_, n) => n).filter((n) => n !== i);
    state.fills = EVERYTHING & ~last;
    expect(near()).toBe('lack');
    state.book.push(i);
    expect(near()).toBe('no');
  });

  it('takes no filling the player lacks and no bread too full', () => {
    const state = newRun(1);
    expect(taste(state, 'pate')).toBeNull();
    state.fills = EVERYTHING;
    expect(taste(state, 'bo', 'pate', 'dua-leo')).toBeNull();
    expect(taste(state)).toBeNull();
  });

  it('finds a menu at least as good as every single recipe', () => {
    for (const place of PLACES.keys()) {
      const best = good(
        bestFor(
          place,
          EVERYTHING,
          5,
          COMBOS.map((_, i) => i),
        ),
        place,
      );
      for (const mask of COMBO_MASKS) expect(best).toBeGreaterThanOrEqual(good(mask, place) - 1e-9);
    }
  });
});

describe('the regulars', () => {
  it('ask only for what can be made', { timeout: 30_000 }, () => {
    for (const [fills, ups] of [
      [3, 0],
      [0b111111, 0],
      [0b1111111111, 1],
      [EVERYTHING, 3],
    ] as const)
      for (const who of REGULAR_IDS)
        for (const hearts of [0, 2, 4, 7]) {
          const state = newRun(hearts * 31 + fills);
          Object.assign(state, {
            fills,
            ups: { o: ups },
            hearts: { [who]: hearts },
            book: [0, 1, 2],
          });
          const wishes = wishesOf(state, who);
          const mine = FILL_IDS.flatMap((_, i) => (fills & (1 << i) ? [1 << i] : []));
          let ok = false;
          // Adds fillings one by one, looking for any sandwich that grants every wish.
          const look = (mask: number, from: number, left: number) => {
            if (ok) return;
            if (mask && wishes.every((w) => grants(state, w, mask))) {
              ok = true;
              return;
            }
            if (left)
              for (let i = from; i < mine.length && !ok; i++)
                look(mask | (mine[i] as number), i + 1, left - 1);
          };
          look(0, 0, slots(state));
          expect(ok, `${who} at ${hearts} hearts: ${JSON.stringify(wishes)}`).toBe(true);
        }
  });

  it('give a heart when served right, and only money when not', () => {
    const state = rich();
    run(state, GUEST.first + 0.2);
    const { guest } = state;
    if (!guest) throw new Error('nobody came');
    guest.wishes = [{ k: 'has', fill: 'pate' }];
    const wrong = structuredClone(state);
    run(state, 0.1, [{ act: 'serve', guest: guest.id, menu: maskOf(['pate']) }]);
    run(wrong, 0.1, [{ act: 'serve', guest: guest.id, menu: maskOf(['bo']) }]);
    expect([state.hearts[guest.who], wrong.hearts[guest.who]]).toEqual([1, 0]);
    expect(state.cash).toBeGreaterThan(wrong.cash);
    expect(wrong.cash).toBeGreaterThan(1e6);
    expect(state.guest).toBeNull();
  });

  it('leave when nobody serves them, and come again', () => {
    const state = newRun(3);
    const said = kinds(run(state, 400));
    expect(said.filter((k) => k === 'guest').length).toBeGreaterThan(1);
    expect(said).toContain('gone');
  });

  it('stop at the last heart', () => {
    const state = rich();
    state.hearts['ba-tu'] = HEARTS;
    state.guest = { id: 9, who: 'ba-tu', wishes: [], line: 0, left: 9, wait: 9 };
    run(state, 0.1, [{ act: 'serve', guest: 9, menu: 1 }]);
    expect(state.hearts['ba-tu']).toBe(HEARTS);
  });
});

describe('the street', () => {
  it('sends a van worth catching', () => {
    const state = newRun(5);
    expect(kinds(run(state, VAN.first + 0.2))).toContain('van');
    expect(kinds(run(state, 0.1, [{ act: 'van' }]))).toContain('rush');
    expect(state.van).toBe(0);
  });
});

describe('franchising', () => {
  it('starts over with what is learnt, loved and stamped', () => {
    const state = rich();
    Object.assign(state, {
      run: 1e13,
      all: 1e13,
      book: [1, 2],
      hearts: { 'be-na': 4 },
      marks: 2,
      allMarks: 5,
    });
    state.shops.push(newShop(state, 1));
    const marks = marksFor(state);
    expect(marks).toBeGreaterThan(3);
    run(state, 0.1, [{ act: 'franchise' }]);
    expect(state).toMatchObject({
      run: 0,
      fills: 3,
      book: [1, 2],
      hearts: { 'be-na': 4 },
      marks: 2 + marks,
      allMarks: 5 + marks,
    });
    expect(state.shops).toHaveLength(1);
    expect(marksFor(state)).toBe(0);
  });

  it('is refused before the chain is worth a mark', () => {
    const state = rich();
    run(state, 0.1, [{ act: 'franchise' }]);
    expect(state.fills).toBe(EVERYTHING);
  });
});

describe('a run', () => {
  it('pays for the time away, up to a night', () => {
    const state = rich();
    (state.shops[0] as { crew: number }).crew = 3;
    const night = structuredClone(state);
    goneFor(state, 30);
    expect(state.away).toBeNull();
    goneFor(state, 3600);
    expect(state.away?.cash).toBeCloseTo(income(state) * 3600 * 0.3);
    goneFor(night, 1e7);
    expect(night.away?.cash).toBeCloseTo(income(night) * 8 * 3600 * 0.3);
  });

  it('is the same for the browser and the server, whatever the batches', {
    timeout: 60_000,
  }, () => {
    const game = new SandwichGame();
    const start = (): Run<State> => ({ seed: 7, tick: 0, state: game.start(7) });
    const [mine, theirs] = [start(), start()];
    const inputs: [number, Input][] = [];
    let roll = 0;
    const ticks = 6000;
    for (let tick = 0; tick < ticks; tick++) {
      const { state } = mine;
      const now: (Input | null)[] = tick % 6 ? [] : [hands(state)];
      if (tick % 20 === 0) now.push(...decide(state));
      if (tick % 600 === 599) now.push(guess(state));
      if (tick % 200 === 199) now.push(treat(state, () => (roll = (roll + 0.618) % 1)));
      const given = now.filter((input) => input !== null);
      for (const input of given) inputs.push([tick, Input.parse(input)]);
      replay(game, mine, { to: tick + 1, inputs: given.map((input) => [tick, input]) });
    }
    for (let to = 700; theirs.tick < ticks; to += 700) {
      theirs.state = JSON.parse(JSON.stringify(theirs.state));
      replay(game, theirs, { to: Math.min(to, ticks), inputs });
    }
    expect(theirs.state).toEqual(mine.state);
    expect(mine.state.shops.length).toBeGreaterThan(2);
    expect(mine.state.book.length).toBeGreaterThan(1);
    expect(JSON.stringify(mine.state).length).toBeLessThan(5000);
  });
});
