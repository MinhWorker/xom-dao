/** The brush all pictures share: flat poster colours, light from the upper left, a darker rim. */
export type Ctx = CanvasRenderingContext2D;

export function canvasOf(w: number, h: number): { canvas: HTMLCanvasElement; ctx: Ctx } {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w);
  canvas.height = Math.ceil(h);
  const ctx = canvas.getContext('2d') as Ctx;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  return { canvas, ctx };
}

type Rgb = [number, number, number];
export const rgb = (hex: string): Rgb => [
  Number.parseInt(hex.slice(1, 3), 16),
  Number.parseInt(hex.slice(3, 5), 16),
  Number.parseInt(hex.slice(5, 7), 16),
];
/** A colour part of the way to another. */
export function mix(a: string, b: string, t: number): string {
  const [x, y] = [rgb(a), rgb(b)];
  return `rgb(${x.map((v, i) => Math.round(v + ((y[i] ?? 0) - v) * t)).join(' ')})`;
}
export const dark = (hex: string, t = 0.4) => mix(hex, '#10202e', t);
export const light = (hex: string, t = 0.4) => mix(hex, '#fffbe8', t);

/** A closed shape through points, its corners rounded by `soft` (0 to 1). */
export function curve(points: readonly (readonly [number, number])[], soft = 1): Path2D {
  const path = new Path2D();
  const n = points.length;
  const at = (i: number) => points[(i + n) % n] as readonly [number, number];
  const k = soft / 6;
  path.moveTo(...at(0));
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    path.bezierCurveTo(
      p1[0] + (p2[0] - p0[0]) * k,
      p1[1] + (p2[1] - p0[1]) * k,
      p2[0] - (p3[0] - p1[0]) * k,
      p2[1] - (p3[1] - p1[1]) * k,
      p2[0],
      p2[1],
    );
  }
  path.closePath();
  return path;
}

/** The same shape above and below the middle line: points from nose to tail, the upper side only. */
export function mirrored(points: readonly (readonly [number, number])[], soft = 1): Path2D {
  const below = points.map(([x, y]) => [x, -y] as const).reverse();
  return curve([...points, ...below.filter(([, y]) => y !== 0)], soft);
}

export function round(x: number, y: number, w: number, h: number, r: number): Path2D {
  const path = new Path2D();
  path.roundRect(x, y, w, h, r);
  return path;
}

export function disc(x: number, y: number, rx: number, ry = rx, turn = 0): Path2D {
  const path = new Path2D();
  path.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  return path;
}

interface Look {
  /** Width of the rim; 0 for none. */
  rim?: number;
  /** How strong its light and shade are. */
  form?: number;
}

/** Fills a shape with a colour, shades it across, and draws its rim. */
export function solid(c: Ctx, path: Path2D, colour: string, { rim = 0.05, form = 1 }: Look = {}) {
  c.save();
  c.fillStyle = colour;
  c.fill(path);
  c.clip(path);
  const shade = c.createLinearGradient(-0.7, -0.8, 0.7, 0.8);
  shade.addColorStop(0, `rgb(255 251 226 / ${0.42 * form})`);
  shade.addColorStop(0.42, 'rgb(255 251 226 / 0)');
  shade.addColorStop(0.58, 'rgb(12 28 48 / 0)');
  shade.addColorStop(1, `rgb(12 28 48 / ${0.42 * form})`);
  c.fillStyle = shade;
  c.fillRect(-3, -3, 6, 6);
  c.restore();
  if (rim) line(c, path, dark(colour, 0.62), rim);
}

export function line(c: Ctx, path: Path2D, colour: string, width: number) {
  c.strokeStyle = colour;
  c.lineWidth = width;
  c.stroke(path);
}

export function stroke(
  c: Ctx,
  points: readonly (readonly [number, number])[],
  colour: string,
  width: number,
) {
  c.beginPath();
  points.forEach(([x, y], i) => {
    if (i) c.lineTo(x, y);
    else c.moveTo(x, y);
  });
  c.strokeStyle = colour;
  c.lineWidth = width;
  c.stroke();
}

/** Draws inside a shape only. */
export function within(c: Ctx, path: Path2D, paint: () => void) {
  c.save();
  c.clip(path);
  paint();
  c.restore();
}

/** Repeatable chance for a painter. */
export function chance(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A conical hat from above. */
export function hat(c: Ctx, x: number, y: number, r: number) {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  c.fillStyle = 'rgb(12 28 48 / 0.35)';
  c.fill(disc(0.14, 0.18, 1.02));
  solid(c, disc(0, 0, 1), '#ecd59a', { rim: 0.1, form: 0.9 });
  for (const ring of [0.76, 0.52, 0.28]) line(c, disc(0, 0, ring), 'rgb(146 104 46 / 0.55)', 0.06);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    stroke(
      c,
      [
        [Math.cos(a) * 0.1, Math.sin(a) * 0.1],
        [Math.cos(a) * 0.95, Math.sin(a) * 0.95],
      ],
      'rgb(146 104 46 / 0.28)',
      0.04,
    );
  }
  c.fillStyle = '#c8323c';
  c.fill(disc(0, 0, 0.13));
  c.restore();
}
