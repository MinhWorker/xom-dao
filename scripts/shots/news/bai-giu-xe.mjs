/** Makes the next `n` moves of the way, each once the one before has been shown. */
async function go({ page, until }, n) {
  const way = await page.evaluate((most) => window.baiGiuXe.way().slice(0, most), n);
  for (const move of way) {
    await until('the picture to catch up', () => page.evaluate(() => window.baiGiuXe.caught()));
    await page.evaluate((m) => window.baiGiuXe.drive(m), move);
    await page.waitForTimeout(80);
  }
}

const hide = ['.notes', '.tools', '#bubble'];

export default [
  {
    name: 'ket-xe',
    query: 'demo&level=60',
    crop: { x: 140, y: 0, w: 714 },
    hide,
    play: ({ sleep }) => sleep(300),
  },
  {
    name: 'ba-gac',
    query: 'demo&level=54',
    crop: { x: 150, y: 60, w: 600 },
    hide,
    play: async (it) => {
      await go(it, 5);
      await it.sleep(130);
    },
  },
  {
    name: 'hoi-cho',
    query: 'demo&level=72',
    crop: { x: 140, y: 0, w: 714 },
    hide,
    play: async (it) => {
      await go(it, 3);
      await it.sleep(150);
    },
  },
];
