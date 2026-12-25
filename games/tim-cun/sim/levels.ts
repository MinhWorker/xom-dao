/**
 * Makes the levels of one place: `npm run levels` writes `server/game/data.ts` from all of them. Each starts as a
 * random yard and is changed cell by cell for as long as that makes it harder, until it has the pushes its turn
 * in the place asks for.
 */
import { readLevel } from '../server/game/levels.js';
import { type Field, move, search, yardOf } from '../server/game/yard.js';

interface Plan {
  /** Cells that may stand in the yard besides floor, wall and crates. */
  extra: string;
  pups: [number, number];
  sizes: [number, number][];
  /** Pushes wanted from the first level to the twelfth. */
  par: number[];
  /** What the best way has to make use of. */
  uses: (used: Used) => boolean;
}
interface Used {
  crates: number;
  barrels: number;
  sunk: number;
  gates: number;
}

const SMALL: [number, number] = [6, 5];
const MIDDLE: [number, number] = [7, 5];
const LARGE: [number, number] = [8, 6];
const PLANS: Record<string, Plan> = {
  hem: {
    extra: '',
    pups: [1, 1],
    sizes: [[5, 4], SMALL, MIDDLE, LARGE],
    par: [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 13, 15],
    uses: () => true,
  },
  kenh: {
    extra: '~~~',
    pups: [1, 1],
    sizes: [SMALL, MIDDLE, MIDDLE, LARGE],
    par: [2, 4, 5, 6, 7, 8, 9, 10, 12, 13, 15, 17],
    uses: (u) => u.sunk > 0,
  },
  kho: {
    extra: '_=_=',
    pups: [1, 1],
    sizes: [SMALL, MIDDLE, MIDDLE, LARGE],
    par: [2, 4, 5, 6, 8, 9, 10, 12, 13, 15, 17, 19],
    uses: (u) => u.gates > 0,
  },
  cang: {
    extra: 'ooo~',
    pups: [1, 1],
    sizes: [SMALL, MIDDLE, LARGE, LARGE],
    par: [2, 3, 5, 6, 7, 8, 9, 11, 12, 14, 16, 18],
    uses: (u) => u.barrels > 0,
  },
  cho: {
    extra: 'o~_=',
    pups: [2, 3],
    sizes: [MIDDLE, MIDDLE, LARGE, LARGE],
    par: [4, 6, 7, 8, 9, 11, 12, 14, 16, 18, 20, 22],
    uses: (u) => Number(u.barrels > 0) + Number(u.sunk > 0) + Number(u.gates > 0) > 1,
  },
};

const name = process.argv[2] ?? 'hem';
const plan = PLANS[name] as Plan;
let seed = [...name].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
const random = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};
const below = (n: number) => Math.floor(random() * n);

interface Rated {
  cells: string[];
  par: number;
  used: Used;
  count: number;
}

const written = (cells: string[], width: number) =>
  Array.from({ length: cells.length / width }, (_, y) =>
    cells.slice(y * width, (y + 1) * width).join(''),
  ).join('/');

function usedOn(
  field: Field,
  way: NonNullable<ReturnType<typeof search>['way']>,
): Used & { pushes: number } {
  const used = { crates: 0, barrels: 0, sunk: 0, gates: 0, pushes: 0 };
  let yard = yardOf(field);
  for (const dir of way) {
    const step = move(field, yard, dir);
    if (step.push) {
      used.pushes++;
      if (step.push.sunk) used.sunk++;
      if (field.boxes[step.push.box]?.kind === 'barrel') used.barrels++;
      else used.crates++;
    }
    if (field.ground[step.to] === 'gate') used.gates++;
    yard = step.yard;
  }
  return used;
}

function rate(cells: string[], width: number, most: number): Rated | null {
  const has = (c: string) => cells.filter((x) => x === c).length;
  if (has('k') !== 1) return null;
  const pups = has('p');
  if (pups < plan.pups[0] || pups > plan.pups[1]) return null;
  if (
    has('_') + has('B') + has('O') > 2 ||
    has('=') > 2 ||
    !has('=') !== !(has('_') + has('B') + has('O'))
  )
    return null;
  if (has('b') + has('o') > 7 || has('#') > cells.length * 0.42 || has('~') > 6) return null;
  const field = readLevel(written(cells, width));
  const { way, count } = search(field, yardOf(field), most);
  if (!way) return null;
  const { pushes, ...used } = usedOn(field, way);
  return { cells, par: pushes, used, count };
}

const worth = (r: Rated) =>
  r.par + (plan.uses(r.used) ? 4 : 0) + Math.min(2, Math.log10(r.count) / 2);

/** Takes away whatever changes nothing. */
function tidy(r: Rated, width: number, most: number): Rated {
  let best = r;
  for (let i = 0; i < r.cells.length; i++) {
    if (!'bo~_='.includes(best.cells[i] as string)) continue;
    const cells = [...best.cells];
    cells[i] = '.';
    const less = rate(cells, width, most);
    if (less && less.par === best.par && plan.uses(less.used)) best = less;
  }
  return best;
}

/** Walls wherever nobody and nothing can ever come. */
function fill(r: Rated, width: number): string[] {
  const field = readLevel(written(r.cells, width));
  const { touched } = search(field, yardOf(field), 40_000, true);
  return r.cells.map((c, i) => ('.~_='.includes(c) && !touched.has(i) ? '#' : c));
}

function make(want: number, size: [number, number]): Rated | null {
  const [width, height] = size;
  const most = 6000;
  const palette = `..###bbb${plan.extra}`;
  const fresh = () => {
    const cells = Array.from({ length: width * height }, () => {
      const r = random();
      return r < 0.55 ? '.' : r < 0.8 ? '#' : (palette[below(palette.length)] as string);
    });
    const spots = cells.map((_, i) => i).sort(() => random() - 0.5);
    cells[spots.pop() as number] = 'k';
    for (let n = 0; n < plan.pups[0] + below(plan.pups[1] - plan.pups[0] + 1); n++)
      cells[spots.pop() as number] = 'p';
    return cells;
  };
  let now: Rated | null = null;
  for (let n = 0; n < 400 && !now; n++) now = rate(fresh(), width, most);
  if (!now) return null;
  for (let n = 0, idle = 0; n < 1500 && idle < 350; n++) {
    if (now.par >= want && plan.uses(now.used)) break;
    const cells: string[] = [...now.cells];
    for (let k = 1 + below(3); k > 0; k--) {
      const [a, b] = [below(cells.length), below(cells.length)];
      if (random() < 0.45 || 'kp'.includes(cells[a] as string)) {
        [cells[a], cells[b]] = [cells[b] as string, cells[a] as string];
      } else cells[a] = palette[below(palette.length)] as string;
    }
    const next = rate(cells, width, most);
    if (!next || next.par > want + 1 || worth(next) < worth(now)) {
      idle++;
      continue;
    }
    if (worth(next) > worth(now)) idle = 0;
    now = next;
  }
  if (now.par < want || now.par > want + 1 || !plan.uses(now.used)) return null;
  return tidy(now, width, most);
}

const until = Date.now() + 1000 * Number(process.env.SECONDS ?? 150);
const lines: { par: number; line: string }[] = [];
plan.par.forEach((want, i) => {
  const size = plan.sizes[Math.floor((i / plan.par.length) * plan.sizes.length)] as [
    number,
    number,
  ];
  const stop = Date.now() + ((until - Date.now()) * (i + 2)) / 90;
  const good: Rated[] = [];
  let lower = want;
  while (good.length < 5) {
    if (Date.now() > stop && good.length) break;
    if (Date.now() > stop + 4000 * (want - lower + 1)) lower--;
    const one = make(lower, size);
    if (!one) continue;
    const field = readLevel(written(one.cells, size[0]));
    // A hint has to be able to look at every position there is.
    if (search(field, yardOf(field), 40_000, true).count >= 40_000) continue;
    good.push(one);
  }
  // Of a few, the one with the most to go wrong and the least clutter.
  const clutter = (r: Rated) => r.cells.filter((c) => 'bo~'.includes(c)).length;
  good.sort(
    (a, b) => Math.log(b.count) - clutter(b) * 0.25 - Math.log(a.count) + clutter(a) * 0.25,
  );
  const best = good[0] as Rated;
  const line = `    '${written(fill(best, size[0]), size[0])} ${best.par}',`;
  lines.push({ par: best.par, line });
  console.error(name, i + 1, want, line);
});
lines.sort((a, b) => a.par - b.par);
console.log(`  ${name}: [\n${lines.map((l) => l.line).join('\n')}\n  ],`);
