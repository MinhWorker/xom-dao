/** The kitchen's drawings: the room, the pot on its stove, the fan, the jugs, the flames and the old herbalist. */
import type { Base } from '../server/game/model.js';

const INK = '#3a2115';
const svg = (box: string, body: string, more = '') =>
  `<svg viewBox="${box}" aria-hidden="true" stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" ${more}>${body}</svg>`;
const p = (d: string, fill: string, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
const f = (d: string, fill: string, more = '') => p(d, fill, `stroke="none" ${more}`);
const l = (d: string, colour: string, width: number, more = '') =>
  `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" ${more}/>`;
const e = (x: number, y: number, rx: number, ry: number, fill: string, more = '') =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`;
const NONE = 'stroke="none"';

const bundle = (x: number, len: number, leaf: string, dark: string) => {
  const sprigs = [-14, -7, 0, 7, 14]
    .map((a) => {
      const leaves = [18, 30, 42, 54]
        .map(
          (y) =>
            `<path d="M0 ${y}C-9 ${y + 1}-10 ${y + 9}-7 ${y + 13} -2 ${y + 11} 0 ${y + 7} 0 ${y + 4} 0 ${y + 7} 2 ${y + 11} 7 ${y + 13} 10 ${y + 9} 9 ${y + 1} 0 ${y}Z" fill="${leaf}" stroke="${dark}" stroke-width="1"/>`,
        )
        .join('');
      return `<g transform="rotate(${a})">${l('M0 0V62', dark, 1.6)}${leaves}</g>`;
    })
    .join('');
  return `${l(`M${x}-120V${len}`, '#c9a468', 1.6)}<g transform="translate(${x} ${len})">${sprigs}${p('M-6 2H6V11H-6Z', '#b8402a', 'stroke-width="1.200"')}</g>`;
};

const pot = (x: number, y: number, s: number, body: string, band: string) =>
  `<g transform="translate(${x} ${y}) scale(${s})" stroke-width="1.800">${p('M-13-30C-22-24-22-6-13 0H13C22-6 22-24 13-30Z', body)}${f('M6-29C14-22 14-6 6-1H13C22-6 22-24 13-30Z', '#000', 'opacity="0.140"')}${l('M-18.500-17H18.500M-18.500-12H18.500', band, 1.6)}${p('M-10-35H10V-30H-10Z', body)}${e(0, -37, 3, 2.4, body)}</g>`;

/** The shop's wall with its round window, over the counter. Drawn once; the sky alone changes. */
export const room = () =>
  svg(
    '0 0 480 390',
    `<defs>
      <linearGradient id="tb-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b4640"/><stop offset="0.550" stop-color="#2b6459"/><stop offset="1" stop-color="#3a7a69"/></linearGradient>
      <linearGradient id="tb-table" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a5a30"/><stop offset="1" stop-color="#5f3018"/></linearGradient>
      <clipPath id="tb-moon"><circle cx="232" cy="168" r="100"/></clipPath>
    </defs>
    <rect x="-900" y="-900" width="2300" height="1300" fill="url(#tb-wall)" stroke="none"/>
    ${[-3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7].map((i) => f(`M${i * 96}-900H${i * 96 + 3}V330H${i * 96}Z`, '#143630', 'opacity="0.350"')).join('')}
    <g clip-path="url(#tb-moon)" stroke="none">
      <rect class="sky" x="120" y="60" width="230" height="220"/>
      <circle class="orb" cx="272" cy="126" r="22"/>
      <g class="stars" fill="#fff6d0">${[
        [170, 110],
        [200, 92],
        [232, 118],
        [190, 150],
        [300, 170],
        [250, 88],
        [310, 120],
      ]
        .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.600"/>`)
        .join('')}</g>
      <path class="far" d="M120 226C150 200 170 206 190 190 214 172 232 204 256 206 280 184 306 196 350 178V290H120Z"/>
      <path class="near" d="M120 248C160 226 196 238 232 234 270 230 300 220 350 234V290H120Z"/>
      ${l('M158 280C160 220 158 160 166 60M182 280C180 220 186 150 180 60', '#2f6b3f', 5)}
      ${l('M158 230H162M159 190H164M161 150H166M180 240H185M181 200H186M182 160H187M181 120H186', '#1d4a2c', 2)}
      ${f('M166 120C186 112 200 118 212 130 194 130 180 130 166 120ZM182 92C202 86 216 92 226 104 208 104 194 102 182 92ZM160 170C178 166 190 174 198 186 182 184 170 180 160 170ZM184 210C200 206 210 212 218 222 204 222 192 220 184 210Z', '#3f8a4f')}
    </g>
    <circle cx="232" cy="168" r="104" fill="none" stroke="#5a2a16" stroke-width="11"/>
    <circle cx="232" cy="168" r="104" fill="none" stroke="#a8622f" stroke-width="5"/>
    ${bundle(34, -30, '#7f9a50', '#4a6630')}${bundle(88, -52, '#a8a25a', '#6f6a30')}${bundle(392, -44, '#8a9a58', '#55642f')}${bundle(446, -20, '#b8803e', '#7a4c1e')}
    <g>
      ${p('M344 128H620V137H344Z', '#7a4222')}
      ${pot(372, 128, 1, '#3f7fae', '#dcecf2')}${pot(416, 128, 0.82, '#e9e4d2', '#3d68a8')}${pot(458, 128, 1.05, '#b8402a', '#f2c14e')}
      ${p('M-140 128H120V137H-140Z', '#7a4222')}
      ${pot(20, 128, 0.95, '#e9e4d2', '#3d68a8')}${pot(62, 128, 0.8, '#6f9a6a', '#dcecd0')}${pot(100, 128, 0.9, '#c98a1c', '#7a3a1c')}
    </g>
    <rect x="-900" y="318" width="2300" height="400" fill="url(#tb-table)" stroke="none"/>
    ${f('M-900 318H1400V325H-900Z', '#c98350')}${f('M-900 325H1400V328H-900Z', '#3a1c0d', 'opacity="0.500"')}
    ${l('M-60 344H140M190 352H420M-100 366H80M130 374H330M370 364H560', '#4a2412', 1.6, 'opacity="0.550"')}`,
    'preserveAspectRatio="xMidYMax slice"',
  );

const tongue = (d: string, inner: string) =>
  `<g class="tongue">${f(d, '#f0541e')}${f(inner, '#ffb52e')}</g>`;

/** The pot, its stove and the fire between them; `.liquid`, `.fire` and `.paddle` are moved by CSS. */
export const stove = () =>
  svg(
    '0 0 176 200',
    `${e(88, 192, 74, 8, '#2a120a', `${NONE} opacity="0.450"`)}
    ${p('M44 134H132L124 190H52Z', '#b8623a')}
    ${f('M108 136H131L123 189H100C106 170 109 152 108 136Z', '#8a4022')}
    ${p('M38 126H138V138H38Z', '#cf7a4a')}
    ${p('M68 186C67 160 74 152 88 152 102 152 109 160 108 186Z', '#2a120a')}
    <g class="embers" stroke="none">${e(78, 180, 7, 4.5, '#6a2a18')}${e(90, 182, 8, 4.5, '#7a2f18')}${e(100, 180, 6, 4, '#5f2414')}${e(84, 176, 5, 3.4, '#8a3418')}${e(94, 175, 5, 3, '#6a2a18')}</g>
    <g class="fire">
      ${tongue('M30 134C14 116 30 104 22 78 44 92 54 114 50 134Z', 'M34 134C26 120 34 112 32 98 44 108 48 122 45 134Z')}
      ${tongue('M48 136C36 116 52 106 48 84 70 98 74 118 70 136Z', 'M53 136C48 122 56 116 56 104 66 114 68 126 64 136Z')}
      ${tongue('M68 138C60 118 78 108 76 90 98 104 100 122 94 138Z', 'M74 138C70 126 80 118 82 106 92 118 92 128 88 138Z')}
      ${tongue('M92 136C88 116 106 108 104 88 126 102 128 120 118 136Z', 'M97 136C94 124 104 118 108 106 116 116 116 128 112 136Z')}
      ${tongue('M124 134C120 114 138 104 148 78 158 98 158 120 142 134Z', 'M129 134C126 122 136 114 142 100 148 112 146 124 140 134Z')}
    </g>
    <g class="kettle" transform="translate(0 -13)">
      ${p('M18 66C2 62 2 84 20 88M158 66C174 62 174 84 156 88', 'none', 'stroke-width="9"')}
      ${l('M18 66C2 62 2 84 20 88M158 66C174 62 174 84 156 88', '#6b3a26', 5)}
      ${p('M20 46C8 74 22 122 60 126H116C154 122 168 74 156 46Z', '#7d4630')}
      ${f('M128 50C142 78 130 116 100 125H116C153 121 167 74 156 48Z', '#54291a')}
      ${f('M28 56C22 78 30 102 46 113 38 96 34 76 38 56Z', '#b57a58', 'opacity="0.800"')}
      ${l('M19 76C50 90 126 90 157 76', '#d9a05a', 2.4)}
      ${l('M24 84C34 78 40 92 50 86 60 80 66 95 76 89 84 83 92 95 100 89 110 82 116 93 126 86 136 80 142 90 152 84', '#d9a05a', 2)}
      ${e(88, 44, 70, 17, '#96593c')}
      ${e(88, 45, 61, 12.5, '#2c140c')}
      <g class="soup" ${NONE}><ellipse class="liquid" cx="88" cy="47" rx="56" ry="9.800"/><path d="M42 45C50 39 70 38 84 38 66 41 52 43 46 48Z" fill="#fff" opacity="0.350"/></g>
    </g>`,
  );

export const paddle = () =>
  svg(
    '0 0 60 90',
    `${p('M46 3 53 7 25 62 17 58Z', '#d9a868')}${p('M25 62C24 76 14 84 6 82 2 74 8 62 17 58Z', '#c08a4a')}`,
  );

export const fan = () =>
  svg(
    '0 0 54 62',
    `${p('M25 36H31L33 60H24Z', '#a86a34')}${p('M28 40C10 42 2 30 4 16 14 4 42 4 51 16 53 30 45 42 28 40Z', '#e3c07a')}
    ${l('M28 39 10 14M28 39 19 8M28 39V6M28 39 37 8M28 39 46 14', '#b98a44', 1.6)}${l('M7 22C18 14 38 14 48 22M11 31C20 25 36 25 45 31', '#b98a44', 1.2)}`,
  );

const DROP: Record<Base, string> = {
  kho: `${p('M8 15C8 30 14 35 24 35 34 35 40 30 40 15Z', '#7d4630')}${e(24, 15, 17, 6, '#96593c')}${e(24, 15.5, 13, 3.8, '#2c140c')}`,
  nuoc: `${p('M37 15C48 13 48 29 35 29L35 25C41 25 42 19 37 19Z', '#7fb2c9')}${p('M11 10H37L35 36H13Z', '#cfe6ee')}${f('M13 18H36L34 35H14Z', '#5aa9cf')}${e(24, 10, 13, 4, '#eef8fb')}${f('M15 14 17 34H19L18 14Z', '#fff', 'opacity="0.800"')}`,
  ruou: `${p('M17 13C7 18 6 36 14 39H34C42 36 41 18 31 13Z', '#5a7f8a')}${p('M18 7H30V14H18Z', '#c23a2b')}${p('M24 19 32 27 24 35 16 27Z', '#d8402f')}${l('M20 27H28M24 23V31', '#ffe9b0', 2)}`,
  dau: `${p('M20 8H28V16C36 19 37 26 36 38H12C11 26 12 19 20 16Z', '#f3f1dc')}${f('M13 25H35.500L35 37H13Z', '#e8b428')}${p('M19 4H29V9H19Z', '#a8703c')}${f('M16 22 16 36H18L19 20Z', '#fff', 'opacity="0.800"')}`,
};
export const jug = (base: Base) => svg('0 0 48 42', DROP[base]);

/** A flame as tall as the fire is strong; an unlit log for none. */
export const flame = (fire: number) =>
  fire === 0
    ? svg(
        '0 0 32 32',
        `${p('M4 20 24 10 28 16 8 27Z', '#8a5230')}${e(26, 13, 3, 4, '#d9a868')}${l('M10 21 20 16', '#5f3018', 1.6)}`,
      )
    : svg(
        '0 0 32 32',
        `<g transform="translate(16 30) scale(${0.5 + fire * 0.115})">${p('M0 0C-14 0-16-12-9-20-8-14-5-14-4-17-6-26 0-32 5-36 4-28 14-22 13-11 13-4 8 0 0 0Z', '#f0541e')}${f('M0-2C-8-2-8-9-4-14-3-10-1-11 1-19 7-14 9-2 0-2Z', '#ffc23e')}</g>`,
      );

export type Mood = 'calm' | 'happy' | 'sad';

/** Ông lang: a black turban, small glasses and a white beard. */
export const face = (mood: Mood) => {
  const brows =
    mood === 'sad'
      ? 'M17 27 25 30M39 30 47 27'
      : mood === 'happy'
        ? 'M17 26C20 22 24 23 26 25M38 25C40 23 44 22 47 26'
        : 'M17 27 26 26M38 26 47 27';
  const eyes =
    mood === 'happy'
      ? l('M19 33C21 30 24 30 26 33M38 33C40 30 43 30 45 33', INK, 2)
      : `${e(22.5, 33, 1.8, 2.2, INK, NONE)}${e(41.5, 33, 1.8, 2.2, INK, NONE)}`;
  const mouth =
    mood === 'sad'
      ? l('M28 47C30 44 34 44 36 47', '#8a3a28', 2.2)
      : p('M27 44C29 50 35 50 37 44Z', '#a83a2a', 'stroke-width="1.400"');
  return svg(
    '0 0 64 64',
    `${p('M6 64C8 54 18 50 32 50 46 50 56 54 58 64Z', '#2f5f8a')}
    ${p('M12 28C11 46 20 56 32 56 44 56 53 46 52 28Z', '#f0c69c')}
    ${p('M12 38C14 40 18 41 22 40 27 39 30 40 32 41 34 40 37 39 42 40 46 41 50 40 52 38 52 50 44 62 32 63 20 62 12 50 12 38Z', '#fbf8f0')}
    ${mouth}
    ${p('M32 41C27 38 20 40 17 45 23 47 29 46 32 43 35 46 41 47 47 45 44 40 37 38 32 41Z', '#fff', 'stroke-width="1.500"')}
    ${p('M30 33C28 38 28 40 32 40 36 40 36 38 34 33', '#e3ad80', 'stroke-width="1.500"')}
    ${eyes}
    <circle cx="22.500" cy="33" r="6.500" fill="#fff" fill-opacity="0.250" stroke-width="1.500"/><circle cx="41.500" cy="33" r="6.500" fill="#fff" fill-opacity="0.250" stroke-width="1.500"/>${l('M29 32C31 31 33 31 35 32', INK, 1.5)}
    ${l(brows, '#fff', 3.4)}
    ${p('M9 27C7 12 18 4 32 4 46 4 57 12 55 27 44 20 20 20 9 27Z', '#262230')}
    ${l('M11 21C22 14 42 14 53 21M14 14C24 9 40 9 50 14', '#5a5470', 1.8)}`,
  );
};

const ICON = {
  book: `${p('M5 6C11 4 14 5 16 8 18 5 21 4 27 6V26C21 24 18 25 16 28 14 25 11 24 5 26Z', '#fbf0d2')}${l('M16 8V27M9 11H12M9 15H12M20 11H23M20 15H23', INK, 1.8)}`,
  close: l('M8 8 24 24M24 8 8 24', 'currentColor', 4),
  lock: `${p('M9 14H23V27H9Z', '#c98a1c')}${l('M12 14V10C12 4 20 4 20 10V14', INK, 2.4)}`,
};
export const glyph = (id: keyof typeof ICON) => svg('0 0 32 32', ICON[id]);
