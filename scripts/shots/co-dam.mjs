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

/** Plays `moves` (paths of squares 0 to 63, row by row from the top) for both, Black first. */
const play = async (s, moves) => {
  await people(s);
  for (const [i, move] of moves.split(' ').entries()) {
    await s.command('move', {
      player: i % 2,
      event: 'move',
      payload: { path: move.split('-').map(Number) },
    });
    await s.sleep(350);
  }
};

const myTurn = async (s) => {
  await s.until('the turn', () => s.page.evaluate(() => window.coDam.myTurn()), 60);
  await s.sleep(500);
};

const tap = async (s, square) => {
  const at = await s.page.evaluate((i) => window.coDam.screenOf(i), square);
  await s.page.touchscreen.tap(at.x, at.y);
  await s.sleep(700);
};

/** Black's piece on `square` picked after `moves`. */
const picked = (name, square, moves, extra = {}) => ({
  name,
  harness: { bots: 1 },
  play: async (s) => {
    await play(s, moves);
    await myTurn(s);
    await tap(s, square);
    await names(s);
  },
  ...extra,
});

const CHAIN = '42-33 21-28 33-24 12-21 44-35 28-42 51-44 3-12 40-33 17-26';

export default [
  {
    name: 'ban-co',
    harness: { bots: 1 },
    play: async (s) => {
      await play(s, '46-39 17-24 42-35 23-30 35-28 19-37');
      await myTurn(s);
      await names(s);
    },
  },
  picked('quan-thuong', 44, '42-35 17-24 46-39 21-28', { crop: { x: 170, y: 130, w: 400 } }),
  picked(
    'an-quan',
    37,
    '46-39 17-24 42-35 23-30 35-28 19-37 51-42 10-17 53-46 37-51 58-44 1-10 46-37 12-19',
    {
      crop: { x: 200, y: 90, w: 380 },
    },
  ),
  picked('an-lien', 49, CHAIN, { crop: { x: 75, y: 55, w: 520 } }),
  {
    name: 'phong-vua',
    crop: { x: 140, y: 30, w: 360 },
    harness: { bots: 1 },
    play: async (s) => {
      await play(s, `${CHAIN} 49-35-17-3`);
      await s.sleep(9000);
      await names(s);
    },
  },
  picked('vua', 12, '44-35 17-24 46-39 21-28 35-21 12-30 53-46 3-12 39-21-3 14-21 3-12 5-14', {
    crop: { x: 110, y: 45, w: 460 },
  }),
  {
    name: 'thang',
    harness: { bots: 1 },
    play: async (s) => {
      await play(
        s,
        '40-33 19-28 33-24 21-30 44-37 30-44 53-35-21 14-28 42-35 10-19 24-10 3-17 35-21-3 23-30 3-24 8-17 24-10-37-23 1-10 62-53 5-12 49-42 7-14 23-5-26 10-17 26-8',
      );
      await s.until('the end', () => s.page.evaluate(() => document.body.dataset.end), 60);
      await s.sleep(900);
      await names(s);
    },
  },
  {
    name: 'cau-hoa',
    crop: { x: 404, y: 226, w: 450 },
    harness: { bots: 1 },
    play: async (s) => {
      await play(s, '42-35 17-24 46-39 21-28');
      await myTurn(s);
      await s.command('move', { player: 1, event: 'draw', payload: {} });
      await s.sleep(800);
      await names(s);
    },
  },
];
