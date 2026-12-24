/** The pictures of everything small: shells, their cords, light, drones, and the people watching. */
import { claw, dot, drone, head, joint, tail } from './dragon.js';

export const CELL = 128;
export const COLUMNS = 8;
export const ROWS = 5;
/** Rows of the atlas: plain shells, damp ones, golden ones; then the rest by name. */
export const cellOf = (kind: number, look: 'plain' | 'damp' | 'gold') =>
  kind + { plain: 0, damp: 8, gold: 16 }[look];
export const CELLS = {
  glow: 6,
  ring: 7,
  halo: 14,
  cord: 15,
  drone: 22,
  person: 24,
  dot: 30,
  head: 32,
  mouth: 33,
  joint: 34,
  tail: 35,
  claw: 36,
} as const;
export const PEOPLE = 6;

type Rgb = readonly [number, number, number];

/** Each kind's fire, and the player's own at -1. */
const FIRE: readonly Rgb[] = [
  [1, 0.27, 0.36],
  [1, 0.7, 0.2],
  [0.3, 0.82, 1],
  [0.52, 1, 0.42],
  [0.78, 0.5, 1],
  [1, 0.52, 0.8],
];
export const OWN: Rgb = [1, 0.86, 0.62];
export const fireOf = (kind: number): Rgb => FIRE[kind] ?? OWN;
export const css = ([r, g, b]: Rgb, a = 1) =>
  `rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)} / ${a})`;

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const DAMP: Rgb = [0.36, 0.45, 0.56];
const GOLD: Rgb = [1, 0.84, 0.36];

/** A ball of paper with light from above. */
function ball(g: CanvasRenderingContext2D, r: number, hue: Rgb) {
  const shade = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05);
  shade.addColorStop(0, css(mix(hue, [1, 1, 1], 0.65)));
  shade.addColorStop(0.5, css(hue));
  shade.addColorStop(1, css(mix(hue, [0.12, 0.02, 0.12], 0.6)));
  g.fillStyle = shade;
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.fill();
}

/** One shell, around the middle and about 30 in radius. Each kind has a shape of its own. */
export function shell(g: CanvasRenderingContext2D, kind: number, hue: Rgb, paper: string) {
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = '#f7dfae';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(0, kind === 2 ? -34 : -24);
  g.quadraticCurveTo(4, -42, 13, -42);
  g.stroke();
  const band = (w: number, h: number) => {
    g.fillStyle = paper;
    g.fillRect(-w, -h / 2, w * 2, h);
  };
  if (kind === 1) {
    // A willow: long and drooping.
    g.scale(0.82, 1.2);
    ball(g, 27, hue);
    g.fillStyle = paper;
    for (const x of [-12, 0, 12]) g.fillRect(x - 2.5, -6, 5, 26 - Math.abs(x) * 0.7);
  } else if (kind === 2) {
    // A rocket.
    g.fillStyle = '#d9b27a';
    g.fillRect(-2, 10, 4, 36);
    const side = g.createLinearGradient(-13, 0, 13, 0);
    side.addColorStop(0, css(mix(hue, [1, 1, 1], 0.55)));
    side.addColorStop(1, css(mix(hue, [0, 0, 0.2], 0.55)));
    g.fillStyle = side;
    g.fillRect(-12, -14, 24, 34);
    band(12, 8);
    g.fillStyle = css(mix(hue, [1, 1, 1], 0.25));
    g.beginPath();
    g.moveTo(-17, -13);
    g.lineTo(0, -38);
    g.lineTo(17, -13);
    g.fill();
  } else if (kind === 3) {
    // A bundle of crackers.
    for (const [x, y] of [
      [-13, -9],
      [13, -9],
      [0, -15],
      [-13, 11],
      [13, 11],
      [0, 15],
    ] as const) {
      g.save();
      g.translate(x, y);
      ball(g, 13, hue);
      g.restore();
    }
    band(26, 7);
  } else if (kind === 5) {
    // A big one with small ones tied around it.
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.52;
      g.save();
      g.translate(Math.cos(a) * 25, Math.sin(a) * 25);
      ball(g, 10.5, mix(hue, [1, 0.9, 0.6], 0.55));
      g.restore();
    }
    ball(g, 21, hue);
    band(20, 9);
  } else {
    const r = kind === 4 ? 33 : 26;
    ball(g, r, hue);
    g.save();
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.clip();
    band(r, kind === 4 ? 17 : 10);
    if (kind === 4) {
      g.fillStyle = css(mix(hue, [0.2, 0, 0.2], 0.45));
      for (const x of [-20, 0, 20]) {
        g.beginPath();
        g.arc(x, 0, 5, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  }
  g.restore();
}

/** Someone with their arms up, seen from behind. */
function person(g: CanvasRenderingContext2D, i: number) {
  const tall = 58 + ((i * 7) % 5) * 5;
  const y = 128 - tall;
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(0, y, 13, 0, Math.PI * 2);
  g.roundRect(-18, y + 13, 36, 90, 14);
  g.fill();
  g.strokeStyle = '#fff';
  g.lineWidth = 9;
  g.lineCap = 'round';
  g.beginPath();
  if (i % 3 !== 1) {
    g.moveTo(-13, y + 22);
    g.lineTo(-27, y - 14);
  }
  if (i % 3 !== 2) {
    g.moveTo(13, y + 22);
    g.lineTo(26, y - 18 + (i % 2) * 8);
  }
  g.stroke();
  // A cone hat on one of them.
  if (i === 4) {
    g.beginPath();
    g.moveTo(-26, y - 2);
    g.lineTo(0, y - 24);
    g.lineTo(26, y - 2);
    g.fill();
  }
}

export function atlas() {
  const canvas = document.createElement('canvas');
  canvas.width = CELL * COLUMNS;
  canvas.height = CELL * ROWS;
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  const cell = (i: number, paint: () => void) => {
    g.save();
    g.translate(((i % COLUMNS) + 0.5) * CELL, (Math.floor(i / COLUMNS) + 0.5) * CELL);
    paint();
    g.restore();
  };
  const light = (stops: [number, number][]) => {
    const round = g.createRadialGradient(0, 0, 0, 0, 0, CELL / 2);
    for (const [at, a] of stops) round.addColorStop(at, `rgb(255 255 255 / ${a})`);
    g.fillStyle = round;
    g.fillRect(-CELL / 2, -CELL / 2, CELL, CELL);
  };
  for (let k = 0; k < FIRE.length; k++) {
    cell(cellOf(k, 'plain'), () => shell(g, k, fireOf(k), '#fbeccb'));
    cell(cellOf(k, 'damp'), () => {
      shell(g, k, mix(fireOf(k), DAMP, 0.82), '#8fa3b5');
      g.fillStyle = '#bfe2f5';
      for (const [x, y] of [
        [-20, 34],
        [6, 43],
        [24, 30],
      ] as const) {
        g.beginPath();
        g.moveTo(x, y - 11);
        g.quadraticCurveTo(x + 9, y + 4, x, y + 6);
        g.quadraticCurveTo(x - 9, y + 4, x, y - 11);
        g.fill();
      }
    });
    cell(cellOf(k, 'gold'), () => shell(g, k, GOLD, css(fireOf(k))));
  }
  cell(CELLS.glow, () =>
    light([
      [0, 1],
      [0.12, 0.62],
      [0.35, 0.2],
      [0.7, 0.04],
      [1, 0],
    ]),
  );
  cell(CELLS.halo, () =>
    light([
      [0, 0.75],
      [0.45, 0.5],
      [0.75, 0.12],
      [1, 0],
    ]),
  );
  cell(CELLS.ring, () =>
    light([
      [0, 0],
      [0.6, 0.03],
      [0.84, 0.3],
      [0.93, 1],
      [0.99, 0],
      [1, 0],
    ]),
  );
  cell(CELLS.drone, () => drone(g, 34, '150 255 190'));
  cell(CELLS.dot, () => dot(g));
  cell(CELLS.head, () => head(g, false));
  cell(CELLS.mouth, () => head(g, true));
  cell(CELLS.joint, () => joint(g));
  cell(CELLS.tail, () => tail(g));
  cell(CELLS.claw, () => claw(g));
  cell(CELLS.cord, () => {
    g.fillStyle = '#d8b98a';
    g.fillRect(-CELL / 2, -9, CELL, 18);
    g.fillStyle = '#8d6a42';
    for (let x = -60; x < 64; x += 16) g.fillRect(x, -9, 6, 18);
  });
  for (let i = 0; i < PEOPLE; i++) {
    cell(CELLS.person + i, () => {
      g.translate(0, -CELL / 2);
      g.beginPath();
      g.rect(-CELL / 2, 0, CELL, CELL);
      g.clip();
      person(g, i);
    });
  }
  return canvas;
}
