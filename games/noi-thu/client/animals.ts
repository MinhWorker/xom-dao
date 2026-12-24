/**
 * The animals, as SVG in a box of 100 units around 0. Each has its own outline and colour, so that two of a
 * kind are found at a glance; the dark line around them is added by `sprites.ts`.
 */
import { ANIMALS as COUNT } from '../server/game/model.js';

/** Draws an eye: open, or shut with joy. */
type Eye = (x: number, y: number, r?: number) => string;

export interface Animal {
  id: string;
  draw(eye: Eye): string;
}

const DARK = '#2b1712';

export const awake: Eye = (x, y, r = 5) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${DARK}"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.36}" fill="#fff"/>`;
export const happy: Eye = (x, y, r = 5) =>
  `<path d="M${x - r * 1.15} ${y + r * 0.5}Q${x} ${y - r * 1.5} ${x + r * 1.15} ${y + r * 0.5}" fill="none" stroke="${DARK}" stroke-width="${r * 0.62}" stroke-linecap="round"/>`;

const oval = (x: number, y: number, rx: number, ry: number, fill: string, turn = 0) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"${turn ? ` transform="rotate(${turn} ${x} ${y})"` : ''}/>`;
const shape = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`;
const line = (d: string, stroke: string, width = 3) =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** Draws something and its mirror image. */
const both = (body: string) => `${body}<g transform="scale(-1 1)">${body}</g>`;
const blush = (x: number, y: number, fill = '#ff6f61') =>
  `<g opacity="0.5">${oval(x, y, 5.5, 3.5, fill)}${oval(-x, y, 5.5, 3.5, fill)}</g>`;
const eyes = (eye: Eye, x: number, y: number, r?: number) => eye(-x, y, r) + eye(x, y, r);

export const ANIMALS: readonly Animal[] = [
  {
    id: 'vit',
    draw: (eye) =>
      shape('M-4-30C-10-44 2-46 2-38 8-46 16-38 6-29z', '#f2b90f') +
      oval(0, 3, 36, 34, '#ffd52e') +
      oval(-10, -12, 15, 11, '#ffe678', -25) +
      eyes(eye, 16, -4, 5.5) +
      blush(25, 9) +
      shape('M-19 13C-14 5-6 4 0 7 6 4 14 5 19 13 17 24 8 27 0 27-8 27-17 24-19 13z', '#f4791f') +
      line('M-17 14.500C-8 18 8 18 17 14.5', '#b94c0c', 2.5),
  },
  {
    id: 'heo',
    draw: (eye) =>
      both(shape('M-36-18C-42-36-34-42-12-32L-20-14z', '#f07c9d')) +
      oval(0, 4, 37, 33, '#ffa9c0') +
      oval(-10, -13, 16, 9, '#ffc8d7', -18) +
      eyes(eye, 18, -4, 5) +
      oval(0, 13, 16, 12, '#f0688f') +
      oval(-6, 13, 3.2, 5, '#9c2f52') +
      oval(6, 13, 3.2, 5, '#9c2f52') +
      blush(28, 10, '#ff4f7d'),
  },
  {
    id: 'trau',
    draw: (eye) =>
      both(
        shape('M-14-18C-34-16-48-26-42-46-38-34-28-30-12-30z', '#e9dcc0') +
          line('M-40-38C-37-29-29-25-20-24', '#b9a67f', 2.5) +
          oval(-31, -9, 11, 6, '#4b5468', 18),
      ) +
      shape(
        'M-24-22C-12-32 12-32 24-22 30-4 24 20 18 34 10 44-10 44-18 34-24 20-30-4-24-22z',
        '#5d6880',
      ) +
      oval(0, -20, 11, 7, '#717d97') +
      eyes(eye, 15, -2, 5) +
      shape('M-20 20C-16 10 16 10 20 20 22 34 14 41 0 41-14 41-22 34-20 20z', '#a9b2c4') +
      oval(-8, 24, 3.5, 4.5, '#333b4c') +
      oval(8, 24, 3.5, 4.5, '#333b4c'),
  },
  {
    id: 'meo',
    draw: (eye) =>
      both(shape('M-36-4-34-42-8-26z', '#ee7d1a') + shape('M-30-14-29-32-16-24z', '#ffc3a0')) +
      oval(0, 6, 37, 31, '#ff9a34') +
      shape('M-5-25H5L2-10H-2zM-17-22-9-24-9-12-12-11zM17-22 9-24 9-12 12-11z', '#cc5a08') +
      oval(-9, 17, 12, 9, '#fff0d8') +
      oval(9, 17, 12, 9, '#fff0d8') +
      eyes(eye, 17, 2, 5.5) +
      shape('M-5 9H5L0 15z', '#d8435a') +
      both(line('M-23 14-40 10M-23 19-39 22', '#a34706', 2)),
  },
  {
    id: 'cho',
    draw: (eye) =>
      oval(0, 2, 32, 34, '#fbeed8') +
      shape('M2-32C24-32 34-16 32 2 28 12 14 12 8 4 4-6 4-20 2-32z', '#b06a35') +
      both(shape('M-20-29C-40-32-46-6-38 14-28 18-24 2-22-10z', '#7f4319')) +
      eyes(eye, 14, -5, 5.5) +
      oval(0, 16, 15, 12, '#fff8ea') +
      shape('M-5 22C-5 36 7 36 7 22z', '#ff6b7f') +
      oval(0, 9, 8, 5.5, DARK) +
      line('M0 14V20M-9 20C-5 24 5 24 9 20', DARK, 2.5),
  },
  {
    id: 'ga',
    draw: (eye) =>
      shape('M-16-22C-26-40-12-44-7-34-6-48 8-48 8-34 16-44 26-36 16-20z', '#e5262d') +
      oval(0, 4, 30, 34, '#fffaf0') +
      shape('M-29 12C-22 40 22 40 29 12 20 22-20 22-29 12z', '#ead9bb') +
      eyes(eye, 14, -6, 5) +
      oval(-5, 25, 5.5, 9, '#e5262d') +
      oval(5, 25, 5.5, 9, '#e5262d') +
      shape('M-12 4C-4-2 4-2 12 4L0 21z', '#ffb01f') +
      line('M-11 5C-4 9 4 9 11 5', '#b86b00', 2),
  },
  {
    id: 'ech',
    draw: (eye) =>
      both(oval(-19, -21, 15, 15, '#4bab27')) +
      oval(0, 8, 41, 28, '#6fcf3a') +
      oval(0, 21, 28, 13, '#d9f59a') +
      both(oval(-19, -22, 10.5, 10.5, '#fff')) +
      eyes(eye, 18, -21, 6.5) +
      line('M-26 9C-14 21 14 21 26 9', '#245f0f', 3.5) +
      oval(-4, -1, 1.8, 2.2, '#245f0f') +
      oval(4, -1, 1.8, 2.2, '#245f0f') +
      blush(32, 7),
  },
  {
    id: 'cua',
    draw: (eye) =>
      both(
        line('M-26 18-42 26M-24 25-36 38M-28 10-45 13', '#a81616', 5) +
          line('M-24-2C-38-6-38-14-35-22', '#c51f1f', 7) +
          shape(
            'M-28-18C-46-14-50-34-36-46-38-36-33-34-30-34-28-38-26-42-26-46-14-36-18-20-28-18z',
            '#ee3b2e',
          ) +
          line('M-10-10V-24', '#c51f1f', 4.5),
      ) +
      oval(0, 10, 32, 23, '#ee3b2e') +
      oval(-8, 1, 15, 7, '#ff7b62', -14) +
      both(oval(-10, -26, 8, 8, '#fff')) +
      eyes(eye, 10, -26, 5) +
      line('M-10 17C-4 23 4 23 10 17', '#7c0d0d', 3),
  },
  {
    id: 'ca',
    draw: (eye) =>
      shape('M16 2C26-8 34-26 44-28 40-12 40 14 46 30 34 28 24 12 16 2z', '#ffc21f') +
      shape('M-16-20C-8-42 12-40 20-18zM-10 24C-6 40 8 38 12 20z', '#ffc21f') +
      shape('M-46 4C-36-24 6-34 30 2 6 36-34 32-46 4z', '#19b3c4') +
      shape('M-44 8C-24 18 6 18 26 6 4 34-32 30-44 8z', '#9deaf0') +
      line('M-8-14C2-6 2 10-6 20M8-12C15-5 15 8 9 15', '#0c7c8e', 3) +
      eye(-26, -3, 6) +
      line('M-43 9C-38 13-34 12-32 10', '#0a5a68', 2.5),
  },
  {
    id: 'tom',
    draw: (eye) =>
      line('M-26-18C-40-32-34-44-14-46M-22-20C-26-36-12-42 8-40', '#d8452a', 2.5) +
      line('M-14 10-20 26M-2 16-6 32M10 16 10 32', '#d8452a', 4) +
      shape('M26 30 44 24C46 34 42 42 34 46 28 44 24 38 26 30z', '#ff5c3c') +
      shape(
        'M-40-8C-34-28-2-34 20-22 42-8 44 18 34 34L20 28C26 12 14 2 0 6-18 12-36 6-40-8z',
        '#ff8f6d',
      ) +
      line(
        'M-4-27C0-16-1-4-6 6M12-26C15-14 12-6 8 4M28-15C24-6 20 0 17 8M38 2C31 5 26 9 22 14',
        '#d8452a',
        3,
      ) +
      shape('M-40-8-49-16-32-18z', '#ff5c3c') +
      eye(-24, -11, 5.5),
  },
  {
    id: 'rua',
    draw: (eye) =>
      both(oval(-28, -8, 10, 8, '#8fc93a', -30) + oval(-26, 31, 9, 8, '#8fc93a', 30)) +
      shape('M-5 38H5L0 48z', '#8fc93a') +
      oval(0, -28, 15, 16, '#a4dc4c') +
      eyes(eye, 7, -31, 4) +
      line('M-5-22C-2-19 2-19 5-22', '#3b5c0d', 2.5) +
      oval(0, 13, 32, 29, '#8b5a1e') +
      oval(0, 11, 27, 24, '#c98a35') +
      shape('M0-8 13 1V18L0 27-13 18V1z', '#8b5a1e') +
      shape('M0-3 9 3.500V15.500L0 22-9 15.500V3.500z', '#e5b05a') +
      line('M0-8V-13M13 1 22-5M13 18 23 24M0 27V35M-13 18-23 24M-13 1-22-5', '#8b5a1e', 4),
  },
  {
    id: 'co',
    draw: (eye) =>
      shape(
        'M-14 44C-22 24 6 18 6 2 6-6 0-10-2-16L18-22C26-8 24 4 18 14 30 20 38 32 36 44z',
        '#a9c4de',
      ) +
      shape('M10 44C12 30 24 24 36 34 37 38 37 42 36 44z', '#5b7fa6') +
      oval(4, -22, 18, 15, '#c4dbee') +
      shape('M4-36C18-42 34-36 46-24 32-28 20-28 10-28z', '#2c3f5c') +
      shape('M-10-28-48-12C-46-8-42-8-8-14z', '#ff9d1c') +
      line('M-46-11-10-20', '#b8610a', 2) +
      eye(1, -23, 4.5),
  },
  {
    id: 'ran',
    draw: (eye) =>
      oval(2, 28, 40, 16, '#5a9c12') +
      oval(2, 21, 34, 14, '#a3dc2f') +
      line('M-26 24C-14 32 18 32 30 24', '#5a9c12', 3) +
      oval(4, 10, 24, 11, '#5a9c12') +
      oval(4, 5, 21, 10, '#a3dc2f') +
      shape('M-8 6C-8-4-22-6-24-18-26-36-6-46 10-40 26-34 26-16 14-12 10-8 12 0 14 6z', '#b9ec45') +
      shape('M2-2 13-1 14 6 2 7zM-14 23-4 15 4 25-6 31zM14 25 22 16 32 20 24 29z', '#e0452b') +
      eye(-13, -25, 5.5) +
      eye(8, -24, 5.5) +
      line('M-6-14V-7M-6-7-10-2M-6-7-2-2', '#e0452b', 2.5),
  },
  {
    id: 'khi',
    draw: (eye) =>
      both(oval(-35, -2, 11, 13, '#7d4a28') + oval(-35, -2, 6, 8, '#f0bd8e')) +
      oval(0, 0, 32, 35, '#8f5730') +
      shape('M-3-34C-8-46 2-48 4-40 10-46 14-38 6-32z', '#7d4a28') +
      shape(
        'M0-12C8-24 28-20 26-2 25 6 22 8 22 14 22 28 12 34 0 34-12 34-22 28-22 14-22 8-25 6-26-2-28-20-8-24 0-12z',
        '#f7cfa2',
      ) +
      eyes(eye, 12, -4, 5.5) +
      oval(-3, 9, 1.8, 2.5, '#7d4a28') +
      oval(3, 9, 1.8, 2.5, '#7d4a28') +
      line('M-12 18C-5 26 5 26 12 18', '#7d3a1c', 3),
  },
  {
    id: 'chuot',
    draw: (eye) =>
      both(oval(-25, -22, 19, 19, '#8d93a3') + oval(-25, -21, 12, 12, '#ffb3bd')) +
      shape('M-30-2C-30-22 30-22 30-2 30 18 14 38 0 38-14 38-30 18-30-2z', '#b7bccb') +
      oval(0, -8, 13, 6, '#d2d6e1') +
      eyes(eye, 13, 3, 5.5) +
      shape('M-5 33H5V43H-5z', '#fff') +
      line('M0 34V43', '#8d93a3', 1.8) +
      oval(0, 27, 7, 5.5, '#f0547a') +
      both(line('M-12 25-32 20M-12 29-31 32', '#666c7c', 2)),
  },
  {
    id: 'oc',
    draw: (eye) =>
      line('M-28 6-38-20M-18 4-18-22', '#d9b77c', 5.5) +
      shape(
        'M-38 6C-34-6-14-6-12 8-10 22 0 24 20 24L46 34C40 40-20 42-30 36-40 30-42 16-38 6z',
        '#f5dba6',
      ) +
      oval(12, 0, 32, 30, '#7a3fb0') +
      oval(10, -3, 25, 23, '#a566dc') +
      line('M12 0C8-6 0 0 4 7 10 15 24 8 22-5 19-19-4-20-11-5', '#562483', 5) +
      oval(-38, -23, 6.5, 6.5, '#fff') +
      oval(-18, -25, 6.5, 6.5, '#fff') +
      eye(-38, -23, 4.2) +
      eye(-18, -25, 4.2) +
      line('M-34 20C-31 24-26 24-23 21', '#a87331', 2.5),
  },
  {
    id: 'casau',
    draw: (eye) =>
      both(oval(-17, -27, 12, 13, '#1f7a4d')) +
      shape(
        'M-28-24C-12-34 12-34 28-24 34-8 30 4 30 18 30 36 18 42 0 42-18 42-30 36-30 18-30 4-34-8-28-24z',
        '#2a9d62',
      ) +
      shape('M-14-22H-6L-10-14zM-4-24H4L0-16zM6-22H14L10-14z', '#1f7a4d') +
      both(oval(-17, -28, 7.5, 8, '#ffe45c')) +
      eyes(eye, 17, -27, 4.8) +
      oval(-9, 7, 3, 4, '#0f4a2c') +
      oval(9, 7, 3, 4, '#0f4a2c') +
      shape('M-29 18C-14 26 14 26 29 18L27 28C14 36-14 36-27 28z', '#8f1f2d') +
      shape(
        'M-28 19-22 30-16 22-10 32-4 23 0 32 4 23 10 32 16 22 22 30 28 19C14 26-14 26-28 19z',
        '#fff',
      ),
  },
  {
    id: 'buom',
    draw: (eye) =>
      line('M-3-22C-6-38-14-42-20-40M3-22C6-38 14-42 20-40', '#40204f', 3) +
      both(
        shape('M-3-6C-12-34-46-42-46-20-46 0-22 8-3 4z', '#e13fa4') +
          shape('M-3 2C-20 4-38 12-34 28-28 44-6 34-3 12z', '#ff86c8') +
          oval(-30, -17, 9, 8, '#ffe14d', 30) +
          oval(-21, 22, 6.5, 6, '#8b2bd1'),
      ) +
      oval(0, 8, 6.5, 25, '#40204f') +
      oval(0, -15, 11, 11, '#6a3b80') +
      eyes(eye, 4.5, -15, 3.5).replaceAll(DARK, '#fff'),
  },
  {
    id: 'chuon',
    draw: (eye) =>
      `<g transform="rotate(38)">${both(
        oval(-25, -16, 24, 8.5, '#8fe6ff', 14) + oval(-24, 3, 22, 8, '#c8f4ff', -14),
      )}${line('M0 0V42', '#c4161c', 8)}${line('M-4 14H4M-4 23H4M-4 32H4', '#7a0a10', 2.5)}${oval(0, -8, 9, 13, '#e8282b')}${oval(0, -27, 9, 8, '#e8282b')}</g>` +
      oval(10, -27, 8, 8, '#2f8f4e') +
      oval(24, -16, 8, 8, '#2f8f4e') +
      eye(11, -27, 4.5) +
      eye(24, -17, 4.5),
  },
  {
    id: 'ong',
    draw: (eye) =>
      both(oval(-22, -29, 17, 12, '#d5f1ff', 35)) +
      line('M-6-22C-8-36-14-38-17-38M6-22C8-36 14-38 17-38', DARK, 3) +
      `<clipPath id="ong"><ellipse cx="0" cy="8" rx="33" ry="32"/></clipPath>${oval(0, 8, 33, 32, '#ffc61a')}<g clip-path="url(#ong)">${shape('M-40 16H40V26H-40zM-40 33H40V44H-40z', DARK)}</g>` +
      oval(-10, -11, 12, 6, '#ffe27a', -18) +
      eyes(eye, 13, -1, 5.5) +
      line('M-6 7C-3 11 3 11 6 7', DARK, 2.8) +
      blush(23, 8),
  },
  {
    id: 'cu',
    draw: (eye) =>
      both(shape('M-34-42C-22-38-10-34-4-26L-30-8z', '#5a3a78')) +
      shape('M-34-14C-30-34 30-34 34-14 38 14 26 42 0 42-26 42-38 14-34-14z', '#7b539f') +
      oval(0, 26, 19, 16, '#d9c3ee') +
      line('M-9 20-5 24-1 20 3 24 7 20M-7 30-3 34 1 30 5 34', '#7b539f', 2.5) +
      both(oval(-15, -8, 16, 16, '#ffd23c') + oval(-15, -8, 11, 11, '#fff')) +
      eyes(eye, 14, -8, 7.5) +
      shape('M-6 1H6L0 14z', '#ff8b1c'),
  },
  {
    id: 'bo',
    draw: (eye) =>
      both(
        shape('M-18-26C-30-28-32-40-26-46-22-38-16-36-8-34z', '#d9b98a') +
          oval(-34, -14, 12, 7, '#2f2b30', 20),
      ) +
      shape(
        'M-26-22C-14-34 14-34 26-22 30-6 26 12 24 24 16 40-16 40-24 24-26 12-30-6-26-22z',
        '#fdfaf5',
      ) +
      shape(
        'M4-31C22-32 32-14 25 6 14 10 6 2 6-10 6-18 0-24 4-31zM-27-6C-18-8-16 4-24 14-27 8-28 0-27-6z',
        '#2f2b30',
      ) +
      eye(-14, -4, 5.5) +
      oval(14, -4, 9, 9, '#fdfaf5') +
      eye(14, -4, 5.5) +
      shape('M-25 20C-20 10 20 10 25 20 27 36 14 42 0 42-14 42-27 36-25 20z', '#ff9fb0') +
      oval(-10, 24, 4, 4.5, '#a83c55') +
      oval(10, 24, 4, 4.5, '#a83c55') +
      line('M-8 34C-3 37 3 37 8 34', '#a83c55', 2.5),
  },
  {
    id: 'tho',
    draw: (eye) =>
      both(oval(-14, -26, 9.5, 23, '#d9ccf2', -10) + oval(-14, -25, 4.5, 16, '#ff9fc0', -10)) +
      oval(0, 14, 33, 29, '#eee6fc') +
      oval(-10, 0, 13, 7, '#fff', -18) +
      eyes(eye, 15, 9, 5.5) +
      blush(24, 19, '#ff5f95') +
      shape('M-5 17H5L0 23z', '#ff5f95') +
      line('M0 23V27M-7 27C-3 31 0 30 0 27 0 30 3 31 7 27', '#7a5ca8', 2.5) +
      shape('M-5 31H5V38H-5z', '#fff'),
  },
  {
    id: 'boica',
    draw: (eye) =>
      shape('M20-28C34-32 40-24 44-30 44-18 36-8 24-6z', '#1748b8') +
      shape('M-14 44C-20 18-14-2 8-4 32-2 40 22 28 44z', '#ff8a1f') +
      shape('M10 2C36-2 46 24 34 46 22 40 10 24 10 2z', '#1e5fe0') +
      oval(6, -16, 24, 22, '#2b74f5') +
      shape('M-8-20-50-12C-50-8-46-7-8-4z', '#39343c') +
      shape('M12-14C22-18 28-8 22-2 16 2 10-4 12-14z', '#fff') +
      shape('M-14-4C-8 6 6 8 14 4 6 12-10 10-14-4z', '#fff') +
      oval(4, -30, 11, 4, '#74a9ff', -8) +
      eye(3, -17, 5.5).replace(DARK, '#101a38'),
  },
];

if (ANIMALS.length !== COUNT)
  throw new Error(`${ANIMALS.length} animals drawn, ${COUNT} in the rules`);

/** An animal as an SVG document. */
export const svgOf = ({ draw }: Animal, joy = false) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-52 -52 104 104">${draw(joy ? happy : awake)}</svg>`;
