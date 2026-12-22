// Runs a painter built on `paint-studio.js` in headless Chromium, with its own copy of Three.js.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';

const HERE = import.meta.dirname;
const THREE = resolve(HERE, '../../node_modules/three/build');
const PAGE =
  '<script type="importmap">{"imports":{"three":"/three.module.js"}}</script><script type="module" src="/paint.js"></script>';

/** Paints each of `names` (keys of `PAINT`) with the painter in the file
 * `script` beside this one, handing each PNG to `made` as it is finished.
 * `quality` scales the number of lights. `executablePath` is a Chromium to use when Playwright's
 * own is missing. */
export async function paint(script, names, executablePath, made, quality = 1) {
  const files = {
    '/': ['text/html', PAGE],
    '/paint.js': ['text/javascript', readFileSync(resolve(HERE, script))],
    '/paint-studio.js': ['text/javascript', readFileSync(resolve(HERE, 'paint-studio.js'))],
    '/three.module.js': ['text/javascript', readFileSync(resolve(THREE, 'three.module.js'))],
    '/three.core.js': ['text/javascript', readFileSync(resolve(THREE, 'three.core.js'))],
  };
  const browser = await chromium.launch({
    executablePath,
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
    ],
  });
  try {
    const page = await browser.newPage();
    page.on('pageerror', (error) => console.error(error));
    page.on('console', (message) => message.type() === 'error' && console.error(message.text()));
    await page.route('**/*', (route) => {
      const { pathname } = new URL(route.request().url());
      // The painters' data and the Games' fonts, as they are in the repository.
      if (/^\/(scripts\/lib|games)\/[\w./-]+\.(js|woff2)$/.test(pathname))
        return route.fulfill({
          contentType: pathname.endsWith('.js') ? 'text/javascript' : 'font/woff2',
          body: readFileSync(resolve(HERE, `../..${pathname}`)),
        });
      const [contentType, body] = files[pathname] ?? [];
      return body ? route.fulfill({ contentType, body }) : route.fulfill({ status: 404 });
    });
    await page.goto('http://paint.local/');
    await page.waitForFunction(() => window.ready);
    for (const name of names) {
      const url = await page.evaluate(
        ([key, detail]) => window.PAINT[key](detail).toDataURL('image/png'),
        [name, quality],
      );
      await made(name, Buffer.from(url.split(',')[1], 'base64'));
    }
  } finally {
    await browser.close();
  }
}
