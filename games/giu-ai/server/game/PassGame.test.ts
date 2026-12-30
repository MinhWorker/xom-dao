import { expect, it } from 'vitest';
import {
  CAMP,
  CREW,
  crewAt,
  crewPrice,
  type Input,
  type Kind,
  kinds,
  levels,
  MAX_CREW,
  PassGame,
  type State,
  stage,
} from './PassGame.js';

const game = new PassGame();
function tick(s: State, ...inputs: Input[]) {
  game.step(s, inputs, () => {});
}
const dig = (index: Kind): Input => ({ act: 'dig', index });
const crews = (s: State) => s.mines.map((_, i) => crewAt(s, i));

it('mines from the first tap and adds a worker with each one', () => {
  const s = stage();
  tick(s);
  expect(s.phase).toBe('plan');
  expect(s.left).toBe(stage().left);
  tick(s, dig(0));
  expect(s.phase).toBe('mine');
  for (let i = 0; i < 11; i++) tick(s);
  expect(s.bag[0]).toBe(1);
  tick(s, dig(0), dig(0));
  expect(crews(s)).toEqual([3, 0]);
});
it('moves the last worker sent once nobody is free', () => {
  const s = stage(4);
  tick(s, dig(0), dig(1), dig(0));
  const last = s.crew.at(-1)?.id;
  tick(s, dig(2));
  expect(crews(s)).toEqual([1, 1, 1]);
  expect(s.crew.at(-1)).toEqual({ id: last, at: 2 });
  tick(s, dig(2));
  expect(crews(s)).toEqual([1, 0, 2]);
  tick(s, dig(2), dig(2));
  expect(crews(s)).toEqual([0, 0, 3]);
});
it('sends the workers of an empty mine back to the camp', () => {
  const s = stage();
  tick(s, dig(1), dig(1), dig(1));
  while (s.phase === 'mine' && s.mines[1]?.stock) tick(s);
  expect(s.bag[1]).toBe(45);
  expect(crewAt(s, CAMP)).toBe(3);
  tick(s, dig(1));
  expect(crews(s)).toEqual([0, 0]);
});
it('keeps a bought worker for good, up to the largest crew', () => {
  const s = stage();
  tick(s, 'grow');
  expect(s.crew.length).toBe(CREW);
  s.bag[0] = 1000;
  tick(s, dig(0), dig(0), dig(0), 'grow');
  expect(s.bag[0]).toBe(1000 - crewPrice(stage()));
  expect(crewAt(s, CAMP)).toBe(1);
  tick(s, 'grow', 'grow', 'grow', 'grow');
  expect(s.crew.length).toBe(MAX_CREW);
  expect(new Set(s.crew.map((w) => w.id)).size).toBe(MAX_CREW);
  s.phase = 'lost';
  tick(s, 'retry');
  expect(s).toEqual(stage(0, 0, MAX_CREW));
  s.phase = 'won';
  tick(s, 'next');
  expect(s).toEqual(stage(1, 0, MAX_CREW));
});
it('wins the campaign with one more worker in each of the first passes', () => {
  const s = stage();
  // How many workers go to each mine, one bought in the pass included.
  const plans = [
    [4, 0],
    [2, 3],
    [3, 3],
    [2, 2, 2],
    [2, 3, 1],
    [2, 1, 3],
  ];
  plans.forEach((plan, level) => {
    expect(s.level).toBe(level);
    const grow = s.crew.length < MAX_CREW;
    const size = s.crew.length + (grow ? 1 : 0);
    const bamboo = s.mines.findIndex((m) => m.kind === 0) as Kind;
    while (s.phase === 'plan' || s.phase === 'mine') {
      if (s.crew.length < size) {
        tick(s, dig(bamboo), 'grow');
        continue;
      }
      const short = kinds.find((i) => s.mines[i]?.stock && crewAt(s, i) < (plan[i] ?? 0));
      const spare = kinds.find((i) => s.mines[i]?.stock);
      const to = short ?? (crewAt(s, CAMP) ? spare : undefined);
      const hires = kinds.map((index) => ({ act: 'hire' as const, index }));
      tick(s, ...(to === undefined ? [] : [dig(to)]), ...hires);
    }
    while (s.phase === 'fight') tick(s, ...(s.foes.length >= 3 ? ['fire' as const] : []));
    expect(s.phase).toBe('won');
    tick(s, 'next');
  });
  expect(game.over(s)).toBe(true);
  expect(game.score(s)).toBeGreaterThan(levels.length * 100);
});
it('brings a run of version 1 along', () => {
  const old = { ...stage(2, 250), phase: 'mine', free: 2 };
  expect(game.upgrade(old, 1)).toEqual(stage(2, 250, 4));
  expect(game.upgrade({ ...old, phase: 'won' }, 1)).toEqual(stage(3, 250, 5));
  expect(game.over(game.upgrade({ ...old, level: 5, phase: 'won' }, 1) as State)).toBe(true);
  expect(game.upgrade(old, 0)).toBeNull();
});
it('loses on time even with the gate intact and cannot score by retrying', () => {
  const s = stage(3, 201);
  s.phase = 'fight';
  s.left = 1;
  s.sent = levels[3]!.wave.length;
  s.foes = [{ id: 0, kind: 1, hp: 53, distance: 160 }];
  tick(s, 'fire', 'fire');
  expect(s.charges).toBe(1);
  expect(s.wall).toBe(100);
  expect(s.phase).toBe('lost');
  tick(s, 'next', 'retry');
  expect(s).toEqual(stage(3, 201));
});
it('resolves a last-second kill before the deadline', () => {
  const s = stage();
  s.phase = 'fight';
  s.left = 1;
  s.sent = levels[0]!.wave.length;
  s.foes = [{ id: 0, kind: 0, hp: 8, distance: 0 }];
  s.army[0] = 1;
  tick(s);
  expect(s.phase).toBe('won');
  expect(s.points).toBe(200);
});
