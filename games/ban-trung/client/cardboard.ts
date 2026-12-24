/** Everything made of cardboard that stands still: the box the eggs come down in and its lip. */
import { LINE_Y, WIDTH } from '../server/game/model.js';
import { HEIGHT, type Layout, LIP } from './layout.js';
import { lcg } from './skins.js';

type Ctx = CanvasRenderingContext2D;

export const CARD = '#c4935a';

function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const el = document.createElement('canvas');
  el.width = Math.max(1, Math.round(w));
  el.height = Math.max(1, Math.round(h));
  return [el, el.getContext('2d') as Ctx];
}

/** A tile of brown board: faint flutes under the paper, fibres and flecks. It repeats. */
export function paintBoard(size = 512, seed = 3, base = CARD): HTMLCanvasElement {
  const [el, c] = canvas(size, size);
  const rng = lcg(seed);
  c.fillStyle = base;
  c.fillRect(0, 0, size, size);
  for (let x = 0; x < size; x += 16) {
    const flute = c.createLinearGradient(x, 0, x + 16, 0);
    flute.addColorStop(0, 'rgb(90 52 18 / 0.13)');
    flute.addColorStop(0.5, 'rgb(255 226 176 / 0.1)');
    flute.addColorStop(1, 'rgb(90 52 18 / 0.13)');
    c.fillStyle = flute;
    c.fillRect(x, 0, 16, size);
  }
  const line = (n: number, long: number, colors: string[]) => {
    for (let i = 0; i < n; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const a = (rng() - 0.5) * 1.2;
      const far = long * (0.3 + rng());
      c.strokeStyle = colors[Math.floor(rng() * colors.length)] as string;
      c.lineWidth = 0.6 + rng() * 1.1;
      for (const dx of [0, -size, size]) {
        c.beginPath();
        c.moveTo(x + dx, y);
        c.lineTo(x + dx + Math.cos(a) * far, y + Math.sin(a) * far);
        c.stroke();
      }
    }
  };
  line(1500, 14, ['rgb(94 56 20 / 0.16)', 'rgb(255 232 190 / 0.17)', 'rgb(120 76 34 / 0.14)']);
  line(90, 8, ['rgb(70 38 12 / 0.4)', 'rgb(255 240 210 / 0.4)']);
  return el;
}

/** The cut edge of corrugated board: two liners and the wave between them. It repeats across. */
export function paintEdge(): HTMLCanvasElement {
  const [el, c] = canvas(256, 64);
  c.fillStyle = '#6d4520';
  c.fillRect(0, 0, 256, 64);
  c.strokeStyle = '#e2b985';
  c.lineWidth = 9;
  c.beginPath();
  for (let x = -8; x <= 264; x += 2) c.lineTo(x, 32 + 18 * Math.sin((x / 64) * Math.PI * 2));
  c.stroke();
  c.fillStyle = '#dcb27c';
  c.fillRect(0, 0, 256, 11);
  c.fillRect(0, 53, 256, 11);
  return el;
}

/** A felt-pen line through `points`, a little unsure, as a hand draws it. */
function pen(c: Ctx, points: [number, number][], width: number, color: string, seed = 5) {
  const rng = lcg(seed);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  points.forEach(([x, y], i) => {
    const next = points[i + 1];
    c.lineTo(x, y);
    if (!next) return;
    const steps = Math.max(1, Math.round(Math.hypot(next[0] - x, next[1] - y) / (width * 6)));
    for (let k = 1; k < steps; k++) {
      const t = k / steps;
      const off = () => (rng() - 0.5) * width * 0.7;
      c.lineTo(x + (next[0] - x) * t + off(), y + (next[1] - y) * t + off());
    }
  });
  c.stroke();
}

function tape(c: Ctx, x: number, y: number, w: number, h: number, turn: number) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.shadowColor = 'rgb(50 26 6 / 0.35)';
  c.shadowBlur = h * 0.2;
  c.shadowOffsetY = h * 0.06;
  c.fillStyle = 'rgb(233 214 160 / 0.82)';
  c.beginPath();
  const teeth = 6;
  c.moveTo(-w / 2, -h / 2);
  c.lineTo(w / 2, -h / 2);
  for (let i = 1; i <= teeth; i++)
    c.lineTo(w / 2 + (i % 2 ? h * 0.08 : 0), -h / 2 + (h * i) / teeth);
  c.lineTo(-w / 2, h / 2);
  for (let i = 1; i <= teeth; i++)
    c.lineTo(-w / 2 - (i % 2 ? h * 0.08 : 0), h / 2 - (h * i) / teeth);
  c.fill();
  c.shadowColor = 'transparent';
  c.fillStyle = 'rgb(255 255 255 / 0.16)';
  c.fillRect(-w / 2, -h * 0.3, w, h * 0.16);
  c.restore();
}

/** A hen a child drew: `s` is its size, `flip` turns it round. */
function hen(c: Ctx, x: number, y: number, s: number, flip: boolean, color: string) {
  c.save();
  c.translate(x, y);
  c.scale(flip ? -s : s, s);
  const ink = (points: [number, number][], seed: number, col = color, w = 0.05) =>
    pen(c, points, w, col, seed);
  const curve = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number) =>
    Array.from({ length: 15 }, (_, i): [number, number] => {
      const a = a0 + ((a1 - a0) * i) / 14;
      return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
    });
  ink([[-0.85, -0.55], [-0.62, -0.12], ...curve(0, 0, 0.62, 0.5, Math.PI * 0.98, 0.1)], 3);
  ink(
    [
      [0.61, 0.05],
      [0.72, -0.4],
    ],
    4,
  );
  ink(curve(0.62, -0.62, 0.24, 0.24, 1.2, 1.2 + Math.PI * 2), 5);
  ink(
    [
      [-0.62, -0.12],
      [-0.2, -0.22],
      [0.2, -0.24],
      [0.45, -0.5],
    ],
    6,
  );
  ink(curve(-0.05, 0.02, 0.3, 0.22, 0.1, Math.PI * 0.95), 7);
  ink(
    [
      [0.86, -0.66],
      [1.05, -0.58],
      [0.85, -0.52],
    ],
    8,
    '#c8611a',
  );
  ink(
    [
      [0.45, -0.82],
      [0.5, -1],
      [0.6, -0.86],
      [0.68, -1.02],
      [0.78, -0.82],
    ],
    9,
    '#c22f24',
    0.07,
  );
  ink(
    [
      [-0.12, 0.5],
      [-0.12, 0.8],
      [0.02, 0.84],
    ],
    10,
    '#c8611a',
  );
  ink(
    [
      [0.16, 0.48],
      [0.16, 0.8],
      [0.3, 0.84],
    ],
    11,
    '#c8611a',
  );
  c.fillStyle = color;
  c.beginPath();
  c.arc(0.68, -0.66, 0.045, 0, 7);
  c.fill();
  c.restore();
}

/** Printed marks of a shipping box: this way up, and a glass. */
function print(c: Ctx, x: number, y: number, s: number) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.globalAlpha = 0.62;
  c.fillStyle = '#5b3414';
  for (const dx of [-0.42, 0.12]) {
    c.beginPath();
    c.moveTo(dx + 0.15, -0.5);
    c.lineTo(dx + 0.36, -0.18);
    c.lineTo(dx + 0.22, -0.18);
    c.lineTo(dx + 0.22, 0.32);
    c.lineTo(dx + 0.08, 0.32);
    c.lineTo(dx + 0.08, -0.18);
    c.lineTo(dx - 0.06, -0.18);
    c.fill();
  }
  c.fillRect(-0.5, 0.4, 1, 0.09);
  c.restore();
}

/** The child's painting at the back of the box: poster paint, a few clouds, the raw board at its rim. */
function backWall(c: Ctx, unit: number, height: number) {
  const w = WIDTH * unit;
  const rng = lcg(21);
  c.save();
  c.beginPath();
  c.rect(0, 0, w, height);
  c.clip();
  const sky = c.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#2f6f7c');
  sky.addColorStop(0.75, '#4a8f92');
  sky.addColorStop(1, '#6fa796');
  c.fillStyle = sky;
  c.fillRect(0, 0, w, height);
  c.lineCap = 'round';
  for (let i = 0; i < 230; i++) {
    const y = rng() * height;
    const x = rng() * w;
    const far = unit * (1.2 + rng() * 3.4);
    c.strokeStyle =
      rng() < 0.5
        ? `rgb(160 214 208 / ${0.03 + rng() * 0.06})`
        : `rgb(16 58 70 / ${0.03 + rng() * 0.07})`;
    c.lineWidth = unit * (0.12 + rng() * 0.3);
    c.beginPath();
    c.moveTo(x - far / 2, y);
    c.quadraticCurveTo(
      x,
      y + (rng() - 0.5) * unit * 0.5,
      x + far / 2,
      y + (rng() - 0.5) * unit * 0.4,
    );
    c.stroke();
  }
  const cloud = (x: number, y: number, s: number) => {
    c.fillStyle = 'rgb(214 238 230 / 0.2)';
    for (const [dx, dy, r] of [
      [-0.9, 0.1, 0.5],
      [-0.3, -0.18, 0.68],
      [0.45, -0.05, 0.58],
      [1, 0.14, 0.4],
    ] as const) {
      c.beginPath();
      c.ellipse(
        (x + dx * s) * unit,
        (y + dy * s) * unit,
        r * s * unit,
        r * s * 0.72 * unit,
        0,
        0,
        7,
      );
      c.fill();
    }
  };
  cloud(2.6, 7.4, 0.95);
  cloud(10.6, 8.2, 1.1);
  cloud(6.4, 5.2, 0.8);
  const inside = (x0: number, y0: number, x1: number, y1: number, alpha: number) => {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, `rgb(18 22 22 / ${alpha})`);
    g.addColorStop(1, 'rgb(18 22 22 / 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, height);
  };
  inside(0, 0, unit * 1.1, 0, 0.5);
  inside(w, 0, w - unit * 0.7, 0, 0.32);
  inside(0, 0, 0, unit * 2.6, 0.55);
  c.restore();
}

/** Everything behind the eggs, at the window's size. `dpr` is pixels per CSS pixel. */
export function paintBox(
  el: HTMLCanvasElement,
  layout: Layout,
  dpr: number,
  board: HTMLCanvasElement,
) {
  const { width, height, unit, left, top, wide } = layout;
  el.width = Math.round(width * dpr);
  el.height = Math.round(height * dpr);
  const c = el.getContext('2d') as Ctx;
  c.scale(dpr, dpr);
  const pattern = c.createPattern(board, 'repeat') as CanvasPattern;
  pattern.setTransform(new DOMMatrix().scale(Math.max(0.45, unit / 90)));
  c.fillStyle = pattern;
  c.fillRect(0, 0, width, height);
  const w = WIDTH * unit;

  // The front of the box, darker towards the window's rim.
  const rim = c.createRadialGradient(
    width / 2,
    height * 0.45,
    height * 0.5,
    width / 2,
    height * 0.45,
    Math.max(width, height) * 0.72,
  );
  rim.addColorStop(0, 'rgb(60 30 8 / 0)');
  rim.addColorStop(1, 'rgb(60 30 8 / 0.42)');
  c.fillStyle = rim;
  c.fillRect(0, 0, width, height);

  if (wide) {
    const gap = left;
    const right = left + w;
    const beyond = width - right;
    const s = Math.min(gap * 0.26, unit * 2.4);
    hen(c, gap * 0.5, height * 0.8, s, false, '#39424f');
    hen(c, width - beyond * 0.54, height * 0.86, s * 0.72, true, '#39424f');
    print(c, width - beyond * 0.32, height * 0.62, Math.min(beyond * 0.24, unit * 1.5));
    tape(c, left - unit * 0.1, height * 0.42, unit * 1.9, unit * 0.62, 0.08);
    tape(c, right + unit * 0.1, height * 0.3, unit * 1.7, unit * 0.62, -0.1);
  }

  c.save();
  c.translate(left, top);
  const deep = Math.min(height - top, HEIGHT * unit);
  backWall(c, unit, deep);
  // The cut rim of the window in the box: the wave of the board, lit from the upper left.
  const edge = Math.max(4, unit * 0.2);
  for (const [x, lit] of [
    [-edge, false],
    [w, true],
  ] as const) {
    c.fillStyle = lit ? '#e0b680' : '#8a5a2c';
    c.fillRect(x, 0, edge, deep);
    c.strokeStyle = lit ? '#8a5a2c' : '#5a3818';
    c.lineWidth = edge * 0.24;
    c.beginPath();
    for (let y = 0; y <= deep; y += 2) {
      c.lineTo(x + edge / 2 + Math.sin((y / edge) * 2.4) * edge * 0.26, y);
    }
    c.stroke();
  }
  // The line no egg may pass: red felt pen, in dashes.
  for (let i = 0; i < 14; i++) {
    const x = (0.2 + i * 0.97) * unit;
    pen(
      c,
      [
        [x, (LINE_Y + 0.5 + Math.sin(i * 1.7) * 0.03) * unit],
        [x + unit * 0.55, (LINE_Y + 0.5 + Math.sin(i * 2.3 + 1) * 0.03) * unit],
      ],
      unit * 0.1,
      '#d23a2a',
      i + 2,
    );
  }
  c.restore();
  if (!wide) {
    const s = unit * 1.7;
    const y = Math.max(top - unit * 1.7, 0);
    if (top > unit * 6) hen(c, width * 0.72, y, s, true, '#39424f');
    c.fillStyle = '#e0b680';
    c.fillRect(left, top + deep, w, edge);
  }
}

/** The lip the eggs come out from under, drawn over them. */
export function paintLip(
  el: HTMLCanvasElement,
  layout: Layout,
  dpr: number,
  board: HTMLCanvasElement,
) {
  const { width, unit, top, left } = layout;
  const deep = top + LIP * unit;
  const shade = unit * 0.35;
  el.width = Math.round(width * dpr);
  el.height = Math.round((deep + shade) * dpr);
  el.style.height = `${deep + shade}px`;
  const c = el.getContext('2d') as Ctx;
  c.scale(dpr, dpr);
  const shadow = c.createLinearGradient(0, deep, 0, deep + shade);
  shadow.addColorStop(0, 'rgb(20 12 4 / 0.5)');
  shadow.addColorStop(1, 'rgb(20 12 4 / 0)');
  c.fillStyle = shadow;
  c.fillRect(left, deep, WIDTH * unit, shade);
  const pattern = c.createPattern(board, 'repeat') as CanvasPattern;
  pattern.setTransform(new DOMMatrix().scale(Math.max(0.45, unit / 90)));
  c.fillStyle = pattern;
  c.fillRect(left - unit * 0.2, 0, WIDTH * unit + unit * 0.4, deep);
  const edge = Math.max(3, unit * 0.13);
  c.fillStyle = '#e8c08a';
  c.fillRect(left, deep - edge, WIDTH * unit, edge);
  c.strokeStyle = '#8a5a2c';
  c.lineWidth = edge * 0.3;
  c.beginPath();
  for (let x = 0; x <= WIDTH * unit; x += 2)
    c.lineTo(left + x, deep - edge / 2 + Math.sin((x / edge) * 1.8) * edge * 0.24);
  c.stroke();
}
