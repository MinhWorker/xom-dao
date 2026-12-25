import { describe, expect, it } from 'vitest';
import { readLevel } from './levels.js';
import { ALL, type Event, type Input, OPEN, PLACES, type State } from './model.js';
import { PuppyGame } from './PuppyGame.js';
import {
  after,
  bonesFor,
  isOpen,
  levelAt,
  newRun,
  nextOf,
  pushesIn,
  slack,
  step,
  total,
} from './rules.js';
import {
  allFound,
  type Dir,
  gatesOpen,
  MOST_POSITIONS,
  move,
  pushesOf,
  SUNK,
  search,
  solve,
  walkTo,
  yardOf,
} from './yard.js';

const play = (state: State, ...inputs: Input[]) => {
  const events: Event[] = [];
  step(state, inputs, (e) => events.push(e));
  return events;
};
const walk = (state: State, way: Iterable<Dir>) =>
  play(state, ...[...way].map((dir): Input => ({ act: 'step', dir })));
/** Solves the open level the best way. */
const finish = (state: State) => walk(state, solve(levelAt(state.level), state.yard) as Dir[]);

const run = (map: string, way: string) => after(readLevel(map), way);

describe('a step', () => {
  it('goes where nothing stands, and pushes one box', () => {
    expect(run('k..', 'RR').kid).toBe(2);
    expect(run('k#.', 'R').kid).toBe(0);
    expect(run('k~.', 'R').kid).toBe(0);
    expect(run('kb..', 'R')).toMatchObject({ kid: 1, boxes: [2] });
    expect(run('kbb.', 'R')).toMatchObject({ kid: 0, boxes: [1, 2] });
    const field = readLevel('kb#');
    expect(move(field, yardOf(field), 'R')).toMatchObject({ moved: false, stuck: 0 });
  });

  it('never leaves its row', () => {
    expect(run('..k/...', 'R').kid).toBe(2);
    expect(run('.../k..', 'L').kid).toBe(3);
  });

  it('fills water with a box, which can then be walked over', () => {
    const yard = run('kb~.', 'RRR');
    expect(yard).toEqual({ kid: 3, boxes: [SUNK], filled: [2], found: [] });
    // A second box goes over the first.
    expect(run('kbb~~', 'R').kid).toBe(0);
    expect(run('.b~b./.k...', 'LURRR')).toMatchObject({ filled: [2], kid: 3, boxes: [SUNK, 4] });
  });

  it('rolls a barrel until something stops it', () => {
    expect(run('ko...', 'R')).toMatchObject({ kid: 1, boxes: [4] });
    expect(run('ko..#', 'R').boxes).toEqual([3]);
    expect(run('ko..b', 'R').boxes).toEqual([3, 4]);
    expect(run('ko..p', 'R').boxes).toEqual([3]);
    expect(run('ko.~.', 'R')).toMatchObject({ boxes: [SUNK], filled: [3] });
  });

  it('opens the gates while every plate has a box on it', () => {
    const field = readLevel('kb_=p');
    expect(gatesOpen(field, yardOf(field))).toBe(false);
    expect(run('.=./kb_', 'URR').kid).toBe(0);
    expect(run('.=./kb_', 'RUL').kid).toBe(1 - 1);
    expect(run('..=./kb_.', 'RUR').kid).toBe(2);
    expect(run('.b=./.k__', 'LURR').kid).toBe(0);
  });

  it('finds puppies, which boxes never run over', () => {
    const field = readLevel('kbp');
    expect(move(field, yardOf(field), 'R').moved).toBe(false);
    expect(run('kp.p', 'RRR').found).toEqual([0, 1]);
    // Once found it is out of the way.
    expect(run('kpb.', 'RR')).toMatchObject({ kid: 2, boxes: [3] });
  });
});

describe('a walk', () => {
  it('goes round what is in the way', () => {
    const field = readLevel('kb./...');
    expect(walkTo(field, yardOf(field), 2)).toHaveLength(4);
    expect(walkTo(field, yardOf(field), 1)).toBeNull();
    expect(walkTo(field, yardOf(field), 0)).toEqual([]);
  });
});

describe('levels', () => {
  it('are twelve to a place, all different', () => {
    for (const [place] of PLACES.entries())
      expect(ALL.filter((l) => l.place === place)).toHaveLength(12);
    expect(new Set(ALL.map((l) => l.written)).size).toBe(ALL.length);
  });

  it.each(ALL.map((_, i) => [i] as const))('level %i has the par it says', (i) => {
    const level = levelAt(i);
    const { way, count } = search(level, yardOf(level), MOST_POSITIONS, true);
    expect(pushesOf(level, way ?? [])).toBe(level.par);
    expect(allFound(level, after(level, (way ?? []).join('')))).toBe(true);
    // A hint can always look at every position there is.
    expect(count).toBeLessThan(MOST_POSITIONS);
    expect(level.ground).toHaveLength(level.width * level.height);
    expect(level.start).toBeGreaterThanOrEqual(0);
  });

  it('bring in each new thing in its own place', () => {
    const first = (test: (l: ReturnType<typeof levelAt>) => boolean) =>
      ALL.findIndex((_, i) => test(levelAt(i)));
    expect(first((l) => l.ground.includes('water'))).toBe(12);
    expect(first((l) => l.ground.includes('gate'))).toBe(24);
    expect(first((l) => l.boxes.some((b) => b.kind === 'barrel'))).toBe(36);
    expect(first((l) => l.pups.length > 1)).toBe(48);
  });
});

describe('a run', () => {
  it('ends a level at the last puppy, for three bones at par', () => {
    const state = newRun();
    expect(finish(state).at(-1)).toEqual({ kind: 'done', bones: 3, before: 0 });
    expect(state.done).toBe(true);
    expect(walk(state, ['U'])).toEqual([]);
    expect(play(state, { act: 'walk', to: levelAt(0).start })).toEqual([]);
    expect(new PuppyGame().score(state)).toBe(3);
    expect(nextOf(state.bones, 0)).toBe(1);
  });

  it('takes back a push together with the steps since', () => {
    for (const index of [0, 13, 27, 40, 50]) {
      const state = newRun();
      state.bones.fill(1);
      play(state, { act: 'open', level: index });
      const way = solve(levelAt(index), state.yard) as Dir[];
      let last = structuredClone(state.yard);
      for (const dir of way.slice(0, -1)) {
        const before = structuredClone(state.yard);
        walk(state, [dir]);
        if (/[A-Z]$/.test(state.moves)) last = before;
      }
      play(state, { act: 'undo' });
      expect(state.yard).toEqual(last);
      while (state.moves) play(state, { act: 'undo' });
      expect(state.yard).toEqual(yardOf(levelAt(index)));
    }
  });

  it('counts pushes, not steps', () => {
    expect(pushesIn('rRRdlU')).toBe(3);
  });

  it('gives fewer bones for more pushes and for hints, but one at least', () => {
    expect(bonesFor(6, 6, 0)).toBe(3);
    expect(bonesFor(6, slack(6), 0)).toBe(2);
    expect(bonesFor(6, slack(6) + 1, 0)).toBe(1);
    expect(bonesFor(6, 6, 1)).toBe(2);
    expect(bonesFor(6, 60, 9)).toBe(1);
    const state = newRun();
    play(state, { act: 'hint' });
    walk(state, (solve(levelAt(0), state.yard) as Dir[]).slice(0, 1));
    // Beginning again does not give a hint back.
    play(state, { act: 'again' });
    finish(state);
    expect(state.bones[0]).toBe(2);
    play(state, { act: 'again' });
    finish(state);
    expect(state.bones[0]).toBe(3);
  });

  it('opens only a few levels ahead', () => {
    const state = newRun();
    expect(ALL.filter((_, i) => isOpen(state.bones, i))).toHaveLength(OPEN);
    expect(play(state, { act: 'open', level: OPEN })).toEqual([]);
    state.bones[1] = 3;
    expect(play(state, { act: 'open', level: OPEN })).toEqual([{ kind: 'open' }]);
    state.bones.fill(1);
    expect(nextOf(state.bones, 4)).toBe(-1);
  });

  it('gives a save from before a level was added the new one unsolved', () => {
    const state = newRun();
    state.bones = [3, 2];
    new PuppyGame().resume(state);
    expect(state.bones).toHaveLength(ALL.length);
    expect(total(state.bones)).toBe(5);
  });
});
