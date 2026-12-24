/** The Match of a seed, `skip` rolls and moves in, waiting for the player. */
const waiting = (seed, skip) => ({
  query: `demo=${seed}&play&skip=${skip}`,
  play: ({ sleep }) => sleep(2200),
});

export default [
  { name: 'dua-ngua', query: 'demo=4&skip=150', play: ({ sleep }) => sleep(1500) },
  { name: 'gieo', crop: { x: 414, y: 140, w: 440 }, ...waiting(4, 60) },
  { name: 'xuat-chuong', crop: { x: 170, y: 212, w: 450 }, ...waiting(12, 131) },
  { name: 'chay', ...waiting(20, 1258) },
  {
    name: 'da-ngua',
    query: 'stage=kick',
    crop: { x: 206, y: 20, w: 400 },
    hide: ['#banner'],
    play: ({ sleep }) => sleep(550),
  },
  { name: 'cua-chuong', crop: { x: 200, y: 190, w: 480 }, ...waiting(49, 353) },
  {
    name: 've-dich',
    query: 'stage=finish',
    crop: { x: 254, y: 150, w: 360 },
    hide: ['#banner'],
    play: ({ sleep }) => sleep(2500),
  },
  { name: 'thang', query: 'stage=win', play: ({ sleep }) => sleep(5000) },
];
