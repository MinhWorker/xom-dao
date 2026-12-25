/** `?splash`: jewels in their boxes and a spill of gems, for the Hub's art (`scripts/splash.mjs`). */
import { cardOf } from '../server/game/cards.js';
import { gemSvg, jewelSvg } from './art.js';

/** Jewels: card, middle (% of the window), width (% of its height) and turn. */
const BOXES: [number, number, number, number, number][] = [
  [62, 47, 30, 39, -12],
  [45, 90, 30, 39, 11],
  [39, 53.5, 77, 35, -7],
  [58, 85, 79, 36, 8],
  [71, 69, 43, 58, -2],
];
const SPILL: [number, number, number, number][] = [
  [1, 58.5, 90, 13],
  [5, 65, 87, 14],
  [2, 70.5, 92, 12],
  [0, 75.5, 85, 14],
  [4, 62, 78, 11],
  [3, 71, 80, 12],
  [5, 78, 95, 11],
  [1, 67, 97, 10],
  [0, 80, 14, 10],
  [3, 57, 13, 10],
  [5, 62, 8, 9],
];

export async function splash() {
  await document.fonts.load('900 40px "Be Vietnam Pro"');
  const h = window.innerHeight / 100;
  const at = (x: number, y: number, w: number, turn = 0) =>
    `position:absolute;left:${x}%;top:${y}%;width:${w * h}px;height:${w * h}px;transform:translate(-50%,-50%) rotate(${turn}deg);`;
  const boxes = BOXES.map(([id, x, y, w, turn]) => {
    const { gem, kind, tier } = cardOf(id);
    const c = (w * h) / 100;
    return `<div class="card g${gem} t${tier}" style="${at(x, y, w, turn)}--c:${c}px"><span class="art" style="inset:0;--j:${78 * c}px">${jewelSvg(kind, gem)}</span></div>`;
  });
  const spill = SPILL.map(
    ([gem, x, y, w], i) =>
      `<div style="${at(x, y, w, i * 47)}filter:drop-shadow(0 14px 9px rgb(0 0 0 / .6))">${gemSvg(gem)}</div>`,
  );
  const stage = document.createElement('div');
  stage.innerHTML = boxes.join('') + spill.join('');
  document.body.append(stage);
  document.body.setAttribute('data-ready', '');
}
