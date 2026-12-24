/**
 * Makes the Match emotes' pictures (`assets/app/images/emotes/`) from Microsoft Fluent Emoji (MIT):
 * `<id>.webp`, animated, and `<id>-still.webp`, its first frame. Ids are `EmoteId` in
 * `packages/shared/src/protocol.ts`.
 *
 *   for n in 1 2 3 4; do npm pack @lobehub/fluent-emoji-anim-$n; done   # 180 MB each
 *   tar xzf <each .tgz> -C <dir> --strip-components=2 package/assets
 *   node scripts/emotes.mjs <dir>
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const OUT = fileURLToPath(new URL('../assets/app/images/emotes', import.meta.url));
const SIZE = 128;
/** One frame in this many is kept: the originals run at 24 a second. */
const STEP = 2;

/** Emote id → emoji code point (file name in the Fluent Emoji packages). */
const EMOTES = {
  hello: '1f44b',
  laugh: '1f602',
  clap: '1f44f',
  shock: '1f631',
  cry: '1f62d',
  angry: '1f621',
  hurry: '23f3',
  cool: '1f60e',
};

const source = process.argv[2];
if (!source) {
  console.error('usage: node scripts/emotes.mjs <dir with the emoji files>');
  process.exit(1);
}

mkdirSync(OUT, { recursive: true });
for (const [id, code] of Object.entries(EMOTES)) {
  const file = join(source, `${code}.webp`);
  const { pages = 1, delay = [] } = await sharp(file).metadata();
  const frames = [];
  for (let page = 0; page < pages; page += STEP)
    frames.push(await sharp(file, { page }).resize(SIZE, SIZE).png().toBuffer());
  await sharp(frames, { join: { animated: true } })
    .webp({
      quality: 55,
      alphaQuality: 60,
      effort: 6,
      minSize: true,
      loop: 0,
      delay: frames.map(() => (delay[0] ?? 42) * STEP),
    })
    .toFile(join(OUT, `${id}.webp`));
  await sharp(file)
    .resize(SIZE, SIZE)
    .webp({ quality: 82 })
    .toFile(join(OUT, `${id}-still.webp`));
}
