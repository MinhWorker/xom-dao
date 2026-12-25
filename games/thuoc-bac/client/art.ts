/**
 * Every picture of the Game as SVG text on a 64-unit square, in one hand: a brown outline, a flat
 * colour, one shade and one light. `icon(id)` draws an ingredient or a finished good; `TINT` is the colour
 * it gives the pot.
 */

const INK = '#3a2115';

const p = (d: string, fill: string, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
const line = (d: string, colour = INK, width = 1.6) =>
  `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}"/>`;
const flat = (d: string, fill: string, opacity = 1) =>
  `<path d="${d}" fill="${fill}" stroke="none" opacity="${opacity}"/>`;
const oval = (x: number, y: number, rx: number, ry: number, fill: string, turn = 0, more = '') =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${turn ? `transform="rotate(${turn} ${x} ${y})"` : ''} ${more}/>`;
const soft = 'stroke="none"';
const at = (x: number, y: number, scale: number, turn: number, body: string) =>
  `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${scale})">${body}</g>`;

type Place = readonly [x: number, y: number, turn?: number];
const many = (places: readonly Place[], draw: (x: number, y: number, turn: number) => string) =>
  places.map(([x, y, turn = 0]) => draw(x, y, turn)).join('');

/** A heap's grains, back row first. */
const HEAP: readonly Place[] = [
  [32, 24, 20],
  [25, 29, -30],
  [38, 29, 50],
  [31, 32, 0],
  [18, 36, 40],
  [25, 38, 10],
  [33, 39, -40],
  [40, 37, 15],
  [47, 37, -20],
  [13, 43, 0],
  [20, 45, -35],
  [28, 46, 30],
  [36, 46, 0],
  [44, 45, 45],
  [51, 43, -10],
];
const heap = (fill: string, light: string, rx: number, ry: number) =>
  many(
    HEAP,
    (x, y, turn) =>
      oval(x, y + 2, rx, ry, fill, turn) +
      oval(x - rx * 0.3, y + 2 - ry * 0.35, rx * 0.35, ry * 0.25, light, turn, soft),
  );

/** A slice of a root, seen a little from the side. */
const slice = (x: number, y: number, turn: number, face: string, bark: string, rays: string) =>
  at(
    x,
    y,
    1,
    turn,
    oval(0, 2.5, 11, 7, bark) +
      oval(0, 0, 11, 7, face) +
      oval(0, 0, 6.5, 3.8, 'none', 0, `stroke="${rays}" stroke-width="1.1"`) +
      line(
        'M0-3.500V-6M0 3.500V6M4-2.600 7-4.400M-4-2.600-7-4.400M4 2.600 7 4.400M-4 2.600-7 4.400',
        rays,
        1,
      ),
  );
const slices = (face: string, bark: string, rays: string) =>
  slice(21, 23, -18, face, bark, rays) +
  slice(43, 26, 14, face, bark, rays) +
  slice(20, 43, 12, face, bark, rays) +
  slice(42, 45, -10, face, bark, rays);

const date = (x: number, y: number, turn: number, scale = 1) =>
  at(
    x,
    y,
    scale,
    turn,
    oval(0, 0, 13, 9.5, '#a8231d') +
      flat('M-9-3C-5-8 3-8 7-5 2-5-4-4-9-3Z', '#e06a4e') +
      line('M-8 1C-4 4 0 0 5 3M-3-3C1-1 4-4 9-1M-4 6C0 4 3 7 6 5', '#6b0f12', 1.2) +
      oval(12, 0, 1.6, 2.6, '#6b4a21'),
  );
const berry = (x: number, y: number, turn = 0) =>
  oval(x, y, 5.6, 3.4, '#d93a22', turn) + oval(x - 1.4, y - 1.2, 1.8, 0.8, '#ff9a78', turn, soft);
const petals = (n: number, r: number, w: number, fill: string) =>
  Array.from({ length: n }, (_, i) =>
    oval(
      0,
      -r * 0.62,
      w,
      r * 0.42,
      fill,
      0,
      `transform="rotate(${(360 / n) * i})" stroke-width="1"`,
    ),
  ).join('');
const daisy = (x: number, y: number, scale: number) =>
  at(
    x,
    y,
    scale,
    0,
    petals(14, 21, 3.4, '#ffd84a') + petals(9, 14, 3, '#ffe98a') + oval(0, 0, 5.5, 5.5, '#d98a1c'),
  );
const gingerSlice = (x: number, y: number, turn = 0, face = '#f7dc84', bark = '#b98645') =>
  at(
    x,
    y,
    1,
    turn,
    p(
      'M-10 0C-11-6-4-8 1-7 7-8 11-4 10 1 9 6 3 7-2 6-7 7-10 4-10 0Z',
      face,
      `stroke="${bark}" stroke-width="2.200"`,
    ) + line('M-6 0C-5-4 1-5 5-3M-5 3C-1 4 4 4 7 1', '#dcae4b', 1),
  );
const seed = (x: number, y: number, turn = 0) =>
  oval(x, y, 6.4, 5, '#fbf0d2', turn) +
  oval(x - 1.6, y - 1.6, 2.2, 1.2, '#fff', turn, soft) +
  oval(x + 4, y + 0.6, 1.5, 1.5, '#a9bd62', 0, 'stroke-width="1"');
const mint = (x: number, y: number, turn: number, scale = 1) =>
  at(
    x,
    y,
    scale,
    turn,
    p('M0 0C-3-3-9-5-8-11-9-15-4-19 0-23 4-19 9-15 8-11 9-5 3-3 0 0Z', '#5fae5a') +
      flat('M0-2C5-5 7-8 6-12 5-16 3-18 0-21Z', '#3f8a45') +
      line('M0-1V-19M0-6 4-9M0-6-4-9M0-12 4-15M0-12-4-15', '#2c6434', 1),
  );
const ngaiLeaf = (fill: string, dark: string) =>
  p(
    'M32 58C31 50 30 46 25 45 17 46 11 43 8 37 14 38 18 37 21 35 13 33 10 26 11 19 16 25 21 27 26 28 21 20 25 11 32 5 39 11 43 20 38 28 43 27 48 25 53 19 54 26 51 33 43 35 46 37 50 38 56 37 53 43 47 46 39 45 34 46 33 50 32 58Z',
    fill,
  ) + line('M32 56V14M32 44 15 40M32 44 49 40M32 34 16 25M32 34 48 25', dark, 1.4);
const sen = (skin: string, light: string, leaf: string) =>
  p(
    'M28 16C22 20 20 26 23 32 16 33 10 38 6 45 14 42 19 40 24 40 23 48 18 54 14 60 23 57 28 52 31 46 35 53 41 58 50 60 44 54 41 48 40 40 46 39 52 41 58 45 55 37 48 32 41 32 44 25 41 18 36 16Z',
    skin,
  ) +
  line('M27 24H33M31 30H38M27 37H32M33 42H38M12 41 15 43M52 41 49 43', light, 1.3) +
  line('M32 16V9', '#6b8a3a', 2.2) +
  p('M32 11C26 12 21 9 19 4 26 3 31 6 32 11Z', leaf) +
  p('M32 11C38 12 43 9 45 4 38 3 33 6 32 11Z', leaf);
const chicken = (skin: string, shade: string) =>
  p('M5 37C5 24 17 14 32 15 47 16 57 25 58 37 56 49 44 54 30 54 16 54 6 47 5 37Z', skin) +
  flat('M7 41C12 49 22 51 32 51 43 51 52 47 57 39 55 49 44 53 30 53 17 53 8 48 7 41Z', shade) +
  line('M16 23C22 18 30 17 38 19', '#fff4dc', 2.4) +
  p('M11 34C17 27 28 29 28 37 25 44 15 43 11 34Z', skin) +
  line('M17 34C20 34 23 35 24 38', shade, 1.6) +
  p('M53 25C52 20 57 17 59 20 63 19 65 24 61 27L56 32 50 28Z', '#fffaf0') +
  p('M29 42C28 32 38 27 46 29 51 30 53 26 55 25L60 30C58 33 57 36 56 40 52 50 31 53 29 42Z', skin) +
  flat('M32 45C39 49 50 47 55 39 52 49 36 51 32 45Z', shade);
const mushroom = (x: number, y: number, scale: number) =>
  at(
    x,
    y,
    scale,
    0,
    p('M-4 6C-5 14-6 20-10 27H2C3 20 3 13 4 6Z', '#7a3a1c') +
      p('M-26 2C-26-12-13-21 2-20 17-20 27-11 26 1 24 9 13 11 1 9-11 12-24 11-26 2Z', '#b3321f') +
      line('M-20 1C-19-8-9-14 2-14 12-14 20-8 20 0', '#e98a4a', 2.4) +
      line('M-12 3C-10-4-4-7 2-7 8-7 13-3 13 2', '#7d1a14', 1.8) +
      line('M-25 4C-19 11-9 8 1 6 12 8 22 7 25 3', '#f6d79a', 2),
  );
const worm = (x: number, y: number, turn: number, scale = 1) =>
  at(
    x,
    y,
    scale,
    turn,
    line('M2-6C1-14 5-20 2-29', INK, 6.4) +
      line('M2-6C1-14 5-20 2-29', '#7b4a24', 3.6) +
      p('M-5-5C-7 4-7 14-3 24-1 28 4 28 6 24 9 14 9 3 7-5 5-9-3-9-5-5Z', '#e9a035') +
      line('M-6 1H8M-6 7H8M-6 13H8M-5 19H7', '#a7621b', 1.3) +
      flat('M-3-3C-4 5-4 12-2 19L0 19C-1 11-1 4 0-4Z', '#ffd27c'),
  );
const antler = (fill: string, dark: string) =>
  p(
    'M26 60C24 48 25 40 21 33 16 29 9 26 8 18 8 12 14 11 16 16 17 21 22 23 26 26 26 18 25 11 30 6 35 3 39 8 36 13 33 19 34 25 35 30 40 28 44 24 46 18 48 12 55 14 54 20 52 30 44 35 37 39 36 46 37 53 38 60Z',
    fill,
  ) +
  line(
    'M29 57C28 46 29 38 28 31M12 17C13 22 18 25 22 28M31 10C29 16 30 22 30 28M50 19C48 25 43 29 38 33',
    dark,
    1.6,
  );
const chip = (fill: string, light: string, turn: number, x: number, y: number, w = 13, h = 7) =>
  at(
    x,
    y,
    1,
    turn,
    p(
      `M${-w} 1C${-w}-${h} ${-w * 0.3}-${h} 2-${h * 0.8} ${w * 0.7}-${h} ${w}-${h * 0.4} ${w} 1 ${w} ${h * 0.8} ${w * 0.3} ${h} -2 ${h * 0.9} -${w * 0.7} ${h} -${w} ${h * 0.7} -${w} 1Z`,
      fill,
    ) +
      line(`M${-w * 0.6}-1C${-w * 0.3}-${h * 0.5} ${w * 0.2}-${h * 0.5} ${w * 0.6}-1`, light, 1.6),
  );
const chips = (fill: string, light: string) =>
  chip(fill, light, -20, 22, 23) +
  chip(fill, light, 16, 43, 26) +
  chip(fill, light, 10, 20, 41) +
  chip(fill, light, -14, 42, 45);

const steam = line(
  'M24 13C21 10 27 8 24 4M33 11C30 8 36 6 33 2M42 13C39 10 45 8 42 4',
  '#fff',
  1.8,
).replace('<path', '<path opacity="0.75"');

/** A tea cup of celadon with what floats on it. */
const cup = (tea: string, on = '') =>
  steam +
  p('M49 28C60 26 61 42 47 43L47 39C55 38 54 31 49 32Z', '#8fb9a6') +
  p('M10 24C10 44 18 55 31 55 44 55 52 44 52 24Z', '#a9cfbc') +
  flat('M41 27C42 40 37 50 30 54 43 54 51 44 51 27Z', '#7fae9a') +
  line('M17 38C22 42 40 42 45 38', '#5f937f', 1.5) +
  oval(31, 24, 21, 7.5, '#d3e9dc') +
  oval(31, 25, 17.5, 5.4, tea) +
  on;
/** A bowl of blue and white ware. */
const bowl = (soup: string, on = '') =>
  p('M23 52H41L43 58H21Z', '#d8dfe6') +
  p('M5 27C6 45 17 54 32 54 47 54 58 45 59 27Z', '#f4f3ea') +
  flat('M49 30C48 42 40 50 32 53 47 53 57 44 58 30Z', '#ced6dc') +
  line(
    'M12 38C15 34 19 42 23 38 27 34 30 43 34 39 38 35 41 42 45 38 48 35 50 39 52 37',
    '#3d68a8',
    2,
  ) +
  oval(32, 27, 27, 9.5, '#fbfaf3') +
  oval(32, 28, 23.5, 7.2, soup) +
  on;
/** A black clay casserole. */
const casserole = (soup: string, on: string) =>
  steam +
  p('M3 32 11 29V38L4 37ZM61 32 53 29V38L60 37Z', '#6b3a22') +
  p('M8 28C8 46 17 57 32 57 47 57 56 46 56 28Z', '#8a4a2a') +
  flat('M46 32C46 45 39 53 32 56 46 56 55 45 55 32Z', '#64311b') +
  line('M11 40C20 45 44 45 53 40', '#c98350', 1.6) +
  oval(32, 27, 24.5, 9.5, '#a86238') +
  oval(32, 28, 20.5, 7, soup) +
  on;
const inPot = at(32, 24, 0.52, 0, at(-32, -36, 1, 0, chicken('#f0cf9c', '#d9a96c')));
/** A glass jar under a red cloth. */
const jar = (drink: string, inside: string) =>
  p(
    'M14 22C10 26 9 30 9 35V52C9 57 13 60 18 60H46C51 60 55 57 55 52V35C55 30 54 26 50 22Z',
    '#e9f1ea',
  ) +
  p('M12 34H52V51C52 55 50 57 46 57H18C14 57 12 55 12 51Z', drink, soft) +
  inside +
  flat('M14 28C12 34 12 44 13 52L17 54C16 45 16 35 18 28Z', '#fff', 0.55) +
  p('M12 12C18 8 46 8 52 12L55 23C48 27 16 27 9 23Z', '#c23a2b') +
  line('M20 11 18 24M32 10V25M44 11 46 24', '#8d1f1b', 1.4) +
  line('M11 20C20 24 44 24 53 20', '#f2c14e', 2.6);
const paper = p('M8 34 32 22 57 34 33 58Z', '#f3e6c8') + flat('M33 56 56 34 45 37Z', '#dcc89c');
/** Powder on a fold of paper. */
const powder = (fill: string, light: string, on = '') =>
  paper +
  p('M15 40C20 32 27 17 33 17 39 17 45 32 50 40 44 47 21 47 15 40Z', fill) +
  flat('M21 38C25 31 29 21 33 20 31 27 29 35 27 40Z', light) +
  on;
const leaf =
  p('M3 42C12 30 50 28 61 40 56 54 14 58 3 42Z', '#4f8f4a') +
  line('M5 42C20 46 44 46 59 40M18 45 14 51M30 46 28 53M42 45 43 52', '#2f6635', 1.4);
/** A mound of sticky rice on a banana leaf. */
const mound = (fill: string, light: string, dark: string) =>
  leaf +
  p('M12 43C12 27 21 16 33 16 45 16 53 28 53 42 44 50 21 50 12 43Z', fill) +
  many(
    [
      [24, 27, 30],
      [32, 22, -10],
      [40, 28, -40],
      [20, 37, -20],
      [29, 34, 40],
      [37, 37, 0],
      [46, 38, 30],
      [28, 43, -10],
      [41, 44, 20],
    ],
    (x, y, turn) => oval(x, y, 3.4, 1.7, light, turn, `stroke="${dark}" stroke-width="0.900"`),
  );
const plate = (on: string) =>
  oval(32, 44, 29, 13, '#d5dde0') +
  oval(32, 41, 29, 13, '#f7f5ec') +
  oval(32, 41, 22, 8.6, '#e6ebe8', 0, 'stroke="#3d68a8" stroke-width="1.300"') +
  on;
const pan = (inside: string) =>
  p('M50 33 62 25C65 24 65 28 63 29L53 38Z', '#7a4a28') +
  p('M5 34C7 47 17 53 30 53 43 53 53 47 55 34Z', '#3f3a3a') +
  oval(30, 33, 25, 10, '#5a5353') +
  oval(30, 34, 21, 7.6, '#2c2828') +
  inside;
/** A twist of coloured paper. */
const candy = (x: number, y: number, turn: number, fill: string, light: string) =>
  at(
    x,
    y,
    1,
    turn,
    p('M-9 0-18-7-16 0-18 7ZM9 0 18-7 16 0 18 7Z', light) +
      oval(0, 0, 10, 8, fill) +
      line('M-4-6C-1-2-1 2-4 6M3-7C6-2 6 2 3 7', light, 1.8),
  );
const ball = (x: number, y: number, r: number, fill: string, light: string) =>
  oval(x, y, r, r, fill) + oval(x - r * 0.3, y - r * 0.4, r * 0.35, r * 0.22, light, -25, soft);
const egg = (x: number, y: number, turn: number, fill: string) =>
  at(
    x,
    y,
    1,
    turn,
    p('M0-17C8-17 13-4 13 3 13 11 7 15 0 15-7 15-13 11-13 3-13-4-8-17 0-17Z', fill) +
      flat('M-5-9C-9-4-9 1-8 4-6 1-6-5-2-11Z', '#fff', 0.75),
  );

const RAW_ART: Record<string, () => string> = {
  gung: () =>
    p(
      'M9 40C4 34 8 26 16 27 16 18 24 13 30 18 33 9 45 9 46 18 55 17 60 25 55 31 61 36 57 45 49 44 47 52 37 54 33 48 27 55 17 54 16 46 13 46 10 44 9 40Z',
      '#dba85c',
    ) +
    flat(
      'M16 45C24 47 28 42 33 44 40 47 48 43 55 37 56 43 52 44 49 43 46 51 37 53 33 47 27 54 17 53 16 45Z',
      '#b98142',
    ) +
    oval(47, 21, 6.4, 5, '#f8e08a', -20) +
    line(
      'M18 29C20 33 20 37 17 41M30 20C32 25 32 31 29 36M40 34C42 38 41 42 38 45',
      '#8a5a2a',
      1.4,
    ) +
    line('M12 32C14 30 16 30 18 31M24 20C26 19 27 19 29 20', '#f6d79a', 2),
  que: () =>
    many(
      [
        [32, 19, -14],
        [30, 32, 8],
        [33, 45, -6],
      ],
      (x, y, turn) =>
        at(
          x,
          y,
          1,
          turn,
          p('M-24-6H22C26-6 26 7 22 7H-24C-27 7-27-6-24-6Z', '#a9592a') +
            flat('M-24 1H25C25 5 24 6 22 6H-24Z', '#7f3c1b') +
            line('M-18-3H4M10-3H18', '#d98a4e', 1.6) +
            p('M22-6C27-6 27 7 22 7 18 7 18-6 22-6Z', '#d08a52') +
            line('M22-3C24-3 24 4 22 4 20 3 21 0 22 0', '#5f2a12', 1.3),
        ),
    ),
  'cam-thao': () => slices('#f4d774', '#8a5a2a', '#c79a35'),
  'tao-do': () => date(27, 23, -20, 1.15) + date(37, 42, 14, 1.2),
  'ky-tu': () =>
    many(
      [
        [22, 20, -30],
        [36, 18, 20],
        [48, 26, 60],
        [16, 32, 40],
        [30, 31, -10],
        [42, 36, -35],
        [22, 44, 10],
        [35, 46, 30],
        [50, 45, -10],
      ],
      (x, y, turn) => at(x, y, 1.25, turn, berry(0, 0)),
    ),
  cuc: () => daisy(24, 25, 1) + daisy(44, 43, 0.82),
  nep: () =>
    bowl(
      '#fffdf2',
      heap('#fffaf0', '#fff', 4.4, 2.3)
        .replaceAll('<ellipse', '<ellipse stroke-width="1"')
        .replace(/^/, '<g transform="translate(6.500 1) scale(0.800 0.600)">')
        .concat('</g>'),
    ),
  duong: () =>
    p('M8 38 18 24 31 28 33 44 20 52 9 48Z', '#fff4cf') +
    flat('M18 24 31 28 24 38 8 38Z', '#fffdf0') +
    flat('M24 38 31 28 33 44 20 52Z', '#f0cf83') +
    line('M8 38H24L31 28M24 38 20 52', '#c79a45', 1.3) +
    p('M33 20 44 9 56 18 54 34 41 38 33 31Z', '#fff4cf') +
    flat('M44 9 56 18 46 25 33 20Z', '#fffdf0') +
    flat('M46 25 56 18 54 34 41 38Z', '#f0cf83') +
    line('M33 20 46 25 56 18M46 25 41 38', '#c79a45', 1.3) +
    p('M38 46 47 41 57 46 54 56 43 57Z', '#ffefc0') +
    line('M38 46 48 49 57 46M48 49 43 57', '#c79a45', 1.3),
  'dau-xanh': () => heap('#7fa53a', '#d8eb9a', 5.8, 4.4),
  sen: () =>
    p('M32 40C32 48 30 54 26 61', 'none', 'stroke="#5f7a34" stroke-width="4"') +
    p('M8 20C10 34 20 43 31 43 42 43 52 34 54 20Z', '#7f9c4b') +
    flat('M42 24C40 34 35 40 31 42 42 42 51 33 53 22Z', '#5f7a34') +
    oval(31, 20, 23, 10, '#b4c878') +
    many(
      [
        [20, 19],
        [31, 15],
        [42, 19],
        [26, 24],
        [37, 24],
      ],
      (x, y) => oval(x, y, 4.2, 3, '#fbf0d2'),
    ) +
    seed(46, 50, 10) +
    seed(56, 44, -30),
  quyt: () =>
    oval(31, 37, 23, 21, '#f08a24') +
    flat('M13 46C20 56 42 58 52 42 50 53 41 57 31 57 23 57 16 53 13 46Z', '#cc6413') +
    oval(22, 29, 7, 4.4, '#ffc27a', -30, soft) +
    line('M31 17V11', '#5f7a34', 3) +
    p('M32 14C38 5 49 4 57 9 52 18 41 20 32 14Z', '#4f8f4a') +
    line('M34 14C41 12 47 11 54 10', '#2f6635', 1.3) +
    line('M27 18C29 20 33 20 35 18', '#a34c0c', 1.6),
  'mat-ong': () =>
    p('M13 24C9 30 8 36 8 42 8 53 16 58 30 58 44 58 52 53 52 42 52 36 51 30 47 24Z', '#f0a11e') +
    flat('M40 27C43 40 40 52 30 57 44 57 51 52 51 42 51 36 50 31 47 26Z', '#c97410') +
    flat('M15 30C12 36 12 44 15 50L19 50C17 44 17 36 20 29Z', '#ffe08a') +
    p('M10 16H50V24H10Z', '#f7e6bd') +
    line('M44 20 58 4', INK, 5.5) +
    line('M44 20 58 4', '#c98a48', 2.8) +
    p('M20 24C20 30 24 30 24 34 24 38 30 38 30 32 30 28 34 28 34 24Z', '#ffc648'),
  sam: () => sen('#efd7a0', '#b08a4e', '#5fa04c'),
  ga: () => chicken('#f8d5b0', '#e0a988'),
  ngai: () => ngaiLeaf('#7fb06a', '#3f6e3b'),
  trung: () => egg(23, 32, -12, '#f3cfa6') + egg(42, 38, 16, '#fbe6cd'),
  'dau-den': () => heap('#2f2a36', '#8f89a8', 5.8, 4.4),
  'sinh-dia': () =>
    many(
      [
        [27, 22, -16],
        [37, 41, 10],
      ],
      (x, y, turn) =>
        at(
          x,
          y,
          1,
          turn,
          p('M-26 0C-20-3-16-11-4-11 8-12 14-5 26-2 15 3 8 11-3 10-14 10-18 4-26 0Z', '#b8683a') +
            line('M-10-7C-8-2-8 3-10 7M-1-10C1-4 1 4-1 9M8-8C10-3 9 3 7 7', '#7d3d1e', 1.4) +
            line('M-8-7C-5-9-2-9 1-9', '#e8a06c', 2),
        ),
    ),
  nhan: () =>
    line('M32 4C30 12 24 14 18 20M32 6C35 14 42 16 47 20M31 10V26', '#6b4a21', 2.6) +
    ball(17, 27, 10.5, '#c08a4a', '#f0cf9c') +
    ball(47, 27, 10.5, '#b57c3e', '#f0cf9c') +
    ball(24, 45, 11, '#c89250', '#f7dcae') +
    oval(44, 46, 11, 11, '#f3f0e4') +
    oval(45, 47, 5, 5, '#3b2320', 0, soft) +
    flat('M36 41C38 37 43 35 47 36 43 38 39 40 37 44Z', '#fff') +
    p('M33 48C34 57 43 60 51 55 46 55 40 53 37 45Z', '#b57c3e'),
  'bac-ha': () =>
    line('M32 60C32 46 31 32 32 18', INK, 4.4) +
    line('M32 60C32 46 31 32 32 18', '#5f8a3a', 2.2) +
    mint(31, 48, -72, 1.05) +
    mint(33, 48, 72, 1.05) +
    mint(31, 33, -52, 0.95) +
    mint(33, 33, 52, 0.95) +
    mint(32, 24, 0, 0.9),
  'ha-thu-o': () =>
    p(
      'M8 34C6 24 15 17 23 19 28 10 42 9 47 17 57 18 61 28 56 36 57 46 47 53 39 49 32 56 19 55 16 47 11 45 8 40 8 34Z',
      '#8d3f2c',
    ) +
    flat(
      'M16 46C25 50 33 44 40 46 48 47 55 42 56 36 57 46 47 52 39 48 32 55 19 54 16 46Z',
      '#64251c',
    ) +
    oval(24, 33, 10.5, 9, '#e8b48c', -10) +
    oval(24, 33, 5.5, 4.6, 'none', -10, 'stroke="#a8573d" stroke-width="1.300"') +
    line('M24 28V25M24 38V41M19 33H16M29 33H32', '#a8573d', 1.2) +
    line('M41 20C44 25 44 30 42 34M50 25C51 29 50 33 48 36', '#c9785c', 1.8),
  'duong-quy': () =>
    line(
      'M23 34C18 42 20 50 14 59M31 36C31 45 27 52 29 61M39 35C42 44 40 52 46 60M45 30C53 38 52 45 59 51',
      INK,
      6,
    ) +
    line(
      'M23 34C18 42 20 50 14 59M31 36C31 45 27 52 29 61M39 35C42 44 40 52 46 60M45 30C53 38 52 45 59 51',
      '#c79a62',
      3.4,
    ) +
    p('M15 24C14 14 22 8 32 8 43 8 51 14 50 24 50 34 44 39 32 39 21 39 15 34 15 24Z', '#c79a62') +
    flat('M40 11C45 20 42 32 32 38 44 38 49 33 49 24 49 17 46 13 40 11Z', '#9b6d3a') +
    line('M20 18C26 21 36 21 44 18M19 26C27 29 37 29 46 26', '#7d5227', 1.4) +
    line('M28 8V4M33 8V3M38 9V5', '#6b8a3a', 2.4),
  'linh-chi': () => mushroom(32, 27, 1.1),
  yen: () =>
    p('M5 27C6 43 16 53 32 53 48 53 58 43 59 27 52 37 12 37 5 27Z', '#efe9da') +
    oval(32, 26, 27, 11, '#fbf8ef') +
    oval(32, 27, 20, 7, '#ddd4bf') +
    line(
      'M8 32C18 42 40 40 56 32M9 38C22 48 42 46 54 39M14 45C24 51 40 51 50 45M12 24C24 32 42 30 52 23M16 30C26 24 38 24 48 30',
      '#bfb296',
      1.2,
    ) +
    line('M8 27C14 17 50 17 56 27M18 35 22 48M32 38V52M46 35 41 49', '#fff', 1.4),
  'dong-trung': () => worm(21, 34, -10, 0.95) + worm(43, 32, 12, 1),
  nhung: () => antler('#c08a5c', '#e9c59c'),
};

const tinyDate = date(32, 26, 10, 0.55);
const dots = (places: readonly Place[]) =>
  many(places, (x, y, turn) => at(x, y, 0.72, turn, berry(0, 0)));

const GOODS_ART: Record<string, () => string> = {
  'tra-cuc': () => cup('#e8c04a', daisy(31, 24, 0.38)),
  'tra-gung': () => cup('#d08a2e', at(31, 24.5, 0.62, 0, gingerSlice(0, 0))),
  'mut-gung': () =>
    plate(
      gingerSlice(22, 38, -10, '#fdf1c4', '#e6c887') +
        gingerSlice(42, 39, 14, '#fdf1c4', '#e6c887') +
        gingerSlice(32, 31, 4, '#fff6d6', '#e6c887') +
        many(
          [
            [24, 36],
            [35, 30],
            [44, 38],
            [30, 42],
            [19, 40],
          ],
          (x, y) => oval(x, y, 1.1, 1.1, '#fff', 0, soft),
        ),
    ),
  'ky-cuc': () =>
    cup(
      '#e3a83a',
      daisy(25, 24, 0.34) +
        dots([
          [38, 23, 20],
          [42, 27, -10],
          [34, 28, 0],
        ]),
    ),
  'tra-tao': () =>
    cup(
      '#b4452a',
      at(-1, -1, 1, 0, tinyDate) +
        dots([
          [20, 24, 30],
          [43, 26, -20],
        ]),
    ),
  'chao-nep': () =>
    steam + bowl('#fffdf4', line('M18 27C24 30 28 24 33 28 38 31 42 25 47 28', '#e6dfc8', 1.4)),
  xoi: () => mound('#fbf5e0', '#fffdf4', '#d9cba0'),
  'gao-rang': () =>
    pan(at(30, 33, 0.72, 0, at(-32, -38, 1, 0, heap('#d99a3c', '#ffe0a0', 4.6, 2.5)))),
  'can-khuong': () => chips('#cfa566', '#f3dcae'),
  'bot-que': () => powder('#a25a2b', '#d08a52'),
  'duong-thang': () =>
    pan(
      oval(30, 34, 19, 6.4, '#c2600f', 0, soft) +
        oval(24, 32, 8, 2, '#ffb84d', -6, soft) +
        ball(40, 35, 2, '#e88a1e', '#ffe0a0') +
        ball(34, 37, 1.6, '#e88a1e', '#ffe0a0'),
    ),
  'khuong-tao': () =>
    steam + bowl('#8a431c', at(20, 27, 0.55, 0, gingerSlice(0, 0)) + date(41, 27, 10, 0.55)),
  'ruou-ky-tu': () =>
    jar(
      '#d9603a',
      dots([
        [20, 50, 20],
        [28, 53, 0],
        [37, 51, -20],
        [45, 53, 10],
        [24, 45, -30],
        [41, 45, 30],
        [33, 46, 0],
      ]),
    ),
  'tro-bep': () =>
    p('M4 48C12 34 22 20 33 20 44 20 54 36 60 48 50 56 14 56 4 48Z', '#77716c') +
    flat('M12 46C19 37 26 25 33 23 30 32 28 40 26 48Z', '#a8a29b') +
    p('M22 44 30 38 38 42 35 50 25 50Z', '#3a3230') +
    p('M39 46 46 41 53 47 48 52 41 51Z', '#3a3230') +
    line('M26 45 31 42M43 48 47 45', '#ff7a2a', 2.4) +
    line('M31 14C28 11 34 8 31 4', '#b9b2ab', 1.8),
  'banh-gio': () =>
    leaf +
    p('M12 41 28 17 53 35 40 50 18 49Z', '#d58a26') +
    flat('M28 17 53 35 36 38Z', '#f5bb58') +
    flat('M36 38 53 35 40 50Z', '#a85f12') +
    line('M12 41 36 38 28 17M36 38 40 50', '#8a4a10', 1.3) +
    flat('M17 39 27 23 30 33Z', '#ffe2a0', 0.7),
  men: () =>
    many(
      [
        [32, 22],
        [19, 39],
        [44, 41],
      ],
      (x, y) =>
        oval(x, y + 4, 13.5, 9, '#cdbf9f') +
        oval(x, y, 13.5, 9, '#f6efdc') +
        many(
          [
            [x - 5, y - 2],
            [x + 4, y + 2],
            [x + 1, y - 4],
          ],
          (u, v) => oval(u, v, 1, 0.8, '#b99a68', 0, soft),
        ),
    ),
  'com-ruou': () =>
    bowl(
      '#f3ead0',
      ball(22, 26, 6.5, '#fffaf0', '#fff') +
        ball(42, 26, 6.5, '#fffaf0', '#fff') +
        ball(32, 29, 7, '#fffaf0', '#fff'),
    ),
  'che-dau-xanh': () =>
    bowl(
      '#d3b83e',
      many(
        [
          [20, 27],
          [28, 25],
          [36, 28],
          [45, 26],
          [26, 31],
          [40, 32],
        ],
        (x, y) => oval(x, y, 2.6, 1.9, '#8aa53a', 0, 'stroke-width="1"'),
      ),
    ),
  'bot-dau': () => powder('#e9c553', '#fbe9a4'),
  'banh-dau': () =>
    plate(
      many(
        [
          [20, 36],
          [43, 37],
          [32, 27],
        ],
        (x, y) =>
          p(`M${x - 9} ${y - 4}H${x + 9}V${y + 7}H${x - 9}Z`, '#cfa52e') +
          p(`M${x - 9} ${y - 7}H${x + 9}V${y + 2}H${x - 9}Z`, '#f7dc6e') +
          line(`M${x - 4} ${y - 2.5}H${x + 4}M${x} ${y - 5}V${y}`, '#b98a1c', 1.4),
      ),
    ),
  'xoi-vo': () => mound('#efc84a', '#ffe88c', '#b98a1c'),
  'che-sen': () =>
    bowl('#f1dfa6', seed(20, 27) + seed(44, 27, 20) + seed(32, 25, -10) + seed(33, 32, 10)),
  'chao-sen': () => steam + bowl('#fffdf4', seed(22, 27) + seed(42, 27, 20) + seed(32, 30, -10)),
  'keo-gung': () =>
    candy(26, 24, -18, '#e08a1e', '#ffd27c') + candy(38, 44, 12, '#c96a12', '#ffd27c'),
  'tran-bi': () =>
    many(
      [
        [22, 22, -20],
        [43, 30, 30],
        [24, 45, 8],
      ],
      (x, y, turn) =>
        at(
          x,
          y,
          1,
          turn,
          p('M-14 4C-15-6-4-11 4-8 12-6 16 1 13 7 9 3 6 1 1 1-5 1-10 3-14 4Z', '#b8601f') +
            flat('M-13 3C-9 0-4-1 1-1 6-1 10 1 13 5 9 3 6 1 1 1-5 1-10 3-13 3Z', '#f3cf96') +
            many(
              [
                [-6, -4],
                [0, -6],
                [6, -3],
              ],
              (u, v) => oval(u, v, 1, 0.8, '#7d3a0e', 0, soft),
            ),
        ),
    ),
  'quyt-mat-ong': () =>
    steam +
    bowl(
      '#eda02c',
      many(
        [
          [21, 27, -20],
          [33, 25, 10],
          [43, 29, 30],
        ],
        (x, y, turn) =>
          at(
            x,
            y,
            1,
            turn,
            p('M-7 2C-6-5 6-5 7 2 4 5-4 5-7 2Z', '#f7842a') + line('M0-2V3', '#ffd0a0', 1.2),
          ),
      ),
    ),
  'gung-mat': () =>
    jar(
      '#eda527',
      at(24, 44, 0.8, 10, gingerSlice(0, 0)) +
        at(40, 47, 0.8, -14, gingerSlice(0, 0)) +
        at(28, 53, 0.7, 0, gingerSlice(0, 0)),
    ),
  'chich-cam-thao': () =>
    slices('#d9932a', '#6b3a16', '#8a4a10') +
    flat(
      'M14 20C18 17 22 18 24 19 20 20 17 21 15 23ZM36 22C40 20 45 21 47 23 43 23 40 24 37 26Z',
      '#ffe08a',
    ),
  'tra-tran-bi': () =>
    cup(
      '#d9782a',
      at(31, 24.5, 0.6, 0, p('M-14 4C-15-6-4-11 4-8 12-6 16 1 13 7 6 1-5 1-14 4Z', '#f0962e')),
    ),
  'hong-sam': () => sen('#b5522c', '#f0a070', '#5fa04c'),
  'tra-sam': () =>
    cup(
      '#e6b84e',
      many(
        [
          [24, 24],
          [37, 26],
        ],
        (x, y) => oval(x, y, 5.4, 2.6, '#f7e8c0') + oval(x, y, 2.4, 1.1, '#d9b878', 0, soft),
      ),
    ),
  'ruou-sam': () => jar('#edc565', at(17, 28, 0.47, 0, sen('#f7e3b4', '#b08a4e', '#8fae5a'))),
  'ga-gung': () =>
    plate(
      many(
        [
          [20, 37, -20],
          [43, 38, 20],
          [32, 29, 0],
          [32, 41, 8],
        ],
        (x, y, turn) => chip('#a5521c', '#f0a050', turn, x, y, 10, 7),
      ) +
        at(25, 31, 0.5, 20, gingerSlice(0, 0)) +
        at(41, 32, 0.5, -20, gingerSlice(0, 0)) +
        line('M28 36 34 33M36 38 41 35', '#5fa04c', 2.2),
    ),
  'ga-tan-sam': () =>
    casserole(
      '#efd48a',
      inPot + date(16, 29, 0, 0.4) + at(43, 17, 0.26, 40, sen('#f7e3b4', '#b08a4e', '#5fa04c')),
    ),
  'trung-ngai': () =>
    plate(
      p('M9 39C8 30 22 27 32 28 44 26 56 31 55 39 53 47 42 48 32 48 21 49 10 47 9 39Z', '#f2bd3c') +
        flat('M12 42C20 47 44 47 53 40 51 46 42 47 32 47 22 48 13 46 12 42Z', '#c9851c') +
        many(
          [
            [20, 36, 20],
            [30, 33, -30],
            [41, 35, 40],
            [27, 41, 0],
            [38, 41, -20],
            [47, 38, 10],
          ],
          (x, y, turn) => oval(x, y, 4, 1.8, '#4f8f4a', turn, 'stroke-width="1"'),
        ),
    ),
  'ngai-nhung': () =>
    p(
      'M8 40C4 32 12 26 17 27 18 18 29 15 34 20 42 15 52 20 50 28 59 29 60 41 52 43 50 51 39 53 34 48 27 54 16 51 16 45 12 46 9 44 8 40Z',
      '#a8b07a',
    ) +
    line(
      'M16 36C20 32 25 38 29 33M30 27C34 24 38 30 43 26M34 41C38 37 43 43 48 38M20 45C23 41 27 46 30 43',
      '#6f7a48',
      1.5,
    ) +
    line('M20 27C23 24 27 24 30 26M42 33C45 31 49 32 51 34', '#d8dfae', 1.8),
  'ga-tan-ngai': () =>
    casserole(
      '#8f9a48',
      inPot +
        at(15, 20, 0.2, -20, ngaiLeaf('#5f9a50', '#2f5a2c')) +
        dots([
          [18, 30, 0],
          [46, 31, 20],
          [40, 33, -20],
        ]),
    ),
  'chao-giai-cam': () =>
    steam +
    bowl(
      '#fffdf4',
      oval(30, 27, 9.5, 4.2, '#fff') +
        oval(30, 26.6, 5, 3.2, '#ffb020') +
        line('M43 26 48 28M42 30 46 31M17 28 21 30', '#5fa04c', 2),
    ),
  'trung-com-ruou': () =>
    bowl(
      '#f3ead0',
      ball(18, 27, 4.4, '#fffaf0', '#fff') +
        ball(47, 27, 4.4, '#fffaf0', '#fff') +
        oval(32, 26, 10, 6, '#fff') +
        oval(33, 26, 4.6, 3.4, '#ff9a24'),
    ),
  'che-dau-den': () =>
    bowl(
      '#4a2a33',
      many(
        [
          [19, 27],
          [27, 25],
          [36, 26],
          [45, 27],
          [24, 31],
          [33, 31],
          [41, 31],
        ],
        (x, y) =>
          oval(x, y, 3, 2.2, '#231d29', 0, 'stroke-width="0.800"') +
          oval(x - 1, y - 0.8, 0.9, 0.5, '#a69fbd', 0, soft),
      ),
    ),
  'dau-den-rang': () =>
    pan(at(30, 33, 0.72, 0, at(-32, -38, 1, 0, heap('#3b2d30', '#d9b98a', 5.8, 4.2)))),
  'tra-dau-den': () => cup('#4a2320', oval(26, 24, 6, 1.6, '#8a4a3a', 0, soft)),
  'thuc-dia': () => chips('#241a1c', '#8a7a80'),
  'long-nhan': () =>
    many(
      [
        [22, 22, -10],
        [43, 24, 20],
        [18, 42, 15],
        [36, 42, -12],
        [52, 44, 0],
      ],
      (x, y, turn) =>
        at(
          x,
          y,
          1,
          turn,
          p('M-10 2C-11-6-3-10 3-8 10-7 12 0 9 5 5 9-6 9-10 2Z', '#a8602a') +
            line('M-5-2C-2-5 3-5 6-2M-4 4C0 2 4 3 6 4', '#e8ab68', 1.5),
        ),
    ),
  'sen-nhan': () =>
    bowl(
      '#f3e6bd',
      many(
        [
          [20, 26],
          [43, 26],
          [32, 30],
        ],
        (x, y) => oval(x, y, 7, 5.4, '#fdfaf0') + oval(x, y - 0.5, 3.4, 2.4, '#ecd9a0'),
      ),
    ),
  'sam-bo-luong': () =>
    p('M15 12H49L45 58H19Z', '#eef5f2') +
    p('M16.500 24H47.500L44.500 56H19.500Z', '#c9743a', soft) +
    p('M22 20 31 17 34 25 25 28ZM36 21 44 19 46 27 38 29Z', '#dff0f2') +
    seed(25, 37) +
    seed(38, 34, 20) +
    date(34, 44, 10, 0.5) +
    oval(25, 48, 3, 2.3, '#7fa53a') +
    oval(41, 51, 3, 2.3, '#7fa53a') +
    line('M40 14 47 2', '#c23a2b', 3) +
    flat('M19 16 22 54 24 55 21 16Z', '#fff', 0.7),
  'dau-bac-ha': () =>
    p(
      'M24 14H40V22C48 26 50 32 50 38V54C50 58 48 60 44 60H20C16 60 14 58 14 54V38C14 32 16 26 24 22Z',
      '#e3f3ea',
    ) +
    p('M17 36H47V53C47 56 46 57 43 57H21C18 57 17 56 17 53Z', '#4fae83', soft) +
    p('M22 5H42V15H22Z', '#a8703c') +
    mint(32, 54, 0, 0.75) +
    flat('M18 32C18 40 18 48 19 54L22 54C21 46 21 38 22 30Z', '#fff', 0.7),
  'cao-xoa': () =>
    p('M8 36V46C8 54 20 58 32 58 44 58 56 54 56 46V36Z', '#a3231f') +
    oval(32, 35, 24, 12, '#d8402f') +
    oval(32, 35, 18, 8.4, '#f7dc8c') +
    at(32, 41, 0.5, 0, mint(0, 0, -38, 1) + mint(0, 0, 38, 1) + mint(0, 1, 0, 1)) +
    line('M10 46C18 53 46 53 54 46', '#f2c14e', 2),
  'keo-ho': () =>
    candy(26, 23, -16, '#3f9a6a', '#d5f3dc') + candy(38, 43, 14, '#e8842a', '#ffe0b0'),
  'thu-o-che': () => slices('#4a2a26', '#1f1414', '#a86a58'),
  'ruou-thu-o': () =>
    jar(
      '#6b2a22',
      at(26, 48, 0.75, 8, slice(0, 0, 0, '#4a2a26', '#1f1414', '#a86a58')) +
        dots([
          [40, 44, 0],
          [44, 51, 20],
          [36, 53, -20],
        ]),
    ),
  'tuu-quy': () => slices('#f0d6a4', '#8a5a2a', '#b98a4e'),
  'quy-ty': () =>
    plate(
      many(
        [
          [21, 38],
          [33, 40],
          [44, 37],
          [27, 30],
          [38, 29],
          [32, 22],
        ],
        (x, y) => ball(x, y, 6.6, '#3b2320', '#c99a80'),
      ),
    ),
  'ga-tan-thuoc': () =>
    casserole(
      '#40241c',
      inPot +
        date(17, 30, 0, 0.42) +
        dots([
          [47, 30, 20],
          [42, 33, 0],
        ]),
    ),
  'tra-linh-chi': () => cup('#8f4a1c', mushroom(31, 22, 0.32)),
  'ruou-linh-chi': () => jar('#c9742a', mushroom(32, 42, 0.62)),
  'yen-tao': () =>
    steam +
    bowl(
      '#f5efdc',
      line('M14 27C20 23 25 31 31 26 37 22 43 31 50 26M18 31C25 27 32 33 44 30', '#fff', 2.4) +
        date(32, 27, 8, 0.58),
    ),
  'yen-sen': () =>
    steam +
    bowl(
      '#efe0ad',
      seed(21, 27) +
        seed(43, 28, 20) +
        line('M15 26C21 22 27 30 33 25 38 21 44 27 49 25M22 31C28 28 35 33 41 31', '#fff', 2.4),
    ),
  'ga-dong-trung': () =>
    casserole(
      '#dfae45',
      inPot + at(16, 25, 0.3, -30, worm(0, 0, 0)) + at(48, 25, 0.3, 30, worm(0, 0, 0)),
    ),
  'nhung-tan': () =>
    powder('#cfa07a', '#f3dcc4', at(43, 41, 0.25, 12, antler('#a86a40', '#e9c59c'))),
  'ruou-nhung': () =>
    jar(
      '#b8561c',
      at(13, 28, 0.44, -6, antler('#e3b98a', '#fff0d8')) +
        at(31, 28, 0.44, 6, sen('#c96a40', '#f0b090', '#8fae5a')),
    ),
  'thap-toan': () =>
    steam +
    p('M22 53H42L45 60H19Z', '#c98a1c') +
    p('M4 26C5 45 16 55 32 55 48 55 59 45 60 26Z', '#8d1f1b') +
    flat('M50 30C49 43 41 51 32 54 48 54 58 44 59 30Z', '#5f0f12') +
    line('M10 38C20 47 44 47 54 38', '#f2c14e', 2.4) +
    oval(32, 26, 28, 10, '#f2c14e') +
    oval(32, 27, 24, 7.4, '#5a2412') +
    oval(24, 25, 9, 1.8, '#a85a2c', -4, soft),
  'truong-sinh': () =>
    `<g stroke="none" fill="#ffd65a" opacity="0.550">${Array.from({ length: 12 }, (_, i) => `<path d="M32 30 29.500-1H34.500Z" transform="rotate(${i * 30} 32 30)"/>`).join('')}</g>` +
    p('M8 38 13 33H51L56 38V56H8Z', '#8d1f1b') +
    p('M13 33H51L56 38H8Z', '#5a2412') +
    line('M14 47H50', '#f2c14e', 2) +
    p('M27 43H37V52H27Z', '#f2c14e') +
    ball(32, 26, 14, '#f0a91e', '#fff6c8') +
    line('M24 31C28 36 37 36 41 30', '#b86a0c', 1.8),
};

const ART = { ...RAW_ART, ...GOODS_ART };

const cache = new Map<string, string>();
/** The picture of an ingredient or a finished good. */
export function icon(id: string): string {
  let svg = cache.get(id);
  if (!svg) {
    svg = `<svg viewBox="0 0 64 64" aria-hidden="true" stroke="${INK}" stroke-width="1.700" stroke-linejoin="round" stroke-linecap="round">${ART[id]?.() ?? ''}</svg>`;
    cache.set(id, svg);
  }
  return svg;
}

export const drawn = (id: string) => id in ART;

/** What an ingredient does to the colour of the pot, for those that do. */
export const TINT: Record<string, string> = {
  gung: '#e0b04a',
  que: '#a05424',
  'cam-thao': '#d9ac3e',
  'tao-do': '#b8402a',
  'ky-tu': '#d94a28',
  cuc: '#eec23c',
  nep: '#fbf3dc',
  duong: '#eed091',
  'dau-xanh': '#b8b545',
  sen: '#efe0b0',
  quyt: '#ee9430',
  'mat-ong': '#e8a028',
  sam: '#e6cf94',
  ga: '#ecc98a',
  ngai: '#7f9a50',
  trung: '#f3d68a',
  'dau-den': '#3a2636',
  'sinh-dia': '#7a4426',
  nhan: '#e9dcb0',
  'bac-ha': '#6fb87a',
  'ha-thu-o': '#7a3626',
  'duong-quy': '#b98a50',
  'linh-chi': '#9a4420',
  yen: '#f3ecd8',
  'dong-trung': '#dda038',
  nhung: '#a86c42',
  'tro-bep': '#6b6662',
  'duong-thang': '#b4560e',
  'thuc-dia': '#2c1c1c',
  'thu-o-che': '#36201e',
  'hong-sam': '#a84a28',
  'thap-toan': '#5a2412',
};
