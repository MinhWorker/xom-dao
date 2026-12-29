/** The pictures of Phá Đám Cưới Chuột's rules pages. */

/** Shoots by the known way (or `pull`), does the trick at its tick and stops the picture `ms` after the shot, or after the trick. */
export async function shoot({ page, sleep, until }, { pull, trick = true, ms, after }) {
  await sleep(2600);
  const way = await page.evaluate(() => window.phaDam.way()[0]);
  const [x, y] = pull ?? way;
  await page.evaluate(
    ({ x, y, tick, ms, after }) => {
      const stop = () => {
        window.requestAnimationFrame = () => 0;
        window.frozen = true;
      };
      const press = () => {
        dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ' }));
        if (after !== undefined) setTimeout(stop, after);
      };
      window.phaDam.shoot(x, y);
      if (tick) setTimeout(press, (tick * 1000) / 60);
      if (after === undefined || !tick) setTimeout(stop, ms);
    },
    { x, y, tick: trick === true ? way[2] : trick, ms, after },
  );
  await until('the picture to stop', () => page.evaluate(() => window.frozen));
}

const castle = { x: 330, y: 150, w: 524 };

export default [
  { name: 'cuoi', query: 'demo&level=38', play: ({ sleep }) => sleep(3000) },
  {
    name: 'keo',
    query: 'demo&level=3',
    play: async ({ page, sleep }) => {
      await sleep(3000);
      await page.mouse.move(400, 260);
      await page.mouse.down();
      await page.mouse.move(340, 290, { steps: 3 });
      await page.mouse.move(296, 318, { steps: 3 });
      await sleep(500);
    },
  },
  { name: 'chieu', query: 'demo&level=13', play: (it) => shoot(it, { trick: 18, after: 130 }) },
  { name: 'trai', query: 'demo&level=9', play: (it) => shoot(it, { trick: 13, after: 230 }) },
  { name: 'no', query: 'demo&level=33', play: (it) => shoot(it, { after: 170, ms: 1400 }) },
  { name: 'vat', query: 'demo&level=13', crop: castle, play: ({ sleep }) => sleep(3000) },
  { name: 'gio', query: 'demo&level=26', play: ({ sleep }) => sleep(3000) },
  {
    name: 'dau',
    query: 'demo&level=1&solved=0',
    crop: { x: 170, y: 90, w: 514 },
    play: async ({ page, sleep }) => {
      await sleep(2600);
      await page.evaluate(() => window.phaDam.shoot(...window.phaDam.way()[0].slice(0, 2)));
      await page.waitForSelector('#end:not([hidden])');
      await sleep(1500);
    },
  },
  {
    name: 'duong',
    query: 'demo&level=12&solved=11',
    play: async ({ page, sleep }) => {
      await page.click('#list');
      await sleep(700);
    },
  },
];
