/** The player's square tapped, so that its arrows show. */
const pick = async ({ page, sleep }, square) => {
  const at = await page.evaluate((s) => window.oAnQuan.at(s), square);
  await page.touchscreen.tap(at.x, at.y);
  await sleep(500);
};

/** A given board (`q`: with its mandarin), the points taken and one move, `ms` after it starts. */
export const moment = (name, board, taken, move, ms, extra = {}) => ({
  name,
  query: `demo=1&once&board=${board}&taken=${taken}&moves=${encodeURIComponent(move)}`,
  // The computers think for 700 ms, and the runner has waited 1200.
  hide: ['#banner'],
  play: ({ sleep }) => sleep(ms),
  ...extra,
});

export default [
  { name: 'ban-choi', query: 'demo=1&play', hide: ['#banner'] },
  {
    name: 'rai-soi',
    query: 'demo=1&play&board=5,5,5,5,5,0q,5,5,5,5,5,0q',
    crop: { x: 70, y: 85, w: 640 },
    hide: ['#banner'],
    play: (s) => pick(s, 2),
  },
  moment('rai-tiep', '4,1,0,6,2,3q,4,2,5,0,3,3q', '9,8', '1+', 700),
  moment('an', '2,1,0,0,6,3q,4,2,5,0,3,3q', '12,9', '1+', 330),
  moment('an-quan', '0,2,1,0,0,7q,3,2,5,0,3,6q', '12,9', '2+', 330),
  {
    name: 'quan-non',
    query: 'demo=1&play&board=3,2,1,0,0,2q,3,2,5,0,3,6q&taken=12,11',
    crop: { x: 364, y: 100, w: 490 },
    hide: ['#banner'],
    play: (s) => pick(s, 2),
  },
  {
    ...moment('het-soi', '', '', '', 640),
    query: `demo=1&once&as=b&board=3,2,1,0,1,7q,0,0,0,0,0,6q&taken=13,17&moves=${encodeURIComponent('2+')}`,
  },
  moment('ket-thuc', '0,2,0,0,0,0,0,2,0,0,1,0', '24q,21q', '1+', 2600, { hide: [] }),
];
