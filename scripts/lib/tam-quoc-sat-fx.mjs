// The brush marks Tam Quốc Sát's effects are made of, on one sheet of 2048×2048: white ones take a colour in
// the client, whose `client/marks.ts` mirrors MARKS.
import { at, dot, g, inked, line, path, seeded } from './tam-quoc-sat-kit.mjs';

export const FX_SIZE = 2048;
export const MARKS = {
  slash: [0, 0, 1024, 512],
  ring: [1024, 0, 512, 512],
  rays: [1536, 0, 512, 512],
  bagua: [0, 512, 512, 512],
  crack: [512, 512, 512, 512],
  smoke: [1024, 512, 256, 256],
  puff: [1280, 512, 256, 256],
  splat: [1024, 768, 256, 256],
  drops: [1280, 768, 256, 256],
  flame: [1536, 512, 256, 512],
  blaze: [1792, 512, 256, 512],
  stroke: [0, 1024, 1024, 256],
  bolt: [1024, 1024, 1024, 256],
  curtain: [0, 1280, 512, 768],
  band: [512, 1280, 1024, 384],
  gust: [512, 1664, 1024, 384],
  petal: [1536, 1280, 128, 128],
  spark: [1664, 1280, 128, 128],
  glow: [1792, 1280, 128, 128],
  shard: [1920, 1280, 128, 128],
  star: [1536, 1408, 128, 128],
  grain: [1664, 1408, 128, 128],
  dust: [1792, 1408, 128, 128],
  leaf: [1920, 1408, 128, 128],
  seal: [1536, 1536, 512, 512],
};

const FILTERS = `<defs>
  <filter id="dry" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.012 0.05" numOctaves="3" seed="3" result="w"/>
    <feDisplacementMap in="SourceGraphic" in2="w" scale="26" xChannelSelector="R" yChannelSelector="G" result="d"/>
    <feTurbulence type="fractalNoise" baseFrequency="0.0045 0.16" numOctaves="3" seed="9" result="n"/>
    <feColorMatrix in="n" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 5.2 0 0 -1.75" result="s"/>
    <feComposite in="d" in2="s" operator="in"/>
  </filter>
  <filter id="wet" x="-10%" y="-10%" width="120%" height="120%">
    <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="4" seed="12" result="w"/>
    <feDisplacementMap in="SourceGraphic" in2="w" scale="46" xChannelSelector="R" yChannelSelector="G"/>
  </filter>
  <filter id="cloud" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.013" numOctaves="5" seed="21" result="w"/>
    <feDisplacementMap in="SourceGraphic" in2="w" scale="70" xChannelSelector="R" yChannelSelector="G" result="d"/>
    <feGaussianBlur in="d" stdDeviation="3"/>
  </filter>
  <radialGradient id="ball"><stop offset="0" stop-color="#fff"/><stop offset="0.25" stop-color="#fff" stop-opacity="0.72"/><stop offset="0.6" stop-color="#fff" stop-opacity="0.2"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <radialGradient id="mist"><stop offset="0" stop-color="#fff" stop-opacity="0.95"/><stop offset="0.6" stop-color="#fff" stop-opacity="0.55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <linearGradient id="rise" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff"/><stop offset="0.55" stop-color="#fff" stop-opacity="0.85"/><stop offset="1" stop-color="#fff" stop-opacity="0.15"/></linearGradient>
</defs>`;

const splat = (seed, n, far) => {
  const rnd = seeded(seed);
  return g(
    `${dot(128, 128, 44, '#fff')}${Array.from({ length: n }, () => {
      const a = rnd() * 6.283;
      const r = 30 + rnd() * far;
      const size = Math.max(2, (rnd() * 17 * (far + 34 - r)) / far);
      const x = 128 + Math.cos(a) * r;
      const y = 128 + Math.sin(a) * r;
      return `${line(`M${(128 + Math.cos(a) * 24).toFixed(0)} ${(128 + Math.sin(a) * 24).toFixed(0)}L${x.toFixed(0)} ${y.toFixed(0)}`, '#fff', size * 0.6)}${dot(x, y, size, '#fff')}`;
    }).join('')}`,
  );
};

/** A brush stroke hair by hair: `on(t, s)` is where the hair at `s` (0 to 1 across the brush) is at `t`. */
const hairs = (on, n, width, seed) => {
  const rnd = seeded(seed);
  return Array.from({ length: n }, (_, i) => {
    const s = i / (n - 1);
    const edge = Math.abs(s - 0.45) * 2;
    let t = rnd() * 0.05 * (1 + edge);
    let out = '';
    // Towards its edges and its end the brush runs dry and its hairs leave gaps.
    while (t < 1) {
      const end = Math.min(1 - rnd() * 0.12 * edge, t + 0.25 + rnd() * (1.3 - edge));
      let d = '';
      for (let k = 0; k <= 16; k++) {
        const [x, y] = on(t + ((end - t) * k) / 16, s);
        d += `${k ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
      }
      if (end > t)
        out += line(
          d,
          '#fff',
          width * (0.5 + rnd() * 0.8),
          `opacity="${(0.6 + rnd() * 0.4).toFixed(2)}"`,
        );
      t = end + 0.02 + rnd() * 0.08 * (edge + t);
    }
    return out;
  }).join('');
};
const curve = (P) => (t) => {
  const u = 1 - t;
  return [0, 1].map(
    (k) => u ** 3 * P[0][k] + 3 * u * u * t * P[1][k] + 3 * u * t * t * P[2][k] + t ** 3 * P[3][k],
  );
};
const between = (a, b) => (t, s) => {
  const [p, q] = [a(t), b(t)];
  return [p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s];
};

const cracks = () => {
  const rnd = seeded(17);
  const out = [];
  const grow = (x, y, a, long, w, depth) => {
    let d = `M${x.toFixed(0)} ${y.toFixed(0)}`;
    for (let i = 0; i < long; i++) {
      a += (rnd() - 0.5) * 0.9;
      const step = 16 + rnd() * 22;
      x += Math.cos(a) * step;
      y += Math.sin(a) * step;
      d += `L${x.toFixed(0)} ${y.toFixed(0)}`;
      if (depth && rnd() < 0.42)
        grow(
          x,
          y,
          a + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.6),
          long * 0.45,
          w * 0.55,
          depth - 1,
        );
    }
    out.push(line(d, '#fff', w));
  };
  for (let i = 0; i < 9; i++) grow(256, 256, (i / 9) * 6.283 + rnd() * 0.4, 9, 7, 2);
  return out.join('');
};

const bolt = () => {
  const rnd = seeded(5);
  const run = (x0, y0, x1, y1, w, n) => {
    let d = `M${x0} ${y0}`;
    for (let i = 1; i < n; i++)
      d += `L${(x0 + ((x1 - x0) * i) / n + (rnd() - 0.5) * 34).toFixed(0)} ${(y0 + ((y1 - y0) * i) / n + (rnd() - 0.5) * 96).toFixed(0)}`;
    d += `L${x1} ${y1}`;
    return line(d, '#fff', w * 3.2, 'opacity="0.22" filter="url(#soft)"') + line(d, '#fff', w);
  };
  return `${run(14, 128, 1010, 128, 10, 17)}${run(230, 120, 520, 34, 4, 6)}${run(430, 140, 760, 226, 4.4, 7)}${run(690, 116, 930, 44, 3.6, 5)}`;
};

const flame = (seed) => {
  const rnd = seeded(seed);
  const tongue = (x, w, h, o) =>
    path(
      `M${x - w} 506C${x - w * 1.4} ${506 - h * 0.35} ${x - w * 0.2} ${506 - h * 0.5} ${x - w * 0.35} ${506 - h * 0.74}C${x - w * 0.3} ${506 - h * 0.9} ${x} ${506 - h * 0.95} ${x + w * 0.25} ${506 - h}C${x + w * 0.15} ${506 - h * 0.8} ${x + w * 0.9} ${506 - h * 0.66} ${x + w * 0.8} ${506 - h * 0.45}C${x + w * 1.3} ${506 - h * 0.3} ${x + w * 1.1} ${506 - h * 0.1} ${x + w} 506Z`,
      'url(#rise)',
      `opacity="${o}"`,
    );
  return `${tongue(128, 82, 470, 0.8)}${tongue(74 + rnd() * 20, 44, 300, 0.7)}${tongue(178 - rnd() * 20, 46, 330, 0.7)}${tongue(128, 44, 300, 1)}`;
};

const DRAW = {
  slash: () =>
    hairs(
      between(
        curve([
          [24, 440],
          [170, 90],
          [620, 10],
          [1010, 84],
        ]),
        curve([
          [150, 486],
          [330, 250],
          [660, 110],
          [1010, 92],
        ]),
      ),
      58,
      5.2,
      3,
    ),
  ring: () =>
    hairs(
      (t, s) => {
        const a = -1.35 + t * 5.95;
        const r = 178 + s * 52 * (0.45 + 0.55 * Math.sin(Math.min(1, t * 1.15) * 3.0));
        return [256 + Math.cos(a) * r, 256 + Math.sin(a) * r];
      },
      22,
      3.6,
      6,
    ),
  rays: () =>
    Array.from({ length: 26 }, (_, i) => {
      const rnd = seeded(i + 3);
      const a = (i / 26) * 6.283;
      const w = 0.035 + rnd() * 0.05;
      const r = 190 + rnd() * 62;
      return path(
        `M256 256L${(256 + Math.cos(a - w) * r).toFixed(0)} ${(256 + Math.sin(a - w) * r).toFixed(0)}L${(256 + Math.cos(a + w) * r).toFixed(0)} ${(256 + Math.sin(a + w) * r).toFixed(0)}Z`,
        '#fff',
        `opacity="${(0.45 + rnd() * 0.5).toFixed(2)}"`,
      );
    }).join(''),
  bagua: () => {
    const bars = [7, 5, 2, 1, 0, 3, 4, 6];
    return `${dot(256, 256, 236, 'none', 'stroke="#fff" stroke-width="7"')}${dot(256, 256, 146, 'none', 'stroke="#fff" stroke-width="5"')}${dot(256, 256, 248, 'none', 'stroke="#fff" stroke-width="2"')}
      ${bars
        .map((b, i) =>
          at(
            256 + Math.cos((i / 8) * 6.2832) * 190,
            256 + Math.sin((i / 8) * 6.2832) * 190,
            [4, 2, 1]
              .map((bit, k) =>
                b & bit
                  ? `<rect x="-40" y="${-26 + k * 20}" width="80" height="12" fill="#fff"/>`
                  : `<rect x="-40" y="${-26 + k * 20}" width="33" height="12" fill="#fff"/><rect x="7" y="${-26 + k * 20}" width="33" height="12" fill="#fff"/>`,
              )
              .join(''),
            i * 45 + 90,
          ),
        )
        .join('')}
      ${path('M256 140a116 116 0 0 1 0 232a58 58 0 0 1 0 -116a58 58 0 0 0 0 -116Z', '#fff')}${dot(256, 256, 116, 'none', 'stroke="#fff" stroke-width="6"')}${dot(256, 314, 15, '#000', 'opacity="0"')}${dot(256, 198, 15, '#fff')}`;
  },
  crack: cracks,
  smoke: () => g(dot(120, 124, 72, 'url(#mist)'), 'filter="url(#cloud)"'),
  puff: () =>
    g(
      dot(98, 134, 50, 'url(#mist)') +
        dot(142, 112, 54, 'url(#mist)') +
        dot(124, 154, 42, 'url(#mist)'),
      'filter="url(#cloud)"',
    ),
  splat: () => g(splat(4, 26, 84), 'filter="url(#wet)"'),
  drops: () => g(splat(11, 40, 96), ''),
  flame: () => g(flame(2), 'filter="url(#wet)"'),
  blaze: () => g(flame(8), 'filter="url(#wet)"'),
  stroke: () =>
    g(
      path('M10 128C120 66 780 82 1014 122C800 160 160 196 10 128Z', '#fff'),
      'filter="url(#dry)"',
    ) + path('M40 130C240 108 700 110 990 124C700 142 240 150 40 130Z', '#fff', 'opacity="0.8"'),
  bolt,
  curtain: () => `
    <linearGradient id="fold" x1="0" y1="0" x2="${512 / 6 / 512}" y2="0" spreadMethod="repeat"><stop offset="0" stop-color="#5c0c12"/><stop offset="0.35" stop-color="#c2262a"/><stop offset="0.55" stop-color="#e2483a"/><stop offset="1" stop-color="#5c0c12"/></linearGradient>
    <rect width="512" height="768" fill="url(#fold)"/>
    ${Array.from({ length: 7 }, (_, r) => Array.from({ length: 4 }, (_, c) => at(70 + c * 128 + (r % 2) * 64, 80 + r * 96, line('M-22 6C-18 -12 -2 -14 0 0C2 -14 18 -12 22 6M-10 14C-4 6 4 6 10 14', '#f0b84a', 4, 'opacity="0.55"'))).join('')).join('')}
    <rect y="700" width="512" height="44" fill="#d99a2a"/><rect y="700" width="512" height="8" fill="#f8dc8c"/><rect y="736" width="512" height="8" fill="#8a5212"/>
    ${Array.from({ length: 32 }, (_, i) => line(`M${8 + i * 16} 744V766`, i % 2 ? '#e9b34a' : '#b97c22', 9)).join('')}
    <rect width="512" height="768" fill="url(#fall)" opacity="0.4"/>`,
  band: () =>
    g(
      path(
        'M6 210C80 60 300 30 540 44C760 40 960 50 1018 130C1010 240 940 330 700 338C460 356 150 350 60 316C20 296 0 260 6 210Z',
        '#fff',
      ),
      'filter="url(#dry)"',
    ) +
    path(
      'M70 200C240 90 780 80 960 150C900 280 300 300 90 280Z',
      '#fff',
      'opacity="0.92" filter="url(#wet)"',
    ),
  gust: () =>
    [
      [
        [
          [14, 260],
          [260, 130],
          [640, 150],
          [1004, 50],
        ],
        34,
      ],
      [
        [
          [60, 330],
          [340, 230],
          [700, 270],
          [970, 190],
        ],
        24,
      ],
      [
        [
          [200, 130],
          [420, 60],
          [700, 80],
          [870, 16],
        ],
        14,
      ],
      [
        [
          [360, 366],
          [560, 310],
          [800, 330],
          [990, 296],
        ],
        12,
      ],
    ]
      .map(([P, wide], i) =>
        hairs(
          (t, s) => {
            const [x, y] = curve(P)(t);
            return [x, y + (s - 0.5) * wide * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.05))];
          },
          9,
          3.4,
          i + 2,
        ),
      )
      .join(''),
  petal: () =>
    inked('M64 116C22 88 20 34 64 10C70 24 76 28 84 18C112 46 104 92 64 116Z', '#ff9db5', 3) +
    path('M64 108C40 86 38 48 62 24C56 54 60 84 64 108Z', '#ffe0e8'),
  spark: () =>
    path('M64 4C68 52 76 60 124 64C76 68 68 76 64 124C60 76 52 68 4 64C52 60 60 52 64 4Z', '#fff') +
    dot(64, 64, 34, 'url(#ball)'),
  glow: () => dot(64, 64, 64, 'url(#ball)'),
  shard: () =>
    path('M20 30L74 10L112 56L78 116L34 92Z', '#fff') +
    path('M20 30L74 10L62 62L34 92Z', '#fff', 'opacity="0.5"'),
  star: () => path('M64 6L76 48L120 50L84 76L98 118L64 92L30 118L44 76L8 50L52 48Z', '#fff'),
  grain: () =>
    inked('M64 112C36 90 36 44 64 14C92 44 92 90 64 112Z', '#f2bd45', 4) +
    line('M64 28V96', '#a86d1c', 4) +
    path('M52 40C44 60 46 80 54 92C52 74 52 56 52 40Z', '#fff3c4'),
  dust: () =>
    Array.from({ length: 22 }, (_, i) => {
      const r = seeded(i + 40);
      return dot(14 + r() * 100, 14 + r() * 100, 2 + r() * 7, '#fff');
    }).join(''),
  leaf: () =>
    inked('M14 104C14 48 58 14 114 14C112 72 74 112 14 104Z', '#7fbf6a', 4) +
    line('M18 100C48 74 76 48 104 24', '#2c6a35', 4),
  seal: () =>
    g(
      `${path('M36 40H476V472H36ZM66 70V442H446V70Z', '#fff', 'fill-rule="evenodd"')}`,
      'filter="url(#wet)"',
    ),
};

export const markSvg = (name) => `${FILTERS}${DRAW[name]()}`;
