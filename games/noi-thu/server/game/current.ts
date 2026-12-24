/** The river's currents: after each pair the tiles drift along lanes until something stops them. */
import { POLE, WATER, WEED } from './model.js';

export type Flow =
  | 'still'
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  /** Odd rows one way, even rows the other. */
  | 'zigzag'
  /** Columns the same way. */
  | 'weave'
  /** From the middle to both banks, and from both banks to the middle. */
  | 'apart'
  | 'together'
  | 'split'
  | 'gather'
  /** Round and round, in rings. */
  | 'whirl';

const range = (from: number, to: number) => {
  const step = from <= to ? 1 : -1;
  return Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => from + i * step);
};

/** The lanes of a current as lists of cells, the one the water runs to first. */
export function lanesOf(flow: Flow, w: number, h: number): number[][] {
  const row = (y: number, xs: number[]) => xs.map((x) => y * w + x);
  const column = (x: number, ys: number[]) => ys.map((y) => y * w + x);
  const rows = range(0, h - 1);
  const columns = range(0, w - 1);
  const halfW = Math.floor(w / 2);
  const halfH = Math.floor(h / 2);
  switch (flow) {
    case 'still':
      return [];
    case 'left':
      return rows.map((y) => row(y, columns));
    case 'right':
      return rows.map((y) => row(y, [...columns].reverse()));
    case 'up':
      return columns.map((x) => column(x, rows));
    case 'down':
      return columns.map((x) => column(x, [...rows].reverse()));
    case 'zigzag':
      return rows.map((y) => row(y, y % 2 ? columns : [...columns].reverse()));
    case 'weave':
      return columns.map((x) => column(x, x % 2 ? rows : [...rows].reverse()));
    case 'apart':
      return rows.flatMap((y) => [row(y, range(0, halfW - 1)), row(y, range(w - 1, halfW))]);
    case 'together':
      return rows.flatMap((y) => [row(y, range(halfW - 1, 0)), row(y, range(halfW, w - 1))]);
    case 'split':
      return columns.flatMap((x) => [
        column(x, range(0, halfH - 1)),
        column(x, range(h - 1, halfH)),
      ]);
    case 'gather':
      return columns.flatMap((x) => [
        column(x, range(halfH - 1, 0)),
        column(x, range(halfH, h - 1)),
      ]);
    case 'whirl':
      return range(0, Math.ceil(Math.min(w, h) / 2) - 1).map((ring) => {
        const [l, t, r, b] = [ring, ring, w - 1 - ring, h - 1 - ring];
        if (t === b) return row(t, range(l, r));
        if (l === r) return column(l, range(t, b));
        return [
          ...row(t, range(l, r)).reverse(),
          ...column(l, range(t + 1, b)),
          ...row(b, range(l + 1, r)),
          ...column(r, range(b - 1, t + 1)).filter(() => b - 1 >= t + 1),
        ];
      });
  }
}

/** Lets the tiles drift, in place. */
export function drift(cells: number[], flow: Flow, w: number, h: number): void {
  for (const lane of lanesOf(flow, w, h)) {
    let free = 0;
    lane.forEach((cell, i) => {
      const what = cells[cell] as number;
      if (what === POLE || what === WEED) free = i + 1;
      else if (what !== WATER) {
        const to = lane[free++] as number;
        if (to === cell) return;
        cells[to] = what;
        cells[cell] = WATER;
      }
    });
  }
}
