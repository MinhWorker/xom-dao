// The pens of the Bến's characters: smooth outlines from a list of points, tapering ink lines, limbs and
// cel-shaded parts, as SVG. Light comes from the upper left, with a cool rim on the right.

export const INK = '#0d0e15';
const r1 = (n) => Math.round(n * 10) / 10;

/** Points from `"x,y x,y! ..."`; a `!` makes the point a corner. */
const points = (text) =>
  text
    .trim()
    .split(/\s+/)
    .map((word) => {
      const [x, y] = word.replace('!', '').split(',').map(Number);
      return { x, y, corner: word.endsWith('!') };
    });

/** A curve through every point of `text`; closed unless `open`. */
export function curve(text, open = false) {
  const p = points(text);
  const n = p.length;
  const at = (i) => (open ? p[Math.max(0, Math.min(n - 1, i))] : p[(i + n) % n]);
  const handle = (i, way) => {
    const [a, b, c] = [at(i - 1), at(i), at(i + 1)];
    if (b.corner) return b;
    const next = way > 0 ? c : a;
    const reach = Math.hypot(next.x - b.x, next.y - b.y);
    const [tx, ty] = [c.x - a.x, c.y - a.y];
    const len = Math.hypot(tx, ty) || 1;
    return { x: b.x + (way * tx * reach * 0.36) / len, y: b.y + (way * ty * reach * 0.36) / len };
  };
  let d = `M${r1(p[0].x)} ${r1(p[0].y)}`;
  for (let i = 0; i < (open ? n - 1 : n); i++) {
    const [h1, h2, to] = [handle(i, 1), handle(i + 1, -1), at(i + 1)];
    d += `C${r1(h1.x)} ${r1(h1.y)} ${r1(h2.x)} ${r1(h2.y)} ${r1(to.x)} ${r1(to.y)}`;
  }
  return open ? d : `${d}Z`;
}

/** Evenly sampled points of the smooth line through `list` ([x, y, ...values]). */
function sample(list, steps = 14) {
  const out = [];
  const at = (i) => list[Math.max(0, Math.min(list.length - 1, i))];
  for (let i = 0; i < list.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      out.push(
        b.map(
          (_, j) =>
            0.5 *
            (2 * b[j] +
              (c[j] - a[j]) * t +
              (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
              (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t),
        ),
      );
    }
  }
  out.push(list.at(-1));
  return out;
}

/** The two sides of a line whose third value is its width. */
function sides(line) {
  const left = [];
  const right = [];
  line.forEach(([x, y, w], i) => {
    const a = line[Math.max(0, i - 1)];
    const b = line[Math.min(line.length - 1, i + 1)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [nx, ny] = [(-(b[1] - a[1]) / len) * (w / 2), ((b[0] - a[0]) / len) * (w / 2)];
    left.push(`${r1(x + nx)} ${r1(y + ny)}`);
    right.push(`${r1(x - nx)} ${r1(y - ny)}`);
  });
  return [left, right.reverse()];
}

/** The two long edges of a `tube`, open where it starts. */
function edges(list) {
  const [left, right] = sides(sample(list));
  return `M${left.join('L')}L${right.join('L')}`;
}

/** A limb or a finger through `[x, y, width]` points; `round` closes its ends with half circles. */
export function tube(list, round = true) {
  const line = sample(list);
  const [left, right] = sides(line);
  const cap = (w) => (round ? `A${r1(w / 2)} ${r1(w / 2)} 0 0 0 ` : 'L');
  return `M${left.join('L')}${cap(line.at(-1)[2])}${right[0]}L${right.slice(1).join('L')}${cap(line[0][2])}${left[0]}Z`;
}

/** Pen strokes that swell in the middle and thin out at both ends; one line per string of points. */
export function ink(lines, width = 5, color = INK, more = '') {
  const d = [lines].flat().map((text) => {
    const line = sample(points(text).map(({ x, y }) => [x, y]));
    const last = line.length - 1;
    const [left, right] = sides(
      line.map(([x, y], i) => [
        x,
        y,
        width * (0.16 + 0.84 * Math.sin((Math.PI * i) / last) ** 0.7),
      ]),
    );
    return `M${left.join('L')}L${right.join('L')}Z`;
  });
  return `<path d="${d.join('')}" fill="${color}" ${more}/>`;
}

export const fill = (d, color, more = '') => `<path d="${d}" fill="${color}" ${more}/>`;
export const stroke = (d, color, width, more = '') =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
export const group = (inside, more = '') => `<g ${more}>${inside}</g>`;
export const place = (x, y, inside, turn = 0, size = 1, flip = 1) =>
  `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size * flip} ${size})">${inside}</g>`;

let ids = 0;
/** `inside` seen only within the outline `d`. */
export function within(d, inside) {
  const id = `clip${++ids}`;
  return `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${inside}</g>`;
}

/** What is left of an outline when it is moved by (x, y): the band along the side it moved away from. */
const band = (d, x, y, color, opacity) => {
  // The frame stays close to the outline: a blur over a needlessly large one takes minutes when it is rotated.
  const all = d.match(/-?\d+(\.\d+)?/g).map(Number);
  const [lo, hi] = [Math.min(...all) - 90, Math.max(...all) + 90];
  return `<path transform="translate(${x} ${y})" fill-rule="evenodd" fill="${color}" opacity="${opacity}" d="M${lo} ${lo}H${hi}V${hi}H${lo}Z${d}"/>`;
};

/** Filters and gradients every picture needs. */
export const DEFS = `<defs>
  <filter id="soft" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="16"/></filter>
  <filter id="softer" x="-60%" y="-60%" width="220%" height="220%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="9"/></filter>
</defs>`;

/** A blurred patch of colour, for a glow or a shadow with no edge. */
export const haze = (d, color, opacity = 0.5, filter = 'soft') =>
  fill(d, color, `opacity="${opacity}" filter="url(#${filter})"`);

/**
 * A shaded, inked piece. `tone` is `{ base, shade, light, rim }`; `turn` how wide the shadow along its
 * right and lower side is; `shade`, `light` further outlines in those tones; `over` is drawn inside it.
 */
export function part(
  d,
  tone,
  { turn = [14, 8], shade = [], light = [], over = '', width = 5, rim = 4 } = {},
) {
  const away = `<g filter="url(#soft)">${band(d, -turn[0] * 2.4, -turn[1] * 2.4, tone.shade, 0.6)}</g>`;
  return `${stroke(d, INK, width * 2)}${fill(d, tone.base)}${within(
    d,
    `${light.map((l) => haze(l, tone.light, 0.8, 'softer') + fill(l, tone.light, 'opacity="0.55"')).join('')}${away}${band(d, -turn[0], -turn[1], tone.shade, 0.9)}${shade
      .map((s) => fill(s, tone.shade, 'opacity="0.9"'))
      .join('')}${over}${rim ? band(d, -rim, 1, tone.rim ?? tone.light, 0.7) : ''}`,
  )}`;
}

/** Several outlines as one piece: the ink goes only around all of them. */
export const mass = (list, tone, width = 5) =>
  `${list.map((d) => stroke(d, INK, width * 2)).join('')}${list
    .map((d) => `${fill(d, tone.base)}${within(d, band(d, -5, -3, tone.shade, 0.75))}`)
    .join('')}`;

/**
 * Hair: a `cap` outline with `locks` over it, each `[x, y, width]` points running from the crown to a tip.
 * The ink around the whole is heavy, between locks thin. `shine` are outlines of light.
 */
export function hair(cap, locks, tone, { shine = [], width = 5 } = {}) {
  const lines = locks.map((lock) => [...lock.slice(0, -1), [...lock.at(-1).slice(0, 2), 1]]);
  const shapes = lines.map((line) => tube(line, false));
  const strands = locks.map((lock, i) => {
    const d = shapes[i];
    const [side, mid] = [0.28, 0.1].map((k) =>
      lock.map(([x, y, w = 0]) => `${r1(x - w * k)},${r1(y)}`).join(' '),
    );
    return `${fill(d, tone.base)}${within(d, band(d, -7, -4, tone.shade, 0.9) + ink(side, 5, tone.light, 'opacity="0.45"') + ink(mid, 2, tone.light, 'opacity="0.35"'))}${stroke(edges(lines[i]), INK, 2.4)}`;
  });
  return `${[cap, ...shapes].map((d) => stroke(d, INK, width * 2)).join('')}${fill(cap, tone.base)}${strands.join('')}${shine
    .map((d) => fill(d, tone.light, 'opacity="0.75"'))
    .join('')}`;
}
