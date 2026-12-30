/** The four steps of the work. Each runs a tick at a time on `Job` and ends with a mark from 0 to 1. */
import { cos, sin } from '@xomdao/solo';
import { HELPER } from './content.js';
import { meltOf, quenchAt } from './craft.js';
import { CELLS, type Event, type Job, type Mix, STEPS, type Step, TICK_RATE } from './model.js';

const DT = 1 / TICK_RATE;
/** Ticks between two steps, while the client shows the mark. */
export const REST = 80;

/** Melting: seconds at the right heat, and how far from the middle is still right. */
export const MELT_SECONDS = 4.5;
const MELT_LONGEST = 40;
export const meltBand = (tool: number): number => 0.09 + tool * 0.013;
/** The right heat drifts once the pot has got there. */
export const meltAim = (job: Job): number =>
  meltOf(job.mix.metals) + (job.good > 0 ? 0.06 * sin(job.good * 1.7) : 0);

/** Shaping: a cell is right between these. */
export const FULL = 0.95;
export const OVER = 1.07;
const RAW = 0.34;
/** Ticks between two blows. */
const ARM = 9;
/** A cell of the edge is right from here; past `THIN` too much is gone. */
export const KEEN = 0.94;
const THIN = 1.3;

/** Quenching: seconds under water, and how far off is still right. */
export const UNDER = 1.5;
export const underBand = (tool: number): number => 0.15 + tool * 0.03;
export const quenchBand = (tool: number): number => 0.03 + tool * 0.008;
const UNDER_LONGEST = 3;

const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
const mean = (all: readonly number[]) => all.reduce((sum, n) => sum + n, 0) / all.length;
const near = (cell: number, at: number, reach: number) =>
  Math.max(0, 1 - Math.abs(cell + 0.5 - at) / reach);

/** How well metal of this heat gives under the hammer. */
export const softOf = (heat: number): number =>
  heat > 0.62 ? 1 : heat > 0.24 ? 0.25 + ((heat - 0.24) / 0.38) * 0.75 : 0;

export function newJob(kind: Job['kind'], mix: Mix): Job {
  const job: Job = {
    mix,
    kind,
    step: 'melt',
    rest: 0,
    marks: [],
    heat: 0,
    on: false,
    flow: 0,
    time: 0,
    good: 0,
    bad: 0,
    cells: [],
    outline: [],
    warm: [],
    faults: 0,
    heats: 0,
    last: -ARM,
    at: -1,
  };
  begin(job, 'melt');
  return job;
}

function begin(job: Job, step: Step) {
  job.step = step;
  job.rest = step === 'melt' ? 30 : REST;
  job.on = false;
  job.flow = 0;
  job.time = 0;
  job.good = 0;
  job.bad = 0;
  job.faults = 0;
  job.heats = 0;
  job.last = -ARM;
  job.at = -1;
  job.heat = step === 'melt' ? 0.12 : step === 'edge' ? 0 : 1.08;
  job.cells =
    step === 'shape' || step === 'edge' ? Array(CELLS).fill(step === 'shape' ? RAW : 0) : [];
  job.warm = step === 'edge' ? Array(CELLS).fill(0) : [];
}

/** Ends the step with a mark; `true` when it was the last. */
function finish(job: Job, mark: number, emit: (event: Event) => void): boolean {
  const given = Math.round(clamp(mark, 0.1, 1) * 100) / 100;
  if (job.step === 'shape') job.outline = job.cells.map((c) => Math.round(c * 100) / 100);
  emit({ kind: 'mark', step: job.step, mark: given });
  job.marks.push(given);
  const next = STEPS[job.marks.length];
  if (!next) return true;
  begin(job, next);
  return false;
}

export function markOf(job: Job, tools: Record<string, number>): number {
  switch (job.step) {
    case 'melt':
      return 1 - Math.min(0.6, job.bad * 0.13) - job.faults * 0.06;
    case 'shape': {
      const off = mean(
        job.cells.map((c) => (c < FULL ? FULL - c : c > OVER ? (c - OVER) * 1.4 : 0)),
      );
      return 1 - off * 2.6 - job.faults * 0.04 - Math.max(0, job.heats - 2) * 0.03;
    }
    case 'quench': {
      const tool = tools['be-toi'] ?? 0;
      const dip = Math.max(0, Math.abs(job.good - quenchAt(job.mix.metals)) - quenchBand(tool));
      const lift = Math.max(0, Math.abs(job.flow - UNDER) - underBand(tool));
      return 1 - Math.min(0.5, dip * 3) - Math.min(0.4, lift * 0.6) - job.faults * 0.15;
    }
    case 'edge': {
      const off = mean(job.cells.map((c) => (c < KEEN ? KEEN - c : c > THIN ? c - THIN : 0)));
      return 1 - off * 1.2 - job.faults * 0.05;
    }
  }
}

/** The player is done, or the apprentice takes over. Returns whether the weapon is ready. */
export function end(
  job: Job,
  tools: Record<string, number>,
  helper: boolean,
  emit: (event: Event) => void,
): boolean {
  if (job.rest > 0) return false;
  if (helper) {
    const mark = HELPER[tools.phu ?? 0] ?? 0;
    if (!mark) return false;
    if (job.step === 'shape')
      job.cells = job.cells.map((_, i) => 1 + (1 - mark) * 0.35 * cos(i * 2.4));
    return finish(job, mark, emit);
  }
  const ready =
    (job.step === 'shape' && mean(job.cells) >= 0.7) ||
    (job.step === 'edge' && mean(job.cells) >= 0.45);
  if (!ready) {
    emit({ kind: 'no' });
    return false;
  }
  return finish(job, markOf(job, tools), emit);
}

export function hold(
  job: Job,
  on: boolean,
  tools: Record<string, number>,
  emit: (event: Event) => void,
): boolean {
  if (job.rest > 0 || job.on === on || job.step === 'edge') return false;
  if (job.step === 'quench' && !on) {
    job.on = false;
    emit({ kind: 'hold', on });
    return finish(job, markOf(job, tools), emit);
  }
  job.on = on;
  if (job.step === 'shape' && on) job.heats++;
  if (job.step === 'quench') job.good = job.heat;
  emit({ kind: 'hold', on });
  return false;
}

/** A blow at `x` thousandths of the length. */
export function hit(
  job: Job,
  x: number,
  p: number,
  tools: Record<string, number>,
  emit: (event: Event) => void,
): void {
  if (job.step !== 'shape' || job.rest > 0 || job.on || job.time - job.last < ARM) return;
  job.last = job.time;
  const soft = softOf(job.heat);
  const at = (x / 1000) * CELLS;
  const strength = (0.22 + 0.78 * (p / 100)) * soft * 0.3 * (1 + 0.14 * (tools.bua ?? 0));
  let over = false;
  job.cells = job.cells.map((cell, i) => {
    const more = strength * near(i, at, 2.3);
    const now = Math.min(1.4, cell + more);
    if (more > 0.01 && now > OVER) over = true;
    return Math.round(now * 1000) / 1000;
  });
  if (soft === 0) job.faults++;
  emit({ kind: 'hit', x, p, soft, cold: soft === 0, over });
}

/** One tick of the step. Returns whether the weapon is ready. */
export function run(
  job: Job,
  tools: Record<string, number>,
  emit: (event: Event) => void,
): boolean {
  if (job.rest > 0) {
    job.rest--;
    if (job.rest === 0) emit({ kind: 'begin' });
    return false;
  }
  job.time++;
  switch (job.step) {
    case 'melt': {
      job.flow = (job.flow + (job.on ? 0.95 : -0.62) * DT) * 0.982;
      job.heat += job.flow * DT;
      if (job.heat < 0.02 || job.heat > 1.12) {
        job.heat = clamp(job.heat, 0.02, 1.12);
        job.flow = 0;
      }
      if (Math.abs(job.heat - meltAim(job)) <= meltBand(tools.be ?? 0)) job.good += DT;
      else if (job.good > 0) job.bad += DT;
      if (job.heat > 1 && job.time % 30 === 0) burn(job, emit);
      if (job.good >= MELT_SECONDS || job.time > MELT_LONGEST * TICK_RATE)
        return finish(job, job.good >= MELT_SECONDS ? markOf(job, tools) : 0.2, emit);
      return false;
    }
    case 'shape':
      if (job.on) {
        job.heat = Math.min(1.15, job.heat + 0.4 * DT);
        if (job.heat > 1.03 && job.time % 24 === 0) burn(job, emit);
      } else {
        job.heat = Math.max(0, job.heat - 0.062 * (1 - 0.11 * (tools.de ?? 0)) * DT);
      }
      if (job.cells.every((c) => c >= FULL)) return finish(job, markOf(job, tools), emit);
      return false;
    case 'quench':
      if (job.on) {
        job.flow += DT;
        job.heat = Math.max(0, job.heat - 0.5 * DT);
        if (job.flow >= UNDER_LONGEST) return finish(job, markOf(job, tools), emit);
      } else {
        job.heat -= 0.12 * DT;
        if (job.heat < 0.2) {
          job.heat = 1.08;
          burn(job, emit);
        }
      }
      return false;
    case 'edge': {
      const tool = tools['da-mai'] ?? 0;
      for (let i = 0; i < CELLS; i++) {
        const k = job.at < 0 ? 0 : near(i, job.at, 1.4);
        job.cells[i] = Math.min(1.5, (job.cells[i] as number) + k * (1.15 + 0.17 * tool) * DT);
        const warm = Math.max(0, (job.warm[i] as number) + (k * (1.25 - 0.1 * tool) - 0.3) * DT);
        job.warm[i] = warm > 1 ? 0.5 : warm;
        if (warm > 1) burn(job, emit);
      }
      if (job.cells.every((c) => c >= KEEN)) return finish(job, markOf(job, tools), emit);
      return false;
    }
  }
}

function burn(job: Job, emit: (event: Event) => void) {
  job.faults++;
  emit({ kind: 'burn' });
}
