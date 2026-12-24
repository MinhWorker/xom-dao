// Takes pictures of Games' real clients: the pictures of their rules pages.
//   node scripts/game-shots.mjs <game id>... [--only <name>[,<name>]] [--out <dir>]
// `scripts/shots/<game id>.mjs` lists the scenes; each becomes games/<id>/hub/rules/<name>.webp
// (1280×720), or <dir>/<id>-<name>.webp with --out. --set <name> reads
// `scripts/shots/<name>/<game id>.mjs` instead. Needs the Game built and Chromium
// (`npx playwright-core install chromium`) or an installed Chrome. A scene:
//   name      the file's name
//   query     what follows `?` in the client's address (default `demo=1`)
//   view      the window in CSS px (default 854×480, a phone's scale, so that its text can be read)
//   crop      { x, y, w } in CSS px: only this 16:9 part of the window, at full sharpness
//   touch     false for a mouse
//   hide      selectors of what must not show
//   play      async ({ page, sleep, until, state, command }) => {}: leads to the moment
//   harness   { bots, options }: a real Match through the Harness, for a client with no `?demo`;
//             `state()` and `command(name, body)` then speak to the Harness, and seat 0 is the page
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright-core';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { values, positionals: ids } = parseArgs({
  allowPositionals: true,
  options: { only: { type: 'string' }, out: { type: 'string' }, set: { type: 'string' } },
});
if (!ids.length) {
  console.error('Usage: node scripts/game-shots.mjs <game id>... [--only <name>] [--out <dir>]');
  process.exit(1);
}

const SIZE = { width: 1280, height: 720 };
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
};
const children = [];
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function until(what, read, seconds = 20) {
  const deadline = Date.now() + seconds * 1000;
  for (;;) {
    try {
      const value = await read();
      if (value) return value;
    } catch {}
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${what}`);
    await sleep(100);
  }
}

/** The built Games and the account pictures, at the addresses the Hub gives them. */
function serveGames() {
  const server = createServer((req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
    const game = /^\/games\/([a-z0-9-]+)\/(.*)$/.exec(path);
    const avatar = /^\/avatars\/([a-z0-9-]+)\.webp$/.exec(path);
    let file = '';
    if (game) file = join(root, 'games', game[1], 'dist', game[2] || 'index.html');
    if (avatar) file = join(root, 'assets/app/images', `avatar-${avatar[1]}.webp`);
    if (!file || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(res);
  });
  return listen(server);
}

const listen = (server) =>
  new Promise((done) =>
    server.listen(0, '127.0.0.1', () => done({ server, port: server.address().port })),
  );

async function freePort() {
  const { server, port } = await listen(createServer());
  await new Promise((done) => server.close(done));
  return port;
}

function start(args, options) {
  const child = spawn(process.execPath, args, { stdio: 'ignore', ...options });
  children.push(child);
  return child;
}

let gameServer;
/** One server with no database for all scenes that need a real Match. */
async function matchServer() {
  if (gameServer) return gameServer;
  const port = await freePort();
  start(['dist/main.js'], {
    cwd: join(root, 'apps/server'),
    env: { ...process.env, PORT: String(port), DATABASE_URL: '' },
  });
  gameServer = `http://127.0.0.1:${port}`;
  await until('the server', async () => (await fetch(`${gameServer}/api/health`)).ok);
  return gameServer;
}

async function harnessFor(id) {
  const server = await matchServer();
  const port = await freePort();
  const child = start(
    [
      'tools/harness/dist/cli.js',
      'serve',
      '--game',
      id,
      '--server',
      server,
      '--port',
      String(port),
    ],
    { cwd: root },
  );
  const url = `http://127.0.0.1:${port}`;
  const state = async () => (await fetch(`${url}/api/state`)).json();
  const command = async (name, body = {}) => {
    const res = await fetch(`${url}/api/${name}`, { method: 'POST', body: JSON.stringify(body) });
    if (!res.ok) throw new Error(`${name}: ${(await res.json()).error}`);
    return res.json();
  };
  await until('the Harness', state);
  const bridge = encodeURIComponent(`ws://127.0.0.1:${port}/bridge?player=0`);
  return { child, state, command, page: `${url}/game/?harness=${bridge}` };
}

async function take(browser, base, id, scene) {
  const view = scene.view ?? { width: 854, height: 480 };
  const crop = scene.crop ?? { x: 0, y: 0, w: view.width };
  const context = await browser.newContext({
    viewport: view,
    deviceScaleFactor: Math.min(4, SIZE.width / crop.w),
    hasTouch: scene.touch !== false,
    isMobile: scene.touch !== false,
    locale: 'vi-VN',
  });
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  let harness;
  try {
    if (scene.harness) {
      harness = await harnessFor(id);
      await harness.command(
        'create',
        scene.harness.options ? { options: scene.harness.options } : {},
      );
      await page.goto(harness.page + (scene.query ? `&${scene.query}` : ''));
      for (let i = 0; i < (scene.harness.bots ?? 1); i++) await harness.command('bot');
      await until('the Match to start', async () => {
        await harness.command('start');
        return true;
      });
      await until('the Match', async () => (await harness.state()).match?.status === 'playing', 40);
    } else {
      await page.goto(`${base}/games/${id}/?${scene.query ?? 'demo=1'}`);
    }
    await sleep(1200);
    await scene.play?.({ page, sleep, until, state: harness?.state, command: harness?.command });
    if (scene.hide?.length) {
      await page.addStyleTag({ content: `${scene.hide.join(',')}{visibility:hidden!important}` });
      await sleep(100);
    }
    const height = (crop.w * 9) / 16;
    const picture = await page.screenshot({
      clip: { x: crop.x, y: crop.y, width: crop.w, height: Math.min(height, view.height - crop.y) },
    });
    const dir = values.out ? resolve(values.out) : join(root, 'games', id, 'hub/rules');
    mkdirSync(dir, { recursive: true });
    const file = join(dir, `${values.out ? `${id}-` : ''}${scene.name}.webp`);
    const { size } = await sharp(picture)
      .resize({ ...SIZE, fit: 'cover' })
      .webp({ quality: 78, effort: 6 })
      .toFile(file);
    const { channels } = await sharp(file).stats();
    if (Math.max(...channels.map((c) => c.stdev)) < 12) problems.push('the picture looks blank');
    console.log(
      `${problems.length ? '✗' : '✓'} ${file.replace(`${root}/`, '')} ${Math.round(size / 1024)} KB`,
    );
    for (const problem of problems) console.log(`    ${problem}`);
    return problems.length === 0;
  } finally {
    await context.close();
    harness?.child.kill();
  }
}

const { server, port } = await serveGames();
const launch = {
  args: ['--use-angle=gl', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'],
};
const browser = await chromium
  .launch(launch)
  .catch(() => chromium.launch({ ...launch, channel: 'chrome' }));
let failed = 0;
try {
  const only = values.only?.split(',');
  for (const id of ids) {
    const file = join(root, 'scripts/shots', values.set ?? '', `${id}.mjs`);
    const scenes = (await import(pathToFileURL(file).href)).default;
    for (const scene of scenes) {
      if (only && !only.includes(scene.name)) continue;
      const ok = await take(browser, `http://127.0.0.1:${port}`, id, scene).catch((error) => {
        console.log(`✗ ${id} ${scene.name}: ${error.message}`);
        return false;
      });
      if (!ok) failed++;
    }
  }
} finally {
  await browser.close();
  server.close();
  for (const child of children) child.kill();
}
process.exit(failed ? 1 : 0);
