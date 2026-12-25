/** Sudoku's pictures for the Hub's news panel. */
const LARGE = { width: 1280, height: 720 };

export default [
  { name: 'trang-bao', query: 'demo&level=125&left=30&ticks=16000', view: LARGE },
  {
    name: 'chong-bao',
    query: 'demo&level=69&solved=9&left=20',
    async play({ page, sleep }) {
      await page.click('#list');
      await page.mouse.move(2, 478);
      await sleep(500);
    },
  },
];
