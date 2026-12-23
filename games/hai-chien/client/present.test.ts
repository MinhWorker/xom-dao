import { optionsSchema, testGame } from '@xomdao/sdk';
import { describe, expect, it } from 'vitest';
import manifest from '../manifest.js';
import { HaiChienGame } from '../server/game/HaiChienGame.js';
import { FLEET, type View } from '../server/game/model.js';
import { beats, continues } from './present.js';

const FLEET_AT = FLEET.map((_, id) => ({ x: 0, y: id * 2, v: false }));

/** A Match where a fires first, still in setup. */
function match() {
  for (let seed = 1; ; seed++) {
    const game = testGame(new HaiChienGame(), ['a', 'b'], {
      options: optionsSchema(manifest).parse({}),
      seed,
    });
    if (game.state.turn === 'a') return game;
  }
}

/** What a sees at the start, once both fleets are down, after a miss and after a scan. */
function views(): [View, View, View, View] {
  const game = match();
  const see = () => structuredClone(game.view('a')) as View;
  const setup = see();
  game.send('a', 'fleet', { ships: FLEET_AT }).send('b', 'fleet', { ships: FLEET_AT });
  const ready = see();
  game.send('a', 'fire', { x: 9, y: 9 });
  const missed = see();
  game.send('b', 'fire', { x: 9, y: 9 }).send('a', 'scan', { x: 5, y: 5 });
  return [setup, ready, missed, see()];
}

describe('what to play between two views', () => {
  it('plays the start of the battle, a shot and a scan', () => {
    const [setup, ready, missed, scanned] = views();
    expect(beats(null, setup)).toEqual([]);
    expect(beats(setup, ready)).toEqual([{ kind: 'battle', first: 'a' }]);
    expect(beats(ready, missed)).toEqual([
      { kind: 'shot', by: 'a', target: 'b', x: 9, y: 9, result: 'miss' },
    ]);
    expect(beats(missed, scanned).map((b) => b.kind)).toContain('scan');
  });

  it('plays nothing for a view already shown', () => {
    for (const view of views()) expect(beats(view, view)).toEqual([]);
  });
});

describe('whether a push goes on from the Match on screen', () => {
  it('does for the same moment or a later one', () => {
    const all = views();
    for (const [i, before] of all.entries()) {
      for (const after of all.slice(i)) expect(continues(before, after)).toBe(true);
    }
  });

  it('does not for a new Match, nor for other players', () => {
    const [setup, ready, missed] = views();
    expect(continues(missed, setup)).toBe(false);
    expect(continues(missed, ready)).toBe(false);
    expect(continues(setup, { ...setup, players: ['a', 'c'] })).toBe(false);
  });
});
