import { optionsSchema, testGame } from '@xomdao/sdk';
import manifest from '../../games/bai-cao/dist/manifest.js';
import { BaiCaoGame } from '../../games/bai-cao/dist/server/game/BaiCaoGame.js';

const SEATS = [
  { id: 'p0', name: 'Minh', avatar: 'cat', bot: false },
  { id: 'p1', name: 'Long', avatar: 'fox', bot: false },
  { id: 'p2', name: 'Đăng', avatar: 'panda', bot: false },
  { id: 'p3', name: 'Nam', avatar: 'tiger', bot: false },
];

/** A Match of `Game`'s own rules whose first state `change` alters, so a scene deals what it shows. */
export function arranged(Game, manifest, { seats = 4, options = {}, change }) {
  class Arranged extends Game {
    onStart(ctx) {
      return change(super.onStart(ctx));
    }
  }
  const ids = SEATS.slice(0, seats).map(({ id }) => id);
  return testGame(new Arranged(), ids, { options: optionsSchema(manifest).parse(options) });
}

/**
 * Seats the page at `game` (a `testGame` Match) as its first player, over the Bridge and with no
 * server. What the page plays is played; after playing for the others, call the `push` it returns.
 */
export async function sit(page, game, seats = 4) {
  const room = SEATS.slice(0, seats);
  let socket;
  const say = (message) => socket.send(JSON.stringify({ bridge: 'xomdao', ...message }));
  const push = () => {
    const { result, timer } = game;
    const status = result ? 'over' : 'playing';
    const data = { matchId: 'shot', status, view: game.view('p0'), result, timer };
    say({ type: 'message', event: 'match:state', data });
  };
  await page.routeWebSocket(/\/bridge$/, (ws) => {
    socket = ws;
    ws.onMessage((text) => {
      const { type, id, event, data } = JSON.parse(text);
      if (type === 'ready') {
        const { bot, ...player } = room[0];
        const settings = { volume: 0, muted: true, graphics: 'high' };
        const init = { player, room: { code: 'SHOT', seats: room }, locale: 'vi', settings };
        say({ type: 'init', init: { ...init, match: null } });
        push();
      }
      if (type !== 'send') return;
      const error = game.error('p0', event, data);
      say({ type: 'ack', id, ok: !error, ...(error && { error }) });
      if (error) return;
      game.send('p0', event, data);
      push();
    });
  });
  const { origin, pathname } = new URL(page.url());
  await page.goto(`${origin}${pathname}?harness=${encodeURIComponent('ws://shot.test/bridge')}`);
  return push;
}

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
/** Cards by their names: "7♥ 10♠". */
const cards = (names) =>
  names.split(' ').map((c) => RANKS.indexOf(c.slice(0, -1)) * 4 + '♣♠♥♦'.indexOf(c.at(-1)));

/** A round under way with `hands` dealt; Đăng deals unless `more` says otherwise. */
const round = (hands, more) =>
  arranged(BaiCaoGame, manifest, {
    options: { rounds: 10 },
    change: (state) => ({
      ...state,
      step: 1,
      round: 4,
      dealer: 2,
      points: [25, -10, 15, -30],
      phase: 'reveal',
      bets: [20, 10, null, 5],
      hands: hands.map(cards),
      ...more,
    }),
  });
const NINE = ['7♥ 8♠ 4♦', 'K♣ 5♦ 3♠', 'Q♦ 9♣ 7♠', '3♥ 6♠ 2♣'];

/** Everyone turns their cards over, and the count runs until the dealer's own sum is up. */
async function count(page, game, until) {
  const push = await sit(page, game);
  await page.waitForSelector('#reveal:not([hidden])');
  for (const id of ['p1', 'p2', 'p3', 'p0']) game.send(id, 'reveal', {});
  push();
  await until('the count', () =>
    page
      .locator('.delta.shown')
      .count()
      .then((n) => n >= 1),
  );
  return push;
}

/** Where the player's card `i` lies. */
const at = (i) => ({ x: 332 + i * 95, y: 372 });

export default [
  {
    name: 'muc-tieu',
    play: async ({ page, sleep, until }) => {
      await count(page, round(NINE), until);
      await sleep(3300);
    },
  },
  {
    name: 'nha-cai',
    crop: { x: 180, y: 10, w: 560 },
    play: async ({ page }) => {
      await sit(page, round(NINE));
      await page.waitForSelector('#reveal:not([hidden])');
    },
  },
  {
    name: 'dat-cuoc',
    crop: { x: 187, y: 197, w: 480 },
    play: async ({ page, sleep }) => {
      await sit(
        page,
        round([], { phase: 'bet', bets: [null, 10, null, 5], hands: [[], [], [], []] }),
      );
      await page.waitForSelector('#bets:not([hidden])');
      await sleep(600);
    },
  },
  {
    name: 'nan-bai',
    crop: { x: 247, y: 277, w: 360 },
    hide: ['#reveal'],
    play: async ({ page, sleep }) => {
      await sit(page, round(['6♣ J♥ 10♦', ...NINE.slice(1)]));
      await page.waitForSelector('#reveal:not([hidden])');
      for (const i of [0, 1]) {
        await page.mouse.click(at(i).x, at(i).y);
        await sleep(900);
      }
      await page.mouse.move(at(2).x + 34, at(2).y + 48);
      await page.mouse.down();
      await page.mouse.move(at(2).x - 18, at(2).y - 14, { steps: 14 });
      await sleep(500);
    },
  },
  {
    name: 'tinh-nut',
    crop: { x: 247, y: 277, w: 360 },
    hide: ['#reveal'],
    play: async ({ page, sleep }) => {
      await sit(page, round(NINE));
      await page.waitForSelector('#reveal:not([hidden])');
      for (const i of [0, 1, 2]) {
        await page.mouse.click(at(i).x, at(i).y);
        await sleep(700);
      }
      await sleep(1500);
    },
  },
  {
    name: 'ba-tay',
    play: async ({ page, sleep, until }) => {
      await count(page, round(['Q♥ K♠ J♦', 'K♣ 5♦ 3♠', 'Q♦ 9♣ 10♠', '3♥ 6♠ 2♣']), until);
      await sleep(1900);
    },
  },
  {
    name: 'bang-nut',
    play: async ({ page, sleep, until }) => {
      await count(page, round(['K♥ 5♠ 2♦', '8♣ 5♦ A♠', 'J♦ 4♣ 3♠', '3♥ 6♠ 2♣']), until);
      await sleep(1900);
    },
  },
  {
    name: 'het-van',
    play: async ({ page, sleep, until }) => {
      const game = round(NINE, { round: 10, points: [55, -10, 15, -60] });
      const push = await count(page, game, until);
      await sleep(3300);
      game.fireTimer();
      push();
      await page.waitForSelector('#banner.shown');
      await sleep(1600);
    },
  },
];
