// Web smoke test of the Hub's social side: a real server (no database), the Hub in dev mode and two
// headless Chromium pages on a phone-sized screen. Alice asks Bob to be friends, Bob accepts,
// Alice opens a Room and invites Bob from its empty seat, and Bob takes the invite into the Room;
// he leaves, comes back through the door beside Alice in Hàng xóm, gets up to watch and sits again,
// then opens the Bảng vàng.
// Chi, with no account, opens the Room's link, goes in with only a name and then claims the account.
// Bob plays the day's challenge of Bắn Trứng from its link and copies his result, if that Game is built.
// Then every built Game's rules pages are looked at for cut titles and pictures.
// Needs a built server and at least one built Game, and Chromium (`npx playwright-core install
// chromium`) or an installed Chrome. Saves screenshots to smoke-hub/.
// Usage: node scripts/smoke-hub.mjs
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { skipGuides } from './lib/guides.mjs';
import { checkRules, PHONES } from './lib/rules-fit.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const shots = resolve(root, 'smoke-hub');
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

/** The pinned Chromium, or an installed Chrome where it is missing. */
const launch = () => chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));

/** The news opens by itself over the Bến: waits for it and closes it. */
async function closeNews(page) {
  const news = page.getByRole('dialog', { name: /Sự kiện/ });
  await news.getByRole('tab').first().waitFor();
  await news.getByRole('button', { name: 'Đóng' }).click();
  await news.waitFor({ state: 'hidden' });
}

/** A phone held sideways. */
const PHONE = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true };

/** Opens the day's challenge from a shared link, ends the one run it gives and copies the result. */
async function playDaily(page) {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const { origin } = new URL(page.url());
  await page.goto(`${origin}/daily/ban-trung`);
  await page.getByRole('tab', { name: 'Thử thách hôm nay', selected: true }).waitFor();
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  const game = page.frameLocator('iframe');
  await game.getByRole('button', { name: 'Tạm dừng' }).click();
  await game.getByRole('button', { name: 'Kết thúc lượt' }).click();
  const results = page.locator('[data-hud]', { hasText: 'Kết quả' });
  await results.getByRole('button', { name: 'Chép kết quả' }).click();
  await page.getByText('Đã chép kết quả').waitFor();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  if (!text.includes(`${origin}/daily/ban-trung`)) throw new Error(`The copied result: ${text}`);
  await page.screenshot({ path: resolve(shots, 'daily-results.png') });
  await results.getByRole('button', { name: 'Về phòng chờ' }).click();
  await page.getByText('Đã chơi hôm nay').waitFor();
  await page.screenshot({ path: resolve(shots, 'daily.png') });
}

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** Polls `read` until it returns something truthy; throws `what` after `seconds`. */
async function until(what, read, seconds = 30) {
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
  const hubPort = await freePort();
  const server = `http://127.0.0.1:${serverPort}`;
  const hub = `http://127.0.0.1:${hubPort}`;

  start(['dist/main.js'], {
    cwd: resolve(root, 'apps/server'),
    env: { ...process.env, PORT: String(serverPort), DATABASE_URL: '' },
  });
  await until('the server', async () => (await (await fetch(`${server}/api/games`)).json()).length);
  start([resolve(root, 'node_modules/vite/bin/vite.js')], {
    cwd: resolve(root, 'apps/hub'),
    env: { ...process.env, HUB_PORT: String(hubPort), XOMDAO_DEV_SERVER: server },
  });
  await until('the Hub', async () => (await fetch(hub)).ok);

  const tag = Date.now().toString(36);
  /** Registers a throwaway account and returns its login token. */
  async function signUp(name) {
    const res = await fetch(`${server}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: `${name.toLowerCase()}${tag}`,
        password: 'smoke123',
        name,
        avatar: 'scout',
        frame: 'gold',
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message);
    return { token: data.token, username: data.user.username };
  }
  const alice = await signUp('Alice');
  const bob = await signUp('Bob');

  const browser = await launch();
  try {
    const problems = [];
    const watch = (page) => {
      page.on('pageerror', (error) => problems.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error') problems.push(message.text());
      });
    };
    /** A signed-in page, as a phone held sideways. */
    async function open(who) {
      const context = await browser.newContext(PHONE);
      await skipGuides(context);
      await context.addInitScript(
        (token) => localStorage.setItem('xomdao:token', token),
        who.token,
      );
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      watch(page);
      await page.goto(hub);
      await page.getByRole('button', { name: /^Nhà/ }).waitFor();
      await closeNews(page);
      return page;
    }
    const a = await open(alice);
    const b = await open(bob);

    // The Đình opens the news again.
    await a.getByRole('button', { name: /^Đình/ }).click();
    const news = a.getByRole('dialog', { name: /Sự kiện/ });
    await news
      .getByRole('tab', { name: /Game mới/ })
      .first()
      .click();
    await news.getByRole('button', { name: 'Chơi ngay' }).waitFor();
    await sleep(400); // the panel growing out of the Đình
    await a.screenshot({ path: resolve(shots, 'news.png') });
    await closeNews(a);

    // Alice asks Bob by username.
    await a.getByRole('button', { name: /^Hàng xóm/ }).click();
    const aliceSheet = a.getByRole('dialog', { name: 'Hàng xóm' });
    await aliceSheet.getByRole('tab', { name: 'Thêm bạn' }).click();
    await aliceSheet.getByLabel('Tên đăng nhập').fill(bob.username);
    await aliceSheet.locator('form').getByRole('button', { name: 'Kết bạn' }).click();

    // Bob sees the request on the Hàng xóm panel and accepts it.
    await b.getByRole('button', { name: 'Hàng xóm, 1 lời mời' }).click();
    const bobSheet = b.getByRole('dialog', { name: 'Hàng xóm' });
    await bobSheet.getByRole('button', { name: 'Nhận' }).click();
    await bobSheet.getByText('Alice', { exact: true }).waitFor();
    await bobSheet.getByText('Trực tuyến').waitFor();
    await b.screenshot({ path: resolve(shots, 'friends.png') });
    await b.keyboard.press('Escape');

    // Alice sees Bob as a friend, makes a Room and asks him from the empty seat.
    await aliceSheet.getByRole('tab', { name: 'Danh sách' }).click();
    await aliceSheet.getByText('Bob', { exact: true }).waitFor();
    await a.keyboard.press('Escape');
    await a.getByRole('button', { name: 'Ra khơi' }).click();
    await a.waitForURL(/\/sea$/);
    await a.getByRole('heading', { name: 'Caro' }).waitFor();
    await a.getByRole('button', { name: 'Ra khơi' }).click();
    await a.waitForURL(/\/room\/[A-Z0-9]{4}$/);
    const code = new URL(a.url()).pathname.split('/').pop();
    await a.getByRole('button', { name: '+ Mời' }).first().click();
    const invite = a.getByRole('dialog', { name: 'Mời bạn' });
    await invite.getByRole('button', { name: 'Mời Bob' }).click();
    await invite.getByText('Đã mời').waitFor();
    await a.screenshot({ path: resolve(shots, 'invite-sheet.png') });
    await a.keyboard.press('Escape');

    // Bob gets the invite over whatever he is looking at and goes into the Room.
    const notice = b.getByRole('dialog', { name: 'Alice mời bạn' });
    await notice.getByText(code).waitFor();
    await b.screenshot({ path: resolve(shots, 'invite-notice.png') });
    await notice.getByRole('button', { name: 'Vào phòng' }).click();
    await b.waitForURL(new RegExp(`/room/${code}$`));
    await a.getByRole('list', { name: 'Người chơi' }).getByText('Bob', { exact: true }).waitFor();
    await a.screenshot({ path: resolve(shots, 'room-with-friend.png') });

    // Bob leaves, then walks back in through the door beside Alice in Hàng xóm; he gets up to
    // watch and sits down again.
    await b.getByRole('button', { name: 'Rời phòng' }).click();
    await b.getByRole('button', { name: /^Hàng xóm/ }).click();
    const bobList = b.getByRole('dialog', { name: 'Hàng xóm' });
    await bobList.getByText('Đang mở phòng Caro').waitFor();
    await sleep(600); // the sheet sliding in
    await b.screenshot({ path: resolve(shots, 'friend-room.png') });
    await bobList.getByRole('button', { name: 'Vào phòng của Alice' }).click();
    await b.waitForURL(new RegExp(`/room/${code}$`));
    await b.getByRole('button', { name: 'Đứng xem' }).click();
    await a.getByText('Khách xem · 1').waitFor();
    await b.getByRole('button', { name: 'Ngồi đây' }).click();
    await a.getByText('Khách xem · 0').waitFor();

    // The Bảng vàng opens from the Bến, for everyone and for friends, and goes back to it.
    await b.getByRole('button', { name: 'Rời phòng' }).click();
    await b.getByRole('button', { name: /^Bảng vàng/ }).click();
    await b.waitForURL(/\/rankings$/);
    await b.getByText('Chưa ai lên bảng.').waitFor();
    await b.getByRole('radio', { name: 'Bạn bè' }).click();
    await b.getByText('Chưa có bạn bè nào lên bảng.').waitFor();
    await b.getByRole('button', { name: 'Caro', exact: true }).click();
    await b.getByRole('heading', { name: 'Caro' }).waitFor();
    await b.getByText('Số ván thắng').waitFor();
    await sleep(600); // the art fading in
    await b.screenshot({ path: resolve(shots, 'rankings.png') });
    await b.getByRole('button', { name: 'Về Bến' }).click();

    // Bob's profile is reachable from the Bến.
    await b.getByRole('button', { name: /^Nhà/ }).click();
    await b.getByText('Cấp độ').waitFor();
    await b.getByText('Chưa có ván nào.').waitFor();
    await sleep(600); // the View Transition into the screen
    await b.screenshot({ path: resolve(shots, 'profile.png') });

    // Chi has no account: she opens Alice's link, goes in with only a name, then keeps the account.
    const chiContext = await browser.newContext(PHONE);
    await skipGuides(chiContext);
    const chi = await chiContext.newPage();
    chi.setDefaultTimeout(15000);
    watch(chi);
    await chi.goto(`${hub}/room/${code}`);
    await chi.getByText('Alice mời bạn chơi').waitFor();
    await chi.getByRole('heading', { name: 'Caro' }).waitFor();
    await chi.getByLabel('Tên của bạn').fill('Chi');
    await chi.screenshot({ path: resolve(shots, 'invite-link.png') });
    await chi.getByRole('button', { name: 'Vào chơi' }).click();
    await a.getByRole('list', { name: 'Người chơi' }).getByText('Chi', { exact: true }).waitFor();
    await chi.getByRole('button', { name: 'Rời phòng' }).click();
    await closeNews(chi);
    await chi.getByRole('button', { name: /^Nhà/ }).click();
    await chi.getByRole('button', { name: 'Giữ tài khoản' }).click();
    const claim = chi.getByRole('dialog', { name: 'Giữ tài khoản' });
    await claim.getByLabel('Tên đăng nhập').fill(`chi${tag}`);
    await claim.getByLabel('Mật khẩu').fill('smoke123');
    await sleep(400); // the dialog fading in
    await chi.screenshot({ path: resolve(shots, 'claim.png') });
    await claim.getByRole('button', { name: 'Giữ', exact: true }).click();
    await chi.getByText(`@chi${tag}`, { exact: true }).waitFor();

    if (existsSync(resolve(root, 'games/ban-trung/dist/version.json'))) await playDaily(b);

    const rules = await checkRules(browser, hub, { screens: PHONES });
    if (rules.problems.length) throw new Error(`Rules pages:\n${rules.problems.join('\n')}`);

    if (problems.length) throw new Error(`The pages reported errors:\n${problems.join('\n')}`);
    console.log(
      `OK: Alice and Bob became friends, Alice invited Bob to Room ${code}, he joined, came back through Hàng xóm and changed seats; Chi came by the link as a guest and kept the account; ${rules.pages} rules pages fit`,
    );
  } finally {
    await browser.close();
  }
}

mkdirSync(shots, { recursive: true });
let failed = false;
try {
  await main();
} catch (error) {
  failed = true;
  console.error(error instanceof Error ? error.message : error);
  console.error(`--- server and Hub output ---\n${output.join('').slice(-4000)}`);
} finally {
  for (const child of children) child.kill();
}
process.exit(failed ? 1 : 0);
