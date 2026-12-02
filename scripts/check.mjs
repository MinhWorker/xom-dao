// `npm run check`: lint, typecheck and unit tests. With no arguments it checks the whole repo,
// as CI does. Given Games or workspace folders (`npm run check -- ca-ngua apps/hub`), it lints
// those folders and runs typecheck and test in those workspaces only.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const biome = resolve(dirname(require.resolve('@biomejs/biome/package.json')), 'bin/biome');
const turbo = require.resolve('turbo/bin/turbo');

/** The folder of a Game id or a workspace path; exits when it is neither. */
function folderOf(target) {
  for (const dir of [resolve(root, 'games', target), resolve(root, target)]) {
    if (existsSync(resolve(dir, 'package.json'))) return dir;
  }
  console.error(`No Game or workspace "${target}" (try a Game id like ca-ngua, or apps/hub)`);
  process.exit(1);
}

function run(args) {
  const done = spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit' });
  if (done.status !== 0) process.exit(done.status ?? 1);
}

const targets = process.argv.slice(2);
const folders = targets.map(folderOf);
run([
  biome,
  'check',
  ...(folders.length ? folders.map((dir) => relative(root, dir) || '.') : ['.']),
]);
run([
  turbo,
  'run',
  'typecheck',
  'test',
  ...folders.map(
    (dir) => `--filter=${JSON.parse(readFileSync(resolve(dir, 'package.json'), 'utf8')).name}`,
  ),
]);
