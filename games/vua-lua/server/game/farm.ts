/** The fields: what each plot needs, how crops grow, and the crew that works them. */
import { random } from '@xomdao/solo';
import { CROPS, type CropId, WEATHER } from './content.js';
import { count, give, levelOf, no, perk, room, seasonOf, up, whole } from './house.js';
import { type Emit, type Hand, type Job, type Plot, type State, TICK_RATE } from './model.js';
import { FIELD } from './tuning.js';

const DT = 1 / TICK_RATE;

export function newPlot(plan: CropId = 'te'): Plot {
  return {
    stage: 'bare',
    crop: null,
    plan,
    grown: 0,
    water: 60,
    soil: 80,
    work: 0,
    pest: false,
    eaten: 0,
    stood: 0,
  };
}

/** What a plot needs now, or null while it only has to grow. */
export function jobOf(plot: Plot): Job | null {
  if (plot.stage === 'bare') return 'cay';
  if (plot.stage === 'ready') return 'gieo';
  if (plot.stage === 'ripe') return 'gat';
  if (plot.pest) return 'sau';
  return plot.water < FIELD.thirsty ? 'tuoi' : null;
}

/** Whether the job can be done at all now, and why not. */
export function blocked(state: State, plot: Plot, job: Job): string | null {
  if (job === 'gieo' && state.cash < CROPS[plot.plan].seed) return 'Không đủ tiền mua giống';
  if (job === 'gat' && plot.crop && room(state, CROPS[plot.crop].item) <= 0)
    return 'Kho đầy, bán bớt đã';
  return null;
}

const MACHINES: Record<Job, 'trau' | 'cay' | 'bom' | 'gat' | null> = {
  cay: 'trau',
  gieo: 'cay',
  tuoi: 'bom',
  gat: 'gat',
  sau: null,
};

/** How much a job takes, less with its machine. */
export function workOf(state: State, job: Job): number {
  const machine = MACHINES[job];
  let work: number = FIELD.work[job];
  if (machine) for (let i = up(state, machine); i > 0; i--) work /= 2;
  return work;
}

export const tapPower = (state: State) => 1 + 0.5 * up(state, 'liem');

export const crewPace = (state: State) =>
  FIELD.pace * (1 + 0.15 * up(state, 'tay')) * (1 + 0.15 * perk(state, 'nghe'));

/** How fast a crop grows in this season, with the cold-hardy seed counted. */
export function seasonPace(state: State, crop: CropId): number {
  const season = seasonOf(state);
  const pace = CROPS[crop].seasons[season] ?? 1;
  return season === 3 ? Math.min(1.2, pace * (1 + 0.4 * up(state, 'ret'))) : pace;
}

/** Growth a second, as a share of the whole. */
export function growth(state: State, plot: Plot): number {
  if (!plot.crop) return 0;
  const wet = plot.water > 0 ? 1 : FIELD.parched;
  return (seasonPace(state, plot.crop) * WEATHER[state.weather].grow * wet) / CROPS[plot.crop].grow;
}

/** What the plot would give if harvested now, before rounding. */
export function yieldOf(state: State, plot: Plot): number {
  if (!plot.crop) return 0;
  const soil = FIELD.poor + ((1 - FIELD.poor) * plot.soil) / 100;
  const spoil = Math.max(FIELD.spoilt, 1 - Math.max(0, plot.stood - FIELD.keeps) * FIELD.spoil);
  return (
    CROPS[plot.crop].yield *
    soil *
    spoil *
    (1 - plot.eaten) *
    (1 + 0.1 * up(state, 'giong')) *
    (1 + 0.2 * perk(state, 'dat'))
  );
}

/** Puts `work` into what the plot needs; does the job once it is enough. */
function workOn(state: State, index: number, work: number, emit: Emit): boolean {
  const plot = state.plots[index] as Plot;
  const job = jobOf(plot);
  if (!job) return false;
  plot.work += work;
  if (plot.work < workOf(state, job) - 1e-9) return false;
  plot.work = 0;
  finish(state, index, job, emit);
  return true;
}

function finish(state: State, index: number, job: Job, emit: Emit) {
  const plot = state.plots[index] as Plot;
  emit({ kind: 'done', plot: index, job, cash: job === 'gieo' ? CROPS[plot.plan].seed : 0 });
  if (job !== 'gat') count(state, job);
  if (job === 'cay') plot.stage = 'ready';
  else if (job === 'tuoi') plot.water = 100;
  else if (job === 'sau') plot.pest = false;
  else if (job === 'gieo') {
    const crop = CROPS[plot.plan];
    state.cash -= crop.seed;
    const same = plot.crop === plot.plan;
    plot.soil = Math.max(
      0,
      Math.min(
        100,
        plot.soil + (plot.plan === 'dau' ? FIELD.beans : same ? -FIELD.tired : -FIELD.rotated),
      ),
    );
    Object.assign(plot, {
      stage: 'grow',
      crop: plot.plan,
      grown: 0,
      eaten: 0,
      stood: 0,
      pest: false,
    });
  } else if (plot.crop) {
    const crop = CROPS[plot.crop];
    const got = Math.max(1, whole(state, yieldOf(state, plot)));
    give(state, crop.item, got);
    const straw = crop.straw ? Math.max(1, whole(state, (crop.straw * got) / crop.yield)) : 0;
    if (straw) give(state, 'rom', straw);
    count(state, 'gat', plot.crop === 'dau' ? 0 : got);
    count(state, `thu:${crop.item}`, got);
    Object.assign(plot, { stage: 'bare', grown: 0, eaten: 0, stood: 0, pest: false });
    emit({ kind: 'reap', plot: index, item: crop.item, count: got, straw });
  }
}

/** The player's own hand on a plot. */
export function tap(state: State, index: number, emit: Emit) {
  const plot = state.plots[index];
  if (!plot) return;
  const job = jobOf(plot);
  if (!job) {
    if (plot.crop) plot.grown = Math.min(1, plot.grown + FIELD.tend / CROPS[plot.crop].grow);
    emit({ kind: 'work', plot: index, job: 'cham' });
    return;
  }
  const why = blocked(state, plot, job);
  if (why) {
    no(emit, why);
    return;
  }
  emit({ kind: 'work', plot: index, job });
  workOn(state, index, tapPower(state), emit);
}

export const canFeed = (state: State, plot: Plot) =>
  plot.soil <= 90 && state.store.rom >= FIELD.straw;

export function feed(state: State, index: number, emit: Emit): boolean {
  const plot = state.plots[index];
  if (!plot || !canFeed(state, plot)) return false;
  state.store.rom -= FIELD.straw;
  plot.soil = Math.min(100, plot.soil + FIELD.feed + 12 * up(state, 'phan'));
  count(state, 'bon');
  emit({ kind: 'feed', plot: index, straw: FIELD.straw });
  return true;
}

/** How far apart two plots of the four-wide field are. */
const apart = (a: number, b: number) =>
  Math.abs((a % 4) - (b % 4)) + Math.abs(Math.floor(a / 4) - Math.floor(b / 4));

/** Harvests come first, then what holds a crop back, then new ground. */
const URGENT: Record<Job, number> = { sau: 0, gat: 1, tuoi: 2, gieo: 3, cay: 4 };

/** Sends a resting hand to the nearest of the most urgent work nobody is at. */
function choose(state: State, hand: Hand): number {
  let best = -1;
  let rank = Number.MAX_VALUE;
  for (let i = 0; i < state.plots.length; i++) {
    const plot = state.plots[i] as Plot;
    const job = jobOf(plot);
    if (!job || !state.duties[job] || blocked(state, plot, job)) continue;
    if (state.hands.some((other) => other !== hand && other.plot === i)) continue;
    const r = URGENT[job] * 100 + apart(Math.max(0, hand.plot), i);
    if (r < rank) {
      rank = r;
      best = i;
    }
  }
  return best;
}

function crewStep(state: State, emit: Emit) {
  const pace = crewPace(state) * DT;
  for (const hand of state.hands) {
    if (hand.walk > 0) {
      hand.walk--;
      continue;
    }
    const plot = state.plots[hand.plot];
    const job = plot && jobOf(plot);
    if (plot && job && state.duties[job] && !blocked(state, plot, job)) {
      const fresh = plot.stage === 'bare' || plot.stage === 'ready';
      if (fresh && state.duties.bon && plot.soil < 60) feed(state, hand.plot, emit);
      workOn(state, hand.plot, pace, emit);
      continue;
    }
    const next = choose(state, hand);
    if (next >= 0) {
      hand.walk = hand.plot < 0 ? 8 : 3 + 3 * apart(hand.plot, next);
      hand.plot = next;
    }
  }
}

/** Runs `harm` on a standing crop and tells of each whole one of the harvest that it cost. */
function waste(
  state: State,
  index: number,
  why: 'sau' | 'rung' | 'bao',
  emit: Emit,
  harm: (plot: Plot) => void,
) {
  const plot = state.plots[index] as Plot;
  const before = Math.floor(yieldOf(state, plot));
  harm(plot);
  const count = before - Math.floor(yieldOf(state, plot));
  if (count > 0 && plot.crop)
    emit({ kind: 'waste', plot: index, item: CROPS[plot.crop].item, count, why });
}

export function farmStep(state: State, emit: Emit) {
  const sky = WEATHER[state.weather];
  let holds = 1;
  for (let i = up(state, 'bom'); i > 0; i--) holds *= 1.4;
  const flow = (sky.water < 0 ? sky.water / holds : sky.water) * DT;
  const ducks = 1 - Math.min(0.9, FIELD.ducks * levelOf(state, 'chuong-vit'));
  for (const [i, plot] of state.plots.entries()) {
    plot.water = Math.max(0, Math.min(100, plot.water + flow));
    if (plot.stage === 'bare' || plot.stage === 'ready') {
      plot.soil = Math.min(100, plot.soil + FIELD.rest * DT);
    } else if (plot.stage === 'grow') {
      if (plot.pest && plot.eaten < FIELD.pestWorst)
        waste(state, i, 'sau', emit, (p) => {
          p.eaten = Math.min(FIELD.pestWorst, p.eaten + FIELD.pestBite * DT);
        });
      plot.grown += growth(state, plot) * DT;
      if (plot.grown >= 1) {
        Object.assign(plot, { grown: 1, stage: 'ripe', pest: false, work: 0 });
      }
    } else if (plot.stood < FIELD.keeps) plot.stood += DT;
    else
      waste(state, i, 'rung', emit, (p) => {
        p.stood += DT;
      });
  }
  if (state.level >= FIELD.pestLevel && random(state) < FIELD.pest * ducks * DT) {
    const at = Math.floor(random(state) * state.plots.length);
    const plot = state.plots[at] as Plot;
    if (plot.stage === 'grow' && !plot.pest && plot.crop !== 'dau') {
      plot.pest = true;
      plot.work = 0;
      emit({ kind: 'pest', plot: at });
    }
  }
  crewStep(state, emit);
}

/** A storm lays standing crops flat, less behind a dyke. */
export function storm(state: State, emit: Emit) {
  let harm: number = FIELD.storm;
  for (let i = up(state, 'de'); i > 0; i--) harm /= 2;
  for (const [i, { stage, grown }] of state.plots.entries()) {
    if (stage === 'ripe' || (stage === 'grow' && grown > 0.6))
      waste(state, i, 'bao', emit, (p) => {
        p.eaten = Math.min(0.8, p.eaten + harm);
      });
  }
}
