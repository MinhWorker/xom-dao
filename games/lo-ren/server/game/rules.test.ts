import { describe, expect, it } from 'vitest';
import { ALLOYS, BATH, BEASTS, CHARMS, GRIPS, HEROES, levelAt, METALS, ROWS } from './content.js';
import { alloysIn, fromOf, nameOf, statsOf, steady } from './craft.js';
import { ForgeGame } from './ForgeGame.js';
import { fight } from './fight.js';
import { BATHS, type Event, type Input, type Mix, STEPS, type State } from './model.js';
import { work } from './player.js';
import { canForge, FINE_MARK, meets, newRun, step, total } from './rules.js';

const IRON: Mix = { metals: ['sat', 'sat', 'than'], grip: 'tre', charm: null, bath: 'nuoc' };

const play = (state: State, ...inputs: Input[]) => {
  const events: Event[] = [];
  step(state, inputs, (e) => events.push(e));
  return events;
};

/** Works the weapon to its end; returns the ticks it took. */
function make(state: State, hand = work) {
  let ticks = 0;
  while (state.job && ticks < 20_000) {
    const input = hand(state.job);
    play(state, ...(input ? [input] : []));
    ticks++;
  }
  return ticks;
}

function pots(level: number, slots: number) {
  const ids = METALS.filter((m) => m.from <= level).map((m) => m.id);
  const all: string[][] = [];
  const grow = (pot: string[], from: number) => {
    if (pot.length >= 3) all.push(pot);
    if (pot.length < slots)
      for (let i = from; i < ids.length; i++) grow([...pot, ids[i] as string], i);
  };
  grow([], 0);
  return all;
}

describe('content', () => {
  it('knows every id it names', () => {
    for (const row of ROWS) {
      expect(BEASTS[row.beast]).toBeDefined();
      for (const [id] of row.loot) expect(nameOf(id), id).not.toBe('');
      if (row.wish.is === 'metal') expect(nameOf(row.wish.id)).not.toBe('');
    }
    for (const a of ALLOYS) for (const id of a.of) expect(nameOf(id), id).not.toBe('');
    const ids = [...METALS, ...GRIPS, ...CHARMS].map((w) => w.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('gives every level a weapon that wins and pleases, for a good hand', () => {
    ROWS.forEach((row, n) => {
      const { kind } = HEROES[row.hero];
      const slots = n < 11 ? 3 : 4;
      const good = pots(n, slots).some((metals) =>
        GRIPS.some(
          (g) =>
            g.from <= n &&
            [null, ...CHARMS.filter((c) => c.from <= n).map((c) => c.id)].some((charm) =>
              BATHS.some((bath) => {
                if (BATH[bath].from > n) return false;
                const mix: Mix = { metals, grip: g.id, charm, bath };
                const stats = statsOf(kind, mix, steady(0.85));
                return meets(row.wish, mix, stats) && fight(n, kind, stats).won;
              }),
            ),
        ),
      );
      expect(good, `level ${n + 1}`).toBe(true);
    });
  });

  it('goes on past the last level, always harder', () => {
    const sum = (n: number) => levelAt(n).health * levelAt(n).hit;
    expect(sum(30 + 24)).toBeGreaterThan(sum(30 + 12));
    expect(sum(30 + 12)).toBeGreaterThan(sum(30));
  });
});

describe('craft', () => {
  it('finds alloys in the pot, two at most', () => {
    expect(alloysIn(['sat', 'than', 'sat']).map((a) => a.id)).toEqual(['thep']);
    expect(alloysIn(['sat', 'than'])).toEqual([]);
    expect(alloysIn(['sat', 'sat', 'than', 'dong', 'thiec'])).toHaveLength(2);
    expect(alloysIn(['sat', 'sat', 'than', 'cat-den', 'bac'])).toHaveLength(2);
  });

  it('makes better weapons of better work', () => {
    const [bad, fine] = [0.4, 1].map((q) => statsOf('kiem', IRON, steady(q)));
    expect(fine?.sharp).toBeGreaterThan(bad?.sharp ?? 0);
    expect(fine?.tough).toBeGreaterThan(bad?.tough ?? 0);
    expect(fine?.weight).toBe(bad?.weight);
  });
});

describe('the run', () => {
  it('forges, fights and is paid', () => {
    const state = newRun(1);
    play(state, { act: 'forge', mix: IRON });
    expect(state.stock.than).toBe(2);
    const ticks = make(state);
    expect(ticks / 60).toBeLessThan(60);
    expect(state.weapon?.quality).toBeGreaterThan(0.9);
    expect(state.alloys).toEqual(['thep']);
    const coins = state.coins;
    play(state, { act: 'fight' });
    expect(state.fight?.won).toBe(true);
    expect(state.coins).toBeGreaterThan(coins);
    expect(total(state)).toBe(3);
    play(state, { act: 'home' });
    expect(state.level).toBe(1);
    expect(state.weapon).toBeNull();
    expect(state.wall).toHaveLength(1);
  });

  it('gives a steady hand the seal of craft with every pot and kind', () => {
    for (const m of METALS)
      for (const level of [0, 1, 2]) {
        const state = newRun(1);
        state.level = level;
        state.seals = Array(level).fill(1);
        state.stock = { [m.id]: 3 };
        play(state, { act: 'forge', mix: { ...IRON, metals: [m.id, m.id, m.id] } });
        make(state);
        expect(state.weapon?.quality, m.id).toBeGreaterThan(FINE_MARK);
      }
  });

  it('marks careless work down', () => {
    const state = newRun(1);
    play(state, { act: 'forge', mix: IRON });
    // Full blows at random, cold or hot, and one spot of the stone.
    let n = 0;
    make(state, (job) => {
      if (job.rest > 0) return null;
      n++;
      if (job.step === 'melt') return job.on ? null : { act: 'hold', on: true };
      if (job.step === 'shape')
        return n % 700 === 0
          ? { act: 'done' }
          : n % 20
            ? null
            : { act: 'hit', x: (n * 37) % 1000, p: 100 };
      if (job.step === 'quench') return job.on ? null : { act: 'hold', on: true };
      return n % 2 ? { act: 'done' } : { act: 'grind', x: (n >> 3) % 1000 };
    });
    expect(state.weapon?.quality).toBeLessThan(0.65);
  });

  it('pays less for the same level again and brings nothing new', () => {
    const state = newRun(1);
    for (let i = 0; i < 2; i++) {
      play(state, { act: 'level', n: 0 }, { act: 'forge', mix: IRON });
      make(state);
      play(state, { act: 'fight' });
      if (i === 1) {
        expect(state.spoils?.scales).toBe(0);
        expect(state.spoils?.loot).toEqual([]);
      }
      play(state, { act: 'home' });
    }
    expect(state.seals).toHaveLength(1);
  });

  it('refuses what is not there', () => {
    const state = newRun(1);
    expect(canForge(state, { ...IRON, metals: ['dong', 'sat', 'sat'] })).toBe(false);
    expect(canForge(state, { ...IRON, metals: ['tre', 'sat', 'sat'] })).toBe(false);
    expect(canForge(state, { ...IRON, bath: 'ruou' })).toBe(false);
    play(state, { act: 'buy', id: 'xich-dong' }, { act: 'level', n: 5 }, { act: 'fight' });
    expect(state.stock['xich-dong']).toBeUndefined();
    expect(state.level).toBe(0);
    expect(fromOf('nothing')).toBeGreaterThan(1e9);
  });

  it('lets the apprentice do any step', () => {
    const state = newRun(1);
    state.tools.phu = 1;
    play(state, { act: 'forge', mix: IRON });
    make(state, (job) => (job.rest ? null : { act: 'helper' }));
    expect(state.weapon?.marks).toEqual(STEPS.map(() => 0.6));
  });

  it('keeps its state small and plain', () => {
    const game = new ForgeGame();
    const state = game.start(1);
    play(state, { act: 'forge', mix: IRON });
    make(state);
    play(state, { act: 'fight' });
    state.seals = Array(300).fill(7);
    const text = JSON.stringify(state);
    expect(text.length).toBeLessThan(8000);
    expect(JSON.parse(text)).toEqual(state);
  });
});
