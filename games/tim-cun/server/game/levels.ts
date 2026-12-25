/** How a level is written in `data.ts`, and read. */
import type { Field, Ground, Kind } from './yard.js';

export interface Level extends Field {
  /** The fewest pushes that open the way to every puppy. */
  par: number;
}

const GROUND: Record<string, Ground> = { '#': 'wall', '~': 'water', _: 'plate', '=': 'gate' };
const BOX: Record<string, Kind> = { b: 'crate', B: 'crate', o: 'barrel', O: 'barrel' };

/**
 * `rows par`: rows from the top, joined by `/`: `.` floor, `#` a wall, `~` water, `_` a plate, `=` a gate, `k` the
 * kid, `p` a puppy, `b` a crate, `o` a barrel (`B` and `O` on a plate).
 */
export function readLevel(written: string): Level {
  const [map = '', par = '0'] = written.split(' ');
  const rows = map.split('/');
  const cells = [...rows.join('')];
  return {
    width: rows[0]?.length ?? 0,
    height: rows.length,
    ground: cells.map((c) => (c === 'B' || c === 'O' ? 'plate' : (GROUND[c] ?? 'floor'))),
    start: cells.indexOf('k'),
    boxes: cells.flatMap((c, at) => (BOX[c] ? [{ kind: BOX[c], at }] : [])),
    pups: cells.flatMap((c, i) => (c === 'p' ? [i] : [])),
    par: Number(par),
  };
}
