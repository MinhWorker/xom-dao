import { expect, it } from 'vitest';
import { type Input, kinds, levels, PassGame, type State, stage } from './PassGame.js';

const game = new PassGame();
function tick(s: State, ...inputs: Input[]) {
  game.step(s, inputs, () => {});
}
it('requires a crew, preserves partial work and releases miners on depletion', () => {
  const s = stage(1);
  tick(s, { act: 'add', index: 0 }, 'start');
  expect(s.phase).toBe('plan');
  tick(s, { act: 'add', index: 0 }, 'start');
  tick(s, { act: 'remove', index: 0 });
  expect(s.mines[0]?.progress).toBe(2);
  tick(
    s,
    { act: 'add', index: 0 },
    { act: 'add', index: 0 },
    { act: 'add', index: 0 },
    { act: 'add', index: 0 },
  );
  while (s.phase === 'mine') tick(s);
  expect(s.bag[1]).toBe(30);
  expect(s.free).toBe(4);
  tick(s, { act: 'hire', index: 1 }, 'next');
  expect(s.army[1]).toBe(0);
  while (s.phase === 'fight') tick(s);
  expect(s.phase).toBe('lost');
  tick(s, 'retry');
  expect(s).toEqual(stage(1));
});
it.each(
  [
    [2, 1],
    [3, 1],
    [1, 2, 1],
    [3, 2],
    [1, 2, 2],
    [3, 2, 1],
  ].map((crew, i) => ({ crew, i })),
)('can clear $i', ({ crew, i }) => {
  const s = stage(i);
  for (const k of kinds) for (let j = 0; j < (crew[k] ?? 0); j++) tick(s, { act: 'add', index: k });
  tick(s, 'start');
  while (s.phase === 'mine') {
    if (i === 5 && s.left === 320)
      tick(
        s,
        { act: 'remove', index: 1 },
        { act: 'remove', index: 1 },
        { act: 'add', index: 2 },
        { act: 'add', index: 2 },
      );
    tick(s, ...kinds.map((index) => ({ act: 'hire' as const, index })));
  }
  while (s.phase === 'fight') tick(s, ...(s.foes.length >= 3 ? ['fire' as const] : []));
  expect(s.phase).toBe('won');
  tick(s, 'next');
  expect(game.over(s)).toBe(i === levels.length - 1);
  expect(game.score(s)).toBeGreaterThan(100);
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
