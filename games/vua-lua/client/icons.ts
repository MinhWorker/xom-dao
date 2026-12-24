/**
 * Every small picture of the HUD, as SVG in the manner of Đông Hồ prints: flat mineral colours
 * inside one ink line, on a 48-unit square. `icon` gives the markup, `iconUrl` an address the
 * scene can draw from.
 */
import type {
  CropId,
  CustomerId,
  Item,
  StationId,
  UpgradeId,
  Weather,
} from '../server/game/content.js';

export const INK = '#2b1c14';
const RED = '#b93c28';
const GOLD = '#e3a62c';
const STRAW = '#f0cf72';
const LEAF = '#6d8f3c';
const DEEP = '#3f6b3a';
const TEAL = '#3f7f74';
const BLUE = '#35597a';
const RICE = '#fbf4e2';
const CLAY = '#9a5c35';
const PALE = '#e9d6ae';
const PINK = '#dc8e78';

const p = (d: string, fill = 'none', more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
const thin = (d: string, color = INK, width = 1.4) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
const dot = (x: number, y: number, r: number, fill: string, more = '') =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`;
const oval = (x: number, y: number, rx: number, ry: number, fill: string, more = '') =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`;
const FLAT = 'stroke="none"';

/** One bent ear of rice: stalk, then grains down both sides of its tip. */
function ear(x: number, lean: number, grain: string, stalk: string): string {
  const tip = x + lean;
  let out = thin(`M24 44C24 32 ${x} 26 ${x} 16Q${x + lean * 0.3} 7 ${tip} 9`, stalk, 2.2);
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    const gx = x + lean * t * t;
    const gy = 20 - 13 * t + 6 * t * t * t;
    const turn = lean * 3 + (i % 2 ? 40 : -40);
    out += `<ellipse cx="${gx + (i % 2 ? 2.4 : -2.4)}" cy="${gy}" rx="2.7" ry="4.6" fill="${grain}" stroke="#6a4417" stroke-width="0.9" transform="rotate(${turn} ${gx} ${gy})"/>`;
  }
  return out;
}
const sheaf = (grain: string, stalk: string, tie: string) =>
  ear(13, -7, grain, stalk) +
  ear(35, 7, grain, stalk) +
  ear(24, -2, grain, stalk) +
  p('M17 33Q24 36 31 33L32 38Q24 41 16 38Z', tie) +
  thin('M20 39L17 45M24 40V46M28 39L31 45', INK, 2);

/** A flat winnowing basket heaped with something. */
const basket = (heap: string, grains: string) =>
  p('M9 29Q14 15 24 13Q34 15 39 29Z', heap) +
  thin('M18 22l2 2M24 18l2 2M28 23l2 2M22 26l2 1M15 26l2 1M32 27l2 1M26 28l2 0', grains, 2) +
  p('M4 28H44Q43 41 30 43H18Q5 41 4 28Z', '#c98d4a') +
  thin('M7 33H41M10 38H38', INK, 1.2) +
  thin('M14 29L18 42M24 29V43M34 29L30 42', INK, 1.2);

/** A tied sack with a coloured band: milled rice. */
const sack = (band: string, mark = '') =>
  p('M12 17Q6 30 10 41Q24 47 38 41Q42 30 36 17Q24 21 12 17Z', RICE) +
  p('M8.6 28Q24 34 39.4 28L39.6 36Q24 42 8.6 36Z', band) +
  p('M13 17Q10 9 16 6Q20 10 24 6Q28 10 32 6Q38 9 35 17Q24 21 13 17Z', '#fffdf4') +
  p('M13 15Q24 20 35 15L35 19Q24 23 13 19Z', RED) +
  mark;

const bowl = (food: string, rim = BLUE) =>
  food +
  p('M5 25H43Q42 38 31 42H17Q6 38 5 25Z', RICE) +
  thin('M8 31Q14 28 19 31T30 31T40 31', rim, 2.2) +
  p('M17 42H31L32 45H16Z', RICE);

const plate = (food: string) =>
  oval(24, 36, 21, 8, RICE) + oval(24, 35, 15, 5, '#efe3c4', 'stroke-width="1.2"') + food;

const leafPack = (x: number, y: number, s: number) =>
  `<g transform="translate(${x} ${y}) scale(${s})">` +
  p('M-13 -11H13V13H-13Z', DEEP) +
  p('M-13 -11L-8 -16H18L13 -11Z', LEAF) +
  p('M13 -11L18 -16V8L13 13Z', '#2f5430') +
  thin('M-4 -11V13M5 -11V13M-13 -3H13M-13 5H13', STRAW, 2) +
  thin('M-4 -11L1 -16M5 -11L10 -16', STRAW, 2) +
  '</g>';

const steam = thin('M17 12Q14 8 17 4M25 11Q22 6 25 2M33 12Q30 8 33 4', '#b9a688', 2);

const ITEM_ART: Record<Item, () => string> = {
  'lua-te': () => sheaf('#e9bb45', '#8a9a3e', RED),
  'lua-nep': () => sheaf('#f6e3a6', '#8a9a3e', TEAL),
  'lua-thom': () => sheaf('#d6d06a', '#5f8a45', GOLD),
  'lua-st': () => sheaf('#d98b3a', '#6b8a3a', BLUE),
  'lua-non': () => sheaf('#9dbb4e', '#5c8a3c', PINK),
  'dau-xanh': () =>
    p('M6 34Q10 12 36 7Q44 8 42 15Q34 36 12 41Q5 41 6 34Z', LEAF) +
    [
      [13, 34],
      [20, 29],
      [27, 23],
      [34, 15],
    ]
      .map(([x = 0, y = 0]) => dot(x, y, 4.2, '#9cbf55'))
      .join('') +
    thin('M40 9Q44 5 45 3', INK, 2.4),
  'thoc-te': () => basket('#e2ad3a', '#a9741d'),
  'thoc-nep': () => basket('#f1dc9b', '#b99343'),
  'thoc-thom': () => basket('#cfc661', '#8c8630'),
  'thoc-st': () => basket('#cf7d33', '#8b4a18'),
  'gao-te': () => sack(GOLD),
  'gao-nep': () => sack(TEAL),
  'gao-thom': () => sack(LEAF),
  'gao-st': () =>
    sack(
      BLUE,
      `<path d="M24 28l1.6 3.2 3.5.5-2.5 2.4.6 3.5-3.2-1.7-3.2 1.7.6-3.5-2.5-2.4 3.5-.5Z" fill="${STRAW}" stroke="none"/>`,
    ),
  tam: () =>
    bowl(
      p('M8 25Q12 14 24 13Q36 14 40 25Z', '#fffdf4') +
        thin('M16 21h2M22 17h2M28 20h2M33 22h1M20 23h2M26 23h2', '#a89468', 2),
      RED,
    ),
  cam: () => basket('#c79a63', '#86592c'),
  trau: () => basket('#b98a42', '#efd38a'),
  rom: () =>
    p('M5 41Q4 22 14 14Q24 6 34 14Q44 22 43 41Q24 46 5 41Z', STRAW) +
    thin(
      'M12 38L17 20M20 41L22 14M29 41L27 14M36 38L31 20M8 32L13 22M40 32L35 22',
      '#a9741d',
      1.6,
    ) +
    p('M7 27Q24 33 41 27L42 32Q24 38 6 32Z', CLAY),
  trung: () =>
    p('M4 33Q24 26 44 33Q40 44 24 44Q8 44 4 33Z', STRAW) +
    oval(15, 27, 7.5, 10, '#e4efe6', 'transform="rotate(-12 15 27)"') +
    oval(33, 27, 7.5, 10, '#e4efe6', 'transform="rotate(12 33 27)"') +
    oval(24, 25, 8, 11, '#f4f8ee') +
    p('M4 33Q24 40 44 33Q40 44 24 44Q8 44 4 33Z', '#d9a94b') +
    thin('M10 38l5 3M20 39l3 4M30 39l-3 4M38 37l-5 4', '#8a5a1f', 1.6),
  nam: () =>
    p('M28 24Q29 38 25 43H37Q34 36 36 24Z', RICE) +
    p('M20 27Q21 7 32 6Q43 8 44 27Q32 32 20 27Z', '#b9a184') +
    p('M10 31Q11 40 8 44H20Q17 40 18 31Z', RICE) +
    p('M4 33Q5 19 14 18Q23 19 24 33Q14 37 4 33Z', '#8f7558') +
    thin('M28 14Q31 11 35 12M10 25Q12 22 15 23', '#efe3c4', 2),
  bot: () =>
    bowl(
      p('M7 25Q17 21 24 9Q31 21 41 25Z', '#fffdf6') + thin('M24 14Q21 20 16 23', '#cdbf9c', 1.6),
      TEAL,
    ),
  xoi: () =>
    plate(
      p('M9 35Q9 16 24 14Q39 16 39 35Q24 41 9 35Z', '#f2d064') +
        thin('M17 24h2M24 20h2M31 25h2M20 31h2M28 31h2M14 30h2M34 31h1', '#fffbe6', 2.6) +
        p('M9 35Q17 31 12 25Q3 27 3 35Q8 40 20 39Q12 38 9 35Z', LEAF),
    ),
  'com-tam': () =>
    plate(
      p('M6 34Q7 21 18 20Q28 21 29 34Q17 39 6 34Z', '#fffdf4') +
        p('M24 34Q23 24 33 23Q44 25 42 33Q34 39 24 34Z', '#a8542b') +
        thin('M28 29l10 3M30 26l8 3', '#5e2a12', 1.8) +
        oval(20, 21, 8, 5, '#fffdf4', 'stroke-width="1.6"') +
        dot(20, 20.5, 3, '#ee9b2d', 'stroke-width="1.2"'),
    ),
  chao: () =>
    steam +
    bowl(
      oval(24, 25, 18, 6, '#f3e8cc') +
        p('M14 25Q15 19 20 19Q25 20 25 25Z', '#8f7558') +
        thin('M29 24l5-3M31 27l5-1', DEEP, 2.4),
      TEAL,
    ),
  'banh-trang': () =>
    [36, 31, 26, 21].map((y) => oval(24, y, 19, 8, '#fbf1d6')).join('') +
    thin('M14 19Q22 16 30 19M18 23Q25 25 33 22', '#cbb88e', 1.6) +
    dot(17, 22, 1, '#3a2a1c', FLAT) +
    dot(28, 18, 1, '#3a2a1c', FLAT) +
    dot(32, 21, 1, '#3a2a1c', FLAT),
  bun: () =>
    bowl(
      p('M7 25Q8 12 24 11Q40 12 41 25Z', '#fffdf6') +
        thin(
          'M10 24Q13 14 22 14M15 25Q17 17 26 16M21 25Q23 19 31 18M27 25Q29 21 36 21M12 19Q22 24 37 23',
          '#c9b88f',
          1.7,
        ),
      RED,
    ),
  'banh-chung': () => leafPack(21, 27, 1.15),
  com: () =>
    p('M5 33Q10 14 26 12Q42 16 44 31Q36 44 22 43Q9 42 5 33Z', DEEP) +
    thin('M8 33Q24 30 42 30', '#8fb35a', 1.6) +
    p('M12 30Q15 17 26 17Q37 19 37 30Q25 36 12 30Z', '#b9cf6a') +
    thin('M18 25h2M24 21h2M30 25h2M22 29h2M29 30h2', '#6f8f33', 2.4),
  ruou: () =>
    p('M19 12Q19 18 13 22Q6 28 8 38Q10 45 24 45Q38 45 40 38Q42 28 35 22Q29 18 29 12Z', CLAY) +
    p('M17 5H31V12H17Z', RED) +
    thin('M17 9H31', INK, 1.2) +
    p('M15 27H33V38H15Z', RED) +
    thin('M20 30h8M24 28.5v8M20.5 35.5h7', STRAW, 1.8),
  pho: () =>
    plate(
      p('M6 33Q10 20 24 19Q38 20 42 33Q24 41 6 33Z', '#fffdf6') +
        thin(
          'M10 32Q14 23 24 23Q34 23 38 32M15 34Q18 27 24 27Q30 27 33 34M21 35Q22 31 24 31Q26 31 27 35',
          '#c9b88f',
          2,
        ) +
        p('M22 19Q24 11 31 11Q31 18 24 20Z', LEAF),
    ),
  'banh-cuon': () =>
    plate(
      [27, 22, 17]
        .map(
          (y, i) =>
            `<rect x="${7 + i * 3}" y="${y + 4}" width="29" height="9" rx="4.5" fill="#fbf4e4"/>`,
        )
        .join('') +
        thin('M18 26h1M24 25h1M30 26h1M20 31h1M28 31h1', '#8a5a35', 2.6) +
        thin('M36 20l5-4M38 24l6-2', DEEP, 2.6),
    ),
  'qua-tet': () =>
    p('M9 22Q9 3 24 3Q39 3 39 22', 'none', 'stroke-width="3.4"') +
    p('M20 22Q20 13 24 11Q28 13 28 22Z', CLAY) +
    leafPack(14, 21, 0.55) +
    p('M30 24Q29 15 35 13Q41 15 40 24Z', RICE) +
    p('M3 23H45L40 44H8Z', '#c98d4a') +
    thin('M5 30H43M7 37H41M15 23L18 44M24 23V44M33 23L30 44', INK, 1.3) +
    p('M24 28Q16 22 15 29Q17 33 24 31Q31 33 33 29Q32 22 24 28Z', RED),
};

const cloud = (y: number, fill: string) =>
  p(
    `M10 ${y}Q3 ${y - 1} 5 ${y - 8}Q8 ${y - 13} 14 ${y - 11}Q16 ${y - 20} 25 ${y - 19}Q33 ${y - 19} 35 ${y - 11}Q44 ${y - 11} 43 ${y - 4}Q42 ${y} 37 ${y}Z`,
    fill,
  );
const sun = (x: number, y: number, r: number, fill: string) => {
  let rays = '';
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const at = (d: number) =>
      `${(x + Math.cos(a) * d).toFixed(1)} ${(y + Math.sin(a) * d).toFixed(1)}`;
    rays += `M${at(r + 3)}L${at(r + (i % 2 ? 6 : 8.5))}`;
  }
  return thin(rays, INK, 2.6) + dot(x, y, r, fill);
};
const WEATHER_ART: Record<Weather, () => string> = {
  nang: () => sun(24, 24, 11, GOLD),
  may: () => sun(33, 16, 8, GOLD) + cloud(39, '#efe6d2'),
  mua: () => cloud(29, '#a9bdc4') + thin('M14 34l-3 8M24 34l-3 8M34 34l-3 8', BLUE, 3),
  bao: () =>
    p(
      'M24 24Q30 18 24 14Q14 11 10 21Q8 35 22 38Q38 39 42 24Q42 8 26 5Q42 3 46 20Q46 44 22 44Q3 41 3 22Q7 6 24 8Q36 12 34 24Q31 33 22 31Q17 28 19 23Q21 20 24 24Z',
      '#7f97a3',
    ),
  han: () => sun(24, 20, 11, RED) + thin('M5 42H16L20 38L25 44L30 40H43', INK, 2.4),
  ret: () =>
    thin('M24 4V44M7 14L41 34M41 14L7 34', BLUE, 3.4) +
    thin(
      'M19 7l5 5 5-5M19 41l5-5 5 5M8 20l6-2-1-7M40 28l-6 2 1 7M40 20l-6-2 1-7M8 28l6 2-1 7',
      BLUE,
      2.4,
    ),
};

/** A head in a small round frame; `on` is what it wears. */
const face = (skin: string, coat: string, ground: string, under: string, on: string) =>
  dot(24, 24, 22, ground) +
  under +
  p('M7 43Q10 34 24 34Q38 34 41 43Q33 47 24 47Q15 47 7 43Z', coat) +
  p('M20 30H28V37Q24 40 20 37Z', skin) +
  oval(24, 23, 9, 11, skin) +
  dot(20.5, 23, 1.3, INK, FLAT) +
  dot(27.5, 23, 1.3, INK, FLAT) +
  thin('M20.5 28.4Q24 31 27.5 28.4', INK, 1.6) +
  on;
const CONE =
  p('M3 19Q14 13 24 3Q34 13 45 19Q24 25 3 19Z', STRAW) +
  thin('M12 16Q24 20 36 16M18 11Q24 13 30 11', '#a9741d', 1.3);
const BUN = p('M14 23Q12 8 24 8Q36 8 34 23Q32 14 24 14Q16 14 14 23Z', INK);
const SKIN = '#edbd8f';
const CUSTOMER_ART: Record<CustomerId, () => string> = {
  'lai-lua': () =>
    face(
      '#d99e6b',
      BLUE,
      '#d8cf9a',
      '',
      p('M13 18Q14 8 24 8Q34 8 35 18Z', TEAL) +
        p('M9 18H39L35 21H13Z', TEAL) +
        thin('M19 26.5Q24 25 29 26.5', INK, 2),
    ),
  'tiem-gao': () => face(SKIN, RED, '#e9d9a9', dot(24, 7, 5, INK), BUN),
  'ba-xoi': () => face(SKIN, CLAY, '#cfd9a3', '', CONE),
  'truong-hoc': () =>
    face(
      SKIN,
      RICE,
      '#b9d0c9',
      '',
      p('M14 21Q13 8 24 8Q35 8 34 21Q30 15 22 15Q17 16 14 21Z', INK) +
        p('M20 38L24 42L28 38L26 46H22Z', RED),
    ),
  'quan-com': () =>
    face(
      SKIN,
      RICE,
      '#e7b590',
      '',
      p('M14 16Q8 6 18 5Q24 0 30 5Q40 6 34 16Z', '#fffdf4') + p('M14 15H34V18H14Z', '#fffdf4'),
    ),
  'quan-bun': () =>
    face(
      SKIN,
      LEAF,
      '#ecd2c4',
      p('M12 24Q10 7 24 7Q38 7 36 24L38 38H10Z', INK),
      p('M15 22Q16 13 24 13Q32 13 33 22Q28 17 24 13Q20 17 15 22Z', INK) + dot(35, 14, 3.4, PINK),
    ),
  'nha-hang': () =>
    face(
      SKIN,
      INK,
      '#c9b7cf',
      '',
      p('M14 21Q14 9 24 9Q34 9 34 21Q31 13 24 14Q17 13 14 21Z', INK) +
        p('M20 37L24 39L28 37V42L24 40L20 42Z', RED),
    ),
  'xuat-khau': () =>
    face(
      SKIN,
      BLUE,
      '#a9c2cf',
      '',
      p('M14 20Q13 8 24 8Q35 8 34 20Q32 14 24 13Q17 14 14 20Z', '#6b5a4c') +
        thin('M16.5 23a4 4 0 1 0 8 0a4 4 0 1 0-8 0M23.5 23a4 4 0 1 0 8 0a4 4 0 1 0-8 0', INK, 1.6) +
        p('M22.5 37H25.5L27 45L24 47L21 45Z', RED),
    ),
};
const FEAST_ART = [
  () =>
    dot(24, 24, 22, '#e8b8a0') +
    thin('M10 41Q20 30 24 8M20 28Q30 26 38 16M22 20Q14 18 11 12', CLAY, 3) +
    [
      [24, 9],
      [37, 16],
      [12, 13],
      [30, 24],
      [17, 30],
    ]
      .map(([x = 0, y = 0]) => dot(x, y, 4.6, '#df6f78') + dot(x, y, 1.4, STRAW, FLAT))
      .join(''),
  () =>
    dot(24, 24, 22, '#cfd9a3') +
    dot(17, 28, 8, '#8d3f56') +
    dot(31, 28, 8, '#8d3f56') +
    dot(24, 18, 8, '#a34d63') +
    p('M24 12Q26 5 34 6Q32 13 24 12Z', LEAF),
  () =>
    dot(24, 24, 22, '#35597a') +
    dot(33, 14, 6, STRAW) +
    p('M24 10L28 20L39 20L30 27L34 38L24 31L14 38L18 27L9 20L20 20Z', RED) +
    thin('M24 38V45', INK, 2),
  () =>
    dot(24, 24, 22, '#ecd9a0') +
    `<g transform="translate(5 3) scale(.8)">${ITEM_ART['gao-te']()}</g>`,
];

const STATION_ART: Record<StationId, () => string> = {
  'san-phoi': () =>
    p('M24 8L46 24L24 40L2 24Z', '#c98d4a') +
    p('M24 13L39 24L24 35L9 24Z', GOLD) +
    thin('M16 23l8 6M20 20l8 6M25 17l7 5', '#a9741d', 1.8) +
    thin('M40 44L30 14', INK, 2.6) +
    thin('M24 12h12', INK, 3),
  'nha-xay': () =>
    p('M8 30Q8 22 24 22Q40 22 40 30V38Q38 44 24 44Q10 44 8 38Z', '#a39a8a') +
    oval(24, 29, 16, 6, '#c7bfae') +
    p('M12 18Q12 12 24 12Q36 12 36 18V26Q34 31 24 31Q14 31 12 26Z', '#b8af9e') +
    oval(24, 17.5, 12, 5, '#d8d1c1') +
    dot(24, 17, 2.6, INK, FLAT) +
    p('M34 14L46 8L47 11L36 18Z', CLAY),
  bep: () =>
    steam +
    p('M8 18H40Q42 34 32 37H16Q6 34 8 18Z', '#6d625a') +
    p('M5 15H43V20H5Z', '#8d8178') +
    p('M16 37Q20 30 24 37Q28 30 32 37Q34 45 24 46Q14 45 16 37Z', RED) +
    p('M21 41Q24 36 27 41Q27 45 24 45Q21 45 21 41Z', GOLD, FLAT),
  'chuong-vit': () =>
    p(
      'M8 30Q8 41 22 42Q38 42 42 28Q36 32 30 28Q28 25 28 18Q29 7 19 7Q10 8 11 17Q15 21 14 24Q8 25 8 30Z',
      '#fdf8ea',
    ) +
    p('M11 13L2 16Q3 20 11 18Z', GOLD) +
    dot(17, 13, 1.7, INK, FLAT) +
    p('M20 32Q28 36 36 31Q32 39 24 38Z', PALE) +
    thin('M4 45Q12 42 20 45T36 45T46 44', TEAL, 2.4),
  'nha-nam': () => ITEM_ART.nam(),
  'coi-bot': () =>
    p('M6 34H42L38 45H10Z', CLAY) +
    p('M9 24Q9 18 24 18Q39 18 39 24V32Q37 37 24 37Q11 37 9 32Z', '#a39a8a') +
    oval(24, 23.5, 15, 5.5, '#c7bfae') +
    p('M17 20Q19 11 24 7Q29 11 31 20Q24 24 17 20Z', '#fffdf6') +
    p('M34 22L47 17V21L36 26Z', CLAY),
  'lo-banh': () =>
    steam +
    p('M8 27H40V38Q38 45 24 45Q10 45 8 38Z', '#6d625a') +
    oval(24, 26, 19, 7.5, '#fdf6e2') +
    oval(24, 25.5, 13, 4.6, '#fffdf6', 'stroke-width="1.2"') +
    thin('M42 12L27 25', CLAY, 3),
  'lo-ruou': () =>
    p('M10 24Q10 13 21 13Q32 13 32 24Q35 34 30 40H12Q7 34 10 24Z', '#c4703a') +
    p('M16 13Q16 6 21 6Q26 6 26 13Z', '#d98c4f') +
    thin('M26 9Q42 6 42 22V30', INK, 5.4) +
    thin('M26 9Q42 6 42 22V30', '#d98c4f', 2.4) +
    p('M36 32H47V43H36Z', RICE) +
    p('M10 40Q21 34 32 40L30 46H12Z', RED),
};

const arrowUp = p('M24 5L36 18H29V30H19V18H12Z', RED);
/** The farm's drone from the front: four rotors, a red body and a cone hat. */
const drone = (y = 0) =>
  `<g transform="translate(0 ${y})">` +
  thin('M9 18L18 23M39 18L30 23M9 18V14M39 18V14', INK, 3) +
  oval(9, 13, 8, 2.6, '#cfe0dc') +
  oval(39, 13, 8, 2.6, '#cfe0dc') +
  p('M13 22Q24 17 35 22L32 31Q24 35 16 31Z', RED) +
  dot(24, 27, 3.4, GOLD) +
  p('M12 20Q20 16 24 7Q28 16 36 20Q24 25 12 20Z', STRAW) +
  '</g>';

const UPGRADE_ART: Record<UpgradeId, () => string> = {
  liem: () => p('M10 33Q10 6 40 6Q18 12 18 33Z', '#cfd3cc') + p('M9 32H19L18 46H10Z', CLAY),
  giong: () =>
    p('M24 44Q6 34 12 18Q16 6 24 4Q32 6 36 18Q42 34 24 44Z', STRAW) +
    thin('M24 8V40M18 14Q16 26 20 36M30 14Q32 26 28 36', '#a9741d', 1.8),
  trau: () =>
    p('M14 20Q10 40 24 44Q38 40 34 20Q24 13 14 20Z', '#5c5753') +
    p('M14 20Q2 20 3 6Q9 15 19 17ZM34 20Q46 20 45 6Q39 15 29 17Z', '#d9cbb0') +
    dot(19, 27, 1.8, RICE, FLAT) +
    dot(29, 27, 1.8, RICE, FLAT) +
    p('M17 36Q24 32 31 36Q30 43 24 43Q18 43 17 36Z', '#8a8079'),
  bom: () =>
    p('M24 4Q38 23 38 31Q37 44 24 44Q11 44 10 31Q10 23 24 4Z', '#4f8fa8') +
    thin('M17 31Q18 38 24 38', RICE, 3),
  phan: () =>
    p('M4 42Q10 26 24 25Q38 26 44 42Q24 47 4 42Z', '#6e4a2c') +
    thin('M12 38l4 2M22 32l3 3M31 38l4 1M24 41l3 1', STRAW, 2.2) +
    p('M23 26Q20 12 9 11Q10 22 23 26Z', LEAF) +
    p('M25 26Q26 10 39 7Q39 21 25 26Z', '#8fb35a'),
  cay: () =>
    thin('M14 44V24M24 44V20M34 44V24', DEEP, 2.6) +
    p(
      'M14 28Q6 22 7 11Q14 16 14 28Q16 16 21 14Q21 24 14 28ZM34 28Q42 22 41 11Q34 16 34 28Q32 16 27 14Q27 24 34 28Z',
      LEAF,
    ) +
    p('M24 24Q17 14 24 4Q31 14 24 24Z', '#8fb35a') +
    thin('M4 44H44', BLUE, 3),
  gat: () =>
    p('M4 16H26V32H4Z', RED) +
    p('M9 6H23V16H9Z', '#a9c2cf') +
    dot(12, 36, 8, '#4c4540') +
    dot(12, 36, 3, STRAW) +
    dot(30, 38, 5.5, '#4c4540') +
    p('M28 18H44L46 34H36Z', GOLD) +
    thin('M31 22h12M32 27h12', INK, 1.6),
  de: () =>
    p('M2 40Q12 20 24 20Q36 20 46 40Z', '#9a7a45') +
    p('M9 29Q17 20 24 20Q31 20 39 29Q24 24 9 29Z', LEAF) +
    thin('M3 44Q10 41 17 44T31 44T45 44', BLUE, 2.8) +
    thin('M10 13Q17 9 23 13T38 12', '#7f97a3', 2.8),
  ret: () =>
    `<g transform="translate(9 0) scale(.62)">${WEATHER_ART.ret()}</g>` +
    p('M10 45Q12 30 24 30Q36 30 38 45Z', LEAF) +
    thin('M24 45V34', DEEP, 2),
  kho: () =>
    p('M10 22H38V44H10Z', '#d9b273') +
    p('M3 23Q14 16 24 4Q34 16 45 23Q24 28 3 23Z', STRAW) +
    p('M19 30H29V44H19Z', CLAY) +
    thin('M14 26v18M34 26v18', INK, 1.3),
  tay: () =>
    p(
      'M13 44V27Q8 22 9 16Q12 14 15 20L16 7Q19 4 21 7L22 16L24 5Q27 3 29 6L29 17L32 9Q35 8 36 11L35 24Q36 32 32 36V44Z',
      SKIN,
    ) + p('M11 40H34V46H11Z', RED),
  say: () =>
    p('M6 20H42V44H6Z', '#a5633c') +
    p('M14 44V34Q14 27 24 27Q34 27 34 34V44Z', INK) +
    p('M18 44Q18 36 24 31Q30 36 30 44Z', RED) +
    p('M10 20Q14 10 24 10Q34 10 38 20Z', GOLD) +
    thin('M6 26h8M34 26h8M6 33h6M36 33h6', INK, 1.4),
  kheo: () =>
    p('M24 3L29 18L45 19L32 29L37 45L24 35L11 45L16 29L3 19L19 18Z', GOLD) + dot(24, 25, 4, RED),
  'bep-trau': () =>
    p('M24 4Q36 16 36 29Q36 44 24 44Q12 44 12 29Q12 22 18 16Q19 22 22 22Q26 14 24 4Z', RED) +
    p('M24 24Q30 30 29 36Q28 41 24 41Q19 41 19 36Q19 30 24 24Z', GOLD),
  so: () =>
    p('M9 5H39V44H9Z', RICE) +
    p('M9 5H16V44H9Z', RED) +
    thin('M21 14H34M21 21H34M21 28H30', INK, 2.2) +
    thin('M24 36l4 4 8-9', LEAF, 3.4),
  'dai-bao': () =>
    p('M6 20H42V43H6Z', CLAY) +
    dot(17, 31, 7, PALE) +
    thin('M13 29h8M13 33h8', INK, 1.4) +
    p('M28 25H38V31H28Z', STRAW) +
    dot(33, 37, 2.6, RED) +
    thin('M14 20L38 5', INK, 2.6),
  bien: () =>
    p('M4 8H44V30H4Z', RED) +
    p('M8 12H40V26H8Z', GOLD) +
    thin('M14 19H34', INK, 3.4) +
    thin('M12 30V44M36 30V44', INK, 3),
  sap: () =>
    p('M5 24H43V30H5Z', CLAY) +
    thin('M9 30V45M39 30V45', INK, 3) +
    p(
      'M3 14L9 4H39L45 14Q42 20 38 14Q34 20 31 14Q28 20 24 14Q20 20 17 14Q14 20 10 14Q6 20 3 14Z',
      RED,
    ) +
    dot(15, 22, 4, GOLD) +
    dot(24, 21, 5, LEAF) +
    dot(33, 22, 4, PINK),
  'co-hang': () => CUSTOMER_ART['ba-xoi'](),
  xe: () =>
    p('M2 28Q10 32 24 32Q38 32 46 26Q42 42 24 42Q8 42 2 28Z', CLAY) +
    p('M12 30Q12 14 24 14Q36 14 35 30Q24 34 12 30Z', STRAW) +
    thin('M17 30Q17 18 24 14M30 31Q31 20 24 14', INK, 1.5) +
    thin('M3 45Q12 42 21 45T39 45T46 44', TEAL, 2.6),
  'giao-hang': () =>
    dot(12, 36, 8, 'none', 'stroke-width="3"') +
    dot(37, 36, 8, 'none', 'stroke-width="3"') +
    thin('M12 36L20 20H33L37 36M20 20L26 36H12M33 20L31 13H37', INK, 2.6) +
    p('M4 8H20V20H4Z', GOLD) +
    thin('M12 8V20', RED, 2.6),
  drone: () => drone(2) + thin('M17 37l-2 6M24 38v7M31 37l2 6', '#4f8fa8', 3),
  'drone-canh': () =>
    p('M24 24Q14 20 4 23Q2 30 10 30Q18 29 24 24Z', '#cfe0dc') +
    p('M24 24Q34 28 44 25Q46 18 38 18Q30 19 24 24Z', '#cfe0dc') +
    p('M24 24Q28 14 25 4Q18 2 18 10Q19 18 24 24Z', '#cfe0dc') +
    p('M24 24Q20 34 23 44Q30 46 30 38Q29 30 24 24Z', '#cfe0dc') +
    dot(24, 24, 5, RED) +
    dot(24, 24, 1.8, GOLD, FLAT),
  'drone-sau': () =>
    drone(-3) +
    p('M12 41Q16 34 24 37Q32 34 36 41Q30 46 24 43Q18 46 12 41Z', LEAF) +
    thin('M15 32l18 14M33 32l-18 14', RED, 3),
  'drone-gieo': () =>
    drone(-3) +
    [
      [14, 37],
      [24, 36],
      [34, 37],
      [18, 44],
      [30, 44],
    ]
      .map(([x, y]) => oval(x as number, y as number, 2.4, 3.6, GOLD, 'stroke-width="1.4"'))
      .join(''),
  'drone-gat': () =>
    drone(-3) +
    p('M10 34Q22 48 40 36Q36 47 24 47Q13 46 10 34Z', '#cfd3cc') +
    thin('M24 31V39', INK, 3),
  'drone-cay': () =>
    drone(-3) +
    thin('M24 31V37', INK, 3) +
    p('M18 35H30L27 45L24 47L21 45Z', '#a39a8a') +
    thin('M3 45Q9 40 15 45M33 45Q39 40 45 45', CLAY, 3.4),
  'drone-cham': () =>
    drone(-4) +
    p('M24 47Q15 44 14 35Q22 36 24 47Z', LEAF) +
    p('M24 47Q33 44 34 35Q26 36 24 47Z', '#8fb35a') +
    thin('M7 33l-4-3M41 33l4-3M8 41H3M40 41H45', GOLD, 2.8),
};

const UI_ART = {
  tien: () =>
    dot(24, 24, 19, GOLD) +
    dot(24, 24, 14, STRAW, 'stroke-width="1.4"') +
    p('M18.5 18.5H29.5V29.5H18.5Z', CLAY),
  tieng: () => p('M24 3L30 17L45 18L33 28L37 43L24 35L11 43L15 28L3 18L18 17Z', RED),
  vang: () =>
    p('M24 4Q36 16 34 30Q32 43 24 45Q16 43 14 30Q12 16 24 4Z', GOLD) +
    thin('M24 9V41M19 17Q17 28 21 38M29 17Q31 28 27 38', '#fff2bd', 2),
  nguoi: () =>
    dot(24, 22, 9, SKIN) +
    p('M6 45Q8 31 24 31Q40 31 42 45Z', CLAY) +
    `<g transform="translate(2.4 1) scale(.9)">${CONE}</g>`,
  dat: () =>
    p('M24 12L46 25L24 38L2 25Z', '#8a5a35') +
    thin('M13 25L24 18M18 28L30 21M24 31L35 25', '#5c3a20', 2) +
    p('M2 25V30L24 43L46 30V25L24 38Z', '#6e4526'),
  ruong: () => sheaf('#e9bb45', '#8a9a3e', RED),
  xuong: () => STATION_ART['nha-xay'](),
  cho: () => UPGRADE_ART.sap(),
  cay: () =>
    p('M19 46Q23 36 20 26L28 26Q26 36 31 46Z', CLAY) +
    thin('M21 32L13 25M27 32L36 24', INK, 4.4) +
    p('M12 28Q3 27 5 19Q5 12 13 13Q17 9 21 14Q25 19 21 25Q17 30 12 28Z', LEAF) +
    p('M36 28Q45 27 43 19Q44 12 36 12Q30 9 27 14Q22 20 27 25Q31 30 36 28Z', LEAF) +
    p('M24 19Q14 20 15 12Q15 3 24 4Q33 2 34 11Q34 20 24 19Z', '#8fb35a') +
    dot(24, 11, 2.6, GOLD, 'stroke-width="1.4"') +
    dot(12, 20, 2.4, GOLD, 'stroke-width="1.4"') +
    dot(37, 20, 2.4, GOLD, 'stroke-width="1.4"'),
  nha: () =>
    p('M9 22H39V44H9Z', PALE) +
    p('M2 24L24 5L46 24L41 27L24 13L7 27Z', RED) +
    p('M20 31H28V44H20Z', CLAY),
  nuoc: () => UPGRADE_ART.bom(),
  sau: () =>
    oval(24, 28, 9, 13, '#7a9a3a') +
    dot(24, 13, 6, INK) +
    thin(
      'M15 24L6 19M15 30H5M16 36L8 42M33 24L42 19M33 30H43M32 36L40 42M21 8L17 2M27 8L31 2',
      INK,
      2.4,
    ) +
    thin('M24 19V40', INK, 1.6),
  cuoc: () => p('M20 10H26V46H20Z', CLAY) + p('M6 4H34Q42 6 44 18Q36 12 26 14H6Z', '#a39a8a'),
  gieo: () =>
    p('M8 30Q24 24 40 30Q38 44 24 44Q10 44 8 30Z', '#c98d4a') +
    [
      [14, 20],
      [24, 13],
      [34, 20],
      [20, 6],
      [31, 8],
      [24, 23],
    ]
      .map(([x = 0, y = 0]) => oval(x, y, 2.4, 4, STRAW, 'stroke-width="1.4"'))
      .join(''),
  bon: () => UPGRADE_ART.phan(),
  len: () => arrowUp + p('M10 34H38V42H10Z', GOLD),
  khoa: () =>
    p('M14 22V15Q14 5 24 5Q34 5 34 15V22', 'none', 'stroke-width="4"') +
    p('M8 21H40V43H8Z', GOLD) +
    dot(24, 31, 3.4, INK, FLAT),
  so: () =>
    p('M5 11Q15 5 24 11V42Q15 36 5 41Z', RICE) +
    p('M43 11Q33 5 24 11V42Q33 36 43 41Z', '#f1e0b8') +
    thin('M10 18Q15 15 19 18M10 25Q15 22 19 25M29 18Q34 15 38 18M29 25Q34 22 38 25', INK, 2) +
    p('M31 5H37V17L34 14L31 17Z', RED),
  dich: () =>
    p('M8 6H33L40 13V42H8Z', RICE) +
    thin('M15 17H32M15 24H32M15 31H25', INK, 2.2) +
    dot(35, 36, 8, RED) +
    thin('M31 36l3 3 5-6', RICE, 2.6),
} satisfies Record<string, () => string>;
export type UiIcon = keyof typeof UI_ART;

const ART: Record<string, () => string> = { ...ITEM_ART };
const put = (prefix: string, set: Record<string, () => string>) => {
  for (const [id, art] of Object.entries(set)) ART[`${prefix}:${id}`] = art;
};
put('troi', WEATHER_ART);
put('khach', CUSTOMER_ART);
put('xuong', STATION_ART);
put('do', UPGRADE_ART);
put('ui', UI_ART);
put('le', Object.fromEntries(FEAST_ART.map((art, i) => [i, art])));

export type IconId =
  | Item
  | `troi:${Weather}`
  | `khach:${CustomerId}`
  | `xuong:${StationId}`
  | `do:${UpgradeId}`
  | `ui:${UiIcon}`
  | `le:${number}`;
export const ALL_ICONS = Object.keys(ART) as IconId[];

const made = new Map<string, string>();
/** The icon's `<svg>` markup. */
export function icon(id: IconId): string {
  let svg = made.get(id);
  if (!svg) {
    svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" class="icon" aria-hidden="true"><g stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${ART[id]?.() ?? ''}</g></svg>`;
    made.set(id, svg);
  }
  return svg;
}
export const iconUrl = (id: IconId) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(icon(id).replace('<svg ', '<svg width="96" height="96" '))}`;

export const CROP_ICON: Record<CropId, Item> = {
  te: 'lua-te',
  dau: 'dau-xanh',
  nep: 'lua-nep',
  thom: 'lua-thom',
  com: 'lua-non',
  st: 'lua-st',
};
