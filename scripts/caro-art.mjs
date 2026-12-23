// Paints Caro's images into games/caro/assets/, in plain code with no browser: the school desk under
// the paper and the two ballpoint pens, each leaning from flat on the desk to writing.
//   node scripts/caro-art.mjs [desk|pens]     (no argument: both)
// `--out=<folder>`: write there instead. The sheet of the pens is mirrored in
// `games/caro/client/sprites.ts`.
import { resolve } from 'node:path';
import sharp from 'sharp';

const args = process.argv.slice(2);
const out = resolve(
  args.find((a) => a.startsWith('--out='))?.slice(6) ??
    resolve(import.meta.dirname, '../games/caro/assets'),
);

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const hash = (x, y) => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Smooth noise from 0 to 1. */
const noise = (x, y) => {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [smooth(0, 1, x - i), smooth(0, 1, y - j)];
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
};
const fbm = (x, y) =>
  noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.29 + noise(x * 4.3, y * 4.3) * 0.16;
const hex = (c) => [1, 3, 5].map((i) => Number.parseInt(c.slice(i, i + 2), 16));

/** What pupils cut into the desk. */
const CARVED = `
  <g fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round">
    <g stroke-width="7" transform="translate(214 936) rotate(-9)">
      <path d="M0 48L150 44M2 98L148 102M50 0L47 150M100 2L103 149"/>
      <path d="M12 10L36 34M37 11L12 36M62 60L88 86M88 61L64 87M112 112L138 139M139 112L113 138"/>
      <ellipse cx="124" cy="24" rx="14" ry="13"/><ellipse cx="24" cy="74" rx="13" ry="14"/>
    </g>
    <g stroke-width="8" transform="translate(1640 960) rotate(12)">
      <path d="M0 -26C-22 -62 -74 -38 -58 4C-48 32 -14 46 0 66C14 46 48 32 58 4C74 -38 22 -62 0 -26Z"/>
      <path d="M-98 34L-52 14M52 -22L96 -42M96 -42L78 -46M96 -42L88 -24"/>
    </g>
    <path stroke-width="7" transform="translate(1700 190) rotate(-14)" d="M0 -50L16 -14L54 -12L24 12L35 50L0 28L-35 50L-24 12L-54 -12L-16 -14Z"/>
    <path stroke-width="6" transform="translate(150 170) rotate(7)" d="M0 0L12 -10L12 46M40 -10C58 -14 66 6 64 20C62 44 38 48 36 24C34 4 40 -10 40 -10M92 46L110 -12L128 46M99 26L122 26M150 0L162 -10L162 46"/>
    <path stroke-width="5" transform="translate(860 1120)" d="M0 0C20 -26 40 26 60 0S100 -26 120 0S160 26 180 0"/>
  </g>`;

async function mask(svg, w, h) {
  return sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}"/>${svg}</svg>`,
    ),
  )
    .blur(1.1)
    .greyscale()
    .raw()
    .toBuffer();
}

/** An old school desk: three boards of warm wood, worn, scratched and carved. */
async function desk() {
  const [w, h] = [1920, 1200];
  const cut = await mask(CARVED, w, h);
  let seed = 5;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const lines = Array.from({ length: 70 }, () => {
    const [x, y, a, l] = [rnd() * w, rnd() * h, (rnd() - 0.5) * 1.1, 40 + rnd() * 260];
    return `<path d="M${x} ${y}q${(Math.cos(a) * l) / 2} ${(Math.sin(a) * l) / 2 + rnd() * 14} ${Math.cos(a) * l} ${Math.sin(a) * l}" stroke-opacity="${0.15 + rnd() * 0.5}" stroke-width="${0.8 + rnd()}"/>`;
  });
  const worn = await mask(`<g fill="none" stroke="#fff">${lines.join('')}</g>`, w, h);
  const seams = [396, 806];
  const [dark, mid, lit] = ['#4a2a17', '#8a5631', '#b67c48'].map(hex);
  const px = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) {
    const board = y < seams[0] ? 0 : y < seams[1] ? 1 : 2;
    const seam = Math.min(...seams.map((s) => Math.abs(y - s)));
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const u = x + board * 5170;
      // Long rings, bent around two knots per board.
      const bend = (fbm(u / 620, y / 190 + board * 9) - 0.5) * 230;
      let v = y + bend;
      for (const k of [0, 1]) {
        const [kx, ky] = [330 + k * 1040 + board * 210, board * 405 + 130 + k * 130];
        const d = Math.hypot((x - kx) / 3.4, y - ky);
        v +=
          62 *
          Math.exp(-(d * d) / 2600) *
          Math.sign(y - ky + 0.01) *
          smooth(0, 30, Math.abs(y - ky));
      }
      const ring = 0.5 + 0.5 * Math.sin(v / 8.5 + fbm(u / 240, y / 34) * 5);
      const fibre = noise(u / 46, y * 0.9) * 0.6 + noise(u / 13, y * 1.7) * 0.4;
      const cloud = fbm(u / 420, y / 260);
      let k = 0.2 + ring * 0.24 + fibre * 0.24 + cloud * 0.34 + (hash(board, 3) - 0.5) * 0.1;
      // Pores: short dark dashes along the grain.
      if (noise(u / 20, y * 0.8 + 40) > 0.83) k -= 0.09;
      const at = (m, dx, dy) => m[clamp(y + dy, 0, h - 1) * w + clamp(x + dx, 0, w - 1)] / 255;
      const c = cut[i] / 255;
      const edge = at(cut, -2, -2) - at(cut, 2, 2);
      const tint = k < 0.5 ? [dark, mid, k * 2] : [mid, lit, (k - 0.5) * 2];
      let light = 1 - 0.36 * c + edge * 0.5;
      light += (at(worn, 0, 0) - 0.6 * at(worn, 0, -1)) * 0.32;
      if (seam < 7)
        light *= mix(0.3, 1, smooth(0.6, 4.5, seam)) + (seam > 3 && seam < 6 ? 0.12 : 0);
      light += (hash(x, y) - 0.5) * 0.035;
      for (let n = 0; n < 3; n++)
        px[i * 3 + n] = clamp(mix(tint[0][n], tint[1][n], clamp(tint[2])) * light, 0, 255);
    }
  }
  return sharp(px, { raw: { width: w, height: h, channels: 3 } }).webp({ quality: 74, effort: 6 });
}

/** The pens' sheet: a row per lean, the red pen's rows above the blue one's. `LONG` pixels a pen. */
const PEN = { w: 640, h: 72, long: 600, tip: 20, leans: 12, most: 66 };
/** The outline of a pen: how far from the tip (its length is 1) and how thick there. */
const OUTLINE = [
  [0, 0.0035],
  [0.012, 0.0065],
  [0.022, 0.009],
  [0.085, 0.026],
  [0.088, 0.034],
  [0.12, 0.0375],
  [0.29, 0.041],
  [0.296, 0.0425],
  [0.74, 0.0425],
  [0.743, 0.0445],
  [0.758, 0.0445],
  [0.761, 0.0425],
  [0.93, 0.037],
  [0.945, 0.033],
  [0.947, 0.02],
  [0.99, 0.019],
  [1, 0.013],
];
const thick = (s) => {
  if (s <= 0 || s >= 1) return 0;
  const i = OUTLINE.findIndex(([at]) => at >= s);
  const [[a, ra], [b, rb]] = [OUTLINE[i - 1], OUTLINE[i]];
  let r = mix(ra, rb, (s - a) / (b - a));
  // The grip's rings.
  if (s > 0.115 && s < 0.285)
    r -= 0.0026 * smooth(0.55, 0.95, Math.abs(Math.sin((s - 0.115) * 185)));
  return r;
};

/** The clip on the pen's back: how far a point (along, up, across) is from it. */
const clip = (s, up, side) => {
  const bend = 0.047 + 0.008 * smooth(0.7, 0.74, s) - 0.012 * smooth(0.88, 0.92, s);
  const d = [Math.abs(s - 0.79) - 0.125, Math.abs(up - bend) - 0.0035, Math.abs(side) - 0.0115];
  return Math.hypot(...d.map((x) => Math.max(x, 0))) + Math.min(Math.max(...d), 0) - 0.002;
};

async function pens() {
  const { w, h, long, tip, leans, most } = PEN;
  const rows = leans * 2;
  const px = Buffer.alloc(w * h * rows * 4);
  const SS = 3;
  for (let row = 0; row < rows; row++) {
    const ink = hex(row < leans ? '#c2362b' : '#2653a6');
    const deep = ink.map((c) => c * 0.62);
    const lean = (((row % leans) / (leans - 1)) * most * Math.PI) / 180;
    const [ca, sa] = [Math.cos(lean), Math.sin(lean)];
    // The pen's own axes: along it, and up from its back.
    const own = (x, y, z) => [x * ca + z * sa, -x * sa + z * ca, y];
    const dist = (x, y, z) => {
      const [s, up, side] = own(x, y, z);
      const body =
        s < 0
          ? Math.hypot(s, up, side)
          : s > 1
            ? Math.max(s - 1, Math.hypot(up, side) - 0.013)
            : (Math.hypot(up, side) - thick(s)) * 0.8;
      return Math.min(body, clip(s, up, side));
    };
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const sum = [0, 0, 0, 0];
        for (let n = 0; n < SS * SS; n++) {
          const gx = (x + ((n % SS) + 0.5) / SS - tip) / long;
          const gy = (y + (Math.floor(n / SS) + 0.5) / SS - h / 2) / long;
          if (Math.abs(gy) > 0.05 || gx > ca + 0.06) continue;
          let z = Math.max(0, gx * (sa / ca)) + 0.12;
          let d = 1;
          for (let step = 0; step < 48 && d > 0.0004 && z > -0.1; step++) {
            d = dist(gx, gy, z);
            z -= d;
          }
          if (d > 0.0012) continue;
          const e = 0.0012;
          let nx = dist(gx + e, gy, z) - dist(gx - e, gy, z);
          let ny = dist(gx, gy + e, z) - dist(gx, gy - e, z);
          let nz = dist(gx, gy, z + e) - dist(gx, gy, z - e);
          const len = Math.hypot(nx, ny, nz) || 1;
          [nx, ny, nz] = [nx / len, ny / len, nz / len];
          const [s, up, side] = own(gx, gy, z);
          const onClip = clip(s, up, side) < 0.0012;
          const metal = onClip || s < 0.086 || s > 0.945 || (s > 0.742 && s < 0.76);
          const rubber = s > 0.086 && s < 0.294;
          const base = metal ? [196, 199, 206] : rubber ? deep : s > 0.76 ? ink : [240, 236, 226];
          // A wide lamp overhead and a window beyond it, mirrored in what shines.
          const mirror = 2 * nz * nz - 1;
          const across = 2 * nz * ny;
          const lamp = smooth(0.72, 0.93, mirror) * smooth(0.62, 0.2, Math.abs(across + 0.3));
          const rim = smooth(0.35, 0, nz);
          const soft = 0.34 + 0.66 * nz ** 0.8;
          for (let c = 0; c < 3; c++) {
            const plain = metal
              ? base[c] *
                  ((onClip ? 0.72 : 0.42) + (onClip ? 0.3 : 0.6) * smooth(-0.6, 0.8, mirror)) +
                lamp * 80
              : base[c] * soft + lamp * (rubber ? 34 : 105);
            sum[c] += Math.min(255, plain * (1 - 0.26 * rim));
          }
          sum[3]++;
        }
        if (!sum[3]) continue;
        const o = ((row * h + y) * w + x) * 4;
        for (let c = 0; c < 3; c++) px[o + c] = sum[c] / sum[3];
        px[o + 3] = (sum[3] / (SS * SS)) * 255;
      }
  }
  return sharp(px, { raw: { width: w, height: h * rows, channels: 4 } }).webp({
    quality: 88,
    alphaQuality: 92,
    effort: 6,
  });
}

const jobs = { desk, pens };
const wanted = args.filter((a) => !a.startsWith('--'));
for (const name of wanted) if (!jobs[name]) throw new Error(`unknown image "${name}"`);
await Promise.all(
  (wanted.length ? wanted : Object.keys(jobs)).map(async (name) => {
    const { size } = await (await jobs[name]()).toFile(resolve(out, `${name}.webp`));
    console.log(`wrote ${name}.webp (${Math.round(size / 1024)} KB)`);
  }),
);
