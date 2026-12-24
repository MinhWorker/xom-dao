import { testGame } from '@xomdao/sdk';
import { describe, expect, it } from 'vitest';
import game from '../index.js';
import { CHAPTERS, LEVELS, startOf } from './levels.js';
import { ALONE, DEFT, DONE, type Event, type Goal, GRID, type Input, type State } from './model.js';
import { AHEAD, allLanterns, isOpen, levelAt, newRun, nextHint, pictureOf, step } from './rules.js';
import { COLS, holdOf, misfit, type Pose, ROWS, shadowOf, sizeOf, turnOf } from './shadow.js';
import { meshOf, THINGS, type ThingId } from './things.js';

const act = (state: State, ...inputs: Input[]) => {
  const events: Event[] = [];
  for (const input of inputs) step(state, [input], (e) => events.push(e));
  return events;
};
const put = (item: number, { x, y, ...pose }: Pose): Input => ({
  act: 'place',
  item,
  x: Math.round(x * GRID),
  y: Math.round(y * GRID),
  ...pose,
});
const opened = (level: number) => {
  const state = newRun();
  state.lit.fill(DONE);
  act(state, { act: 'open', level });
  return state;
};

describe('things', () => {
  it.each(Object.keys(THINGS) as ThingId[])('%s is a sound solid of a fair size', (id) => {
    const { at, faces, paint } = meshOf(id);
    expect(at.every(Number.isFinite)).toBe(true);
    expect(Math.max(...faces)).toBeLessThan(at.length / 3);
    expect(paint).toHaveLength(faces.length / 3);
    expect(faces.length / 3).toBeLessThan(1300);
    expect(Math.max(...at.map(Math.abs))).toBeLessThan(2.6);
  });

  it('turns without bending', () => {
    for (const id of ['non', 'am'] as const) {
      const [a, b, c, d, e, f, g, h, i] = turnOf(id, { roll: 0.7, turn: 2 }) as number[];
      const det =
        (a ?? 0) * ((e ?? 0) * (i ?? 0) - (f ?? 0) * (h ?? 0)) -
        (b ?? 0) * ((d ?? 0) * (i ?? 0) - (f ?? 0) * (g ?? 0)) +
        (c ?? 0) * ((d ?? 0) * (h ?? 0) - (e ?? 0) * (g ?? 0));
      expect(det).toBeCloseTo(1);
    }
  });
});

describe('shadows', () => {
  const pose = { x: 0, y: 0, roll: 0, turn: 0, size: 3 };

  it('are round from one side and pointed from another', () => {
    const side = sizeOf(shadowOf([{ thing: 'non', pose }], [0]));
    const top = sizeOf(shadowOf([{ thing: 'non', pose: { ...pose, turn: 6 } }], [0]));
    expect(top).toBeGreaterThan(side * 2.5);
  });

  it('grow near the lamp, and two lamps throw them further apart', () => {
    const wide = (size: number) => {
      const mask = shadowOf([{ thing: 'trung', pose: { ...pose, size } }], [-0.75, 0.75]);
      const on = [...mask.keys()].filter((i) => mask[i]).map((i) => i % COLS);
      return Math.max(...on) - Math.min(...on);
    };
    expect(wide(5)).toBeGreaterThan(wide(3) + 10);
    expect(holdOf({ ...pose, size: 6 }).scale).toBeGreaterThan(1.5);
  });

  it('are off by nothing from themselves and by much from others', () => {
    const buoi = shadowOf([{ thing: 'buoi', pose }], [0]);
    const near = shadowOf([{ thing: 'buoi', pose: { ...pose, x: 0.15 } }], [0]);
    const far = shadowOf([{ thing: 'buoi', pose: { ...pose, x: 0.6 } }], [0]);
    expect(misfit(buoi, buoi)).toBe(0);
    expect(misfit(near, buoi)).toBe(0);
    expect(misfit(far, buoi)).toBeGreaterThan(0.05);
  });
});

describe('levels', () => {
  it('fill the chapters, each with a picture of its own', () => {
    expect(LEVELS).toHaveLength(CHAPTERS.reduce((n, it) => n + it.levels, 0));
    expect(new Set(LEVELS.map((it) => it.id)).size).toBe(LEVELS.length);
  });

  it.each(LEVELS.map((level, i) => [level.id, i, level] as const))(
    '%s starts undone, needs every thing and is done by its goals',
    (_, index, level) => {
      const picture = pictureOf(index);
      // Nothing of the picture is cut off at the wall's edge.
      for (let i = 0; i < picture.length; i++) {
        const [x, y] = [i % COLS, Math.floor(i / COLS)];
        if (x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1) expect(picture[i]).toBe(0);
      }
      const { goals, lamps } = level;
      for (let i = 0; i < goals.length; i++) {
        const without = shadowOf(
          goals.filter((_goal, k) => k !== i),
          lamps,
        );
        expect(misfit(without, picture), goals[i]?.thing).toBeGreaterThan(0.008);
      }
      expect(startOf(level, index)).toEqual(startOf(level, index));
      const state = opened(index);
      expect(state.slots.every((slot) => slot === -1)).toBe(true);
      goals.forEach(({ pose }, i) => {
        expect(state.solved).toBe(false);
        act(state, put(i, pose));
      });
      expect(state.solved).toBe(true);
      expect(state.lit[index]).toBe(DONE | ALONE | DEFT);
    },
  );
});

describe('a run', () => {
  const goal = (level: number, i: number) => (levelAt(level).goals[i] as Goal).pose;

  it('earns lanterns, keeps them and opens more levels', () => {
    const state = newRun();
    expect(isOpen(state, AHEAD)).toBe(false);
    expect(act(state, { act: 'open', level: AHEAD })).toEqual([]);
    act(state, put(0, goal(0, 0)), put(1, goal(0, 1)));
    expect(allLanterns(state)).toBe(3);
    expect(isOpen(state, AHEAD)).toBe(true);
    expect(act(state, put(0, goal(0, 1)))).toEqual([]);
    act(state, { act: 'reset' });
    expect(state).toMatchObject({ takes: 0, solved: false });
    expect(allLanterns(state)).toBe(3);
  });

  it('counts a thing as taken up once, however long it is turned', () => {
    const state = newRun();
    const pose = state.poses[0] as Pose;
    act(state, put(0, pose), put(0, { ...pose, roll: 3 }), put(0, { ...pose, roll: 4 }));
    expect(state.takes).toBe(1);
    act(state, put(1, state.poses[1] as Pose), put(0, pose));
    expect(state.takes).toBe(3);
  });

  it('lets a thing slip into its place, or into that of its like', () => {
    const level = LEVELS.findIndex((it) => it.id === 'tho');
    const state = opened(level);
    const near = goal(level, 1);
    expect(act(state, put(1, { ...near, x: near.x + 0.3 }))).toMatchObject([{ fits: true }]);
    expect(state.poses[1]).toEqual(near);
    // Both ears are sandals: the other one goes left just as well, but not on top of the first.
    act(state, put(2, near));
    expect(state.slots).toEqual([-1, 1, -1]);
  });

  it('refuses to turn a thing where that is not to be learnt yet', () => {
    const state = newRun();
    const pose = state.poses[0] as Pose;
    act(state, put(0, { ...pose, turn: 3, size: 0 }));
    expect(state.poses[0]).toMatchObject({ turn: pose.turn, size: pose.size });
  });

  it('is done by hints alone, for one lantern', () => {
    for (const level of [0, 20, 39]) {
      const state = opened(level);
      state.lit[level] = 0;
      for (let n = 0; n < 10 && !state.solved; n++) {
        expect(nextHint(state)).not.toBeNull();
        act(state, { act: 'hint' });
      }
      expect(state.solved).toBe(true);
      expect(state.lit[level]).toBe(DONE);
    }
  });

  it('is played on the server, in good time', () => {
    const host = testGame(game.game, ['a']);
    const inputs = Array.from({ length: 60 }, (_, i) => [
      i,
      { act: 'place', item: i % 2, x: i, y: 5, roll: i % 24, turn: 0, size: 3 },
    ]);
    const before = performance.now();
    host.send('a', 'play', { from: 0, to: 60, inputs });
    expect(performance.now() - before).toBeLessThan(1000);
    expect(host.view('a')).toMatchObject({ tick: 60, state: { takes: 60 } });
  });
});
