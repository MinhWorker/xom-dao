/** Waits until nothing moves on the board. */
const still = async ({ page, until, sleep }) => {
  await sleep(150);
  await until('the pieces to rest', () => page.evaluate(() => !window.coVua.busy()));
  await sleep(200);
};

/** Plays the next of the scene's `moves`. */
const go = async (s) => {
  await s.page.evaluate(() => window.coVua.go());
  await still(s);
};

/** Taps a square such as `e4` (White at the bottom). */
const tap = async (s, name) => {
  const square = 'abcdefgh'.indexOf(name[0]) + (8 - Number(name[1])) * 8;
  const at = await s.page.evaluate((i) => window.coVua.at(i), square);
  await s.page.touchscreen.tap(at.x, at.y);
  await still(s);
};

/** Starts a Match between two people instead: the page is White, `moves` are played for both. */
const people = async (s, moves) => {
  await s.command('reset');
  await s.command('create');
  await s.page.reload();
  await s.command('join', { headless: true });
  await s.until('the Match between two people', () => s.command('start').then(() => true));
  await s.until('the board', async () => (await s.state()).match?.status === 'playing');
  await s.sleep(2500);
  for (const [i, move] of moves.entries()) {
    const at = (name) => 'abcdefgh'.indexOf(name[0]) + (8 - Number(name[1])) * 8;
    await s.command('move', {
      player: i % 2,
      event: 'move',
      payload: { from: at(move), to: at(move.slice(2)) },
    });
    await still(s);
  }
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

const picked = (name, square, position, extra = {}) => ({
  name,
  query: `stage=${position}`,
  play: (s) => tap(s, square),
  ...extra,
});

export default [
  {
    name: 'chieu-het',
    query: 'stage=r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w&moves=h5f7',
    play: async (s) => {
      await go(s);
      await s.sleep(600);
    },
  },
  picked('hau', 'd4', 'r4rk1/1p2nppp/p3p3/3p4/3Q4/2P2N2/PP3PPP/R4RK1 w'),
  picked('ma', 'd5', 'r1bq1rk1/ppp2ppp/3p1n2/2bNp3/2B1P3/3P1N2/PPP2PPP/R1BQ1RK1 w', {
    crop: { x: 42, y: 78, w: 480 },
  }),
  picked('tot', 'c2', 'r2q1rk1/ppp2ppp/3p4/2b1p3/4P3/1b1n1N2/PPP2PPP/R1BQ1RK1 w', {
    crop: { x: 34, y: 206, w: 480 },
  }),
  {
    name: 'phong-cap',
    crop: { x: 94, y: 0, w: 480 },
    query: 'stage=2r3k1/4Pppp/8/3q4/8/6P1/3Q1P1P/4R1K1 w',
    play: async (s) => {
      await tap(s, 'e7');
      await tap(s, 'e8');
      await s.sleep(400);
    },
  },
  picked('nhap-thanh', 'e1', 'r3k2r/ppp2ppp/2nqbn2/3pp3/3PP3/2NQBN2/PPP2PPP/R3K2R w', {
    crop: { x: 34, y: 168, w: 554 },
  }),
  {
    name: 'qua-duong',
    harness: { bots: 1 },
    crop: { x: 94, y: 40, w: 480 },
    play: async (s) => {
      await people(s, ['e2e4', 'g8f6', 'e4e5', 'd7d5']);
      await tap(s, 'e5');
    },
  },
  {
    name: 'chieu',
    crop: { x: 36, y: 160, w: 560 },
    query: 'stage=rnbqkbnr/pppp1ppp/8/4p3/4PP2/8/PPPP2PP/RNBQKBNR b&moves=d8h4',
    play: go,
  },
  {
    name: 'hoa',
    crop: { x: 34, y: 0, w: 554 },
    query: 'stage=7k/8/5K2/8/8/p7/P5Q1/8 w&moves=g2g6',
    play: async (s) => {
      await go(s);
      await s.sleep(600);
    },
  },
  {
    name: 'cau-hoa',
    hide: ['#toast'],
    harness: { bots: 1 },
    crop: { x: 304, y: 171, w: 550 },
    play: async (s) => {
      await people(s, ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5']);
      await s.command('move', { player: 1, event: 'draw', payload: {} });
      await s.sleep(800);
      await names(s);
    },
  },
];
