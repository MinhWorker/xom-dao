// Runs Tiến Lên's painter (`tien-len-paint.js`) in headless Chromium.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';

/** Paints each of `names` (keys of `PAINT`); returns their PNGs by name. `executablePath` is a
 * Chromium to use when Playwright's own is missing. */
export async function paint(names, executablePath) {
  const font = readFileSync(
    resolve(
      import.meta.dirname,
      '../../games/tien-len/assets/fonts/be-vietnam-pro-latin-900-normal.woff2',
    ),
  ).toString('base64');
  const browser = await chromium.launch({ executablePath });
  try {
    const page = await browser.newPage();
    await page.setContent(
      `<style>@font-face { font-family: 'Be Vietnam Pro'; font-weight: 900; src: url(data:font/woff2;base64,${font}); }</style>`,
    );
    await page.evaluate(() => document.fonts.load('900 60px "Be Vietnam Pro"'));
    await page.addScriptTag({ path: resolve(import.meta.dirname, 'tien-len-paint.js') });
    const made = {};
    for (const name of names) {
      const url = await page.evaluate((key) => window.PAINT[key]().toDataURL('image/png'), name);
      made[name] = Buffer.from(url.split(',')[1], 'base64');
    }
    return made;
  } finally {
    await browser.close();
  }
}
