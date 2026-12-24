/** The fields: what each plot needs, how crops grow, and the crew that works them. */
import { random } from '@xomdao/solo';
import { CROPS, type CropId, type UpgradeId, WEATHER } from './content.js';
import { count, give, levelOf, no, perk, room, seasonOf, up, whole } from './house.js';
import { type Drone, type Emit, type Job, type Plot, type State, TICK_RATE } from './model.js';
import { DRONE, FIELD } from './tuning.js';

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

/** Speeds a growing crop on by some seconds. */
function tend(plot: Plot, seconds: number) {
  if (plot.crop) plot.grown = Math.min(1, plot.grown + seconds / CROPS[plot.crop].grow);
}

/** The player's own hand on a plot. */
export function tap(state: State, index: number, emit: Emit) {
  const plot = state.plots[index];
  if (!plot) return;
  const job = jobOf(plot);
  if (!job) {
    tend(plot, FIELD.tend);
    emit({ kind: 'work', plot: index, job: 'cham', by: 'tay' });
    return;
  }
  const why = blocked(state, plot, job);
  if (why) {
    no(emit, why);
    return;
  }
  emit({ kind: 'work', plot: index, job, by: 'tay' });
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

/** Whether another hand or drone is at a plot. */
const manned = (state: State, self: { plot: number }, index: number) =>
  state.hands.some((other) => other !== self && other.plot === index) ||
  state.drones.some((other) => other !== self && other.plot === index);

/** Harvests come first, then what holds a crop back, then new ground. */
const URGENT: Record<Job, number> = { sau: 0, gat: 1, tuoi: 2, gieo: 3, cay: 4 };

/** The nearest plot of the most urgent work that a hand or drone `can` do and nobody else is at. */
function choose(
  state: State,
  self: { plot: number },
  can: (plot: Plot, job: Job) => boolean,
): number {
  let best = -1;
  let rank = Number.MAX_VALUE;
  for (let i = 0; i < state.plots.length; i++) {
    const plot = state.plots[i] as Plot;
    const job = jobOf(plot);
    if (!job || !can(plot, job) || manned(state, self, i)) continue;
    const r = URGENT[job] * 100 + apart(Math.max(0, self.plot), i);
    if (r < rank) {
      rank = r;
      best = i;
    }
  }
  return best;
}

/** Bare or ploughed ground that has grown poor gets straw first, where that is to be done unasked. */
function feedPoor(state: State, index: number, emit: Emit) {
  const plot = state.plots[index] as Plot;
  const fresh = plot.stage === 'bare' || plot.stage === 'ready';
  if (fresh && state.duties.bon && plot.soil < 60) feed(state, index, emit);
}

function crewStep(state: State, emit: Emit) {
  const can = (plot: Plot, job: Job) => state.duties[job] && !blocked(state, plot, job);
  const pace = crewPace(state) * DT;
  for (const hand of state.hands) {
    if (hand.walk > 0) {
      hand.walk--;
      continue;
    }
    const plot = state.plots[hand.plot];
    const job = plot && jobOf(plot);
    if (plot && job && can(plot, job)) {
      feedPoor(state, hand.plot, emit);
      workOn(state, hand.plot, pace, emit);
      continue;
    }
    const next = choose(state, hand, can);
    if (next >= 0) {
      hand.walk = hand.plot < 0 ? 8 : 3 + 3 * apart(hand.plot, next);
      hand.plot = next;
    }
  }
}

const TOOLS: Record<Job, UpgradeId> = {
  tuoi: 'drone',
  sau: 'drone-sau',
  gieo: 'drone-gieo',
  gat: 'drone-gat',
  cay: 'drone-cay',
};
/** Whether the drones have the tool for a job and are let do it. */
export const droneDoes = (state: State, job: Job) =>
  state.drones.length > 0 && up(state, TOOLS[job]) > 0 && state.duties[job];

export const droneTaps = (rotors: number) => DRONE.taps + DRONE.faster * rotors;

/** The nearest growing crop that needs nothing and that no other drone is at. */
function chooseCrop(state: State, drone: Drone): number {
  let best = -1;
  let near = Number.MAX_VALUE;
  for (const [i, plot] of state.plots.entries()) {
    if (plot.stage !== 'grow' || jobOf(plot)) continue;
    if (state.drones.some((other) => other !== drone && other.plot === i)) continue;
    const far = apart(Math.max(0, drone.plot), i);
    if (far < near) {
      near = far;
      best = i;
    }
  }
  return best;
}

/**
 * A drone taps as the player does, with the same tools in hand: on the work it can do and, once it
 * has learnt to, on crops that only have to grow. With neither it goes back to its mat, so that it
 * keeps no hand from a plot.
 */
function droneStep(state: State, emit: Emit) {
  while (state.drones.length < up(state, 'drone'))
    state.drones.push({ plot: -1, fly: 0, charge: 0 });
  const can = (plot: Plot, job: Job) => droneDoes(state, job) && !blocked(state, plot, job);
  const pace = droneTaps(up(state, 'drone-canh')) * DT;
  const care = up(state, 'drone-cham');
  for (const drone of state.drones) {
    if (drone.fly > 0) {
      drone.fly--;
      continue;
    }
    const plot = state.plots[drone.plot];
    const job = plot && jobOf(plot);
    if (!plot || !job || !can(plot, job)) {
      let next = choose(state, drone, can);
      if (next < 0 && care)
        next = plot?.stage === 'grow' && !job ? drone.plot : chooseCrop(state, drone);
      if (next !== drone.plot) {
        drone.fly =
          drone.plot < 0 || next < 0
            ? 2 * DRONE.lift
            : DRONE.lift + DRONE.flies * apart(drone.plot, next);
        drone.plot = next;
        continue;
      }
      if (next < 0) continue;
    }
    drone.charge += pace;
    if (drone.charge < 1) continue;
    drone.charge--;
    emit({ kind: 'work', plot: drone.plot, job: job ?? 'cham', by: 'drone' });
    if (!job) tend(plot as Plot, FIELD.tend * care);
    else {
      feedPoor(state, drone.plot, emit);
      workOn(state, drone.plot, tapPower(state), emit);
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
  droneStep(state, emit);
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
