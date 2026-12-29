/**
 * Plays the campaign with a computer smith and prints what each level takes:
 *   npm run simulate -w @xomdao/game-lo-ren -- [--hand 0.8] [--tune]
 * `--hand` is the mark every step earns. `--tune` prints new `health` and `hit` for `ROWS` instead,
 * so that the given share of the mixes a player can pay for wins with a middling hand.
 */
import {
  BATH,
  BEASTS,
  CHARMS,
  FREE,
  GRIPS,
  HEROES,
  levelAt,
  METALS,
  ROWS,
  type Row,
  TOOLS,
} from '../server/game/content.js';
import { priceOf, statsOf, steady } from '../server/game/craft.js';
import { fight, heroHealth } from '../server/game/fight.js';
import type { Bath, Mix, State } from '../server/game/model.js';
import {
  chance,
  costOf,
  meets,
  needsOf,
  newRun,
  reached,
  sealsOf,
  slotsOf,
  step,
  stockOf,
  total,
} from '../server/game/rules.js';

const args = process.argv.slice(2);
const values = { hand: args[args.indexOf('--hand') + 1] ?? '0.8', tune: args.includes('--tune') };
if (!args.includes('--hand')) values.hand = '0.8';

/** Every pot of 3 to `slots` metals that can be had at `level`. */
function pots(level: number, slots: number): string[][] {
  const ids = METALS.filter((m) => m.from <= level).map((m) => m.id);
  const all: string[][] = [];
  const grow = (pot: string[], from: number) => {
    if (pot.length >= 3) all.push(pot);
    if (pot.length === slots) return;
    for (let i = from; i < ids.length; i++) grow([...pot, ids[i] as string], i);
  };
  grow([], 0);
  return all;
}

function mixes(level: number, slots: number): Mix[] {
  const grips = GRIPS.filter((g) => g.from <= level);
  const charms = [null, ...CHARMS.filter((c) => c.from <= level).map((c) => c.id)];
  const baths = (Object.keys(BATH) as Bath[]).filter((b) => BATH[b].from <= level);
  return pots(level, slots).flatMap((metals) =>
    grips.flatMap((g) =>
      charms.flatMap((charm) => baths.map((bath) => ({ metals, grip: g.id, charm, bath }))),
    ),
  );
}

const priceOfMix = (mix: Mix) =>
  [...needsOf(mix)].reduce((sum, [id, n]) => sum + priceOf(id) * n, 0);

function tune() {
  ROWS.forEach((row, n) => {
    const slots = n < 11 ? 3 : 4;
    const purse = 20 + n * 2.9 + n * n * 0.12;
    const { kind } = HEROES[row.hero];
    const beast = BEASTS[row.beast];
    const bite = 1.5 / (1 + beast.quick * 0.25);
    const boss = n % 6 === 5;
    const bites = Math.floor((8.6 + n * 0.05 + (boss ? 1.5 : 0)) / bite) + 1;
    const hit = Math.round((heroHealth(n) / bites + 0.5) * 10) / 10;
    const hand = 0.52 + n * 0.008;
    const trial: Row = { ...row, hit, health: 1e9 };
    const done = mixes(n, slots)
      .filter((mix) => priceOfMix(mix) <= purse)
      .map((mix) => {
        const { beast: from, blows } = fight(n, kind, statsOf(kind, mix, steady(hand)), trial);
        const last = blows.filter((b) => b.by === 'hero').at(-1);
        return { mix, hurt: from - (last?.left ?? from) };
      })
      .sort((a, b) => b.hurt - a.hurt);
    const share = [0.6, 0.35, 0.3, 0.2, 0.15][n] ?? 0.05 * 0.93 ** (n - 5);
    const at = done[Math.floor(done.length * share)];
    const health = Math.floor((at?.hurt ?? 100) * 0.97);
    console.log(
      `${n + 1} ${row.beast} health: ${health}, hit: ${hit} | best ${done[0]?.hurt} of ${done.length} | ${done[0]?.mix.metals.join('+')} ${done[0]?.mix.grip} ${done[0]?.mix.charm} ${done[0]?.mix.bath} | ${at?.mix.metals.join('+')} ${at?.mix.grip} ${at?.mix.charm} ${at?.mix.bath}`,
    );
  });
}

/** Buys what the mix still lacks; false when it can't be paid. */
function gather(state: State, mix: Mix): boolean {
  let cost = 0;
  const lacks: string[] = [];
  for (const [id, n] of needsOf(mix))
    for (let i = stockOf(state, id); i < n; i++) {
      lacks.push(id);
      cost += priceOf(id);
    }
  if (cost > state.coins) return false;
  step(
    state,
    lacks.map((id) => ({ act: 'buy' as const, id })),
    () => {},
  );
  return true;
}

/** Forges `mix` with the same mark for every step, without the ticks between. */
function forge(state: State, mix: Mix, hand: number) {
  const { kind } = HEROES[levelAt(state.level).hero];
  const marks = steady(hand);
  for (const [id, n] of needsOf(mix))
    if (!FREE.has(id)) state.stock[id] = (state.stock[id] ?? 0) - n;
  state.weapon = {
    kind,
    mix,
    marks,
    quality: hand,
    stats: statsOf(kind, mix, marks),
    outline: [],
  };
  step(state, [{ act: 'fight' }], () => {});
}

function campaign(hand: number) {
  const state = newRun(1);
  let weapons = 0;
  while (reached(state) < 45 && weapons < 400) {
    for (const id of ['noi', 'hieu', 'be', 'bua', 'phu', 'da-mai', 'de', 'be-toi'])
      while ((costOf(state, id) ?? Infinity) <= state.scales)
        step(state, [{ act: 'tool', id }], () => {});
    const n = reached(state);
    step(state, [{ act: 'level', n }], () => {});
    const row = levelAt(n);
    const { kind } = HEROES[row.hero];
    const purse = state.coins;
    const can = mixes(n, slotsOf(state)).filter((mix) => {
      let cost = 0;
      for (const [id, k] of needsOf(mix)) cost += Math.max(0, k - stockOf(state, id)) * priceOf(id);
      return cost <= purse;
    });
    const wins = can.filter((mix) => fight(n, kind, statsOf(kind, mix, steady(hand - 0.05))).won);
    const wished = wins.filter((mix) => meets(row.wish, mix, statsOf(kind, mix, steady(hand))));
    const from = wished.length ? wished : wins;
    const mix = from.sort((a, b) => priceOfMix(a) - priceOfMix(b))[0];
    if (!mix) {
      // Not yet: an old level again for coins.
      const back = Math.max(0, n - 2);
      step(state, [{ act: 'level', n: back }], () => {});
      const old = levelAt(back);
      const again = mixes(back, 3)
        .filter((m) => chance(back, m) >= 2 && gather(structuredClone(state), m))
        .filter(
          (m) =>
            fight(back, HEROES[old.hero].kind, statsOf(HEROES[old.hero].kind, m, steady(hand))).won,
        )
        .sort((a, b) => priceOfMix(a) - priceOfMix(b))[0];
      if (!again) {
        console.log(`stuck at ${n + 1} with ${state.coins} coins`);
        return;
      }
      gather(state, again);
      forge(state, again, hand);
      console.log(
        `   ${back + 1} again: ${again.metals.join('+')} -> ${state.spoils?.coins} coins`,
      );
    } else {
      gather(state, mix);
      forge(state, mix, hand);
      const { stats } = state.weapon as NonNullable<State['weapon']>;
      const tools = TOOLS.map((t) => state.tools[t.id] ?? 0).join('');
      console.log(
        `${n + 1} ${row.beast} ${kind}: ${mix.metals.join('+')} ${mix.grip} ${mix.charm} ${mix.bath} S${stats.sharp} B${stats.tough} N${stats.weight} ${stats.element ?? ''}${stats.power || ''} | ${wins.length}/${can.length} win, ${wished.length} wished | ${state.fight?.seconds}s ${state.fight?.won ? sealsOf(state, n) : 'LOST'} | ${state.coins} coins ${state.scales} scales ${tools}`,
      );
    }
    weapons++;
    step(state, [{ act: 'home' }], () => {});
  }
  console.log(`${weapons} weapons, ${total(state)} seals`);
}

if (values.tune) tune();
else campaign(Number(values.hand));
