// One command to play a Game locally against the server's computer: builds what is needed,
// starts a server (no database), the Harness and, for a Game with a Vite client, its dev server
// (edits to the client reload the page), makes a Room with computer seats, opens the browser
// as player 0 and starts the Match. Ctrl+C stops everything.
// Usage: npm run play -- <gameId> [--bots <n>] [--options <json>] [--no-open]
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const children = [];

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    bots: { type: 'string' },
    options: { type: 'string' },
    'no-open': { type: 'boolean', default: false },
  },
});
const gameId = positionals[0];
if (!gameId || !existsSync(resolve(root, 'games', gameId, 'package.json'))) {
  console.error('Usage: npm run play -- <gameId> [--bots <n>] [--options <json>] [--no-open]');
  process.exit(1);
}
const gameDir = resolve(root, 'games', gameId);
const live = existsSync(resolve(gameDir, 'vite.config.ts'));

const freePort = () =>
  new Promise((done, fail) => {
    const probe = createServer();
    probe.once('error', fail);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => done(port));
    });
  });

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** Polls `read` until it returns something truthy; throws after `seconds`. */
async function until(what, read, seconds = 60) {
  const deadline = Date.now() + seconds * 1000;
  for (;;) {
    try {
      const value = await read();
      if (value) return value;
    } catch {}
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${what}`);
    await sleep(200);
  }
}

/** Starts a long-running child; its output is prefixed with `name`. */
function start(name, args, options = {}) {
  const child = spawn(process.execPath, args, { ...options, stdio: ['ignore', 'pipe', 'pipe'] });
  for (const stream of [child.stdout, child.stderr]) {
    stream.on('data', (chunk) => {
      for (const line of String(chunk).split('\n')) {
        if (line.trim()) process.stderr.write(`[${name}] ${line}\n`);
      }
    });
  }
  child.on('exit', (code) => {
    if (!stopping) {
      console.error(`[${name}] exited (${code}); stopping.`);
      stop(1);
    }
  });
  children.push(child);
  return child;
}

let stopping = false;
function stop(code = 0) {
  stopping = true;
  for (const child of children) child.kill('SIGTERM');
  process.exit(code);
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

/** Runs one Harness CLI command against `harness`; returns its JSON. */
function harnessCli(harness, ...args) {
  const run = spawnSync(
    process.execPath,
    [resolve(root, 'tools/harness/dist/cli.js'), ...args, '--harness', harness],
    { encoding: 'utf8' },
  );
  if (run.status !== 0) throw new Error(`harness ${args[0]}: ${run.stdout}${run.stderr}`);
  return JSON.parse(run.stdout);
}

function openBrowser(url) {
  const [command, args] =
    process.platform === 'darwin'
      ? ['open', [url]]
      : process.platform === 'win32'
        ? ['cmd', ['/c', 'start', '', url]]
        : ['xdg-open', [url]];
  spawn(command, args, { stdio: 'ignore', detached: true }).unref();
}

async function main() {
  console.error(`Building the server, the Harness and ${gameId}…`);
  const turbo = require.resolve('turbo/bin/turbo');
  const build = spawnSync(
    process.execPath,
    [
      turbo,
      'run',
      'build',
      '--filter=@xomdao/server',
      '--filter=@xomdao/harness',
      `--filter=./games/${gameId}`,
      '--output-logs=errors-only',
    ],
    { cwd: root, stdio: ['ignore', 2, 2] },
  );
  if (build.status !== 0) process.exit(build.status ?? 1);

  const { default: game } = await import(
    pathToFileURL(resolve(gameDir, 'dist/server/index.js')).href
  );
  const { manifest } = game;
  const bots = values.bots === undefined ? manifest.minPlayers - 1 : Number(values.bots);
  if (!Number.isInteger(bots) || bots < 0 || bots + 1 > manifest.maxPlayers) {
    throw new Error(`--bots must be 0 to ${manifest.maxPlayers - 1} for ${gameId}`);
  }

  const [serverPort, harnessPort, clientPort] = await Promise.all([
    freePort(),
    freePort(),
    freePort(),
  ]);
  const server = `http://127.0.0.1:${serverPort}`;
  const harness = `http://127.0.0.1:${harnessPort}`;
  start('server', ['dist/main.js'], {
    cwd: resolve(root, 'apps/server'),
    env: { ...process.env, PORT: String(serverPort), DATABASE_URL: '' },
  });

  let client = `${harness}/game/`;
  if (live) {
    client = `http://127.0.0.1:${clientPort}/`;
    start(
      'vite',
      [
        resolve(dirname(require.resolve('vite/package.json')), 'bin/vite.js'),
        '--port',
        String(clientPort),
        '--strictPort',
        '--host',
        '127.0.0.1',
      ],
      { cwd: gameDir },
    );
  }

  await until('the server', async () => {
    const listed = await (await fetch(`${server}/api/games`)).json();
    return listed.includes(gameId);
  });
  start('harness', [
    resolve(root, 'tools/harness/dist/cli.js'),
    'serve',
    '--game',
    gameId,
    '--server',
    server,
    '--port',
    String(harnessPort),
    ...(live ? ['--client', client] : []),
  ]);
  await until('the Harness', async () => (await fetch(harness)).ok);
  if (live) await until('the client', async () => (await fetch(client)).ok);

  harnessCli(harness, 'create', ...(values.options ? ['--options', values.options] : []));
  for (let i = 0; i < bots; i++) {
    if (manifest.bots) harnessCli(harness, 'bot');
    else harnessCli(harness, 'join', '--headless');
  }

  const bridge = `ws://127.0.0.1:${harnessPort}/bridge?player=0`;
  const url = `${client}?harness=${encodeURIComponent(bridge)}`;
  if (!values['no-open']) openBrowser(url);
  harnessCli(harness, 'start');

  console.log(`
${manifest.name}: you are player 0${bots ? `, with ${bots} ${manifest.bots ? 'computer' : 'headless'} seat(s)` : ''}.
  Play:          ${url}
  Harness page:  ${harness}/  (log, views, slow network)
  New Match:     node tools/harness/dist/cli.js start --harness ${harness}
${live ? '  Client edits reload the page.' : '  No Vite client: rebuild the Game and restart to see client edits.'} Rule edits (server/): restart this command.
Ctrl+C stops everything.`);
  if (!manifest.bots && bots) {
    console.log(
      `  Headless seats move with: node tools/harness/dist/cli.js move <player> <event> [json] --harness ${harness}`,
    );
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  stop(1);
});
