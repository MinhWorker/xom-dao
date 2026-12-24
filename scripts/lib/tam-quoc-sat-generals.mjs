// Tam Quốc Sát's twelve generals as tuồng actors, each in seven layers of 512×640 that the client moves on
// their own: what stands behind, the body, the head, the beard (or front hair), the weapon, the light in
// eyes and blades, and the closed lids.
import { GLYPHS } from './tam-quoc-sat-glyphs.mjs';
import {
  armour,
  at,
  brow,
  dot,
  edgeGlow,
  eyes,
  face,
  featherFan,
  g,
  gem,
  gold,
  H,
  HALBERDS,
  headband,
  INK,
  inked,
  lids,
  line,
  mirror,
  moustache,
  mouth,
  nose,
  path,
  pearl,
  pearls,
  pennants,
  pheasant,
  pompom,
  robe,
  scroll,
  seeded,
  shade,
  socket,
  strands,
  sword,
  throat,
  W,
} from './tam-quoc-sat-kit.mjs';

/** Where the head sits; its turn gives each a bearing of their own. */
const head = (inside, turn = 0, y = 292, size = 1.12) => at(W / 2, y, inside, turn, size);

const han = (text, color, opacity, { x = 30, y = 20, size = 0.21 } = {}) =>
  [...text]
    .map(
      (c, i) =>
        `<path transform="translate(${x} ${y + i * 1000 * size}) scale(${size})" d="${GLYPHS[c]}" fill="${color}" opacity="${opacity}"/>`,
    )
    .join('');

const ridge = (y, high, color, seed, opacity = 1) => {
  const rnd = seeded(seed);
  let d = `M-10 ${H}L-10 ${y}`;
  for (let x = -10; x < W + 40; x += 44)
    d += `Q${x + 22} ${y - high * (0.4 + rnd())} ${x + 44} ${y - high * 0.35 * rnd()}`;
  return path(`${d}L${W + 40} ${H}Z`, color, `opacity="${opacity}"`);
};
const clouds = (color, spots, opacity = 0.5) =>
  g(
    spots
      .map(([x, y, s, flip = 1]) =>
        at(
          x,
          y,
          `${scroll(color, 7)}${line('M-70 18C-40 2 -20 8 0 0M36 4C70 -8 96 8 130 2', color, 7)}`,
          0,
          s,
          flip,
        ),
      )
      .join(''),
    `opacity="${opacity}"`,
  );
/** Sky, a great disc behind the head, the name in Chinese, and what the scene is about. */
const scene = ({
  sky,
  disc,
  r = 196,
  y = 262,
  rays = '',
  name,
  ink = '#ffffff',
  far = '',
  seal = 0.16,
}) => `
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="0.55" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient>
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  ${dot(W / 2, y, r + 60, disc, 'opacity="0.35" filter="url(#softer)"')}${dot(W / 2, y, r, disc)}${rays}
  ${line(`M${W / 2 - r - 14} ${y}a${r + 14} ${r + 14} 0 1 1 ${2 * r + 28} 0a${r + 14} ${r + 14} 0 1 1 ${-2 * r - 28} 0`, disc, 3, 'opacity="0.7"')}
  ${han(name, ink, seal * 1.8)}${far}`;

const fan = (n, r0, r1, color, opacity, y = 262) =>
  g(
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      const w = Math.PI / n / 2;
      const p = (r, t) =>
        `${(W / 2 + Math.cos(t) * r).toFixed(1)} ${(y + Math.sin(t) * r).toFixed(1)}`;
      return path(
        `M${p(r0, a - w * 0.4)}L${p(r1, a - w)}L${p(r1, a + w)}L${p(r0, a + w * 0.4)}Z`,
        color,
      );
    }).join(''),
    `opacity="${opacity}"`,
  );

const wingHat = (cloth, trim) =>
  mirror(
    inked('M70 -92C120 -104 170 -100 214 -86C214 -72 170 -66 74 -70Z', cloth, 4) +
      line('M82 -80C130 -88 170 -86 204 -80', trim, 3),
  );

const topknot = (cloth, trim) =>
  inked('M-34 -128C-40 -186 40 -186 34 -128Z', cloth, 4) +
  line('M-30 -140C-14 -150 14 -150 30 -140', trim, 4);

export const PAINTINGS = {
  'quan-vu': () => ({
    bg: scene({
      sky: ['#0f3a32', '#1f6a4e', '#0a211c'],
      disc: '#e2b65a',
      name: '關羽',
      ink: '#eaf7d8',
      far:
        ridge(470, 90, '#12483a', 3) +
        ridge(540, 70, '#0b2f27', 8) +
        clouds(
          '#d7efc4',
          [
            [60, 420, 0.9],
            [420, 380, 0.8, -1],
          ],
          0.45,
        ),
    }),
    back: pennants({ cloth: '#1d7a51', trim: '#f0c14f', mark: '#ffe9a8' }),
    body:
      throat('#b32b20') +
      armour({ plate: '#2f8f5f', trim: '#1c5b43', robe: '#1a7148', stone: '#d23b2a' }),
    head: head(
      `${inked('M-104 40C-150 -60 -120 -196 0 -204C120 -196 150 -60 104 40C96 -20 92 -40 86 -60H-86C-92 -40 -96 -20 -104 40Z', '#1a7148', 5)}
      ${line('M-88 -84C-70 -150 -40 -176 0 -184M88 -84C70 -150 40 -176 0 -184M-50 -84C-40 -140 -20 -166 0 -184M50 -84C40 -140 20 -166 0 -184', '#0d4a30', 5)}
      ${face({
        skin: '#c5301f',
        shape: { w: 80, jaw: 52, chin: 114 },
        paint: `${path('M-16 -120C-8 -70 -10 -40 0 -18C10 -40 8 -70 16 -120Z', '#7d120e')}${path('M-6 -110C-3 -70 -4 -50 0 -34C4 -50 3 -70 6 -110Z', '#f4c65a')}
          ${socket('#2a0d0b', { rise: 40 })}${mirror(path('M30 44C48 36 70 40 78 26C80 60 62 78 44 80C46 66 42 52 30 44Z', '#a01f15'))}`,
      })}
      ${brow('#0d0808', 'M6 -10C18 -34 44 -46 90 -84C82 -48 54 -22 8 0Z')}
      ${eyes({ open: 6, slant: 14, iris: '#2b130a' })}${nose('#c5301f', { wide: 1.05 })}${mouth('#5c0d0c', { y: 76, w: 20, full: 6 })}
      ${gold(headband('url(#gold)', { h: 26 }))}${pearls(78, -73, 17, 11, '#fff3d0', 4.4)}
      ${gold(inked('M-30 -96C-34 -140 -14 -158 0 -178C14 -158 34 -140 30 -96C16 -108 -16 -108 -30 -96Z', 'url(#gold)', 4))}${gem(0, -122, 12, '#e23c2b')}
      ${mirror(pompom(66, -112, 17, '#e23c2b') + pompom(96, -74, 13, '#f0c14f'))}`,
      -3,
    ),
    beard: head(
      `${strands({ n: 34, from: [0, 88], wide: 50, long: 262, flare: 1.25, curl: 16, thick: 13, color: '#15100f', seed: 11, arch: -46, round: 0.32 })}
      ${mirror(strands({ n: 8, from: [70, 20], wide: 9, long: 190, flare: 1.1, curl: 10, thick: 9, color: '#15100f', seed: 21 }))}
      ${moustache('#15100f', { y: 64, long: 66, drop: 62, thick: 11 })}`,
      -3,
    ),
    weapon: at(398, 424, HALBERDS.crescent(), 14, 0.98),
    glow: `${head(eyes({ open: 6, slant: 14, iris: '#ffe08a', white: '#fff3c0', lid: 'none' }), -3)}${at(398, 424, edgeGlow('M46 -276C46 -316 56 -350 74 -380', '#5dffb0'), 14, 0.98)}`,
    lids: head(lids('#a5241a', { slant: 14 }), -3),
  }),

  'truong-phi': () => ({
    bg: scene({
      sky: ['#2b2320', '#7b3324', '#170c0b'],
      disc: '#d8c7a4',
      name: '張飛',
      ink: '#ffe9d0',
      rays: fan(18, 60, 300, '#1f1512', 0.24),
      far: `${path('M-10 520C120 440 392 440 522 520V560C392 486 120 486 -10 560Z', '#24130f')}${[40, 110, 180, 256, 332, 402, 472].map((x) => `<rect x="${x - 5}" y="${470 - 26 * Math.cos((x - 256) / 180)}" width="10" height="60" fill="#24130f"/>`).join('')}${ridge(590, 40, '#120807', 5)}`,
    }),
    back: pennants({ cloth: '#232020', trim: '#d8422c', mark: '#ffb84a' }),
    body:
      throat('#6b4636') +
      armour({ plate: '#4a4447', trim: '#8e1f1b', robe: '#1e1b1c', stone: '#e79a2c' }),
    head: head(
      `${mirror(strands({ n: 9, from: [84, 6], wide: 12, long: 84, flare: 2.4, curl: 26, thick: 13, color: '#120d0d', seed: 3 }))}
      ${face({
        skin: '#f1e6d2',
        shape: { w: 88, jaw: 66, chin: 106 },
        paint: `${path('M-92 -120H92V-40C60 -66 30 -30 0 -30C-30 -30 -60 -66 -92 -40Z', '#191314')}
          ${path('M0 -112C-10 -86 -26 -74 -12 -52C-6 -44 -2 -38 0 -28C2 -38 6 -44 12 -52C26 -74 10 -86 0 -112Z', '#d9402b')}
          ${mirror(path('M6 22C2 -12 26 -34 60 -34C92 -40 96 -8 84 26C64 54 22 52 6 22Z', '#191314'))}
          ${mirror(path('M24 48C44 58 62 50 92 34V90C72 100 44 84 24 48Z', '#191314'))}
          ${path('M-12 46C-22 70 -22 92 -30 112H30C22 92 22 70 12 46Z', '#c9b99b')}
          ${mirror(path('M30 60C44 66 58 62 80 50C74 66 52 78 34 72Z', '#d9402b'))}`,
      })}
      ${brow('#f6ead6', 'M10 -30C22 -48 40 -40 56 -56C62 -48 76 -62 92 -76C88 -44 62 -26 40 -28C28 -20 18 -20 10 -30Z')}
      ${eyes({ round: true, iris: '#4a1a0c' })}${nose('#d8c9ab', { wide: 1.45, long: 2 })}
      ${inked('M-34 84C-26 66 26 66 34 84C26 106 -26 106 -34 84Z', '#5a0f0e', 3)}${path('M-26 80C-14 72 14 72 26 80L20 86H-20Z', '#fff4e0')}
      ${inked('M-98 -62C-110 -150 -60 -186 0 -190C60 -186 110 -150 98 -62C60 -86 -60 -86 -98 -62Z', '#211c1e', 5)}
      ${gold(headband('url(#gold)', { w: 96, y: -56, h: 24 }))}${pearls(84, -68, 18, 9, '#fff3d0', 4.6)}
      ${gold(inked('M-26 -98C-40 -130 -12 -140 0 -172C12 -140 40 -130 26 -98C12 -106 -12 -106 -26 -98Z', 'url(#gold)', 4))}${gem(0, -118, 10, '#d9402b')}
      ${mirror(gold(inked('M44 -102C60 -130 90 -120 96 -92C84 -106 62 -108 44 -102Z', 'url(#gold)', 3.4)))}${pompom(0, -194, 22, '#d9402b')}${mirror(pompom(62, -152, 14, '#e8953a'))}`,
      3,
    ),
    beard: head(
      `${strands({ n: 34, from: [0, 86], wide: 72, long: 116, flare: 1.7, curl: 34, thick: 15, color: '#140e0e', seed: 8, arch: -52, round: 0.1 })}
      ${mirror(strands({ n: 9, from: [16, 66], wide: 16, long: 54, flare: 2.6, curl: 30, thick: 11, color: '#140e0e', seed: 14 }))}`,
      3,
    ),
    weapon: at(112, 420, HALBERDS.snake(), -15, 1),
    glow: `${head(eyes({ round: true, iris: '#ffb340', white: '#ffe2a8', lid: 'none' }), 3)}${at(112, 420, edgeGlow('M0 -172C-18 -198 20 -214 2 -244C-18 -274 20 -292 2 -322C-6 -340 2 -356 2 -372', '#ff7a3c'), -15)}`,
    lids: head(lids('#191314', { slant: 6 }), 3),
  }),

  'trieu-van': () => ({
    bg: scene({
      sky: ['#1c3f63', '#79abc9', '#1b3350'],
      disc: '#eef7fb',
      name: '趙雲',
      ink: '#0f2f4d',
      seal: 0.2,
      far: `${ridge(500, 120, '#c4deea', 12)}${ridge(560, 80, '#5c8bab', 15)}${clouds(
        '#ffffff',
        [
          [40, 440, 1.1],
          [440, 410, 1, -1],
        ],
        0.7,
      )}`,
    }),
    back: pennants({ cloth: '#e9f2f7', trim: '#2f79b5', mark: '#2f79b5' }),
    body:
      throat('#e8bd9c') +
      armour({
        plate: '#d7e3ea',
        trim: '#2f6fa6',
        robe: '#f3f8fa',
        stone: '#36a6d8',
        edge: '#ffffff',
      }),
    head: head(
      `${mirror(strands({ n: 7, from: [82, -30], wide: 9, long: 150, flare: 1.2, curl: 14, thick: 9, color: '#161a20', seed: 6 }))}
      ${face({
        skin: '#f3cfae',
        shape: { w: 74, jaw: 44, chin: 108 },
        paint: `${path('M-10 -112C-6 -80 -8 -52 0 -30C8 -52 6 -80 10 -112Z', '#c93a2e')}${socket('#c9573f', { rise: 24, thick: 0.62 })}${mirror(`<ellipse cx="50" cy="44" rx="28" ry="20" fill="#e98f73" opacity="0.55"/>`)}`,
      })}
      ${brow('#12151a', 'M8 -16C28 -36 52 -42 84 -66C74 -38 48 -24 12 -8Z')}${eyes({ open: 9, slant: 10, iris: '#24405c' })}${nose('#f3cfae', { wide: 0.8 })}${mouth('#b13a34', { y: 76, w: 19 })}
      ${inked('M-92 -54C-104 -140 -60 -176 0 -186C60 -176 104 -140 92 -54C60 -80 -60 -80 -92 -54Z', '#dfeaf1', 5)}${line('M-70 -92C-56 -140 -30 -160 0 -170C30 -160 56 -140 70 -92M0 -176V-100', '#7f98ab', 4)}
      ${gold(headband('url(#silver)', { w: 90, y: -54, h: 25 }))}${pearls(78, -67, 17, 9, '#8fd4f2', 5)}
      ${gold(inked('M-34 -94C-52 -120 -24 -138 -16 -160C-8 -150 -4 -156 0 -184C4 -156 8 -150 16 -160C24 -138 52 -120 34 -94C14 -106 -14 -106 -34 -94Z', 'url(#silver)', 4))}${gem(0, -122, 11, '#36a6d8')}
      ${mirror(pompom(74, -104, 15, '#ffffff') + pompom(98, -70, 12, '#4fa7dc'))}`,
      -4,
    ),
    beard: head(
      `${strands({ n: 16, from: [0, -190], wide: 16, long: -118, flare: 5.2, curl: 30, thick: 13, color: '#e3eef5', shine: 0.6, seed: 5 })}
      ${mirror(line('M88 -52C108 -20 100 20 112 70C118 110 104 140 116 186', INK, 13) + line('M88 -52C108 -20 100 20 112 70C118 110 104 140 116 186', '#4fa7dc', 8))}`,
      -4,
    ),
    weapon: at(118, 430, HALBERDS.spear('#e9f2f7'), -17, 1),
    glow: `${head(eyes({ open: 9, slant: 10, iris: '#bfeaff', white: '#ffffff', lid: 'none' }), -4)}${at(118, 430, edgeGlow('M0 -222V-366', '#7fd8ff'), -17)}`,
    lids: head(lids('#dca888', { slant: 10 }), -4),
  }),

  'gia-cat-luong': () => ({
    bg: scene({
      sky: ['#0b1838', '#27456e', '#0a1226'],
      disc: '#cfe3dc',
      name: '諸葛',
      ink: '#e8f3ff',
      rays: g(
        [
          [1, 1, 1],
          [1, 0, 1],
          [0, 1, 0],
          [0, 0, 1],
          [0, 0, 0],
          [0, 1, 1],
          [1, 0, 0],
          [1, 1, 0],
        ]
          .map((bars, i) =>
            at(
              256 + Math.cos((i / 8) * Math.PI * 2) * 166,
              262 + Math.sin((i / 8) * Math.PI * 2) * 166,
              bars
                .map((full, k) =>
                  full
                    ? `<rect x="-24" y="${-14 + k * 12}" width="48" height="7" fill="#1f3d5e"/>`
                    : `<rect x="-24" y="${-14 + k * 12}" width="20" height="7" fill="#1f3d5e"/><rect x="4" y="${-14 + k * 12}" width="20" height="7" fill="#1f3d5e"/>`,
                )
                .join(''),
              (i / 8) * 360 + 90,
            ),
          )
          .join(''),
        'opacity="0.75"',
      ),
      far: `${[
        [48, 330],
        [92, 372],
        [70, 440],
        [430, 60],
        [470, 120],
        [444, 190],
        [486, 250],
      ]
        .map(([x, y]) => dot(x, y, 4, '#fdf6d0'))
        .join(
          '',
        )}${line('M48 330L92 372L70 440M430 60L470 120L444 190L486 250', '#fdf6d0', 1.6, 'opacity="0.7"')}${ridge(560, 60, '#0b1a33', 4)}`,
    }),
    back: g(
      mirror(
        strands({
          n: 8,
          from: [58, 250],
          wide: 16,
          long: 210,
          flare: 1.5,
          curl: 18,
          thick: 13,
          color: '#161518',
          seed: 4,
        }),
      ),
      `transform="translate(${W / 2} 0)"`,
    ),
    body:
      throat('#e6bf9d') +
      robe({
        cloth: '#e9ede6',
        band: '#23344f',
        edge: '#c9a860',
        pattern: g(
          [
            [60, 590],
            [452, 590],
            [120, 640],
            [400, 640],
          ]
            .map(([x, y]) => at(x, y, scroll('#a9bcc4', 5), 0, 1.3))
            .join(''),
        ),
      }),
    head: head(
      `${face({
        skin: '#f0cba8',
        shape: { w: 74, jaw: 45, chin: 112 },
        paint: `${dot(0, -62, 15, '#1f3d5e')}${path('M0 -77a15 15 0 0 1 0 30a7.5 7.5 0 0 1 0 -15a7.5 7.5 0 0 0 0 -15Z', '#f7f4e8')}${socket('#d38b6c', { rise: 18, thick: 0.55 })}`,
      })}
      ${brow('#1a1718', 'M8 -18C26 -30 50 -32 80 -44C70 -26 44 -18 10 -10Z')}${eyes({ open: 7, slant: 8, iris: '#1b2433' })}${nose('#f0cba8', { wide: 0.85 })}${mouth('#a5483f', { y: 77, w: 18, full: 5 })}
      ${inked('M-86 -58C-100 -110 -92 -180 -62 -206C-34 -188 34 -188 62 -206C92 -180 100 -110 86 -58C50 -84 -50 -84 -86 -58Z', '#1e2c43', 5)}
      ${line('M-58 -196C-66 -150 -66 -110 -60 -80M-30 -190C-34 -150 -34 -110 -30 -86M0 -188V-88M30 -190C34 -150 34 -110 30 -86M58 -196C66 -150 66 -110 60 -80', '#4d6a93', 5)}
      ${headband('#101a2b', { w: 86, y: -54, h: 24 })}${line('M-84 -66C-50 -84 50 -84 84 -66', '#c9a860', 3.4)}${gold(inked('M-15 -92L0 -106L15 -92L0 -62Z', 'url(#gold)', 3))}${gem(0, -84, 7, '#4fc3b2')}`,
      -2,
      286,
    ),
    beard: head(
      `${strands({ n: 13, from: [0, 98], wide: 15, long: 128, flare: 0.8, curl: 9, thick: 8, color: '#1a1718', seed: 9, round: 0.3 })}${moustache('#1a1718', { y: 66, long: 44, drop: 46, thick: 6 })}
      ${mirror(line('M82 -58C104 -10 92 40 108 104C114 136 104 160 112 190', INK, 12) + line('M82 -58C104 -10 92 40 108 104C114 136 104 160 112 190', '#2b466c', 8))}`,
      -2,
      286,
    ),
    weapon: at(382, 566, featherFan(), 16, 1),
    glow: `${head(`${eyes({ open: 7, slant: 8, iris: '#a8f0ff', white: '#e8ffff', lid: 'none' })}${dot(0, -62, 15, '#7fe7ff', 'opacity="0.7"')}`, -2, 286)}${at(382, 566, edgeGlow('M-150 -120C-90 -210 90 -210 150 -120', '#8fe9ff'), 16)}`,
    lids: head(lids('#dba984', { slant: 8 }), -2, 286),
  }),

  'luu-bi': () => ({
    bg: scene({
      sky: ['#5a1620', '#b9503c', '#3a0d14'],
      disc: '#ffdca0',
      name: '劉備',
      ink: '#ffeccb',
      far: `${line('M-10 150C60 170 90 120 150 130M60 152C70 110 100 90 130 80M522 120C460 150 420 110 380 90M450 136C440 180 410 200 380 210', '#3b1512', 9)}
        ${[
          [40, 150],
          [96, 128],
          [130, 84],
          [150, 130],
          [72, 108],
          [470, 134],
          [420, 112],
          [384, 92],
          [410, 196],
          [380, 210],
          [446, 170],
          [20, 176],
        ]
          .map(([x, y], i) =>
            at(
              x,
              y,
              [0, 72, 144, 216, 288]
                .map((a) =>
                  at(
                    0,
                    0,
                    path(
                      'M0 0C-10 -8 -9 -20 0 -21C9 -20 10 -8 0 0Z',
                      i % 2 ? '#ffb5b8' : '#ff8f9d',
                    ),
                    a,
                  ),
                )
                .join('') + dot(0, 0, 3.6, '#fff0b8'),
              i * 20,
              1.15,
            ),
          )
          .join('')}${ridge(560, 60, '#3c0f14', 9)}`,
    }),
    back: pennants({ cloth: '#d99a2a', trim: '#a32420', mark: '#fff0c0' }),
    body:
      throat('#e2b48f') +
      armour({ plate: '#d9a23d', trim: '#b22a24', robe: '#e7b23c', stone: '#2f9f6d' }),
    head: head(
      `${mirror(inked('M76 -18C104 -30 112 10 104 40C100 62 88 62 76 48Z', '#dda780', 4))}
      ${face({
        skin: '#efc49b',
        shape: { w: 76, jaw: 50, chin: 110 },
        ears: false,
        paint: `${path('M-8 -112C-5 -86 -10 -60 0 -40C10 -60 5 -86 8 -112Z', '#c23a2c')}${socket('#d9764f', { rise: 18, thick: 0.55 })}${mirror('<ellipse cx="50" cy="46" rx="28" ry="19" fill="#e2805a" opacity="0.45"/>')}`,
      })}
      ${brow('#1c1210', 'M8 -14C24 -32 52 -34 78 -44C70 -24 44 -16 12 -6Z')}${eyes({ open: 10, slant: 5, iris: '#452212' })}${nose('#efc49b')}${mouth('#a83a30', { y: 77, w: 21 })}
      ${inked('M-84 -56C-92 -120 -50 -150 0 -154C50 -150 92 -120 84 -56C50 -80 -50 -80 -84 -56Z', '#a32420', 5)}
      ${gold(headband('url(#gold)', { w: 88, y: -54, h: 26 }))}${pearls(76, -68, 17, 9, '#ff6a50', 5)}
      ${gold(inked('M-58 -92C-66 -130 -48 -150 -40 -170C-32 -150 -26 -152 -18 -188C-10 -172 -6 -180 0 -212C6 -180 10 -172 18 -188C26 -152 32 -150 40 -170C48 -150 66 -130 58 -92C30 -108 -30 -108 -58 -92Z', 'url(#gold)', 4.4))}
      ${gem(0, -138, 13, '#2fae78')}${mirror(gem(33, -122, 8, '#e2402e'))}${mirror(pompom(78, -112, 16, '#f0b93c') + pompom(100, -76, 13, '#d9402b'))}`,
      2,
    ),
    beard: head(
      `${strands({ n: 20, from: [0, 92], wide: 30, long: 118, flare: 0.9, curl: 10, thick: 10, color: '#1c1412', seed: 12, arch: -12, round: 0.45 })}${moustache('#1c1412', { y: 65, long: 50, drop: 40, thick: 8 })}
      ${mirror(strands({ n: 5, from: [104, -52], wide: 6, long: 170, flare: 1.3, curl: 10, thick: 8, color: '#d9402b', seed: 31 }))}`,
      2,
    ),
    weapon: `${at(120, 470, sword({ hilt: '#8b1d1a' }), -24, 1)}${at(392, 470, sword({ hilt: '#1c5b43' }), 24, 1)}`,
    glow: `${head(eyes({ open: 10, slant: 5, iris: '#ffe3a0', white: '#fff6da', lid: 'none' }), 2)}${at(120, 470, edgeGlow('M0 -70V-360', '#ffd27a'), -24)}${at(392, 470, edgeGlow('M0 -70V-360', '#ffd27a'), 24)}`,
    lids: head(lids('#d59f76', { slant: 5 }), 2),
  }),

  'tao-thao': () => ({
    bg: scene({
      sky: ['#121c3d', '#33467f', '#0b1028'],
      disc: '#8f9bd0',
      name: '曹操',
      ink: '#dfe5ff',
      far: `${path('M20 560V470H60V440L100 418L140 440V470H180V560ZM340 560V480H372V452L412 430L452 452V480H492V560Z', '#111a3a')}${path('M44 440L100 400L156 440ZM364 452L412 414L460 452Z', '#1a2756')}${clouds(
        '#aab6e6',
        [
          [30, 390, 0.9],
          [430, 350, 0.9, -1],
          [220, 560, 1.2],
        ],
        0.35,
      )}`,
    }),
    back: g(
      `${inked('M-190 330C-150 260 -90 250 0 250C90 250 150 260 190 330C200 440 230 520 262 660H-262C-230 520 -200 440 -190 330Z', '#3a1530', 5)}${line('M-150 340C-160 460 -190 560 -210 640M-90 320C-96 460 -110 560 -120 640M150 340C160 460 190 560 210 640M90 320C96 460 110 560 120 640', '#5f2650', 7)}`,
      `transform="translate(${W / 2} 0)"`,
    ),
    body:
      throat('#e9e6e0') +
      armour({ plate: '#3f58a8', trim: '#5a1a46', robe: '#7c1f2c', stone: '#8d6fe0' }),
    head: head(
      `${face({
        skin: '#f5f2ec',
        shape: { w: 80, jaw: 54, chin: 110 },
        paint: `${path('M-4 -112C-2 -80 -2 -60 0 -36C2 -60 2 -80 4 -112Z', '#2a2430')}${mirror(line('M10 -44C16 -62 12 -80 22 -96M26 -48C34 -64 32 -76 44 -88', '#2a2430', 3.4))}
          ${mirror(path('M8 16C20 -8 52 -10 90 -34C84 -10 74 14 56 22C38 30 18 28 8 16Z', '#3b3444'))}
          ${mirror(line('M22 34C40 44 58 42 74 28M26 46C44 56 60 54 74 44', '#2a2430', 2.8))}${mirror(line('M20 58C28 66 34 78 34 92', '#2a2430', 3))}`,
      })}
      ${brow('#1d1824', 'M7 -12C20 -30 40 -26 56 -40C64 -52 76 -56 94 -58C82 -40 70 -26 50 -20C34 -14 20 -14 9 -2Z')}
      ${eyes({ open: 5, slant: 9, iris: '#2c1d3c' })}${nose('#dcd6cc', { wide: 1.05, long: 2 })}${mouth('#8c2f36', { y: 79, w: 23, full: 4, frown: -3 })}
      ${wingHat('#17121f', '#d9a441')}
      ${inked('M-88 -56C-98 -120 -76 -142 -50 -146C-54 -190 -26 -204 0 -206C26 -204 54 -190 50 -146C76 -142 98 -120 88 -56C50 -82 -50 -82 -88 -56Z', '#17121f', 5)}${line('M-50 -146C-20 -158 20 -158 50 -146', '#d9a441', 4)}
      ${gold(headband('url(#gold)', { w: 90, y: -54, h: 20 }))}${gold(inked('M-24 -96L-32 -122L0 -150L32 -122L24 -96C10 -104 -10 -104 -24 -96Z', 'url(#gold)', 3.6))}${gem(0, -118, 10, '#8d6fe0')}`,
      4,
    ),
    beard: head(
      `${strands({ n: 11, from: [0, 98], wide: 13, long: 150, flare: 0.9, curl: 10, thick: 8, color: '#1d1722', seed: 9, round: 0.2 })}${mirror(strands({ n: 7, from: [66, 58], wide: 8, long: 120, flare: 1, curl: 8, thick: 8, color: '#1d1722', seed: 19 }))}${moustache('#1d1722', { y: 66, long: 58, drop: 50, thick: 7 })}`,
      4,
    ),
    weapon: at(396, 480, sword({ hilt: '#2a1a52' }), 20, 1.1),
    glow: `${head(eyes({ open: 5, slant: 9, iris: '#c9a2ff', white: '#efe0ff', lid: 'none' }), 4)}${at(396, 480, edgeGlow('M0 -70V-360', '#a37bff'), 20, 1.1)}`,
    lids: head(lids('#3b3444', { slant: 9 }), 4),
  }),

  'ha-hau-don': () => ({
    bg: scene({
      sky: ['#1a1420', '#6d2430', '#120a12'],
      disc: '#e0663a',
      name: '夏侯',
      ink: '#ffd9c0',
      far: `${[
        [30, 120, 24],
        [70, 60, 20],
        [440, 90, -22],
        [480, 160, -26],
        [410, 40, -18],
        [120, 30, 16],
      ]
        .map(([x, y, a]) =>
          at(
            x,
            y,
            `${line('M0 -60V60', '#1c0d10', 5)}${path('M-8 60L0 86L8 60Z', '#1c0d10')}${path('M-9 -60L0 -44L9 -60V-84L0 -70L-9 -84Z', '#1c0d10')}`,
            a,
          ),
        )
        .join('')}${ridge(540, 60, '#1d0b10', 7)}`,
    }),
    back: pennants({ cloth: '#263a73', trim: '#c23a30', mark: '#ff9c5a' }),
    body:
      throat('#8f5a45') +
      armour({ plate: '#4a5a86', trim: '#7d1e28', robe: '#26305c', stone: '#ff7a3a' }),
    head: head(
      `${face({
        skin: '#6f86b8',
        shape: { w: 84, jaw: 60, chin: 108 },
        paint: `${path('M-90 -120H90V-52C50 -70 20 -40 0 -24C-20 -40 -50 -70 -90 -52Z', '#24305c')}${path('M0 -116C-14 -92 -10 -66 0 -44C10 -66 14 -92 0 -116Z', '#e0563a')}
          ${socket('#161528', { rise: 30, thick: 1.05 })}${mirror(path('M26 46C46 52 66 42 90 24V74C70 86 44 74 26 46Z', '#f2ece0'))}${mirror(path('M36 54C52 58 66 52 82 42C76 60 56 68 42 64Z', '#e0563a'))}`,
      })}
      ${brow('#0f0c16', 'M6 -8C16 -34 40 -38 62 -46C72 -58 84 -66 96 -76C94 -44 66 -24 42 -22C28 -14 18 -8 8 4Z')}
      ${eyes({ open: 9, slant: 9, iris: '#7a1d10' })}${nose('#7f8fb5', { wide: 1.25 })}${mouth('#4f1418', { y: 80, w: 25, full: 6, frown: 5 })}
      ${line('M-96 -48C-50 -20 -10 6 24 60', '#120d14', 9)}${inked('M-74 -16C-60 -34 -26 -32 -14 -4C-10 26 -34 40 -52 34C-72 28 -80 6 -74 -16Z', '#1a141c', 4.5)}${line('M-64 -8C-52 -20 -34 -18 -24 -2', '#5b4a58', 3)}${line('M-58 48L-44 86M-46 46L-34 76', '#9c2a28', 3.6)}
      ${inked('M-98 -54C-112 -146 -62 -184 0 -190C62 -184 112 -146 98 -54C60 -80 -60 -80 -98 -54Z', '#28335e', 5)}${line('M-68 -96C-52 -146 -28 -164 0 -172C28 -164 52 -146 68 -96', '#5c6fae', 4)}
      ${gold(headband('url(#gold)', { w: 95, y: -52, h: 25 }))}${pearls(82, -65, 18, 8, '#ff8a4a', 5)}
      ${gold(inked('M-22 -94C-60 -104 -84 -136 -86 -178C-62 -146 -40 -140 -20 -136L0 -170L20 -136C40 -140 62 -146 86 -178C84 -136 60 -104 22 -94C10 -102 -10 -102 -22 -94Z', 'url(#gold)', 4.2))}${gem(0, -118, 11, '#e0402c')}`,
      -4,
    ),
    beard: head(
      `${strands({ n: 26, from: [0, 90], wide: 58, long: 88, flare: 1.35, curl: 20, thick: 13, color: '#17131b', seed: 18, arch: -36, round: 0.2 })}${moustache('#17131b', { y: 66, long: 54, drop: 30, thick: 12 })}
      ${strands({ n: 13, from: [0, -186], wide: 10, long: -96, flare: 6, curl: 30, thick: 12, color: '#c8392c', shine: 0.4, seed: 6 })}`,
      -4,
    ),
    weapon: at(404, 430, HALBERDS.spear('#c8392c'), 18, 1),
    glow: `${head(g(eyes({ open: 9, slant: 9, iris: '#ffd070', white: '#ff7a3a', lid: 'none' }), 'clip-path="url(#right)"'), -4)}<clipPath id="right"><rect x="0" y="-60" width="110" height="120"/></clipPath>${at(404, 430, edgeGlow('M0 -222V-366', '#ff6a3a'), 18)}`,
    lids: head(
      g(lids('#161528', { slant: 9 }), 'clip-path="url(#right2)"') +
        '<clipPath id="right2"><rect x="0" y="-60" width="110" height="120"/></clipPath>',
      -4,
    ),
  }),

  'ton-quyen': () => ({
    bg: scene({
      sky: ['#063a3a', '#16806f', '#052422'],
      disc: '#f3c667',
      name: '孫權',
      ink: '#e9ffe9',
      far: `${[470, 510, 550, 590].map((y, k) => Array.from({ length: 8 }, (_, i) => at(i * 78 - 30 + (k % 2) * 39, y, `${dot(0, 0, 46, ['#0f6a60', '#0c564f', '#0a4540', '#083531'][k])}${line('M-34 0a34 34 0 0 1 68 0M-22 0a22 22 0 0 1 44 0M-10 0a10 10 0 0 1 20 0', '#8fe0bf', 3, 'opacity="0.45"')}`)).join('')).join('')}`,
    }),
    back: g(
      mirror(
        `${inked('M40 250C120 240 190 290 214 380C190 372 170 380 158 400C130 370 90 360 40 370Z', '#c78a22', 5)}${line('M60 270C120 270 160 300 190 350M60 310C100 306 130 326 154 370', '#8a5212', 5)}`,
      ),
      `transform="translate(${W / 2} 40)"`,
    ),
    body:
      throat('#e0b08a') +
      robe({
        cloth: '#157263',
        band: '#8c1d24',
        edge: '#f3c667',
        pattern: `${at(256, 634, gold(inked('M-60 -20C-40 -56 40 -56 60 -20C70 20 40 40 0 40C-40 40 -70 20 -60 -20Z', 'url(#gold)', 4)), 0, 1.1)}${g(
          [
            [64, 580],
            [448, 580],
            [110, 630],
            [402, 630],
            [30, 630],
            [482, 630],
          ]
            .map(([x, y]) => at(x, y, scroll('#f3c667', 5), 0, 1.2))
            .join(''),
        )}`,
      }),
    head: head(
      `${face({
        skin: '#efbe92',
        shape: { w: 80, jaw: 58, chin: 108 },
        paint: `${path('M-12 -112C-20 -84 -6 -66 0 -44C6 -66 20 -84 12 -112Z', '#0f6a60')}${mirror(path('M34 -100C28 -84 34 -72 28 -58C42 -66 46 -84 34 -100Z', '#0f6a60'))}${socket('#1c7a68', { rise: 28, thick: 0.75 })}`,
      })}
      ${brow('#4a1b16', 'M8 -14C24 -34 52 -36 86 -56C76 -30 48 -18 12 -4Z')}${eyes({ open: 10, slant: 8, iris: '#1fa37a' })}${nose('#efbe92', { wide: 1.05 })}${mouth('#a5342e', { y: 77, w: 21 })}
      ${inked('M-80 -56C-88 -112 -52 -140 0 -142C52 -140 88 -112 80 -56C50 -80 -50 -80 -80 -56Z', '#0c4f47', 5)}${gold(headband('url(#gold)', { w: 86, y: -54, h: 24 }))}${gem(0, -84, 9, '#e2402e')}${mirror(gem(42, -78, 6, '#3fd3a6'))}
      ${gold(inked('M-118 -150L118 -150L128 -178L-128 -178Z', 'url(#gold)', 4.4))}${path('M-108 -156H108L112 -168H-112Z', '#0c2a28')}${inked('M-20 -142H20V-152H-20Z', '#c99032', 3)}`,
      -2,
      300,
    ),
    beard: head(
      `${strands({ n: 26, from: [0, 90], wide: 48, long: 126, flare: 0.95, curl: 14, thick: 12, color: '#6b2a5a', seed: 13, arch: -34, round: 0.36, shine: 0.3 })}${moustache('#6b2a5a', { y: 65, long: 54, drop: 40, thick: 9 })}
      ${[-96, -72, -48, -24, 0, 24, 48, 72, 96].map((x) => [0, 1, 2, 3, 4, 5].map((i) => pearl(x, -142 + i * 13 + (Math.abs(x) < 60 ? -4 : 4), 4.2, i % 3 === 2 ? '#e2402e' : i % 3 === 1 ? '#7be0c0' : '#fff3d0')).join('')).join('')}`,
      -2,
      300,
    ),
    weapon: at(110, 482, sword({ hilt: '#0c4f47' }), -20, 1.1),
    glow: `${head(eyes({ open: 10, slant: 8, iris: '#7dffcf', white: '#e6fff3', lid: 'none' }), -2, 300)}${at(110, 482, edgeGlow('M0 -70V-360', '#5cffc0'), -20, 1.1)}`,
    lids: head(lids('#1c7a68', { slant: 8 }), -2, 300),
  }),

  'chu-du': () => ({
    bg: scene({
      sky: ['#2a0b12', '#b03a1a', '#240910'],
      disc: '#ffbe5c',
      name: '周瑜',
      ink: '#ffe6bf',
      far: `${[
        [70, 500, 1],
        [430, 480, -1],
        [250, 560, 1],
      ]
        .map(([x, y, s]) =>
          at(
            x,
            y,
            `${path('M-80 0C-50 30 50 30 84 -4L70 40H-66Z', '#1a070b')}${path('M-8 -6V-120L56 -30Z', '#2f0d10')}${path('M-14 -6V-104L-50 -26Z', '#3d1113')}${path('M20 0C6 -26 30 -36 24 -64C48 -44 60 -20 46 0Z', '#ff9a3a')}${path('M-46 0C-56 -20 -38 -28 -42 -48C-24 -34 -18 -14 -26 0Z', '#ffc75a')}`,
            0,
            1,
            s,
          ),
        )
        .join('')}<rect y="580" width="512" height="60" fill="#1a070b" opacity="0.75"/>`,
    }),
    back: pennants({ cloth: '#c93325', trim: '#f4d27a', mark: '#ffe9b0' }),
    body:
      throat('#ecc3a2') +
      armour({ plate: '#e6e0d4', trim: '#c5322a', robe: '#c5322a', stone: '#ffb43c' }),
    head: head(
      `${mirror(strands({ n: 8, from: [80, -30], wide: 9, long: 170, flare: 1.3, curl: 16, thick: 9, color: '#1b1214', seed: 26 }))}
      ${face({
        skin: '#f6d6b8',
        shape: { w: 73, jaw: 42, chin: 108 },
        paint: `${path('M0 -104C-16 -84 -6 -70 -12 -54C-4 -58 -2 -48 0 -36C2 -48 4 -58 12 -54C6 -70 16 -84 0 -104Z', '#d23a24')}${socket('#d2502f', { rise: 32, thick: 0.62 })}${mirror('<ellipse cx="50" cy="44" rx="27" ry="19" fill="#ec8a6c" opacity="0.6"/>')}`,
      })}
      ${brow('#1b1214', 'M8 -18C28 -36 52 -44 84 -70C76 -42 50 -28 12 -10Z')}${eyes({ open: 8, slant: 12, iris: '#5a2010' })}${nose('#f6d6b8', { wide: 0.78 })}${mouth('#b8332e', { y: 76, w: 18 })}
      ${inked('M-84 -54C-92 -110 -50 -136 0 -140C50 -136 92 -110 84 -54C50 -78 -50 -78 -84 -54Z', '#8f1d1b', 5)}
      ${gold(headband('url(#silver)', { w: 88, y: -52, h: 24 }))}${pearls(76, -64, 17, 9, '#ff7a4a', 5)}
      ${gold(inked('M-46 -90C-62 -120 -40 -134 -44 -160C-24 -148 -20 -136 -16 -128C-14 -156 -4 -166 0 -192C4 -166 14 -156 16 -128C20 -136 24 -148 44 -160C40 -134 62 -120 46 -90C20 -104 -20 -104 -46 -90Z', 'url(#silver)', 4.2))}${gem(0, -122, 11, '#ff5a30')}${mirror(pompom(76, -102, 15, '#ff6a3c') + pompom(98, -68, 12, '#ffffff'))}`,
      5,
    ),
    beard: head(
      `${mirror(at(20, -166, pheasant({ out: 150, up: 128, droop: 26, seed: 9 }), 0, 0.72))}
      ${mirror(line('M86 -50C108 -14 98 30 112 86C118 126 106 150 114 180', INK, 13) + line('M86 -50C108 -14 98 30 112 86C118 126 106 150 114 180', '#e2452f', 8))}`,
      5,
    ),
    weapon: at(
      386,
      560,
      `${inked('M-150 22C-150 -20 -120 -34 0 -34C120 -34 150 -20 150 22L132 34H-132Z', 'url(#wood)', 4.6)}${gold(`${inked('M-140 -4L-152 26L-136 30L-126 -4Z', 'url(#gold)', 3)}${inked('M140 -4L152 26L136 30L126 -4Z', 'url(#gold)', 3)}`)}${[-18, -10, -2, 6, 14].map((y) => line(`M-126 ${y}H126`, '#fff2cf', 1.8)).join('')}${[-96, -60, -24, 24, 60, 96].map((x) => inked(`M${x - 5} 20L${x} -28L${x + 5} 20Z`, '#f3d28a', 2)).join('')}`,
      -14,
      1,
    ),
    glow: `${head(eyes({ open: 8, slant: 12, iris: '#ffcf70', white: '#fff0d0', lid: 'none' }), 5)}${at(386, 560, `${edgeGlow('M-126 -18H126', '#ff9a3a')}${line('M-126 -2H126M-126 14H126', '#ffe3a8', 2.4)}`, -14)}`,
    lids: head(lids('#dfae8c', { slant: 12 }), 5),
  }),

  'ton-thuong-huong': () => ({
    bg: scene({
      sky: ['#4a1030', '#c2486a', '#2a0a20'],
      disc: '#ffd8c4',
      name: '孫尚香',
      ink: '#fff0e8',
      far: `${[
        [60, 540],
        [160, 580],
        [360, 580],
        [456, 540],
      ].map(([x, y], i) =>
        at(
          x,
          y,
          [-60, -36, -12, 12, 36, 60]
            .map((a) =>
              at(
                0,
                0,
                path(
                  'M0 0C-20 -26 -14 -60 0 -74C14 -60 20 -26 0 0Z',
                  i % 2 ? '#ff8fae' : '#ff6f98',
                ),
                a,
              ),
            )
            .join(''),
        ),
      )}${ridge(610, 40, '#2a0a20', 3)}`,
      seal: 0.2,
    }),
    back: `${g(mirror(strands({ n: 12, from: [66, 220], wide: 26, long: 300, flare: 1.4, curl: 22, thick: 15, color: '#1b0f16', seed: 14 })), `transform="translate(${W / 2} 0)"`)}${pennants({ cloth: '#d8345c', trim: '#ffd27a', mark: '#fff0d0' }, { spread: 1.05 })}`,
    body:
      throat('#f6d3c0') +
      armour({
        plate: '#e0567a',
        trim: '#7a1840',
        robe: '#fbe5dc',
        stone: '#36c0a0',
        edge: '#ffe0a0',
      }),
    head: head(
      `${inked('M-86 30C-120 -50 -100 -150 0 -156C100 -150 120 -50 86 30Z', '#1b0f16', 5)}
      ${face({
        skin: '#fdeadd',
        shape: { w: 70, jaw: 38, chin: 104 },
        ears: false,
        paint: `${mirror(path('M8 6C20 -14 44 -22 84 -52C88 -20 84 20 70 44C50 52 34 30 8 6Z', '#f27a8a', 'opacity="0.75" filter="url(#soft)"'))}${path('M0 -66C-6 -56 -5 -48 0 -42C5 -48 6 -56 0 -66Z', '#d8264a')}${mirror(path('M7 -52C11 -58 16 -58 18 -52C15 -46 10 -45 7 -52Z', '#d8264a'))}`,
      })}
      ${brow('#2a1218', 'M12 -22C28 -38 50 -42 76 -52C62 -36 40 -28 16 -16Z')}${eyes({ open: 11, slant: 12, iris: '#5a2414' })}
      ${mirror(line('M66 -5C74 -10 80 -16 84 -24', INK, 3.6))}${nose('#fdeadd', { wide: 0.6 })}${mouth('#cc1f3c', { y: 74, w: 14, full: 8 })}
      ${path('M-76 -52C-60 -78 -20 -84 0 -98C20 -84 60 -78 76 -52C82 -110 40 -128 0 -128C-40 -128 -82 -110 -76 -52Z', '#1b0f16')}
      ${gold(inked('M-86 -64C-50 -98 50 -98 86 -64L92 -92C70 -112 60 -116 54 -142C42 -132 36 -128 30 -116C26 -146 12 -160 0 -186C-12 -160 -26 -146 -30 -116C-36 -128 -42 -132 -54 -142C-60 -116 -70 -112 -92 -92Z', 'url(#gold)', 4.2))}
      ${pearls(76, -82, 18, 9, '#ff5a7a', 5)}${gem(0, -130, 10, '#e8264e')}${mirror(gem(30, -104, 6, '#36c0a0'))}${mirror(pompom(66, -128, 14, '#ff5a7a') + pompom(94, -98, 13, '#ffd27a') + pompom(98, -64, 11, '#ff5a7a'))}`,
      -5,
    ),
    beard: head(
      `${mirror(strands({ n: 6, from: [76, -40], wide: 8, long: 168, flare: 1, curl: 10, thick: 9, color: '#1b0f16', seed: 33 }) + [0, 1, 2, 3, 4, 5].map((i) => pearl(98 + Math.sin(i) * 3, -40 + i * 15, 4.4, i % 2 ? '#ff5a7a' : '#fff3d0')).join('') + strands({ n: 6, from: [98, 48], wide: 5, long: 62, flare: 1.4, curl: 6, thick: 6, color: '#ff5a7a', seed: 8 }))}`,
      -5,
    ),
    weapon: at(
      112,
      430,
      `${line('M22 -262C-66 -190 -66 -118 -30 -60C-14 -30 -14 6 -30 36C-66 94 -66 166 22 238', INK, 20)}${line('M22 -262C-66 -190 -66 -118 -30 -60C-14 -30 -14 6 -30 36C-66 94 -66 166 22 238', '#c4283f', 13)}${line('M14 -250C-62 -186 -58 -120 -26 -62', '#ff8a8a', 3)}${gold(`${inked('M-34 -50H-12V26H-34Z', 'url(#gold)', 3.4)}${inked('M6 -284L42 -276L24 -246Z', 'url(#gold)', 3)}${inked('M6 260L42 252L24 222Z', 'url(#gold)', 3)}`)}${line('M26 -262L26 238', '#fff3df', 2.6)}`,
      12,
      1,
    ),
    glow: `${head(eyes({ open: 11, slant: 12, iris: '#ffc0a0', white: '#ffe9e0', lid: 'none' }), -5)}${at(112, 430, edgeGlow('M26 -262V238', '#ff8fae'), 12)}`,
    lids: head(lids('#f3a5a0', { slant: 12 }), -5),
  }),

  'lu-bo': () => ({
    bg: scene({
      sky: ['#1a0a2a', '#6a1f5c', '#120616'],
      disc: '#f05a4a',
      name: '呂布',
      ink: '#ffdff0',
      rays: fan(16, 90, 320, '#2a0a24', 0.28),
      far: `${path('M-10 640V470H30V450H70V470H110V430H160V640ZM522 640V470H482V450H442V470H402V430H352V640Z', '#1a0820')}${path('M96 430L135 396L174 430ZM338 430L377 396L416 430Z', '#2c0f30')}${line('M60 40L90 96L72 104L108 176M452 30L430 92L450 98L414 170', '#ffc2f2', 4, 'opacity="0.8"')}`,
    }),
    back: pennants({ cloth: '#8a1a4a', trim: '#f0b83c', mark: '#ffe0a0' }),
    body:
      throat('#e6b391') +
      armour({ plate: '#b8323f', trim: '#3d1450', robe: '#e9a92e', stone: '#a24be0' }),
    head: head(
      `${mirror(strands({ n: 8, from: [82, -24], wide: 10, long: 176, flare: 1.5, curl: 18, thick: 10, color: '#170f16', seed: 16 }))}
      ${face({
        skin: '#f3c9a6',
        shape: { w: 77, jaw: 48, chin: 110 },
        paint: `${path('M0 -112C-22 -92 -8 -74 -20 -56C-8 -62 -4 -46 0 -28C4 -46 8 -62 20 -56C8 -74 22 -92 0 -112Z', '#8a1a6a')}${socket('#7a1450', { rise: 46, thick: 0.85 })}${mirror(path('M40 46C56 48 72 38 82 22C82 52 66 66 50 68C52 60 48 52 40 46Z', '#d04a5a'))}`,
      })}
      ${brow('#140c12', 'M6 -12C22 -38 50 -48 92 -90C86 -52 56 -28 10 -2Z')}${eyes({ open: 8, slant: 14, iris: '#6a1450' })}${nose('#f3c9a6', { wide: 0.9 })}${mouth('#9c2430', { y: 77, w: 20, full: 6, frown: -2 })}
      ${inked('M-86 -54C-94 -112 -50 -140 0 -144C50 -140 94 -112 86 -54C50 -80 -50 -80 -86 -54Z', '#3d1450', 5)}
      ${gold(headband('url(#gold)', { w: 90, y: -52, h: 26 }))}${pearls(78, -66, 18, 9, '#ff4a6a', 5)}
      ${gold(inked('M-60 -90C-78 -118 -62 -140 -70 -168C-46 -156 -40 -140 -34 -130C-34 -160 -16 -170 -20 -196C-6 -186 -4 -178 0 -168C4 -178 6 -186 20 -196C16 -170 34 -160 34 -130C40 -140 46 -156 70 -168C62 -140 78 -118 60 -90C30 -108 -30 -108 -60 -90Z', 'url(#gold)', 4.4))}
      ${gem(0, -128, 13, '#c04bff')}${mirror(gem(38, -112, 7, '#ff3a5a'))}${mirror(pompom(82, -110, 15, '#ff4a6a') + pompom(102, -74, 12, '#f0b83c'))}`,
      -3,
      302,
    ),
    beard: head(
      `${mirror(at(16, -168, pheasant({ out: 208, up: 150, droop: 70, seed: 4 }), 0, 0.98))}
      ${mirror(line('M88 -50C112 -10 100 36 116 92C122 130 108 160 118 196', INK, 14) + line('M88 -50C112 -10 100 36 116 92C122 130 108 160 118 196', '#d9304a', 9))}`,
      -3,
      302,
    ),
    weapon: at(404, 440, HALBERDS.moon(), 15, 1),
    glow: `${head(eyes({ open: 8, slant: 14, iris: '#ff9cf5', white: '#ffe0fb', lid: 'none' }), -3, 302)}${at(404, 440, edgeGlow('M0 -184V-380M42 -182C70 -210 74 -266 48 -300', '#e35cff'), 15)}`,
    lids: head(lids('#7a1450', { slant: 14 }), -3, 302),
  }),

  'dieu-thuyen': () => ({
    bg: scene({
      sky: ['#1b1440', '#5b4a96', '#140e2e'],
      disc: '#fdf3d6',
      r: 208,
      name: '貂蟬',
      ink: '#f6e8ff',
      far: `${g(
        [
          [120, 160, 26],
          [190, 90, 16],
          [380, 150, 20],
          [350, 330, 30],
          [150, 350, 18],
        ]
          .map(([x, y, r]) => dot(x, y, r, '#e4d3b0'))
          .join(''),
        'opacity="0.55"',
      )}${clouds(
        '#cdbcf2',
        [
          [30, 420, 1.2],
          [410, 440, 1.1, -1],
          [200, 580, 1.3],
        ],
        0.55,
      )}`,
    }),
    back: g(
      `${mirror(`${line('M60 300C170 250 150 150 220 120C262 100 250 60 200 50', INK, 34)}${line('M60 300C170 250 150 150 220 120C262 100 250 60 200 50', '#ef9fc4', 26)}${line('M66 296C172 250 154 154 222 122', '#ffd9ea', 6)}`)}${mirror(strands({ n: 12, from: [62, 220], wide: 26, long: 290, flare: 1.35, curl: 18, thick: 15, color: '#17101c', seed: 24 }))}`,
      `transform="translate(${W / 2} 40)"`,
    ),
    body:
      throat('#f9dccb') +
      robe({
        cloth: '#8f6cc9',
        band: '#d85c92',
        edge: '#ffe2a6',
        lining: '#fff3f0',
        pattern: g(
          [
            [60, 590],
            [450, 590],
            [116, 630],
            [396, 630],
          ]
            .map(([x, y], i) =>
              at(
                x,
                y,
                [0, 72, 144, 216, 288]
                  .map((a) =>
                    at(0, 0, path('M0 0C-14 -10 -13 -28 0 -30C13 -28 14 -10 0 0Z', '#f7c3dc'), a),
                  )
                  .join('') + dot(0, 0, 6, '#ffe2a6'),
                i * 24,
              ),
            )
            .join(''),
        ),
      }),
    head: head(
      `${mirror(inked('M30 -120C40 -190 110 -190 108 -136C106 -96 70 -84 40 -92Z', '#17101c', 5) + line('M50 -116C62 -160 92 -162 94 -136', '#4a3a58', 4))}
      ${inked('M-82 34C-114 -50 -98 -148 0 -154C98 -148 114 -50 82 34Z', '#17101c', 5)}
      ${face({
        skin: '#fff1e8',
        shape: { w: 68, jaw: 35, chin: 104 },
        ears: false,
        paint: `${mirror(path('M8 6C20 -14 44 -20 82 -46C86 -16 82 20 68 42C48 50 32 28 8 6Z', '#f58fb0', 'opacity="0.7" filter="url(#soft)"'))}${[0, 72, 144, 216, 288].map((a) => at(0, -58, path('M0 0C-5 -4 -5 -11 0 -12C5 -11 5 -4 0 0Z', '#e03a72'), a)).join('')}${dot(0, -58, 2.6, '#ffe08a')}`,
      })}
      ${brow('#2c1a2a', 'M13 -24C30 -38 50 -38 72 -40C60 -32 38 -28 16 -18Z')}${eyes({ open: 9, slant: 11, iris: '#4a2446' })}
      ${mirror(line('M66 -5C74 -9 80 -14 83 -21', INK, 3.4))}${nose('#fff1e8', { wide: 0.55 })}${mouth('#d02a58', { y: 74, w: 12.5, full: 8 })}
      ${path('M-74 -50C-62 -84 -10 -82 0 -104C10 -82 62 -84 74 -50C80 -110 40 -126 0 -126C-40 -126 -80 -110 -74 -50Z', '#17101c')}
      ${gold(inked('M-40 -104C-30 -132 -12 -132 0 -158C12 -132 30 -132 40 -104C20 -116 -20 -116 -40 -104Z', 'url(#gold)', 3.6))}${gem(0, -122, 9, '#ff6aa8')}
      ${[
        [-66, -118, 1.15, '#ff8fbc'],
        [70, -112, 1.35, '#ff6aa8'],
        [98, -84, 0.85, '#ffc3dc'],
      ]
        .map(([x, y, s, c]) =>
          at(
            x,
            y,
            `${[0, 60, 120, 180, 240, 300].map((a) => at(0, 0, inked('M0 0C-14 -10 -13 -28 0 -30C13 -28 14 -10 0 0Z', c, 2.4), a)).join('')}${[30, 90, 150, 210, 270, 330].map((a) => at(0, 0, path('M0 0C-8 -6 -8 -17 0 -18C8 -17 8 -6 0 0Z', shade(c, 0.45)), a)).join('')}${dot(0, 0, 5, '#ffe08a')}`,
            10,
            s,
          ),
        )
        .join('')}`,
      5,
    ),
    beard: head(
      `${mirror([0, 1, 2, 3, 4, 5, 6].map((i) => pearl(88 + Math.sin(i * 0.9) * 4, -66 + i * 16, 4.4, i % 2 ? '#ffb3d1' : '#fff6e0')).join('') + strands({ n: 5, from: [90, 44], wide: 5, long: 70, flare: 1.4, curl: 6, thick: 6, color: '#ff8fbc', seed: 8 }) + strands({ n: 5, from: [72, -36], wide: 7, long: 150, flare: 1, curl: 9, thick: 8, color: '#17101c', seed: 41 }))}`,
      5,
    ),
    weapon: at(
      128,
      566,
      `${inked('M-6 20L-124 -70C-96 -160 96 -160 124 -70L6 20Z', '#ffe9f1', 4.4)}${Array.from({ length: 9 }, (_, i) => line(`M0 14L${(-108 + i * 27).toFixed(0)} ${(-84 - 42 * (1 - ((i - 4) / 4) ** 2)).toFixed(0)}`, '#c04a80', 3)).join('')}${line('M-118 -76C-92 -152 92 -152 118 -76', '#d85c92', 9)}${at(-30, -84, [0, 72, 144, 216, 288].map((a) => at(0, 0, path('M0 0C-14 -10 -13 -28 0 -30C13 -28 14 -10 0 0Z', '#ff8fbc'), a)).join('') + dot(0, 0, 5, '#ffe08a'))}${at(40, -80, [0, 72, 144, 216, 288].map((a) => at(0, 0, path('M0 0C-14 -10 -13 -28 0 -30C13 -28 14 -10 0 0Z', '#ff6aa8'), a)).join('') + dot(0, 0, 5, '#ffe08a'), 20, 0.8)}${gold(dot(0, 14, 9, 'url(#gold)', `stroke="${INK}" stroke-width="3"`))}`,
      -16,
      1,
    ),
    glow: `${head(`${eyes({ open: 9, slant: 11, iris: '#ffc6f0', white: '#fff0fb', lid: 'none' })}${dot(0, -58, 12, '#ff8fd0', 'opacity="0.6" filter="url(#soft)"')}`, 5)}${at(128, 566, edgeGlow('M-118 -76C-92 -152 92 -152 118 -76', '#ffa3dc'), -16)}`,
    lids: head(lids('#f8b3c0', { slant: 11 }), 5),
  }),
};
