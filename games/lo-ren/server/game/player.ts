/** A steady hand at the four steps, for tests, demos and pictures: what it would press this tick. */
import { quenchAt } from './craft.js';
import { CELLS, type Input, type Job } from './model.js';
import { FULL, KEEN, meltAim, UNDER } from './steps.js';

export function work(job: Job): Input | null {
  if (job.rest > 0) return null;
  const turn = (on: boolean): Input | null => (job.on === on ? null : { act: 'hold', on });
  switch (job.step) {
    case 'melt':
      return turn(job.heat + job.flow * 0.45 < meltAim(job));
    case 'shape': {
      if (job.on) return job.heat > 0.98 ? turn(false) : null;
      if (job.heat < 0.5) return turn(true);
      if (job.time - job.last < 16) return null;
      // Where the two cells around lack most.
      let at = 0;
      let most = 0;
      for (let x = 0; x <= CELLS * 2; x++) {
        const lack = job.cells.reduce(
          (sum, c, i) =>
            sum + Math.max(0, FULL + 0.03 - c) * Math.max(0, 1 - Math.abs(i + 0.5 - x / 2)),
          0,
        );
        if (lack > most) {
          most = lack;
          at = x / 2;
        }
      }
      return {
        act: 'hit',
        x: Math.round((at / CELLS) * 1000),
        p: Math.round(Math.min(1, most * 1.7) * 100),
      };
    }
    case 'quench':
      if (job.on) return job.flow >= UNDER ? turn(false) : null;
      return job.heat <= quenchAt(job.mix.metals) ? turn(true) : null;
    case 'edge': {
      if (job.time % 5) return null;
      let at = -1;
      let best = 0;
      job.cells.forEach((c, i) => {
        const want = Math.max(0, KEEN + 0.02 - c) * (1 - (job.warm[i] ?? 0)) ** 2;
        if (want > best) {
          best = want;
          at = i;
        }
      });
      return { act: 'grind', x: at < 0 ? -1 : Math.round(((at + 0.5) / CELLS) * 1000) };
    }
  }
}
