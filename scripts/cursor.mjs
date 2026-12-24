// Draws the Hub's hand cursor, in a black fingerless glove, and writes
// assets/app/images/cursor-hand.png (32 px) and cursor-hand@2x.png (64 px). The hotspot is the
// index fingertip: (7, 2) in 1x pixels.
//   node scripts/cursor.mjs
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const OUT = resolve(fileURLToPath(import.meta.url), '../../assets/app/images');

const INK = '#0b0d10';
const GLOVE = { base: '#23272e', light: '#3d444f', dark: '#15181d' };
const SKIN = { base: '#eeb084', light: '#fbd0a9', dark: '#cf8a5f' };

/** The hand, upright with the fingertip at (0, 0); the group tilts it 20° to lean like an arrow. */
const BARE = {
  index: 'M-2 9V2Q-2 0 0 0T2 2V9Z',
  middle: 'M2 13V10.2Q2 8.5 3.7 8.5T5.4 10.2V13Z',
  ring: 'M5.4 14V11.3Q5.4 9.6 7.1 9.6T8.8 11.3V14Z',
  pinky: 'M8.8 15V12.7Q8.8 11.2 10.3 11.2T11.8 12.7V15Z',
  thumb: 'M-3.4 16.4L-6.7 12.6Q-7.6 11.2-6.5 10.3T-4 10.7L-1.6 13.6Z',
};
const COVERED = {
  hand: 'M-2.2 7.4H2.2V12H5.5V13H8.9V14.1H12V18.6Q12 21 10.6 22.8L9.8 27H1.4L.9 23.4Q-.6 22.4-1.8 20.6L-4.9 15.2L-2.2 12.9Z',
};
const paths = (shapes, fill = '') =>
  Object.values(shapes)
    .map((d) => `<path d="${d}"${fill && ` fill="${fill}"`}/>`)
    .join('');
const outline = paths(BARE) + paths(COVERED);

const HAND = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <g transform="translate(7.2 2.1) scale(1.02) rotate(-20)" stroke-linejoin="round" stroke-linecap="round">
    <g fill="#fff" stroke="#fff" stroke-width="3.1">${outline}</g>
    <g fill="${INK}" stroke="${INK}" stroke-width="1.7">${outline}</g>
    ${paths(BARE, SKIN.base)}
    <path d="M-2 8V2Q-2 0 0 0V8ZM2 12V10.2Q2 8.5 3.7 8.5V12ZM5.4 13V11.3Q5.4 9.6 7.1 9.6V13ZM8.8 14V12.7Q8.8 11.2 10.3 11.2V14Z" fill="${SKIN.light}"/>
    <path d="M-3.4 16.4L-6.7 12.6Q-7.1 12-7.1 11.5L-2.6 15Z" fill="${SKIN.dark}"/>
    ${paths(COVERED, GLOVE.base)}
    <path d="M-2.2 7.4H0V14.5L2.6 18L.9 23.4Q-.6 22.4-1.8 20.6L-4.9 15.2L-2.2 12.9Z" fill="${GLOVE.light}"/>
    <path d="M12 15.5V18.6Q12 21 10.6 22.8L9.8 27H6.4L8.6 20.5Z" fill="${GLOVE.dark}"/>
    <path d="M1 24.2H10.3" stroke="#ffc234" stroke-width="1.3" stroke-linecap="butt"/>
    <path d="M2.1 9.5V15M5.5 12V16M8.9 13.2V16.8" fill="none" stroke="${INK}" stroke-width=".8"/>
  </g>
</svg>`;

for (const [size, name] of [
  [32, 'cursor-hand.png'],
  [64, 'cursor-hand@2x.png'],
]) {
  await sharp(Buffer.from(HAND), { density: (72 * size) / 32 })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(resolve(OUT, name));
  console.log(`${name}: ${size}×${size}`);
}
