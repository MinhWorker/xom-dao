import { levelAt } from '../../../games/do-san-ho/dist/server/game/rules.js';

/** Opens the safe cells and marks the urchins of the first `part` of a reef. */
async function dive({ page, sleep }, level, part) {
  const { cells } = levelAt(level);
  const at = async (i) => page.evaluate((cell) => window.sanHo.at(cell), i);
  const open = () => page.evaluate(() => window.sanHo.state().cells);
  for (const urchins of [false, true]) {
    if (urchins && (await page.evaluate(() => window.sanHo.state().done))) return;
    if (urchins) await page.locator('#mark').click();
    for (const i of cells.keys()) {
      if (i > cells.length * part || (cells[i].kind === null) !== urchins) continue;
      if ((await open())[i]) continue;
      const { x, y } = await at(i);
      await page.mouse.click(x, y);
      await sleep(60);
    }
  }
}

export default [
  {
    name: 'ran',
    query: 'demo&level=36',
    async play(tools) {
      await dive(tools, 36, 0.62);
      await tools.sleep(1500);
    },
  },
  {
    name: 'sua',
    query: 'demo&level=27',
    async play(tools) {
      await dive(tools, 27, 0.55);
      await tools.sleep(1500);
    },
  },
  {
    name: 'no-lai',
    query: 'demo&level=57',
    async play(tools) {
      await dive(tools, 57, 1);
      await tools.sleep(1400);
    },
  },
];
