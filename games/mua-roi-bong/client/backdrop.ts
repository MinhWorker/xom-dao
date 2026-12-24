/** What stands still: the dark room, the bamboo frame, and the cloth stretched in it. */
import { FRAME, type Layout } from './layout.js';

export interface Look {
  /** The cloth, plain and where it is worn. */
  cloth: [string, string];
  /** The room, from the lamp's light to the dark. */
  room: [string, string];
  /** The first lamp's light. */
  lamp: string;
  /** What is woven into the cloth along its hem. */
  hem: string;
}

/** One for each chapter. */
export const LOOKS: readonly Look[] = [
  { cloth: ['#f3e2c0', '#d9b98a'], room: ['#4a2f22', '#17100f'], lamp: '#ffb765', hem: '#b5532f' },
  { cloth: ['#f1e6d2', '#c8c49c'], room: ['#1f4440', '#0a1615'], lamp: '#ffc070', hem: '#1f7a6c' },
  { cloth: ['#f6dcc0', '#dba98a'], room: ['#5a1f22', '#1a090d'], lamp: '#ffb060', hem: '#a3262a' },
  { cloth: ['#efeae2', '#cfc6c6'], room: ['#2c2b52', '#0d0c1d'], lamp: '#ffa04a', hem: '#3f3f8f' },
  { cloth: ['#f4e6b8', '#d8b46a'], room: ['#432052', '#130818'], lamp: '#ffbe62', hem: '#8a2a6a' },
];
/** The second lamp burns behind green glass. */
export const SECOND = '#3fb7ff';

const canvasOf = (width: number, height: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return [canvas, canvas.getContext('2d') as CanvasRenderingContext2D] as const;
};
/** Always the same random numbers. */
const dice = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

/** Hand-woven cloth, 12 by 10, with a woven hem. */
export function weave(look: Look): HTMLCanvasElement {
  const [canvas, g] = canvasOf(1080, 900);
  const next = dice(77);
  g.fillStyle = look.cloth[0];
  g.fillRect(0, 0, 1080, 900);
  for (let i = 0; i < 26; i++) {
    const [x, y, r] = [next() * 1080, next() * 900, 90 + next() * 260];
    const spot = g.createRadialGradient(x, y, 0, x, y, r);
    spot.addColorStop(0, `${look.cloth[1]}40`);
    spot.addColorStop(1, `${look.cloth[1]}00`);
    g.fillStyle = spot;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Threads, some thicker than others.
  for (let x = 0; x < 1080; x += 3) {
    g.fillStyle = `rgb(90 60 30 / ${0.02 + next() * 0.07})`;
    g.fillRect(x, 0, 1, 900);
  }
  for (let y = 0; y < 900; y += 3) {
    g.fillStyle = `rgb(255 250 235 / ${0.03 + next() * 0.1})`;
    g.fillRect(0, y, 1080, 1);
  }
  for (const y of [18, 866]) {
    g.fillStyle = `${look.hem}b0`;
    g.fillRect(0, y, 1080, 3);
    g.fillRect(0, y + 13, 1080, 3);
    for (let x = 6; x < 1080; x += 18) {
      g.beginPath();
      g.moveTo(x, y + 12);
      g.lineTo(x + 6, y + 4);
      g.lineTo(x + 12, y + 12);
      g.fill();
    }
  }
  return canvas;
}

function pole(g: CanvasRenderingContext2D, length: number, thick: number, seed: number) {
  const next = dice(seed);
  const skin = g.createLinearGradient(0, -thick / 2, 0, thick / 2);
  skin.addColorStop(0, '#8a6a34');
  skin.addColorStop(0.3, '#d9b66a');
  skin.addColorStop(0.65, '#a87c3a');
  skin.addColorStop(1, '#4a3118');
  g.fillStyle = skin;
  g.beginPath();
  g.roundRect(0, -thick / 2, length, thick, thick * 0.3);
  g.fill();
  for (let x = thick * (2 + next() * 3); x < length - thick; x += thick * (6 + next() * 2.5)) {
    g.fillStyle = '#e8cb86';
    g.fillRect(x, -thick * 0.56, thick * 0.2, thick * 1.12);
    g.fillStyle = 'rgb(50 28 10 / 0.6)';
    g.fillRect(x + thick * 0.2, -thick * 0.52, thick * 0.14, thick * 1.04);
  }
}

/** The room and the frame for one window; `lamp` is where the light comes from (px). */
export function paintRoom(
  look: Look,
  layout: Layout,
  width: number,
  height: number,
  sharp: number,
  lamp: { x: number; y: number },
): HTMLCanvasElement {
  const [canvas, g] = canvasOf(width * sharp, height * sharp);
  g.scale(sharp, sharp);
  const { wall, tall } = layout;
  const reach = Math.max(width, height);
  const dark = g.createRadialGradient(
    lamp.x,
    lamp.y,
    0,
    lamp.x,
    lamp.y,
    reach * (tall ? 0.62 : 0.7),
  );
  dark.addColorStop(0, look.room[0]);
  dark.addColorStop(1, look.room[1]);
  g.fillStyle = dark;
  g.fillRect(0, 0, width, height);
  // A wall of boards.
  const next = dice(5);
  const board = Math.max(56, reach * 0.075);
  for (let x = -next() * board; x < width; x += board * (0.85 + next() * 0.3)) {
    g.fillStyle = `rgb(0 0 0 / ${0.05 + next() * 0.13})`;
    g.fillRect(x, 0, board * 0.9, height);
    g.fillStyle = 'rgb(0 0 0 / 0.4)';
    g.fillRect(x, 0, 2, height);
    g.fillStyle = 'rgb(255 220 170 / 0.035)';
    g.fillRect(x + 2, 0, 1.5, height);
  }
  // The table's edge, on which the dials are.
  const table = g.createLinearGradient(0, height - 92, 0, height);
  table.addColorStop(0, 'rgb(0 0 0 / 0)');
  table.addColorStop(1, 'rgb(0 0 0 / 0.55)');
  g.fillStyle = table;
  g.fillRect(0, height - 92, width, 92);

  const { left, top } = wall;
  g.fillStyle = 'rgb(0 0 0 / 0.45)';
  g.beginPath();
  g.roundRect(
    left - FRAME - 3,
    top - FRAME + 5,
    wall.width + 2 * FRAME + 6,
    wall.height + 2 * FRAME,
    8,
  );
  g.fill();
  const over = FRAME * 1.1;
  const rods: [number, number, number, number][] = [
    [left - FRAME / 2, top - FRAME - over, Math.PI / 2, wall.height + 2 * FRAME + 2 * over],
    [
      left + wall.width + FRAME / 2,
      top - FRAME - over,
      Math.PI / 2,
      wall.height + 2 * FRAME + 2 * over,
    ],
    [left - FRAME - over, top - FRAME / 2, 0, wall.width + 2 * FRAME + 2 * over],
    [left - FRAME - over, top + wall.height + FRAME / 2, 0, wall.width + 2 * FRAME + 2 * over],
  ];
  rods.forEach(([x, y, turn, length], i) => {
    g.save();
    g.translate(x, y);
    g.rotate(turn);
    pole(g, length, FRAME, 11 + i);
    g.restore();
  });
  // Rattan where the poles cross.
  for (const x of [left - FRAME / 2, left + wall.width + FRAME / 2]) {
    for (const y of [top - FRAME / 2, top + wall.height + FRAME / 2]) {
      g.strokeStyle = '#6d3f1c';
      g.lineWidth = 3;
      for (const d of [-4, 0, 4]) {
        g.beginPath();
        g.moveTo(x - 8 + d, y - 8 - d);
        g.lineTo(x + 8 + d, y + 8 - d);
        g.stroke();
      }
    }
  }
  return canvas;
}
