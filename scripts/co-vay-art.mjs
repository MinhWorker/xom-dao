// Renders Cờ Vây's images (`scripts/lib/co-vay-paint.js`) into games/co-vay/assets/: the stones, their
// shadow and turns, the board, the bowls, the rocks and the leaves.
//   node scripts/co-vay-art.mjs [stones|tumble|shadow|board|bowls|bowl-shadows|rocks|leaves]     (no argument: all of them)
// `--chrome=<path>`: a Chromium to render with, if Playwright's own is missing. `--draft`: fewer
// lights, quicker. `--out=<folder>`: write there instead.
import { resolve } from 'node:path';
import sharp from 'sharp';
import { paint } from './lib/paint-page.mjs';

/** WebP quality of each image. */
const QUALITY = {
  stones: 90,
  tumble: 86,
  shadow: 80,
  board: 84,
  bowls: 88,
  'bowl-shadows': 80,
  rocks: 86,
  leaves: 86,
};

const args = process.argv.slice(2);
const flag = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const wanted = args.filter((arg) => !arg.startsWith('--'));
for (const name of wanted) {
  if (!QUALITY[name]) throw new Error(`unknown image "${name}"`);
}
const out = resolve(flag('out') ?? resolve(import.meta.dirname, '../games/co-vay/assets'));
await paint(
  'co-vay-paint.js',
  wanted.length ? wanted : Object.keys(QUALITY),
  flag('chrome'),
  async (name, png) => {
    const { size } = await sharp(png)
      .webp({ quality: QUALITY[name], alphaQuality: 90, effort: 6 })
      .toFile(resolve(out, `${name}.webp`));
    console.log(`wrote ${name}.webp (${Math.round(size / 1024)} KB)`);
  },
  args.includes('--draft') ? 0.25 : 1,
);
