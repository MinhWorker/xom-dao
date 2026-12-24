/** The picture on the Hub's card (`?splash`, taken by `scripts/splash.mjs`): two generals clash over a
 * stroke of ink. They keep to the right, as the Game's name goes over the left. */
import type { GeneralId } from '../server/game/generals.js';
import { lerp } from './fx.js';
import { rgb } from './heroes.js';
import type { Mark } from './marks.js';
import type { HeroLook, Painter } from './painter.js';

const GOLD = rgb('#ffc24a');
const RED = rgb('#d8301e');
const DARK = rgb('#17060a');

/** Numbers that are the same on every run. */
function dice(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

export async function splash(p: Painter) {
  document.body.classList.add('splash');
  const cast: GeneralId[] = ['lu-bo', 'quan-vu'];
  await p.loaded(cast, 20000);
  p.begin(1);
  const { width: w, height: h } = p;
  const x = (k: number) => k * w;
  const y = (k: number) => k * h;
  const roll = dice(41);
  p.sprite('flat', w / 2, h / 2, w, h, { color: DARK });
  p.sprite('glow', x(0.68), y(0.45), w * 1.25, w * 1.25, { color: rgb('#8f1f1c'), alpha: 0.95 });
  p.sprite('rays', x(0.69), y(0.5), h * 3.4, h * 3.4, {
    color: GOLD,
    alpha: 0.3,
    add: 0.9,
    turn: 0.2,
  });
  p.sprite('band', x(0.66), y(0.52), w * 1.02, h * 0.98, { turn: -0.13, color: DARK });
  p.sprite('band', x(0.66), y(0.52), w, h * 0.84, { turn: -0.13, color: RED });
  p.sprite('ring', x(0.69), y(0.46), h * 1.12, h * 1.12, { color: GOLD, alpha: 0.85, turn: 0.6 });
  p.sprite('glow', x(0.69), y(0.45), h * 1.3, h * 1.3, { color: GOLD, alpha: 0.75, add: 1 });
  const stand = (
    id: GeneralId,
    at: number,
    foot: number,
    tall: number,
    look: Partial<HeroLook>,
  ) => {
    const box = {
      x: x(at) - y(tall) * 0.4,
      y: y(foot - tall),
      w: y(tall) * 0.8,
      h: y(tall),
      scenery: 0,
    };
    p.hero(id, {
      ...box,
      ...look,
      x: box.x + h * 0.014,
      y: box.y + h * 0.018,
      ink: 1,
      power: 0,
      alpha: 0.6,
    });
    p.hero(id, { ...box, ...look });
  };
  for (let i = 0; i < 3; i++)
    p.sprite('gust', x(0.4 + i * 0.26), y(0.72 + (i % 2) * 0.16), w * 0.42, h * 0.36, {
      turn: -0.2,
      color: GOLD,
      alpha: 0.4,
      add: 1,
    });
  stand('lu-bo', 0.545, 1.1, 1.07, { time: 1.7, turn: -0.07, power: 0.75 });
  stand('quan-vu', 0.835, 1.12, 1.07, { time: 0.6, turn: 0.07, power: 0.6 });
  // Their blades meet between them, under the faces.
  for (const { color, ...cut } of [
    { turn: 0.3, flip: true, color: rgb('#c04cf0') },
    { turn: -0.3, flip: false, color: rgb('#58e39a') },
  ]) {
    p.sprite('slash', x(0.69), y(0.99), w * 0.66, h * 0.4, { ...cut, color: DARK, alpha: 0.9 });
    p.sprite('slash', x(0.69), y(0.98), w * 0.64, h * 0.33, { ...cut, color });
    p.sprite('slash', x(0.69), y(0.975), w * 0.62, h * 0.2, { ...cut, color: [1, 1, 1], add: 0.8 });
  }
  p.sprite('star', x(0.69), y(0.92), h * 0.4, h * 0.4, {
    color: rgb('#fff0c0'),
    add: 1,
    turn: 0.3,
  });
  p.sprite('glow', x(0.69), y(0.92), h * 0.5, h * 0.5, { color: GOLD, add: 1, alpha: 0.9 });
  const bits: { mark: Mark; color: readonly [number, number, number]; add: number }[] = [
    { mark: 'petal', color: [1, 1, 1], add: 0 },
    { mark: 'spark', color: rgb('#ffe9a8'), add: 1 },
    { mark: 'shard', color: rgb('#e0452c'), add: 0 },
    { mark: 'leaf', color: rgb('#6fe0a0'), add: 0 },
    { mark: 'glow', color: rgb('#ff8a3a'), add: 1 },
  ];
  for (let i = 0; i < 90; i++) {
    const bit = bits[i % bits.length] as (typeof bits)[number];
    const near = roll() ** 2;
    const size = h * lerp(0.014, 0.062, near);
    p.sprite(bit.mark, x(lerp(0.36, 1.02, roll())), y(roll()), size, size, {
      turn: roll() * 6.3,
      color: bit.color,
      alpha: lerp(0.65, 1, roll()),
      add: bit.add,
    });
  }
  p.flush();
  document.body.setAttribute('data-ready', '');
}
