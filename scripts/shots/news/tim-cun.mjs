const KEYS = { U: 'ArrowUp', D: 'ArrowDown', L: 'ArrowLeft', R: 'ArrowRight' };

/** Goes the shortest way for `n` steps, then one more, seen `ms` after its key. */
async function go({ page, sleep, until }, n, ms) {
  for (let i = 0; i <= n; i++) {
    const way = await page.evaluate(() => window.timCun.way());
    if (i === n)
      await page.evaluate((after) => {
        setTimeout(() => {
          window.requestAnimationFrame = () => 0;
        }, after);
      }, ms);
    await page.keyboard.press(KEYS[way[0]]);
    await sleep(i === n ? ms + 200 : 60);
    if (i < n) await until('the step', () => page.evaluate(() => window.timCun.caught()));
  }
}

const hide = ['.notes', '.tools', '#bubble'];

export default [
  {
    name: 'hem',
    query: 'demo&level=7',
    hide,
    crop: { x: 130, y: 0, w: 724 },
    play: (it) => go(it, 3, 120),
  },
  {
    name: 'cang',
    query: 'demo&level=45',
    hide,
    crop: { x: 130, y: 0, w: 724 },
    play: (it) => go(it, 6, 200),
  },
  {
    name: 'cho-dem',
    query: 'demo&level=55',
    hide,
    crop: { x: 130, y: 0, w: 724 },
    play: (it) => go(it, 3, 150),
  },
];
