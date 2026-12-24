// Checks the Hub's rules pager (`/dev/kit#rules` of a dev Hub) with every built Game's pages and the
// sample pages at their limits: at each screen below, every title is wholly visible inside the panel,
// with its text scrolled to either end, and every picture is whole.

/** The smallest phone, the biggest, and the settings that leave the pager the least room. */
export const PHONES = [
  { width: 640, height: 360 },
  { width: 932, height: 430 },
  { width: 640, height: 360, hudScale: 130, margin: 32, frame: '4:3' },
];

/** Every screen the Hub is checked at, plain and with the settings that take room; frosted glass is slow with no GPU, so one has it. */
export const SCREENS = [
  ...PHONES,
  { width: 667, height: 375 },
  { width: 844, height: 390 },
  { width: 1024, height: 768 },
  { width: 1280, height: 720 },
  { width: 640, height: 360, hudScale: 130 },
  { width: 932, height: 430, hudScale: 130, level: 'high' },
  { width: 1024, height: 768, hudScale: 130 },
  { width: 1280, height: 720, hudScale: 130 },
  { width: 844, height: 390, margin: 32, frame: '16:9' },
  { width: 1280, height: 720, hudScale: 130, margin: 32, frame: '20:9' },
];

const nameOf = ({ width, height, ...settings }) =>
  [`${width}×${height}`, ...Object.entries(settings).map(([key, value]) => `${key} ${value}`)].join(
    ' ',
  );

/** Runs in the page: what is cut on the open pager's pages. */
async function look() {
  const dialog = document.querySelector('dialog[open]');
  const track = dialog.querySelector('section');
  const problems = [];
  const inside = (box, room, sides) =>
    sides.every((side) =>
      side === 'top' || side === 'left' ? box[side] >= room[side] - 1 : box[side] <= room[side] + 1,
    );
  const all = ['top', 'right', 'bottom', 'left'];
  const screen = document.body.getBoundingClientRect();
  const view = { top: 0, left: 0, right: innerWidth, bottom: innerHeight };
  const panel = track.parentElement.getBoundingClientRect();
  if (!inside(panel, screen, all) || !inside(panel, view, all)) problems.push('the panel is cut');

  for (const slide of track.children) {
    const title = slide.querySelector('h3');
    const text = document.createRange();
    text.selectNodeContents(title);
    const image = slide.querySelector('img');
    image.loading = 'eager';
    await image.decode().catch(() => problems.push(`"${title.textContent}": no picture`));

    const scrollers = [...slide.querySelectorAll('*')].filter((el) =>
      /auto|scroll/.test(getComputedStyle(el).overflowY),
    );
    for (const end of [0, Number.MAX_SAFE_INTEGER]) {
      for (const el of scrollers) el.scrollTop = end;
      const page = slide.getBoundingClientRect();
      for (const box of [title.getBoundingClientRect(), text.getBoundingClientRect()]) {
        let whole = box.height > 0 && inside(box, page, all);
        for (let el = title.parentElement; el !== dialog.parentElement; el = el.parentElement) {
          if (getComputedStyle(el).overflowY === 'visible') continue;
          whole &&= inside(box, el.getBoundingClientRect(), ['top', 'bottom']);
        }
        if (!whole) problems.push(`"${title.textContent}": the title is cut`);
      }
    }
    for (const el of scrollers) {
      el.scrollTop = 0;
      if (el.scrollWidth > el.clientWidth + 1) {
        problems.push(
          `"${title.textContent}": the text is ${el.scrollWidth - el.clientWidth}px too wide`,
        );
      }
    }
    const box = image.getBoundingClientRect();
    const ratio = image.naturalWidth / image.naturalHeight;
    const shown =
      getComputedStyle(image).objectFit === 'contain' ||
      Math.abs(box.width / box.height - ratio) < 0.01;
    if (
      !shown ||
      !inside(box, slide.getBoundingClientRect(), all) ||
      !inside(box, panel, ['top', 'bottom'])
    ) {
      problems.push(`"${title.textContent}": the picture is cut`);
    }
  }
  return { pages: track.children.length, problems: [...new Set(problems)] };
}

/** Opens each Game's rules on each screen in `browser`; returns how many pages it saw and what is wrong. */
export async function checkRules(browser, hub, { screens = SCREENS, prepare } = {}) {
  const problems = [];
  let pages = 0;
  for (const { width, height, ...settings } of screens) {
    const at = nameOf({ width, height, ...settings });
    const context = await browser.newContext({
      viewport: { width, height },
      hasTouch: true,
      isMobile: true,
      reducedMotion: 'reduce',
    });
    try {
      await context.addInitScript(
        (graphics) => localStorage.setItem('xomdao.graphics', graphics),
        JSON.stringify({ level: 'low', ...settings }),
      );
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      page.on('pageerror', (error) => problems.push(error.message));
      await prepare?.(page);
      await page.goto(`${hub}/dev/kit#rules`);
      const games = page.locator('main li button');
      await games.first().waitFor();
      await page.evaluate(() => document.fonts.ready);
      for (let i = 0; i < (await games.count()); i++) {
        const name = await games.nth(i).textContent();
        try {
          await games.nth(i).evaluate((button) => button.click());
          await page.locator('dialog[open] h3').first().waitFor({ timeout: 5000 });
          const seen = await page.evaluate(look);
          pages += seen.pages;
          problems.push(...seen.problems.map((problem) => `${at}, ${name}: ${problem}`));
          await page
            .getByRole('button', { name: 'Đóng luật chơi' })
            .evaluate((button) => button.click());
          await page.locator('dialog[open]').waitFor({ state: 'detached' });
        } catch {
          problems.push(`${at}, ${name}: the rules do not open (build the Game again?)`);
          await page.reload();
          await games.first().waitFor();
        }
      }
    } finally {
      await context.close();
    }
  }
  return { pages, problems };
}
