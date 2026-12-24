/** Paints what floats on the river, once per size: boats, animals, hats, weeds, poles and badges. */
import { ANIMALS, svgOf } from './animals.js';
import type { Look } from './looks.js';

export type Ctx = CanvasRenderingContext2D;

export function sheet(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  return [canvas, canvas.getContext('2d') as Ctx];
}

/** A steady source of numbers in [0, 1), so that a picture comes out the same each time. */
export function dice(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

const LINE = '#2b1712';

/** The animals as pictures, awake and happy, for `sprites` to draw from. */
let pictures: [HTMLImageElement, HTMLImageElement][] = [];

export async function loadAnimals() {
  const load = async (svg: string) => {
    const image = new Image(320, 320);
    image.src = `data:image/svg+xml,${encodeURIComponent(svg.replace('<svg', '<svg width="320" height="320"'))}`;
    await image.decode();
    return image;
  };
  pictures = await Promise.all(
    ANIMALS.map((animal) => Promise.all([load(svgOf(animal)), load(svgOf(animal, true))])),
  );
}

/** An animal `size` px wide with a dark line around it. */
export function animal(kind: number, joy: boolean, size: number): HTMLCanvasElement {
  const pad = size * 0.06;
  const side = size + pad * 2;
  const [shade, s] = sheet(side, side);
  const picture = pictures[kind]?.[joy ? 1 : 0];
  const [out, g] = sheet(side, side);
  if (!picture) return out;
  s.drawImage(picture, pad, pad, size, size);
  s.globalCompositeOperation = 'source-in';
  s.fillStyle = LINE;
  s.fillRect(0, 0, side, side);
  const r = Math.max(1, size * 0.026);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    g.drawImage(shade, Math.cos(a) * r, Math.sin(a) * r);
  }
  g.drawImage(picture, pad, pad, size, size);
  return out;
}

/** The sides of a boat in cells: the deck, and the front of the hull below it. */
const DECK = { x: -0.455, y: -0.475, w: 0.91, h: 0.79 };
const HULL = 0.145;

/** Everything is painted on squares of this many cells, the cell in the middle. */
export const ROOM = 1.5;

function hullPath(g: Ctx) {
  const { x, y, w, h } = DECK;
  const bottom = y + h + HULL;
  g.beginPath();
  g.roundRect(x, y, w, h * 0.6, [0.17, 0.17, 0, 0]);
  g.moveTo(x, y + 0.3);
  g.lineTo(x, bottom - 0.16);
  g.quadraticCurveTo(x + 0.02, bottom - 0.01, x + 0.2, bottom);
  g.quadraticCurveTo(0, bottom + 0.035, x + w - 0.2, bottom);
  g.quadraticCurveTo(x + w - 0.02, bottom - 0.01, x + w, bottom - 0.16);
  g.lineTo(x + w, y + 0.3);
  g.closePath();
}

function boat(g: Ctx, look: Look, lit = false) {
  const { x, y, w, h } = DECK;
  const [paint, dark, stripe] = look.hull;
  // The shadow on the water.
  g.save();
  g.translate(0.02, 0.06);
  g.fillStyle = look.deep;
  g.globalAlpha = 0.5;
  hullPath(g);
  g.fill();
  g.restore();
  hullPath(g);
  g.fillStyle = dark;
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = paint;
  g.fillRect(x, y, w, h + HULL * 0.72);
  g.fillStyle = stripe;
  g.fillRect(x, y + h + HULL * 0.6, w, HULL * 0.16);
  g.restore();
  g.lineWidth = 0.028;
  g.strokeStyle = LINE;
  hullPath(g);
  g.stroke();
  // The eyes every boat of the river has.
  for (const side of [-1, 1]) {
    g.fillStyle = '#fff';
    g.beginPath();
    g.ellipse(side * 0.25, y + h + HULL * 0.38, 0.075, 0.052, side * 0.12, 0, 7);
    g.fill();
    g.lineWidth = 0.014;
    g.stroke();
    g.fillStyle = LINE;
    g.beginPath();
    g.arc(side * 0.24, y + h + HULL * 0.4, 0.034, 0, 7);
    g.fill();
  }
  // The mat on deck.
  const rim = 0.052;
  const deck = new Path2D();
  deck.roundRect(x + rim, y + rim, w - rim * 2, h - rim * 1.6, 0.125);
  const mat = g.createLinearGradient(0, y, 0, y + h);
  mat.addColorStop(0, lit ? '#fffbe2' : '#f3dca6');
  mat.addColorStop(1, lit ? '#fff0b8' : '#fbebc4');
  g.fillStyle = mat;
  g.fill(deck);
  g.save();
  g.clip(deck);
  g.strokeStyle = 'rgb(190 140 70 / 0.26)';
  g.lineWidth = 0.014;
  g.beginPath();
  for (let i = -0.45; i < 0.45; i += 0.075) {
    g.moveTo(i, y);
    g.lineTo(i, y + h);
  }
  g.stroke();
  g.fillStyle = 'rgb(90 45 10 / 0.24)';
  g.fillRect(x, y, w, rim + 0.045);
  g.restore();
  g.lineWidth = 0.022;
  g.strokeStyle = LINE;
  g.stroke(deck);
}

function hat(g: Ctx) {
  const [cx, cy, r] = [0, -0.07, 0.415];
  g.fillStyle = 'rgb(60 25 5 / 0.35)';
  g.beginPath();
  g.ellipse(cx + 0.02, cy + 0.06, r, r * 0.95, 0, 0, 7);
  g.fill();
  const straw = g.createRadialGradient(cx - 0.08, cy - 0.1, 0.02, cx, cy, r);
  straw.addColorStop(0, '#fff6d5');
  straw.addColorStop(0.55, '#ecca83');
  straw.addColorStop(1, '#cf9c4f');
  g.fillStyle = straw;
  g.beginPath();
  g.arc(cx, cy, r, 0, 7);
  g.fill();
  g.lineWidth = 0.03;
  g.strokeStyle = LINE;
  g.stroke();
  g.strokeStyle = 'rgb(140 85 25 / 0.55)';
  g.lineWidth = 0.013;
  for (let i = 1; i < 6; i++) {
    g.beginPath();
    g.arc(cx, cy, (r * i) / 6, 0, 7);
    g.stroke();
  }
  g.strokeStyle = 'rgb(140 85 25 / 0.28)';
  g.beginPath();
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    g.moveTo(cx + Math.cos(a) * 0.04, cy + Math.sin(a) * 0.04);
    g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  g.stroke();
  // The side away from the light.
  g.fillStyle = 'rgb(110 55 10 / 0.2)';
  g.beginPath();
  g.moveTo(cx, cy);
  g.arc(cx, cy, r, -0.15, 1.75);
  g.fill();
  g.fillStyle = '#fffbea';
  g.beginPath();
  g.arc(cx, cy, 0.035, 0, 7);
  g.fill();
}

const LEAF = 'M0 0C-0.12-0.04-0.16-0.17-0.08-0.23 0-0.27 0.10-0.24 0.12-0.14 0.12-0.06 0.06 0 0 0z';

export function leaf(g: Ctx, fill: string) {
  const path = new Path2D(LEAF);
  g.fillStyle = fill;
  g.fill(path);
  g.lineWidth = 0.02;
  g.strokeStyle = '#1c3d14';
  g.stroke(path);
  g.strokeStyle = 'rgb(240 255 190 / 0.5)';
  g.beginPath();
  g.moveTo(0, -0.02);
  g.lineTo(0.01, -0.17);
  g.stroke();
}

function flower(g: Ctx, x: number, y: number, s: number) {
  for (let i = 0; i < 6; i++) {
    g.save();
    g.translate(x, y);
    g.rotate((i / 6) * Math.PI * 2);
    g.fillStyle = i ? '#c89bf5' : '#a468ea';
    g.beginPath();
    g.ellipse(0, -0.055 * s, 0.034 * s, 0.056 * s, 0, 0, 7);
    g.fill();
    g.lineWidth = 0.012;
    g.strokeStyle = '#50287f';
    g.stroke();
    g.restore();
  }
  g.fillStyle = '#ffdf4f';
  g.beginPath();
  g.arc(x, y, 0.024 * s, 0, 7);
  g.fill();
}

/** A clump of water hyacinth; `seed` varies it. */
export function weeds(g: Ctx, seed: number) {
  const next = dice(seed + 3);
  g.fillStyle = 'rgb(5 30 30 / 0.4)';
  g.beginPath();
  g.ellipse(0.02, 0.07, 0.44, 0.41, 0, 0, 7);
  g.fill();
  const greens = ['#3f8f2c', '#56ab35', '#6fc143', '#48a03a'];
  for (const [n, r, size] of [
    [9, 0.27, 1.05],
    [6, 0.14, 0.95],
  ] as const)
    for (let i = 0; i < n; i++) {
      const a = ((i + next() * 0.5) / n) * Math.PI * 2;
      g.save();
      g.translate(Math.cos(a) * r, Math.sin(a) * r);
      g.rotate(a + Math.PI / 2 + (next() - 0.5) * 0.5);
      g.scale(size, size);
      leaf(g, greens[Math.floor(next() * greens.length)] as string);
      g.restore();
    }
  flower(g, -0.05 + next() * 0.06, -0.05, 1.5);
  flower(g, 0.12, 0.08 + next() * 0.05, 1.15);
}

function pole(g: Ctx, look: Look) {
  g.strokeStyle = look.glint;
  g.globalAlpha = 0.5;
  g.lineWidth = 0.025;
  for (const r of [0.3, 0.42]) {
    g.beginPath();
    g.ellipse(0, 0.27, r, r * 0.42, 0, 0, 7);
    g.stroke();
  }
  g.globalAlpha = 1;
  for (const [x, top, r] of [
    [-0.16, -0.22, 0.1],
    [0.17, -0.14, 0.1],
    [0.01, -0.36, 0.115],
  ] as const) {
    const bark = g.createLinearGradient(x - r, 0, x + r, 0);
    bark.addColorStop(0, '#a87443');
    bark.addColorStop(0.45, '#8a5a30');
    bark.addColorStop(1, '#50301a');
    g.fillStyle = bark;
    g.beginPath();
    g.moveTo(x - r, top);
    g.lineTo(x - r, 0.27);
    g.quadraticCurveTo(x, 0.35, x + r, 0.27);
    g.lineTo(x + r, top);
    g.closePath();
    g.fill();
    g.lineWidth = 0.026;
    g.strokeStyle = LINE;
    g.stroke();
    g.fillStyle = '#e2b377';
    g.beginPath();
    g.ellipse(x, top, r, r * 0.5, 0, 0, 7);
    g.fill();
    g.stroke();
  }
  g.strokeStyle = LINE;
  g.lineWidth = 0.11;
  g.beginPath();
  g.moveTo(-0.27, 0.04);
  g.quadraticCurveTo(0, 0.13, 0.28, 0.05);
  g.stroke();
  g.strokeStyle = '#f2d28c';
  g.lineWidth = 0.07;
  g.stroke();
}

function sun(g: Ctx) {
  g.fillStyle = LINE;
  g.beginPath();
  g.arc(0, 0, 0.2, 0, 7);
  g.fill();
  g.fillStyle = '#ff8a1c';
  g.beginPath();
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const r = i % 2 ? 0.125 : 0.18;
    g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.fill();
  g.fillStyle = '#ffdf3d';
  g.beginPath();
  g.arc(0, 0, 0.108, 0, 7);
  g.fill();
}

/** The buffalo horn that calls a herd, sounding. */
function horn(g: Ctx) {
  // The curve tapers from the wide mouth to the tip somebody blows.
  const body = new Path2D(
    'M-0.27-0.15C-0.3 0.14-0.02 0.27 0.15 0.12L0.2 0.19 0.29-0.1 0.05-0.09C-0.03 0.02-0.17 0-0.22-0.15z',
  );
  g.strokeStyle = LINE;
  g.lineWidth = 0.075;
  g.stroke(body);
  g.fillStyle = '#ffe3a0';
  g.fill(body);
  g.save();
  g.clip(body);
  g.fillStyle = '#8a4b1f';
  g.fillRect(-0.32, -0.2, 0.13, 0.14);
  g.fillStyle = '#e2342b';
  g.beginPath();
  g.moveTo(-0.06, -0.1);
  g.lineTo(0.02, 0.3);
  g.lineTo(-0.06, 0.3);
  g.lineTo(-0.13, -0.1);
  g.fill();
  g.restore();
  g.fillStyle = '#5b2d10';
  g.lineWidth = 0.034;
  g.beginPath();
  g.ellipse(0.22, 0.03, 0.055, 0.155, 0.32, 0, 7);
  g.fill();
  g.stroke();
  for (const [colour, wide] of [
    [LINE, 0.085],
    ['#ffd23c', 0.04],
  ] as const) {
    g.strokeStyle = colour;
    g.lineWidth = wide;
    g.beginPath();
    g.moveTo(0.06, -0.21);
    g.lineTo(0.02, -0.31);
    g.moveTo(0.2, -0.24);
    g.lineTo(0.21, -0.35);
    g.stroke();
  }
}

export interface Sprites {
  /** Px of a sprite's side, and of its cell. */
  side: number;
  cell: number;
  /** A boat with its animal on deck, as it lies at rest. */
  tile(kind: number, joy?: boolean): HTMLCanvasElement;
  boat: HTMLCanvasElement;
  /** The boat that is picked. */
  lit: HTMLCanvasElement;
  animal(kind: number, joy?: boolean): HTMLCanvasElement;
  hat: HTMLCanvasElement;
  weeds: HTMLCanvasElement[];
  pole: HTMLCanvasElement;
  sun: HTMLCanvasElement;
  horn: HTMLCanvasElement;
  leaf: HTMLCanvasElement;
}

/** How far above its cell's middle an animal sits. */
export const SEAT = -0.075;
const ANIMAL = 0.76;

export function makeSprites(cell: number, look: Look): Sprites {
  const side = Math.ceil(cell * ROOM);
  const make = (paint: (g: Ctx) => void) => {
    const [canvas, g] = sheet(side, side);
    g.translate(side / 2, side / 2);
    g.scale(cell, cell);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    paint(g);
    return canvas;
  };
  const animals = new Map<string, HTMLCanvasElement>();
  const tiles = new Map<string, HTMLCanvasElement>();
  const plain = make((g) => boat(g, look));
  const animalOf = (kind: number, joy = false) => {
    const key = `${kind}${joy}`;
    let made = animals.get(key);
    if (!made) {
      made = animal(kind, joy, cell * ANIMAL);
      animals.set(key, made);
    }
    return made;
  };
  return {
    side,
    cell,
    boat: plain,
    lit: make((g) => boat(g, look, true)),
    animal: animalOf,
    tile(kind, joy = false) {
      const key = `${kind}${joy}`;
      let made = tiles.get(key);
      if (!made) {
        const [canvas, g] = sheet(side, side);
        g.drawImage(plain, 0, 0);
        const body = animalOf(kind, joy);
        g.drawImage(body, (side - body.width) / 2, (side - body.height) / 2 + SEAT * cell);
        made = canvas;
        tiles.set(key, made);
      }
      return made;
    },
    hat: make(hat),
    weeds: [1, 2, 3, 4].map((seed) => make((g) => weeds(g, seed))),
    pole: make((g) => pole(g, look)),
    sun: make(sun),
    horn: make(horn),
    leaf: make((g) => {
      g.translate(0, 0.12);
      leaf(g, '#56ab35');
    }),
  };
}
