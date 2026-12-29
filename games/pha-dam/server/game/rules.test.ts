import { testGame } from '@xomdao/sdk';
import { MAX_BATCH_TICKS, replay } from '@xomdao/solo';
import { describe, expect, it } from 'vitest';
import server from '../index.js';
import { readLevel } from './levels.js';
import { ALL, type Event, type Input, SEALS, type State } from './model.js';
import {
  begin,
  canTrick,
  isOpen,
  levelAt,
  newRun,
  nextOf,
  ratsLeft,
  stageLevel,
  step,
  total,
} from './rules.js';
import { SlingGame } from './SlingGame.js';

const none = () => {};

function at(written: string): State {
  const level = readLevel(written);
  stageLevel(level);
  const state = newRun();
  begin(state, -1, level);
  return state;
}

/** Plays `ticks` ticks with these inputs before some of them; what happened. */
function play(state: State, ticks: number, inputs: Record<number, Input> = {}): Event[] {
  const events: Event[] = [];
  for (let t = 0; t < ticks; t++) {
    const input = inputs[t];
    step(state, input ? [input] : [], (e) => events.push(e));
  }
  return events;
}
const shoot = (x: number, y: number): Input => ({ act: 'shoot', x, y });
const trick: Input = { act: 'trick' };

describe('levels', () => {
  it('can all be won by the way they keep, with the jar broken', () => {
    ALL.forEach(({ way, par }, i) => {
      const state = newRun();
      begin(state, i);
      for (const [x, y, t] of way) {
        play(state, 1, { 0: shoot(x, y) });
        for (let k = 1; k < 1500 && state.phase === 'fly'; k++)
          step(state, k === t ? [trick] : [], none);
        for (
          let k = 0;
          k < 400 && state.phase === 'aim' && state.bodies.some((b) => !b.asleep);
          k++
        )
          step(state, [], none);
      }
      expect(state.phase, `level ${i + 1}`).toBe('won');
      expect((state.seals[i] ?? 0) & (SEALS.rats | SEALS.jar), `level ${i + 1}`).toBe(5);
      expect(par, `level ${i + 1}`).toBeLessThanOrEqual(levelAt(i).fruits.length);
    });
  });

  it('have a jar each, and keep their state small', () => {
    ALL.forEach((_, i) => {
      const { bodies } = levelAt(i);
      expect(bodies.filter((b) => b.kind === 'g')).toHaveLength(1);
      const state = newRun();
      begin(state, i);
      play(state, 60, { 0: shoot(-126, -30) });
      expect(JSON.stringify(state).length).toBeLessThan(40_000);
    });
  });
});

describe('step', () => {
  it('takes no shot that was hardly pulled, and none while one flies', () => {
    const state = at('cc/./m20 g25');
    play(state, 1, { 0: shoot(-10, 0) });
    expect(state.shot).toBe(0);
    play(state, 3, { 0: shoot(-130, -40), 2: shoot(-130, -40) });
    expect(state.shot).toBe(1);
  });

  it('is lost when the fruit is gone and a rat is left, and starts over', () => {
    const state = at('c/./m30 g33');
    const events = play(state, 900, { 0: shoot(-60, 60) });
    expect(events.some((e) => e.kind === 'lost')).toBe(true);
    expect(state.phase).toBe('lost');
    play(state, 1, { 0: { act: 'again' } });
    expect([state.phase, state.shot, ratsLeft(state)]).toEqual(['aim', 0, 1]);
  });

  it('drowns what falls into the water', () => {
    const state = at('c/-14,0 9,0 ~ 15,0 40,0/tk8.4 m8.4 g20');
    const events = play(state, 300, { 0: shoot(-129, 15) });
    expect(events.some((e) => e.kind === 'gone' && e.why === 'water')).toBe(true);
  });

  it('sets off boxes of firecrackers one after another', () => {
    const state = at('c/./x12 x14 x16 M17 g30');
    const events = play(state, 200, { 0: shoot(-129, 18) });
    expect(events.filter((e) => e.kind === 'blast')).toHaveLength(3);
    expect(ratsLeft(state)).toBe(0);
  });

  it('blows what flies along with the wind', () => {
    const [calm, windy] = ['c/./m30 g33', 'c/./m30 g33/-5'].map((written) => {
      const state = at(written);
      play(state, 40, { 0: shoot(-120, -50) });
      return state.bodies.find((b) => b.kind === 'cam')?.x ?? 0;
    }) as [number, number];
    expect(windy).toBeLessThan(calm - 0.5);
  });
});

describe('tricks', () => {
  const flying = (fruit: string) => {
    const state = at(`${fruit}/./m30 g33`);
    play(state, 20, { 0: shoot(-110, -70) });
    return state;
  };
  const fruit = (state: State) => state.bodies.find((b) => b.id === state.live?.id);

  it('work once, in the air', () => {
    const state = flying('o');
    expect(canTrick(state)).toBe(true);
    play(state, 1, { 0: trick });
    const { vx = 0, vy = 0 } = fruit(state) ?? {};
    expect(Math.hypot(vx, vy)).toBeGreaterThan(26);
    expect(canTrick(state)).toBe(false);
  });
  it('part longans in three', () => {
    const state = flying('n');
    play(state, 1, { 0: trick });
    expect(state.bodies.filter((b) => b.kind === 'hat')).toHaveLength(3);
  });
  it('drop a durian, turn a banana and burst a jackfruit', () => {
    const durian = flying('s');
    play(durian, 1, { 0: trick });
    expect(fruit(durian)?.vy).toBeLessThan(-20);
    const banana = flying('u');
    play(banana, 40, { 0: trick });
    expect(fruit(banana)?.vx).toBeLessThan(0);
    const jackfruit = flying('j');
    expect(play(jackfruit, 1, { 0: trick }).some((e) => e.kind === 'blast')).toBe(true);
  });
  it('are none for an orange, or once a chilli has hit', () => {
    expect(canTrick(flying('c'))).toBe(false);
    const state = at('o/./dc5 m30 g33');
    play(state, 60, { 0: shoot(-129, 40) });
    expect(canTrick(state)).toBe(false);
  });
});

describe('SlingGame', () => {
  it('opens three unsolved levels at a time', () => {
    const { seals } = newRun();
    expect([0, 1, 2, 3].map((i) => isOpen(seals, i))).toEqual([true, true, true, false]);
    seals[1] = 1;
    expect(isOpen(seals, 3)).toBe(true);
    expect(nextOf(seals, 0)).toBe(2);
    expect(total([7, 1, 0, 6])).toBe(6);
  });

  it('gathers seals over several tries', () => {
    const state = newRun();
    state.seals[0] = SEALS.jar | SEALS.rats;
    const [first] = ALL[0]?.way ?? [];
    play(state, 700, { 0: shoot(first?.[0] ?? 0, first?.[1] ?? 0) });
    expect(state.seals[0]).toBe(7);
  });

  it('replays to the same bits from a save in the middle of a fall', () => {
    const game = new SlingGame();
    const run = { seed: 1, tick: 0, state: game.start() };
    replay(game, run, { to: 70, inputs: [[0, shoot(-125, -34)]] });
    const copy = JSON.parse(JSON.stringify(run)) as typeof run;
    replay(game, run, { to: 400, inputs: [] });
    replay(game, copy, { to: 400, inputs: [] });
    expect(JSON.stringify(copy)).toBe(JSON.stringify(run));
  });

  it('plays the longest batch well within the server’s limit', () => {
    const run = { seed: 1, tick: 0, state: newRun() };
    begin(run.state, ALL.length - 1);
    const from = performance.now();
    replay(new SlingGame(), run, { to: MAX_BATCH_TICKS, inputs: [[0, shoot(-125, -34)]] });
    expect(performance.now() - from).toBeLessThan(1500);
  });

  it('runs on the server and keeps levels a save does not know', () => {
    const t = testGame(server.game, ['a']);
    t.send('a', 'play', { from: 0, to: 30, inputs: [[2, shoot(-120, -40)]] });
    expect((t.view('a') as { state: State }).state.shot).toBe(1);
    const old = { ...newRun(), seals: [7], lost: [0] };
    new SlingGame().resume(old);
    expect(old.seals).toHaveLength(ALL.length);
  });
});
