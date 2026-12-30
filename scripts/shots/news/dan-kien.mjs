const play =
  (seconds, more = 1200) =>
  async ({ page, until, sleep }) => {
    await until('the floor', () => page.evaluate(() => Boolean(window.danKien?.state())));
    await page.evaluate((s) => window.danKien.skip(s), seconds);
    await sleep(more);
  };

export default [
  { name: 'mam-co', query: 'demo=5&zone=5&food=300000000&auto', touch: false, play: play(75) },
  { name: 'san', query: 'demo=5&zone=3&food=200000&auto', touch: false, play: play(62, 1800) },
  { name: 'khach', query: 'demo=5&zone=2&food=30000&auto', touch: false, play: play(60) },
  {
    name: 'phong',
    query: 'demo=3&zone=4&food=3000000',
    touch: false,
    async play(tools) {
      await play(0)(tools);
      await tools.page.click('.big.nest');
      await tools.sleep(900);
    },
  },
  { name: 'bep', query: 'demo=6&zone=0&food=700&auto', touch: false, play: play(16) },
  {
    name: 'to',
    query: 'demo=3&zone=3&food=300000',
    touch: false,
    async play(tools) {
      await play(0)(tools);
      await tools.page.click('.big.nest');
      await tools.sleep(500);
    },
  },
];
