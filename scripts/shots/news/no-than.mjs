const play =
  (run = () => {}, rest = 1000) =>
  async ({ page, until, sleep }) => {
    await until('the field', () => page.evaluate(() => Boolean(window.noThan?.state())));
    await page.evaluate(run);
    await sleep(rest);
  };
const field = { touch: false, hide: ['#banner', '#labels'], view: { width: 1024, height: 576 } };

export default [
  { ...field, name: 'dem', query: 'demo=3&night=34&spend=900000&play=15&auto&still', play: play() },
  {
    ...field,
    name: 'ngay',
    query: 'demo=5&night=15&spend=26000&cash=1800&still',
    play: play(() => window.noThan.take('choi')),
  },
  {
    ...field,
    name: 'trong-dong',
    view: { width: 1280, height: 720 },
    query: 'demo=1&night=31&spend=700000&cash=42000&still',
    play: play(() => {
      window.noThan.pick('voi');
      window.noThan.open('drum');
    }),
  },
];
