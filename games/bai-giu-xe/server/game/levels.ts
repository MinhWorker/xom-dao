/** How a level is written in `data.ts`, and read. */
import { DIRS, type Dir, type Kind, type Lot, type Move } from './lot.js';

export interface Level extends Lot {
  /** The most customers served by one move that this level asks for. */
  chain: number;
  /** A way with such a chain in it, with the fewest moves there are. */
  way: Move[];
  /** Its length. */
  par: number;
}

const KIND: Record<string, Kind> = { m: 'may', d: 'dap', l: 'lo', g: 'gac' };
const LETTER: Record<Kind, string> = { may: 'm', dap: 'd', lo: 'l', gac: 'g' };
const letter = (n: number) => String.fromCharCode(97 + n);
const number = (c = 'a') => c.charCodeAt(0) - 97;

/**
 * `map fences bays vehicles queue chain way`: the map's rows joined by `/` (`.` free, `#` blocked); the fenced
 * sides or `-`; vehicles joined by `,`, each `m0R31` for its kind, colour, facing and its nose's x and y, with `!` when
 * it is chained; a colour for each customer; moves as `aR`, the vehicle by its letter.
 */
export function readLevel(written: string): Level {
  const [map = '', fences = '', bays = '', vehicles = '', queue = '', chain = '', moves = ''] =
    written.split(' ');
  const rows = map.split('/');
  const width = rows[0]?.length ?? 0;
  const way = (moves.match(/../g) ?? []).map((m) => ({
    vehicle: number(m[0]),
    dir: m[1] as Dir,
  }));
  return {
    width,
    height: rows.length,
    blocked: [...rows.join('')].map((c) => c === '#'),
    fences: DIRS.filter((d) => fences.includes(d)),
    bays: Number(bays),
    vehicles: vehicles.split(',').map((v) => ({
      kind: KIND[v.charAt(0)] ?? 'may',
      colour: Number(v[1]),
      dir: v[2] as Dir,
      nose: Number(v[4]) * width + Number(v[3]),
      locked: v.endsWith('!'),
    })),
    queue: [...queue].map(Number),
    chain: Number(chain),
    way,
    par: way.length,
  };
}

export function writeLevel(lot: Lot, chain: number, way: readonly Move[]): string {
  const { width, height } = lot;
  const rows = Array.from({ length: height }, (_, y) =>
    lot.blocked
      .slice(y * width, (y + 1) * width)
      .map((is) => (is ? '#' : '.'))
      .join(''),
  );
  return [
    rows.join('/'),
    lot.fences.join('') || '-',
    lot.bays,
    lot.vehicles
      .map(
        (v) =>
          `${LETTER[v.kind]}${v.colour}${v.dir}${v.nose % width}${Math.floor(v.nose / width)}${v.locked ? '!' : ''}`,
      )
      .join(),
    lot.queue.join(''),
    chain,
    way.map((m) => letter(m.vehicle) + m.dir).join(''),
  ].join(' ');
}
