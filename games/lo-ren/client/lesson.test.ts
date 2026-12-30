import { describe, expect, it } from 'vitest';
import type { Event, Input, Mix, State } from '../server/game/model.js';
import { work } from '../server/game/player.js';
import { newRun, step } from '../server/game/rules.js';
import { isDone, type Scene, type Tip, tipOf } from './lesson.js';

/** Follows the lesson from the first order, and returns what it said. */
function follow(state: State) {
  const read = new Set<string>();
  const mix: Mix = { metals: [], grip: 'tre', charm: null, bath: 'nuoc' };
  const said: Tip[] = [];
  const scene: Scene = { phase: 'home', page: null, state, mix, held: false, read, blow: -1 };
  const act = (...inputs: Input[]) => {
    step(state, inputs, (event: Event) => {
      if (event.kind === 'hit') scene.blow = event.p;
    });
  };
  for (let i = 0; i < 20_000 && !isDone(scene); i++) {
    scene.held = state.job?.on ?? false;
    const tip = tipOf(scene);
    if (tip && tip.id !== said.at(-1)?.id) said.push(tip);
    if (tip?.next !== undefined) read.add(tip.id);
    else if (scene.phase === 'work') {
      const input = state.job && work(state.job);
      act(...(input ? [input] : []));
      if (state.weapon) scene.phase = 'made';
    } else if (scene.phase === 'made') {
      act({ act: 'fight' });
      scene.phase = 'result';
    } else if (tip?.id === 'order') scene.page = 'bench';
    else if (tip?.id.startsWith('put-')) mix.metals.push(tip.id.split('-')[1] as string);
    else if (tip?.id === 'buy') act({ act: 'buy', id: 'than' });
    else if (tip?.id === 'forge') {
      act({ act: 'forge', mix });
      scene.phase = 'work';
      scene.page = null;
    } else if (tip?.id === 'onward') {
      act({ act: 'home' });
      read.add('onward');
      scene.phase = 'home';
    } else if (tip?.id === 'tools') scene.page = 'tools';
    else if (tip?.id === 'tool') {
      act({ act: 'tool', id: 'bua' });
      read.add('tool');
    }
  }
  return { said, done: isDone(scene), mix };
}

describe('the lesson', () => {
  it('leads from the first order to the first better tool', () => {
    const { said, done, mix } = follow(newRun(7));
    expect(done).toBe(true);
    expect(mix.metals).toEqual(['sat', 'sat', 'than']);
    const ids = said.map((tip) => tip.id);
    const order = 'foe wish order put-sat-0 put-sat-1 put-than-2 stats forge melt shape quench';
    const after = 'quench-dip quench-under edge give won onward tools tool';
    const main = `${order} ${after}`.split(' ');
    expect(ids.filter((id) => main.includes(id))).toEqual(main);
  });

  it('says short things', () => {
    for (const tip of follow(newRun(7)).said) expect(tip.text.length).toBeLessThanOrEqual(120);
  });

  it('buys charcoal, or makes do with iron, when there is none left', () => {
    const state = newRun(7);
    state.stock.than = 0;
    expect(follow(state).said.map((tip) => tip.id)).toContain('buy');
    const poor = newRun(7);
    poor.stock.than = 0;
    poor.coins = 0;
    expect(follow(poor).mix.metals).toEqual(['sat', 'sat', 'sat']);
  });
});
