/** The ground, painted on canvases: the yard's 81 plots and the village's earth round them. */
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { SIZE } from '../server/game/model.js';

/** A seeded source of numbers from 0 to 1, so the picture is the same every time. */
export function dice(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** The yard with the strip round it where the pens are, in plots. */
export const YARD = SIZE + 1.6;

function sheet(px: number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = px;
  return { canvas, g: canvas.getContext('2d') as CanvasRenderingContext2D };
}

function texture(canvas: HTMLCanvasElement) {
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Specks and pebbles over a part of the picture. */
function specks(
  g: CanvasRenderingContext2D,
  rand: () => number,
  many: number,
  px: number,
  size: number,
  colors: readonly string[],
) {
  for (let i = 0; i < many; i++) {
    g.fillStyle = colors[Math.floor(rand() * colors.length)] as string;
    g.beginPath();
    const r = size * (0.4 + rand());
    g.ellipse(rand() * px, rand() * px, r, r * 0.7, rand() * 3, 0, 7);
    g.fill();
  }
}

/** A tuft of grass: blades from one foot. */
function tuft(
  g: CanvasRenderingContext2D,
  rand: () => number,
  x: number,
  y: number,
  s: number,
  color: string,
) {
  g.strokeStyle = color;
  g.lineWidth = s * 0.16;
  g.lineCap = 'round';
  g.beginPath();
  for (let i = -1; i <= 1; i++) {
    g.moveTo(x, y);
    g.quadraticCurveTo(
      x + i * s * 0.2,
      y - s * 0.5,
      x + i * s * (0.4 + rand() * 0.3),
      y - s * (0.7 + rand() * 0.4),
    );
  }
  g.stroke();
}

/** The yard: grass plots with earth between them, and a coloured strip along each pen
 * (`pens[side]`, clockwise from the bottom as the viewer sees it). */
export function yardTexture(px: number, pens: readonly (string | null)[]) {
  const { canvas, g } = sheet(px);
  const rand = dice(41);
  const unit = px / YARD;
  const edge = ((YARD - SIZE) / 2) * unit;
  g.fillStyle = '#b88a55';
  g.fillRect(0, 0, px, px);
  specks(g, rand, 5200, px, unit * 0.025, ['#a87a48', '#c79a63', '#9a6d3e', '#cfa671']);

  for (const [side, color] of pens.entries()) {
    if (!color) continue;
    g.save();
    g.translate(px / 2, px / 2);
    g.rotate((side * Math.PI) / 2);
    const y = px / 2 - edge;
    const half = (SIZE / 2) * unit;
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(
      -half + unit * 0.08,
      y + unit * 0.1,
      half * 2 - unit * 0.16,
      unit * 0.46,
      unit * 0.1,
    );
    g.fill();
    // A straw mat's weave over the colour.
    g.strokeStyle = 'rgba(255, 246, 214, 0.32)';
    g.lineWidth = unit * 0.03;
    g.beginPath();
    for (let x = -half + unit * 0.2; x < half - unit * 0.1; x += unit * 0.14) {
      g.moveTo(x, y + unit * 0.15);
      g.lineTo(x, y + unit * 0.51);
    }
    g.stroke();
    // Arrowheads pointing home.
    g.fillStyle = '#fff6d8';
    for (let i = -4; i <= 4; i += 2) {
      const x = i * unit;
      g.beginPath();
      g.moveTo(x - unit * 0.17, y + unit * 0.22);
      g.lineTo(x + unit * 0.17, y + unit * 0.22);
      g.lineTo(x, y + unit * 0.45);
      g.fill();
    }
    g.restore();
  }

  const greens = ['#7fae48', '#8ab850', '#76a644', '#91bd57'];
  for (let row = 0; row < SIZE; row++)
    for (let col = 0; col < SIZE; col++) {
      const x = edge + (col + 0.1) * unit;
      const y = edge + (row + 0.1) * unit;
      const s = unit * 0.8;
      g.save();
      g.fillStyle = 'rgba(70, 40, 14, 0.4)';
      g.beginPath();
      g.roundRect(x, y + unit * 0.035, s, s, unit * 0.13);
      g.fill();
      g.beginPath();
      g.roundRect(x, y, s, s, unit * 0.13);
      g.clip();
      g.fillStyle = greens[((row + col) % 2) * 2 + Math.floor(rand() * 2)] as string;
      g.fillRect(x, y, s, s);
      const light = g.createLinearGradient(x, y, x, y + s);
      light.addColorStop(0, 'rgba(240, 255, 170, 0.22)');
      light.addColorStop(0.2, 'rgba(240, 255, 170, 0)');
      light.addColorStop(1, 'rgba(30, 60, 10, 0.16)');
      g.fillStyle = light;
      g.fillRect(x, y, s, s);
      for (let i = 0; i < 16; i++)
        tuft(
          g,
          rand,
          x + rand() * s,
          y + (0.12 + rand() * 0.88) * s,
          unit * (0.06 + rand() * 0.05),
          rand() < 0.5 ? 'rgba(60, 100, 28, 0.42)' : 'rgba(196, 222, 120, 0.5)',
        );
      if (rand() < 0.2) {
        const fx = x + (0.15 + rand() * 0.7) * s;
        const fy = y + (0.15 + rand() * 0.7) * s;
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          g.fillStyle = '#fff7e2';
          g.beginPath();
          g.arc(
            fx + Math.cos(a) * unit * 0.028,
            fy + Math.sin(a) * unit * 0.028,
            unit * 0.021,
            0,
            7,
          );
          g.fill();
        }
        g.fillStyle = '#efb32f';
        g.beginPath();
        g.arc(fx, fy, unit * 0.018, 0, 7);
        g.fill();
      }
      g.restore();
    }
  // A flat stone where four plots meet: a fence's middle stands there.
  for (let row = 1; row < SIZE; row++)
    for (let col = 1; col < SIZE; col++) {
      const [x, y] = [edge + col * unit, edge + row * unit];
      g.fillStyle = 'rgba(70, 40, 14, 0.5)';
      g.beginPath();
      g.arc(x, y + unit * 0.018, unit * 0.062, 0, 7);
      g.fill();
      g.fillStyle = '#e3d3b0';
      g.beginPath();
      g.arc(x, y, unit * 0.055, 0, 7);
      g.fill();
    }
  return texture(canvas);
}

/** How many plots wide one repeat of the village's ground is. */
export const GROUND_SPAN = 9;

/** The village's ground, which repeats: trodden grass with bare patches. */
export function groundTexture(px: number) {
  const { canvas, g } = sheet(px);
  const rand = dice(77);
  g.fillStyle = '#8aa04c';
  g.fillRect(0, 0, px, px);
  for (let i = 0; i < 60; i++) {
    const [x, y, r] = [rand() * px, rand() * px, px * (0.05 + rand() * 0.12)];
    const bare = rand() < 0.4;
    for (const dx of [-px, 0, px])
      for (const dy of [-px, 0, px]) {
        const blot = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        blot.addColorStop(0, bare ? 'rgba(176, 140, 86, 0.5)' : 'rgba(98, 132, 52, 0.5)');
        blot.addColorStop(1, bare ? 'rgba(176, 140, 86, 0)' : 'rgba(98, 132, 52, 0)');
        g.fillStyle = blot;
        g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
      }
  }
  for (let i = 0; i < 900; i++)
    tuft(
      g,
      rand,
      rand() * px,
      rand() * px,
      px * 0.011,
      rand() < 0.5 ? 'rgba(66, 94, 32, 0.45)' : 'rgba(190, 206, 118, 0.45)',
    );
  const t = texture(canvas);
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

/** The marks on the ground, white, to be tinted: a plot to step on, and a ring round an animal. */
export function markTexture(kind: 'plot' | 'ring') {
  const { canvas, g } = sheet(256);
  if (kind === 'plot') {
    g.fillStyle = 'rgba(255, 255, 255, 0.62)';
    g.beginPath();
    g.roundRect(20, 20, 216, 216, 38);
    g.fill();
    g.strokeStyle = '#fff';
    g.lineWidth = 15;
    g.stroke();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(128, 128, 30, 0, 7);
    g.fill();
  } else {
    g.strokeStyle = '#fff';
    g.lineWidth = 20;
    g.beginPath();
    g.arc(128, 128, 112, 0, 7);
    g.stroke();
    g.fillStyle = 'rgba(255, 255, 255, 0.5)';
    g.beginPath();
    g.arc(128, 128, 92, 0, 7);
    g.fill();
  }
  return texture(canvas);
}
