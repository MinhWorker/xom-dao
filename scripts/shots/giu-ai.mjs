export default [
  {
    name: 'plan',
    play: async ({ page }) => {
      await page.click('#mine0');
      await page.click('#mine0');
      await page.click('#mine1');
    },
  },
  {
    name: 'mine',
    query: 'demo&level=5',
    play: async ({ page, sleep }) => {
      for (const i of [0, 0, 1, 1, 1]) await page.click('#mine' + i);
      await page.click('#start');
      await sleep(6900);
      await page.click('#camp');
      await page.click('#hire0');
    },
  },
  {
    name: 'fight',
    query: 'demo&battle&level=6',
    play: async ({ page }) => {
      await page.click('#focus1');
    },
  },
];
