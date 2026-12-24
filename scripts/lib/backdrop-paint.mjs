// Paints the Bến's backdrops pixel by pixel (`scripts/harbour-backdrops.mjs`): sky, clouds, rocks, water
// that mirrors what stands over it, and the deck in front. Everything is measured in units of a
// 2400×1080 canvas, so a scene can be tried at a smaller `scale`. Colours are [r, g, b] from 0 to 1.
import sharp from 'sharp';

export const W = 2400;
export const H = 1080;

export const hex = (c) => [1, 3, 5].map((i) => Number.parseInt(c.slice(i, i + 2), 16) / 255);
export const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** A repeatable random number source. */
export function random(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(x, y) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth noise from 0 to 1, one bump per unit. */
export function noise(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  return lerp(
    lerp(hash(xi, yi), hash(xi + 1, yi), u),
    lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u),
    v,
  );
}

export function fbm(x, y, octaves = 5) {
  let sum = 0;
  let amp = 0.5;
  let total = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise(x, y);
    total += amp;
    amp *= 0.5;
    x = x * 2.03 + 17.1;
    y = y * 2.03 + 9.7;
  }
  return sum / total;
}

/** Colour stops `[[at, colour], ...]` read at `t`. */
export function ramp(stops, t) {
  if (t <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    const [b, cb] = stops[i];
    if (t <= b) {
      const [a, ca] = stops[i - 1];
      const k = smooth(0, 1, (t - a) / (b - a));
      return [lerp(ca[0], cb[0], k), lerp(ca[1], cb[1], k), lerp(ca[2], cb[2], k)];
    }
  }
  return stops[stops.length - 1][1];
}

/** A picture being painted. `each` visits pixels in canvas units; `mix` lays a colour over one. */
export class Painting {
  constructor(scale = 1) {
    this.scale = scale;
    this.w = Math.round(W * scale);
    this.h = Math.round(H * scale);
    this.data = new Float32Array(this.w * this.h * 3);
  }

  each(paint, [x0, y0, x1, y1] = [0, 0, W, H]) {
    const { scale: s, w, h } = this;
    const px1 = Math.min(w, Math.ceil(x1 * s));
    const py1 = Math.min(h, Math.ceil(y1 * s));
    for (let py = Math.max(0, Math.floor(y0 * s)); py < py1; py++)
      for (let px = Math.max(0, Math.floor(x0 * s)); px < px1; px++)
        paint((px + 0.5) / s, (py + 0.5) / s, (py * w + px) * 3);
  }

  mix(i, c, a) {
    const d = this.data;
    d[i] += (c[0] - d[i]) * a;
    d[i + 1] += (c[1] - d[i + 1]) * a;
    d[i + 2] += (c[2] - d[i + 2]) * a;
  }

  add(i, c, a) {
    const d = this.data;
    d[i] += c[0] * a;
    d[i + 1] += c[1] * a;
    d[i + 2] += c[2] * a;
  }

  /** The colour at a canvas point, for mirrors. */
  sample(from, x, y) {
    const px = clamp(Math.round(x * this.scale - 0.5), 0, this.w - 1);
    const py = clamp(Math.round(y * this.scale - 0.5), 0, this.h - 1);
    const i = (py * this.w + px) * 3;
    return [from[i], from[i + 1], from[i + 2]];
  }

  sky(stops, horizon) {
    this.each((x, y, i) => {
      const c = ramp(stops, y / horizon + (fbm(x / 700, y / 160, 3) - 0.5) * 0.05);
      this.data.set(c, i);
    });
  }

  /** Light around (x, y): `size` is where it has faded to about a third. */
  glow(x, y, size, colour, power, squash = 1) {
    this.each((px, py, i) => {
      const d = Math.hypot(px - x, (py - y) * squash) / size;
      this.add(i, colour, power / (1 + d * d * 2) ** 1.5);
    });
  }

  disc(x, y, r, colour, soft = 3) {
    this.each(
      (px, py, i) =>
        this.mix(i, colour, 1 - smooth(r - soft, r + soft, Math.hypot(px - x, py - y))),
      [x - r - soft, y - r - soft, x + r + soft, y + r + soft],
    );
  }

  /** Long thin clouds: `cover` from 0 to 1, lit from (sx, sy). */
  wisps({ y0, y1, lit, shade, cover = 0.5, scale = 1, seed = 0, alpha = 0.8, light = [0, -30] }) {
    this.each(
      (x, y, i) => {
        const at = (px, py) =>
          fbm(
            px / (430 * scale) + seed + fbm(px / 300, py / 90, 3) * 0.8,
            py / (74 * scale) + seed * 3,
            6,
          );
        const v = at(x, y);
        const a = smooth(1 - cover - 0.12, 1 - cover + 0.16, v);
        if (a <= 0) return;
        const edge =
          smooth(y0, y0 + (y1 - y0) * 0.25, y) * (1 - smooth(y1 - (y1 - y0) * 0.3, y1, y));
        const l = clamp(0.5 + (v - at(x + light[0], y + light[1])) * 4.5);
        this.mix(
          i,
          shade.map((s, k) => lerp(s, lit[k], l)),
          a * edge * alpha,
        );
      },
      [0, y0, W, y1],
    );
  }

  /**
   * A towering cloud made of shaded puffs: `w` wide on its flat base at (x, y), `h` high, lit from
   * direction `sun` ([x, y, z], z towards us) and melting into `haze` at its foot.
   */
  cumulus({ x, y, w, h, seed, lit, mid, shade, haze, sun, rim, alpha = 1 }) {
    const rnd = random(seed);
    const len = Math.hypot(...sun);
    const s = sun.map((v) => v / len);
    const puffs = [];
    const heads = Array.from({ length: 3 + Math.floor(rnd() * 2) }, (_, k) => ({
      at: (rnd() - 0.5) * 0.5 + (k - 1.5) * 0.12,
      top: 0.55 + rnd() * 0.45,
      half: 0.16 + rnd() * 0.12,
    }));
    const top = (t) =>
      Math.max(
        0.16 * (1 - (2 * t) ** 2),
        ...heads.map((p) => p.top * Math.max(0, 1 - ((t - p.at) / p.half) ** 2) ** 0.55),
      );
    const count = 230;
    for (let k = 0; k < count; k++) {
      const t = rnd() - 0.5;
      const roof = top(t) * h;
      const up = rnd() ** 0.8 * roof;
      const r = (0.05 + rnd() * 0.075) * w * (1 - 0.45 * (up / h)) * (1 - Math.abs(t) * 0.7);
      puffs.push({ x: x + t * w, y: y - up + r * 0.3, r, z: rnd() * 0.5 - up / h });
    }
    puffs.sort((a, b) => a.z - b.z);
    for (const p of puffs) {
      const R = p.r * 1.25;
      this.each(
        (px, py, i) => {
          const dx = (px - p.x) / p.r;
          const dy = (py - p.y) / p.r;
          const wob = (fbm(px / (p.r * 0.42) + p.x, py / (p.r * 0.42) + p.y, 4) - 0.5) * 0.75;
          const d = Math.hypot(dx, dy) + wob;
          if (d >= 1) return;
          const nz = Math.sqrt(1 - Math.min(1, Math.max(0, d)) ** 2);
          const l = (dx * s[0] + dy * s[1] + nz * s[2]) * 0.5 + 0.5 + wob * 0.35;
          const height = clamp((y - py) / h);
          const c = ramp(
            [
              [0.28, shade],
              [0.55, mid],
              [0.8, lit],
            ],
            l * 0.8 + height * 0.28,
          );
          const foot = smooth(0.0, 0.42, height);
          const a = smooth(0, 0.13, 1 - d) * alpha;
          const edge = rim
            ? smooth(0.62, 0.95, d) * clamp(-(dx * -s[0] + dy * -s[1]) + 0.1) * 0.7
            : 0;
          this.mix(
            i,
            c.map((v, k) => lerp(lerp(haze[k], v, 0.25 + 0.75 * foot), rim ? rim[k] : v, edge)),
            a * lerp(0.35, 1, foot),
          );
        },
        [p.x - R, p.y - R, p.x + R, Math.min(p.y + R, y + 20)],
      );
    }
  }

  /**
   * Limestone islands standing on `foot`: `rocks` is [x, half width, height], lit from the left or
   * right (`from` -1 or 1), with trees on the gentle parts.
   */
  rocks({ rocks, foot, base, light, trees, haze, mist = 0.4, from = 1, seed = 1, rough = 1 }) {
    const top = (x) => {
      let best = 0;
      for (const [cx, half, height] of rocks) {
        const t = Math.abs(x - cx) / half;
        if (t < 1) best = Math.max(best, height * (1 - t ** 2.6) ** 0.62);
      }
      if (!best) return 0;
      return (
        best * (0.84 + 0.3 * fbm(x / (52 * rough) + seed, seed, 5)) +
        (noise(x / 9 + seed, 3) - 0.5) * 8 * Math.min(1, best / 60)
      );
    };
    const tallest = Math.max(...rocks.map((r) => r[2])) * 1.2;
    const cols = new Map();
    const height = (x) => {
      const key = Math.round(x * 2);
      let v = cols.get(key);
      if (v === undefined) {
        v = top(key / 2);
        cols.set(key, v);
      }
      return v;
    };
    this.each(
      (x, y, i) => {
        const t = height(x);
        const up = foot - y;
        if (t <= 2 || up > t) return;
        const slope = clamp(((height(x - 14) - height(x + 14)) / 60) * from * 0.5 + 0.5);
        const cracks = fbm(x / 26 + seed, y / 74 + fbm(x / 60, y / 60, 2) * 2, 5);
        const l = clamp(slope * 0.55 + (cracks - 0.5) * 1.35 + 0.26);
        let c = base.map((b, k) => lerp(b, light[k], l));
        const green = smooth(0.47, 0.6, fbm(x / 34 + seed * 5, y / 30, 5) + (up / t - 0.6) * 0.32);
        const leaf = 0.65 + 0.7 * fbm(x / 8, y / 7, 3);
        c = c.map((v, k) => lerp(v, trees[k] * leaf + light[k] * l * 0.18, green * 0.9));
        const m = clamp(mist + (1 - mist) * 0.6 * (1 - smooth(0, 0.55 * tallest, up)) ** 2);
        this.mix(
          i,
          c.map((v, k) => lerp(v, haze[k], m)),
          smooth(0, 3, t - up),
        );
      },
      [0, foot - tallest, W, foot],
    );
  }

  /** A river of stars between two points, with dark dust down its middle. */
  river({ from, to, width, core, edge, dust, power, until }) {
    const d = [to[0] - from[0], to[1] - from[1]];
    const len = Math.hypot(...d);
    const [ux, uy] = [d[0] / len, d[1] / len];
    this.each(
      (x, y, i) => {
        const along = (x - from[0]) * ux + (y - from[1]) * uy;
        const off = (x - from[0]) * -uy + (y - from[1]) * ux + (fbm(along / 260, 4, 3) - 0.5) * 170;
        const t = off / width;
        const cloud = fbm(x / 120 + 3, y / 120, 6);
        const body = Math.exp(-t * t * 1.5) * (0.35 + 1.1 * cloud);
        const heart = Math.exp(-t * t * 9) * smooth(0.35, 0.75, cloud);
        const lane =
          smooth(0.52, 0.68, fbm(along / 150 + 8, off / 44, 5)) * Math.exp(-((t + 0.12) ** 2) * 7);
        const fade = 1 - smooth(until * 0.72, until, y);
        this.add(i, edge, body * power * 0.8 * fade);
        this.add(i, core, heart * power * fade);
        this.mix(i, dust, lane * 0.6 * fade);
      },
      [0, 0, W, until],
    );
  }

  /** Lays an SVG (the inside of one, in canvas units) over the picture. */
  async svg(body, { opacity = 1, blur = 0 } = {}) {
    const layer = await this.raster(body, blur);
    const d = this.data;
    for (let i = 0, j = 0; i < d.length; i += 3, j += 4) {
      const a = (layer[j + 3] / 255) * opacity;
      if (a === 0) continue;
      d[i] += (layer[j] / 255 - d[i]) * a;
      d[i + 1] += (layer[j + 1] / 255 - d[i + 1]) * a;
      d[i + 2] += (layer[j + 2] / 255 - d[i + 2]) * a;
    }
  }

  async raster(body, blur = 0) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${this.w}" height="${this.h}" viewBox="0 0 ${W} ${H}">${body}</svg>`;
    let image = sharp(Buffer.from(svg)).ensureAlpha();
    if (blur * this.scale > 0.3) image = image.blur(blur * this.scale);
    return image.raw().toBuffer();
  }

  /**
   * Water from `horizon` down: it mirrors the picture above and `mirrored` (an SVG of the boats upside
   * down at their waterlines), broken by ripples, over `deep`; `glitter` is light dancing under a sun or moon.
   */
  async water({
    horizon,
    deep,
    near,
    mirrored = '',
    clear = 0.55,
    chop = 1,
    glitter,
    crest,
    foam = 0.12,
    glowLine,
  }) {
    const above = this.data.slice();
    const boats = mirrored ? await this.raster(mirrored) : null;
    const depth = H - horizon;
    this.each(
      (x, y, i) => {
        const p = (y - horizon) / depth;
        const z = 1 / (p + 0.045);
        const u = ((x - W / 2) * z) / 1000;
        const v = z * 2.1;
        const wave = fbm(u * 1.5 + 40, v * 6 + fbm(u * 0.8, v * 2, 2) * 2, 4) - 0.5;
        const fine = noise(u * 5 + 9, v * 21) - 0.5;
        const swell = wave + fine * 0.45;
        const dy = swell * chop * (14 + 250 * p);
        const dx = fine * chop * (6 + 46 * p);
        const c = this.sample(
          above,
          x + dx,
          clamp(horizon - (y - horizon) * 0.92 - 3 + dy, 0, horizon - 2),
        );
        const body = deep.map((d, k) => lerp(d, near[k], smooth(0, 1, p)));
        const mirror = lerp(0.94, clear * 0.55, smooth(0, 0.9, p));
        let out = body.map((b, k) => lerp(b, c[k], mirror));
        if (boats) {
          const bx = clamp(Math.round((x + dx * 1.4) * this.scale), 0, this.w - 1);
          const by = clamp(Math.round((y + dy * 0.35) * this.scale), 0, this.h - 1);
          const j = (by * this.w + bx) * 4;
          const a = (boats[j + 3] / 255) * 0.72;
          out = out.map((o, k) => lerp(o, (boats[j + k] / 255) * 0.7 + body[k] * 0.22, a));
        }
        const tone = 1 + swell * (0.35 + 0.5 * p);
        out = out.map((o) => o * tone);
        const lip = smooth(0.1, 0.34, swell) * (0.12 + foam);
        out = out.map((o, k) => lerp(o, crest[k], lip));
        if (glitter) {
          const spread = glitter.width * (0.25 + 1.5 * p) + 14;
          const band = Math.exp(-(((x - glitter.x) / spread) ** 2));
          const spark = smooth(0.06, 0.3, swell + (band - 0.6) * 0.18) * band * glitter.power;
          out = out.map((o, k) => o + glitter.colour[k] * spark);
        }
        if (glowLine) {
          const ridge = Math.abs(fbm(u * 0.75 + 3, v * 3.4 + fbm(u * 1.4, v, 3) * 1.6, 4) - 0.5);
          const line = (1 - smooth(0, 0.055, ridge)) * smooth(0.03, 0.4, p);
          const speck = noise(x / 5, y / 4) > 0.86 ? 0.5 : 0;
          out = out.map(
            (o, k) => o + glowLine[k] * (line * (0.55 + fine) + speck * line + 0.05 * p),
          );
        }
        this.data.set(out, i);
      },
      [0, horizon, W, H],
    );
  }

  /**
   * The deck the character stands on, seen in perspective: its far edge at `far`, its right edge
   * running from `right` at the bottom towards the vanishing point. `kind` is wood or stone.
   */
  deck({
    horizon,
    far,
    right,
    vanish,
    kind,
    base,
    light,
    gap,
    lamp,
    side,
    wet = 0,
    thick = 46,
    tint,
  }) {
    const above = wet ? this.data.slice() : null;
    const edgeAt = (y) => vanish + ((right - vanish) * (y - horizon)) / (H - horizon);
    this.each(
      (x, y, i) => {
        const edge = edgeAt(y);
        const wobble = (noise(y / 26, 5) - 0.5) * 7 * (y / H);
        if (x > edge + wobble || y < far) {
          // The side of the deck, under its right and far edges.
          const top = Math.max(far, horizon + ((x - vanish) * (H - horizon)) / (right - vanish));
          const drop = thick * ((top - horizon) / (H - horizon)) * 1.25;
          if (x > edge && y > top && y < top + drop) {
            const v = (y - top) / drop;
            const g = 0.75 + 0.5 * fbm(x / 60, y / 5, 3);
            this.mix(
              i,
              side.map((c) => c * g * (1 - v * 0.6)),
              1,
            );
          } else if (x > edge && y >= top + drop && y < top + drop * 2.6) {
            this.mix(
              i,
              side.map((c) => c * 0.35),
              0.55 * (1 - (y - top - drop) / (drop * 1.6)),
            );
          }
          return;
        }
        const d = y - horizon;
        const Z = 1000 / d;
        const X = ((x - vanish) / d) * 3.1;
        let tone;
        let seam;
        if (kind === 'wood') {
          const row = Z * 7.2;
          const id = Math.floor(row);
          const f = row - id;
          const width = 0.05 + 0.02 * Z;
          const joint = Math.abs(((X + hash(id, 7) * 4) % 4) - 2);
          seam = Math.max(
            1 - smooth(0, width, Math.min(f, 1 - f)),
            (1 - smooth(0.0, 0.018, joint)) * 0.8,
          );
          const grain = fbm(X * 1.4 + id * 13, f * 5 + id * 3, 4);
          const nail =
            Math.hypot((joint - 0.09) * 3.2, (Math.abs(f - 0.5) - 0.24) * 0.9) < 0.045 ? 0.5 : 0;
          tone = 0.62 + (hash(id, 3) - 0.5) * 0.36 + (grain - 0.5) * 0.95 - nail;
        } else {
          const row = Z * 3.4;
          const id = Math.floor(row);
          const f = row - id;
          const col = X * 1.05 + (id % 2) * 0.5 + hash(id, 1) * 0.3;
          const cid = Math.floor(col);
          const g = col - cid;
          const rag = (fbm(X * 7, row * 7, 3) - 0.5) * 0.1;
          const m = Math.min(Math.min(f, 1 - f), Math.min(g, 1 - g) * 1.25) + rag;
          seam = 1 - smooth(0.03, 0.1 + 0.012 * Z, m);
          tone =
            0.6 +
            (hash(cid, id) - 0.5) * 0.4 +
            (fbm(X * 5, row * 5, 5) - 0.5) * 0.8 +
            smooth(0.1, 0.16, m) * (1 - smooth(0.16, 0.26, m)) * 0.12;
        }
        let c = base.map((b, k) => lerp(b, light[k], clamp(tone)));
        c = c.map((v, k) => lerp(v, gap[k], clamp(seam) * 0.85));
        if (wet) {
          const n = fbm(X * 1.7, Z * 5, 4);
          const pool = smooth(0.42, 0.62, n);
          const r = this.sample(
            above,
            x + (n - 0.5) * 60,
            horizon - (y - far) * 1.1 - 6 + (noise(x / 7, y / 3) - 0.5) * 26,
          );
          c = c.map((v, k) => lerp(v, r[k] * 0.95, wet * (0.25 + 0.65 * pool)));
        }
        if (lamp) {
          const l =
            1 /
            (1 +
              (((x - lamp.x) / lamp.size) ** 2 + ((y - lamp.y) / (lamp.size * 0.45)) ** 2) * 1.6);
          c = c.map(
            (v, k) => v * lerp(1, 1 + lamp.colour[k] * lamp.power, l) + lamp.colour[k] * l * 0.06,
          );
        }
        const rim = 1 - smooth(0, 9, edge + wobble - x);
        c = c.map((v, k) => lerp(v, light[k] * 1.12, rim * 0.5));
        if (tint) c = c.map((v, k) => lerp(v, tint[k], 0.3 * (1 - smooth(far, far + 90, y))));
        this.mix(i, c, smooth(far, far + 3, y));
      },
      [0, far, W, H],
    );
  }

  /** Low mist drifting between two heights. */
  mist({ y, spread, colour, alpha, seed = 0 }) {
    this.each(
      (x, py, i) => {
        const band = Math.exp(-(((py - y) / spread) ** 2));
        this.mix(i, colour, band * alpha * (0.35 + 0.9 * fbm(x / 330 + seed, py / 70, 4)));
      },
      [0, y - spread * 2.4, W, y + spread * 2.4],
    );
  }

  /**
   * Brush strokes: every pixel takes the mean of the calmest of the four squares it is a corner of
   * (a Kuwahara filter), so detail turns into flat dabs with sharp edges.
   */
  brush(radius) {
    const r = Math.max(1, Math.round(radius * this.scale));
    const { w, h, data } = this;
    const iw = w + 1;
    const sums = [0, 1, 2, 3].map(() => new Float64Array(iw * (h + 1)));
    for (let y = 0; y < h; y++) {
      const row = [0, 0, 0, 0];
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 3;
        const [a, b, c] = [data[i], data[i + 1], data[i + 2]];
        const l = a * 0.3 + b * 0.59 + c * 0.11;
        row[0] += a;
        row[1] += b;
        row[2] += c;
        row[3] += l * l;
        const o = (y + 1) * iw + x + 1;
        for (let k = 0; k < 4; k++) sums[k][o] = sums[k][o - iw] + row[k];
      }
    }
    const out = new Float32Array(data.length);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let best = Number.POSITIVE_INFINITY;
        const i = (y * w + x) * 3;
        for (let q = 0; q < 4; q++) {
          const x0 = Math.max(0, q & 1 ? x : x - r);
          const y0 = Math.max(0, q & 2 ? y : y - r);
          const x1 = Math.min(w, (q & 1 ? x + r : x) + 1);
          const y1 = Math.min(h, (q & 2 ? y + r : y) + 1);
          const area = (x1 - x0) * (y1 - y0);
          const box = (t) =>
            (t[y1 * iw + x1] - t[y0 * iw + x1] - t[y1 * iw + x0] + t[y0 * iw + x0]) / area;
          const [a, b, c] = [box(sums[0]), box(sums[1]), box(sums[2])];
          const l = a * 0.3 + b * 0.59 + c * 0.11;
          const spread = box(sums[3]) - l * l;
          if (spread < best) {
            best = spread;
            out[i] = a;
            out[i + 1] = b;
            out[i + 2] = c;
          }
        }
      }
    this.data = out;
  }

  /** Bright parts bleed light into what is around them. */
  async bloom({ from = 0.7, size = 26, power = 0.5 }) {
    const { w, h, data } = this;
    const bright = Buffer.alloc(w * h * 3);
    for (let i = 0; i < data.length; i += 3) {
      const l = Math.max(data[i], data[i + 1], data[i + 2]);
      const k = smooth(from, 1.15, l) * 255;
      for (let c = 0; c < 3; c++) bright[i + c] = clamp(data[i + c]) * k;
    }
    const raw = { raw: { width: w, height: h, channels: 3 } };
    const blurred = await sharp(bright, raw)
      .blur(Math.max(0.4, size * this.scale))
      .raw()
      .toBuffer();
    for (let i = 0; i < data.length; i++)
      data[i] += (blurred[i] / 255) * power * (1 - clamp(data[i]) * 0.5);
  }

  /** The finished picture, with a little grain so the sky does not band. */
  image() {
    const out = Buffer.alloc(this.data.length);
    for (let i = 0; i < out.length; i++)
      out[i] = clamp(this.data[i] + (hash(i, 11) - 0.5) * 0.012) * 255 + 0.5;
    return sharp(out, { raw: { width: this.w, height: this.h, channels: 3 } });
  }
}
