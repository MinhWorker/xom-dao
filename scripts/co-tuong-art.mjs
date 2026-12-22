// Renders Cờ Tướng's images (`scripts/lib/co-tuong-paint.js`) into games/co-tuong/assets/: the pieces with
// their names in Chinese characters and in Vietnamese, their faces and shadow, the board and the mat.
//   node scripts/co-tuong-art.mjs [pieces-han|pieces-viet|faces-han|faces-viet|shadow|board|river|mat|tea]     (no argument: all of them)
// `--chrome=<path>`: a Chromium to render with, if Playwright's own is missing. `--draft`: fewer
// lights, quicker. `--out=<folder>`: write there instead.
import { resolve } from 'node:path';
import sharp from 'sharp';
import { paint } from './lib/paint-page.mjs';

/** WebP quality of each image. */
const QUALITY = {
  'pieces-han': 90,
  'pieces-viet': 90,
  'faces-han': 86,
  'faces-viet': 86,
  shadow: 80,
  board: 86,
  river: 88,
  mat: 76,
  tea: 88,
};

const args = process.argv.slice(2);
const flag = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const wanted = args.filter((arg) => !arg.startsWith('--'));
for (const name of wanted) {
  if (!QUALITY[name]) throw new Error(`unknown image "${name}"`);
}
const out = resolve(flag('out') ?? resolve(import.meta.dirname, '../games/co-tuong/assets'));
await paint(
  'co-tuong-paint.js',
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
