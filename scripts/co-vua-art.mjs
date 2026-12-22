// Renders Cờ Vua's images (`scripts/lib/co-vua-paint.js`) into games/co-vua/assets/: the pieces and
// their shadows, the pieces turning over, the falling kings, the board and the table.
//   node scripts/co-vua-art.mjs [pieces|shadows|tumble|fall|board|cup|tile]     (no argument: all of them)
// `--chrome=<path>`: a Chromium to render with, if Playwright's own is missing. `--draft`: fewer
// lights, quicker. `--out=<folder>`: write there instead.
import { resolve } from 'node:path';
import sharp from 'sharp';
import { paint } from './lib/paint-page.mjs';

/** WebP quality of each image. */
const QUALITY = { pieces: 90, shadows: 80, tumble: 84, fall: 86, board: 84, cup: 88, tile: 80 };

const args = process.argv.slice(2);
const flag = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const wanted = args.filter((arg) => !arg.startsWith('--'));
for (const name of wanted) {
  if (!QUALITY[name]) throw new Error(`unknown image "${name}"`);
}
const out = resolve(flag('out') ?? resolve(import.meta.dirname, '../games/co-vua/assets'));
await paint(
  'co-vua-paint.js',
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
