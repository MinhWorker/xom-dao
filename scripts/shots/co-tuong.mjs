/** Waits until nothing moves on the board. */
const still = async ({ page, until, sleep }) => {
  await sleep(150);
  await until('the pieces to rest', () => page.evaluate(() => !window.coTuong.busy()));
  await sleep(200);
};

/** A point's number from its name: files a to i, rows 0 (Red's) to 9. */
const point = (name) => 'abcdefghi'.indexOf(name[0]) + (9 - Number(name[1])) * 9;

/** Plays the next of the scene's `moves`. */
const go = async (s) => {
  await s.page.evaluate(() => window.coTuong.go());
  await still(s);
};

const tap = async (s, name) => {
  const at = await s.page.evaluate((i) => window.coTuong.at(i), point(name));
  await s.page.touchscreen.tap(at.x, at.y);
  await still(s);
};

/** Starts a Match between two people instead: the page is Red, `moves` are played for both. */
const people = async (s, moves) => {
  await s.command('reset');
  await s.command('create');
  await s.page.reload();
  await s.command('join', { headless: true });
  await s.until('the Match between two people', () => s.command('start').then(() => true));
  await s.until('the board', async () => (await s.state()).match?.status === 'playing');
  await s.sleep(2500);
  for (const [i, move] of moves.entries()) {
    await s.command('move', {
      player: i % 2,
      event: 'move',
      payload: { from: point(move), to: point(move.slice(2)) },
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

const picked = (name, from, position, extra = {}) => ({
  name,
  query: `labels=viet&stage=${position}`,
  play: (s) => tap(s, from),
  ...extra,
});

export default [
  {
    name: 'chieu-bi',
    query: 'stage=rnbakabnr/9/1c5c1/p1p3p1p/4C4/9/P1P3P1P/1C7/9/RNBAKABNR r&moves=b2e2',
    play: async (s) => {
      await go(s);
      await s.sleep(3100);
    },
  },
  { name: 'chu-viet', query: 'labels=viet&stage=start r', play: still },
  picked('tuong-si', 'e1', 'r2akab1r/9/2n1b1n2/p1p1p1p1p/9/2P6/P3P1P1P/2N3N2/4K4/R1BA1AB1R r', {
    crop: { x: 90, y: 214, w: 440 },
  }),
  picked('tuong', 'e2', 'r1bakab1r/9/1cn3nc1/p1p1p1p1p/9/9/P1PNP1P1P/1C2B2C1/9/R2AKABNR r', {
    crop: { x: 66, y: 196, w: 480 },
  }),
  picked('xe-phao', 'e2', 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C2C4/9/RNBAKABNR r', {
    crop: { x: 66, y: 118, w: 490 },
  }),
  picked('ma', 'e4', 'r1bakab1r/9/1cn3nc1/p1p3p1p/4p4/4N4/P7P/1C5C1/9/R1BAKABNR r', {
    crop: { x: 82, y: 118, w: 440 },
  }),
  picked('tot', 'c5', 'r1bakab1r/9/1cn3nc1/p3p3p/2P3p2/9/P3P1P1P/1CN3NC1/9/R1BAKAB1R r', {
    crop: { x: 66, y: 106, w: 440 },
  }),
  {
    name: 'chieu',
    crop: { x: 52, y: 190, w: 494 },
    query:
      'labels=viet&stage=2bakab2/9/1cn3n2/p1p1p1p1p/r8/9/P1P3P1P/1CN3NC1/9/R1BAKAB1R b&moves=a5e5',
    play: go,
  },
  {
    name: 'hoa',
    crop: { x: 58, y: 100, w: 490 },
    harness: { bots: 1 },
    play: async (s) => {
      await people(s, ['h2e2', 'h9g7', 'h0g2', 'b9c7', 'i0h0', 'i9h9']);
      await s.command('move', { player: 0, event: 'draw', payload: {} });
      await s.sleep(500);
      await s.command('move', { player: 1, event: 'draw', payload: {} });
      await s.sleep(1200);
    },
  },
  {
    name: 'cau-hoa',
    crop: { x: 304, y: 171, w: 550 },
    hide: ['#toast'],
    harness: { bots: 1 },
    play: async (s) => {
      await people(s, ['b2e2', 'b9c7', 'b0c2', 'h9g7', 'a0b0', 'a9b9']);
      await s.command('move', { player: 1, event: 'draw', payload: {} });
      await s.sleep(800);
      await names(s);
    },
  },
];
