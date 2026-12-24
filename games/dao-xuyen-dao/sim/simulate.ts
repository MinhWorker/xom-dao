/**
 * Plays runs with no server and prints when each layer and each island comes, to tune
 * `server/game/tuning.ts` and `content.ts`.
 *
 *   npm run simulate -w @xomdao/game-dao-xuyen-dao -- [--runs 2] [--islands 3] [--shop 8] [--slow 12] [--all]
 *
 * `--shop` is how many seconds the player spends at the camp between dives, `--slow` how many
 * ticks pass between two looks at the ground, `--all` prints every dive.
 */
import { BEASTS, K, LAYERS } from '../server/game/content.js';
import { hardness, income, layerAt, power, scoreOf } from '../server/game/economy.js';
import { type Event, type State, TICK_RATE } from '../server/game/model.js';
import { coreShare, dig, shop, station } from '../server/game/player.js';
import { newRun, step } from '../server/game/rules.js';

const arg = (name: string, fallback: number) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? Number(process.argv[i + 1]) : fallback;
};
const all = process.argv.includes('--all');
const slow = arg('slow', 12);
const camp = arg('shop', 8) * TICK_RATE;
const minutes = (ticks: number) => (ticks / 60 / TICK_RATE).toFixed(1).padStart(6);

/** How many strikes a cell of a layer's soil takes. */
const strikes = (state: State, layer: number) => hardness(state, layer, K.soil) / power(state);

for (let run = 1; run <= arg('runs', 2); run++) {
  const state = newRun(run * 7919);
  let reached = 0;
  let born = 0;
  let size = 0;
  let mark = { dives: 0, boom: 0 };
  /** By kind of beast: ores eaten, struck down, got away, bites, and cash won and lost by them. */
  const beasts = BEASTS.map(() => ({ ate: 0, slain: 0, gone: 0, bites: 0, won: 0, lost: 0 }));
  const dug = BEASTS.map(() => 0);
  const watch = (event: Event) => {
    if (event.kind === 'broke') dug[layerAt(event.y)] = (dug[layerAt(event.y)] ?? 0) + event.cash;
    if (!('beast' in event)) return;
    const seen = beasts[event.beast];
    if (!seen) return;
    if (event.kind === 'ate') seen.ate++;
    else if (event.kind === 'slain') {
      seen.slain++;
      seen.won += event.cash;
    } else if (event.kind === 'bite') {
      seen.bites++;
      seen.lost += event.cash;
    } else if (event.kind === 'gone') seen.gone++;
  };
  const limit = arg('hours', 5) * 3600 * TICK_RATE;
  const began = performance.now();
  while (state.islands < arg('islands', 2) && state.tick < limit) {
    if (state.phase === 'gift') {
      console.log(
        `  ISLAND ${state.islands + 1} through at ${minutes(state.tick)} min, ${minutes(state.tick - born)} on it, ${state.dives} dives, ${state.relics.length} relics | ${JSON.stringify(state.ups)} | offer ${state.offer}`,
      );
      step(state, [{ act: 'gift', pick: 0 }], () => {});
      born = state.tick;
      reached = 0;
      continue;
    }
    for (let i = 0; i < camp; i++) step(state, [], () => {});
    for (let i = 0; i < 60; i++) {
      const input = shop(state);
      if (!input) break;
      step(state, [input], () => {});
    }
    const from = station(state, power(state));
    const start = state.tick;
    step(state, [{ act: 'dive', from }], () => {});
    while (state.dive) {
      const inputs = state.tick % slow === 0 ? dig(state, state.dive) : [];
      step(state, inputs, watch);
      if (state.tick % 600 === 0) size = Math.max(size, JSON.stringify(state).length);
    }
    const { tale } = state;
    if (all && tale)
      console.log(
        `    dive ${state.dives} from ${from}: ${((state.tick - start) / 60).toFixed(0)} s, row ${tale.deepest}, +${tale.cash.toFixed(0)}, soil ${strikes(state, from).toFixed(1)} to ${strikes(state, layerAt(tale.deepest)).toFixed(1)} strikes, tool ${state.ups.tool}, core ${(coreShare(state) * 100).toFixed(0)}%`,
      );
    if (state.reached > reached) {
      reached = state.reached;
      console.log(
        `  ${LAYERS[reached]?.id.padEnd(6)} at ${minutes(state.tick - born)} min, dive ${String(state.dives - mark.dives).padStart(3)} | +${(tale?.cash ?? 0).toExponential(1)} a dive, rigs ${(income(state) * 60).toExponential(1)}/min | soil ${strikes(state, reached).toFixed(1)} strikes | tool ${state.ups.tool} pace ${state.ups.pace} lamp ${state.ups.lamp} bomb ${state.ups.bomb} mole ${state.ups.mole} price ${state.ups.price} rigs ${state.rigs}`,
      );
      mark = { ...mark, dives: state.dives };
    }
  }
  beasts.forEach(({ ate, slain, gone, bites, won, lost }, i) => {
    const share = (cash: number) => `${((cash / (dug[i] || 1)) * 100).toFixed(0)}%`;
    console.log(
      `  ${BEASTS[i]?.name.padEnd(13)} ate ${ate}, struck down ${slain}, got away ${gone}, bit ${bites} | of what was dug there: won ${share(won)}, lost ${share(lost)}`,
    );
  });
  const us = ((performance.now() - began) * 1000) / state.tick;
  console.log(
    `run ${run}: score ${scoreOf(state)} after ${minutes(state.tick)} min, ${us.toFixed(1)} µs a tick, state up to ${size} B`,
  );
}
