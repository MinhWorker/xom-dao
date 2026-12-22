// Paints Tiến Lên's images in code (`scripts/lib/tien-len-paint.js`) into games/tien-len/assets/:
// the cards, the table, its inlaid edge and the sprites of the effects.
//   node scripts/tien-len-art.mjs [cards|table|inlay|effects]     (no argument: all of them)
// `--chrome=<path>`: a Chromium to paint with, if Playwright's own is missing.
import { resolve } from 'node:path';
import sharp from 'sharp';
import { paint } from './lib/tien-len-art.mjs';

const OUT = resolve(import.meta.dirname, '../games/tien-len/assets');
/** WebP quality of each image. */
const QUALITY = { cards: 90, table: 86, inlay: 88, effects: 92 };

const wanted = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const chrome = process.argv.find((arg) => arg.startsWith('--chrome='))?.slice(9);
for (const name of wanted) {
  if (!QUALITY[name]) throw new Error(`unknown image "${name}"`);
}
const made = await paint(wanted.length ? wanted : Object.keys(QUALITY), chrome);
for (const [name, png] of Object.entries(made)) {
  const file = resolve(OUT, `${name}.webp`);
  const { size } = await sharp(png)
    .webp({ quality: QUALITY[name], alphaQuality: 100, effort: 6 })
    .toFile(file);
  console.log(`wrote ${name}.webp (${Math.round(size / 1024)} KB)`);
}
