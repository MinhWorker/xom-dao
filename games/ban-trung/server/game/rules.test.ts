import { replay } from '@xomdao/solo';
import { describe, expect, it } from 'vitest';
import server from '../index.js';
import { EggGame } from './EggGame.js';
import {
  type Cell,
  CLOCK,
  COLS,
  CRACKER,
  cellOf,
  EMPTY,
  type Event,
  type Input,
  LINE_Y,
  ROW_H,
  type State,
  WIDTH,
} from './model.js';
import { choose } from './player.js';
import { comboOf, eggsOf, fallOf, foresee, kindsAt, newRun, speedAt, step } from './rules.js';

/** A box with only these eggs: `.` is empty, a digit is a kind. Row numbers end at 0. */
function box(...lines: string[]): State {
  const rows = lines.map((line) =>
    Array.from({ length: COLS }, (_, i): Cell => {
      const c = line[i] ?? '.';
      return c === '.' ? EMPTY : Number(c);
    }),
  );
  return { ...newRun(1), rows, top: lines.length - 1, y: 0.4, held: 100000 };
}

/** Fires and runs until the shot has landed. */
function fire(state: State, aim: number, loaded = 0): Event[] {
  const events: Event[] = [];
  state.loaded = loaded;
  step(state, [{ act: 'fire', aim }], (e) => events.push(e));
  for (let i = 0; i < 300 && state.shot; i++) step(state, [], (e) => events.push(e));
  return events;
}
const of = <K extends Event['kind']>(events: Event[], kind: K) =>
  events.find((e): e is Extract<Event, { kind: K }> => e.kind === kind);

const FULL = '1'.repeat(COLS);

describe('a shot', () => {
  it('takes down three of a kind, and what hung from them', () => {
    const state = box('1111112211111', '......2......', '......3......', '......3......');
    // Straight up it meets the lower 3.
    const events = fire(state, 0, 3);
    expect(of(events, 'pop')?.eggs).toHaveLength(3);
    expect(of(events, 'fall')).toBeUndefined();
    const next = fire(state, 0, 2);
    expect(of(next, 'pop')?.eggs).toHaveLength(4);
    expect(state.rows).toHaveLength(1);
  });

  it('drops the eggs nothing holds up', () => {
    const hanging = () => box('1....22.....1', '.....33......', '.....4.......');
    const aim = Array.from({ length: 150 }, (_, i) => (i - 75) * 100).find((a) => {
      const state = hanging();
      return of(fire(state, a, 2), 'pop');
    });
    const state = hanging();
    const events = fire(state, aim ?? 0, 2);
    expect(of(events, 'fall')?.eggs.map((e) => e.cell)).toEqual([3, 3, 4]);
    expect(eggsOf(state)).toHaveLength(2);
  });

  it('stays when it makes no three, and ends the streak', () => {
    const state = box(FULL);
    state.streak = 4;
    const events = fire(state, 0, 2);
    expect(of(events, 'land')).toMatchObject({ row: -1, cell: 2 });
    expect(state.streak).toBe(0);
    expect(eggsOf(state)).toHaveLength(COLS + 1);
  });

  it('bounces off the sides and never leaves the box', () => {
    const state = box(FULL);
    const events = fire(state, 7000, 2);
    expect(of(events, 'bounce')).toBeDefined();
    const land = of(events, 'land');
    expect(land?.x).toBeGreaterThanOrEqual(0.5);
    expect(land?.x).toBeLessThanOrEqual(WIDTH - 0.5);
  });

  it('lands where the aiming line said', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const state = { ...newRun(seed), held: 100000 };
      for (let aim = -7500; aim <= 7500; aim += 500) {
        const copy = structuredClone(state);
        const { spot } = foresee(copy, aim);
        expect(of(fire(copy, aim), 'land')).toMatchObject(spot);
      }
    }
  });

  it('cannot be fired twice at once', () => {
    const state = box(FULL);
    const events: Event[] = [];
    const shot: Input = { act: 'fire', aim: 0 };
    step(state, [shot, shot], (e) => events.push(e));
    expect(events.filter((e) => e.kind === 'fire')).toHaveLength(1);
  });
});

describe('stickers', () => {
  it('a firecracker takes its neighbours along', () => {
    const state = box(FULL, '.....322.....', '......2......');
    const cells = state.rows[1] as Cell[];
    cells[6] = cellOf(2, CRACKER);
    const events = fire(state, 0, 2);
    expect(of(events, 'blast')).toBeDefined();
    const kinds = of(events, 'pop')?.eggs.map((e) => e.cell);
    expect(kinds).toContain(1);
    expect(kinds).toContain(3);
  });

  it('a clock holds the box still for a while', () => {
    const state = box(FULL, '.....222.....');
    state.held = 0;
    state.rows[1] = (state.rows[1] as Cell[]).map((c) => (c === 2 ? cellOf(2, CLOCK) : c));
    const events = fire(state, 0, 2);
    expect(of(events, 'hold')).toBeDefined();
    expect(fallOf(state)).toBe(0);
  });
});

describe('a run', () => {
  it('ends when an egg passes the line', () => {
    const state = newRun(3);
    let ticks = 0;
    while (!state.over && ticks++ < 200000) step(state, [], () => {});
    expect(state.over).toBe(true);
    expect(state.y + (state.rows.length - 1) * ROW_H).toBeGreaterThan(LINE_Y);
  });

  it('brings the same rows and eggs of a seed to everyone, however they shoot', () => {
    /** The rows that came in at level 1, and the first eggs of the gun, shooting every `every` ticks. */
    const played = (every: number) => {
      const state = newRun(77);
      const rows = new Map(state.rows.map((row, i) => [state.top - i, row.join()]));
      for (let tick = 0; state.level === 1 && !state.over && tick < 20000; tick++) {
        const input = tick % every === 0 ? choose(state, 900) : null;
        step(state, input ? [input] : [], () => {});
        if (state.level === 1) rows.set(state.top, state.fresh.join());
      }
      return rows;
    };
    const quick = played(50);
    const slow = played(400);
    const both = [...quick.keys()].filter((row) => slow.has(row));
    expect(both.length).toBeGreaterThan(6);
    for (const row of both) expect(quick.get(row)).toBe(slow.get(row));
    expect(newRun(77).rows).not.toEqual(newRun(78).rows);
  });

  it('goes on from a run saved by version 1', () => {
    const { seed, drawn, fresh, ...rest } = newRun(5);
    const old = { ...rest, rng: 123 };
    const game = new EggGame();
    const state = game.upgrade(structuredClone(old), 1) as State;
    expect(state.rows).toEqual(rest.rows);
    for (let i = 0; i < 3000 && !state.over; i++) step(state, [], () => {});
    expect(state.top).toBeGreaterThan(rest.top);
    expect(game.upgrade(old, 0)).toBeNull();
  });

  it('gets faster and more varied', () => {
    expect(speedAt(9)).toBeGreaterThan(speedAt(1));
    expect(kindsAt(1)).toBe(4);
    expect(kindsAt(50)).toBe(8);
    expect([0, 3, 6, 99].map(comboOf)).toEqual([1, 2, 3, 5]);
  });

  it('replays to the same state through JSON, tick by tick or at once', () => {
    const game = new EggGame();
    const live = { seed: 11, tick: 0, state: game.start(11) };
    const log: [number, Input][] = [];
    while (live.tick < 3000 && !live.state.over) {
      const input = live.tick % 40 === 0 ? choose(live.state, 600) : null;
      if (input) log.push([live.tick, input]);
      replay(game, live, { to: live.tick + 1, inputs: input ? [[live.tick, input]] : [] });
      if (live.tick % 500 === 0) live.state = JSON.parse(JSON.stringify(live.state)) as State;
    }
    const again = { seed: 11, tick: 0, state: game.start(11) };
    replay(game, again, { to: live.tick, inputs: log });
    expect(again.state).toEqual(live.state);
    expect(live.state.score).toBeGreaterThan(0);
    expect(server.manifest.maxPlayers).toBe(1);
  });
});
