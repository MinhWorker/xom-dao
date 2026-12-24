// Draws the picture chat apps (Zalo, Messenger) show under a link to the Hub: the Bến's night
// backdrop with the Hub's Emblem and name, 1200×630, in apps/hub/public/link-preview.jpg.
//   node scripts/link-preview.mjs
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = resolve(fileURLToPath(import.meta.url), '../..');
const hub = resolve(root, 'apps/hub');

const data = (type, path) => `data:${type};base64,${readFileSync(path).toString('base64')}`;
const face = (family, weight, subset) => `@font-face {
  font-family: '${family}'; font-weight: ${weight};
  src: url(${data('font/woff2', resolve(root, `node_modules/@fontsource/${family}/files/${family}-${subset}-${weight}-normal.woff2`))});
  ${subset === 'vietnamese' ? 'unicode-range: U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB;' : ''}
}`;

const page = `<!doctype html><meta charset="utf-8"><style>
${['latin', 'vietnamese'].map((subset) => face('barlow-condensed', 700, subset) + face('be-vietnam-pro', 600, subset)).join('\n')}
* { box-sizing: border-box; margin: 0; }
body {
  display: grid; align-content: center; justify-items: start; gap: 22px;
  width: 1200px; height: 630px; padding: 0 72px; color: #e8ecf1;
  background:
    linear-gradient(90deg, rgb(11 13 16 / .95) 0, rgb(11 13 16 / .8) 38%, transparent 74%),
    url(${data('image/webp', resolve(hub, 'src/harbour-art/harbour-night.webp'))}) 100% 40% / cover;
}
svg { width: 150px; height: 150px; color: #ffc234; }
h1 { font: 700 168px/.9 'barlow-condensed'; letter-spacing: .01em; text-transform: uppercase; }
p { padding-left: 20px; border-left: 6px solid #ffc234; font: 600 36px/1.35 'be-vietnam-pro'; }
</style>
${readFileSync(resolve(hub, 'src/emblems/hub.svg'), 'utf8')}
<h1>Xóm Đảo</h1>
<p>Chơi game cùng bạn bè<br>ngay trên trình duyệt</p>`;

const chrome = process.argv.find((arg) => arg.startsWith('--chrome='))?.slice('--chrome='.length);
const browser = await chromium.launch(chrome ? { executablePath: chrome } : {});
try {
  const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await tab.setContent(page);
  await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({
    path: resolve(hub, 'public/link-preview.jpg'),
    type: 'jpeg',
    quality: 86,
  });
} finally {
  await browser.close();
}
console.log('apps/hub/public/link-preview.jpg: 1200×630');
