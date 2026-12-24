// Paints Tam Quốc Sát's generals and cards from the SVG in `scripts/lib/tam-quoc-sat-*.mjs`:
//   node scripts/tam-quoc-sat-art.mjs [general id | cards | fx | table]...   (no argument: all)
// A general is one sheet of 4×2 pictures of 512×640, in the order of LAYERS (`client/heroes.ts` mirrors it).
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import {
  CARD_H,
  CARD_W,
  cardBack,
  cardFace,
  GROUP,
  PICTURES,
  TABLE,
  tableTop,
} from './lib/tam-quoc-sat-cards.mjs';
import { FX_SIZE, MARKS, markSvg } from './lib/tam-quoc-sat-fx.mjs';
import { PAINTINGS } from './lib/tam-quoc-sat-generals.mjs';
import { at, DEFS, g, H, W } from './lib/tam-quoc-sat-kit.mjs';

const OUT = resolve(fileURLToPath(import.meta.url), '../../games/tam-quoc-sat/assets');
const LAYERS = ['bg', 'back', 'body', 'head', 'beard', 'weapon', 'glow', 'lids'];
const CAST = new Set(['back', 'body', 'head', 'beard', 'weapon']);

const svg = (inside, w = W, h = H) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${DEFS}${inside}</svg>`,
  );
/** Paper grain and a darker edge over a whole picture. */
const GRAIN = `<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.7 0.9" numOctaves="3" seed="7"/><feColorMatrix values="0 0 0 0 0.12  0 0 0 0 0.05  0 0 0 0 0.04  0.9 0 0 0 -0.34"/></filter>`;

async function general(id) {
  const painting = PAINTINGS[id]();
  const cells = await Promise.all(
    LAYERS.map(async (layer, i) => {
      const inside = painting[layer];
      const drawn =
        layer === 'bg'
          ? `${g(inside, 'filter="url(#brush)"')}${GRAIN}<rect width="${W}" height="${H}" filter="url(#grain)" opacity="0.7"/>`
          : g(g(inside, 'filter="url(#brush)"'), CAST.has(layer) ? 'filter="url(#cast)"' : '');
      const input = await sharp(svg(drawn)).resize(W, H).png({ compressionLevel: 3 }).toBuffer();
      return { input, left: (i % 4) * W, top: Math.floor(i / 4) * H };
    }),
  );
  await sharp({ create: { width: W * 4, height: H * 2, channels: 4, background: '#0000' } })
    .composite(cells)
    .webp({ quality: 84, alphaQuality: 90, effort: 5 })
    .toFile(resolve(OUT, `general-${id}.webp`));
  // The whole picture, for the pages (choosing a general).
  const flat = await sharp({ create: { width: W, height: H, channels: 4, background: '#000' } })
    .composite(cells.slice(0, 6).map(({ input }) => ({ input, left: 0, top: 0 })))
    .png()
    .toBuffer();
  await sharp(flat)
    .resize(320, 400)
    .webp({ quality: 82, effort: 5 })
    .toFile(resolve(OUT, `face-${id}.webp`));
}

/** All faces in the order of KINDS, then the back: 5×5. */
async function cards() {
  const faces = [...Object.keys(GROUP).map(cardFace), cardBack()];
  const cells = await Promise.all(
    faces.map(async (face, i) => ({
      input: await sharp(
        svg(
          `${face}${GRAIN}<rect width="${CARD_W}" height="${CARD_H}" filter="url(#grain)" opacity="0.55"/>`,
          CARD_W,
          CARD_H,
        ),
      )
        .png({ compressionLevel: 3 })
        .toBuffer(),
      left: (i % 5) * CARD_W,
      top: Math.floor(i / 5) * CARD_H,
    })),
  );
  await sharp({
    create: { width: CARD_W * 5, height: CARD_H * 5, channels: 3, background: '#000' },
  })
    .composite(cells)
    .webp({ quality: 84, effort: 5 })
    .toFile(resolve(OUT, 'cards.webp'));
}

/** The brush marks (`fx.webp`), and the cards' pictures without paper, 6×4 of 256 (`pictures.webp`). */
async function fx() {
  const marks = await Promise.all(
    Object.entries(MARKS).map(async ([name, [left, top, w, h]]) => ({
      input: await sharp(svg(markSvg(name), w, h))
        .png({ compressionLevel: 3 })
        .toBuffer(),
      left,
      top,
    })),
  );
  const blank = (width, height) =>
    sharp({ create: { width, height, channels: 4, background: '#0000' } });
  await blank(FX_SIZE, FX_SIZE)
    .composite(marks)
    .webp({ quality: 80, alphaQuality: 82, effort: 5 })
    .toFile(resolve(OUT, 'fx.webp'));
  const pictures = await Promise.all(
    Object.keys(GROUP).map(async (kind, i) => ({
      input: await sharp(
        svg(g(at(128, 128, PICTURES[kind](), 0, 1.08), 'filter="url(#brush)"'), 256, 256),
      )
        .png({ compressionLevel: 3 })
        .toBuffer(),
      left: (i % 6) * 256,
      top: Math.floor(i / 6) * 256,
    })),
  );
  await blank(1536, 1024)
    .composite(pictures)
    .webp({ quality: 84, alphaQuality: 88, effort: 5 })
    .toFile(resolve(OUT, 'pictures.webp'));
}

const table = () =>
  sharp(svg(tableTop(), ...TABLE))
    .webp({ quality: 80, effort: 5 })
    .toFile(resolve(OUT, 'table.webp'));

mkdirSync(OUT, { recursive: true });
const jobs = {
  cards,
  fx,
  table,
  ...Object.fromEntries(Object.keys(PAINTINGS).map((id) => [id, () => general(id)])),
};
const names = process.argv.slice(2);
await Promise.all(
  (names.length ? names : Object.keys(jobs)).map(async (name) => {
    if (!jobs[name]) throw new Error(`Nothing called "${name}": ${Object.keys(jobs).join(', ')}`);
    await jobs[name]();
    console.log(`painted ${name}`);
  }),
);
