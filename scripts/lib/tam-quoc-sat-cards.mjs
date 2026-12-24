// The faces of Tam Quốc Sát's cards: a picture for each kind on rough scallop paper, like a Đông Hồ print.
// The client writes the name, the suit and the rank over them. The last cell is the back.
import { GLYPHS } from './tam-quoc-sat-glyphs.mjs';
import {
  at,
  dot,
  g,
  gold,
  HALBERDS,
  INK,
  inked,
  line,
  mirror,
  path,
  pompom,
  scroll,
  seeded,
  shade,
  sword,
  tassel,
} from './tam-quoc-sat-kit.mjs';

export const CARD_W = 260;
export const CARD_H = 364;
/** Where a picture's middle is. */
const X = CARD_W / 2;
const Y = 196;

const petals = (color, n = 5, size = 1) =>
  Array.from({ length: n }, (_, i) =>
    at(
      0,
      0,
      inked('M0 0C-14 -10 -13 -28 0 -30C13 -28 14 -10 0 0Z', color, 2.2),
      (i * 360) / n,
      size,
    ),
  ).join('') + dot(0, 0, 5 * size, '#ffe08a');
const splash = (color, seed, r = 70, n = 15) => {
  const rnd = seeded(seed);
  return Array.from({ length: n }, () => {
    const a = rnd() * Math.PI * 2;
    const far = r * (0.55 + rnd() * 0.6);
    return dot(Math.cos(a) * far, Math.sin(a) * far, 2 + rnd() * 7, color);
  }).join('');
};
const burst = (color, r0, r1, n, seed = 2) => {
  const rnd = seeded(seed);
  let d = '';
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2;
    const r = i % 2 ? r0 : r1 * (0.8 + rnd() * 0.3);
    d += `${i ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
  }
  return path(`${d}Z`, color);
};
const arrow = (long, feather = '#c8372b') =>
  `${line(`M0 ${-long / 2}V${long / 2}`, INK, 6)}${line(`M0 ${-long / 2}V${long / 2}`, '#a9713a', 3)}${inked(`M-7 ${long / 2 - 4}L0 ${long / 2 + 18}L7 ${long / 2 - 4}Z`, 'url(#steel)', 2.6)}${inked(`M0 ${-long / 2 + 16}L-9 ${-long / 2 + 4}V${-long / 2 - 14}L0 ${-long / 2 - 2}L9 ${-long / 2 - 14}V${-long / 2 + 4}Z`, feather, 2.4)}`;
const waves = (y, color, n = 4) =>
  Array.from({ length: n }, (_, i) =>
    at(
      (i - (n - 1) / 2) * 52,
      y,
      `${dot(0, 0, 29, color)}${line('M-24 0a24 24 0 0 1 48 0M-14 0a14 14 0 0 1 28 0', '#f7efd9', 3)}`,
    ),
  ).join('');

const horse = (coat, mane, tack) => `
  ${mirrorless(strandsOf(mane))}
  ${inked('M-70 92C-66 40 -52 4 -20 -30C-26 -52 -20 -70 -10 -84C-2 -72 4 -64 8 -54C38 -48 62 -14 82 20C90 34 84 50 68 52C54 54 44 46 32 38C22 44 14 50 12 60C10 76 18 88 26 100Z', coat, 4.6)}
  ${path('M-54 92C-50 50 -34 20 -6 -4C-12 40 -14 70 -4 98Z', '#000', 'opacity="0.14"')}
  ${dot(26, -8, 7, '#fff8e6')}${dot(28, -8, 4.4, INK)}${line('M14 -20C22 -28 34 -26 42 -18', INK, 4.4)}
  ${dot(74, 30, 3.6, INK)}${line('M60 46C68 44 74 42 80 38', INK, 3)}
  ${line('M8 -52C2 -24 12 14 34 38M34 38C46 24 54 10 56 -6M12 0C28 4 46 2 58 -6', tack, 6)}${gold(`${dot(34, 37, 7, 'url(#gold)')}${dot(57, -6, 6, 'url(#gold)')}`)}${at(-2, -58, pompom(0, -30, 13, tack))}`;
const mirrorless = (inside) => g(inside);
const strandsOf = (color) =>
  [0, 1, 2, 3, 4, 5, 6]
    .map((i) =>
      inked(
        `M${-14 - i * 7} ${-74 + i * 22}C${-50 - i * 6} ${-92 + i * 22} ${-76 - i * 3} ${-70 + i * 22} ${-98 + i * 2} ${-80 + i * 24}C${-84 - i * 2} ${-54 + i * 23} ${-52 - i * 6} ${-44 + i * 22} ${-20 - i * 6} ${-46 + i * 22}Z`,
        i % 2 ? color : shade(color, 0.18),
        3,
      ),
    )
    .join('');

/** Each picture is drawn around (0, 0) and fits ±105 by ±100. */
export const PICTURES = {
  sat: () =>
    `${at(0, 6, burst('#c8291f', 44, 98, 13, 5))}${splash('#c8291f', 9, 88, 18)}${at(-26, 74, sword(), 40, 0.5)}${at(26, 74, sword({ hilt: '#1b0f0d' }), -40, 0.5)}`,
  thiem: () =>
    `${line('M-92 44C-60 86 40 92 80 34C104 -10 60 -76 0 -78C-46 -78 -80 -44 -70 -6', '#2f7fb8', 11, 'opacity="0.85"')}${line('M-70 58C-36 78 30 72 58 30C76 -2 50 -48 4 -52', '#8cc6e6', 7)}
    ${at(2, 4, `${inked('M-6 -2C-40 -44 -76 -50 -100 -42C-78 -30 -62 -10 -44 14C-58 26 -78 48 -84 78C-62 62 -42 46 -26 36C-18 50 -16 70 -6 92C2 70 4 48 2 30C20 26 42 14 60 -4L88 -12L62 -20C50 -36 24 -28 -6 -2Z', '#16263b', 4)}${path('M4 26C22 22 40 10 54 -6C40 -10 20 0 4 26Z', '#f4efe0')}${path('M50 -20C58 -20 62 -14 60 -8C54 -8 48 -12 50 -20Z', '#c8372b')}${dot(56, -20, 3, '#fff')}`, -14, 0.86)}`,
  dao: () =>
    `${inked('M-6 -58C-30 -100 -76 -92 -92 -70C-66 -52 -34 -46 -6 -58Z', '#4f9a4a', 4)}${line('M-82 -70C-56 -70 -30 -64 -8 -58', '#24602c', 3)}${inked('M4 -58C18 -98 62 -104 88 -84C66 -60 36 -48 4 -58Z', '#6db35a', 4)}${line('M78 -82C54 -80 28 -70 8 -58', '#24602c', 3)}
    ${inked('M0 -50C-22 -66 -82 -54 -84 10C-84 64 -34 86 4 98C38 84 84 58 82 6C80 -56 20 -66 0 -50Z', '#f7a7a0', 5)}${path('M4 96C36 82 80 56 78 6C76 -40 38 -58 12 -52C44 -30 40 40 4 96Z', '#e2596a', 'opacity="0.75"')}${path('M-66 0C-62 -28 -42 -42 -26 -40C-46 -28 -54 -10 -54 10Z', '#fff', 'opacity="0.7"')}${line('M2 -48C18 -14 16 50 4 94', '#b03348', 4.4)}`,
  'qua-ha': () =>
    `${waves(82, '#2f6fa6', 4)}${line('M-104 -4C-70 -20 -50 -22 -28 -16M104 -4C70 -20 50 -22 28 -16', INK, 5)}
    ${inked('M-108 10L-26 -2L-34 22L-108 36Z', '#b8743a', 4.4)}${inked('M108 10L26 -2L36 24L108 36Z', '#b8743a', 4.4)}${[-94, -74, -54, 94, 74, 54].map((x) => line(`M${x} ${x < 0 ? 12 : 12}V30`, INK, 3)).join('')}
    ${at(-6, 42, inked('M-22 -8L22 -2L18 10L-24 4Z', '#c98a4c', 3.6), 24)}${at(16, 62, inked('M-14 -6L12 -4L10 6L-14 4Z', '#a8662f', 3.4), -30)}
    ${at(4, -44, `<rect x="-6" y="-58" width="12" height="104" fill="url(#wood)" stroke="${INK}" stroke-width="3.6"/>${inked('M-8 -56C-34 -64 -54 -52 -66 -28C-44 -24 -24 -24 -8 -26Z', 'url(#steel)', 4)}${line('M-62 -30C-52 -48 -36 -56 -16 -52', '#fff', 3)}`, 32, 0.95)}`,
  'thuan-thu': () =>
    `${mirror(inked('M18 -44C30 -88 70 -96 92 -70C104 -50 92 -28 76 -30C84 -48 70 -62 56 -54C42 -48 38 -36 36 -24Z', '#8a6a4a', 4.4))}${mirror(line('M44 -60L52 -48M60 -74L64 -60M78 -70L74 -58', '#4e3521', 3.4))}
    ${mirror(inked('M34 -20C62 -30 88 -16 94 4C72 8 50 6 36 -2Z', '#efe6d4', 4))}
    ${inked('M-40 -24C-34 -56 34 -56 40 -24C44 16 28 46 18 62C8 74 -8 74 -18 62C-28 46 -44 16 -40 -24Z', '#f8f1e0', 5)}${inked('M-12 70C-10 88 -4 98 2 106C8 96 14 86 12 70Z', '#d8c8aa', 3.6)}
    ${mirror(`${inked('M14 -10C22 -20 34 -16 36 -6C28 2 18 0 14 -10Z', '#ffd45a', 3)}<rect x="18" y="-10" width="14" height="4.6" rx="2" fill="${INK}"/>`)}${mirror(line('M4 44C8 40 12 40 14 44', INK, 3.4))}${line('M-10 56C-4 62 4 62 10 56', INK, 3.4)}
    ${line('M-44 34C-20 20 24 20 46 36C74 54 92 44 110 24', INK, 13)}${line('M-44 34C-20 20 24 20 46 36C74 54 92 44 110 24', '#c8372b', 8)}`,
  'vo-trung': () =>
    `${at(0, 0, burst('#f0c25a', 60, 100, 16, 8), 0, 1)}${inked('M-16 -78C-20 -92 20 -92 16 -78L18 -62C40 -52 42 -22 24 -8C64 6 78 52 52 80C30 100 -30 100 -52 80C-78 52 -64 6 -24 -8C-42 -22 -40 -52 -18 -62Z', '#d9822e', 5)}${path('M-44 40C-44 18 -26 8 -12 8C-30 24 -34 46 -26 70C-38 66 -44 54 -44 40Z', '#ffdf9a', 'opacity="0.75"')}${line('M-30 -10C-10 4 14 4 32 -10', '#b3231d', 8)}${at(28, -2, tassel(0, '#c8372b', 4), -20, 0.8)}
    ${at(0, 48, `${dot(0, 0, 22, '#f6ead0')}${path('M0 -22a22 22 0 0 1 0 44a11 11 0 0 1 0 -22a11 11 0 0 0 0 -22Z', INK)}${dot(0, -11, 3.4, INK)}${dot(0, 11, 3.4, '#f6ead0')}`)}${inked('M-9 -88L-6 -104H6L9 -88Z', '#7a4a22', 3.4)}`,
  'quyet-dau': () =>
    `${at(0, -8, burst('#e8a62f', 34, 78, 12, 3))}${at(66, 78, HALBERDS.spear('#2f6fa6'), -44, 0.42)}${at(-66, 78, HALBERDS.crescent(), 44, 0.4)}${at(0, -8, burst('#fff6d8', 12, 34, 8, 6))}`,
  'nam-man': () =>
    `${mirror(inked('M34 -40C76 -74 112 -44 108 4C104 44 74 54 46 32Z', '#8b93a6', 5) + path('M52 -30C78 -46 96 -26 92 4C88 28 70 32 56 18Z', '#e09a9a'))}
    ${inked('M-52 -30C-50 -86 50 -86 52 -30C58 6 40 26 26 34C22 60 26 80 40 88C28 106 0 100 -6 80C-12 60 -12 48 -18 36C-40 26 -58 6 -52 -30Z', '#a4acbd', 5)}
    ${line('M-14 48C-4 52 10 52 22 46M-10 64C0 68 12 66 22 62', '#5f677a', 3.4)}${mirror(inked('M24 26C40 34 52 54 48 82C36 72 24 54 16 38Z', '#fff6df', 4))}
    ${mirror(`${inked('M18 -18C26 -28 40 -26 42 -14C34 -8 22 -8 18 -18Z', '#ffe08a', 3)}${dot(30, -17, 4, INK)}${line('M12 -30C24 -40 38 -38 48 -28', INK, 5)}`)}
    ${path('M0 -72C-18 -54 -14 -28 0 -8C14 -28 18 -54 0 -72Z', '#c8372b')}${path('M0 -58C-8 -48 -7 -34 0 -24C7 -34 8 -48 0 -58Z', '#f2c14e')}${mirror(line('M22 -58C30 -56 38 -50 42 -42', '#c8372b', 5))}`,
  'van-tien': () =>
    `${path('M-108 -96H108V-60C60 -76 -60 -76 -108 -60Z', '#a23a2a', 'opacity="0.35"')}${[
      [-78, -30, 0.92],
      [-40, 14, 1.05],
      [-4, -34, 1],
      [30, 22, 1.08],
      [66, -22, 0.95],
      [92, 30, 0.8],
      [-92, 46, 0.78],
    ]
      .map(([x, y, s], i) => at(x, y, arrow(96, i % 2 ? '#2f6fa6' : '#c8372b'), 18, s))
      .join('')}`,
  'dao-vien': () =>
    `${line('M-104 -76C-60 -92 -30 -70 0 -84C34 -96 60 -80 104 -92', '#5a3320', 8)}${[
      [-78, -72, 0.95],
      [-34, -72, 1.1],
      [18, -80, 1.15],
      [66, -80, 1],
      [-56, -44, 0.7],
      [44, -50, 0.75],
      [92, -58, 0.7],
    ]
      .map(([x, y, s], i) => at(x, y, petals(i % 2 ? '#f7a7b4' : '#f07f98'), i * 23, s))
      .join('')}
    ${[
      [-60, 40, '#c8372b'],
      [60, 40, '#2f8f5f'],
      [0, 58, '#e0a32f'],
    ]
      .map(([x, y, c]) =>
        at(
          x,
          y,
          `${inked('M-34 -22C-34 14 -16 28 0 28C16 28 34 14 34 -22Z', c, 4.4)}<ellipse cx="0" cy="-22" rx="34" ry="11" fill="#7c2a1c" stroke="${INK}" stroke-width="4"/><ellipse cx="0" cy="-20" rx="26" ry="6" fill="#e8b45c"/>${inked('M-14 28H14L18 38H-18Z', c, 3.6)}${at(-10, 4, scroll('#fff1cc', 4), 0, 0.6)}`,
        ),
      )
      .join('')}`,
  'ngu-coc': () =>
    `${[-34, -17, 0, 17, 34]
      .map((a, i) =>
        at(
          0,
          60,
          `${line('M0 0V-120', '#6d7d2c', 5)}${Array.from({ length: 9 }, (_, k) =>
            [-1, 1]
              .map((s) =>
                at(
                  s * 6,
                  -58 - k * 11,
                  inked(
                    'M0 6C-7 0 -6 -10 0 -14C6 -10 7 0 0 6Z',
                    i % 2 ? '#f0c04a' : '#dd9a2b',
                    1.8,
                  ),
                  s * 30,
                  1.1,
                ),
              )
              .join(''),
          ).join('')}`,
          a,
        ),
      )
      .join(
        '',
      )}${inked('M-78 34H78C74 74 46 94 0 94C-46 94 -74 74 -78 34Z', '#b8482f', 5)}${line('M-70 48H70M-60 64H60', '#f2d08a', 4)}<ellipse cx="0" cy="34" rx="78" ry="15" fill="#f7eccb" stroke="${INK}" stroke-width="5"/>${Array.from({ length: 16 }, (_, i) => dot(-60 + i * 8, 33 + (i % 3) * 3, 3, '#e0b45a')).join('')}`,
  'vo-giai': () =>
    `${line('M-92 -46C-30 -92 60 -84 92 -30M92 46C40 92 -60 88 -92 34', '#c8372b', 12, 'opacity="0.9"')}
    ${at(
      0,
      0,
      `${inked('M-40 -88H40V20L22 8L6 26L-10 10L-40 28Z', '#f6d24e', 5)}${inked('M-40 40L-12 24L4 42L22 24L40 34V90H-40Z', '#f6d24e', 5)}
      ${line('M0 -74V-4M-22 -60H22M-26 -40H26M-18 -22C-8 -34 8 -34 18 -22M-20 0L-8 -12M20 0L8 -12', '#b3231d', 6)}${line('M-20 58H20M0 46V80M-18 78C-8 68 8 68 18 78', '#b3231d', 6)}`,
      6,
    )}`,
  'lac-bat': () =>
    `${[-30, 0, 30].map((x, i) => line(`M${x} -52C${x - 12} -68 ${x + 12} -80 ${x} -98`, i === 1 ? '#8a5fb8' : '#c39be0', 6, 'opacity="0.8"')).join('')}
    ${at(-6, 18, `${inked('M-22 -62H22L24 -46C64 -30 74 26 42 62H-42C-74 26 -64 -30 -24 -46Z', '#7b3f8f', 5)}${inked('M-30 -74H30V-58H-30Z', '#c8372b', 4)}${line('M-24 -42C-8 -34 8 -34 24 -42', '#f2d08a', 5)}<rect x="-24" y="-16" width="48" height="52" fill="#f6ead0" stroke="${INK}" stroke-width="3.6" transform="rotate(45 0 10)"/>${path('M-17 -4H-8L-2 6L2 2L-6 -4H16V4L4 14L18 28L12 34L-2 20L-14 32L-19 26L-8 12Z', '#b3231d')}`, -10)}
    ${at(70, 66, `${inked('M-22 -14C-22 12 -10 20 0 20C10 20 22 12 22 -14Z', '#f6ead0', 4)}<ellipse cx="0" cy="-14" rx="22" ry="7" fill="#a83a4a" stroke="${INK}" stroke-width="3.4"/>`, 18)}${at(-84, 74, petals('#d59af0'), 0, 0.8)}`,
  'thiem-dien': () =>
    `${inked('M-92 -44C-110 -74 -72 -96 -54 -80C-40 -110 14 -108 22 -82C48 -104 104 -84 86 -50C110 -36 84 -12 60 -22H-64C-98 -10 -112 -32 -92 -44Z', '#4b3a7c', 5)}${at(-56, -52, scroll('#b9a7ec', 5), 0, 1)}${at(6, -56, scroll('#b9a7ec', 5), 0, 1.1)}
    ${inked('M10 -26L-44 34H-8L-34 98L54 14H14L48 -26Z', '#ffd23c', 5)}${path('M8 -20L-26 22H4L-8 60L34 20H6L32 -20Z', '#fff6c8')}${line('M-60 -8L-78 26L-62 26L-76 54M74 -10L62 20L78 20L66 48', '#8f7be0', 5)}`,
  'lien-no': () =>
    at(
      0,
      6,
      `${line('M-84 -8C-70 -58 -34 -74 0 -74C34 -74 70 -58 84 -8', INK, 17)}${line('M-84 -8C-70 -58 -34 -74 0 -74C34 -74 70 -58 84 -8', '#b5562c', 10)}${line('M-84 -8L0 24L84 -8', '#f6ead0', 4)}
      ${[-20, 0, 20].map((x) => at(x, -40, arrow(64, '#2f6fa6'), 180, 0.95)).join('')}<rect x="-15" y="-56" width="30" height="136" rx="6" fill="url(#wood)" stroke="${INK}" stroke-width="4.4"/>${gold(`${inked('M-22 18H22V40H-22Z', 'url(#gold)', 3.6)}${inked('M-20 -60H20V-46H-20Z', 'url(#gold)', 3.6)}`)}${inked('M-6 58C-28 64 -30 88 -14 98', 'none', 6)}`,
      0,
      1.02,
    ),
  'thanh-cong': () =>
    `${at(0, 0, burst('#8fd0ea', 40, 100, 14, 12), 0, 1)}${at(-50, 62, sword({ hilt: '#1c4a7a' }), 42, 0.56)}`,
  'thanh-long': () =>
    `${line('M-96 60C-40 96 60 70 92 -10', '#4fb487', 12, 'opacity="0.75"')}${line('M-88 32C-40 62 40 44 72 -20', '#9fdcc0', 7)}${at(-34, 118, HALBERDS.crescent(), 16, 0.5)}`,
  'xa-mau': () =>
    `${line('M-92 -40C-50 -90 -10 6 32 -44C60 -76 88 -40 96 -10', '#8a5fb8', 10, 'opacity="0.65"')}${at(-38, 116, HALBERDS.snake(), 20, 0.52)}`,
  'hoa-kich': () =>
    `${at(8, -10, burst('#e58aa8', 36, 96, 14, 4))}${at(-36, 112, HALBERDS.moon(), 18, 0.52)}`,
  'ky-lan': () =>
    at(
      0,
      0,
      `${line('M34 -98C-40 -70 -58 -30 -30 -6C-22 0 -22 6 -30 12C-58 36 -40 74 34 100', INK, 18)}${line('M34 -98C-40 -70 -58 -30 -30 -6C-22 0 -22 6 -30 12C-58 36 -40 74 34 100', '#d98a2b', 11)}${line('M34 -98L62 2L34 100', '#f6ead0', 3.6)}${at(4, 2, arrow(118, '#2f8f5f'), 90, 1)}${gold(inked('M-38 -12H-18V18H-38Z', 'url(#gold)', 3.4))}`,
      14,
    ),
  'bat-quai': () => {
    const bars = [
      [1, 1, 1],
      [1, 0, 1],
      [0, 1, 0],
      [0, 0, 1],
      [0, 0, 0],
      [0, 1, 1],
      [1, 0, 0],
      [1, 1, 0],
    ];
    return `${gold(inked('M-40 -96H40L96 -40V40L40 96H-40L-96 40V-40Z', 'url(#gold)', 5))}${path('M-35 -84H35L84 -35V35L35 84H-35L-84 35V-35Z', '#1f4a5e')}
    ${bars.map((b, i) => at(Math.cos((i / 8) * 6.2832) * 64, Math.sin((i / 8) * 6.2832) * 64, b.map((full, k) => (full ? `<rect x="-17" y="${-11 + k * 8}" width="34" height="5" fill="#f6dc9a"/>` : `<rect x="-17" y="${-11 + k * 8}" width="14" height="5" fill="#f6dc9a"/><rect x="3" y="${-11 + k * 8}" width="14" height="5" fill="#f6dc9a"/>`)).join(''), i * 45 + 90)).join('')}
    ${dot(0, 0, 38, INK)}${dot(0, 0, 34, '#f6ead0')}${path('M0 -34a34 34 0 0 1 0 68a17 17 0 0 1 0 -34a17 17 0 0 0 0 -34Z', INK)}${dot(0, -17, 5, INK)}${dot(0, 17, 5, '#f6ead0')}`;
  },
  'nhan-vuong': () =>
    `${inked('M0 -98C30 -82 62 -80 84 -80C88 -10 66 62 0 100C-66 62 -88 -10 -84 -80C-62 -80 -30 -82 0 -98Z', '#2a2a33', 5.4)}${gold(line('M0 -84C28 -70 52 -68 72 -68C74 -10 56 50 0 84C-56 50 -74 -10 -72 -68C-52 -68 -28 -70 0 -84Z', '#dba038', 7))}
    ${mirror(inked('M10 -18C18 -34 38 -34 44 -20C36 -8 18 -6 10 -18Z', '#ffe08a', 3.4) + dot(28, -20, 5, INK) + line('M8 -34C22 -50 42 -46 54 -36', '#dba038', 7))}${inked('M-14 -2C-18 14 -10 20 0 20C10 20 18 14 14 -2C6 -8 -6 -8 -14 -2Z', '#c8372b', 3.6)}
    ${inked('M-38 30C-20 22 20 22 38 30C34 58 -34 58 -38 30Z', '#7a1a16', 4)}${path('M-30 31L-24 46L-16 31ZM30 31L24 46L16 31ZM-10 30L-4 38L2 30ZM12 30L6 38L0 30Z', '#fff6df')}`,
  'dich-lu': () => at(0, 4, horse('#f4eee0', '#3a4a66', '#2f6fa6'), 0, 0.98),
  'xich-tho': () => at(0, 4, horse('#c8392a', '#2a1210', '#e8a62f'), 0, 0.98),
};

/** Paper colours and frame of each group of cards. */
const LOOK = {
  basic: { paper: '#f6ead0', wash: '#e9cfa2', frame: '#8f1f1a' },
  trick: { paper: '#f7ebcd', wash: '#ecc98a', frame: '#a8691a' },
  fate: { paper: '#f1e6df', wash: '#cdb3dc', frame: '#5c357c' },
  gear: { paper: '#eef0dd', wash: '#b9d4c4', frame: '#1f5a55' },
};
export const GROUP = {
  sat: 'basic',
  thiem: 'basic',
  dao: 'basic',
  'qua-ha': 'trick',
  'thuan-thu': 'trick',
  'vo-trung': 'trick',
  'quyet-dau': 'trick',
  'nam-man': 'trick',
  'van-tien': 'trick',
  'dao-vien': 'trick',
  'ngu-coc': 'trick',
  'vo-giai': 'trick',
  'lac-bat': 'fate',
  'thiem-dien': 'fate',
  'lien-no': 'gear',
  'thanh-cong': 'gear',
  'thanh-long': 'gear',
  'xa-mau': 'gear',
  'hoa-kich': 'gear',
  'ky-lan': 'gear',
  'bat-quai': 'gear',
  'nhan-vuong': 'gear',
  'dich-lu': 'gear',
  'xich-tho': 'gear',
};

const corner = (color) => line('M0 26V0H26M0 12C8 12 12 8 12 0', color, 4);

export function cardFace(kind) {
  const look = LOOK[GROUP[kind]];
  const corners = [
    [16, 16, 1, 1],
    [CARD_W - 16, 16, -1, 1],
    [16, CARD_H - 16, 1, -1],
    [CARD_W - 16, CARD_H - 16, -1, -1],
  ]
    .map(
      ([x, y, sx, sy]) =>
        `<g transform="translate(${x} ${y}) scale(${sx} ${sy})">${corner(look.frame)}</g>`,
    )
    .join('');
  return `<radialGradient id="wash"><stop offset="0" stop-color="${look.wash}" stop-opacity="0.95"/><stop offset="1" stop-color="${look.wash}" stop-opacity="0"/></radialGradient>
    <rect width="${CARD_W}" height="${CARD_H}" fill="${look.paper}"/><ellipse cx="${X}" cy="${Y}" rx="150" ry="150" fill="url(#wash)"/>
    <rect x="8" y="8" width="${CARD_W - 16}" height="${CARD_H - 16}" rx="10" fill="none" stroke="${look.frame}" stroke-width="4"/>${corners}
    <clipPath id="inside"><rect x="10" y="10" width="${CARD_W - 20}" height="${CARD_H - 20}" rx="9"/></clipPath>
    ${g(g(at(X, Y, PICTURES[kind]()), 'filter="url(#brush)"'), 'clip-path="url(#inside)"')}`;
}

export function cardBack() {
  const tile = Array.from({ length: 8 }, (_, r) =>
    Array.from({ length: 6 }, (_, c) =>
      at(
        c * 52 + (r % 2) * 26,
        r * 48 + 20,
        line('M-22 0a22 22 0 0 1 44 0M-13 0a13 13 0 0 1 26 0M-4 0a4 4 0 0 1 8 0', '#c98d34', 2.6),
      ),
    ).join(''),
  ).join('');
  return `<rect width="${CARD_W}" height="${CARD_H}" fill="#6d1518"/>${g(tile, 'opacity="0.5"')}
    <rect x="8" y="8" width="${CARD_W - 16}" height="${CARD_H - 16}" rx="10" fill="none" stroke="#e0a845" stroke-width="5"/><rect x="18" y="18" width="${CARD_W - 36}" height="${CARD_H - 36}" rx="6" fill="none" stroke="#e0a845" stroke-width="2"/>
    ${gold(inked(`M${X - 62} ${CARD_H / 2}L${X} ${CARD_H / 2 - 84}L${X + 62} ${CARD_H / 2}L${X} ${CARD_H / 2 + 84}Z`, 'url(#gold)', 5))}${path(`M${X - 50} ${CARD_H / 2}L${X} ${CARD_H / 2 - 68}L${X + 50} ${CARD_H / 2}L${X} ${CARD_H / 2 + 68}Z`, '#8f1f1a')}
    <path transform="translate(${X - 36} ${CARD_H / 2 - 36}) scale(0.072)" d="${GLYPHS.殺}" fill="#f8dc8c"/>`;
}

export const TABLE = [1920, 1080];
/** The lacquer table: a war map in gold on dark red, quiet enough to lie under everything. */
export function tableTop() {
  const [w, h] = TABLE;
  const c = `${w / 2} ${h / 2}`;
  const ridge = (y, high, seed, color, opacity) => {
    let d = `M-20 ${h}V${y}`;
    for (let x = -20; x <= w + 60; x += 60) {
      const n = Math.sin(x * 0.0041 + seed) * 0.6 + Math.sin(x * 0.013 + seed * 3) * 0.4;
      d += `Q${x + 24} ${y - high * (0.55 + n * 0.45)} ${x + 60} ${y - high * 0.2 * (1 + n)}`;
    }
    return path(`${d}V${h}Z`, color, `opacity="${opacity}"`);
  };
  const ring = (r, width, extra = '') =>
    `<circle cx="${w / 2}" cy="${h / 2}" r="${r}" fill="none" stroke="#d9983c" stroke-width="${width}" ${extra}/>`;
  const scales = Array.from({ length: 13 }, (_, r) =>
    Array.from({ length: 21 }, (_, i) =>
      at(
        i * 100 + (r % 2) * 50 - 20,
        r * 92 + 30,
        line(
          'M-46 0a46 46 0 0 1 92 0M-28 0a28 28 0 0 1 56 0M-10 0a10 10 0 0 1 20 0',
          '#e8a24a',
          2.4,
        ),
      ),
    ).join(''),
  ).join('');
  const marks = Array.from(
    { length: 24 },
    (_, i) =>
      `<g transform="rotate(${i * 15} ${c})">${line(`M${w / 2} ${h / 2 - 418}v${i % 3 ? 14 : 34}`, '#d9983c', i % 3 ? 3 : 6)}</g>`,
  ).join('');
  return `<radialGradient id="lacquer" cx="0.5" cy="0.5" r="0.75"><stop offset="0" stop-color="#a5312a"/><stop offset="0.45" stop-color="#7a2022"/><stop offset="1" stop-color="#360f16"/></radialGradient>
    <radialGradient id="light" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffb35c" stop-opacity="0.34"/><stop offset="1" stop-color="#ffb35c" stop-opacity="0"/></radialGradient>
    <filter id="wood" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.004 0.16" numOctaves="4" seed="12"/><feColorMatrix values="0 0 0 0 0.05  0 0 0 0 0.01  0 0 0 0 0.01  1.5 0 0 0 -0.6"/></filter>
    <rect width="${w}" height="${h}" fill="url(#lacquer)"/>
    ${g(scales, 'opacity="0.13"')}
    ${ridge(h * 0.8, 170, 1.3, '#2b0b10', 0.55)}${ridge(h * 0.92, 210, 4.1, '#16060a', 0.7)}
    <rect width="${w}" height="${h}" filter="url(#wood)" opacity="0.5"/>
    <ellipse cx="${w / 2}" cy="${h / 2}" rx="${w * 0.44}" ry="${h * 0.6}" fill="url(#light)"/>
    ${g(`${ring(420, 5)}${ring(404, 2)}${ring(330, 3, 'stroke-dasharray="4 16"')}${ring(262, 4)}${marks}`, 'opacity="0.42"')}
    <path transform="translate(${w / 2 - 200} ${h / 2 - 200}) scale(0.4)" d="${GLYPHS.殺}" fill="#e8a24a" opacity="0.13"/>`;
}
