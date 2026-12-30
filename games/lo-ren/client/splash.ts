/** `?splash`: a sword on the anvil under the hammer, which the Hub's art is made from (`scripts/splash.mjs`). */
import { CELLS, type Kind, type Mix } from '../server/game/model.js';
import { newJob } from '../server/game/steps.js';
import { Fx } from './fx.js';
import { bench } from './layout.js';
import type { Pictures } from './pictures.js';
import { Smithy } from './smithy.js';
import { drawWeapon, type Rgb, reach } from './steel.js';

const HOT: Rgb = [255, 206, 110];
const MIX: Mix = { metals: ['sat', 'than', 'sat'], grip: 'tre', charm: null, bath: 'nuoc' };
const HUNG: [kind: Kind, metals: string[]][] = [
  ['dai-dao', ['dong', 'dong', 'thiec']],
  ['riu', ['huyen-thiet', 'sat', 'than']],
  ['giao', ['vang', 'bac', 'sat']],
];

export function stage(pictures: Pictures) {
  document.body.classList.add('splash');
  const view = document.getElementById('view') as HTMLCanvasElement;
  const [w, h] = [innerWidth, innerHeight];
  view.width = w;
  view.height = h;
  const ctx = view.getContext('2d') as CanvasRenderingContext2D;
  const fx = new Fx();
  const smithy = new Smithy(pictures, fx);
  // The bench stands in the middle of a wider room, whose right end is out of the picture.
  const wide = w * 1.44;
  smithy.resize(wide, h, 1);
  const job = newJob('kiem', MIX);
  Object.assign(job, { step: 'shape', heat: 0.93, rest: 1, time: 600 });
  job.cells = [1, 1, 1, 1, 0.98, 0.95, 0.9, 0.8, 0.72, 0.62, 0.55, 0.5];
  const at = bench(wide, h, { width: 0, height: 0 }, 'kiem');
  Object.assign(at, { y: h * 0.735, x: 1370, long: 960, u: 2.3 });
  const strike = at.x + at.long * 0.42;
  const { u } = at;
  smithy.behind = () => {
    const [body, arm] = [pictures.get('folk:tho'), pictures.get('arm:tho')];
    ctx.fillStyle = '#3f2a32';
    ctx.fillRect(1980, 150, 480, 16);
    HUNG.forEach(([kind, metals], i) => {
      const { ahead, back } = reach(kind);
      const long = 400 / (ahead + back);
      ctx.save();
      ctx.translate(2060 + i * 160, 160 + back * long);
      ctx.rotate(Math.PI / 2);
      drawWeapon(ctx, { kind, mix: { ...MIX, metals }, outline: Array(CELLS).fill(1) }, long);
      ctx.restore();
    });
    const size = 4.7;
    ctx.save();
    ctx.translate(1270, h * 0.94);
    ctx.scale(size, size);
    if (body) ctx.drawImage(body, -72, -192, 140, 200);
    ctx.translate(-12, -88);
    ctx.rotate(-0.3);
    // The hammer in the smith's fist, at the end of the arm.
    ctx.save();
    ctx.translate(66, 0);
    ctx.rotate(-0.62);
    ctx.fillStyle = '#8a5a3a';
    ctx.beginPath();
    ctx.roundRect(-20, -4, 84, 8, 3);
    ctx.fill();
    ctx.fillStyle = '#5d6777';
    ctx.beginPath();
    ctx.roundRect(52, -21, 25, 42, 4);
    ctx.fill();
    ctx.fillStyle = '#939fae';
    ctx.beginPath();
    ctx.roundRect(52, -21, 9, 42, 4);
    ctx.fill();
    ctx.restore();
    if (arm) ctx.drawImage(arm, -20, -20, 100, 60);
    ctx.restore();
  };
  for (let i = 0; i < 90; i++) {
    if (i === 79) {
      fx.sparks(strike, at.y, 120, 620 * u, -Math.PI / 2, 1.5, HOT, 2.4 * u);
      fx.sparks(strike, at.y, 60, 380 * u, -Math.PI / 2, 1.7, [255, 244, 210], 1.8 * u);
    }
    if (i % 3 === 0) fx.embers(strike, at.y, 200 * u, HOT, 130 * u);
    smithy.bench(ctx, job, {}, wide, h, at, 1 / 60);
    fx.draw(ctx, 1 / 60);
  }
  const dusk = ctx.createLinearGradient(0, 0, w * 0.52, 0);
  dusk.addColorStop(0, 'rgb(22 13 28 / 0.97)');
  dusk.addColorStop(0.5, 'rgb(22 13 28 / 0.82)');
  dusk.addColorStop(1, 'rgb(22 13 28 / 0)');
  ctx.fillStyle = dusk;
  ctx.fillRect(0, 0, w, h);
  document.body.setAttribute('data-ready', '');
}
