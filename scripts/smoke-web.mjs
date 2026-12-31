// Web smoke test of Game clients: a real server (no database), the Harness and a headless
// Chromium on a phone-sized screen; the browser plays seat 0 against the server's computer.
// Đặt Bom must draw the arena, walk and drop a bomb on the arrow keys and Space. Cờ Tỷ Phú must
// draw the board, roll on its dice and answer the next decision, and show a Tile's details on
// a tap. Cá Ngựa must roll and move a horse, and Hải Chiến place its fleet and fire. Bắn Trứng, a
// solo Game, must fire, pause and end the run with the server's score, and Vựa Lúa plant, water
// and turn the pages of its book. Cúp Điện must solve its first level and open the next, Gạch Bông lay its
// first floor and go on to the next, Nối Thú Chợ Nổi pair its first river empty, Dò San Hô open its first
// reef without touching an urchin, Lò Pháo Hoa set off its first night and buy an upgrade,
// Trâu Về Chuồng herd its first buffaloes home, Đàn Kiến Tha Mồi fetch rice and dig a room, Bãi Giữ
// Xe empty its first lot, Múa Rối Bóng make its first picture and open the next, Vớt Rác Biển
// sell trash and buy a larger hold, Tam Quốc Sát pick a general and play a card, Thương Hội Ngọc
// put a jewel aside, take gems and buy, 2048 Sơn Mài swipe and undo, Tiệm Thuốc Bắc brew a tea, Tìm Cún Con find its first puppy, Phá Đám Cưới Chuột win its first level, Nỏ Thần buy an upgrade and shoot
// three foes, and Lò Rèn Cuối Xóm forge its first knife by hand and win with it. The server must have applied every move. Needs a built server, Harness and Games, and Chromium
// (`npx playwright-core install chromium`). Saves a screenshot to smoke-web/<game>.png.
// Usage: node scripts/smoke-web.mjs [gameId...] (default: every Game below)
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const games =
  process.argv.length > 2
    ? process.argv.slice(2)
    : [
        'dat-bom',
        'co-ty-phu',
        'ca-ngua',
        'hai-chien',
        'ban-trung',
        'banh-mi',
        'vua-lua',
        'cup-dien',
        'gach-bong',
        'noi-thu',
        'do-san-ho',
        'phao-hoa',
        'trau-ve-chuong',
        'dan-kien',
        'dao-xuyen-dao',
        'bai-giu-xe',
        'mua-roi-bong',
        'vot-rac',
        'tam-quoc-sat',
        'rao-lang',
        'thuong-hoi-ngoc',
        'son-mai',
        'sudoku',
        'thuoc-bac',
        'tim-cun',
        'pha-dam',
        'giu-ai',
        'no-than',
        'lo-ren',
      ];
const children = [];
const output = [];

const freePort = () =>
  new Promise((done, fail) => {
    const probe = createServer();
    probe.once('error', fail);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => done(port));
    });
  });

function start(args, options) {
  const child = spawn(process.execPath, args, { ...options, stdio: ['ignore', 'pipe', 'pipe'] });
  for (const stream of [child.stdout, child.stderr]) {
    stream.on('data', (chunk) => output.push(String(chunk)));
  }
  children.push(child);
  return child;
}

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** Polls `read` until it returns something truthy; throws `what` after `seconds`. */
async function until(what, read, seconds = 15) {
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

async function main() {
  const serverPort = await freePort();
  const server = `http://127.0.0.1:${serverPort}`;
  start(['dist/main.js'], {
    cwd: resolve(root, 'apps/server'),
    env: { ...process.env, PORT: String(serverPort), DATABASE_URL: '' },
  });
  await until('the server', async () => {
    const listed = await (await fetch(`${server}/api/games`)).json();
    return games.every((id) => listed.includes(id));
  });
  const options = {
    // Software GL: a CI machine has no GPU.
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
    ],
  };
  // An installed Chrome stands in for a Chromium that was never downloaded.
  const browser = await chromium
    .launch(options)
    .catch(() => chromium.launch({ ...options, channel: 'chrome' }));
  try {
    for (const gameId of games) {
      const scenario = SCENARIOS[gameId];
      if (!scenario) throw new Error(`No smoke scenario for ${gameId}`);
      await run(gameId, scenario, server, browser);
    }
  } finally {
    await browser.close();
  }
}

/** Starts a Harness for `gameId`, opens seat 0's client and plays `scenario` in it. */
async function run(gameId, scenario, server, browser) {
  const harnessPort = await freePort();
  const harness = `http://127.0.0.1:${harnessPort}`;
  const child = start(
    [
      resolve(root, 'tools/harness/dist/cli.js'),
      'serve',
      '--game',
      gameId,
      '--server',
      server,
      '--port',
      String(harnessPort),
    ],
    { cwd: root },
  );
  const state = async () => (await fetch(`${harness}/api/state`)).json();
  const command = async (name, body = {}) => {
    const res = await fetch(`${harness}/api/${name}`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`${name}: ${(await res.json()).error}`);
    return res.json();
  };
  await until('the Harness', state);
  const context = await browser.newContext({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
  });
  try {
    const page = await context.newPage();
    const problems = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => {
      // Chrome, unlike the headless Chromium, asks for an icon no Game has.
      if (message.type() === 'error' && !message.location().url.endsWith('/favicon.ico'))
        problems.push(message.text());
    });
    await command('create');
    const bridge = encodeURIComponent(`ws://127.0.0.1:${harnessPort}/bridge?player=0`);
    await page.goto(`${harness}/game/?harness=${bridge}`);
    await page.waitForSelector(READY[gameId] ?? '#roster li');
    const bots = SOLO.has(gameId) ? 0 : (BOTS[gameId] ?? 1);
    for (let i = 0; i < bots; i++) await command('bot');
    await command('start');
    await until('the Match to play', async () => (await state()).match?.status === 'playing');

    const said = await scenario({ page, state, command });

    const picture = await page.screenshot();
    mkdirSync(resolve(root, 'smoke-web'), { recursive: true });
    writeFileSync(resolve(root, `smoke-web/${gameId}.png`), picture);
    const { channels } = await sharp(picture).stats();
    const spread = Math.max(...channels.map((c) => c.stdev));
    if (spread < 15) throw new Error(`The screen looks blank (colour spread ${spread.toFixed(1)})`);
    if (problems.length) throw new Error(`The page reported errors:\n${problems.join('\n')}`);
    console.log(`OK: ${gameId} ${said}`);
  } finally {
    await context.close();
    child.kill();
  }
}

/** Opens every label on both benches of a rich workshop of Lò Pháo Hoa in windows of many shapes: each card must be whole and beside it. */
async function cardsFit(page) {
  const { origin, pathname } = new URL(page.url());
  const context = await page.context().browser().newContext({ deviceScaleFactor: 1.5 });
  const demo = await context.newPage();
  let seen = 0;
  try {
    await demo.goto(`${origin}${pathname}?demo=7&place=2&night=3&rich=90&slain=2&parts=300&shop`);
    await demo.waitForSelector('#workshop:not([hidden]) .label');
    for (const [width, height] of [
      [854, 480],
      [844, 390],
      [667, 375],
      [568, 320],
      [390, 844],
      [360, 640],
      [768, 1024],
      [1440, 900],
    ]) {
      await demo.setViewportSize({ width, height });
      await sleep(200);
      const { count, bad } = await demo.evaluate(() => {
        const meet = (a, b) =>
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
        const bad = [];
        let count = 0;
        const check = (id) => {
          const label = () => document.querySelector(`.label[data-id="${id}"]`);
          label().click();
          for (const motion of document.getAnimations()) motion.finish();
          const card = document.querySelector(`.card[data-id="${id}"]`).getBoundingClientRect();
          const head = document.querySelector('.head').getBoundingClientRect();
          const disc = label().querySelector('.disc').getBoundingClientRect();
          if (card.left < 0 || card.right > innerWidth || card.bottom > innerHeight)
            bad.push(`${id} leaves the window`);
          if (card.top < head.bottom - 1) bad.push(`${id} is over the head`);
          if (meet(card, disc)) bad.push(`${id} is over its label`);
          if (
            innerHeight >= 360 &&
            meet(card, document.querySelector('.go').getBoundingClientRect())
          )
            bad.push(`${id} is over the way out`);
        };
        for (const bench of [1, 0]) {
          document.querySelectorAll('.tabs button')[bench].click();
          const labels = [...document.querySelectorAll('.label:not(.shut)')];
          for (const { dataset } of labels) check(dataset.id);
          count += labels.length;
        }
        return { count, bad };
      });
      if (bad.length) throw new Error(`Cards at ${width}x${height}: ${bad.join(', ')}`);
      seen += count;
      await demo.evaluate(() => document.querySelector('.label[data-id="thuong"]').click());
      await sleep(400);
      await demo.screenshot({ path: resolve(root, `smoke-web/phao-hoa-${width}x${height}.png`) });
    }
  } finally {
    await context.close();
  }
  return seen;
}

/** What shows that a Game's client has its init, when not its roster. */
const READY = {
  'ca-ngua': 'body[data-ready]',
  'hai-chien': '#view',
  'ban-trung': '#view',
  'banh-mi': '#view',
  'vua-lua': '#view',
  'cup-dien': '#view',
  'gach-bong': '#view',
  'noi-thu': '#view',
  'do-san-ho': '#view',
  'phao-hoa': '#view',
  'trau-ve-chuong': '#view',
  'dan-kien': '#view',
  'dao-xuyen-dao': '#view',
  'bai-giu-xe': '#view',
  'mua-roi-bong': '#view',
  'vot-rac': '#view',
  'tam-quoc-sat': '#stage',
  'xuc-xac-noi-doi': '#view',
  'rao-lang': '#yard',
  'thuong-hoi-ngoc': 'body[data-ready]',
  'son-mai': '#view',
  sudoku: '#board',
  'thuoc-bac': '#pot',
  'tim-cun': '#view',
  'pha-dam': '#view',
  'giu-ai': 'canvas',
  'no-than': '#view',
  'lo-ren': '#view',
};
/** Games for one: no computer takes a seat. */
const SOLO = new Set([
  'ban-trung',
  'banh-mi',
  'vua-lua',
  'cup-dien',
  'gach-bong',
  'noi-thu',
  'do-san-ho',
  'phao-hoa',
  'trau-ve-chuong',
  'dan-kien',
  'dao-xuyen-dao',
  'bai-giu-xe',
  'mua-roi-bong',
  'vot-rac',
  'son-mai',
  'sudoku',
  'thuoc-bac',
  'tim-cun',
  'pha-dam',
  'giu-ai',
  'no-than',
  'lo-ren',
]);
/** How many computers a Match needs, when not one. */
const BOTS = { 'tam-quoc-sat': 3 };

const SCENARIOS = {
  'thuoc-bac': async ({ page, state }) => {
    const run = async () => (await state()).players[0]?.view?.state;
    await until('the shop on the server', run);
    const drag = async (from, to) => {
      const [a, b] = [await page.locator(from).boundingBox(), await page.locator(to).boundingBox()];
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      await page.mouse.down();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
      await page.mouse.up();
    };
    const brew = async (fire) => {
      await drag('#fires .knob', `[data-fire="${fire}"]`);
      if (!(await page.evaluate(() => window.pressed.isConnected)))
        throw new Error("The fire's knob dropped what the finger held");
      await page.click('#cook');
      await sleep(500);
      await page.click('#cook');
    };
    await drag('[data-item="gung"]', '#pot');
    await page.click('[data-item="duong"]');
    // What a finger began on must stay in the page: Safari ends the touch without a word otherwise.
    await page.evaluate(() => {
      window.addEventListener('pointerdown', (e) => {
        window.pressed = e.target;
      });
    });
    // The right ingredients on too big a fire, then on the right one.
    await brew(3);
    await until('a brew that failed', async () => (await run()).tried[0]?.verdict.kind === 'fire');
    await brew(2);
    await until('the tea', async () => (await run()).found.includes('tra-gung'));
    await page.click('#card .go');
    await page.click('#open-book');
    await page.click('[data-recipe="mut-gung"]');
    await page.click('.ask-hint');
    await until('the hint', async () => (await run()).hints['mut-gung'] === 1);
    return 'dragged ginger in, burnt a tea, brewed it right and asked for a hint';
  },
  sudoku: async ({ page, state }) => {
    const run = async () => (await state()).players[0]?.view?.state;
    await until('the run on the server', run);
    await page.waitForSelector('#board .given');
    const { answer, open } = await page.evaluate(() => {
      const all = [...document.querySelectorAll('#board .cell')];
      return {
        answer: window.sudoku.answer(),
        open: all.flatMap((c, i) => (c.classList.contains('given') ? [] : [i])),
      };
    });
    const [first, second, ...rest] = open;
    const pick = (cell) => page.click(`[data-cell="${cell}"]`);
    const key = (digit) => page.click(`#pad .key:nth-child(${digit})`);
    await pick(first);
    await page.click('#tools .tool:nth-child(3)');
    await key(answer[first]);
    await until('the note', async () => (await run()).notes[first]);
    await page.click('#tools .tool:nth-child(3)');
    await key(answer[first]);
    await until('the digit', async () => (await run()).marks[first] === answer[first]);
    // The rest by keys, and a wrong digit put right by a hint.
    await pick(second);
    await page.keyboard.press(String((answer[second] % 9) + 1));
    await page.click('#tools .tool:nth-child(5)');
    await until('the wrong digit to go', async () => {
      const now = await run();
      return now.hints === 1 && !now.marks[second];
    });
    for (const cell of [second, ...rest]) {
      await pick(cell);
      await page.keyboard.press(String(answer[cell]));
    }
    const { stars } = await until('the solved level', async () => {
      const now = await run();
      return now.done && now;
    });
    if (stars[0] !== 2) throw new Error(`the first level gave ${stars[0]} stars`);
    await page.click('#end .main');
    await until('the next level', async () => (await run()).level === 1);
    await page.click('#list');
    await page.waitForSelector('#pile:not([hidden]) .level.done');
    return `solved the first level of ${open.length} cells for two stars and looked through the pile`;
  },
  'son-mai': async ({ page, state }) => {
    const run = async () => (await state()).players[0]?.view?.state;
    await until('the tray on the server', run);
    const KEYS = { U: 'ArrowUp', D: 'ArrowDown', L: 'ArrowLeft', R: 'ArrowRight' };
    for (let i = 0; i < 30; i++) {
      const [dir] = await until('a way to swipe', () => page.evaluate(() => window.sonMai.ways()));
      await page.keyboard.press(KEYS[dir]);
      await until(`swipe ${i + 1}`, () => page.evaluate((n) => window.sonMai.state().moves > n, i));
    }
    const before = await until('30 swipes on the server', async () => {
      const now = await run();
      return now.moves === 30 && now;
    });
    if (!before.score) throw new Error('30 swipes merged nothing');
    await page.click('#undo');
    const after = await until('the undo on the server', async () => {
      const now = await run();
      return now.undos === before.undos - 1 && now;
    });
    if (after.board.join() === before.board.join()) throw new Error('the undo changed nothing');
    const box = await page.locator('#view').boundingBox();
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    const [dir] = await page.evaluate(() => window.sonMai.ways());
    const [dx, dy] = { U: [0, -80], D: [0, 80], L: [-80, 0], R: [80, 0] }[dir];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 4 });
    await page.mouse.up();
    await until('the finger swipe on the server', async () => (await run()).moves === 31);
    return `30 swipes made ${before.score} points; an undo and a swipe by finger went through`;
  },
  'xuc-xac-noi-doi': async ({ page, state }) => {
    const view = async () => (await state()).players[0]?.view;
    const first = await until('the first roll', view);
    if (first.dice[1] !== null) throw new Error("the other player's dice are in the view");
    // Claims go up until one is called: by the computer, or by us once it is our turn again.
    await page.locator('#bid:not(:disabled)').click({ timeout: 40_000 });
    const claimed = await until('our claim', async () => {
      const now = await view();
      return now.bids.find((b) => b.seat === 0) && now;
    });
    const { count, face } = claimed.bids.find((b) => b.seat === 0);
    const { verdict } = await until(
      'a call',
      async () => {
        const call = page.locator('#call');
        if (await call.isVisible()) await call.click({ timeout: 2000 }).catch(() => {});
        const now = await view();
        return now.verdict && now;
      },
      60,
    );
    const next = await until(
      'the next round',
      async () => {
        const now = await view();
        return now.round === 2 && now;
      },
      40,
    );
    if (next.counts[verdict.loser] !== 4) throw new Error(`${next.counts} dice are left`);
    await page.locator('#panel:not([hidden])').waitFor({ timeout: 20_000 });
    return `claimed ${count} of face ${face}; the call counted ${verdict.total} and took a die`;
  },
  'rao-lang': async ({ page, state }) => {
    const view = async () => (await state()).players[0]?.view;
    const myTurn = () => page.evaluate(() => window.raoLang.myTurn());
    const tap = async (what, n) => {
      const at = await page.evaluate(([name, i]) => window.raoLang[name](i), [what, n]);
      await page.touchscreen.tap(at.x, at.y);
    };
    await until('the turn', myTurn, 40);
    const [ahead] = await page.evaluate(() => window.raoLang.steps());
    await tap('cellAt', ahead);
    await until('the step', async () => (await view()).runners[0].cell === ahead);
    await until('the next turn', myTurn, 40);
    // A finger only places the fence: the button builds it.
    await tap('slotAt', 0);
    await page.locator('#build:not([hidden]):not([disabled])').click({ timeout: 5000 });
    await until('the fence', async () => (await view()).fences.some((f) => f.by === 0));
    await sleep(900);
    return `drew the yard, stepped to plot ${ahead} and built a fence`;
  },
  'thuong-hoi-ngoc': async ({ page, state }) => {
    const view = async () => (await state()).players[0]?.view;
    const main = page.locator('#buttons .main:not(:disabled)');
    const shop = await until(
      'a jewel bought',
      async () => {
        const v = await view();
        const mine = v.shops[0];
        if (mine.cards.length) return mine;
        if (v.turn !== 0 || !(await page.locator('#act.turn').count())) return null;
        const { step } = v;
        const affordable = page.locator('.card.can').first();
        if (!mine.held.length) {
          await page.locator('.row[data-tier="0"] .card:not(.none)').first().click();
          await page.locator('[data-act="aside"]').click();
        } else if (await affordable.count()) {
          await affordable.click();
          await page.locator('[data-act="buy"]').click();
        } else {
          const lack = v.bank.slice(0, 5).map((n, g) => [n, g]);
          for (const [, g] of lack.sort((a, b) => b[0] - a[0]).slice(0, 3))
            await page.locator(`.pile.g${g}`).click();
          for (let i = 0; i < 3 && !(await main.count()); i++)
            await page.locator('#mine .col:not(.g5):has(.hand:not(.zero))').nth(i).click();
          await main.click();
        }
        await until('the server to take the move', async () => (await view()).step > step);
        return null;
      },
      90,
    );
    await sleep(1200);
    return `put a jewel aside and bought ${shop.cards.length}, with ${shop.points} points`;
  },
  'tam-quoc-sat': async ({ page, state }) => {
    const view = async () => (await state()).players[0]?.view;
    await page.locator('.offer').first().click({ timeout: 15000 });
    await until('the first deal', async () => (await view())?.phase === 'play', 40);
    const tap = async (selector) => {
      const found = page.locator(selector).first();
      if (!(await found.isVisible())) return false;
      await found.click({ timeout: 2000, force: true });
      await sleep(250);
      return true;
    };
    // Questions of the others' turns come first: answer what can be answered until a card of ours is out.
    const played = await until(
      'a card of ours',
      async () => {
        const { log } = await view();
        const mine = log.find((h) => h.seat === 0 && (h.e === 'use' || h.e === 'answer'));
        if (mine) return mine;
        if (await tap('#ask button')) return false;
        if (!(await tap('#actions .main:not(:disabled)'))) {
          if ((await tap('#hand .card.can')) && (await tap('.seat.target'))) return false;
          (await tap('#actions .main:not(:disabled)')) || (await tap('#actions .end'));
        }
        return false;
      },
      120,
    );
    await sleep(500);
    const { fighters } = await view();
    return `picked ${fighters[0].general} and played ${played.as}`;
  },
  'vot-rac': async ({ page, state }) => {
    const sea = async () => (await state()).players[0]?.view?.state;
    await until('the sea on the server', sea);
    // The mouse leads the boat out into the trash, and back to the raft with what it holds.
    const { hold } = await until(
      'some trash on board',
      async () => {
        await page.mouse.move(300, 330, { steps: 3 });
        const now = await sea();
        return now.hold >= 60 && now;
      },
      40,
    );
    await until(
      'the raft to pay',
      async () => {
        const at = await page.evaluate(() => {
          const { x, y } = window.votRac.spot('raft');
          return window.votRac.at(x, y);
        });
        await page.mouse.move(
          Math.max(240, Math.min(600, at.x)),
          Math.max(110, Math.min(280, at.y)),
        );
        return (await sea()).cash >= 28;
      },
      40,
    );
    await until('the trip to end', async () => (await sea()).phase === 'yard', 120);
    const { trip } = await sea();
    await page.click('.gear li:nth-child(5) .price');
    await until('the larger hold', async () => (await sea()).ups.hold === 1);
    await page.click('.ways .out');
    await until('the next trip', async () => (await sea()).trip.no === trip.no + 1);
    return `took ${Math.round(hold)} kg out of the sea, sold it, ended the trip by ${trip.end} and bought a larger hold`;
  },
  'mua-roi-bong': async ({ page, state }) => {
    const run = async () => (await state()).players[0]?.view?.state;
    await until('the lamp on the server', run);
    await until('the things on the page', () => page.evaluate(() => !!window.muaRoiBong.state()));
    // Turns each thing on the wheel the way the picture has it, then drags its shadow there.
    const solved = await until(
      'the first picture to be whole',
      async () => {
        const next = await page.evaluate(() => {
          const it = window.muaRoiBong;
          const hint = it.hint();
          if (!hint) return null;
          const { pose } = it.level().goals[hint.goal];
          const by = pose.roll - it.poses()[hint.item].roll;
          const wheel = document.querySelector('.dial.roll .rim').getBoundingClientRect();
          return {
            steps: ((by + 36) % 24) - 12,
            wheel: { x: wheel.x + wheel.width / 2, y: wheel.y + wheel.height / 2 },
            from: it.spot(hint.item).shadow,
            to: it.wall(pose.x, pose.y),
          };
        });
        if (next) {
          const { from, to, wheel, steps } = next;
          await page.mouse.click(from.x, from.y);
          if (steps) {
            await page.mouse.move(wheel.x, wheel.y);
            await page.mouse.down();
            await page.mouse.move(wheel.x - steps * 15, wheel.y, { steps: 6 });
            await page.mouse.up();
            await sleep(400);
          }
          await page.mouse.move(from.x, from.y);
          await page.mouse.down();
          await page.mouse.move(to.x + 4, to.y + 3, { steps: 6 });
          await page.mouse.up();
          await sleep(300);
        }
        const now = await run();
        return now.solved && now;
      },
      40,
    );
    if (solved.lit[0] !== 7) throw new Error(`Earned the lanterns ${solved.lit[0]}, not all`);
    await page.locator('#end:not([hidden]) .main').click({ timeout: 15000 });
    await until('the next level', async () => (await run()).level === 1);
    await page.locator('#list').click();
    await page.waitForSelector('#book:not([hidden]) .puppet.made');
    await page.keyboard.press('Escape');
    await sleep(800);
    return `made the first picture in ${solved.takes} takes, for three lanterns, and opened the next`;
  },
  'bai-giu-xe': async ({ page, state }) => {
    const lot = async () => (await state()).players[0]?.view?.state;
    await until('the lot on the server', lot);
    const way = await until('the way', () => page.evaluate(() => window.baiGiuXe.way()));
    for (const [i, { vehicle }] of way.entries()) {
      await until('the picture', () => page.evaluate(() => window.baiGiuXe.caught()));
      const { x, y } = await page.evaluate((v) => window.baiGiuXe.at(v), vehicle);
      await page.mouse.click(x, y);
      await until(`move ${i + 1}`, async () => (await lot()).moves.length === 2 * (i + 1));
    }
    const { helmets, done } = await lot();
    if (!done || helmets[0] !== 7) throw new Error(`the first lot gave ${helmets[0]}`);
    await page.click('#end .main', { timeout: 60_000 });
    await until('the next lot', async () => (await lot()).level === 1);
    await page.click('#list');
    await page.waitForSelector('#book:not([hidden]) .leaf .helmets');
    return 'emptied the first lot by taps, went on to the second and opened the list of lots';
  },
  'dao-xuyen-dao': async ({ page, state, command }) => {
    const run = async () => (await state()).players[0]?.view?.state;
    await until('the island on the server', run);
    await page.click('#go');
    await until('the dive', async () => (await run()).dive);
    await until('the digger to dig down', async () => (await run()).dive?.digger.y >= 2, 30);
    await page.keyboard.down('ArrowRight');
    const { dive } = await until('the digger to turn right', async () => {
      const now = await run();
      return now.dive?.digger.x >= 7 && now;
    });
    await page.keyboard.up('ArrowRight');
    await page.click('#rise');
    const { cash } = await until('the haul to be sold', async () => {
      const now = await run();
      return now.phase === 'camp' && now;
    });
    if (cash < dive.cash || cash <= 0) throw new Error(`the first dive sold for ${cash}`);
    await sleep(1600);
    if (cash >= 12) {
      await page.click('.up-tool');
      await until('a better spade', async () => (await run()).ups.tool === 1);
    }
    await page.click('.tab:last-child');
    await page.waitForSelector('.shelf .missing');
    // A player who wants keys alone: the mouse no longer steers, the arrows still do.
    await page.mouse.move(420, 300);
    await command('settings', { player: 0, preferences: { control: 'keys' } });
    await page.click('#go');
    const digger = async () => (await run()).dive?.digger;
    await until('the second dive', async () => (await digger())?.y >= 1, 30);
    await page.mouse.move(700, 120);
    await sleep(1200);
    if ((await digger()).x !== 6) throw new Error('the mouse steers a player of keys');
    await page.keyboard.press('ArrowLeft');
    await until('the digger to turn left', async () => (await digger()).x <= 5);
    await page.click('#rise');
    await until('the camp again', async () => (await run()).phase === 'camp');
    await sleep(1600);
    await page.click('.tab:last-child');
    return `dug, turned, sold the haul for ${Math.floor(cash)}, looked at the finds and dug by keys alone`;
  },
  'phao-hoa': async ({ page, state }) => {
    const run = async () => (await state()).players[0]?.view?.state;
    await until('the sky on the server', async () => (await run())?.phase === 'ready');
    const spot = await until('the sky on the page', () =>
      page.evaluate(() => window.phaoHoa.best()),
    );
    await page.mouse.click(spot.x, spot.y);
    const { last } = await until(
      'the workshop on the server',
      async () => {
        const now = await run();
        return now.phase === 'shop' && now;
      },
      30,
    );
    if (last.booms < 1) throw new Error('the shot set nothing off');
    await page.waitForSelector('#workshop:not([hidden]) .go');
    if (last.cash >= 6) {
      // The first tap puts the card up beside the label, the second buys.
      await page.tap('.label[data-id="phao"]');
      await page.waitForSelector('.card[data-id="phao"]');
      if ((await run()).ups.phao) throw new Error('one tap already bought');
      await page.tap('.label[data-id="phao"]');
      await until('the upgrade', async () => (await run()).ups.phao === 1);
      await page.mouse.click(300, 382);
      await page.waitForSelector('.card', { state: 'detached' });
    }
    const cards = await cardsFit(page);
    await page.click('.go');
    await until('the second night', async () => {
      const now = await run();
      return now.phase === 'ready' && now.night === 1;
    });
    return `set off ${last.booms} shells, put up ${cards} cards and opened the second night`;
  },
  'noi-thu': async ({ page, state }) => {
    const run = async () => (await state()).players[0]?.view?.state;
    await until('the river on the server', run);
    const tap = async (cell) => {
      const { x, y } = await page.evaluate((c) => window.noiThu.at(c), cell);
      await page.mouse.click(x, y);
    };
    await sleep(1500);
    // The hints show the first pairs; after them any two that the page's own rules join will do.
    await page.click('#hint');
    const [a, b] = await until('a hint', () => page.evaluate(() => window.noiThu.state().tip));
    await tap(a);
    await tap(b);
    const { purse } = await until('the first pair to leave', async () => {
      const now = await run();
      return now.purse > 0 && now;
    });
    if (purse !== 10) throw new Error(`the first pair gave ${purse} coins`);
    await until(
      'an empty river',
      async () => {
        const pair = await page.evaluate(() => window.noiThu.pair());
        if (pair) {
          await sleep(350);
          for (const cell of pair) await tap(cell);
        }
        return (await run()).phase === 'won';
      },
      60,
    );
    await page.click('#card .main');
    await until('the next level', async () => (await run()).level === 1);
    await page.click('#list');
    await page.waitForSelector('#markets:not([hidden]) .boat.done');
    return 'paired its first river empty, went on to the second and looked at the markets';
  },
  'do-san-ho': async ({ page, state }) => {
    const reef = async () => (await state()).players[0]?.view?.state;
    await until('the reef on the server', reef);
    const tap = async (cell, button = 'left') => {
      const { x, y } = await page.evaluate((i) => window.sanHo.at(i), cell);
      await page.mouse.click(x, y, { button });
    };
    // The first reef hides one urchin, its fourth cell.
    await tap(3, 'right');
    for (const cell of [0, 1, 4]) await tap(cell);
    const { pearls } = await until('the living reef', async () => {
      const now = await reef();
      return now.done && now;
    });
    if (pearls[0] !== 3) throw new Error(`the first reef gave ${pearls[0]} pearls`);
    await page.click('#end .main', { timeout: 60_000 });
    await until('the next reef', async () => (await reef()).level === 1);
    await page.click('#list');
    await page.waitForSelector('#chart:not([hidden]) .cell.alive');
    return 'brought the first reef to life, went on to the second and opened the dive chart';
  },
  'trau-ve-chuong': async ({ page, state }) => {
    const herd = async () => (await state()).players[0]?.view?.state;
    await until('the field on the server', herd);
    const way = await until('the way home', () => page.evaluate(() => window.trauVeChuong.way()));
    const KEYS = { U: 'ArrowUp', D: 'ArrowDown', L: 'ArrowLeft', R: 'ArrowRight' };
    for (const [i, dir] of way.entries()) {
      await page.keyboard.press(KEYS[dir]);
      await until(`swipe ${i + 1}`, async () => (await herd()).moves.length > i);
    }
    const { bells, done } = await herd();
    if (!done || bells[0] !== 3) throw new Error(`the first field gave ${bells[0]} bells`);
    await page.click('#end .main', { timeout: 60_000 });
    await until('the next field', async () => (await herd()).level === 1);
    await page.click('#list');
    await page.waitForSelector('#village:not([hidden]) .field .bells');
    return 'herded the first buffaloes home, went on to the second field and opened the village';
  },
  'giu-ai': async ({ page, state }) => {
    for (let i = 0; i < 3; i++) await page.click('#mine0');
    await page.click('#minus0');
    await until(
      'two cutters',
      async () => (await state()).players[0]?.view?.state.mines[0].workers === 2,
    );
    await page.click('#plus0');
    await page.evaluate(() => {
      document.querySelector('#start').click();
      document.querySelector('#camp').click();
    });
    await page.click('#hire0', { timeout: 15000 });
    await until(
      'the first archer',
      async () => (await state()).players[0]?.view?.state.army[0] === 1,
    );
    return 'mined bamboo and hired an archer';
  },
  'no-than': async ({ page, state }) => {
    const city = async () => (await state()).players[0]?.view?.state;
    await until('the city on the server', city);
    await page.click('.door.to-drum');
    await page.click('.drums .buy');
    await until('the sharper bolts', async () => (await city()).ups.ren === 1);
    await page.click('#page button.shut');
    await page.click('#go');
    // The mouse leads the bow after whoever is nearest to the wall.
    const { slain } = await until(
      'three foes to fall',
      async () => {
        const at = await page.evaluate(() => {
          const { foes } = window.noThan.state();
          const [first] = foes.filter((foe) => foe.x < 25).sort((a, b) => a.x - b.x);
          return first ? window.noThan.at(first.x - 0.4, first.y) : null;
        });
        if (at) await page.mouse.move(at.x, at.y);
        const now = await city();
        return now.slain >= 3 && now;
      },
      50,
    );
    return `bought sharper bolts and shot ${slain} foes before the wall`;
  },
  'lo-ren': async ({ page, state }) => {
    const run = async () => (await state()).players[0]?.view?.state;
    await until('the smithy on the server', run);
    // Seconds a step may take: under 10 frames a second, as on CI, the game's clock falls behind.
    const FORGING = 60;
    await page.click('[data-go="bench"]');
    for (const id of ['sat', 'sat', 'than']) await page.click(`[data-ware="${id}"] .put`);
    await page.click('[data-go="forge"]');
    const job = (step) =>
      until(
        `the ${step}`,
        () =>
          page.evaluate((s) => {
            const it = window.loRen.state().job;
            return it?.step === s && it.rest === 0 && it;
          }, step),
        FORGING,
      );
    // The bellows by hand, then the rest of the pot with a steady one.
    await job('melt');
    await page.hover('#hold');
    await page.mouse.down();
    await until('the fire', () => page.evaluate(() => window.loRen.state().job.heat > 0.4));
    await page.mouse.up();
    await page.evaluate(() => window.loRen.work());
    await job('shape');
    for (const x of [150, 450, 750]) {
      const at = await page.evaluate((to) => window.loRen.spot(to), x);
      await page.mouse.move(at.x, at.y);
      await page.mouse.down();
      await sleep(450);
      await page.mouse.up();
    }
    const beaten = await page.evaluate(() => window.loRen.state().job.cells);
    if (!(Math.max(...beaten) > 0.5)) throw new Error(`three blows left ${beaten}`);
    await page.evaluate(() => window.loRen.work());
    await job('quench');
    await page.evaluate(() => window.loRen.work());
    await job('edge');
    const [from, to] = await page.evaluate(() => [window.loRen.spot(20), window.loRen.spot(980)]);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 30 });
    await page.mouse.up();
    await page.evaluate(() => window.loRen.work());
    await until('the knife', async () => (await run()).weapon, FORGING);
    await page.click('[data-go="fight"]', { timeout: 10_000 });
    await until('the fight', async () => (await run()).fight);
    await page.click('#skip');
    await page.click('[data-go="home"]', { timeout: 10_000 });
    const { level, seals, coins } = await until('the next order', async () => {
      const now = await run();
      return now.level === 1 && now;
    });
    await page.click('.nav:nth-child(1)');
    await page.waitForSelector('#page:not([hidden]) .spot.here');
    return `forged a knife, won with it (seals ${seals[0]}, ${coins} coins) and took order ${level + 1}`;
  },
  'tim-cun': async ({ page, state }) => {
    const yard = async () => (await state()).players[0]?.view?.state;
    await until('the yard on the server', yard);
    const way = await until('the way to the puppy', () => page.evaluate(() => window.timCun.way()));
    const KEYS = { U: 'ArrowUp', D: 'ArrowDown', L: 'ArrowLeft', R: 'ArrowRight' };
    for (const [i, dir] of way.entries()) {
      await page.keyboard.press(KEYS[dir]);
      await until(`step ${i + 1}`, async () => (await yard()).moves.length > i);
    }
    const { bones, done } = await yard();
    if (!done || bones[0] !== 3) throw new Error(`the first yard gave ${bones[0]} bones`);
    await page.click('#end .main', { timeout: 60_000 });
    await until('the next yard', async () => (await yard()).level === 1);
    // A tap walks: down the right-hand side, round the wall.
    const to = await page.evaluate(() => window.timCun.at(9));
    await page.mouse.click(to.x, to.y);
    await until('the walk', async () => (await yard()).yard.kid === 9);
    await page.click('#list');
    await page.waitForSelector('#town:not([hidden]) .field .bones');
    return 'found the first puppy, walked by a tap in the second yard and opened the town';
  },
  'pha-dam': async ({ page, state }) => {
    const siege = async () => (await state()).players[0]?.view?.state;
    await until('the castle on the server', siege);
    // The way that is known to win, pulled by hand.
    const [[x, y]] = await page.evaluate(() => window.phaDam.way());
    const length = await page.evaluate(() => window.phaDam.length());
    const [fromX, fromY] = [400, 180];
    await page.mouse.move(fromX, fromY);
    await page.mouse.down();
    await page.mouse.move(fromX + (x * length) / 260, fromY - (y * length) / 260, { steps: 4 });
    await page.mouse.move(fromX + (x * length) / 130, fromY - (y * length) / 130, { steps: 4 });
    await page.mouse.up();
    await until('the shot', async () => (await siege()).shot === 1);
    await until('the win', async () => (await siege()).phase === 'won', 60);
    if (!((await siege()).seals[0] & 1)) throw new Error('the first level gave no seal');
    await page.click('#end .main', { timeout: 60_000 });
    await until('the next castle', async () => (await siege()).level === 1);
    await page.click('#list');
    await page.waitForSelector('#road:not([hidden]) .spot .seals');
    return 'won the first level by a drag, went on to the second and opened the road';
  },
  'dan-kien': async ({ page, state }) => {
    const nest = async () => (await state()).players[0]?.view?.state;
    await until('the floor on the server', nest);
    const [from, to] = await until('the floor on the page', () =>
      page.evaluate(() => [window.danKien.at(84, 320), window.danKien.at(330, 270)]),
    );
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await page.mouse.up();
    await until('the trail on the server', async () => (await nest()).trails.length === 1);
    await until('six grains of rice', async () => (await nest()).food >= 6, 40);
    await page.click('.big.nest');
    await page.click('#book .room .price');
    await until('the first room', async () => (await nest()).rooms.tho === 1);
    for (const n of [2, 3, 4]) await page.click(`#book nav button:nth-child(${n})`);
    return 'drew a trail to the rice, dug a room with it and turned the pages of the book';
  },
  'gach-bong': async ({ page, state }) => {
    const floor = async () => (await state()).players[0]?.view?.state;
    await until('the floor on the server', floor);
    // The first floor takes one bar of three, along its bottom row; it is held by its left end.
    const [from, to] = await page.evaluate(() => [
      window.gachBong.piece(0),
      window.gachBong.cell(0, 2),
    ]);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 5 });
    await page.mouse.move(to.x, to.y, { steps: 5 });
    await page.mouse.up();
    const { stars } = await until('the finished floor', async () => {
      const now = await floor();
      return now.done && now;
    });
    if (stars[0] !== 3) throw new Error(`the first floor gave ${stars[0]} flowers`);
    await page.click('#end .main');
    await until('the next floor', async () => (await floor()).level === 1);
    await page.click('#list');
    await page.waitForSelector('#street:not([hidden]) .floor.done');
    return 'laid the first floor, went on to the second and looked down the street';
  },
  'cup-dien': async ({ page, state }) => {
    const run = async () => (await state()).players[0]?.view?.state;
    await until('the run on the server', run);
    // Turns the next box the answer has another way, until the house is lit.
    const solved = await until(
      'the first level to be solved',
      async () => {
        const at = await page.evaluate(() => {
          const next = window.cupDien.hint();
          return next && window.cupDien.at(next.cell);
        });
        if (at) await page.mouse.click(at.x, at.y);
        const now = await run();
        return now.solved && now;
      },
      30,
    );
    if (solved.bulbs[0] !== 7) throw new Error(`Earned the bulbs ${solved.bulbs[0]}, not all`);
    await page.locator('#win:not([hidden]) #next').click({ timeout: 15000 });
    await until('the next level', async () => (await run()).level === 1);
    await page.locator('#address').click();
    await page.waitForSelector('#streets:not([hidden]) [aria-current]');
    await page.locator('#back').click();
    await sleep(800);
    return `lit the first level in ${solved.moves} turns, for three bulbs, and opened the next`;
  },
  'banh-mi': async ({ page, state }) => {
    const chain = async () => (await state()).players[0]?.view?.state;
    await until('the cart on the server', chain);
    await until(
      'a sandwich to be sold',
      async () => {
        const at = await page.evaluate(() => window.banhMi.at('stall'));
        await page.mouse.click(at.x, at.y);
        return (await chain()).cash > 0;
      },
      30,
    );
    // Bơ alone goes in the bread, and is tasted.
    await page.keyboard.press('2');
    await page.waitForSelector('#bench:not([hidden])');
    await page.locator('.fill.on').last().click();
    await page.locator('#bench .taste').click();
    await until('the tasting', async () => (await chain()).tried.length > 0);
    await page.keyboard.press('1');
    await sleep(600);
    return 'sold a sandwich by hand and tasted another at the board';
  },
  'vua-lua': async ({ page, state }) => {
    const farm = async () => (await state()).players[0]?.view?.state;
    await until('the farm on the server', farm);
    // Each tap does the next piece of work of the plot: till, sow, water.
    const tap = async (plot) => {
      const at = await page.evaluate((n) => window.vuaLua.at({ plot: n }), plot);
      await page.mouse.click(at.x, at.y);
    };
    const parts = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('[data-part]:not(.unmet)')].map((node) => node.dataset.part),
      );
    // A new farm shows its goal and the field; the rest comes as it is needed.
    const first = await parts();
    if (first.length) throw new Error(`A new farm already shows ${first}`);
    await until(
      'the tree of trades',
      async () => {
        for (const plot of [0, 1, 2]) await tap(plot);
        // A goal that is met waits for a tap to pay.
        await page.evaluate(() => document.querySelector('#goal.ready')?.click());
        return (await parts()).includes('tree');
      },
      150,
    );
    const shown = await parts();
    for (const part of ['purse', 'goods', 'book', 'sky'])
      if (!shown.includes(part)) throw new Error(`The tree came before ${part}`);
    if (!(await page.locator('#goods .chip[data-good="lua-te"]').isVisible()))
      throw new Error('The rice reaped is not among the goods');
    await page.locator('#dock [data-part="tree"]').click();
    // The first tap tells about a node beside it, the second buys it.
    await page.locator('.node[data-node="liem"]').click();
    await page.locator('.tree-about .buy:not(.off)').waitFor();
    await page.locator('.node[data-node="liem"]').click();
    await until('the first branch', async () => (await farm()).ups.liem === 1, 30);
    await page.locator('.node[data-node="liem"].owned').waitFor();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    for (const [key, name] of [
      ['2', 'ruong'],
      ['4', 'cho'],
    ]) {
      await page.keyboard.press(key);
      await page.waitForSelector(`#panel[data-tab="${name}"]:not([hidden])`);
    }
    await page.keyboard.press('Escape');
    await sleep(800);
    return `reaped, watched ${shown.length} parts of the screen come and bought the first branch`;
  },
  'ban-trung': async ({ page, state, command }) => {
    const run = async () => (await state()).players[0]?.view;
    await until('the run on the server', async () => (await run())?.tick > 0);
    const eggs = (view) => view.state.rows.flat().filter((cell) => cell >= 0).length;
    const before = await run();
    for (const [x, y] of [
      [3, 4],
      [6.7, 4],
      [10, 4],
    ]) {
      const at = await page.evaluate(([bx, by]) => window.banTrung.at(bx, by), [x, y]);
      await page.mouse.click(at.x, at.y);
      await sleep(900);
    }
    const shot = await until('the shots', async () => {
      const now = await run();
      return (eggs(now) !== eggs(before) || now.state.score > 0) && now;
    });
    await command('menu', { player: 0, open: true });
    await sleep(600);
    const covered = (await run()).tick;
    await sleep(800);
    if ((await run()).tick !== covered) throw new Error("The run went on under the Hub's menu");
    await command('menu', { player: 0, open: false });
    await until('the run to go on', async () => (await run()).tick > covered);
    await page.locator('#pause').click();
    await sleep(600);
    const held = (await run()).tick;
    await sleep(800);
    if ((await run()).tick !== held) throw new Error('The run went on while paused');
    await page.locator('#quit').click();
    const over = await until('the end', async () => {
      const { match } = await state();
      return match?.status === 'over' && match;
    });
    const score = over.result?.seats?.[0]?.score;
    if (!(score >= shot.state.score)) throw new Error(`Ended with the score ${score}`);
    return `fired three eggs, held still under the Hub's menu and while paused, and ended with ${score} points`;
  },
  'dat-bom': async ({ page, state }) => {
    const me = async () => (await state()).players[0]?.view?.players?.[0];
    const start0 = await until('the first snapshot', me);
    await page.waitForFunction(
      () => document.getElementById('clock')?.textContent !== '3:00',
      null,
      {
        timeout: 15000,
      },
    );
    await page.keyboard.down('ArrowRight');
    const moved = await until('the player to walk', async () => {
      const now = await me();
      return now && now.x > start0.x + 1 && now;
    });
    await page.keyboard.up('ArrowRight');
    await page.keyboard.press('Space');
    const bomb = await until('the bomb', async () => {
      const bombs = (await state()).players[0]?.view?.bombs ?? [];
      return bombs.find((b) => b.owner === 0);
    });
    await sleep(400);
    return `drew the arena, walked from x=${start0.x} to ${moved.x.toFixed(2)} and placed a bomb at (${bomb.x}, ${bomb.y})`;
  },
  'co-ty-phu': async ({ page, state }) => {
    const view = async () => (await state()).players[0]?.view;
    await page.locator('#roll:not([hidden])').click({ timeout: 15000 });
    const rolled = await until('the roll', async () => {
      const v = await view();
      return v?.rolls > 0 && v;
    });
    const next =
      '#panel-buttons button:not([disabled]), #roll:not([hidden]), .cardshow:not([hidden]) button.choice:not([disabled])';
    // A landing with nothing to decide leaves the computer's whole turn, doubles too, to play first.
    await page.waitForSelector(next, { timeout: 90000 });
    const before = JSON.stringify(await view());
    const answer = page.locator(next).first();
    const label = (await answer.textContent()) || (await answer.getAttribute('aria-label'));
    await answer.click();
    await until('the answer', async () => JSON.stringify(await view()) !== before, 30);
    // The camera may still be following a token, away from Sân bay: tap until the board is back.
    await until(
      'a Tile shown on a tap',
      async () => {
        await page.mouse.click(265, 45);
        await sleep(300);
        return page.locator('#info:not([hidden])').isVisible();
      },
      20,
    );
    await sleep(400);
    return `drew the board, rolled ${rolled.dice.join('+')}, then "${label}", and showed Sân bay`;
  },
  'ca-ngua': async ({ page, state }) => {
    const view = async () => (await state()).players[0]?.view;
    await page.locator('#roll:not([hidden])').click({ timeout: 30000 });
    const rolled = await until('the roll', async () => {
      const v = await view();
      return v?.last?.kind === 'roll' && v.last.seat === 0 && v;
    });
    let said = `rolled ${rolled.last.value}`;
    if (!rolled.last.stuck) {
      // One horse moves by itself; with more, the first key that names a movable one does.
      const moved = await until(
        'the move',
        async () => {
          for (const key of ['1', '2', '3', '4']) await page.keyboard.press(key);
          const v = await view();
          return v?.last?.kind === 'move' && v.step > rolled.step && v;
        },
        30,
      );
      said += ` and moved horse ${moved.last.horse + 1} to ${moved.last.to}`;
    }
    await sleep(600);
    return `drew the board, ${said}`;
  },
  'hai-chien': async ({ page, state }) => {
    const view = async () => (await state()).players[0]?.view;
    await page.locator('#go:not([hidden]):not([disabled])').click({ timeout: 15000 });
    await until('the battle', async () => (await view())?.phase === 'battle');
    // The other side may fire first: tap free cells until one of ours is answered.
    const mine = await until(
      'a shot of ours',
      async () => {
        const v = await view();
        const last = v?.last;
        const [me, them] = v.players;
        if (last?.kind === 'shot' && last.by === me) return last;
        const free = v.seas[them].marks.lastIndexOf(0);
        const at = await page.evaluate(
          ([x, y]) => window.haiChien.at('enemy', x, y),
          [free % 10, Math.floor(free / 10)],
        );
        await page.mouse.click(at.x, at.y);
        return null;
      },
      60,
    );
    await sleep(1500);
    return `placed the fleet and fired at (${mine.x}, ${mine.y}): ${mine.result}`;
  },
};

let failed = false;
try {
  await main();
} catch (error) {
  failed = true;
  console.error(error instanceof Error ? error.message : error);
  console.error(`--- server and Harness output ---\n${output.join('').slice(-4000)}`);
} finally {
  for (const child of children) child.kill();
}
process.exit(failed ? 1 : 0);
