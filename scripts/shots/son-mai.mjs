/** The pictures of 2048 Sơn Mài's rules pages. */
const demo = (board, rest = '') => `demo=3&board=${board.join()}${rest}`;

/** Stops the picture this long after what just happened. */
const freeze = (page, ms) =>
  page.evaluate(
    (wait) =>
      new Promise((done) => {
        setTimeout(() => {
          window.requestAnimationFrame = () => 0;
          done();
        }, wait);
      }),
    ms,
  );

const swipe =
  (key, ms) =>
  async ({ page, sleep }) => {
    await sleep(700);
    await page.keyboard.press(key);
    await freeze(page, ms);
  };

export default [
  {
    name: 'khay',
    query: demo([10, 8, 5, 2, 7, 6, 4, 1, 3, 4, 2, 0, 1, 2, 0, 0], '&score=16840'),
  },
  {
    name: 'vuot',
    query: demo([0, 0, 0, 3, 0, 4, 0, 5, 0, 0, 2, 0, 0, 6, 0, 1], '&score=580'),
    play: swipe('ArrowLeft', 34),
  },
  {
    name: 'gop',
    query: demo([0, 7, 7, 0, 0, 4, 0, 4, 1, 3, 0, 2, 0, 0, 0, 1], '&score=1312'),
    play: swipe('ArrowLeft', 235),
  },
  {
    name: 'lui',
    query: demo([9, 7, 7, 2, 5, 6, 3, 1, 2, 4, 1, 0, 0, 1, 0, 0], '&score=5120&undos=4'),
    play: swipe('ArrowLeft', 420),
  },
  {
    name: 'het',
    query: demo([3, 4, 5, 6, 7, 3, 4, 5, 3, 4, 5, 6, 8, 9, 7, 0], '&score=7364&undos=2'),
    play: async ({ page, sleep }) => {
      await sleep(700);
      await page.keyboard.press('ArrowRight');
      await page.waitForSelector('#panel:not([hidden])');
      await sleep(500);
    },
  },
  {
    name: 'vang-la',
    query: demo([10, 10, 6, 2, 8, 5, 3, 1, 4, 2, 1, 0, 1, 0, 0, 0], '&score=18210'),
    play: swipe('ArrowLeft', 480),
  },
];
