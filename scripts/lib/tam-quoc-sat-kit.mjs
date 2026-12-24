// The brushes of Tam Quốc Sát's paintings: parts of a tuồng actor (painted face, beard, headdress, flags,
// armour, weapons) as SVG, in a 512×640 picture. A face is drawn around (0, 0), between the eyes a little
// below it; `mirror` draws a half twice.

export const W = 512;
export const H = 640;
export const INK = '#1b0f0d';

/** Repeatable randomness, so that painting again gives the same picture. */
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const r1 = (n) => Math.round(n * 10) / 10;

export const path = (d, fill = 'none', more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
export const line = (d, stroke = INK, width = 3, more = '') =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
export const inked = (d, fill, width = 3.5, more = '') =>
  `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round" ${more}/>`;
export const dot = (x, y, r, fill, more = '') =>
  `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${fill}" ${more}/>`;
export const g = (inside, more = '') => `<g ${more}>${inside}</g>`;
export const at = (x, y, inside, turn = 0, size = 1, sx = 1) =>
  `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${turn}) scale(${size * sx} ${size})">${inside}</g>`;
export const mirror = (inside) => inside + g(inside, 'transform="scale(-1 1)"');

/** Lightens (+) or darkens (−) a `#rrggbb`. */
export function shade(hex, by) {
  const n = Number.parseInt(hex.slice(1), 16);
  const to = by > 0 ? 255 : 0;
  const k = Math.abs(by);
  const mix = (c) => Math.round(c + (to - c) * k);
  const v = (mix(n >> 16) << 16) | (mix((n >> 8) & 255) << 8) | mix(n & 255);
  return `#${v.toString(16).padStart(6, '0')}`;
}

/** Gradients, metal and the unsteady hand of a brush, for every picture. */
export const DEFS = `<defs>
  <filter id="brush" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" result="n"/>
    <feDisplacementMap in="SourceGraphic" in2="n" scale="3.4" xChannelSelector="R" yChannelSelector="G"/>
  </filter>
  <filter id="metal" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
    <feGaussianBlur in="SourceAlpha" stdDeviation="2.2" result="b"/>
    <feSpecularLighting in="b" surfaceScale="4.5" specularConstant="1.05" specularExponent="17" lighting-color="#fff3cf" result="s">
      <feDistantLight azimuth="235" elevation="42"/>
    </feSpecularLighting>
    <feComposite in="s" in2="SourceAlpha" operator="in" result="lit"/>
    <feComposite in="SourceGraphic" in2="lit" operator="arithmetic" k1="0" k2="1" k3="0.85" k4="0"/>
  </filter>
  <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7"/></filter>
  <filter id="softer" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="18"/></filter>
  <filter id="cast" x="-20%" y="-20%" width="140%" height="140%">
    <feDropShadow dx="0" dy="9" stdDeviation="8" flood-color="#0a0304" flood-opacity="0.6"/>
  </filter>
  <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#f8dc8c"/><stop offset="0.45" stop-color="#d79a2e"/><stop offset="1" stop-color="#8a5212"/>
  </linearGradient>
  <linearGradient id="silver" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ffffff"/><stop offset="0.5" stop-color="#b9c6d6"/><stop offset="1" stop-color="#5f7088"/>
  </linearGradient>
  <linearGradient id="steel" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#eef4f7"/><stop offset="0.48" stop-color="#a8b7c2"/><stop offset="0.52" stop-color="#6e7f8d"/><stop offset="1" stop-color="#d5dfe6"/>
  </linearGradient>
  <linearGradient id="wood" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#8e3a1f"/><stop offset="0.5" stop-color="#c96a35"/><stop offset="1" stop-color="#541c10"/>
  </linearGradient>
  <radialGradient id="faceLight" cx="0.42" cy="0.3" r="0.75">
    <stop offset="0" stop-color="#fff" stop-opacity="0.34"/><stop offset="0.45" stop-color="#fff" stop-opacity="0"/>
    <stop offset="0.75" stop-color="#20060a" stop-opacity="0.1"/><stop offset="1" stop-color="#20060a" stop-opacity="0.6"/>
  </radialGradient>
  <linearGradient id="fall" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#100406" stop-opacity="0"/><stop offset="1" stop-color="#100406" stop-opacity="0.78"/>
  </linearGradient>
  <linearGradient id="neck" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#100406" stop-opacity="0.75"/><stop offset="1" stop-color="#100406" stop-opacity="0"/>
  </linearGradient>
</defs>`;

export const gold = (inside) => g(inside, 'filter="url(#metal)"');

// ---------------------------------------------------------------------------------------- The face

/** The outline of a face: half width at the cheeks, at the jaw, and where the chin is. */
export const faceShape = ({ w = 80, jaw = 52, chin = 112 } = {}) =>
  `M${-w} -62C${-w - 5} -8 ${-w + 1} 36 ${-jaw} 76C${-jaw + 13} 99 -20 ${chin} 0 ${chin}C20 ${chin} ${jaw - 13} 99 ${jaw} 76C${w - 1} 36 ${w + 5} -8 ${w} -62C${w - 6} -112 ${-w + 6} -112 ${-w} -62Z`;

let ids = 0;
/** A face: its skin, the colours painted on it (clipped to its outline) and the light. */
export function face({ skin, shape = {}, paint = '', ears = true, lines = '' }) {
  const d = faceShape(shape);
  const id = `face${++ids}`;
  const w = shape.w ?? 80;
  const ear = inked(
    `M${w - 2} -14C${w + 20} -26 ${w + 22} 4 ${w + 12} 24C${w + 8} 38 ${w - 2} 36 ${w - 5} 26Z`,
    shade(skin, -0.14),
  );
  return `<clipPath id="${id}"><path d="${d}"/></clipPath>${ears ? mirror(ear) : ''}${path(d, skin)}
    ${g(paint, `clip-path="url(#${id})"`)}${path(d, 'url(#faceLight)')}${lines}${line(d, INK, 5)}`;
}

/** The black around an eye that sweeps up to the temple, the mark of a tuồng warrior. */
export const socket = (fill, { rise = 34, thick = 1 } = {}) =>
  mirror(
    path(
      `M9 14C18 ${-8 * thick} 36 ${-16 * thick} 54 ${-14 * thick}C68 ${-18 - rise * 0.3} 80 ${-14 - rise} 92 ${-26 - rise}C92 ${-8 - rise * 0.4} 86 8 70 ${16 + 6 * thick}C52 ${28 * thick} 26 ${28 * thick} 9 14Z`,
      fill,
    ),
  );

/** One pair of eyes. `open` is how high, `slant` how far the outer end rises, `round` for a glare. */
export function eyes({
  iris = '#3a1c10',
  open = 9,
  slant = 7,
  round = false,
  lid = INK,
  white = '#fff8ea',
  y = 8,
} = {}) {
  const eye = round
    ? inked(
        `M15 ${y + 2}C22 ${y - 17} 50 ${y - 20} 62 ${y - 7}C54 ${y + 13} 26 ${y + 15} 15 ${y + 2}Z`,
        white,
        4,
      )
    : inked(
        `M14 ${y + 5}C24 ${y - open} 44 ${y - open - slant * 0.7} 66 ${y - slant}C54 ${y + open * 0.75} 30 ${y + open * 0.95} 14 ${y + 5}Z`,
        white,
        2.4,
      );
  const ix = round ? 38 : 39;
  const iy = round ? y - 3 : y - slant * 0.25;
  const size = round ? 9 : Math.min(9.5, open + 1);
  const ball = `${dot(ix, iy, size, iris)}${dot(ix, iy, size * 0.55, '#0d0505')}${dot(ix - 3, iy - 3.4, 2.4, '#fff')}`;
  const upper = round
    ? line(`M13 ${y + 2}C22 ${y - 19} 50 ${y - 22} 66 ${y - 8}`, lid, 6)
    : line(
        `M12 ${y + 6}C24 ${y - open - 2} 46 ${y - open - slant * 0.8 - 1} 71 ${y - slant - 5}`,
        lid,
        5.4,
      );
  return mirror(eye + ball + upper);
}

/** The same eyes closed: laid over the open ones to blink. */
export const lids = (skin, { y = 8, slant = 7 } = {}) =>
  mirror(
    path(
      `M10 ${y + 8}C16 ${y - 26} 54 ${y - 28} 72 ${y - slant - 2}C60 ${y + 18} 26 ${y + 20} 10 ${y + 8}Z`,
      skin,
    ) + line(`M13 ${y + 6}C28 ${y + 13} 50 ${y + 8} 69 ${y - slant * 0.6}`, INK, 5),
  );

export const nose = (tone, { wide = 1, long = 0 } = {}) =>
  `${path(`M-7 6C-10 28 ${-17 * wide} ${42 + long} ${-15 * wide} ${50 + long}C-8 ${58 + long} 8 ${58 + long} ${15 * wide} ${50 + long}C${17 * wide} ${42 + long} 10 28 7 6Z`, shade(tone, -0.1), 'opacity="0.55"')}
  ${mirror(line(`M${6 * wide} ${55 + long}C${12 * wide} ${58 + long} ${19 * wide} ${53 + long} ${16 * wide} ${44 + long}`, INK, 3.2))}
  ${path(`M-3 4C-5 26 -5 38 -4 46L5 46C5 34 4 20 3 4Z`, '#fff', 'opacity="0.22"')}`;

export const mouth = (color, { y = 78, w = 24, full = 7, frown = 0 } = {}) =>
  `${path(`M${-w} ${y + frown}C${-w * 0.5} ${y - full} -5 ${y - full - 1} 0 ${y - full * 0.45}C5 ${y - full - 1} ${w * 0.5} ${y - full} ${w} ${y + frown}C${w * 0.5} ${y + full * 1.5} ${-w * 0.5} ${y + full * 1.5} ${-w} ${y + frown}Z`, color)}
  ${line(`M${-w - 3} ${y + frown}C${-w * 0.4} ${y + 2} ${w * 0.4} ${y + 2} ${w + 3} ${y + frown}`, INK, 2.8)}`;

// ---------------------------------------------------------------------------------------- Hair

/**
 * A bundle of strands. Each goes from a root (`from`, spread over `wide`) down by `long` and ends
 * in a point; `flare` spreads the tips, `curl` bends them.
 */
export function strands({
  n = 30,
  from = [0, 0],
  wide = 60,
  long = 180,
  flare = 1.2,
  curl = 14,
  thick = 11,
  color = '#17110f',
  shine = 0.22,
  seed = 1,
  arch = 0,
  round = 0,
}) {
  const rnd = seeded(seed);
  const out = [];
  const order = Array.from({ length: n }, (_, i) => i).sort(
    (a, b) => Math.abs(b / (n - 1) - 0.5) - Math.abs(a / (n - 1) - 0.5),
  );
  for (const i of order) {
    const t = (i / (n - 1)) * 2 - 1;
    const x0 = from[0] + t * wide;
    const y0 = from[1] + arch * t * t;
    const len = long * (1 - round * t * t) * (0.86 + rnd() * 0.2);
    const x1 = from[0] + t * wide * flare + (rnd() - 0.5) * curl;
    const y1 = y0 + len;
    const bend = (rnd() - 0.5) * curl * 2 + t * curl * 0.8;
    const h = thick * (0.7 + rnd() * 0.5) * 0.5;
    const tone = shade(color, rnd() * shine);
    out.push(
      `<path d="M${r1(x0 - h)} ${r1(y0)}C${r1(x0 - h * 1.7 + bend)} ${r1(y0 + len * 0.4)} ${r1(x1 - h + bend)} ${r1(y0 + len * 0.75)} ${r1(x1)} ${r1(y1)}C${r1(x1 + h + bend)} ${r1(y0 + len * 0.72)} ${r1(x0 + h * 1.7 + bend)} ${r1(y0 + len * 0.36)} ${r1(x0 + h)} ${r1(y0)}Z" fill="${tone}" stroke="${shade(color, -0.6)}" stroke-width="1.3"/>`,
    );
  }
  return out.join('');
}

/** A moustache of two locks. */
export const moustache = (color, { y = 66, long = 60, drop = 34, thick = 9 } = {}) =>
  mirror(
    `<path d="M2 ${y}C20 ${y - 8} ${long * 0.7} ${y - 4} ${long} ${y + drop}C${long * 0.62} ${y + thick + 8} 20 ${y + thick} 2 ${y + thick * 0.7}Z" fill="${color}" stroke="${shade(color, -0.6)}" stroke-width="1.6"/>
    ${line(`M8 ${y + 1}C26 ${y - 2} ${long * 0.6} ${y + 4} ${long * 0.88} ${y + drop * 0.66}`, shade(color, 0.35), 1.4, 'opacity="0.7"')}`,
  );

export const brow = (color, d = 'M8 -14C22 -34 50 -40 78 -58C70 -34 44 -20 10 -4Z') =>
  mirror(
    path(d, color, `stroke="${shade(color, -0.4)}" stroke-width="1.5" stroke-linejoin="round"`),
  );

// ---------------------------------------------------------------------------------------- Headdress

export function pompom(x, y, r, color) {
  const rnd = seeded(Math.round(x * 7 + y * 13 + r));
  const tufts = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    const far = r * (0.98 + rnd() * 0.16);
    return dot(
      x + Math.cos(a) * far * 0.82,
      y + Math.sin(a) * far * 0.82,
      r * 0.26,
      shade(color, -0.12 + rnd() * 0.18),
    );
  }).join('');
  return `${dot(x, y + 1, r * 1.12, INK)}${tufts}${dot(x, y, r * 0.8, color)}${dot(x - r * 0.28, y - r * 0.32, r * 0.42, shade(color, 0.42), 'opacity="0.75"')}`;
}
export const pearl = (x, y, r = 4.5, color = '#fbf3df') =>
  `${dot(x, y, r + 1.3, INK)}${dot(x, y, r, color)}${dot(x - r * 0.3, y - r * 0.35, r * 0.36, '#fff')}`;
export const gem = (x, y, r, color) =>
  `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.25}" fill="${color}" stroke="${INK}" stroke-width="2.4"/><ellipse cx="${x - r * 0.28}" cy="${y - r * 0.45}" rx="${r * 0.3}" ry="${r * 0.36}" fill="#fff" opacity="0.8"/>`;

/** Pearls along an arc from (−w, y) to (w, y), `rise` high in the middle. */
export const pearls = (w, y, rise, n, color, r = 4.5) =>
  Array.from({ length: n }, (_, i) => {
    const t = (i / (n - 1)) * 2 - 1;
    return pearl(t * w, y - rise * (1 - t * t), r, color);
  }).join('');

/** A cloud scroll, the curl used on collars, crowns and skies. */
export const scroll = (color, width = 4) =>
  line('M0 0C10 -20 36 -18 36 2C36 18 14 18 15 4C16 -4 27 -4 26 3', color, width);

/** The band round the forehead that every headdress sits on. */
export const headband = (fill, { w = 88, y = -58, h = 24, rise = 18 } = {}) =>
  inked(
    `M${-w} ${y}C${-w * 0.6} ${y - rise} ${w * 0.6} ${y - rise} ${w} ${y}L${w + 3} ${y - h}C${w * 0.6} ${y - rise - h - 4} ${-w * 0.6} ${y - rise - h - 4} ${-w - 3} ${y - h}Z`,
    fill,
  );

/** A pheasant's tail feather from (0, 0), rising and arching out to the right. */
export function pheasant({ out = 210, up = 190, droop = 40, seed = 3 } = {}) {
  const rnd = seeded(seed);
  const P = [
    [0, 0],
    [out * 0.08, -up * 1.05],
    [out * 0.62, -up * 1.42],
    [out, -up + droop],
  ];
  const on = (t) => {
    const u = 1 - t;
    const mix = (k) =>
      u ** 3 * P[0][k] + 3 * u * u * t * P[1][k] + 3 * u * t * t * P[2][k] + t ** 3 * P[3][k];
    return [mix(0), mix(1)];
  };
  const barbs = [];
  for (let i = 2; i < 96; i++) {
    const t = i / 96;
    const [x, y] = on(t);
    const [nx, ny] = on(Math.min(1, t + 0.01));
    const a = Math.atan2(ny - y, nx - x);
    const long = 17 * Math.sin(Math.min(1, t * 2.4 + 0.16) * 1.57) * (1 - t ** 5) + 2;
    const band = Math.floor(t * 17) % 2;
    const tone = band ? '#3b1a0e' : t > 0.8 ? '#e9c98d' : '#c98a45';
    for (const side of [-1, 1]) {
      const b = a + side * (2.3 + rnd() * 0.16);
      barbs.push(
        line(
          `M${r1(x)} ${r1(y)}L${r1(x + Math.cos(b) * long)} ${r1(y + Math.sin(b) * long)}`,
          tone,
          3.4,
        ),
      );
    }
  }
  const [a, b, c, d] = P.map((p) => p.map(r1).join(' '));
  const quill = `M${a}C${b} ${c} ${d}`;
  return `${line(quill, INK, 25, 'opacity="0.55"')}${barbs.join('')}${line(quill, '#f6e3b4', 2.6)}`;
}

// ---------------------------------------------------------------------------------------- Behind

/** One of the pennants a general wears on the back, its pole from (0, 0) up along y. */
export function pennant({ cloth, trim, mark, long = 330 }) {
  const top = -long;
  return `${line(`M0 0L0 ${top}`, INK, 9)}${line(`M0 0L0 ${top}`, '#c98f3a', 5)}
    ${inked(`M2 ${top + 14}C50 ${top + 6} 96 ${top + 34} 150 ${top + 22}C122 ${top + 58} 112 ${top + 90} 74 ${top + 112}C54 ${top + 138} 30 ${top + 160} 2 ${top + 196}Z`, trim, 4)}
    ${path(`M2 ${top + 30}C44 ${top + 24} 78 ${top + 44} 114 ${top + 40}C96 ${top + 64} 86 ${top + 84} 58 ${top + 100}C40 ${top + 120} 24 ${top + 138} 2 ${top + 164}Z`, cloth)}
    ${path(`M2 ${top + 30}C44 ${top + 24} 78 ${top + 44} 114 ${top + 40}C70 ${top + 62} 40 ${top + 60} 2 ${top + 84}Z`, '#fff', 'opacity="0.13"')}
    ${dot(34, top + 78, 22, trim)}${dot(34, top + 78, 17, shade(cloth, -0.35))}${at(18, top + 80, scroll(mark, 3.4), 0, 0.85)}
    ${gold(inked(`M-7 ${top + 12}L0 ${top - 24}L7 ${top + 12}Z`, 'url(#gold)', 2.4))}`;
}
/** Two pennants on each side. */
export const pennants = (look, { spread = 1, y = 470 } = {}) =>
  [
    [62, 60],
    [32, 38],
  ]
    .map(([turn, x]) =>
      [1, -1].map((s) => at(W / 2 + s * x, y, pennant(look), s * turn * spread, 1, s)).join(''),
    )
    .join('');

// ---------------------------------------------------------------------------------------- The body

const SCALE = (id, a, b) =>
  `<pattern id="${id}" width="26" height="22" patternUnits="userSpaceOnUse">
    <rect width="26" height="22" fill="${shade(a, -0.45)}"/>
    ${[
      [0, 0],
      [26, 0],
      [13, 11],
      [0, 22],
      [26, 22],
      [13, -11],
    ]
      .map(
        ([x, y]) =>
          `<path d="M${x - 12} ${y - 4}C${x - 12} ${y + 10} ${x - 4} ${y + 13} ${x} ${y + 15}C${x + 4} ${y + 13} ${x + 12} ${y + 10} ${x + 12} ${y - 4}Z" fill="${a}" stroke="${b}" stroke-width="1.7"/>`,
      )
      .join('')}
  </pattern>`;

const BODY =
  'M150 468C96 480 34 508 -14 566L-20 700L532 700L526 566C478 508 416 480 362 468C326 456 186 456 150 468Z';

/** Armour: scales, a cloud collar in `trim`, beasts on the shoulders, a mirror on the chest. */
export function armour({ plate, edge = '#f1c965', trim, robe, stone = '#c62f2f' }) {
  const id = `scale${++ids}`;
  const lobe = (x, y, turn, size) =>
    at(
      x,
      y,
      `${inked('M-46 -30C-54 8 -40 46 0 62C40 46 54 8 46 -30Z', 'url(#gold)', 4)}${path('M-36 -30C-42 4 -30 36 0 49C30 36 42 4 36 -30Z', trim)}${at(-2, 14, scroll(edge, 4), 0, 0.72)}${at(2, 14, scroll(edge, 4), 0, 0.72, -1)}`,
      turn,
      size,
    );
  // Three plates over each shoulder, the lowest first, each with a gold rim that turns up at its end.
  const tier = (y, wide, size, tone) => {
    const d = `M352 ${y}C${396 + wide * 0.2} ${y - 34 * size} ${440 + wide * 0.5} ${y - 26 * size} ${452 + wide} ${y + 34}C${462 + wide} ${y + 62} ${476 + wide} ${y + 66} ${490 + wide} ${y + 58}C${478 + wide} ${y + 92} ${446 + wide} ${y + 96} ${428 + wide * 0.8} ${y + 74}C${404 + wide * 0.4} ${y + 56} 376 ${y + 58} 346 ${y + 62}Z`;
    const rim = `M346 ${y + 62}C376 ${y + 58} ${404 + wide * 0.4} ${y + 56} ${428 + wide * 0.8} ${y + 74}C${446 + wide} ${y + 96} ${478 + wide} ${y + 92} ${490 + wide} ${y + 58}`;
    return `${inked(d, tone, 4.5)}${path(d, `url(#${id})`, 'opacity="0.4"')}${line(rim, INK, 13)}${gold(line(rim, '#dba038', 7.5))}`;
  };
  const beast = `${tier(520, 34, 0.7, shade(trim, -0.3))}${tier(486, 14, 0.9, trim)}${tier(452, -10, 1, shade(trim, 0.14))}
    ${gold(`${inked('M392 446C388 420 412 408 418 384C430 406 452 418 446 446C438 464 402 464 392 446Z', 'url(#gold)', 4)}`)}${gem(419, 440, 9, stone)}`;
  return `<defs>${SCALE(id, plate, edge)}</defs><g transform="translate(0 -26)">
    ${inked(BODY, `url(#${id})`, 5)}${path(BODY, 'url(#fall)')}
    ${beast}${g(beast, `transform="translate(${W} 0) scale(-1 1)"`)}
    ${lobe(160, 504, 24, 0.95)}${lobe(352, 504, -24, 0.95)}${lobe(256, 530, 0, 1.22)}
    ${gold(`${dot(256, 604, 38, INK)}${dot(256, 604, 34, 'url(#gold)')}`)}${dot(256, 604, 23, shade(stone, -0.4))}${dot(256, 604, 19, stone)}${dot(249, 596, 7, '#fff', 'opacity="0.6"')}
    ${inked('M168 466C190 430 322 430 344 466C326 498 186 498 168 466Z', robe, 4.5)}
    ${line('M178 468C204 494 308 494 334 468', edge, 5)}
    ${path('M196 440H316V486C290 496 222 496 196 486Z', 'url(#neck)')}</g>`;
}

/** A scholar's robe: broad crossed bands with a woven edge. */
export function robe({ cloth, band, edge = '#f1c965', lining = '#f6ead0', pattern = '' }) {
  const id = `robe${++ids}`;
  return `<g transform="translate(0 -22)"><clipPath id="${id}"><path d="${BODY}"/></clipPath>${inked(BODY, cloth, 5)}
    ${g(pattern, `clip-path="url(#${id})"`)}
    ${g(
      `${line('M70 520C96 560 100 610 92 660', shade(cloth, -0.45), 7)}${line('M442 520C416 560 412 610 420 660', shade(cloth, -0.45), 7)}
      ${line('M36 560C56 590 60 620 54 660', shade(cloth, -0.35), 5)}${line('M476 560C456 590 452 620 458 660', shade(cloth, -0.35), 5)}`,
      `clip-path="url(#${id})"`,
    )}
    ${path(BODY, 'url(#fall)')}
    ${g(
      `${inked('M186 446L330 700L236 700L160 470Z', lining, 3)}
      ${inked('M330 440L356 470L240 704L150 704Z', band, 4.5)}${line('M338 470L217 704', edge, 4)}${line('M352 474L233 704', edge, 2.4)}
      ${inked('M182 440L156 470L236 600L258 560Z', band, 4.5)}${line('M174 468L244 578', edge, 4)}`,
      `clip-path="url(#${id})"`,
    )}
    ${path('M196 436H316V490C290 502 222 502 196 490Z', 'url(#neck)')}</g>`;
}

export const throat = (skin) =>
  inked('M214 380V462C236 488 276 488 298 462V380Z', shade(skin, -0.28), 4);

// ---------------------------------------------------------------------------------------- Weapons, upright around x = 0, the tip up

export const shaft = (top, bottom, fill = 'url(#wood)', w = 6) =>
  `<rect x="${-w}" y="${top}" width="${w * 2}" height="${bottom - top}" fill="${fill}" stroke="${INK}" stroke-width="3.6"/>`;
export const tassel = (y, color, seed = 5) =>
  g(
    strands({
      n: 15,
      from: [0, y],
      wide: 9,
      long: 58,
      flare: 3,
      curl: 14,
      thick: 8,
      color,
      shine: 0.35,
      seed,
    }),
  );

export const HALBERDS = {
  /** Quan Vũ's crescent blade with its dragon. */
  crescent: (jade = '#2f9a68') => `${shaft(-150, 460)}${tassel(-140, '#c22a22')}
    ${gold(inked('M-15 -128H15L20 -166C10 -180 -10 -180 -20 -166Z', 'url(#gold)', 3.6))}
    ${gold(inked('M-14 -160C-44 -186 -34 -222 -8 -226C20 -232 34 -206 18 -186C26 -178 22 -164 14 -158Z', jade, 3.6))}
    ${line('M-14 -176C6 -166 22 -180 14 -196C6 -210 -10 -200 -4 -190', '#f4d27a', 3.4)}
    ${inked('M-10 -216C-18 -292 -2 -372 58 -420C54 -396 66 -384 84 -384C62 -350 54 -300 56 -262C40 -274 30 -262 30 -244C24 -226 8 -214 -10 -216Z', 'url(#steel)', 4)}
    ${line('M4 -226C2 -292 14 -352 54 -396', '#5a6c79', 3)}${line('M46 -276C46 -316 56 -350 72 -376', '#ffffff', 4)}`,
  /** Trương Phi's spear: a blade that winds like a snake, forked at the end. */
  snake: () => `${shaft(-150, 460, '#2a1a17')}${tassel(-140, '#b2231f')}
    ${gold(inked('M-14 -130H14L17 -168H-17Z', 'url(#gold)', 3.6))}
    ${inked('M-10 -166C-34 -196 14 -214 -10 -244C-34 -274 14 -292 -10 -322C-26 -344 -12 -366 -22 -414C-4 -402 2 -388 2 -372C6 -388 14 -402 32 -414C20 -366 34 -344 16 -322C-6 -292 36 -274 14 -244C-6 -214 36 -196 12 -166Z', 'url(#steel)', 4)}
    ${line('M0 -172C-18 -198 20 -214 2 -244C-18 -274 20 -292 2 -322C-6 -340 2 -356 2 -372', '#4f616e', 2.6)}`,
  /** Triệu Vân's silver spear. */
  spear: (tuft = '#ffffff') => `${shaft(-190, 460, 'url(#silver)')}${tassel(-186, tuft)}
    ${gold(inked('M-13 -180H13L16 -216H-16Z', 'url(#silver)', 3.6))}
    ${inked('M-9 -214C-26 -250 -30 -290 0 -376C30 -290 26 -250 9 -214Z', 'url(#steel)', 4)}${line('M0 -222V-352', '#55697a', 3)}`,
  /** Lữ Bố's halberd: a spear with a moon on its side. */
  moon: () => `${shaft(-150, 460, '#7a1626')}${tassel(-146, '#e8c04a')}
    ${gold(inked('M-15 -136H15L18 -176H-18Z', 'url(#gold)', 3.6))}
    ${inked('M-8 -174C-22 -226 -24 -290 0 -392C24 -290 22 -226 8 -174Z', 'url(#steel)', 4)}
    ${gold(inked('M8 -216H34V-204H8ZM8 -268H34V-256H8Z', 'url(#gold)', 3))}
    ${inked('M30 -170C74 -196 84 -276 34 -312C46 -276 50 -262 34 -236C46 -214 44 -196 30 -170Z', 'url(#steel)', 4)}
    ${line('M42 -182C70 -210 74 -266 48 -300', '#ffffff', 3.4)}${line('M0 -184V-360', '#55697a', 3)}`,
};

export const sword = ({ hilt = '#7a1b1b', guard = 'url(#gold)' } = {}) =>
  `${inked('M-11 -60L-9 -330L0 -372L9 -330L11 -60Z', 'url(#steel)', 4)}${line('M0 -66V-346', '#5c6e7c', 3)}
  ${gold(inked('M-36 -62C-20 -46 20 -46 36 -62L26 -36H-26Z', guard, 3.6))}
  <rect x="-8" y="-38" width="16" height="78" fill="${hilt}" stroke="${INK}" stroke-width="3.6"/>
  ${[-26, -10, 6, 22].map((y) => line(`M-7 ${y}L7 ${y + 9}`, '#f0cd74', 2.4)).join('')}
  ${gold(inked('M-13 38H13L9 60H-9Z', guard, 3.4))}`;

/** Gia Cát Lượng's fan of white feathers. */
export function featherFan() {
  const feather = (turn, i) =>
    at(
      0,
      0,
      `${inked('M-9 -44C-34 -110 -27 -176 0 -204C27 -176 34 -110 9 -44Z', i % 2 ? '#f7f4ea' : '#e4e6e4', 3.2)}
      ${line('M0 -46V-186', '#9aa3a2', 2.4)}${path('M-20 -152C-14 -186 -6 -198 0 -204C6 -198 14 -186 20 -152C8 -166 -8 -166 -20 -152Z', '#27323b', 'opacity="0.85"')}
      ${line('M-17 -124L-3 -106M17 -124L3 -106M-19 -100L-3 -82M19 -100L3 -82', '#b9c0be', 2)}`,
      turn,
    );
  const order = [-62, 62, -46, 46, -30, 30, -15, 15, 0];
  return `${order.map(feather).join('')}
    ${gold(inked('M-30 -44C-20 -80 20 -80 30 -44C22 -22 -22 -22 -30 -44Z', 'url(#gold)', 3.6))}${gem(0, -48, 8, '#2f8f86')}
    <rect x="-7" y="-28" width="14" height="118" rx="5" fill="url(#wood)" stroke="${INK}" stroke-width="3.6"/>${tassel(88, '#2b6f8e', 9)}`;
}

/** Lines of light in a weapon, for the layer that glows. */
export const edgeGlow = (d, color) =>
  `${line(d, color, 14, 'opacity="0.45" filter="url(#soft)"')}${line(d, '#ffffff', 3.4)}`;
