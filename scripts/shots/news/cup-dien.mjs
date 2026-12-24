/** Turns boxes the shortest way until `left` boxes are still wrong. */
async function wire({ page, sleep }, turns) {
  for (let i = 0; i < turns; i++) {
    const spot = await page.evaluate(() => {
      const next = window.cupDien.hint();
      return next && window.cupDien.at(next.cell);
    });
    if (!spot) return;
    await page.mouse.click(spot.x, spot.y);
    await sleep(170);
  }
}

export default [
  {
    name: 'nga-ba',
    query: 'demo&level=33',
    async play(tools) {
      await wire(tools, 14);
      await tools.sleep(900);
    },
  },
  {
    name: 'xom-cho',
    query: 'demo&level=46',
    async play(tools) {
      await wire(tools, 200);
      await tools.sleep(900);
    },
  },
  {
    name: 'chap',
    query: 'demo&level=22',
    async play(tools) {
      const { page, sleep } = tools;
      await wire(tools, 9);
      const shorted = () => page.evaluate(() => window.cupDien.state().shorted);
      // Turns every box all the way round until a live wire points at water.
      const { length } = await page.evaluate(() => window.cupDien.level().cells);
      for (let i = 0; i < length * 6 && !(await shorted()); i++) {
        const { x, y } = await page.evaluate((c) => window.cupDien.at(c), Math.floor(i / 6));
        await page.mouse.click(x, y);
        await sleep(170);
      }
      await sleep(60);
    },
  },
];
