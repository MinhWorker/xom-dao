/** `?splash`: the elephant alive on the screen, which the Hub's art is made from (`scripts/splash.mjs`). */
import { levelAt } from '../server/game/rules.js';
import { holdOf } from '../server/game/shadow.js';
import { ACTS } from './acts.js';
import { layoutOf } from './layout.js';
import type { StageView } from './stage.js';

const LEVEL = 11;
/** Seconds into its scene. */
const MOMENT = 3.3;

export function stage(view: StageView) {
  document.body.classList.add('splash');
  const [width, height] = [innerWidth / 2, innerHeight / 2];
  const layout = layoutOf(width, height);
  const unit = 46;
  const wall = { left: width - 12 * unit - 26, top: (height - 10 * unit) / 2 };
  view.place(
    {
      ...layout,
      unit,
      wall: { ...wall, width: 12 * unit, height: 10 * unit },
      centre: { x: width * 0.488, y: height * 0.5 },
      zoom: 62,
    },
    width,
    height,
    2,
  );
  const level = levelAt(LEVEL);
  const poses = level.goals.map((goal) => goal.pose);
  view.load(level, poses);
  const act = ACTS[level.id];
  if (act) {
    view.play(
      act,
      poses.map(holdOf),
      poses.map((_, i) => i),
    );
  }
  for (let t = 0; t < MOMENT; t += 0.1) view.draw(0.1);
  document.body.setAttribute('data-ready', '');
}
