/**
 * The pictures, drawn as SVG symbols: the gems (each with a shape of its own, so that they differ
 * without their colour), gold and the fifteen kinds of jewel. A symbol takes its gem's five tones
 * from the CSS variables `--a` (lightest) to `--e` of whatever shows it.
 */

type Point = readonly [number, number];

const at = ([x, y]: Point) => `${x.toFixed(1)},${y.toFixed(1)}`;
const poly = (points: readonly Point[], fill: string) =>
  `<polygon points="${points.map(at).join(' ')}" fill="${fill}"/>`;

/** A regular shape around (x, y), its first corner at `turn` degrees. */
const ring = (x: number, y: number, r: number, n: number, turn = -90): Point[] =>
  Array.from({ length: n }, (_, i) => {
    const a = ((turn + (360 * i) / n) * Math.PI) / 180;
    return [x + r * Math.cos(a), y + r * Math.sin(a)];
  });

const TONES = ['var(--e)', 'var(--d)', 'var(--c)', 'var(--b)', 'var(--a)'];

/** A cut stone with these corners, lit from the upper left. */
function cut(corners: readonly Point[], table = 0.56): string {
  const n = corners.length;
  const x = corners.reduce((s, p) => s + p[0], 0) / n;
  const y = corners.reduce((s, p) => s + p[1], 0) / n;
  const inner = corners.map((p): Point => [x + (p[0] - x) * table, y + (p[1] - y) * table]);
  const sides = corners.map((p, i) => {
    const q = corners[(i + 1) % n] as Point;
    const [mx, my] = [(p[0] + q[0]) / 2 - x, (p[1] + q[1]) / 2 - y];
    const light = (-0.55 * mx - 0.83 * my) / (Math.hypot(mx, my) || 1);
    const tone = TONES[Math.min(4, Math.max(0, Math.round(1.9 + light * 2.1)))] as string;
    return poly([p, q, inner[(i + 1) % n] as Point, inner[i] as Point], tone);
  });
  const half = inner.slice(0, Math.ceil(n / 2) + 1);
  return `${poly(corners, 'var(--d)')}${sides.join('')}${poly(inner, 'var(--c)')}<g opacity=".5">${poly(
    [inner[n - 1] as Point, ...half.slice(0, 2)],
    'var(--b)',
  )}</g>`;
}

const stone = (x: number, y: number, r: number) => cut(ring(x, y, r, 8, -112.5));
const gemDrop = (x: number, y: number, r: number): Point[] => [
  [x, y - r * 1.25],
  [x + r * 0.66, y - r * 0.2],
  [x + r * 0.78, y + r * 0.4],
  [x + r * 0.4, y + r * 0.92],
  [x - r * 0.4, y + r * 0.92],
  [x - r * 0.78, y + r * 0.4],
  [x - r * 0.66, y - r * 0.2],
];

/** The gems, then gold: 40 units wide. */
const GEM_ART = [
  cut(ring(20, 20, 18, 6)),
  cut(gemDrop(20, 21.5, 16.5)),
  cut([
    [20, 1.5],
    [36, 20],
    [20, 38.5],
    [4, 20],
  ]),
  cut([
    [8, 5],
    [32, 5],
    [38, 14],
    [20, 37],
    [2, 14],
  ]),
  cut([
    [11, 3],
    [29, 3],
    [37, 11],
    [37, 29],
    [29, 37],
    [11, 37],
    [3, 29],
    [3, 11],
  ]),
  `<circle cx="20" cy="20" r="18" fill="var(--d)"/><circle cx="20" cy="19" r="17" fill="var(--b)"/><circle cx="20" cy="20" r="14" fill="var(--c)"/><path d="M8 14a14 14 0 0 1 20-6L12 29A14 14 0 0 1 8 14Z" fill="var(--b)" opacity=".6"/>`,
];

const GOLD = 'url(#metal)';
const wire = (d: string, width = 3) =>
  `<path d="${d}" fill="none" stroke="#6d430c" stroke-width="${width + 1.4}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${GOLD}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const bead = (x: number, y: number, r: number) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${GOLD}" stroke="#6d430c" stroke-width=".8"/>`;
const plate = (d: string) =>
  `<path d="${d}" fill="${GOLD}" stroke="#6d430c" stroke-width="1" stroke-linejoin="round"/>`;

function necklace() {
  const beads = Array.from({ length: 11 }, (_, i) => {
    const a = ((200 - i * 22) * Math.PI) / 180;
    return [32 + 25 * Math.cos(a), 24 + 25 * Math.sin(a) * 1.05] as const;
  });
  return `${wire(`M${beads.map(at).join('L')}`, 1.4)}${beads
    .map(([x, y], i) => (i === 5 ? '' : i % 2 ? bead(x, y, 2.4) : stone(x, y, 4.6)))
    .join('')}${stone(32, 51, 10)}`;
}

function fan() {
  const ribs = 9;
  const spot = (i: number, r: number): Point => {
    const a = ((198 + (144 * i) / ribs) * Math.PI) / 180;
    return [32 + r * Math.cos(a), 54 + r * Math.sin(a)];
  };
  const leaves = Array.from({ length: ribs }, (_, i) =>
    poly(
      [spot(i, 18), spot(i, 45), spot(i + 0.5, 47), spot(i + 1, 45), spot(i + 1, 18)],
      TONES[i % 2 ? 1 : 2] as string,
    ),
  );
  const trim = Array.from({ length: ribs }, (_, i) =>
    poly([spot(i, 38), spot(i, 41), spot(i + 1, 41), spot(i + 1, 38)], 'var(--a)'),
  );
  const sticks = Array.from({ length: ribs + 1 }, (_, i) =>
    wire(`M32,54L${at(spot(i, i % ribs ? 20 : 45))}`, i % ribs ? 1 : 2),
  );
  return `${leaves.join('')}<g opacity=".75">${trim.join('')}</g>${sticks.join('')}${bead(32, 54, 3.4)}`;
}

function comb() {
  const teeth = Array.from({ length: 11 }, (_, i) =>
    poly(
      [
        [10.4 + i * 4, 34],
        [13 + i * 4, 34],
        [12.6 + i * 4, 55 - Math.abs(i - 5) * 0.7],
        [10.8 + i * 4, 55 - Math.abs(i - 5) * 0.7],
      ],
      'var(--c)',
    ),
  );
  return `${teeth.join('')}<path d="M7 36C7 18 18 9 32 9s25 9 25 27Z" fill="var(--d)"/><path d="M11 33C12 19 21 13 32 13s20 6 21 20Z" fill="var(--c)"/><path d="M13 30C15 19 22 15 31 15c-8 3-13 8-14 15Z" fill="var(--b)"/>${wire('M7 36C7 18 18 9 32 9s25 9 25 27Z', 2)}${stone(32, 24, 6.5)}${bead(20, 28, 2.2)}${bead(44, 28, 2.2)}`;
}

const wing = (side: 1 | -1) => {
  const x = (n: number) => 32 + side * n;
  return `${cut(
    [
      [x(3), 31],
      [x(8), 15],
      [x(20), 9],
      [x(27), 17],
      [x(23), 30],
      [x(10), 35],
    ],
    0.6,
  )}${cut(
    [
      [x(3), 34],
      [x(14), 35],
      [x(21), 42],
      [x(17), 52],
      [x(8), 50],
    ],
    0.55,
  )}`;
};

const petal = (x: number, turn: number, tone: string, tall = 30) =>
  `<path transform="rotate(${turn} 32 48)" d="M${x} 48C${x - 9} ${48 - tall * 0.45} ${x - 5} ${48 - tall * 0.8} ${x} ${48 - tall}C${x + 5} ${48 - tall * 0.8} ${x + 9} ${48 - tall * 0.45} ${x} 48Z" fill="${tone}" stroke="var(--e)" stroke-width=".7"/>`;

/** The kinds of jewel in the order of `KINDS`: 64 units wide. */
const JEWEL_ART = [
  // Nhẫn
  `${wire('M32 27a15.5 15.5 0 1 0 .1 0Z', 4.6)}${plate('M23 28L41 28L37 33L27 33Z')}${stone(32, 18, 12)}`,
  // Hoa tai
  [19, 45]
    .map(
      (x) =>
        `${wire(`M${x} 18c-5-9 7-12 6-4`, 1.8)}${stone(x, 24, 5.5)}${bead(x, 32, 2)}${cut(gemDrop(x, 45, 10.5))}`,
    )
    .join(''),
  // Khuy áo
  `${ring(32, 32, 16, 8, 0)
    .map(([x, y]) => bead(Number(x.toFixed(1)), Number(y.toFixed(1)), 7.5))
    .join('')}${plate('M32 13a19 19 0 1 0 .1 0Z')}${ring(32, 32, 16.4, 12)
    .map(
      ([x, y]) =>
        `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.1" fill="#6d430c" opacity=".55"/>`,
    )
    .join('')}${stone(32, 32, 12.5)}`,
  // Vòng tay
  `<g fill="none"><ellipse cx="32" cy="33" rx="22" ry="20" stroke="var(--e)" stroke-width="11"/><ellipse cx="32" cy="33" rx="22" ry="20" stroke="var(--c)" stroke-width="9"/><path d="M12 30A21 19 0 0 1 36 12" stroke="var(--b)" stroke-width="4" stroke-linecap="round"/><path d="M16 23A20 18 0 0 1 26 14.6" stroke="var(--a)" stroke-width="2" stroke-linecap="round"/><path d="M52 37A20 18 0 0 1 36 52" stroke="var(--d)" stroke-width="4" stroke-linecap="round"/></g>${plate('M5 28h11v10h-11Z')}${plate('M48 28h11v10h-11Z')}`,
  // Trâm cài
  `${wire('M12 56L43 21', 2.8)}${wire('M43 26v13M50 24v18', 1)}${stone(43, 42, 4)}${stone(50, 45, 4)}${ring(
    44,
    19,
    9.5,
    5,
  )
    .map(([x, y]) => stone(x, y, 6.6))
    .join('')}${bead(44, 19, 4)}`,
  // Mặt dây
  `${wire('M9 6C13 20 22 25 32 27C42 25 51 20 55 6', 1.8)}${bead(32, 27, 3)}${plate('M32 27L48 39L44 55L32 61L20 55L16 39Z')}${cut(ring(32, 44, 12.5, 6))}`,
  // Kẹp tóc
  `${wing(-1)}${wing(1)}${wire('M31 20C29 14 25 12 23 13M33 20C35 14 39 12 41 13', 1)}${plate('M32 18c4 5 3 24 0 34c-3-10-4-29 0-34Z')}`,
  necklace(),
  comb(),
  fan(),
  // Gương
  `${plate('M28 41h8l-1 8 2 9a5 3 0 0 1-10 0l2-9Z')}${plate('M32 3a20 20 0 1 0 .1 0Z')}<circle cx="32" cy="23" r="13.5" fill="#dff1f5"/><path d="M21 27L35 12a13 13 0 0 1 6 2L22 32Z" fill="#fff" opacity=".85"/><circle cx="32" cy="23" r="13.5" fill="none" stroke="var(--c)" stroke-width="2.6"/>${ring(
    32,
    23,
    17.6,
    8,
  )
    .map(([x, y]) => stone(x, y, 3))
    .join('')}${stone(32, 47, 3.4)}`,
  // Tráp
  `<path d="M8 30h48v24H8Z" fill="var(--d)"/><path d="M8 30h48v7H8Z" fill="var(--e)"/><path d="M8 30C8 17 16 12 32 12s24 5 24 18Z" fill="var(--c)"/><path d="M12 27C13 18 19 15 29 14.6C22 18 19 22 18.6 27Z" fill="var(--b)"/>${wire('M8 30C8 17 16 12 32 12s24 5 24 18ZM8 30v24h48V30M20 14.6v39M44 14.6v39', 2)}${plate('M25 25h14v12l-7 5l-7-5Z')}${stone(32, 32, 5)}${bead(11, 56, 2.6)}${bead(53, 56, 2.6)}`,
  // Đèn sen
  `<path d="M32 4c6 7 6 12 0 17c-6-5-6-10 0-17Z" fill="#ffb53d"/><path d="M32 10c3 4 3 7 0 10c-3-3-3-6 0-10Z" fill="#fff3c0"/>${petal(32, -62, 'var(--d)', 30)}${petal(32, 62, 'var(--d)', 30)}${petal(32, -38, 'var(--c)', 33)}${petal(32, 38, 'var(--c)', 33)}${petal(32, -16, 'var(--b)', 30)}${petal(32, 16, 'var(--b)', 30)}${petal(32, 0, 'var(--a)', 24)}${plate('M15 47h34l-6 7h-22Z')}${plate('M23 54h18l5 6H18Z')}`,
  // Bảo ấn
  `<path d="M12 36L20 29H50L54 34V56L48 60H12Z" fill="var(--e)"/><path d="M12 36L20 29H54L48 36Z" fill="var(--b)"/><path d="M48 36L54 29V55L48 60Z" fill="var(--d)"/><path d="M12 36H48V60H12Z" fill="var(--c)"/>${wire('M17 41h26v14H17ZM22 55v-9h16v9M27 46v5h6v-5', 1.5)}${plate('M20 31c-2-8 2-12 8-13c-1-6 3-10 9-10c5 0 9 3 9 8c4 0 5 4 2 6c2 3 2 6 1 9Z')}<circle cx="39" cy="14" r="1.7" fill="#5a2c08"/><path d="M24 24c4-3 9-3 13 0M42 20c2 1 4 1 5 0" fill="none" stroke="#6d430c" stroke-width="1.3" stroke-linecap="round"/>`,
  // Vương miện
  `${plate('M8 48L5 20L18 32L32 9L46 32L59 20L56 48Z')}<path d="M12 44L10 29L19 37L32 18L45 37L54 29L52 44Z" fill="var(--e)" opacity=".75"/>${plate('M8 47h48v9H8Z')}${stone(32, 34, 8)}${stone(18.5, 41, 4)}${stone(45.5, 41, 4)}${stone(32, 9, 4.6)}${stone(5.5, 19, 3.6)}${stone(58.5, 19, 3.6)}${[16, 24, 32, 40, 48].map((x) => stone(x, 51.5, 2.9)).join('')}`,
];

const symbol = (id: string, size: number, body: string) =>
  `<symbol id="${id}" viewBox="0 0 ${size} ${size}">${body}</symbol>`;

/** Puts the symbols on the page; `gemSvg` and `jewelSvg` show them. */
export function installArt() {
  const holder = document.createElement('div');
  holder.className = 'symbols';
  holder.innerHTML = `<svg aria-hidden="true"><defs><linearGradient id="metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset=".45" stop-color="#eebb45"/><stop offset="1" stop-color="#a8690f"/></linearGradient></defs>${GEM_ART.map((art, g) => symbol(`gem-${g}`, 40, art)).join('')}${JEWEL_ART.map((art, k) => symbol(`jewel-${k}`, 64, art)).join('')}</svg>`;
  document.body.prepend(holder);
}

/** A gem, or gold (5). */
export const gemSvg = (gem: number) =>
  `<svg class="gem g${gem}" viewBox="0 0 40 40" aria-hidden="true"><use href="#gem-${gem}"/></svg>`;
/** A gem with a number on it. */
export const pip = (gem: number, n: number | string, look = '') =>
  `<span class="pip ${look}">${gemSvg(gem)}<b>${n}</b></span>`;
export const jewelSvg = (kind: number, gem: number) =>
  `<svg class="jewel g${gem}" viewBox="0 0 64 64" aria-hidden="true"><use href="#jewel-${kind}"/></svg>`;
