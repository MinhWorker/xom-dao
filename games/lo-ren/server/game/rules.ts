import {
  BATH,
  CHARMS,
  coinsAt,
  FREE,
  GRIPS,
  HEROES,
  levelAt,
  METALS,
  SIGN,
  scalesAt,
  TOOLS,
  type Wish,
} from './content.js';
import { alloysIn, fromOf, priceOf, qualityOf, statsOf, steady } from './craft.js';
import { fight } from './fight.js';
import {
  type Event,
  FINE,
  type Input,
  type Job,
  LEAST_SLOTS,
  type Mix,
  type State,
  type Stats,
  WISHED,
  WON,
} from './model.js';
import { end, hit, hold, newJob, run } from './steps.js';

/** A weapon this good earns the seal of craft. */
export const FINE_MARK = 0.85;
/** What beating a level again pays, as a share. */
const AGAIN = 0.35;
/** What a wish met adds to the pay. */
const TIP = 0.3;
const ON_THE_WALL = 4;

export const newRun = (seed: number): State => ({
  rng: seed,
  coins: 24,
  scales: 0,
  stock: { than: 3 },
  tools: {},
  alloys: [],
  seals: [],
  level: 0,
  job: null,
  weapon: null,
  fight: null,
  spoils: null,
  before: null,
  wall: [],
  made: 0,
});

const bits = (n: number) => (n & 1) + ((n >> 1) & 1) + ((n >> 2) & 1);
export const sealsOf = (state: State, n: number): number => bits(state.seals[n] ?? 0);
export const total = (state: State): number => state.seals.reduce((sum, n) => sum + bits(n), 0);

/** Levels beaten so far: what the shop sells goes by it. */
export const reached = (state: State): number => state.seals.length;
export const slotsOf = (state: State): number => LEAST_SLOTS + (state.tools.noi ?? 0);
export const sold = (state: State, id: string): boolean =>
  fromOf(id) <= reached(state) || (state.stock[id] ?? 0) > 0;
export const stockOf = (state: State, id: string): number =>
  FREE.has(id) ? Number.POSITIVE_INFINITY : (state.stock[id] ?? 0);

export const costOf = (state: State, tool: string): number | null =>
  TOOLS.find((t) => t.id === tool)?.costs[state.tools[tool] ?? 0] ?? null;

/** At the counter: nothing on the anvil and nobody out fighting. */
export const idle = (state: State): boolean => !state.job && !state.weapon && !state.fight;

/** What a mix takes out of the stock, by id. */
export function needsOf(mix: Mix): Map<string, number> {
  const needs = new Map<string, number>();
  for (const id of [...mix.metals, mix.grip, ...(mix.charm === null ? [] : [mix.charm])])
    needs.set(id, (needs.get(id) ?? 0) + 1);
  return needs;
}

export function canForge(state: State, mix: Mix): boolean {
  return (
    mix.metals.length >= LEAST_SLOTS &&
    mix.metals.length <= slotsOf(state) &&
    mix.metals.every((id) => METALS.some((m) => m.id === id)) &&
    GRIPS.some((g) => g.id === mix.grip) &&
    (mix.charm === null || CHARMS.some((c) => c.id === mix.charm)) &&
    BATH[mix.bath].from <= reached(state) &&
    [...needsOf(mix)].every(([id, n]) => stockOf(state, id) >= n)
  );
}

export function meets(wish: Wish, mix: Mix, stats: Stats): boolean {
  switch (wish.is) {
    case 'light':
      return stats.weight <= wish.n;
    case 'heavy':
      return stats.weight >= wish.n;
    case 'sharp':
      return stats.sharp >= wish.n;
    case 'tough':
      return stats.tough >= wish.n;
    case 'element':
      return stats.element === wish.element;
    case 'metal':
      return mix.metals.includes(wish.id);
    case 'alloy':
      return alloysIn(mix.metals).some((a) => a.id === wish.id);
  }
}

/** How a mix would do at the level: 0 hopeless, 1 for a master, 2 for a good hand, 3 for any. */
export function chance(level: number, mix: Mix): number {
  const { kind } = HEROES[levelAt(level).hero];
  return [0.95, 0.78, 0.55].filter((q) => fight(level, kind, statsOf(kind, mix, steady(q))).won)
    .length;
}

function finishJob(state: State, job: Job, emit: (event: Event) => void) {
  const fresh = alloysIn(job.mix.metals)
    .map((a) => a.id)
    .filter((id) => !state.alloys.includes(id));
  state.alloys.push(...fresh);
  state.weapon = {
    kind: job.kind,
    mix: job.mix,
    marks: job.marks,
    quality: qualityOf(job.marks),
    stats: statsOf(job.kind, job.mix, job.marks),
    outline: job.outline,
  };
  state.job = null;
  state.made++;
  emit({ kind: 'made', alloys: fresh });
}

function sendOut(state: State) {
  const { weapon, level } = state;
  if (!weapon) return;
  const row = levelAt(level);
  const result = fight(level, weapon.kind, weapon.stats);
  state.fight = result;
  if (!result.won) {
    // Half of the metal comes home in pieces.
    const loot = new Map<string, number>();
    weapon.mix.metals.forEach((id, i) => {
      if (i % 2 === 0 && !FREE.has(id)) loot.set(id, (loot.get(id) ?? 0) + 1);
    });
    state.spoils = { level, seals: 0, fresh: 0, coins: 0, scales: 0, loot: [...loot] };
  } else {
    const wished = meets(row.wish, weapon.mix, weapon.stats);
    const seals = WON | (wished ? WISHED : 0) | (weapon.quality >= FINE_MARK ? FINE : 0);
    const old = state.seals[level] ?? 0;
    const first = old === 0;
    const fresh = seals & ~old;
    state.seals[level] = old | seals;
    const pay = coinsAt(level) * (1 + SIGN * (state.tools.hieu ?? 0)) * (wished ? 1 + TIP : 1);
    state.spoils = {
      level,
      seals,
      fresh,
      coins: Math.round(first ? pay : pay * AGAIN),
      scales: bits(fresh) * scalesAt(level),
      loot: first ? row.loot.map(([id, n]) => [id, n]) : [],
    };
    const { kind, mix, outline, quality } = weapon;
    state.wall = [{ kind, mix, outline, quality }, ...state.wall].slice(0, ON_THE_WALL);
  }
  state.coins += state.spoils.coins;
  state.scales += state.spoils.scales;
  for (const [id, n] of state.spoils.loot) state.stock[id] = (state.stock[id] ?? 0) + n;
}

function act(state: State, input: Input, emit: (event: Event) => void) {
  const { job } = state;
  switch (input.act) {
    case 'level':
      if (idle(state) && input.n <= reached(state)) state.level = input.n;
      return;
    case 'buy': {
      const price = priceOf(input.id);
      if (!idle(state) || FREE.has(input.id) || fromOf(input.id) > reached(state)) return;
      if (state.coins < price) return emit({ kind: 'no' });
      state.coins -= price;
      state.stock[input.id] = (state.stock[input.id] ?? 0) + 1;
      return emit({ kind: 'buy', id: input.id });
    }
    case 'tool': {
      const cost = costOf(state, input.id);
      if (!idle(state) || cost === null) return;
      if (state.scales < cost) return emit({ kind: 'no' });
      state.scales -= cost;
      state.tools[input.id] = (state.tools[input.id] ?? 0) + 1;
      return emit({ kind: 'tool', id: input.id });
    }
    case 'forge': {
      const mix = { ...input.mix, metals: [...input.mix.metals] };
      if (!idle(state) || !canForge(state, mix)) return;
      for (const [id, n] of needsOf(mix))
        if (!FREE.has(id)) state.stock[id] = (state.stock[id] ?? 0) - n;
      state.before = mix;
      state.job = newJob(HEROES[levelAt(state.level).hero].kind, mix);
      return;
    }
    case 'hold':
      if (job && hold(job, input.on, state.tools, emit)) finishJob(state, job, emit);
      return;
    case 'hit':
      if (job) hit(job, input.x, input.p, state.tools, emit);
      return;
    case 'grind':
      if (job?.step === 'edge' && job.rest === 0)
        job.at = input.x < 0 ? -1 : (input.x / 1000) * job.cells.length;
      return;
    case 'done':
    case 'helper':
      if (job && end(job, state.tools, input.act === 'helper', emit)) finishJob(state, job, emit);
      return;
    case 'fight':
      if (!state.weapon || state.fight) return;
      sendOut(state);
      return emit({ kind: 'fight' });
    case 'home': {
      if (!state.fight) return;
      const onward = state.fight.won && state.level === reached(state) - 1;
      state.fight = null;
      state.weapon = null;
      state.spoils = null;
      if (onward) state.level = reached(state);
      return emit({ kind: 'home' });
    }
  }
}

export function step(state: State, inputs: readonly Input[], emit: (event: Event) => void) {
  for (const input of inputs) act(state, input, emit);
  const { job } = state;
  if (job && run(job, state.tools, emit)) finishJob(state, job, emit);
}
