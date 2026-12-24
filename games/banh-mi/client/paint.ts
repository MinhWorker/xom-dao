/** The brush: flat shapes in two or three tones, as on a hand-painted shop sign. */
export type Ctx = CanvasRenderingContext2D;

/** A steady random number for a place in a picture, 0 to 1. */
export function noise(a: number, b = 0): number {
  let h = Math.imul((a * 374761 + b * 668265) | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function box(ctx: Ctx, color: string, x: number, y: number, w: number, h: number, r = 0) {
  ctx.fillStyle = color;
  ctx.beginPath();
  if (r) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
  ctx.fill();
}

export function oval(ctx: Ctx, color: string, x: number, y: number, rx: number, ry = rx, turn = 0) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  ctx.fill();
}

/** A filled polygon from a flat list of points. */
export function poly(ctx: Ctx, color: string, ...points: number[]) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < points.length; i += 2)
    ctx.lineTo(points[i] as number, points[i + 1] as number);
  ctx.closePath();
  ctx.fill();
}

export function path(ctx: Ctx, color: string, d: string) {
  ctx.fillStyle = color;
  ctx.fill(new Path2D(d));
}

export function line(ctx: Ctx, color: string, width: number, ...points: number[]) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i < points.length; i += 2)
    ctx.lineTo(points[i] as number, points[i + 1] as number);
  ctx.stroke();
}

export function stroke(ctx: Ctx, color: string, width: number, d: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(new Path2D(d));
}

/** Draws with its own origin, scale and turn. */
export function at(
  ctx: Ctx,
  x: number,
  y: number,
  draw: () => void,
  scale: number | [number, number] = 1,
  turn = 0,
) {
  ctx.save();
  ctx.translate(x, y);
  if (turn) ctx.rotate(turn);
  if (Array.isArray(scale)) ctx.scale(scale[0], scale[1]);
  else if (scale !== 1) ctx.scale(scale, scale);
  draw();
  ctx.restore();
}

export function fade(ctx: Ctx, y0: number, y1: number, ...stops: [number, string][]) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [t, color] of stops) g.addColorStop(t, color);
  return g;
}

export function sign(
  ctx: Ctx,
  text: string,
  color: string,
  x: number,
  y: number,
  size: number,
  align: CanvasTextAlign = 'center',
) {
  ctx.font = `400 ${size}px Bungee, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function canvasOf(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(w));
  canvas.height = Math.max(1, Math.ceil(h));
  return [canvas, canvas.getContext('2d') as Ctx];
}
