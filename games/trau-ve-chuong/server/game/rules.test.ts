import { describe, expect, it } from 'vitest';
import { HerdGame } from './HerdGame.js';
import { type Dir, explore, herdOf, MOST_POSITIONS, penned, solve, swipe } from './herd.js';
import { readLevel, writeLevel } from './levels.js';
import { ALL, type Event, type Input, OPEN, PLACES, type State } from './model.js';
import { after, bellsFor, isOpen, levelAt, newRun, nextOf, slack, step, total } from './rules.js';

const play = (state: State, ...inputs: Input[]) => {
  const events: Event[] = [];
  step(state, inputs, (e) => events.push(e));
  return events;
};
const drive = (state: State, way: Iterable<Dir>) =>
  play(state, ...[...way].map((dir): Input => ({ act: 'swipe', dir })));

/** Where all are after some swipes, on a field written like a level. */
const run = (written: string, way: string) => {
  const field = readLevel(`${written} `);
  return after(field, way);
};

describe('a swipe', () => {
  it('slides buffaloes until something stands in the way', () => {
    expect(run('..... T0000', 'R').beasts).toEqual([4]);
    expect(run('..#.. T0000', 'R').beasts).toEqual([1]);
    expect(run('...o. T0000', 'R').beasts).toEqual([2]);
    expect(run('..... T0000,T2000', 'R').beasts).toEqual([3, 4]);
    expect(run('..... T0000,T2000', 'L').beasts).toEqual([0, 1]);
  });

  it('moves a calf one step', () => {
    expect(run('..... N0000', 'RR').beasts).toEqual([2]);
    // A buffalo behind it catches up.
    expect(run('..... N1000,T0000', 'R').beasts).toEqual([2, 1]);
  });

  it('stops a beast at the hay, which it eats', () => {
    const herd = run('...h. T0000', 'R');
    expect(herd).toEqual({ beasts: [2], ducks: [], hay: [] });
    expect(run('...h. T0000', 'RR').beasts).toEqual([4]);
    // Right beside it there is a meal too, and that is a move.
    const field = readLevel('.h T0000 ');
    expect(swipe(field, herdOf(field), 'R')).toMatchObject({ moved: true, herd: { hay: [] } });
  });

  it('holds a beast in a ditch until the next swipe', () => {
    expect(run('..~.. T0000', 'R').beasts).toEqual([2]);
    expect(run('..~.. T0000', 'RR').beasts).toEqual([4]);
  });

  it('moves a stubborn one only when a buffalo rams it with a run-up', () => {
    expect(run('..... L1000', 'R').beasts).toEqual([1]);
    expect(run('..... T0000,L1000', 'R').beasts).toEqual([0, 1]);
    expect(run('..... T0000,L2000', 'R').beasts).toEqual([1, 4]);
    expect(run('..... N0000,L2000', 'RR').beasts).toEqual([1, 2]);
    // One passes the blow on to the next.
    expect(run('....... T0000,L2000,L4000', 'R').beasts).toEqual([1, 3, 6]);
    expect(run('....... T0000,L2000,L3000', 'R').beasts).toEqual([1, 2, 3]);
  });

  it('sends the ducks the other way, once the herd stands', () => {
    expect(run('...v. T0000', 'R')).toEqual({ beasts: [2], ducks: [3], hay: [] });
    expect(run('.v... T3000', 'R')).toEqual({ beasts: [4], ducks: [0], hay: [] });
    expect(run('.~.v. T4000', 'R').ducks).toEqual([0]);
    expect(run('h..v. T4000', 'R')).toMatchObject({ ducks: [1], hay: [0] });
  });

  it('is no move when nothing changes', () => {
    const field = readLevel('.. T1000 ');
    expect(swipe(field, herdOf(field), 'R').moved).toBe(false);
    expect(swipe(field, herdOf(field), 'L').moved).toBe(true);
  });
});

describe('levels', () => {
  it('are twelve to a place, all different', () => {
    for (const [place] of PLACES.entries())
      expect(ALL.filter((l) => l.place === place)).toHaveLength(12);
    expect(new Set(ALL.map((l) => l.written)).size).toBe(ALL.length);
  });

  it.each(ALL.map((l, i) => [i, l] as const))('level %i has the par it says', (i, { written }) => {
    const level = levelAt(i);
    expect(writeLevel(level, level.way)).toBe(written);
    expect(penned(level, after(level, level.way.join('')))).toBe(true);
    expect(solve(level, herdOf(level))).toHaveLength(level.par);
    // A hint can always look at every position there is.
    expect(explore(level, herdOf(level), MOST_POSITIONS).length).toBeLessThan(MOST_POSITIONS);
    const pens = level.beasts.map((b) => b.pen);
    expect(new Set(pens).size).toBe(pens.length);
    for (const pen of pens) expect(level.ground[pen]).toBe('mud');
  });

  it('bring in each new thing in its own place', () => {
    const has = (place: number, test: (l: ReturnType<typeof levelAt>) => boolean) =>
      ALL.some((l, i) => l.place === place && test(levelAt(i)));
    const news = [
      (l: ReturnType<typeof levelAt>) => l.beasts.some((b) => b.kind === 'nghe'),
      (l: ReturnType<typeof levelAt>) => l.hay.length > 0,
      (l: ReturnType<typeof levelAt>) => l.ground.includes('ditch'),
      (l: ReturnType<typeof levelAt>) => l.beasts.some((b) => b.kind === 'li'),
      (l: ReturnType<typeof levelAt>) => l.ducks.length > 0,
    ];
    news.forEach((test, n) => {
      for (let place = 0; place <= n; place++) expect(has(place, test)).toBe(false);
      expect(test(levelAt((n + 1) * 12))).toBe(true);
    });
  });
});

describe('a run', () => {
  it('ends a level when all are home, for three bells at par', () => {
    const state = newRun();
    const events = drive(state, levelAt(0).way);
    expect(events.at(-1)).toEqual({ kind: 'done', bells: 3, before: 0 });
    expect(state.done).toBe(true);
    expect(drive(state, ['U'])).toEqual([]);
    expect(new HerdGame().score(state)).toBe(3);
    expect(nextOf(state.bells, 0)).toBe(1);
  });

  it('counts no swipe that moves nothing, nor one taken back', () => {
    const state = newRun();
    drive(state, ['L']);
    drive(state, ['L']);
    expect(state.moves).toBe('L');
    const { herd } = structuredClone(state);
    drive(state, ['U']);
    play(state, { act: 'undo' });
    expect(state).toMatchObject({ moves: 'L', herd });
    play(state, { act: 'undo' }, { act: 'undo' });
    expect(state).toMatchObject({ moves: '', herd: herdOf(levelAt(0)) });
  });

  it('gives fewer bells for more swipes and for hints, but one at least', () => {
    expect(bellsFor(6, 6, 0)).toBe(3);
    expect(bellsFor(6, slack(6), 0)).toBe(2);
    expect(bellsFor(6, slack(6) + 1, 0)).toBe(1);
    expect(bellsFor(6, 6, 1)).toBe(2);
    expect(bellsFor(6, 60, 9)).toBe(1);
    const state = newRun();
    play(state, { act: 'hint' });
    drive(state, ['L']);
    // Beginning again does not give a hint back.
    play(state, { act: 'again' });
    drive(state, levelAt(0).way);
    expect(state.bells[0]).toBe(2);
    play(state, { act: 'again' });
    drive(state, levelAt(0).way);
    expect(state.bells[0]).toBe(3);
  });

  it('opens only a few levels ahead', () => {
    const state = newRun();
    expect(ALL.filter((_, i) => isOpen(state.bells, i))).toHaveLength(OPEN);
    expect(play(state, { act: 'open', level: OPEN })).toEqual([]);
    state.bells[1] = 3;
    expect(play(state, { act: 'open', level: OPEN })).toEqual([{ kind: 'open' }]);
    state.bells.fill(1);
    expect(nextOf(state.bells, 4)).toBe(-1);
  });

  it('gives a save from before a level was added the new one unsolved', () => {
    const state = newRun();
    state.bells = [3, 2];
    new HerdGame().resume(state);
    expect(state.bells).toHaveLength(ALL.length);
    expect(total(state.bells)).toBe(5);
  });
});
