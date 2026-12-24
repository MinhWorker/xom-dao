import { levelAt } from '../../../games/gach-bong/dist/server/game/rules.js';
import { cellsOf } from '../../../games/gach-bong/dist/server/game/shapes.js';

/** Turns pieces in the crate and lays each at its [x, y, turn]; the last one stays in the hand with `hold`. */
async function lay({ page, sleep }, level, spots, hold = false) {
  for (const [i, spot] of spots.entries()) {
    if (!spot) continue;
    const [x, y, turn] = spot;
    const from = () => page.evaluate((piece) => window.gachBong.piece(piece), i);
    const { lies, shape } = levelAt(level).pieces[i];
    for (let n = 0; n < (turn - lies + 4) % 4; n++) {
      const at = await from();
      await page.mouse.click(at.x, at.y);
      await sleep(450);
    }
    const [dx, dy] = cellsOf(shape, turn)[0];
    const to = await page.evaluate(([a, b]) => window.gachBong.cell(a, b), [x + dx, y + dy]);
    const at = await from();
    const last = hold && i === spots.length - 1;
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await page.mouse.move((at.x + to.x) / 2, (at.y + to.y) / 2, { steps: 6 });
    await page.mouse.move(to.x + (last ? 22 : 0), to.y + (last ? 16 : 0), { steps: 6 });
    if (last) return;
    await page.mouse.up();
    await sleep(350);
  }
}

export default [
  {
    name: 'biet-thu',
    query: 'demo&level=70&solved=70',
    async play(tools) {
      const spots = [
        [2, 1, 1],
        [4, 2, 2],
        [2, 5, 0],
        [3, 0, 0],
        [1, 3, 1],
      ];
      await lay(tools, 70, spots, true);
      await tools.sleep(500);
    },
  },
  {
    name: 'xong-nen',
    query: 'demo&level=59&solved=59',
    async play(tools) {
      await lay(tools, 59, [
        [1, 2, 0],
        [4, 3, 2],
        [1, 3, 0],
        [2, 1, 0],
        [0, 4, 2],
      ]);
      await tools.page.waitForSelector('#end:not([hidden])');
      await tools.sleep(1500);
    },
  },
  {
    name: 'day-pho',
    query: 'demo&level=40&solved=40',
    async play({ page, sleep }) {
      await page.click('#list');
      await sleep(900);
    },
  },
];
