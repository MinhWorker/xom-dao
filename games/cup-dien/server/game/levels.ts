import { DATA } from './data.js';
import { SIDES } from './hex.js';
import type { Cell, Level, Line } from './model.js';

/** The neighbourhoods, in order; each brings something new. */
export const PLACES = [
  { name: 'Hẻm Cụt', levels: 12 },
  { name: 'Xóm Trũng', levels: 12 },
  { name: 'Ngã Ba', levels: 12 },
  { name: 'Xóm Chợ', levels: 12 },
] as const;

/**
 * A level is one line: its par, then its cells as `kind q,r details`, parted by `;`.
 *   S line arms · H line arms · P (puddle) · B wire[+wire] goal [!] (bolted) [~cell] (geared)
 */
export function readLevel(text: string): Level {
  const [par = '', ...rest] = text.split(';');
  return { par: Number(par), cells: rest.map(readCell) };
}

function readCell(text: string): Cell {
  const [kind, at = '', ...more] = text.split(' ');
  const [q = 0, r = 0] = at.split(',').map(Number);
  if (kind === 'P') return { kind: 'puddle', q, r };
  if (kind === 'S' || kind === 'H') {
    const line = Number(more[0]) as Line;
    return { kind: kind === 'S' ? 'source' : 'house', q, r, line, arms: Number(more[1]) };
  }
  const [wires = '', goal = '0', ...marks] = more;
  const gear = marks.find((m) => m.startsWith('~'));
  return {
    kind: 'box',
    q,
    r,
    wires: wires.split('+').map(Number),
    goal: Number(goal) % SIDES,
    bolted: marks.includes('!'),
    gear: gear ? Number(gear.slice(1)) : -1,
  };
}

export function writeLevel({ par, cells }: Level): string {
  const lines = cells.map((c) => {
    const at = `${c.q},${c.r}`;
    if (c.kind === 'puddle') return `P ${at}`;
    if (c.kind !== 'box') return `${c.kind === 'source' ? 'S' : 'H'} ${at} ${c.line} ${c.arms}`;
    const marks = `${c.bolted ? ' !' : ''}${c.gear >= 0 ? ` ~${c.gear}` : ''}`;
    return `B ${at} ${c.wires.join('+')} ${c.goal}${marks}`;
  });
  return [par, ...lines].join(';');
}

export const LEVELS: readonly Level[] = DATA.map(readLevel);

/** Which neighbourhood a level is in, and its number there, both from 0. */
export function placeOf(level: number): { place: number; number: number } {
  let number = level;
  for (let place = 0; place < PLACES.length; place++) {
    const { levels } = PLACES[place] as (typeof PLACES)[number];
    if (number < levels) return { place, number };
    number -= levels;
  }
  return { place: PLACES.length - 1, number };
}
