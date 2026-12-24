/** How a level is written in `data.ts`, and read. */
import type { Dir, Field, Ground, Kind } from './herd.js';

export interface Level extends Field {
  /** The fewest swipes that bring everyone home, and one way to do it in as many. */
  par: number;
  way: Dir[];
}

const GROUND: Record<string, Ground> = {
  '.': 'mud',
  '#': 'rice',
  o: 'stump',
  '~': 'ditch',
  h: 'mud',
  v: 'mud',
};
const KIND: Record<string, Kind> = { T: 'trau', N: 'nghe', L: 'li' };
const LETTER = { trau: 'T', nghe: 'N', li: 'L' } as const;

/**
 * `rows beasts way`: rows from the top, joined by `/` (`.` mud, `#` rice, `o` a stump, `~` ditch, `h` hay,
 * `v` a duck on mud); beasts joined by `,`, each `T0312` for a kind, then x and y of where it starts and of its
 * pen (`N` a calf, `L` a stubborn one).
 */
export function readLevel(written: string): Level {
  const [map = '', herd = '', way = ''] = written.split(' ');
  const rows = map.split('/');
  const width = rows[0]?.length ?? 0;
  const cells = rows.join('');
  const all = (c: string) => [...cells].flatMap((at, i) => (at === c ? [i] : []));
  return {
    width,
    height: rows.length,
    ground: [...cells].map((c) => GROUND[c] ?? 'mud'),
    beasts: herd.split(',').map((b) => {
      const [x = 0, y = 0, px = 0, py = 0] = [...b.slice(1)].map(Number);
      return { kind: KIND[b.charAt(0)] ?? 'trau', from: y * width + x, pen: py * width + px };
    }),
    ducks: all('v'),
    hay: all('h'),
    par: way.length,
    way: [...way] as Dir[],
  };
}

export function writeLevel(field: Field, way: readonly Dir[]): string {
  const { width, height, ground, beasts, ducks, hay } = field;
  const char = (i: number) =>
    ducks.includes(i)
      ? 'v'
      : hay.includes(i)
        ? 'h'
        : { mud: '.', rice: '#', stump: 'o', ditch: '~' }[ground[i] ?? 'mud'];
  const rows = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => char(y * width + x)).join(''),
  );
  const spot = (i: number) => `${i % width}${Math.floor(i / width)}`;
  const herd = beasts.map((b) => LETTER[b.kind] + spot(b.from) + spot(b.pen));
  return `${rows.join('/')} ${herd.join()} ${way.join('')}`;
}
