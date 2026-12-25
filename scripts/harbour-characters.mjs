// Draws the Bến's characters into apps/hub/src/harbour-art/harbour-<id>.webp:
//   node scripts/harbour-characters.mjs [long|dang|nam ...] [--out=<dir>]   (no id: all)
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { CHARACTER_IDS, characterSvg } from './lib/harbour-cast.mjs';

const HEIGHT = 1500;
/** Drawn a little larger than it is saved, so that the edges come out smooth. */
const SCALE = 1.25;

const args = process.argv.slice(2);
const root = resolve(fileURLToPath(import.meta.url), '../..');
const out = args.find((arg) => arg.startsWith('--out='))?.slice(6);
const ids = args.filter((arg) => !arg.startsWith('--'));

for (const id of ids.length ? ids : CHARACTER_IDS) {
  const file = resolve(out ?? resolve(root, 'apps/hub/src/harbour-art'), `harbour-${id}.webp`);
  const drawn = await sharp(Buffer.from(characterSvg(id, SCALE)), { unlimited: true })
    .png({ compressionLevel: 1 })
    .toBuffer();
  const { width, height } = await sharp(await sharp(drawn).trim().toBuffer())
    .resize({ height: HEIGHT })
    .webp({ quality: 90, alphaQuality: 95, smartSubsample: true, effort: 6 })
    .toFile(file);
  console.log(file, `${width}×${height}`);
}
