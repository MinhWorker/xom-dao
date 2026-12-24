const state = (page) =>
  page.evaluate(() => {
    const { level, streak, rows, y, top } = window.banTrung.state();
    const eggs = rows.flat().filter((cell) => cell >= 0).length;
    return { level, streak, eggs, low: y + (rows.length - 1) * 0.866, top };
  });

/** Starts far into a run, where the box comes down fast and full. */
const far = (page, level) =>
  page.evaluate((n) => {
    window.banTrung.state().level = n;
  }, level);

export default [
  {
    name: 'thu-thach',
    query: 'demo=26',
    touch: false,
    hide: ['#hint'],
    async play({ page, sleep, until }) {
      await until('the run', () => page.evaluate(() => window.banTrung?.state()));
      const at = await page.evaluate(() => window.banTrung.at(3.2, 6.6));
      await page.mouse.move(at.x, at.y);
      await sleep(400);
    },
  },
  {
    name: 'vo-chum',
    query: 'demo=5&auto',
    async play({ page, until }) {
      await far(page, 11);
      await until(
        'a run of hits in a full box',
        async () => {
          const { streak, eggs } = await state(page);
          return streak >= 6 && eggs >= 55;
        },
        150,
      );
    },
  },
  {
    name: 'sat-vach',
    query: 'demo=9&auto',
    async play({ page, until }) {
      await far(page, 15);
      await until(
        'the eggs near the line',
        async () => {
          const { low, eggs } = await state(page);
          return low > 7.4 && eggs >= 70;
        },
        150,
      );
    },
  },
];
