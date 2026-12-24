/** Starts a Match between two people instead of the computer's: the page has the first seat. */
const people = async (s) => {
  await s.command('reset');
  await s.command('create');
  await s.page.reload();
  await s.command('join', { headless: true });
  await s.until('the Match between two people', () => s.command('start').then(() => true));
  await s.until('the board', async () => (await s.state()).match?.status === 'playing');
  await s.sleep(2500);
};

/** Names on the cards instead of the Harness' own. */
const names = (s) =>
  s.page.evaluate(() => {
    for (const [side, name] of [
      ['me', 'Minh'],
      ['them', 'Lan'],
    ]) {
      document.querySelector(`#seat-${side} .name`).textContent = name;
    }
  });

const still = async ({ page, until, sleep }) => {
  await sleep(150);
  await until('the stones to rest', () => page.evaluate(() => !window.coVay.busy()));
  await sleep(200);
};

/** Puts stones down in turn, Black first; a stone is `x.y` from the top left. */
const play = async (s, stones) => {
  await people(s);
  for (const [i, stone] of stones.split(' ').entries()) {
    const [x, y] = stone.split('.').map(Number);
    await s.command('move', { player: i % 2, event: 'place', payload: { x, y } });
    await still(s);
  }
};

const where = (s, stone) => {
  const [x, y] = stone.split('.').map(Number);
  return s.page.evaluate(([i, j]) => window.coVay.at(i, j), [x, y]);
};

const tap = async (s, stone) => {
  const at = await where(s, stone);
  await s.page.touchscreen.tap(at.x, at.y);
  await s.sleep(400);
};

export default [
  { name: 'ban-co', query: 'demo=3&skip=170', play: ({ sleep }) => sleep(300) },
  {
    name: 'dat-quan',
    crop: { x: 374, y: 210, w: 480 },
    harness: { bots: 1 },
    play: async (s) => {
      await play(s, '3.3 15.3 15.15 3.15 16.5 13.2 5.2 2.5 9.3 16.13');
      await tap(s, '14.13');
      await names(s);
    },
  },
  {
    name: 'bat-quan',
    crop: { x: 150, y: 155, w: 320 },
    harness: { bots: 1 },
    play: async (s) => {
      await play(s, '9.8 9.9 8.9 10.9 10.8 10.10 11.9 12.8 11.10 12.11 10.11 8.11');
      await tap(s, '9.10');
      await names(s);
    },
  },
  {
    name: 'het-khi',
    crop: { x: 136, y: 150, w: 320 },
    harness: { bots: 1 },
    play: async (s) => {
      await play(s, '7.8 9.8 7.9 8.9 11.9 10.9 8.10 9.10 9.11 8.8 8.7 10.10');
      await tap(s, '9.9');
      await names(s);
    },
  },
  {
    name: 'cuop',
    crop: { x: 150, y: 150, w: 320 },
    harness: { bots: 1 },
    play: async (s) => {
      await play(s, '9.8 10.8 8.9 11.9 9.10 10.10 10.9 9.9');
      await names(s);
    },
  },
  {
    name: 'dem',
    crop: { x: 304, y: 171, w: 550 },
    query: 'demo=3&skip=262&end=260',
    play: ({ sleep }) => sleep(1500),
  },
  {
    name: 'diem',
    query: 'demo=3&as=w&skip=262&end=260',
    play: async ({ page, sleep, until }) => {
      await until('the count', () =>
        page.evaluate(() => document.querySelector('.banner.shown') !== null),
      );
      await sleep(3000);
    },
  },
  {
    name: 'xin-thua',
    crop: { x: 374, y: 210, w: 480 },
    harness: { bots: 1 },
    play: async (s) => {
      await play(s, '15.3 3.15 15.15 3.3 2.13 5.16');
      await s.page.tap('#resign');
      await s.sleep(400);
      await names(s);
    },
  },
];
