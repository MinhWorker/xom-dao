/** `?demo` with a scene set up: `&night=25&spend=90000&cash=500&arm=da&claws=20&play=12`. */
import { ARM_IDS, type ArmId } from '../server/game/content.js';
import type { Input, State } from '../server/game/model.js';
import { aimAt, plan } from '../server/game/player.js';
import { canArm } from '../server/game/power.js';
import { step } from '../server/game/rules.js';

const still = () => {};

/** Plays on, the computer aiming; by day it builds, unless `auto` is off. */
export function playOn(state: State, seconds: number, auto = true) {
  for (let i = 0; i < seconds * 30; i++) {
    const inputs: Input[] = [];
    if (auto && state.phase === 'night' && i % 4 === 0) inputs.push(...aimAt(state));
    if (auto && state.phase === 'day' && i % 6 === 0) inputs.push(plan(state));
    step(state, inputs, still);
  }
}

export function prepare(state: State, params: URLSearchParams) {
  const number = (name: string) => Number(params.get(name) ?? 0);
  const night = number('night');
  if (night > 1) {
    state.night = night;
    state.held = state.best = night - 1;
  }
  for (let kind = 0; kind < 15; kind++) if (night > kind * 2) state.met |= 1 << kind;
  if (params.has('spend')) {
    state.cash = number('spend');
    for (let i = 0; i < 900; i++) {
      const input = plan(state);
      if (input.act === 'night') break;
      step(state, [input], still);
    }
  }
  if (params.has('cash')) state.cash = number('cash');
  if (params.has('claws')) state.claws = state.clawed = number('claws');
  const arm = params.get('arm') as ArmId | null;
  if (arm && ARM_IDS.includes(arm)) {
    if (!canArm(state, arm) && arm !== 'no') state.ups[arm] = 1;
    state.arm = arm;
  }
  if (params.has('play')) {
    step(state, [{ act: 'night' }], still);
    playOn(state, number('play'));
  }
}
