import type { Flow } from './current.js';
import { MOST_H, MOST_W } from './model.js';

export interface Level {
  market: number;
  /** Its number within the market, from 0. */
  index: number;
  w: number;
  h: number;
  /** By cell: `o` a tile, `.` water, `#` a pole, `~` water hyacinth. */
  map: string;
  /** How many kinds of animals come. */
  kinds: number;
  /** The currents, one after another; the next comes after `every` pairs. */
  flows: Flow[];
  every: number;
  hats: number;
  suns: number;
  /** The time until the market closes. */
  seconds: number;
}

/** The floating markets in the order they are visited, each at its own time of the day. */
export const MARKETS = [
  { id: 'cairang', name: 'Cái Răng', time: 'Bình minh' },
  { id: 'phongdien', name: 'Phong Điền', time: 'Sáng sớm' },
  { id: 'caibe', name: 'Cái Bè', time: 'Giữa trưa' },
  { id: 'nganam', name: 'Ngã Năm', time: 'Xế chiều' },
  { id: 'longxuyen', name: 'Long Xuyên', time: 'Hoàng hôn' },
  { id: 'ngabay', name: 'Ngã Bảy', time: 'Đêm rằm' },
] as const;

interface Plan {
  /** Rows of the map, or its size when it is full of tiles. */
  map: string[] | [number, number];
  kinds: number;
  flow?: Flow | Flow[];
  every?: number;
  hats?: number;
  suns?: number;
  /** Seconds for each pair. */
  pace: number;
}

const PLANS: Plan[][] = [
  [
    { map: [6, 4], kinds: 6, pace: 8 },
    { map: [8, 4], kinds: 7, pace: 7 },
    { map: [8, 5], kinds: 8, flow: 'down', pace: 7 },
    { map: [8, 6], kinds: 10, flow: 'left', pace: 6.6 },
    { map: [10, 6], kinds: 12, flow: 'up', suns: 2, pace: 6.4 },
    { map: [10, 6], kinds: 13, flow: 'right', suns: 2, pace: 6.2 },
    { map: [10, 7], kinds: 14, flow: 'down', suns: 2, pace: 6 },
    { map: [12, 7], kinds: 16, flow: 'left', suns: 3, pace: 5.8 },
  ],
  [
    {
      map: ['oooooooo', 'oo~oo~oo', 'oo~oo~oo', 'oooooooo', 'oooooooo'],
      kinds: 9,
      suns: 1,
      pace: 6.8,
    },
    {
      map: ['oooooooooo', 'oooo~~oooo', 'ooo~oo~ooo', 'oooo~~oooo', 'oooooooooo'],
      kinds: 11,
      flow: 'down',
      suns: 1,
      pace: 6.6,
    },
    { map: [10, 6], kinds: 13, flow: 'zigzag', suns: 2, pace: 6.2 },
    {
      map: ['ooo~oo~ooo', 'ooo~oo~ooo', 'ooo~oo~ooo', 'ooo~oo~ooo', 'ooo~oo~ooo', 'ooo~oo~ooo'],
      kinds: 11,
      flow: 'right',
      suns: 2,
      pace: 6.4,
    },
    { map: [12, 6], kinds: 15, flow: 'weave', suns: 2, pace: 6 },
    {
      map: [
        'oooooooooo',
        '~~oooooo~~',
        'oooooooooo',
        'oooooooooo',
        'oooooooooo',
        '~~oooooo~~',
        'oooooooooo',
      ],
      kinds: 14,
      flow: 'up',
      suns: 2,
      pace: 6,
    },
    {
      map: [
        'oooooooooooo',
        'o~~oooooo~~o',
        'o~oooooooo~o',
        'oooooooooooo',
        'o~oooooooo~o',
        'o~~oooooo~~o',
        'oooooooooooo',
      ],
      kinds: 16,
      flow: 'zigzag',
      suns: 3,
      pace: 5.8,
    },
    {
      map: [
        'oooooooooooo',
        'oo~oo~~oo~oo',
        'oooooooooooo',
        'o~oo~oo~oo~o',
        'o~oo~oo~oo~o',
        'oooooooooooo',
        'oo~oo~~oo~oo',
        'oooooooooooo',
      ],
      kinds: 17,
      flow: 'left',
      suns: 3,
      pace: 5.8,
    },
  ],
  [
    { map: [8, 6], kinds: 10, hats: 8, suns: 1, pace: 6.8 },
    { map: [10, 6], kinds: 12, flow: 'apart', hats: 6, suns: 2, pace: 6.4 },
    { map: [10, 6], kinds: 13, flow: 'together', hats: 10, suns: 2, pace: 6.4 },
    { map: [12, 6], kinds: 15, flow: 'split', hats: 12, suns: 2, pace: 6 },
    { map: [12, 7], kinds: 16, flow: 'down', hats: 20, suns: 3, pace: 6 },
    {
      map: [
        'oooo~oo~oooo',
        'ooo~oooo~ooo',
        'oo~oooooo~oo',
        'oo~oooooo~oo',
        'ooo~oooo~ooo',
        'oooo~oo~oooo',
      ],
      kinds: 13,
      flow: 'together',
      hats: 12,
      suns: 2,
      pace: 6,
    },
    { map: [12, 8], kinds: 19, flow: 'gather', hats: 18, suns: 3, pace: 5.6 },
    { map: [14, 7], kinds: 20, flow: 'apart', hats: 28, suns: 3, pace: 5.6 },
  ],
  [
    {
      map: ['..oooooo..', '.oooooooo.', 'oooo##oooo', 'oooo##oooo', '.oooooooo.', '..oooooo..'],
      kinds: 10,
      suns: 1,
      pace: 6.6,
    },
    {
      map: ['oooooooooo', 'oo#oooo#oo', 'oooooooooo', 'oooooooooo', 'oo#oooo#oo', 'oooooooooo'],
      kinds: 12,
      flow: 'down',
      suns: 2,
      pace: 6.4,
    },
    {
      map: [
        '.....oo.....',
        '...oooooo...',
        '.oooooooooo.',
        'oooooooooooo',
        'oooooooooooo',
        '.oooooooooo.',
        '...oooooo...',
        '.....oo.....',
      ],
      kinds: 13,
      flow: 'together',
      suns: 2,
      pace: 6,
    },
    {
      map: [
        'oooo..oooo',
        'oooo..oooo',
        'oooo##oooo',
        '..#oooo#..',
        'oooo##oooo',
        'oooo..oooo',
        'oooo..oooo',
      ],
      kinds: 13,
      flow: 'apart',
      hats: 8,
      suns: 2,
      pace: 6,
    },
    {
      map: [
        'oooooooooooo',
        'o~o#oooo#o~o',
        'oooooooooooo',
        'ooo#o~~o#ooo',
        'oooooooooooo',
        'o~o#oooo#o~o',
        'oooooooooooo',
      ],
      kinds: 15,
      flow: 'right',
      suns: 2,
      pace: 5.8,
    },
    {
      map: [
        '..oooooooooo..',
        '.oooooooooooo.',
        'oo#oooooooo#oo',
        'oooooo##oooooo',
        'oo#oooooooo#oo',
        '.oooooooooooo.',
        '..oooooooooo..',
      ],
      kinds: 17,
      flow: 'split',
      hats: 10,
      suns: 3,
      pace: 5.6,
    },
    {
      map: [
        'oo..oooo..oo',
        'ooo#oooo#ooo',
        'oooooooooooo',
        '.o#oo~~oo#o.',
        '.o#oo~~oo#o.',
        'oooooooooooo',
        'ooo#oooo#ooo',
        'oo..oooo..oo',
      ],
      kinds: 15,
      flow: 'gather',
      hats: 12,
      suns: 3,
      pace: 5.6,
    },
    {
      map: [
        'oooooooooooooo',
        'oo#oo#oo#oo#oo',
        'oooooooooooooo',
        '~oooooooooooo~',
        '~oooooooooooo~',
        'oooooooooooooo',
        'oo#oo#oo#oo#oo',
        'oooooooooooooo',
      ],
      kinds: 21,
      flow: 'zigzag',
      hats: 12,
      suns: 3,
      pace: 5.4,
    },
  ],
  [
    { map: [10, 6], kinds: 12, flow: ['left', 'right'], every: 6, suns: 2, pace: 6.4 },
    { map: [10, 6], kinds: 13, flow: ['down', 'up'], every: 5, suns: 2, pace: 6.2 },
    {
      map: [12, 6],
      kinds: 14,
      flow: ['left', 'down', 'right', 'up'],
      every: 6,
      suns: 2,
      pace: 6,
    },
    {
      map: [
        'oooooo~~oooooo',
        'oooooo~~oooooo',
        'oooooooooooooo',
        'oooooooooooooo',
        'oooooo~~oooooo',
        'oooooo~~oooooo',
      ],
      kinds: 16,
      flow: ['apart', 'together'],
      every: 6,
      suns: 2,
      pace: 5.8,
    },
    {
      map: [12, 7],
      kinds: 16,
      flow: ['split', 'gather'],
      every: 5,
      hats: 14,
      suns: 3,
      pace: 5.8,
    },
    {
      map: [
        'oooooooooooo',
        'oo#oooooo#oo',
        'oooo~##~oooo',
        'oooo~##~oooo',
        'oo#oooooo#oo',
        'oooooooooooo',
      ],
      kinds: 14,
      flow: ['zigzag', 'weave'],
      every: 6,
      suns: 2,
      pace: 5.8,
    },
    {
      map: [14, 7],
      kinds: 20,
      flow: ['left', 'up', 'right', 'down'],
      every: 5,
      hats: 16,
      suns: 3,
      pace: 5.4,
    },
    {
      map: [14, 8],
      kinds: 22,
      flow: ['together', 'gather', 'apart', 'split'],
      every: 6,
      hats: 14,
      suns: 4,
      pace: 5.2,
    },
  ],
  [
    { map: [10, 6], kinds: 12, flow: 'whirl', suns: 2, pace: 6.2 },
    { map: [12, 6], kinds: 15, flow: 'whirl', hats: 10, suns: 2, pace: 6 },
    {
      map: [
        '.oooooooooo.',
        'oooooooooooo',
        'ooo~oooo~ooo',
        'oooo~##~oooo',
        'ooo~oooo~ooo',
        'oooooooooooo',
        '.oooooooooo.',
      ],
      kinds: 15,
      flow: 'whirl',
      suns: 3,
      pace: 5.8,
    },
    {
      map: [
        'ooo.oooo.ooo',
        'oooo#oo#oooo',
        'oooooooooooo',
        'o#oo~oo~oo#o',
        'oooooooooooo',
        'oooo#oo#oooo',
        'ooo.oooo.ooo',
      ],
      kinds: 15,
      flow: ['down', 'left'],
      every: 4,
      hats: 12,
      suns: 3,
      pace: 5.6,
    },
    {
      map: [
        '...oooooooo...',
        '..oooooooooo..',
        '.oooo~~~~oooo.',
        'ooooo~oo~ooooo',
        'ooooo~oo~ooooo',
        '.oooo~~~~oooo.',
        '..oooooooooo..',
        '...oooooooo...',
      ],
      kinds: 17,
      flow: ['gather', 'together'],
      every: 6,
      hats: 14,
      suns: 3,
      pace: 5.4,
    },
    {
      map: [14, 7],
      kinds: 21,
      flow: ['whirl', 'zigzag'],
      every: 7,
      hats: 20,
      suns: 3,
      pace: 5.2,
    },
    {
      map: [
        'oooooooooooooo',
        'o~oo#oooo#oo~o',
        'oooooooooooooo',
        'oo#ooo~~ooo#oo',
        'oo#ooo~~ooo#oo',
        'oooooooooooooo',
        'o~oo#oooo#oo~o',
        'oooooooooooooo',
      ],
      kinds: 21,
      flow: ['up', 'right', 'down', 'left'],
      every: 5,
      hats: 16,
      suns: 4,
      pace: 5.2,
    },
    {
      map: [14, 8],
      kinds: 24,
      flow: ['whirl', 'apart', 'whirl', 'gather'],
      every: 7,
      hats: 24,
      suns: 4,
      pace: 5,
    },
  ],
];

const full = ([w, h]: [number, number]) => Array.from({ length: h }, () => 'o'.repeat(w));

/** All levels, market after market. A level is known by its place here, so new ones go at the end. */
export const LEVELS: readonly Level[] = PLANS.flatMap((plans, market) =>
  plans.map((plan, index) => {
    const rows =
      typeof plan.map[0] === 'number' ? full(plan.map as [number, number]) : (plan.map as string[]);
    const map = rows.join('');
    const w = (rows[0] as string).length;
    const h = rows.length;
    const pairs = [...map].filter((c) => c === 'o').length / 2;
    if (map.length !== w * h || w > MOST_W || h > MOST_H || !Number.isInteger(pairs))
      throw new Error(`level ${market}/${index}: ${w}×${h}, ${pairs} pairs`);
    return {
      market,
      index,
      w,
      h,
      map,
      kinds: plan.kinds,
      flows: [plan.flow ?? 'still'].flat(),
      every: plan.every ?? 0,
      hats: plan.hats ?? 0,
      suns: plan.suns ?? 0,
      // On a crowded river each pair takes longer to find.
      seconds: Math.round((pairs * plan.pace + Math.max(0, pairs - 30) * 1.6) / 5) * 5,
    };
  }),
);

export const levelAt = (index: number): Level => (LEVELS[index] ?? LEVELS[0]) as Level;
