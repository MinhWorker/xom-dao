// Paints the Bến's backdrops (apps/hub/src/harbour-art/harbour-<id>.webp, 2400×1080, 20:9) in code:
//   node scripts/harbour-backdrops.mjs [id ...] [--scale=0.5] [--out=<dir>]
// A phone or a 16:9 screen shows the height whole and crops the sides, the panels cover the right
// half, and the character stands about a quarter in: keep the subject between 12% and 50% across.
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { H, hex, Painting, random, W } from './lib/backdrop-paint.mjs';
import * as props from './lib/backdrop-props.mjs';

const flag = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const scale = Number(flag('scale') ?? 1);
const out = resolve(
  flag('out') ?? fileURLToPath(new URL('../apps/hub/src/harbour-art', import.meta.url)),
);
const stops = (list) => list.map(([at, c]) => [at, hex(c)]);

const SCENES = {
  /** The night port, the Bến's first backdrop: neon towers behind tiled roofs, lanterns let go under a ringed moon. */
  async night(p, rnd) {
    const horizon = 600;
    const moon = [1720, 190];
    p.sky(
      stops([
        [0, '#060a16'],
        [0.4, '#0f1b30'],
        [0.75, '#203449'],
        [1, '#3d5563'],
      ]),
      horizon,
    );
    p.glow(...moon, 280, hex('#6fb0c8'), 0.22);
    p.wisps({
      y0: -90,
      y1: 540,
      lit: hex('#4f6a80'),
      shade: hex('#0d1626'),
      cover: 0.52,
      seed: 6.4,
      scale: 1.5,
      light: [18, -26],
      alpha: 0.8,
    });
    p.disc(...moon, 84, hex('#c4dfe4'), 4);
    await p.svg(
      `<g transform="translate(220 -15)" fill="#8fb4c2" opacity="0.6"><circle cx="1470" cy="185" r="20"/><circle cx="1530" cy="232" r="27"/><circle cx="1524" cy="165" r="11"/><circle cx="1466" cy="244" r="13"/></g>`,
      { blur: 3 },
    );
    const smoke = (width, opacity) =>
      `<g fill="none" stroke="#a6ece6" stroke-width="${width}" stroke-opacity="${opacity}" stroke-linecap="round" transform="translate(220 -15)"><path d="M1398 262 C1300 300 1290 232 1420 190 C1540 150 1700 120 1712 164 C1720 196 1640 222 1592 232"/><path d="M1290 300 C1210 210 1390 170 1330 70 C1310 30 1350 -10 1400 -30"/><path d="M1000 372 C1120 330 1210 420 1330 396 C1420 380 1440 420 1470 452"/><path d="M1610 390 C1700 372 1760 300 1870 306 C1980 312 2040 214 2140 206 C2200 200 2230 160 2260 120"/></g>`;
    await p.svg(smoke(34, 0.2), { blur: 14 });
    await p.svg(smoke(9, 0.3), { blur: 5 });

    const teal = { glass: '#0c1d2b', lit: '#2fc9b4', edge: '#2a6f78' };
    const pink = { glass: '#181528', lit: '#8a4f9e', edge: '#6a4a80' };
    const far = { glass: '#1b2d3f', lit: '#5f8f9e', edge: '#2a4254' };
    const stand = (list) =>
      `<g transform="translate(0 ${horizon})">${list.map((t) => props.tower({ rnd, ...t })).join('')}</g>`;
    await p.svg(
      stand(
        Array.from({ length: 30 }, (_, k) => ({
          ...far,
          x: k * 82 + rnd() * 40 - 30,
          w: 46 + rnd() * 34,
          h: 90 + rnd() * 130,
        })),
      ),
      { opacity: 0.6, blur: 1.5 },
    );
    p.mist({ y: 560, spread: 110, colour: hex('#48636f'), alpha: 0.45, seed: 3 });
    await p.svg(
      stand([
        { ...teal, x: 330, w: 84, h: 260 },
        { ...teal, x: 440, w: 112, h: 330, sign: '#38e8dc' },
        { ...pink, x: 566, w: 70, h: 200 },
        { ...teal, x: 640, w: 150, h: 300, brace: true, sign: '#ff5fb8' },
        { ...teal, x: 810, w: 116, h: 440, brace: true },
        { ...pink, x: 930, w: 84, h: 190, sign: '#ff5fb8' },
        { ...teal, x: 1016, w: 92, h: 330, sign: '#38e8dc' },
        { ...teal, x: 1150, w: 70, h: 210 },
        { ...teal, x: 1930, w: 84, h: 270, sign: '#38e8dc' },
        { ...teal, x: 2036, w: 112, h: 370, brace: true, sign: '#ff5fb8' },
        { ...pink, x: 2160, w: 74, h: 220 },
      ]),
    );
    p.mist({ y: 590, spread: 90, colour: hex('#3f6a72'), alpha: 0.5, seed: 9 });

    const old = {
      wall: '#2b2a35',
      dark: '#0c0f1a',
      roof: '#1b2735',
      edge: '#4a6272',
      lamp: '#ffb85a',
    };
    const stone = { stone: '#1c2430', light: '#4d5f6c', lamp: '#ffc56a' };
    const shore = [
      [1290, 0.5, props.pagoda({ ...old, floors: 5 })],
      [1770, 0.52, props.pagoda({ ...old, floors: 6 })],
      [1880, 0.4, props.pagoda({ ...old, floors: 5 })],
      [980, 0.5, props.pagoda({ ...old, floors: 4 })],
      [60, 0.95, props.hall({ ...old, w: 260, h: 84 })],
      [330, 0.92, props.hall({ ...old, w: 220, h: 92, floors: 2 })],
      [560, 0.7, props.hall({ ...old, w: 190, h: 76 })],
      [870, 0.74, props.hall({ ...old, w: 170, h: 78, floors: 2 })],
      [1130, 0.6, props.hall({ ...old, w: 200, h: 80 })],
      [1400, 0.62, props.hall({ ...old, w: 180, h: 80, floors: 2 })],
      [1980, 0.8, props.hall({ ...old, w: 200, h: 84 })],
      [2230, 1.15, props.hall({ ...old, w: 240, h: 100, floors: 3 })],
    ]
      .map(([x, s, art]) => `<g transform="translate(${x} ${horizon - 8}) scale(${s})">${art}</g>`)
      .join('');
    await p.svg(`${shore}<path d="M0 ${horizon - 14} H${W} V${horizon + 4} H0 Z" fill="#121a25"/>
      <g transform="translate(715 ${horizon})">${props.bridge({ ...stone, w: 250, h: 74 })}</g><g transform="translate(1265 ${horizon})">${props.bridge({ ...stone, w: 260, h: 78 })}</g><g transform="translate(1850 ${horizon})">${props.bridge({ ...stone, w: 280, h: 86 })}</g>`);
    p.mist({ y: 596, spread: 34, colour: hex('#5d7f88'), alpha: 0.4, seed: 5 });

    const boat = {
      sail: '#3a3338',
      shade: '#17161e',
      hull: '#17151b',
      rail: '#4a3a34',
      lamp: '#ffc766',
    };
    const things = props.floating([
      { x: 1010, y: 640, scale: 0.56, art: props.junk(boat) },
      {
        x: 1500,
        y: 652,
        scale: 1.02,
        art: props.lighthouse({
          wall: '#55606c',
          band: '#38434f',
          dark: '#0c121c',
          rock: '#10161f',
          lamp: '#ffe09a',
        }),
      },
      {
        x: 1270,
        y: 690,
        scale: 0.8,
        art: props.sampan({ hull: '#141318', roof: '#4a3e38', lamp: '#ffc766' }),
      },
      { x: 1850, y: 700, scale: 0.78, flip: -1, art: props.junk(boat) },
      { x: 2290, y: 770, scale: 1.12, flip: -1, art: props.junk({ ...boat, sail: '#443535' }) },
    ]);
    const lanterns = [
      [1060, 80, 1],
      [1200, 46, 0.7],
      [800, 124, 0.55],
      [1180, 180, 0.52],
      [660, 285, 0.5],
      [450, 150, 0.4],
      [430, 320, 0.36],
      [1090, 285, 0.46],
      [1255, 370, 0.5],
      [1870, 280, 0.72],
      [1996, 60, 0.6],
      [2096, 184, 0.5],
      [1930, 420, 0.4],
      [560, 60, 0.42],
      [930, 200, 0.4],
      [2300, 120, 0.45],
      ...Array.from({ length: 110 }, () => {
        const t = rnd();
        return [
          1360 - t * 260 + (rnd() - 0.5) * (120 + t * 420),
          540 - t * 440,
          0.09 + t * 0.14 + rnd() * 0.07,
        ];
      }),
    ];
    await p.svg(props.skyLanterns(lanterns));
    await p.water({
      horizon,
      deep: hex('#1d3440'),
      near: hex('#0a131e'),
      mirrored: things.down,
      crest: hex('#8fb6bc'),
      clear: 0.9,
      chop: 1.05,
      foam: 0.02,
      glitter: { x: moon[0], width: 130, power: 0.16, colour: hex('#a8dce4') },
    });
    await p.svg(things.up);
    p.glow(1500, 315, 90, hex('#ffc060'), 0.42);
    p.mist({ y: 640, spread: 34, colour: hex('#4f6e78'), alpha: 0.32, seed: 14 });
    p.deck({
      horizon,
      far: 800,
      right: 1330,
      vanish: 960,
      kind: 'stone',
      base: hex('#1d2430'),
      light: hex('#4b5561'),
      gap: hex('#070a10'),
      side: hex('#161c26'),
      wet: 0.22,
      lamp: { x: 380, y: 940, size: 420, colour: hex('#ffa048'), power: 1.25 },
    });
    await p.svg(`${props.lampPost({ x: 560, y: 806, h: 330, scale: 0.8, lamps: ['#ff9a3c'], wood: '#14131a', light: '#4a4038' })}
      ${props.lampPost({ x: 220, y: 890, h: 690, lamps: ['#ff9a3c', '#ff9a3c'], wood: '#17141a', light: '#5a4636' })}
      ${props.bollard({ x: 1000, y: 852, scale: 0.6, iron: '#161a24', light: '#5d6b7a', rope: '#8a7050' })}
      ${props.barrel({ x: 70, y: 985, scale: 1, wood: '#3f2e28', dark: '#17131a', hoop: '#4b515d' })}
      ${props.barrel({ x: 176, y: 1030, scale: 1.08, wood: '#4c362a', dark: '#1a151b', hoop: '#59606c' })}
      ${props.coil({ x: 905, y: 1034, scale: 0.98, rope: '#80674a', dark: '#241c1a' })}
      ${props.bollard({ x: 1160, y: 1024, scale: 1.08, iron: '#161a24', light: '#5d6b7a', rope: '#9a7c54' })}`);
    p.glow(356, 310, 120, hex('#ff9a3c'), 0.3);
    p.glow(356, 448, 120, hex('#ff9a3c'), 0.3);
    return { brush: 3.5, bloom: { from: 0.6, size: 30, power: 0.62 } };
  },

  /** Sunset over Hạ Long: red sails, limestone islands, a wooden pier. */
  async 'hoang-hon'(p) {
    const horizon = 610;
    const sun = [1010, 520];
    p.sky(
      stops([
        [0, '#2b2c6e'],
        [0.28, '#7a4a9c'],
        [0.52, '#e2658a'],
        [0.76, '#ff9d62'],
        [1, '#ffdc8c'],
      ]),
      horizon,
    );
    p.glow(...sun, 420, hex('#ffb060'), 0.26, 1.3);
    p.wisps({
      y0: 0,
      y1: 330,
      lit: hex('#ff9f8a'),
      shade: hex('#6b4596'),
      cover: 0.47,
      seed: 3.1,
      scale: 1.5,
      light: [30, 26],
      alpha: 0.85,
    });
    const cloud = {
      lit: hex('#ffd9a0'),
      mid: hex('#f58a7e'),
      shade: hex('#7d4a96'),
      haze: hex('#ffb27a'),
      sun: [0.2, 0.55, 0.5],
      rim: hex('#fff0b8'),
    };
    p.cumulus({ ...cloud, x: 480, y: 545, w: 900, h: 390, seed: 21 });
    p.cumulus({ ...cloud, x: 1640, y: 555, w: 1000, h: 330, seed: 8, sun: [-0.5, 0.45, 0.5] });
    p.glow(...sun, 120, hex('#ffd080'), 0.32);
    p.wisps({
      y0: 420,
      y1: 600,
      lit: hex('#ffe9b0'),
      shade: hex('#e8707e'),
      cover: 0.4,
      seed: 7.7,
      scale: 1.1,
      light: [0, 20],
      alpha: 0.75,
    });
    const rock = { trees: hex('#4a3a5c'), haze: hex('#ffab78') };
    p.rocks({
      ...rock,
      foot: horizon,
      base: hex('#9a5f86'),
      light: hex('#ffa07a'),
      mist: 0.52,
      seed: 4,
      rocks: [
        [150, 110, 150],
        [330, 90, 210],
        [430, 120, 120],
        [1290, 80, 130],
        [1400, 110, 200],
        [1560, 120, 150],
        [1750, 90, 240],
        [1880, 140, 170],
        [2120, 110, 190],
        [2290, 150, 240],
      ],
    });
    p.rocks({
      ...rock,
      foot: horizon + 10,
      base: hex('#5a3a6e'),
      light: hex('#f07f6c'),
      mist: 0.2,
      seed: 9,
      rocks: [
        [60, 130, 260],
        [210, 90, 170],
        [1590, 70, 150],
        [1690, 100, 270],
        [2010, 90, 180],
        [2160, 130, 330],
        [2350, 120, 260],
      ],
    });
    const boats = props.floating([
      { x: 700, y: 652, scale: 0.86, art: props.junk({}) },
      { x: 1330, y: 640, scale: 0.42, flip: -1, art: props.junk({ sail: '#d96a45' }) },
      { x: 1800, y: 700, scale: 0.8, flip: -1, art: props.junk({}) },
      { x: 1130, y: 690, scale: 0.6, art: props.sampan({ lamp: '#ffe08a' }) },
    ]);
    await p.water({
      horizon,
      deep: hex('#a04a78'),
      near: hex('#3d2560'),
      mirrored: boats.down,
      crest: hex('#ffc08a'),
      clear: 0.8,
      chop: 0.8,
      glitter: { x: sun[0], width: 120, power: 0.6, colour: hex('#ffc070') },
    });
    p.disc(...sun, 62, hex('#fffbe0'), 5);
    await p.svg(boats.up);
    await p.svg(
      props.gulls(
        [
          [560, 250, 0.8],
          [640, 210, 0.6],
          [880, 300, 0.7],
          [1240, 220, 0.8],
          [1300, 260, 0.5],
        ],
        '#4a2f66',
      ),
    );
    p.deck({
      horizon,
      far: 800,
      right: 1330,
      vanish: 980,
      kind: 'wood',
      base: hex('#4a2a3c'),
      light: hex('#c97a5c'),
      gap: hex('#1d1024'),
      side: hex('#4a2634'),
      lamp: { x: 330, y: 960, size: 420, colour: hex('#ff9a50'), power: 0.7 },
    });
    await p.svg(`${props.bollard({ x: 1010, y: 850, scale: 0.62, iron: '#2f1d33', light: '#a8607a', rope: '#d09a68' })}
      ${props.lampPost({ x: 300, y: 880, h: 640, lamps: ['#ff8a3c', '#ff8a3c'], wood: '#2f1a28', light: '#a85a50' })}
      ${props.barrel({ x: 150, y: 1000, scale: 1.05, wood: '#8a4a40', dark: '#3a1c2c', hoop: '#a8788a' })}
      ${props.bollard({ x: 1170, y: 1020, scale: 1.05, iron: '#2f1d33', light: '#a8607a', rope: '#d09a68' })}
      ${props.coil({ x: 960, y: 1035, scale: 0.95, rope: '#d09a68', dark: '#5a2f30' })}`);
    p.glow(436, 370, 90, hex('#ff9a40'), 0.16);
    p.glow(436, 508, 90, hex('#ff9a40'), 0.16);
    return { brush: 5, bloom: { from: 0.82, size: 30, power: 0.28 } };
  },

  /** A bright noon on the central coast: a towering cloud, painted fishing boats, palms, a stone quay. */
  async nang(p) {
    const horizon = 600;
    p.sky(
      stops([
        [0, '#1763c4'],
        [0.35, '#2f93e6'],
        [0.7, '#7fcaf5'],
        [1, '#d6f3fb'],
      ]),
      horizon,
    );
    p.wisps({
      y0: 0,
      y1: 330,
      lit: hex('#ffffff'),
      shade: hex('#b9dcf6'),
      cover: 0.42,
      seed: 5.2,
      scale: 1.7,
      light: [-20, -24],
      alpha: 0.75,
    });
    const cloud = {
      lit: hex('#ffffff'),
      mid: hex('#b9d6f4'),
      shade: hex('#6f9cd6'),
      haze: hex('#b9e2f6'),
      sun: [-0.62, -0.72, 0.12],
    };
    p.cumulus({ ...cloud, x: 1960, y: 590, w: 1000, h: 380, seed: 12 });
    p.cumulus({ ...cloud, x: 860, y: 592, w: 1150, h: 560, seed: 33 });
    p.cumulus({ ...cloud, x: 130, y: 596, w: 700, h: 210, seed: 5 });
    const rock = { trees: hex('#2f8f58'), haze: hex('#bfe6f5'), from: -1, rough: 2.2 };
    p.rocks({
      ...rock,
      foot: horizon,
      base: hex('#5f94b4'),
      light: hex('#a8d3d8'),
      mist: 0.5,
      seed: 14,
      rocks: [
        [1420, 260, 70],
        [1650, 280, 120],
        [1980, 330, 150],
        [2280, 280, 110],
      ],
    });
    p.rocks({
      ...rock,
      foot: horizon + 6,
      base: hex('#6e8f7c'),
      light: hex('#f0dcae'),
      mist: 0.12,
      seed: 19,
      rocks: [
        [1130, 120, 60],
        [1220, 90, 84],
        [2240, 200, 130],
        [2400, 180, 190],
      ],
    });
    const boats = props.floating([
      {
        x: 1500,
        y: 640,
        scale: 0.42,
        art: props.fishingBoat({ hull: '#e0a83c', stripe: '#2b7fc4' }),
      },
      {
        x: 1180,
        y: 660,
        scale: 0.55,
        flip: -1,
        art: props.fishingBoat({ hull: '#3aa89a', cabin: '#f0c24a', stripe: '#f6efe0' }),
      },
      { x: 760, y: 712, scale: 1.05, art: props.fishingBoat({}) },
      {
        x: 1830,
        y: 750,
        scale: 1.15,
        flip: -1,
        art: props.fishingBoat({
          hull: '#d9503f',
          stripe: '#2f9e8a',
          cabin: '#3b86c9',
          roof: '#f0c24a',
        }),
      },
      { x: 1330, y: 770, scale: 0.95, art: props.basketBoat({}) },
      { x: 1490, y: 850, scale: 1.2, flip: -1, art: props.basketBoat({ rim: '#e6c07a' }) },
    ]);
    await p.water({
      horizon,
      deep: hex('#2f9fc8'),
      near: hex('#0e7f9c'),
      mirrored: boats.down,
      crest: hex('#d8fbf6'),
      clear: 0.62,
      chop: 0.9,
      foam: 0.3,
      glitter: { x: 900, width: 520, power: 0.3, colour: hex('#ffffff') },
    });
    await p.svg(boats.up);
    await p.svg(
      props.gulls(
        [
          [420, 330, 1],
          [500, 280, 0.8],
          [1010, 420, 0.7],
          [1300, 250, 1.1],
          [1390, 300, 0.7],
          [1700, 200, 0.8],
        ],
        '#f7fbff',
      ),
    );
    p.deck({
      horizon,
      far: 812,
      right: 1290,
      vanish: 960,
      kind: 'stone',
      base: hex('#a88e74'),
      light: hex('#ffeccb'),
      gap: hex('#6f5d58'),
      side: hex('#8b7466'),
    });
    await p.svg(`${props.palm({ x: 96, y: 900, h: 640, lean: 190, scale: 1.05 })}${props.palm({ x: -40, y: 960, h: 500, lean: 120, scale: 1.1, leaf: '#3c9c52' })}
      ${props.bollard({ x: 1000, y: 868, scale: 0.6, iron: '#3b4a5c', light: '#93a8ba', rope: '#e0bd84' })}
      ${props.crate({ x: 236, y: 1000, scale: 1.05, fill: Array.from({ length: 9 }, (_, k) => `<circle cx="${-76 + k * 19}" cy="${-104 - (k % 2) * 13}" r="21" fill="${['#ffb02e', '#ff8a2a', '#8cc63f'][k % 3]}"/>`).join('') })}
      ${props.bollard({ x: 1140, y: 1024, scale: 1, iron: '#3b4a5c', light: '#93a8ba', rope: '#e0bd84' })}
      ${props.coil({ x: 930, y: 1040, scale: 0.95, rope: '#e6c48c', dark: '#8a6238' })}`);
    return { brush: 4.5, bloom: { from: 0.9, size: 24, power: 0.16 } };
  },

  /** Rain at dusk in the stilt-house quarter: neon signs, lit windows, a wet dock. */
  async mua(p, rnd) {
    const horizon = 590;
    p.sky(
      stops([
        [0, '#0d1230'],
        [0.4, '#1f2856'],
        [0.75, '#44407e'],
        [1, '#7f5a94'],
      ]),
      horizon,
    );
    p.wisps({
      y0: -120,
      y1: 560,
      lit: hex('#6a64a6'),
      shade: hex('#161b40'),
      cover: 0.66,
      seed: 12.4,
      scale: 1.9,
      light: [10, 34],
      alpha: 0.85,
    });
    p.glow(1050, 590, 420, hex('#e0609a'), 0.2, 1.8);
    const tower = (x, w, h, c, l) =>
      `<path d="M${x} ${horizon} V${horizon - h} H${x + w} V${horizon} Z" fill="${c}"/>${Array.from({ length: Math.floor((w * h) / 520) }, () => `<path d="M${(x + 8 + Math.floor(rnd() * ((w - 16) / 13)) * 13).toFixed(0)} ${(horizon - h + 12 + Math.floor(rnd() * ((h - 20) / 17)) * 17).toFixed(0)} h7 v9 h-7 Z" fill="${rnd() > 0.6 ? l : '#ffd59a'}" opacity="${(0.25 + rnd() * 0.6).toFixed(2)}"/>`).join('')}`;
    const city = (count, low, high, c, l) =>
      Array.from({ length: count }, (_, k) =>
        tower(
          ((k + rnd() * 0.7) * (W + 100)) / count - 50,
          60 + rnd() * 80,
          low + rnd() * (high - low),
          c,
          l,
        ),
      ).join('');
    await p.svg(city(26, 90, 330, '#3c3a72', '#5fe0e8'), { opacity: 0.75, blur: 1.5 });
    p.mist({ y: 520, spread: 90, colour: hex('#6d5a9c'), alpha: 0.5, seed: 2 });
    await p.svg(city(24, 60, 210, '#262a58', '#ff7ac0'));
    p.mist({ y: 575, spread: 60, colour: hex('#8a5f9e'), alpha: 0.45, seed: 6 });
    const sign = (x, y, w, h, c) =>
      `<path d="M${x + w * 0.25} ${y + h} V-230 M${x + w * 0.75} ${y + h} V-230" stroke="#14142e" stroke-width="8"/><path d="M${x} ${y} h${w} v${h} h${-w} Z" fill="#14142e"/><path d="M${x + 6} ${y + 6} h${w - 12} v${h - 12} h${12 - w} Z" fill="none" stroke="${c}" stroke-width="6"/>`;
    const glyph = (d, c) =>
      `<path d="${d}" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
    const fish = `${sign(0, -372, 150, 84, '#4ff0e0')}${glyph('M28 -330 Q60 -362 96 -330 Q60 -298 28 -330 Z M96 -330 l24 -18 v36 Z', '#ff6fb4')}`;
    const cup = `${sign(20, -372, 84, 130, '#ff5fa8')}${glyph('M40 -300 h36 q0 40 -18 40 q-18 0 -18 -40 M46 -318 q8 -12 0 -24 M64 -318 q8 -12 0 -24', '#ffe07a')}`;
    const house = { wall: '#5a4468', dark: '#1a1736', lamp: '#ffc56e' };
    const homes = props.floating([
      {
        x: 1560,
        y: 640,
        scale: 0.72,
        art: props.stiltHouse({ ...house, w: 230, h: 130, roof: '#3b3f74' }),
      },
      {
        x: 1760,
        y: 650,
        scale: 0.85,
        art: props.stiltHouse({ ...house, w: 210, h: 170, roof: '#7a3f5e', sign: cup }),
      },
      {
        x: 2020,
        y: 670,
        scale: 1.05,
        art: props.stiltHouse({ ...house, w: 260, h: 150, roof: '#33507a' }),
      },
      {
        x: 2310,
        y: 700,
        scale: 1.25,
        art: props.stiltHouse({ ...house, w: 240, h: 180, roof: '#6d3a58' }),
      },
      {
        x: 160,
        y: 690,
        scale: 1.2,
        art: props.stiltHouse({ ...house, w: 300, h: 170, roof: '#33507a' }),
      },
      {
        x: 520,
        y: 655,
        scale: 0.95,
        art: props.stiltHouse({ ...house, w: 250, h: 160, roof: '#7a3f5e', sign: fish }),
      },
      {
        x: 790,
        y: 634,
        scale: 0.72,
        art: props.stiltHouse({ ...house, w: 220, h: 130, roof: '#3b3f74', sign: cup }),
      },
      { x: 1100, y: 690, scale: 0.95, art: props.sampan({ roof: '#6a4a5c', lamp: '#ffca6a' }) },
      {
        x: 1420,
        y: 760,
        scale: 1.15,
        flip: -1,
        art: props.sampan({ roof: '#59507a', lamp: '#ffca6a' }),
      },
    ]);
    await p.water({
      horizon,
      deep: hex('#3a3570'),
      near: hex('#12183c'),
      mirrored: homes.down,
      crest: hex('#a884c8'),
      clear: 0.85,
      chop: 0.75,
      foam: 0.04,
    });
    await p.svg(homes.up);
    await p.svg(`${props.lanternString({ x0: 640, y0: 440, x1: 960, y1: 520, colours: ['#ff6a4a', '#ffb03c'], scale: 0.5, count: 7, sag: 26 })}
      ${props.lanternString({ x0: 1000, y0: 520, x1: 1480, y1: 470, colours: ['#ffb03c', '#ff5f8f'], scale: 0.5, count: 9, sag: 40 })}`);
    for (const [x, y, c, a] of [
      [200, 520, '#ffb060', 0.14],
      [540, 520, '#ffb060', 0.12],
      [800, 530, '#ff9a80', 0.1],
      [590, 342, '#40e8e0', 0.12],
      [832, 414, '#ff60a8', 0.12],
      [1812, 388, '#ff60a8', 0.12],
      [2020, 520, '#ffb060', 0.12],
      [2310, 500, '#ffb060', 0.14],
    ])
      p.glow(x, y, 120, hex(c), a);
    p.deck({
      horizon,
      far: 806,
      right: 1310,
      vanish: 970,
      kind: 'wood',
      base: hex('#1c1c3c'),
      light: hex('#6a5a86'),
      gap: hex('#090a1c'),
      side: hex('#1e1b3c'),
      wet: 0.75,
      lamp: { x: 420, y: 940, size: 380, colour: hex('#ffa050'), power: 1.1 },
    });
    await p.svg(`${props.lampPost({ x: 270, y: 884, h: 660, lamps: ['#ff7a3c', '#ff7a3c'], wood: '#120f28', light: '#5a4a78' })}
      ${props.bollard({ x: 1000, y: 856, scale: 0.6, iron: '#15162e', light: '#6a6a9c', rope: '#8a7060' })}
      ${props.barrel({ x: 120, y: 1010, scale: 1.05, wood: '#4a3650', dark: '#17142e', hoop: '#7c7ca4' })}
      ${props.bollard({ x: 1150, y: 1022, scale: 1.02, iron: '#15162e', light: '#6a6a9c', rope: '#8a7060' })}`);
    p.glow(406, 334, 110, hex('#ff9038'), 0.22);
    p.glow(406, 472, 110, hex('#ff9038'), 0.22);
    const rain = (count, len, width, alpha) =>
      `<path d="${Array.from({ length: count }, () => {
        const x = rnd() * (W + 200);
        const y = rnd() * (H + 100) - 100;
        const l = len * (0.6 + rnd() * 0.8);
        return `M${x.toFixed(0)} ${y.toFixed(0)} l${(-l * 0.16).toFixed(0)} ${l.toFixed(0)}`;
      }).join(
        ' ',
      )}" stroke="#c8d4ff" stroke-width="${width}" stroke-opacity="${alpha}" fill="none"/>`;
    const rings = Array.from({ length: 150 }, () => {
      const y = 640 + rnd() ** 0.8 * 430;
      const r = 5 + ((y - 600) / 480) * 26 * (0.5 + rnd());
      return `<ellipse cx="${(rnd() * W).toFixed(0)}" cy="${y.toFixed(0)}" rx="${r.toFixed(1)}" ry="${(r * 0.26).toFixed(1)}"/>`;
    }).join('');
    return {
      brush: 4.5,
      bloom: { from: 0.62, size: 34, power: 0.6 },
      after: () =>
        p.svg(
          `${rain(900, 46, 1.6, 0.2)}${rain(260, 110, 2.6, 0.24)}<g fill="none" stroke="#d6dcff" stroke-width="2" stroke-opacity="0.34">${rings}</g>`,
        ),
    };
  },

  /** The Milky Way over a glowing sea: a lighthouse, sampans, sparks of plankton. */
  async sao(p, rnd) {
    const horizon = 620;
    p.sky(
      stops([
        [0, '#070b2a'],
        [0.4, '#10205a'],
        [0.75, '#1f4a8a'],
        [1, '#4a9ab0'],
      ]),
      horizon,
    );
    p.river({
      from: [560, 700],
      to: [1560, -120],
      width: 210,
      core: hex('#ffd9f0'),
      edge: hex('#6a5ae0'),
      dust: hex('#0a0c2c'),
      power: 0.36,
      until: horizon,
    });
    p.glow(700, 640, 460, hex('#50d8d0'), 0.16, 2);
    const star = (x, y, r, c) =>
      `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${c}"/>`;
    const tint = () => ['#ffffff', '#cfe4ff', '#ffe9c8', '#ffd3ec'][Math.floor(rnd() * 4)];
    const field = Array.from({ length: 1500 }, () =>
      star(rnd() * W, rnd() ** 1.25 * (horizon - 20), 0.6 + rnd() ** 5 * 3.4, tint()),
    ).join('');
    const cross = [
      [330, 150, 9],
      [900, 130, 12],
      [1240, 300, 8],
      [1690, 190, 11],
      [2080, 110, 8],
      [700, 250, 7],
      [2240, 260, 9],
    ]
      .map(
        ([x, y, r]) =>
          `<path transform="translate(${x} ${y})" d="M0 ${-r * 1.6} Q1.5 -1.5 ${r * 1.6} 0 Q1.5 1.5 0 ${r * 1.6} Q-1.5 1.5 ${-r * 1.6} 0 Q-1.5 -1.5 0 ${-r * 1.6} Z" fill="#fff"/>`,
      )
      .join('');
    const trail = (x, y, l) =>
      `<path d="M${x} ${y} l${l} ${-l * 0.42} l2 5 Z" fill="#fff" opacity="0.8"/>`;
    const rock = { trees: hex('#12294e'), haze: hex('#2f6f96'), from: 1 };
    p.rocks({
      ...rock,
      foot: horizon,
      base: hex('#1c3f70'),
      light: hex('#3f84a8'),
      mist: 0.4,
      seed: 31,
      rocks: [
        [90, 150, 120],
        [300, 120, 170],
        [450, 110, 90],
        [1480, 120, 110],
        [1640, 110, 190],
        [1850, 150, 140],
        [2120, 130, 220],
        [2320, 150, 160],
      ],
    });
    await p.svg(
      `<clipPath id="air"><path d="M0 0 H${W} V${horizon - 175} H0 Z"/></clipPath><g clip-path="url(#air)">${field}</g>${cross}${trail(1010, 330, 190)}${trail(430, 300, 130)}`,
    );
    p.rocks({
      ...rock,
      foot: horizon + 8,
      base: hex('#0e2148'),
      light: hex('#2c6690'),
      mist: 0.1,
      seed: 44,
      rocks: [
        [1560, 110, 130],
        [1720, 130, 250],
        [1980, 120, 160],
        [2210, 160, 300],
        [2390, 120, 200],
      ],
    });
    const things = props.floating([
      {
        x: 1080,
        y: 668,
        scale: 0.92,
        art: props.lighthouse({
          wall: '#8fa6d0',
          band: '#a8485e',
          dark: '#0c1634',
          rock: '#0b1734',
        }),
      },
      {
        x: 700,
        y: 700,
        scale: 0.85,
        art: props.sampan({ hull: '#0c1430', roof: '#3a4a78', lamp: '#ffd27a' }),
      },
      {
        x: 1440,
        y: 740,
        scale: 1.05,
        flip: -1,
        art: props.sampan({ hull: '#0c1430', roof: '#3a4a78', lamp: '#ffd27a' }),
      },
      {
        x: 1960,
        y: 712,
        scale: 0.8,
        flip: -1,
        art: props.junk({ sail: '#4a5a9c', shade: '#232c62', hull: '#0c1430', rail: '#2c3a6a' }),
      },
    ]);
    await p.water({
      horizon,
      deep: hex('#1d5c88'),
      near: hex('#071c46'),
      mirrored: things.down,
      crest: hex('#58c8d8'),
      clear: 0.8,
      chop: 0.7,
      foam: 0.08,
      glowLine: hex('#30e8e0'),
    });
    await p.svg(
      `<defs><linearGradient id="beam" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#fff2c0" stop-opacity="0.55"/><stop offset="1" stop-color="#fff2c0" stop-opacity="0"/></linearGradient><linearGradient id="beam2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff2c0" stop-opacity="0.4"/><stop offset="1" stop-color="#fff2c0" stop-opacity="0"/></linearGradient></defs>
      <path d="M1080 340 L240 190 V330 Z" fill="url(#beam)"/><path d="M1080 340 L2000 390 V500 Z" fill="url(#beam2)"/>`,
      { blur: 7 },
    );
    await p.svg(things.up);
    p.glow(1080, 337, 46, hex('#ffe6a0'), 0.4);
    p.deck({
      horizon,
      far: 816,
      right: 1300,
      vanish: 980,
      kind: 'stone',
      base: hex('#152450'),
      light: hex('#41689a'),
      gap: hex('#070d26'),
      side: hex('#122048'),
      lamp: { x: 380, y: 960, size: 360, colour: hex('#ffb060'), power: 1.5 },
    });
    await p.svg(`${props.lampPost({ x: 250, y: 892, h: 620, lamps: ['#ffa03c'], wood: '#0b1230', light: '#3f5a90' })}
      ${props.bollard({ x: 1000, y: 868, scale: 0.6, iron: '#0f1838', light: '#5078a8', rope: '#8a8ea8' })}
      ${props.coil({ x: 170, y: 1024, scale: 1.05, rope: '#8a86a0', dark: '#1c2248' })}
      ${props.bollard({ x: 1140, y: 1024, scale: 1.02, iron: '#0f1838', light: '#5078a8', rope: '#8a8ea8' })}`);
    p.glow(386, 382, 120, hex('#ffa040'), 0.26);
    const flies = Array.from(
      { length: 70 },
      () =>
        `<circle cx="${(rnd() * W).toFixed(0)}" cy="${(650 + rnd() * 400).toFixed(0)}" r="${(1.5 + rnd() * 3.5).toFixed(1)}" fill="#8ffff0" opacity="${(0.4 + rnd() * 0.6).toFixed(2)}"/>`,
    ).join('');
    return {
      brush: 3.5,
      bloom: { from: 0.6, size: 26, power: 0.6 },
      after: () =>
        p.svg(
          `<g clip-path="url(#a2)"><clipPath id="a2"><path d="M0 0 H${W} V400 H0 Z"/></clipPath>${Array.from({ length: 420 }, () => star(rnd() * W, rnd() * 400, 0.7 + rnd() ** 4 * 1.8, '#fff')).join('')}</g>${flies}`,
        ),
    };
  },

  /** A Tết morning: peach blossom over the quay, strings of lanterns, a pagoda in the mist. */
  async xuan(p, rnd) {
    const horizon = 606;
    p.sky(
      stops([
        [0, '#7fc4d8'],
        [0.35, '#b8dfe0'],
        [0.7, '#fbe3d2'],
        [1, '#ffd0c0'],
      ]),
      horizon,
    );
    p.glow(1000, 430, 380, hex('#ffe8c0'), 0.07);
    p.wisps({
      y0: 0,
      y1: 420,
      lit: hex('#ffffff'),
      shade: hex('#e8b8c4'),
      cover: 0.5,
      seed: 9.3,
      scale: 1.6,
      light: [-14, -26],
      alpha: 0.75,
    });
    p.disc(1000, 400, 58, hex('#fffaf0'), 5);
    const rock = { trees: hex('#5a9a8a'), haze: hex('#fcdccf'), from: -1, rough: 1.5 };
    p.rocks({
      ...rock,
      foot: horizon - 6,
      base: hex('#a8b8c8'),
      light: hex('#e8dcd8'),
      mist: 0.62,
      seed: 51,
      rocks: [
        [120, 200, 190],
        [380, 180, 250],
        [640, 200, 170],
        [1320, 200, 200],
        [1560, 190, 290],
        [1840, 220, 220],
        [2140, 200, 300],
        [2380, 160, 200],
      ],
    });
    p.mist({ y: 560, spread: 60, colour: hex('#fff0e6'), alpha: 0.7, seed: 4 });
    p.rocks({
      ...rock,
      foot: horizon + 6,
      base: hex('#6a94a0'),
      light: hex('#d8d4b8'),
      trees: hex('#4f9a72'),
      mist: 0.2,
      seed: 58,
      rough: 2.4,
      rocks: [
        [1330, 230, 80],
        [1560, 240, 130],
        [1980, 300, 120],
        [2280, 260, 190],
      ],
    });
    const red = { wall: '#e8c49a', dark: '#6a2f34', roof: '#c8483c', lamp: '#ffe39a' };
    const things = props.floating([
      { x: 2010, y: 640, scale: 0.85, art: props.stiltHouse({ ...red, w: 260, h: 130 }) },
      { x: 2270, y: 660, scale: 1, art: props.stiltHouse({ ...red, w: 230, h: 160 }) },
      {
        x: 820,
        y: 668,
        scale: 0.95,
        art: `${props.sampan({ hull: '#6a3a34', roof: '#d0a068' })}${boatFlowers(rnd)}`,
      },
      {
        x: 1190,
        y: 726,
        scale: 1.05,
        flip: -1,
        art: `${props.sampan({ hull: '#6a3a34', roof: '#d0a068' })}${boatFlowers(rnd)}`,
      },
      {
        x: 1660,
        y: 780,
        scale: 1.25,
        art: `${props.sampan({ hull: '#6a3a34', roof: '#d0a068' })}${boatFlowers(rnd)}`,
      },
    ]);
    await p.svg(
      `<g transform="translate(1350 544) scale(0.72)">${props.pagoda({ ...red, floors: 5 })}</g>`,
    );
    await p.water({
      horizon,
      deep: hex('#8fc4c4'),
      near: hex('#3f8f98'),
      mirrored: things.down,
      crest: hex('#ffffff'),
      clear: 0.85,
      chop: 0.6,
      foam: 0.14,
      glitter: { x: 1000, width: 200, power: 0.3, colour: hex('#fff0d0') },
    });
    await p.svg(things.up);
    p.mist({ y: 618, spread: 26, colour: hex('#fff4ec'), alpha: 0.55, seed: 8 });
    p.deck({
      horizon,
      far: 814,
      right: 1300,
      vanish: 970,
      kind: 'stone',
      base: hex('#a07c78'),
      light: hex('#ffe2cc'),
      gap: hex('#6f5058'),
      side: hex('#8a6664'),
    });
    await p.svg(`${props.lampPost({ x: 890, y: 852, h: 600, lamps: ['#e8382f', '#e8382f'], wood: '#6a3230', light: '#b86a50', core: '#ffd58a' })}
      ${props.crate({ x: 190, y: 1010, scale: 1.05, wood: '#c08a50', fill: Array.from({ length: 9 }, (_, k) => `<circle cx="${-76 + k * 19}" cy="${-104 - (k % 2) * 13}" r="21" fill="${['#ff9a2a', '#ffb52e'][k % 2]}"/>`).join('') })}
      ${props.bollard({ x: 1140, y: 1024, scale: 1, iron: '#5a4a58', light: '#b8a0a8', rope: '#e8c890' })}`);
    await p.svg(props.blossoms({ x: -60, y: -30, rnd, scale: 1.15 }));
    await p.svg(props.blossoms({ x: 2470, y: -40, rnd, scale: 1.05, flip: -1 }));
    const petals = Array.from({ length: 150 }, () => {
      const s = 5 + rnd() * 9;
      return `<path transform="translate(${(rnd() * W).toFixed(0)} ${(rnd() * H).toFixed(0)}) rotate(${(rnd() * 360).toFixed(0)}) scale(${(s / 10).toFixed(2)} ${((s / 10) * (0.5 + rnd() * 0.5)).toFixed(2)})" d="M0 -10 C9 -6 8 6 0 10 C-8 6 -9 -6 0 -10 Z" fill="${['#ff9fbe', '#ffc4d6', '#ff7fa8'][Math.floor(rnd() * 3)]}"/>`;
    }).join('');
    return { brush: 3.5, bloom: { from: 0.9, size: 28, power: 0.16 }, after: () => p.svg(petals) };
  },
};

/** Pots of blossom and mai heaped on a market sampan. */
function boatFlowers(rnd) {
  return [-112, -88, 82, 106]
    .flatMap((x, k) =>
      Array.from({ length: 16 }, () => {
        const a = rnd() * Math.PI * 2;
        const r = Math.sqrt(rnd());
        const c = k % 2 ? ['#ffd23a', '#ffe27a', '#f0a92e'] : ['#ff8fb4', '#ff6f9d', '#ffc4d6'];
        return `<circle cx="${(x + Math.cos(a) * r * 24).toFixed(1)}" cy="${(-66 + Math.sin(a) * r * 28).toFixed(1)}" r="${(5 + rnd() * 5).toFixed(1)}" fill="${c[Math.floor(rnd() * 3)]}"/>`;
      }),
    )
    .join('');
}

const names = process.argv.slice(2).filter((a) => !a.startsWith('--'));
mkdirSync(out, { recursive: true });
for (const id of names.length ? names : Object.keys(SCENES)) {
  const painting = new Painting(scale);
  const { brush, bloom, after } = await SCENES[id](painting, random(2026));
  painting.brush(brush);
  if (after) await after();
  await painting.bloom(bloom);
  const file = join(out, `harbour-${id}.webp`);
  const { size } = await painting.image().webp({ quality: 84, effort: 6 }).toFile(file);
  console.log(`${file} ${painting.w}×${painting.h} ${Math.round(size / 1024)} KB`);
}
