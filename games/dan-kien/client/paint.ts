/** Brushes for things seen from right above, lit from the upper left. */

export type Ctx = CanvasRenderingContext2D;
/** Light, middle and dark of one material. */
export type Dye = readonly [string, string, string];

export function canvasOf(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(w));
  canvas.height = Math.max(1, Math.ceil(h));
  return { canvas, ctx: canvas.getContext('2d') as Ctx };
}

/** A repeatable random source, so a picture is the same each time it is painted. */
export function dice(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const disc = (x: number, y: number, r: number) => {
  const p = new Path2D();
  p.arc(x, y, r, 0, Math.PI * 2);
  return p;
};
export const oval = (x: number, y: number, rx: number, ry: number, turn = 0) => {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  return p;
};
export const slab = (x: number, y: number, w: number, h: number, r: number) => {
  const p = new Path2D();
  p.roundRect(x, y, w, h, r);
  return p;
};

/** A closed curve through points: x, y, x, y... */
export function smooth(pts: readonly number[]) {
  const p = new Path2D();
  const n = pts.length / 2;
  const at = (i: number) => {
    const k = ((i % n) + n) % n;
    return [pts[k * 2] as number, pts[k * 2 + 1] as number] as const;
  };
  const [ax, ay] = at(-1);
  const [bx, by] = at(0);
  p.moveTo((ax + bx) / 2, (ay + by) / 2);
  for (let i = 0; i < n; i++) {
    const [x, y] = at(i);
    const [nx, ny] = at(i + 1);
    p.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
  }
  p.closePath();
  return p;
}

/** An uneven round lump. */
export function lump(x: number, y: number, r: number, rough: number, seed: number, points = 9) {
  const roll = dice(seed);
  const pts: number[] = [];
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    const d = r * (1 - rough + roll() * rough * 2);
    pts.push(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  return smooth(pts);
}

/** Fills a shape as a rounded body of about radius `r` around x, y. */
export function body(c: Ctx, path: Path2D, x: number, y: number, r: number, dye: Dye, edge = 1) {
  const g = c.createRadialGradient(x - r * 0.36, y - r * 0.42, r * 0.05, x, y, r * 1.12);
  g.addColorStop(0, dye[0]);
  g.addColorStop(0.55, dye[1]);
  g.addColorStop(1, dye[2]);
  c.fillStyle = g;
  c.fill(path);
  if (!edge) return;
  // The side away from the light, and the thin bright line on the side towards it.
  c.save();
  c.clip(path);
  c.translate(r * 0.04, r * 0.05);
  for (const [color, wide, alpha] of [
    [dye[2], 0.26, 0.2],
    [dye[2], 0.14, 0.25],
    ['#ffffff', 0.12, 0.1],
    ['#ffffff', 0.05, 0.16],
  ] as const) {
    if (color === '#ffffff') c.translate(r * 0.012, r * 0.016);
    c.lineWidth = r * wide;
    c.strokeStyle = color;
    c.globalAlpha = alpha * edge;
    c.stroke(path);
  }
  c.restore();
}

export function gloss(c: Ctx, x: number, y: number, rx: number, ry: number, turn = -0.7, a = 0.6) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(rx, ry);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(255,255,255,${a})`);
  g.addColorStop(0.5, `rgba(255,255,255,${a * 0.6})`);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

export function line(c: Ctx, color: string, width: number, ...pts: number[]) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(pts[0] as number, pts[1] as number);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i] as number, pts[i + 1] as number);
  c.stroke();
}

export const curve = (d: string) => new Path2D(d);

/** A canvas casts shadows in its own dots, whatever its scale and turn: this is one map unit there. */
let dot = { size: 1, tall: false };
export function setLight(size: number, tall: boolean) {
  dot = { size, tall };
}

/** Paints with the shape's soft shadow under it, cast by x, y map units. */
export function casting(c: Ctx, blur: number, x: number, y: number, a: number, paint: () => void) {
  c.save();
  c.shadowColor = `rgba(40,18,8,${a})`;
  c.shadowBlur = blur * dot.size;
  c.shadowOffsetX = (dot.tall ? y : x) * dot.size;
  c.shadowOffsetY = (dot.tall ? -x : y) * dot.size;
  paint();
  c.restore();
}

/** Specks strewn over a round area. */
export function specks(
  c: Ctx,
  seed: number,
  n: number,
  r: number,
  colors: readonly string[],
  size: [number, number],
  squash = 1,
) {
  const roll = dice(seed);
  for (let i = 0; i < n; i++) {
    const a = roll() * Math.PI * 2;
    const d = Math.sqrt(roll()) * r;
    c.fillStyle = colors[Math.floor(roll() * colors.length)] as string;
    c.beginPath();
    const s = size[0] + roll() * (size[1] - size[0]);
    c.ellipse(Math.cos(a) * d, Math.sin(a) * d * squash, s, s * 0.7, roll() * 3, 0, Math.PI * 2);
    c.fill();
  }
}
