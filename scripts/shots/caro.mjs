/** Holds a finger on a cell of the board. */
async function hold(page, x, y) {
  const at = await page.evaluate(([cx, cy]) => window.caro.at(cx, cy), [x, y]);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: at.x, y: at.y }],
  });
}

const won = ({ page, sleep }) => page.waitForSelector('.seat.won').then(() => sleep(1500));

export default [
  {
    name: 'nam-quan',
    query: 'demo=1&skip=14&moves=4.4,5.3,3.4,5.5,4.5,4.3,3.6,2.7,6.3,6.2,5.4,2.4,6.4,3.3,7.4',
    play: won,
  },
  {
    name: 'dat-quan',
    query: 'demo=1&play&skip=8&moves=4.4,5.3,3.4,5.5,4.5,4.3,3.6,2.7',
    play: async ({ page, sleep }) => {
      await sleep(600);
      await hold(page, 5, 4);
      await sleep(600);
    },
  },
  {
    name: 'chan-hai-dau',
    query: 'demo=1&skip=14&moves=4.4,5.4,5.3,4.5,3.5,1.7,4.3,6.4,5.5,3.6,6.2,7.1,6.3,2.4,2.6',
    play: won,
  },
  {
    name: 'mo-rong',
    query: 'demo=1&play&skip=11&moves=4.4,5.3,3.4,5.5,4.5,4.3,3.6,2.7,6.3,6.2,7.2,8.1',
    play: ({ sleep }) => sleep(4500),
  },
  {
    name: 'hoa',
    query: 'demo=1&tie',
    play: ({ sleep }) => sleep(5500),
  },
  {
    name: 'doi-ben',
    query: 'demo=1&play',
    crop: { x: 0, y: 130, w: 460 },
    play: ({ sleep }) => sleep(1500),
  },
  {
    name: 'ti-so',
    query: 'demo=1&as=o&skip=14&moves=4.4,5.3,3.4,5.5,4.5,4.3,3.6,2.7,6.3,6.2,5.4,2.4,6.4,3.3,7.4',
    play: async ({ page, sleep, until }) => {
      await until('the second win', () =>
        page.evaluate(() => document.querySelector('.seat.won .wins')?.textContent === '2'),
      );
      await sleep(1500);
    },
  },
];
