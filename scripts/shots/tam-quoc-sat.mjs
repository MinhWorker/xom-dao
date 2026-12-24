import manifest from '../../games/tam-quoc-sat/dist/manifest.js';
import { DECK, RANKS, SUITS } from '../../games/tam-quoc-sat/dist/server/game/cards.js';
import { GENERALS } from '../../games/tam-quoc-sat/dist/server/game/generals.js';
import { TamQuocSatGame } from '../../games/tam-quoc-sat/dist/server/game/TamQuocSatGame.js';
import { arranged, sit } from './bai-cao.mjs';

/** Cards by their names: "sat 7♠, dao Q♦"; the suit may be left out. */
const cards = (names, taken) =>
  names
    .split(', ')
    .filter(Boolean)
    .map((name) => {
      const [kind, face] = name.split(' ');
      const card = DECK.findIndex(
        (c, i) =>
          !taken.has(i) &&
          c.kind === kind &&
          (!face || `${RANKS[c.rank - 1]}${SUITS[c.suit]}` === face),
      );
      if (card < 0) throw new Error(`no card ${name}`);
      taken.add(card);
      return card;
    });

/**
 * A Match under way on `turn`'s turn. A seat is `{ general, role, hp, hand, gear, fates, dead }`, cards by
 * their names; `next` are the next cards of the deck, `step` what the turn has come to.
 */
export function table(seats, { turn = 0, mode = 'than-phan', next = '', step = 'play' } = {}) {
  const taken = new Set();
  const roles = mode === 'doi' ? ['do', 'xanh', 'do', 'xanh'] : ['noi', 'chua', 'phan', 'phan'];
  const slots = { weapon: null, armor: null, far: null, near: null };
  const game = arranged(TamQuocSatGame, manifest, {
    options: { mode },
    change: (state) => {
      const fighters = state.fighters.map((f, i) => {
        const { general, hp, hand = 'sat, sat, thiem', gear = {}, fates = '', dead } = seats[i];
        const role = seats[i].role ?? roles[i];
        const max = GENERALS[general].hp + (role === 'chua' ? 1 : 0);
        const worn = Object.entries(dead ? {} : gear).map(([slot, name]) => [
          slot,
          cards(name, taken)[0],
        ]);
        return {
          ...f,
          general,
          role,
          max,
          hp: dead ? 0 : (hp ?? max),
          dead: !!dead,
          hand: dead ? [] : cards(hand, taken),
          gear: { ...slots, ...Object.fromEntries(worn) },
          fates: cards(fates, taken),
        };
      });
      const top = cards(next, taken);
      return {
        ...state,
        phase: 'play',
        fighters,
        turn,
        turns: 6,
        step,
        deck: [...DECK.keys()].filter((c) => !taken.has(c)).concat(top.reverse()),
        ask: step === 'play' ? { kind: 'turn', seats: [turn] } : null,
        asks: 1,
        // Skills have had their scene, except when a picture is about one.
        staged: Object.values(GENERALS).flatMap((g) => g.skills),
      };
    },
  });
  /** Seat `i` plays the card of that kind from its hand. */
  game.play = (i, as, targets = []) => {
    const hand = game.state.fighters[i].hand;
    const card = hand.find((c) => DECK[c].kind === as);
    game.send(`p${i}`, 'play', { as, cards: [card], targets });
  };
  return game;
}

export const HEROES = [
  { general: 'trieu-van', hp: 3, hand: 'sat 7♠, thiem 2♥, dao 3♥, vo-giai J♠' },
  { general: 'quan-vu', hp: 5, gear: { weapon: 'thanh-long', near: 'xich-tho K♠' } },
  { general: 'tao-thao', hp: 3, gear: { armor: 'bat-quai 2♠' } },
  { general: 'lu-bo', hp: 3, gear: { weapon: 'hoa-kich' }, hand: 'sat, sat, sat' },
];

/** Opens the table and waits until the paintings are on it. */
export async function open(page, game) {
  const push = await sit(page, game);
  await page.waitForFunction(() => window.tamQuocSat?.view());
  await page.waitForTimeout(1500);
  return push;
}

/** Stops the page's clock `ms` after `begin`, as overlays are over before a picture is taken. */
export async function moment(page, begin, ms) {
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 5000);
  await begin();
  await page.waitForTimeout(400);
  for (let t = 0; t < ms; t += 50) await page.clock.runFor(Math.min(50, ms - t));
  await page.evaluate((at) => {
    for (const a of document.getAnimations()) {
      if (!a.effect.target.closest('#words')) continue;
      a.pause();
      a.currentTime = at;
    }
  }, ms);
}

const picture = (name, game, act, more) => ({
  name,
  ...more,
  play: async ({ page, sleep }) => {
    const made = game();
    const push = await open(page, made);
    await act?.({ page, sleep, game: made, push });
  },
});

export default [
  picture(
    'muc-tieu',
    () => table(HEROES, { turn: 1 }),
    async ({ page, game, push }) => {
      game.play(1, 'sat', [3]);
      await moment(page, push, 430);
    },
  ),
  picture('than-phan', () =>
    table([HEROES[0], { ...HEROES[1], hp: 3 }, { ...HEROES[2], dead: true }, HEROES[3]]),
  ),
  picture('hai-dau-hai', () => table(HEROES, { mode: 'doi' })),
  {
    name: 'vo-tuong',
    play: async ({ page, sleep }) => {
      const offer = ['trieu-van', 'dieu-thuyen', 'gia-cat-luong'];
      const game = arranged(TamQuocSatGame, manifest, {
        change: (state) => ({
          ...state,
          fighters: state.fighters.map((f, i) => (i ? f : { ...f, offer })),
        }),
      });
      await sit(page, game);
      await page.waitForSelector('.offer');
      await sleep(1800);
    },
  },
  picture(
    'mot-luot',
    () => table(HEROES),
    async ({ page, sleep }) => {
      await page.locator('#hand .card.can').first().click();
      await sleep(600);
    },
  ),
  picture(
    'tam-danh',
    () =>
      table([
        HEROES[0],
        { ...HEROES[1], gear: {} },
        {
          general: 'ha-hau-don',
          gear: {
            weapon: 'ky-lan',
            armor: 'bat-quai 2♠',
            far: 'dich-lu 5♠',
            near: 'xich-tho K♠',
          },
        },
        HEROES[3],
      ]),
    async ({ page, sleep }) => {
      await page.locator('.seat').nth(2).click();
      await sleep(700);
    },
  ),
  picture(
    'do-don',
    () => table(HEROES, { turn: 1 }),
    async ({ page, game, push, sleep }) => {
      game.play(1, 'sat', [0]);
      push();
      await page.waitForSelector('#actions .main');
      await sleep(500);
    },
  ),
  picture(
    'cam-nang',
    () =>
      table([HEROES[0], HEROES[1], HEROES[2], { general: 'dieu-thuyen', hand: 'van-tien, sat' }], {
        turn: 3,
      }),
    async ({ page, game, push }) => {
      game.play(3, 'van-tien');
      await moment(page, push, 700);
    },
  ),
  picture(
    'phan-xet',
    () =>
      table([HEROES[0], HEROES[1], HEROES[2], { ...HEROES[3], fates: 'lac-bat 6♠' }], {
        turn: 2,
        next: 'sat 7♣',
      }),
    async ({ page, game, push, sleep }) => {
      game.send('p2', 'end', {});
      while (game.state.ask.kind === 'shield')
        game.send(`p${game.state.ask.seats[0]}`, 'answer', {});
      push();
      await page.waitForSelector('.judged');
      await sleep(1050);
    },
  ),
  picture(
    'hap-hoi',
    () =>
      table(
        [
          HEROES[0],
          { general: 'luu-bi', hp: 1, hand: 'sat', role: 'chua' },
          { general: 'truong-phi', hand: 'sat, sat', role: 'phan' },
          HEROES[3],
        ],
        { turn: 2 },
      ),
    async ({ page, game, push, sleep }) => {
      game.play(2, 'sat', [1]);
      game.send('p1', 'answer', {});
      const asked = () => game.state.ask.seats[0];
      while (asked()) game.send(`p${asked()}`, 'answer', {});
      push();
      await page.waitForSelector('#actions .main');
      await sleep(500);
    },
  ),
];
