export default [
  {
    name: 'plan',
    play: async ({ page, sleep }) => {
      for (const i of [0, 0, 1]) await page.click('#mine' + i);
      await sleep(3000);
    },
  },
  {
    name: 'crew',
    query: 'demo&level=2',
    play: async ({ page, sleep }) => {
      for (let i = 0; i < 3; i++) {
        await page.click('#mine1');
      }
      for (let i = 0; i < 2; i++) {
        await page.click('#grow', { timeout: 20000 });
        await page.click('#mine0');
      }
      await sleep(2500);
    },
  },
  {
    name: 'mine',
    query: 'demo&level=5',
    play: async ({ page, sleep }) => {
      for (const i of [0, 1, 0]) await page.click('#mine' + i);
      await page.click('#camp');
      await page.click('#hire0', { timeout: 20000 });
      await page.click('#hire1', { timeout: 20000 });
      await page.click('#mine2');
      await sleep(3500);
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
