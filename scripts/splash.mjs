// Draws splash art (2560×1152, 20:9) in code, in the Game's own colours:
//   node scripts/splash.mjs [caro|tien-len|co-ty-phu|hai-chien|ca-ngua|co-vay|co-vua|co-tuong|co-dam|bai-cao|mau-binh|mat-chuoc|trung-thu|bom-nguyen-to|dat-bom|ban-trung|banh-mi|vua-lua|cup-dien|gach-bong|noi-thu|do-san-ho|phao-hoa|trau-ve-chuong|dan-kien|dao-xuyen-dao|bai-giu-xe|mua-roi-bong|vot-rac|tam-quoc-sat|o-an-quan|rao-lang|xuc-xac-noi-doi|thuong-hoi-ngoc|son-mai|sudoku|thuoc-bac|tim-cun|giu-ai|pha-dam|no-than|lo-ren|islands]
//                                                                  (no argument: all of them)
// Tiến Lên is drawn by the painter of its images (`scripts/lib/tien-len-paint.js`), and Cờ Vua, Cờ Tướng
// and Cờ Vây by theirs (`co-vua-paint.js`, `co-tuong-paint.js`, `co-vay-paint.js`), in headless Chromium.
// Cờ Tỷ Phú's is its own Three.js board: the look prototype's `?splash` page, rendered in headless
// Chromium, under the same dark left side. The Islands' art is a placeholder: the Island's Emblem on a
// tinted backdrop, until the Games of that Island have a look of their own. Caro, Hải Chiến, Cờ Đam, Bài
// Cào, Mậu Binh, Mạt Chược, Đặt Bom, Bom Nguyên Tố, Tam Quốc Sát, Xúc Xắc Nói Dối, Thương Hội Ngọc, Tiệm Thuốc Bắc, Tìm Cún Con, Giữ Ải, Phá Đám Cưới Chuột, Nỏ Thần and Lò Rèn Cuối Xóm are their own clients' `?splash` pages (a staged Match),
// rendered the same way.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { paint as paintBoard } from './lib/paint-page.mjs';
import { paint } from './lib/tien-len-art.mjs';

const ROOT = resolve(fileURLToPath(import.meta.url), '../..');
/** `--chrome=<path>`: a Chromium to render the `?splash` pages with, if Playwright's own is missing. */
const CHROME = process.argv.find((a) => a.startsWith('--chrome='))?.slice('--chrome='.length);
const names = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const W = 2560;
const H = 1152;

const FOCUS = { island: [70, 50] };

/** The vignette and the dark left 40% every splash ends with. */
const SHADE_DEFS = `
    <linearGradient id="left" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#0b1018"/>
      <stop offset="0.28" stop-color="#0d131c" stop-opacity="0.96"/>
      <stop offset="0.36" stop-color="#14202b" stop-opacity="0.5"/>
      <stop offset="0.42" stop-color="#14202b" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="vignette" cx="50%" cy="45%" r="75%">
      <stop offset="0.55" stop-color="#000" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.45"/>
    </radialGradient>`;
const SHADE = `
  <rect width="${W}" height="${H}" fill="url(#vignette)"/>
  <rect width="${W}" height="${H}" fill="url(#left)"/>`;

/** The backdrop of a splash drawn in SVG: a base and a glow behind the subject. */
function backdrop({ top, bottom, glow, focus, glowAlpha = 0.5 }) {
  const [fx, fy] = focus;
  return `
  <defs>
    <linearGradient id="base" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/>
    </linearGradient>
    <radialGradient id="glow" cx="${fx}%" cy="${fy - 4}%" r="48%" gradientTransform="translate(${(fx / 100) * (1 - 1.4)} 0) scale(1.4 1)">
      <stop offset="0" stop-color="${glow}" stop-opacity="${glowAlpha}"/>
      <stop offset="1" stop-color="${glow}" stop-opacity="0"/>
    </radialGradient>${SHADE_DEFS}
  </defs>
  <rect width="${W}" height="${H}" fill="url(#base)"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>`;
}

const frame = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${body}${SHADE}
</svg>`;

const INK = { X: '#b3372c', O: '#2c4f8a' };

const T = {
  brass: '#d6b25e',
  ivory: '#f5edd9',
  ivoryEdge: '#c9bb97',
  ink: '#1c1e24',
  red: '#b3262e',
  back: '#7b1e2c',
};

function suit(kind, extent, color) {
  const u = extent / 2;
  const heart = `<path d="M0 ${0.98 * u}C${-1.15 * u} ${0.1 * u} ${-1.05 * u} ${-0.8 * u} ${-0.5 * u} ${-0.8 * u}C${-0.2 * u} ${-0.8 * u} 0 ${-0.55 * u} 0 ${-0.4 * u}C0 ${-0.55 * u} ${0.2 * u} ${-0.8 * u} ${0.5 * u} ${-0.8 * u}C${1.05 * u} ${-0.8 * u} ${1.15 * u} ${0.1 * u} 0 ${0.98 * u}Z"/>`;
  const shapes = {
    heart,
    diamond: `<path d="M0 ${-u}L${0.72 * u} 0L0 ${u}L${-0.72 * u} 0Z"/>`,
    spade: `<path d="M0 ${-u}C${0.2 * u} ${-0.5 * u} ${1.05 * u} ${-0.2 * u} ${1.05 * u} ${0.3 * u}C${1.05 * u} ${0.75 * u} ${0.35 * u} ${0.85 * u} ${0.08 * u} ${0.45 * u}L${0.3 * u} ${u}L${-0.3 * u} ${u}L${-0.08 * u} ${0.45 * u}C${-0.35 * u} ${0.85 * u} ${-1.05 * u} ${0.75 * u} ${-1.05 * u} ${0.3 * u}C${-1.05 * u} ${-0.2 * u} ${-0.2 * u} ${-0.5 * u} 0 ${-u}Z"/>`,
    club: `<circle cx="0" cy="${-0.46 * u}" r="${0.4 * u}"/><circle cx="${-0.48 * u}" cy="${0.2 * u}" r="${0.4 * u}"/><circle cx="${0.48 * u}" cy="${0.2 * u}" r="${0.4 * u}"/><path d="M${-0.09 * u} 0L${0.09 * u} 0L${0.36 * u} ${0.98 * u}L${-0.36 * u} ${0.98 * u}Z"/>`,
  };
  return `<g fill="${color}">${shapes[kind]}</g>`;
}

/** Tiến Lên's own cards and table, by the painter of its images. */
async function tienLen() {
  const { splash } = await paint(['splash'], CHROME);
  return { board: splash, svg: frame(`<defs>${SHADE_DEFS}</defs>`) };
}

/** A board Game's staged Match, by the painter of its images. */
async function boardGame(painter) {
  let splash;
  await paintBoard(painter, ['splash'], CHROME, (_, png) => {
    splash = png;
  });
  return { board: splash, svg: frame(`<defs>${SHADE_DEFS}</defs>`) };
}

const ISLANDS = { co: 196, bai: 352, 'xuc-xac': 150, 'nao-nhiet': 24, 'mot-minh': 262 };

function hsl(h, s, l) {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const f = (n) => {
    const k = (n + h / 30) % 12;
    const c = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * c)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

const hash = (a, b, k) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;

const PIPS = {
  1: [[0, 0]],
  2: [
    [-17, -17],
    [17, 17],
  ],
  3: [
    [-17, -17],
    [0, 0],
    [17, 17],
  ],
  4: [
    [-17, -17],
    [17, -17],
    [-17, 17],
    [17, 17],
  ],
  5: [
    [-17, -17],
    [17, -17],
    [0, 0],
    [-17, 17],
    [17, 17],
  ],
  6: [
    [-17, -19],
    [17, -19],
    [-17, 0],
    [17, 0],
    [-17, 19],
    [17, 19],
  ],
};
const die = (n) =>
  `<rect x="-34" y="-34" width="68" height="68" rx="10" fill="#f3ecd9" stroke="#c9bb97" stroke-width="2.5"/>${PIPS[
    n
  ]
    .map(([x, y]) => dot(x, y, n === 1 ? 10 : 6.5, n === 1 ? T.red : T.ink))
    .join('')}`;
const pawn = (color) =>
  `<path d="M-22 30L-9 -4L9 -4L22 30Z" fill="${color}"/>${dot(0, -17, 14, color)}<ellipse cx="0" cy="31" rx="26" ry="6" fill="${color}" opacity="0.8"/>`;
const stone = (fill, edge) =>
  `${dot(0, 0, 34, fill)}<circle r="34" fill="none" stroke="${edge}" stroke-width="2"/><ellipse cx="-11" cy="-13" rx="12" ry="7" fill="#fff" opacity="0.28" transform="rotate(-35 -11 -13)"/>`;
const starPoints = (n, outer, inner) =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = (Math.PI * i) / n - Math.PI / 2;
    const r = i % 2 ? inner : outer;
    return `${(r * Math.cos(a)).toFixed(1)},${(r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');

/** What each Island's pattern is made of, centred on (0, 0) in a box about 70 across. */
const MOTIFS = {
  co: [
    () =>
      `<path d="M-28-28L28 28M28-28L-28 28" stroke="${INK.X}" stroke-width="11" stroke-linecap="round"/>`,
    () => `<ellipse rx="30" ry="28" fill="none" stroke="${INK.O}" stroke-width="11"/>`,
    () => stone('#1b1d22', '#000'),
    () => stone('#ece6d6', '#b9b09a'),
    () =>
      `${dot(0, 0, 36, '#8f2a22')}<circle r="28" fill="none" stroke="#e8c27a" stroke-width="3"/><circle r="17" fill="none" stroke="#e8c27a" stroke-width="2"/>`,
    () =>
      `<path d="M-26 32V22H-20L-17-8H-24V-30H-14V-20H-5V-30H5V-20H14V-30H24V-8H17L20 22H26V32Z" fill="#e9dfc6" stroke="#bca97d" stroke-width="2.5" stroke-linejoin="round"/>`,
    () =>
      `${dot(0, 0, 34, '#c43d2f')}<circle r="24" fill="none" stroke="#e86a58" stroke-width="3"/><circle r="14" fill="none" stroke="#e86a58" stroke-width="3"/>`,
  ],
  bai: [
    () => suit('heart', 62, T.red),
    () => suit('spade', 62, '#d9d4c6'),
    () => suit('diamond', 62, T.red),
    () => suit('club', 62, '#d9d4c6'),
    () =>
      `<rect x="-26" y="-37" width="52" height="74" rx="7" fill="${T.ivory}" stroke="${T.ivoryEdge}" stroke-width="2"/><rect x="-21" y="-32" width="42" height="64" rx="4" fill="${T.back}"/><path d="M0-14L10 0L0 14L-10 0Z" fill="${T.brass}"/>`,
    () =>
      `<rect x="-26" y="-37" width="52" height="74" rx="7" fill="${T.ivory}" stroke="${T.ivoryEdge}" stroke-width="2"/><g transform="translate(0 4)">${suit('heart', 32, T.red)}</g><g transform="translate(-14 -22)">${suit('heart', 10, T.red)}</g>`,
    () =>
      `<rect x="-26" y="-37" width="52" height="74" rx="7" fill="${T.ivory}" stroke="${T.ivoryEdge}" stroke-width="2"/><g transform="translate(0 4)">${suit('spade', 32, T.ink)}</g><g transform="translate(-14 -22)">${suit('spade', 10, T.ink)}</g>`,
  ],
  'xuc-xac': [
    () => die(1),
    () => die(2),
    () => die(3),
    () => die(4),
    () => die(5),
    () => die(6),
    () => pawn('#d9503c'),
    () => pawn('#3f7fd0'),
    () => pawn('#3fa066'),
    () => pawn('#e0b43a'),
  ],
  'nao-nhiet': [
    () =>
      `${dot(0, 4, 30, '#23252e')}<ellipse cx="-10" cy="-8" rx="9" ry="6" fill="#fff" opacity="0.18"/><path d="M8-24Q14-36 26-38" stroke="#8a6a43" stroke-width="5" fill="none" stroke-linecap="round"/>${dot(27, -38, 12, '#ff8a2a').replace('/>', ' opacity="0.45"/>')}${dot(27, -38, 6, '#ffb347')}`,
    () =>
      `<polygon points="${starPoints(5, 38, 17)}" fill="#e8a33d" stroke="#8a4f1b" stroke-width="3" stroke-linejoin="round"/><polygon points="${starPoints(5, 20, 9)}" fill="#ffd479"/>`,
    () =>
      `<rect x="-30" y="-30" width="60" height="60" fill="#a8743f" stroke="#80532c" stroke-width="4"/><path d="M-30-30L30 30M30-30L-30 30" stroke="#80532c" stroke-width="4"/>`,
    () => `<polygon points="${starPoints(4, 30, 7)}" fill="#ffd479"/>`,
    () =>
      `<rect x="-11" y="-34" width="22" height="68" rx="5" fill="#c43d2f" stroke="#7d2018" stroke-width="2.5"/><path d="M-11-14H11M-11 6H11" stroke="#f0c46a" stroke-width="3"/><path d="M0-34Q4-44 12-46" stroke="#8a6a43" stroke-width="3" fill="none"/>`,
  ],
  'mot-minh': [
    () =>
      `<path d="M-38 6H38L24 28H-24Z" fill="#f1ead8" stroke="#b9ad92" stroke-width="2.5" stroke-linejoin="round"/><path d="M-20 6L0-32L20 6Z" fill="#fffaf0" stroke="#b9ad92" stroke-width="2.5" stroke-linejoin="round"/><path d="M0-32V6L20 6Z" fill="#d8cdb2"/>`,
    () =>
      `<path d="M-32 30Q0 6 32 30Z" fill="#e3c88f"/><path d="M-4 22Q-6-4 4-18" stroke="#8a6238" stroke-width="7" fill="none" stroke-linecap="round"/><g fill="#4f9a6b"><path d="M4-18Q-14-36-32-20Q-14-22 4-18Z"/><path d="M4-18Q-2-40-18-42Q-6-32 4-18Z"/><path d="M4-18Q12-40 28-38Q14-32 4-18Z"/><path d="M4-18Q24-32 36-12Q22-20 4-18Z"/></g>${dot(0, -14, 4, '#6b4526')}${dot(8, -13, 4, '#6b4526')}`,
    () =>
      `<path d="M-10-20V-36H10V-20Q18-14 18-4V30Q18 36 12 36H-12Q-18 36-18 30V-4Q-18-14-10-20Z" fill="#7fc4c0" fill-opacity="0.55" stroke="#a9dedb" stroke-width="3"/><rect x="-7" y="-44" width="14" height="12" rx="2" fill="#a8743f"/><rect x="-9" y="-6" width="18" height="34" rx="4" fill="#f5edd9" stroke="#c9bb97" stroke-width="2"/>`,
    () => `<path d="M12-32A34 34 0 1 0 32 14A28 28 0 0 1 12-32Z" fill="#ffe3a1"/>`,
    () => `<polygon points="${starPoints(4, 26, 6)}" fill="#d9c8ff"/>`,
  ],
};

/** An Island's splash: a wallpaper of its genre's objects, fading into the dark left side. */
function island(id) {
  const hue = ISLANDS[id];
  const motifs = MOTIFS[id];
  const stepX = 190;
  const stepY = 150;
  const items = [];
  for (let row = -1; row * stepY < H + stepY; row++) {
    for (let col = -1; col * stepX < W + stepX; col++) {
      const x = col * stepX + (row % 2 ? stepX / 2 : 0) + (hash(row, col, 1) - 0.5) * 70;
      const y = row * stepY + (hash(row, col, 2) - 0.5) * 50;
      const fade = Math.min(1, Math.max(0, (x - W * 0.34) / (W * 0.2)));
      if (fade === 0) continue;
      const pick = Math.floor(hash(row, col, 3) * motifs.length);
      const turn = (hash(row, col, 4) - 0.5) * 70;
      const size = 0.85 + hash(row, col, 5) * 0.55;
      items.push(
        `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) rotate(${turn.toFixed(0)}) scale(${size.toFixed(2)})" opacity="${(0.82 * fade).toFixed(2)}">${motifs[pick]()}</g>`,
      );
    }
  }
  return frame(`${backdrop({ top: hsl(hue, 34, 17), bottom: hsl(hue, 34, 9), glow: hsl(hue, 45, 30), focus: FOCUS.island, glowAlpha: 0.6 })}
  <g filter="url(#sink)">${items.join('')}</g>
  <defs><filter id="sink" x="-5%" y="-5%" width="110%" height="110%"><feDropShadow dx="0" dy="5" stdDeviation="4" flood-color="#000" flood-opacity="0.45"/></filter></defs>`);
}

/** Cờ Tỷ Phú's board, rendered by its look prototype (`games/co-ty-phu/prototype`) at full size. */
async function coTyPhu() {
  const game = resolve(ROOT, 'games/co-ty-phu');
  const { createServer } = await import('vite');
  const { chromium } = await import('playwright-core');
  const vite = await createServer({
    configFile: resolve(game, 'vite.config.ts'),
    root: resolve(game, 'prototype'),
    server: { port: 0, host: '127.0.0.1' },
    logLevel: 'warn',
  });
  await vite.listen();
  const browser = await chromium.launch({
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
    ],
  });
  try {
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    await page.goto(`${vite.resolvedUrls.local[0]}?splash`);
    await page.waitForSelector('body[data-ready]', { timeout: 60_000 });
    const board = await page.locator('#view').screenshot();
    return {
      board,
      svg: frame(`<defs>${SHADE_DEFS}</defs>`),
    };
  } finally {
    await browser.close();
    await vite.close();
  }
}

/** Backdrops behind the board Games' staged boards. */
const TABLE_CSS = {
  'co-dam': 'radial-gradient(70% 90% at 68% 45%, #34503f, #101c16 75%)',
  'bai-cao': 'radial-gradient(70% 90% at 68% 45%, #3a2a1c, #120d09 75%)',
  'mau-binh': 'radial-gradient(70% 90% at 68% 45%, #23304a, #0b0f18 75%)',
  'trung-thu': 'radial-gradient(70% 90% at 68% 40%, #1d2f55, #060b1c 75%)',
};

/** A Game client's `?splash` page (its staged Match), rendered at full size. */
async function clientSplash(id) {
  const game = resolve(ROOT, `games/${id}`);
  const { createServer } = await import('vite');
  const { chromium } = await import('playwright-core');
  const vite = await createServer({
    configFile: resolve(game, 'vite.config.ts'),
    root: resolve(game, 'client'),
    server: { port: 0, host: '127.0.0.1' },
    logLevel: 'warn',
  });
  await vite.listen();
  const browser = await chromium.launch({
    executablePath: CHROME,
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
    ],
  });
  try {
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    await page.goto(`${vite.resolvedUrls.local[0]}?splash`);
    await page.waitForSelector('body[data-ready]', { timeout: 60_000 });
    if (TABLE_CSS[id])
      await page.addStyleTag({ content: `html, body { background: ${TABLE_CSS[id]}; }` });
    await page.waitForTimeout(300);
    return { board: await page.screenshot(), svg: frame(`<defs>${SHADE_DEFS}</defs>`) };
  } finally {
    await browser.close();
    await vite.close();
  }
}

const jobs = {
  sudoku: async () => ['games/sudoku/hub/key-art.png', await clientSplash('sudoku')],
  caro: async () => ['games/caro/hub/key-art.png', await clientSplash('caro')],
  'tien-len': async () => ['games/tien-len/hub/key-art.png', await tienLen()],
  'co-ty-phu': async () => ['games/co-ty-phu/hub/key-art.png', await coTyPhu()],
  'hai-chien': async () => ['games/hai-chien/hub/key-art.png', await clientSplash('hai-chien')],
  'ca-ngua': async () => ['games/ca-ngua/hub/key-art.png', await clientSplash('ca-ngua')],
  'co-vay': async () => ['games/co-vay/hub/key-art.png', await boardGame('co-vay-paint.js')],
  'co-vua': async () => ['games/co-vua/hub/key-art.png', await boardGame('co-vua-paint.js')],
  'co-tuong': async () => ['games/co-tuong/hub/key-art.png', await boardGame('co-tuong-paint.js')],
  'co-dam': async () => ['games/co-dam/hub/key-art.png', await clientSplash('co-dam')],
  'bai-cao': async () => ['games/bai-cao/hub/key-art.png', await clientSplash('bai-cao')],
  'mat-chuoc': async () => ['games/mat-chuoc/hub/key-art.png', await clientSplash('mat-chuoc')],
  'mau-binh': async () => ['games/mau-binh/hub/key-art.png', await clientSplash('mau-binh')],
  'trung-thu': async () => ['games/trung-thu/hub/key-art.png', await clientSplash('trung-thu')],
  'bom-nguyen-to': async () => [
    'games/bom-nguyen-to/hub/key-art.png',
    await clientSplash('bom-nguyen-to'),
  ],
  'ban-trung': async () => ['games/ban-trung/hub/key-art.png', await clientSplash('ban-trung')],
  'banh-mi': async () => ['games/banh-mi/hub/key-art.png', await clientSplash('banh-mi')],
  'vua-lua': async () => ['games/vua-lua/hub/key-art.png', await clientSplash('vua-lua')],
  'cup-dien': async () => ['games/cup-dien/hub/key-art.png', await clientSplash('cup-dien')],
  'gach-bong': async () => ['games/gach-bong/hub/key-art.png', await clientSplash('gach-bong')],
  'noi-thu': async () => ['games/noi-thu/hub/key-art.png', await clientSplash('noi-thu')],
  'do-san-ho': async () => ['games/do-san-ho/hub/key-art.png', await clientSplash('do-san-ho')],
  'phao-hoa': async () => ['games/phao-hoa/hub/key-art.png', await clientSplash('phao-hoa')],
  'dan-kien': async () => ['games/dan-kien/hub/key-art.png', await clientSplash('dan-kien')],
  'trau-ve-chuong': async () => [
    'games/trau-ve-chuong/hub/key-art.png',
    await clientSplash('trau-ve-chuong'),
  ],
  'giu-ai': async () => ['games/giu-ai/hub/key-art.png', await clientSplash('giu-ai')],
  'tim-cun': async () => ['games/tim-cun/hub/key-art.png', await clientSplash('tim-cun')],
  'pha-dam': async () => ['games/pha-dam/hub/key-art.png', await clientSplash('pha-dam')],
  'no-than': async () => ['games/no-than/hub/key-art.png', await clientSplash('no-than')],
  'lo-ren': async () => ['games/lo-ren/hub/key-art.png', await clientSplash('lo-ren')],
  'vot-rac': async () => ['games/vot-rac/hub/key-art.png', await clientSplash('vot-rac')],
  'dao-xuyen-dao': async () => [
    'games/dao-xuyen-dao/hub/key-art.png',
    await clientSplash('dao-xuyen-dao'),
  ],
  'bai-giu-xe': async () => ['games/bai-giu-xe/hub/key-art.png', await clientSplash('bai-giu-xe')],
  'mua-roi-bong': async () => [
    'games/mua-roi-bong/hub/key-art.png',
    await clientSplash('mua-roi-bong'),
  ],
  'o-an-quan': async () => ['games/o-an-quan/hub/key-art.png', await clientSplash('o-an-quan')],
  'tam-quoc-sat': async () => [
    'games/tam-quoc-sat/hub/key-art.png',
    await clientSplash('tam-quoc-sat'),
  ],
  'rao-lang': async () => ['games/rao-lang/hub/key-art.png', await clientSplash('rao-lang')],
  'son-mai': async () => ['games/son-mai/hub/key-art.png', await clientSplash('son-mai')],
  'xuc-xac-noi-doi': async () => [
    'games/xuc-xac-noi-doi/hub/key-art.png',
    await clientSplash('xuc-xac-noi-doi'),
  ],
  'thuong-hoi-ngoc': async () => [
    'games/thuong-hoi-ngoc/hub/key-art.png',
    await clientSplash('thuong-hoi-ngoc'),
  ],
  'thuoc-bac': async () => ['games/thuoc-bac/hub/key-art.png', await clientSplash('thuoc-bac')],
  'dat-bom': async () => ['games/dat-bom/hub/key-art.png', await clientSplash('dat-bom')],
  islands: () =>
    Object.keys(ISLANDS).map((id) => [`apps/hub/src/island-art/${id}.png`, island(id)]),
};

const wanted = names.length ? names : Object.keys(jobs);
for (const name of wanted) {
  if (!jobs[name]) throw new Error(`unknown splash "${name}"; use ${Object.keys(jobs).join(', ')}`);
  const made = await jobs[name]();
  for (const [path, art] of Array.isArray(made[0]) ? made : [made]) {
    const png =
      typeof art === 'string'
        ? sharp(Buffer.from(art))
        : sharp(art.board).composite([{ input: Buffer.from(art.svg) }]);
    await png.png().toFile(resolve(ROOT, path));
    console.log(`wrote ${path}`);
  }
}
