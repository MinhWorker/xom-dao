import { seededRng, shuffle } from '@xomdao/sdk';
import manifest from '../../games/tien-len/dist/manifest.js';
import { comboOf } from '../../games/tien-len/dist/server/game/cards.js';
import { TienLenGame } from '../../games/tien-len/dist/server/game/TienLenGame.js';
import { arranged, sit } from './bai-cao.mjs';

const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
/** Cards by their names, weakest first: "3♠ 10♥". */
const cards = (names) =>
  names
    .split(' ')
    .map((c) => RANKS.indexOf(c.slice(0, -1)) * 4 + '♠♣♦♥'.indexOf(c.at(-1)))
    .sort((a, b) => a - b);

/**
 * A round under way: `hands` are cards by name, or how many of those left over (by `seed`) a seat
 * holds; `plays` ([seat, cards]) lie on the table, the last one to be beaten.
 */
function round(hands, { plays = [], turn = 0, seed = 1, more } = {}) {
  const given = hands.map((hand) => (typeof hand === 'string' ? cards(hand) : null));
  const played = plays.map(([seat, names]) => {
    const set = cards(names);
    return { seat, cards: set, kind: comboOf(set).kind, trick: 3 };
  });
  const used = new Set([...given.flat(), ...played.flatMap((play) => play.cards)]);
  const deck = shuffle(
    seededRng(seed),
    Array.from({ length: 52 }, (_, i) => i).filter((c) => !used.has(c)),
  );
  return arranged(TienLenGame, manifest, {
    change: (state) => ({
      ...state,
      phase: 'play',
      round: 3,
      hands: hands.map((hand, s) => given[s] ?? deck.splice(0, hand).sort((a, b) => a - b)),
      played,
      table: played.at(-1) ?? null,
      trick: 3,
      turn,
      mustPlay: null,
      points: [5, 3, 1, 3],
      ...more,
    }),
  });
}

/** Seats the page and waits for the Godot client to draw the table. */
async function open({ page, sleep }, game) {
  let ready;
  const drawn = new Promise((done) => {
    ready = done;
  });
  page.on('console', (message) => message.text().includes('Harness at') && ready());
  const push = await sit(page, game);
  await drawn;
  await sleep(2500);
  return push;
}

/** Taps the cards of the player's hand named, by `_hand_slot` in games/tien-len/godot/main.gd. */
async function pick({ page, sleep }, game, names) {
  const hand = game.view('p0').hand;
  const { width, height } = page.viewportSize();
  const scale = Math.min(1.1, Math.max(0.7, (height * 0.185) / CARD.w));
  const w = CARD.w * scale;
  const span = width - 16 - 132 - 28 - 16;
  const step = Math.min(w * 0.7, (span - w) / Math.max(hand.length - 1, 1));
  const left = 16 + (span - w - step * (hand.length - 1)) / 2;
  for (const c of cards(names)) {
    await page.mouse.click(
      left + step * (hand.indexOf(c) + 0.35),
      height - 14 - (CARD.h * scale) / 2,
    );
    await sleep(120);
  }
  await sleep(700);
}
const CARD = { w: 72, h: 101 };

export default [
  {
    name: 'muc-tieu',
    play: async (it) => {
      await open(
        it,
        round(['6♠ 6♥ 9♣ J♦ Q♠ K♥ 2♣', 5, 9, 4], {
          plays: [
            [2, '4♠ 4♦'],
            [3, '5♣ 5♥'],
          ],
        }),
      );
    },
  },
  {
    name: 'thu-tu-la-bai',
    crop: { x: 4, y: 96, w: 682 },
    play: async (it) => {
      await open(it, round(['3♠ 4♣ 5♦ 6♥ 7♠ 8♣ 9♦ 10♥ J♠ Q♣ K♦ A♥ 2♥', 13, 13, 13]));
    },
  },
  {
    name: 'bo-bai',
    play: async (it) => {
      const game = round(['3♦ 4♠ 5♥ 6♣ 7♦ 9♠ 9♥ 10♣ 10♦ J♠ J♥ K♣ K♦', 11, 12, 13]);
      await open(it, game);
      await pick(it, game, '9♠ 9♥ 10♣ 10♦ J♠ J♥');
    },
  },
  {
    name: 'danh-bai',
    play: async (it) => {
      const game = round(['4♠ 6♦ 7♣ 7♥ 10♠ J♣ J♦ A♠ 2♦', 8, 7, 10], {
        plays: [
          [2, '5♠ 5♦'],
          [3, '8♠ 8♥'],
        ],
      });
      await open(it, game);
      await pick(it, game, 'J♣ J♦');
    },
  },
  {
    name: 'chat-heo',
    play: async (it) => {
      const game = round(['4♠ 6♠ 6♥ 7♣ 7♦ 8♠ 8♥ K♠', 6, 7, 5], {
        plays: [
          [2, 'A♣'],
          [3, '2♥'],
        ],
      });
      await open(it, game);
      await pick(it, game, '6♠ 6♥ 7♣ 7♦ 8♠ 8♥');
      const { width, height } = it.page.viewportSize();
      await it.page.mouse.click(width - 82, height - 39);
      await it.sleep(900);
    },
  },
  {
    name: 'bo-luot',
    play: async (it) => {
      await open(
        it,
        round(['4♠ 6♦ 7♣ 9♥ 10♠ J♣ Q♦ 2♠', 8, 7, 10], {
          plays: [
            [3, '5♠'],
            [0, '8♣'],
            [3, 'A♥'],
          ],
          more: { passed: [false, true, true, false] },
        }),
      );
    },
  },
  {
    name: 'di-truoc',
    play: async (it) => {
      const game = round(['3♠ 4♣ 5♦ 6♥ 8♠ 8♣ 9♦ 10♥ J♠ Q♣ Q♦ A♥ 2♠', 13, 13, 13], {
        more: { phase: 'deal', round: 1, trick: 0, points: [0, 0, 0, 0], lead: 0, mustPlay: 0 },
      });
      await open(it, game);
      await it.sleep(1900);
    },
  },
  {
    name: 'xep-hang',
    play: async (it) => {
      const game = round(['K♥', 0, '2♣ 7♥ 9♠', 0], {
        plays: [[2, '10♠']],
        more: { out: [1, 3], points: [5, 3, 1, 3] },
      });
      const push = await open(it, game);
      game.send('p0', 'play', { cards: cards('K♥') });
      push();
      await it.sleep(3500);
    },
  },
  {
    name: 'dong-ho',
    crop: { x: 0, y: 212, w: 470 },
    play: async (it) => {
      await open(
        it,
        round(['4♠ 6♦ 7♣ 9♥ 10♠ J♣ Q♦ 2♠', 8, 7, 10], {
          plays: [
            [2, '5♠'],
            [3, 'Q♥'],
          ],
        }),
      );
      await it.sleep(9000);
    },
  },
];
