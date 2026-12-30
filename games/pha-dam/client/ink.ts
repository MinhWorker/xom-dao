/** The hand of a woodcut: flat colour printed a little beside its black line, on fibrous paper. */

/** The colours of Đông Hồ prints: shell white, brick red, pagoda-flower yellow, indigo, leaf green and bamboo-leaf black. */
export const DYE = {
  ink: '#241c17',
  shell: '#fdf5e0',
  paper: '#f2e2bd',
  red: '#cf3f27',
  brick: '#a9321f',
  pink: '#eb9d86',
  yellow: '#efb02e',
  straw: '#f6d57d',
  green: '#4f8a4c',
  leaf: '#8fb04a',
  jade: '#2f7467',
  indigo: '#2b4a78',
  sky: '#86aebd',
  brown: '#8a5a33',
  fur: '#9b8a76',
  stone: '#a7a395',
} as const;

export type Pen = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** A repeatable source of chance, so that a print comes out the same each time. */
export function chance(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** How far colour lies beside its line, in the painter's units. */
let slip = 0.03;
export function setSlip(to: number) {
  slip = to;
}

/** Fills a shape a little off its place, then draws its line. */
export function print(
  pen: Pen,
  path: Path2D,
  fill: string | null,
  line = 0.07,
  ink: string = DYE.ink,
) {
  if (fill) {
    pen.save();
    pen.translate(slip, slip * 0.7);
    pen.fillStyle = fill;
    pen.fill(path);
    pen.restore();
  }
  if (line > 0) {
    pen.strokeStyle = ink;
    pen.lineWidth = line;
    pen.lineJoin = 'round';
    pen.lineCap = 'round';
    pen.stroke(path);
  }
}

export function line(pen: Pen, d: string | Path2D, width: number, ink: string = DYE.ink) {
  pen.strokeStyle = ink;
  pen.lineWidth = width;
  pen.lineJoin = 'round';
  pen.lineCap = 'round';
  pen.stroke(typeof d === 'string' ? new Path2D(d) : d);
}

export function dot(pen: Pen, x: number, y: number, rx: number, fill: string, ry = rx, turn = 0) {
  pen.fillStyle = fill;
  pen.beginPath();
  pen.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  pen.fill();
}

export function oval(x: number, y: number, rx: number, ry = rx, turn = 0): Path2D {
  const path = new Path2D();
  path.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  return path;
}

/** A box whose edges a knife cut: each corner is off by up to `rough`. */
export function carved(w: number, h: number, rough: number, seed: number): Path2D {
  const rest = chance(seed);
  const off = () => (rest() - 0.5) * rough;
  const path = new Path2D();
  const spots: [number, number][] = [
    [-w / 2, -h / 2],
    [0, -h / 2],
    [w / 2, -h / 2],
    [w / 2, 0],
    [w / 2, h / 2],
    [0, h / 2],
    [-w / 2, h / 2],
    [-w / 2, 0],
  ];
  spots.forEach(([x, y], i) => {
    if (i) path.lineTo(x + off(), y + off());
    else path.moveTo(x + off(), y + off());
  });
  path.closePath();
  return path;
}

export function polygon(...spots: readonly (readonly [number, number])[]): Path2D {
  const path = new Path2D();
  spots.forEach(([x, y], i) => {
    if (i) path.lineTo(x, y);
    else path.moveTo(x, y);
  });
  path.closePath();
  return path;
}

export function sheet(
  width: number,
  height: number,
): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(width));
  canvas.height = Math.max(1, Math.ceil(height));
  return [canvas, canvas.getContext('2d') as CanvasRenderingContext2D];
}

let grain: HTMLCanvasElement | null = null;
/** Paper made of bark: fibres and specks of shell, to lay over a colour. */
function fibres(): HTMLCanvasElement {
  if (grain) return grain;
  const side = 360;
  const [canvas, pen] = sheet(side, side);
  const rest = chance(11);
  for (let i = 0; i < 420; i++) {
    const [x, y, turn, long] = [rest() * side, rest() * side, rest() * Math.PI, 4 + rest() * 15];
    pen.strokeStyle = rest() < 0.55 ? 'rgb(96 62 26 / 0.075)' : 'rgb(255 252 240 / 0.13)';
    pen.lineWidth = 0.5 + rest() * 0.7;
    for (const [ox, oy] of [
      [0, 0],
      [-side, 0],
      [0, -side],
    ] as const) {
      pen.beginPath();
      pen.moveTo(x + ox, y + oy);
      pen.quadraticCurveTo(
        x + ox + Math.cos(turn) * long * 0.5 + 4 * rest(),
        y + oy + Math.sin(turn) * long * 0.5,
        x + ox + Math.cos(turn) * long,
        y + oy + Math.sin(turn) * long,
      );
      pen.stroke();
    }
  }
  for (let i = 0; i < 700; i++)
    dot(pen, rest() * side, rest() * side, 0.3 + rest() * 0.6, 'rgb(255 255 250 / 0.28)');
  grain = canvas;
  return canvas;
}

/** Lays paper fibres over what is already there and nowhere else. */
export function texture(pen: CanvasRenderingContext2D, scale = 1) {
  const pattern = pen.createPattern(fibres(), 'repeat');
  if (!pattern) return;
  pattern.setTransform(new DOMMatrix().scale(scale));
  pen.save();
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.globalCompositeOperation = 'source-atop';
  pen.fillStyle = pattern;
  pen.fillRect(0, 0, pen.canvas.width, pen.canvas.height);
  pen.restore();
}
