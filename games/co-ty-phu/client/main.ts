/**
 * Cờ Tỷ Phú's client: plays each `match:state` push on the board one after another (the
 * computer's moves arrive at once; 2× under "Tốc độ" Nhanh), then shows the decision of the
 * newest view. Every `init` redraws everything from its view, and a Match already over is drawn
 * ended at once (one that ends while playing gets its fanfare). The Hub's Đồ họa level picks the
 * board's graphics. The only person at a table of computers may pause: what is playing ends, the
 * rest waits, and the server stops the clock and the computer.
 */
import {
  BRIDGE_RESET,
  BRIDGE_UNAVAILABLE,
  BridgeError,
  type BridgeSeat,
  type BridgeSettings,
  createGameBridge,
  createGuide,
} from '@xomdao/bridge';
import { BOARD } from '../server/game/board.js';
import { type CardId, cardOf } from '../server/game/cards.js';
import { stationRent } from '../server/game/economy.js';
import { CLOCK_MS, HOTEL, QUIZ_MS, type Sale, type View } from '../server/game/model.js';
import { TUNING } from '../server/game/tuning.js';
import { CardMoments } from './cardmoments.js';
import { CardShow } from './cardshow.js';
import {
  type Button,
  CHOOSE_SALE,
  decide,
  decider,
  freeSale,
  levelName,
  money,
  nextSale,
  type Panel,
  partLabel,
  partValue,
} from './decisions.js';
import { Hud } from './hud.js';
import { Moments } from './moments.js';
import { LOW_STRIKES, MonopolyShow, STRIKES } from './monopoly.js';
import { BUILD_LANDS, DIE_LANDS, PICK_UP, ROLL_MS } from './motion.js';
import { type Change, changes, grandeur, pace } from './present.js';
import { LETTERS } from './print.js';
import { BoardView, SEAT_COLORS } from './scene.js';
import { type Stage, showcase } from './showcase.js';
import { Sounds, ticks } from './sound.js';
import { Verdict } from './verdict.js';

/** How long the end of the Match shows before the Hub is told. */
const END_MS = 5000;
/** How soon a Match stopped without an end hands over to the Hub. */
const ABORT_MS = 400;

interface MatchPush {
  matchId: string;
  status: 'loading' | 'playing' | 'over';
  view?: View;
  timer?: { ms: number } | null;
}

/** How long the board waits for its lettering before it is printed in another. */
const LETTERS_MS = 1500;
await Promise.race([
  Promise.allSettled(
    [800, 900].map((weight) => document.fonts.load(`${weight} 20px ${LETTERS}`, 'Aắ')),
  ),
  new Promise((done) => setTimeout(done, LETTERS_MS)),
]);

const canvas = document.getElementById('view') as HTMLCanvasElement;
const board = new BoardView(canvas);
const hud = new Hud();
const cards = new CardShow();
const moments = new Moments();
const crowning = new MonopolyShow();
const verdict = new Verdict();
const cardMoments = new CardMoments();
const sounds = new Sounds();

let myId = '';
let me = -1;
let names: string[] = [];
/** Each seat's picture: the account's avatar id, `bot` for the computer. */
let avatars: (string | undefined)[] = [];
let matchId: string | null = null;
/** The view on screen. */
let shown: View | null = null;
/** Views still to play, oldest first. */
const queue: View[] = [];
let playing = false;
/** Bumped by every `init`: a play under way for an older one stops. */
let epoch = 0;
/** The decision clock of the last push, counted from when it arrived. */
let timer: { ms: number; at: number } | null = null;
/** The ms left on the clock when it was last drawn, for its ticks. */
let clockLeft = Infinity;
let panel: Panel | null = null;
/** What the player has picked to Sell during their Debt. */
let sale: Sale[] = [];
/** The Tile the player last tapped, whose deed is open: their own Lot offers a "Bán" button. */
let chosen: number | null = null;
let sending = false;
let endedAt: number | null = null;
let doneFor: string | null = null;
let doneTimer = 0;
let hidden = false;
/** The player may tap the dice to roll. */
let rolling = false;
const rollButton = document.getElementById('roll') as HTMLButtonElement;
const pauseButton = document.getElementById('pause') as HTMLButtonElement;
const halt = document.getElementById('halt') as HTMLElement;
/** The board draws less: the Hub's Đồ họa is low, or the player asked for fewer effects. */
let low = false;
let hubLow = false;

/** A switch the player keeps on this device; storage may be missing. */
const kept = (key: string) => {
  try {
    return localStorage.getItem(`co-ty-phu:${key}`) === '1';
  } catch {
    return false;
  }
};
const keep = (key: string, on: boolean) => {
  try {
    localStorage.setItem(`co-ty-phu:${key}`, on ? '1' : '0');
  } catch {}
};
/** Fewer effects: low graphics and no bulbs round the board. */
let calm = kept('calm');
/** Every move plays twice as fast. */
let quick = kept('quick');
const calmButton = document.getElementById('calm') as HTMLButtonElement;
const quickButton = document.getElementById('quick') as HTMLButtonElement;
/** Everyone else at the table is the computer. */
let solo = false;
/** Paused: the queued views wait and no decision shows. */
let held = false;
let release: (() => void) | null = null;

const isOver = (view: View) => view.bankrupt.length >= view.players.length - 1;

/** The Hub's graphics level and the player's preferences (`manifest.ts`). */
const applySettings = (settings: BridgeSettings) => {
  sounds.apply(settings);
  hubLow = settings.graphics === 'low';
  look();
  board.setFollowing(settings.preferences?.follow !== false);
};

/** The graphics and the tools' switches, from the Hub's level and the player's own. */
function look() {
  low = hubLow || calm;
  board.setGraphics(low ? 'low' : 'high');
  calmButton.setAttribute('aria-pressed', String(calm));
  quickButton.setAttribute('aria-pressed', String(quick));
}

calmButton.addEventListener('click', () => {
  calm = !calm;
  keep('calm', calm);
  look();
});
quickButton.addEventListener('click', () => {
  quick = !quick;
  keep('quick', quick);
  look();
});

const bridge = createGameBridge({
  onInit(init) {
    applySettings(init.settings);
    restart();
    myId = init.player.id;
    const seats: BridgeSeat[] = init.room.seats;
    names = seats.map((s) => s.name);
    avatars = seats.map((s) => (s.bot ? 'bot' : s.avatar));
    me = seats.findIndex((s) => s.id === myId);
    solo = seats.every((s) => s.bot || s.id === myId);
    matchId = null;
    timer = null;
    clearTimeout(doneTimer);
    doneFor = null;
    endedAt = null;
    hud.tile(null, null, names);
    const view = (init.match as View | null) ?? null;
    held = !!view?.paused;
    halt.hidden = !held;
    hud.seats(view ? names.slice(0, view.players.length) : names, avatars);
    present(view);
    joined = !!view;
    if (view) openMatch(view);
    if (view) startShowcase(view);
  },
  onMessage(event, data) {
    if (event !== 'match:state') return;
    const push = data as MatchPush;
    const fresh = push.matchId !== matchId;
    /** Under `?showcase`, the first push after `init` is taken for the Match `init` put on the board. */
    const known = SHOWCASE && fresh && matchId === null && joined;
    joined = false;
    if (fresh) {
      matchId = push.matchId;
      clearTimeout(doneTimer);
      doneFor = null;
      if (push.status !== 'over') endedAt = null;
      if (!known) {
        restart();
        opened = false;
      }
    }
    timer = push.timer ? { ms: push.timer.ms, at: Date.now() } : null;
    if (push.view) {
      if ((fresh && !known) || !shown || shown.players.length !== push.view.players.length) {
        hud.seats(names.slice(0, push.view.players.length), avatars);
        present(push.view);
        openMatch(push.view);
        if (startShowcase(push.view)) return;
      } else queue.push(push.view);
      play();
    }
    if (push.status === 'over') finish(push.matchId);
  },
  onSettings: applySettings,
  onVisibility(paused) {
    hidden = paused;
    board.pause(paused);
    sounds.setHidden(paused);
    if (paused) moments.land();
    document.documentElement.classList.toggle('paused', paused);
  },
});

/** Stops what is playing and drops the queued views: an `init` or a new Match redraws. */
function restart() {
  epoch++;
  held = false;
  halt.hidden = true;
  release?.();
  release = null;
  queue.length = 0;
  playing = false;
  sending = false;
  board.stop();
  sounds.stop();
  cards.hide();
  moments.clear();
  crowning.hide();
  verdict.hide();
  cardMoments.clear();
}

/** Redraws everything from `view` at once; `fanfare` when the Match just ended on screen. */
function present(view: View | null, fanfare = false) {
  shown = view;
  if (!view || isOver(view)) {
    panel = null;
    cards.hide();
    board.highlight([]);
  }
  if (!view || isOver(view)) idle();
  if (!view) {
    hud.over(null, names, me);
    return;
  }
  board.show(view);
  const exempt = view.players[me]?.effects.some((e) => e.id === 'exempt') ?? false;
  /** Lots that charge nothing: every Lot of a jailed owner, and all but mine while I am exempt. */
  const free = view.lots.flatMap((lot, tile) =>
    lot && (view.players[lot.owner]?.jailed || (exempt && lot.owner !== me)) ? [tile] : [],
  );
  board.rentFree(free);
  hud.players(view);
  if (isOver(view)) {
    endedAt ??= performance.now() - END_MS;
    hud.over(view, names, me, fanfare);
    if (fanfare) celebrate(view);
    return;
  }
  hud.over(null, names, me);
  ask(view);
}

/** Clears the decision on screen while moves play: its buttons, the roll and its line on the board. */
function idle() {
  board.selling([]);
  board.aim(null);
  hud.show([]);
  board.status(null);
  rolling = false;
  board.inviteRoll(false);
}

/**
 * Shows the decision of `view`. What it is about is printed on the board (who is deciding, for the
 * others); the player deciding gets its buttons, or the dice to tap and a blinking line for a roll.
 */
function ask(view: View) {
  if (view.phase !== 'debt' || view.debt?.from !== me) sale = [];
  board.rattle(false);
  panel = decide(view, me, names, sale);
  sending = false;
  if (held) {
    idle();
    cards.hide();
    board.highlight([]);
    return;
  }
  const mine = panel.buttons.some((b) => !b.disabled) || !!panel.pick;
  idle();
  if (view.phase === 'quiz' && view.quiz) {
    showQuiz(
      view,
      panel,
      mine
        ? (b) => {
            cards.busy(true);
            send(b.event, b.payload);
          }
        : null,
    );
  } else if (panel.card && mine && panel.buttons.length > 0) {
    cards.choose(panel.card, names[view.card?.seat ?? view.turn] ?? '', panel.buttons, (b) => {
      cards.busy(true);
      send(b.event, b.payload);
    });
  } else {
    cards.hide();
    const roll = mine ? panel.buttons.find((b) => b.event === 'roll' && !b.disabled) : undefined;
    rolling = !!roll;
    board.inviteRoll(rolling);
    board.status(
      roll
        ? { title: roll.label, sub: panel.title, tone: 'gold', blink: true }
        : { title: panel.title, ...(panel.text && { sub: panel.text }) },
    );
    const own = mine ? panel.buttons.filter((b) => b.event !== 'roll') : [];
    const selling = freeSale(view, me, chosen);
    hud.show(selling ? [...own, selling] : own);
  }
  const offered = chosen !== null && !panel.pick && freeSale(view, me, chosen);
  board.highlight(panel.pick?.tiles ?? (offered && chosen !== null ? [chosen] : []));
  if (mine && panel.pick?.event === CHOOSE_SALE)
    board.selling(
      panel.pick.tiles,
      sale.map((part) => ({
        tile: part.tile,
        label: partLabel(part),
        value: `+${money(partValue(view, part))}`,
      })),
    );
}

/**
 * The Lots a Card that counts Lots, houses or Hotels charges or pays for, drawn by `seat`: every
 * Lot of the drawer (Được mùa, Phí bảo trì), the drawer's Cities with their Levels (Du lịch, Sửa nhà), or the Hotels of whoever pays Thuế Khách sạn, who lost
 * cash between the view on the board and `after`. `null` for any other Card.
 */
function levied(id: CardId, seat: number, after: View) {
  const { action } = cardOf(TUNING, id);
  const sign = (n: number) => (n > 0 ? '+' : '−');
  if (action.kind === 'per-lot') {
    const tiles = after.lots.flatMap((lot, tile) =>
      lot?.owner === seat
        ? [{ tile, text: `${sign(action.amount)}${money(Math.abs(action.amount))}` }]
        : [],
    );
    return tiles.length > 0 ? { tiles, good: action.amount > 0 } : null;
  }
  if (action.kind === 'per-level') {
    const tiles = after.lots.flatMap((lot, tile) =>
      lot?.owner === seat && BOARD[tile]?.kind === 'city'
        ? [{ tile, text: `${sign(action.amount)}${money(Math.abs(action.amount) * lot.level)}` }]
        : [],
    );
    return tiles.length > 0 ? { tiles, good: action.amount > 0 } : null;
  }
  if (action.kind === 'hotel-tax') {
    const payer = after.players.findIndex(
      (p, s) =>
        p.cash < (shown?.players[s]?.cash ?? p.cash) &&
        after.lots.some((l) => l?.owner === s && l.level >= HOTEL),
    );
    if (payer < 0) return null;
    const tiles = after.lots.flatMap((lot, tile) =>
      lot?.owner === payer && lot.level >= HOTEL
        ? [{ tile, text: `−${money(action.amount)}` }]
        : [],
    );
    return { tiles, good: false };
  }
  return null;
}

/** The winner's token in a beam of light, and confetti over everything. */
function celebrate(view: View) {
  const winner = view.players.findIndex((p) => !p.bankrupt);
  if (winner < 0 || hidden) return;
  board.victory(winner);
  sounds.play('victory');
  moments.confetti([SEAT_COLORS[winner] ?? '#e8c04a', '#f6d77a', '#fff2c2', '#e6b422'], 1, low);
}

/** Plays the queued views one after another, faster while more are waiting. */
async function play() {
  if (playing) return;
  playing = true;
  const mine = epoch;
  while (queue.length > 0 && mine === epoch) {
    if (held) await new Promise<void>((go) => (release = go));
    if (mine !== epoch) break;
    const next = queue.shift() as View;
    const before = shown;
    if (!before) {
      present(next);
      continue;
    }
    idle();
    board.highlight([]);
    await animate(
      next,
      changes(before, next),
      pace(next, queue.length) * (quick ? 0.5 : 1),
      () => mine === epoch,
    );
    if (mine !== epoch) break;
    const ended = isOver(next) && endedAt === null;
    if (ended) endedAt = performance.now();
    present(next, ended);
  }
  if (mine === epoch) playing = false;
}

/** `?showcase` on the page plays the moments a Match seldom reaches first (`showcase.ts`). */
const SHOWCASE = new URLSearchParams(location.search).has('showcase');

let showcased = false;
/** The opening has played for the Match on the board. */
let opened = false;

/** The camera comes down to a Match nobody has moved in yet, once. */
function openMatch(view: View) {
  if (opened || view.rolls > 0 || isOver(view)) return;
  opened = true;
  board.intro();
}

/** `init` put a Match on the board that no push has named yet. */
let joined = false;

/** Starts the showcase on `view` once per page with `?showcase`, holding the moves that arrive meanwhile. */
function startShowcase(view: View) {
  if (!SHOWCASE || showcased || isOver(view)) return false;
  showcased = true;
  const mine = epoch;
  playing = true;
  const stage: Stage = {
    board,
    sounds,
    hud,
    moments,
    cardMoments,
    verdict,
    names,
    low,
    wait,
    animate,
    rollBeats,
    present,
  };
  void showcase(view, () => mine === epoch, stage).then(() => {
    if (mine === epoch) playing = false;
    play();
  });
  return true;
}

const wait = (ms: number) => new Promise((done) => setTimeout(done, hidden ? 0 : ms));

/**
 * Plays `steps`, what changed on the way to `after`; `pace` below 1 hurries it. Stops once
 * `live` says a redraw took over.
 */
async function animate(after: View, steps: Change[], pace: number, live: () => boolean) {
  const ms = (n: number) => Math.round(n * pace);
  /** The pace of the HTML moments: 0 while the tab is hidden skips them. */
  const show = hidden ? 0 : pace;
  board.setPace(pace);
  /** Every Lot that changed builds at once, from the first Lot step on. */
  let building: Promise<unknown> | null = null;
  /** Per seat, the cash a payment already counted on its card. */
  const counted: number[] = [];
  /** Xuất phát's pay counts on `seat`'s card `at` ms from now, before a tax or rent after it. */
  const payStart = (seat: number, at: number) => {
    counted[seat] = (counted[seat] ?? 0) + TUNING.startBonus;
    void wait(at).then(() => {
      if (live()) hud.delta(seat, TUNING.startBonus, ms(600));
    });
  };
  for (const step of steps) {
    if (!live()) return;
    switch (step.kind) {
      case 'dice':
        rollBeats(2, ms);
        if (step.dice.length === 1) {
          sounds.play('horn', { at: ms(PICKED_UP + 90) });
          sounds.play('slam', { at: ms(PICKED_UP + 495), gain: 0.8 });
        }
        await board.roll(step.dice, ms(ROLL_MS));
        break;
      case 'walk':
        for (let k = 1; k <= step.steps; k++) sounds.play('step', { at: k * ms(170) });
        if (step.from + step.steps >= BOARD.length) {
          const at = (BOARD.length - step.from) * ms(170);
          sounds.play('coins', { at });
          payStart(step.seat, at);
        }
        await board.walk(step.seat, step.from, step.steps, ms(170), TUNING.startBonus);
        break;
      case 'doubles':
        if (step.jail) {
          sounds.play('wrong', { gain: 0.7 });
          board.say('ĐÔI... ĐI TÙ!', { sub: names[step.seat], tone: 'bad', big: true, ms: 1800 });
          await wait(ms(1300));
        } else {
          sounds.play('coins', { gain: 0.5 });
          board.say('ĐÔI! THÊM LƯỢT!', {
            sub: names[step.seat],
            tone: 'gold',
            big: true,
            ms: 1800,
          });
          await wait(ms(500));
        }
        break;
      case 'release':
        board.say(`${names[step.seat] ?? ''} ra tù`);
        sounds.play('release');
        await board.release(step.seat, ms(650));
        break;
      case 'jump':
        if (step.how === 'jail' && show > 0) {
          board.follow(null);
          sounds.play('guilty', { rate: 1 / show });
          await verdict.play(names[step.seat] ?? '', show, low);
          if (!live()) return;
        }
        if (step.how === 'jail') board.say(`${names[step.seat] ?? ''} vào tù`, { tone: 'bad' });
        if (step.how === 'flight') {
          sounds.play('plane', { rate: 1 / pace });
          sounds.play('slam', { at: ms(1400), gain: 0.7 });
        } else if (step.how === 'jail') sounds.play('jail', { at: ms(560 + 504 * BOUNCE_LAND) });
        else sounds.play('step', { at: ms(560) });
        if (step.how === 'flight' && step.to === 0) {
          sounds.play('coins', { at: ms(1400) });
          payStart(step.seat, ms(1400));
        }
        await board.jump(
          step.seat,
          step.to,
          ms(step.how === 'flight' ? 1400 : 560),
          step.how,
          step.how === 'flight' ? TUNING.startBonus : 0,
        );
        break;
      case 'card': {
        board.follow(null);
        const speed = hidden ? 0 : pace;
        if (!low) sounds.play('card-slide', { at: 260 * speed });
        sounds.play('card', { at: low ? 0 : 1230 * speed });
        await cards.draw(step.id, names[step.seat] ?? '', speed, low);
        const choosing =
          after.phase === 'card' &&
          after.card?.seat === me &&
          decide(after, me, names).buttons.length > 0;
        if (!choosing && live()) await cards.hold(Math.round(1800 * speed));
        if (!live()) return;
        const { action } = cardOf(TUNING, step.id);
        if (action.kind === 'cash-share' && action.share < 0) {
          sounds.play('crow');
          cardMoments.crow(show);
        }
        if (action.kind === 'effect' && action.effect === 'sick') {
          sounds.play('wrong', { gain: 0.7 });
          await cardMoments.sick(show);
        }
        if (action.kind === 'jail-free') {
          sounds.play('stamp', { at: 900 * show });
          await cardMoments.ticket(names[step.seat] ?? '', show);
        }
        if (!live()) return;
        const levy = levied(step.id, step.seat, after);
        if (levy && action.kind === 'per-lot' && !levy.good) {
          sounds.play('hammer', { at: ms(160), gain: 0.9 });
          await board.knock(levy.tiles);
          await wait(ms(400));
        } else if (levy) {
          sounds.play(levy.good ? 'coins' : 'crumble', { gain: 0.8 });
          board.levy(levy.tiles, levy.good);
          await wait(ms(1300));
        }
        if (action.kind === 'cash-share' && action.share > 0 && show > 0) {
          const gain =
            (after.players[step.seat]?.cash ?? 0) - (shown?.players[step.seat]?.cash ?? 0);
          if (gain > 0) {
            sounds.play('coins', { at: ms(300) });
            const from = board.vault();
            await wait(ms(450));
            await moments.shower(from, hud.card(step.seat), grandeur(gain), show, low, () =>
              sounds.play('coin', { gain: 0.5 }),
            );
          }
        }
        break;
      }
      case 'lot':
      case 'festival':
      case 'blackout':
        if (!building) {
          board.showLots(after);
          building = Promise.all(
            steps.map((s) => s.kind === 'lot' && board.build(s.tile, s.before, s.after, ms(800))),
          );
          for (const s of steps) if (s.kind === 'lot') lotSounds(s, ms);
        }
        if (step.kind === 'lot') announceLot(step);
        if (step.kind === 'festival' && step.tile !== null)
          board.say('Lễ hội', { sub: BOARD[step.tile]?.name, tone: 'gold' });
        if (step.kind === 'blackout' && step.tile !== null)
          board.say('Mất điện', { sub: BOARD[step.tile]?.name, tone: 'bad' });
        await wait(ms(420));
        break;
      case 'fullset':
        await building;
        if (!live()) return;
        fullSetBeats(step.tiles.length, ms);
        board.say('Đủ bộ màu!', {
          sub: `${names[step.seat] ?? ''} · thuê ×${TUNING.fullSet}`,
          tone: 'gold',
          big: true,
          ms: 2200,
        });
        await board.fullSet(step.tiles, step.seat, ms(1400));
        break;
      case 'monopoly': {
        await building;
        if (!live()) return;
        board.follow(null);
        const title = step.of === 'station' ? 'Ông hoàng vận tải!' : 'Con cưng Nhà nước!';
        const sub = `${names[step.seat] ?? ''} · ${
          step.of === 'station'
            ? `mỗi bến thu ${money(stationRent(TUNING, step.tiles.length))}`
            : `thu xúc xắc ×${TUNING.utilityRent[1]}`
        }`;
        if (show > 0 && step.of === 'station') sounds.play('convoy', { rate: 1 / show });
        if (show > 0 && step.of === 'utility') {
          sounds.play('rain', { rate: 1 / show });
          for (const at of low ? LOW_STRIKES : STRIKES) sounds.play('thunder', { at: at * show });
        }
        await crowning.play(step.of, title, sub, SEAT_COLORS[step.seat] ?? '#e8c04a', show, low);
        if (!live()) return;
        fullSetBeats(step.tiles.length, ms);
        board.say(title, {
          sub,
          tone: 'gold',
          big: true,
          ms: 2800,
        });
        if (!hidden)
          moments.confetti(
            [SEAT_COLORS[step.seat] ?? '#e8c04a', '#f6d77a', '#fff2c2'],
            pace,
            low,
            60,
          );
        board.shake(0.08, 500);
        await board.fullSet(step.tiles, step.seat, ms(2000), true);
        break;
      }
      case 'quiz':
        if (after.quiz) await revealQuiz(after, step.right, ms, show, live);
        break;
      case 'pay': {
        const grand = grandeur(step.amount);
        await building;
        if (!live()) return;
        board.follow(null);
        if (grand >= 2) board.shake(grand >= 3 ? 0.18 : 0.08, grand >= 3 ? 900 : 500);
        const { from, to, amount } = step;
        /** What the owner's Thần tài added to the rent: it shows at the Thần tài, not on the bill. */
        const lucky =
          step.why === 'rent' &&
          to !== null &&
          !!shown?.players[to]?.effects.some((e) => e.id === 'lucky');
        const extra = lucky ? amount - Math.round(amount / TUNING.luckyRent) : 0;
        const bill = {
          title: billTitle(step, after),
          from: names[step.from] ?? '',
          to: to === null ? 'Ngân hàng' : (names[to] ?? ''),
          amount: amount - extra,
          ...(extra > 0 && { note: `Thần tài thu thêm ${money(extra)}` }),
        };
        await moments.pay(
          hud.card(from),
          to === null ? undefined : hud.card(to),
          bill,
          grand,
          show,
          {
            low,
            payer: from === me,
            onPaid: () => sounds.play('stamp'),
            onCoin: () => sounds.play('coin', { gain: 0.55, rate: 0.9 + Math.random() * 0.35 }),
            onFly: (flight) => {
              hud.delta(from, -amount, flight);
              counted[from] = (counted[from] ?? 0) - amount;
              if (to === null) return;
              hud.delta(to, amount - extra, flight);
              counted[to] = (counted[to] ?? 0) + amount;
            },
          },
        );
        if (extra > 0 && to !== null && live()) {
          sounds.play('coins');
          board.luck(to, extra);
          hud.delta(to, extra, ms(700));
          await wait(ms(900));
        }
        break;
      }
      case 'short': {
        const name = BOARD[step.tile]?.name ?? '';
        const title = {
          buy: `Không đủ tiền mua ${name}`,
          upgrade: `Không đủ tiền nâng ${name}`,
          fly: 'Không đủ tiền bay',
        }[step.what];
        sounds.play('wrong', { gain: 0.5 });
        board.say(title, {
          sub: `${step.seat === me ? 'Bạn' : (names[step.seat] ?? '')} cần ${money(step.need)} · có ${money(step.have)}`,
          tone: 'bad',
          ms: 2200,
        });
        await wait(ms(1100));
        break;
      }
      case 'sale':
        await building;
        if (!live()) return;
        sounds.play('coins');
        hud.delta(step.seat, step.amount, ms(600));
        counted[step.seat] = (counted[step.seat] ?? 0) + step.amount;
        await wait(ms(800));
        break;
      case 'tax': {
        await building;
        if (!live()) return;
        const name = BOARD[step.tile]?.name ?? 'Thuế';
        const note = taxNote(step);
        const announce = () => board.say(name, { sub: note, tone: 'bad', ms: 2600 });
        if (!step.paid) {
          announce();
          break;
        }
        const { seat, amount } = step;
        board.follow(null);
        await moments.pay(
          hud.card(seat),
          undefined,
          { title: name, note, from: names[seat] ?? '', to: 'Ngân hàng', amount },
          grandeur(amount),
          show,
          {
            low,
            payer: seat === me,
            onPaid: () => sounds.play('stamp'),
            onCoin: () => sounds.play('coin', { gain: 0.55, rate: 0.9 + Math.random() * 0.35 }),
            onFly: (flight) => {
              hud.delta(seat, -amount, flight);
              counted[seat] = (counted[seat] ?? 0) - amount;
            },
          },
        );
        announce();
        break;
      }
      case 'cash': {
        const rest = step.delta - (counted[step.seat] ?? 0);
        if (rest !== 0) {
          sounds.play('coins');
          hud.delta(step.seat, rest, ms(600));
        }
        break;
      }
      case 'bankrupt':
        await building;
        if (!live()) return;
        board.showLots(after);
        hud.broke(step.seat);
        sounds.play('bankrupt');
        sounds.play('slam', { at: ms(257), gain: 0.8 });
        for (let k = 0; k < step.lots.length; k++)
          sounds.play('crumble', { at: ms(700 + k * 300), gain: 0.8 });
        board.say('Phá sản!', { sub: names[step.seat], tone: 'bad', big: true, ms: 2400 });
        await board.fall(step.seat, step.lots, ms(2000));
        await wait(ms(400));
        break;
    }
  }
  await building;
  board.follow(null);
  if (steps.some((s) => s.kind === 'cash')) await wait(ms(500));
}

/** Where in a bounce-out (`scene.ts`) a falling thing first lands. */
const BOUNCE_LAND = 1 / 2.75;

/** How long the dice take to be picked up before they fly (ms). */
const PICKED_UP = ROLL_MS * PICK_UP;

/** The dice's clacks, on `roll`'s landing and its two smaller bounces; the second die just after. */
function rollBeats(dice: number, ms: (n: number) => number) {
  const beats = DIE_LANDS.map((k, n) => ({ at: PICKED_UP + ROLL_MS * k, gain: 0.5 ** n }));
  for (const { at, gain } of beats)
    for (let d = 0; d < dice; d++)
      sounds.play('dice-hit', {
        at: ms(at) + d * 28,
        gain: gain * (d ? 0.8 : 1),
        rate: 1 + d * 0.12,
      });
}

/**
 * A Lot's sounds as `board.build` plays it: bought, Taken over (yanked up, slammed down), a new
 * Hotel, each house rising, or houses sold or the Lot given back sinking.
 */
function lotSounds(step: Extract<Change, { kind: 'lot' }>, ms: (n: number) => number) {
  const { before: was, after: now } = step;
  if (!now || (was && was.owner === now.owner && now.level < was.level)) sounds.play('sell');
  else if (!was) sounds.play('buy');
  else if (was.owner !== now.owner) {
    sounds.play('takeover');
    sounds.play('slam', { at: ms(752) });
  } else if (now.level >= HOTEL && was.level < HOTEL) {
    sounds.play('hotel');
    sounds.play('slam', { at: ms(1200 * BUILD_LANDS), gain: 0.7 });
  } else
    for (let k = 0; k < now.level - was.level; k++)
      sounds.play('build', { at: ms(144 * k + 800 * BUILD_LANDS) });
}

/** A rising chime as each of a Full set's `tiles` Tiles lights, then its gold sparkle. */
function fullSetBeats(tiles: number, ms: (n: number) => number) {
  const steps = [1, 1.26, 1.5, 2];
  for (let k = 0; k < tiles; k++)
    sounds.play('chime', { at: ms(252 * k), rate: steps[k % steps.length] });
  sounds.play('fullset', { at: ms(252 * (tiles - 1) + 630) });
}

/** Prints what happened to a Lot in the middle of the board; a Takeover or a new Hotel big. */
function announceLot(step: Extract<Change, { kind: 'lot' }>) {
  const name = BOARD[step.tile]?.name ?? '';
  const who = (seat: number) => names[seat] ?? '';
  const { before: was, after: now } = step;
  if (!now) board.say(was ? `${who(was.owner)} bán ${name}` : `${name} về ngân hàng`);
  else if (!was) board.say(`${who(now.owner)} mua ${name}`);
  else if (was.owner !== now.owner)
    board.say('Mua lại!', {
      sub: `${who(now.owner)} lấy ${name} của ${who(was.owner)}`,
      tone: 'bad',
      big: true,
      ms: 2400,
    });
  else if (now.level >= HOTEL && was.level < HOTEL)
    board.say('Khách sạn!', {
      sub: `${who(now.owner)} · ${name}`,
      tone: 'gold',
      big: true,
      ms: 2400,
    });
  else if (now.level > was.level) board.say(`${name} lên ${levelName(now.level)}`);
  else board.say(`${who(now.owner)} bán bớt nhà ở ${name}`);
}

/** How a Thuế was worked out: its rate of the cash on landing, raised to its minimum. */
function taxNote({ base, rate, min, amount }: Extract<Change, { kind: 'tax' }>) {
  const share = `${Math.round(rate * 100)}% × ${money(base)} = ${money(Math.floor(rate * Math.max(0, base)))}`;
  return amount > Math.floor(rate * Math.max(0, base))
    ? `${share}, thấp hơn mức tối thiểu → ${money(min)}`
    : share;
}

/** What a bill is for: the rent or Takeover of a Lot, the Card drawn, or a Debt. */
function billTitle(step: Extract<Change, { kind: 'pay' }>, after: View) {
  const lot = step.tile === null ? '' : (BOARD[step.tile]?.name ?? '');
  if (step.why === 'rent') return `Tiền thuê · ${lot}`;
  if (step.why === 'takeover') return `Mua lại · ${lot}`;
  if (step.why === 'card' && after.card) return cardOf(TUNING, after.card.id).name;
  return 'Trả nợ';
}

/**
 * The Quiz's answer: the Quiz's Card shows with the pick pulsing, then the right answer lights up
 * (the pick shakes when wrong); the Card goes and the result is printed on the board.
 */
async function revealQuiz(
  after: View,
  right: boolean,
  ms: (n: number) => number,
  pace: number,
  live: () => boolean,
) {
  const quiz = after.quiz;
  if (!quiz) return;
  const asked = decide({ ...after, phase: 'quiz', turn: quiz.seat }, me, names);
  showQuiz(after, asked, null);
  cards.quizWait(quiz.picked);
  await wait(ms(quiz.picked === null ? 500 : 1100));
  if (!live()) return;
  cards.quizResult(quiz.answer ?? 0, quiz.picked);
  sounds.play(right ? 'right' : 'wrong');
  await wait(ms(1100));
  if (!live()) return;
  cards.hide();
  const won = TUNING.quiz.safe * TUNING.quiz.times;
  const answer = asked.buttons[quiz.answer ?? 0]?.label ?? '';
  if (right) {
    board.say('Đúng rồi!', { sub: `+${money(won)}`, tone: 'good', big: true, ms: 2000 });
    board.cheer();
    moments.confetti(['#58b368', '#f6d77a', '#fff2c2'], pace, low, 45);
  } else
    board.say(quiz.picked === null ? 'Hết giờ!' : 'Sai mất rồi', {
      sub: `Đáp án: ${answer}`,
      tone: 'bad',
      big: true,
      ms: 2000,
    });
  await wait(ms(1800));
}

/** The Quiz of `view` on its Card, `panel`'s answers round it; `onPick` for the player answering. */
function showQuiz(view: View, panel: Panel, onPick: ((b: Button) => void) | null) {
  const quiz = view.quiz;
  if (!quiz) return;
  const deck = view.card ? cardOf(TUNING, view.card.id).deck : 'chance';
  cards.quiz(deck, names[quiz.seat] ?? '', quiz.text, panel.buttons, onPick);
}

/** The Match is over: once its end has shown, tells the Hub, once per Match. */
function finish(id: string) {
  if (doneFor === id) return;
  doneFor = id;
  const check = () => {
    if (doneFor !== id) return;
    if (playing || queue.length > 0) {
      doneTimer = window.setTimeout(check, 200);
      return;
    }
    const left = endedAt === null ? ABORT_MS : endedAt + END_MS - performance.now();
    doneTimer = window.setTimeout(() => bridge.done(), Math.max(0, left));
  };
  check();
}

/** Sends a move; the panel waits for the next view, or shows the refusal. */
function send(event: string, payload?: Record<string, unknown>) {
  if (sending) return;
  sending = true;
  hud.busy(true);
  rolling = false;
  board.inviteRoll(false);
  board.highlight([]);
  if (event === 'roll') {
    board.status(null);
    board.rattle(true);
  }
  bridge.send(event, payload ?? {}).catch((error: unknown) => {
    sending = false;
    if (shown && queue.length === 0 && !playing) ask(shown);
    const refusal = error instanceof BridgeError ? error.code : '';
    if (refusal && refusal !== BRIDGE_RESET && refusal !== BRIDGE_UNAVAILABLE) hud.refuse(refusal);
  });
}

/** Shows the pause, or takes it away and plays on. */
function hold(on: boolean) {
  held = on;
  halt.hidden = !on;
  if (on) return;
  release?.();
  release = null;
  if (shown && !playing && queue.length === 0 && !isOver(shown)) ask(shown);
}

pauseButton.addEventListener('click', () => {
  hold(true);
  if (shown && !playing) ask(shown);
  bridge.send('pause', {}).catch((error: unknown) => {
    hold(false);
    if (error instanceof BridgeError) hud.refuse(error.code);
  });
});
(document.getElementById('resume') as HTMLButtonElement).addEventListener('click', () => {
  hold(false);
  bridge.send('resume', {}).catch(() => {});
});

hud.onButton = (button: Button) => {
  if (button.event === 'sell') {
    chosen = null;
    hud.tile(null, null, names);
  }
  send(button.event, button.payload);
};
rollButton.addEventListener('click', () => {
  if (rolling && !playing) send('roll');
});

canvas.addEventListener('pointermove', (event) => {
  if (event.pointerType !== 'mouse') return;
  const pick = panel?.pick;
  if (pick?.event !== 'fly' || sending || playing) {
    board.aim(null);
    canvas.style.cursor = '';
    return;
  }
  const rect = canvas.getBoundingClientRect();
  const tile = board.tileAt(event.clientX - rect.left, event.clientY - rect.top);
  board.aim(tile !== null && pick.tiles.includes(tile) ? tile : null);
  canvas.style.cursor = tile !== null && pick.tiles.includes(tile) ? 'pointer' : '';
});
canvas.addEventListener('pointerleave', () => board.aim(null));

canvas.addEventListener('pointerdown', (event) => {
  const rect = canvas.getBoundingClientRect();
  const tile = board.tileAt(event.clientX - rect.left, event.clientY - rect.top);
  const pick = panel?.pick;
  if (tile !== null && pick && !sending && !playing && pick.tiles.includes(tile)) {
    hud.tile(null, null, names);
    chosen = null;
    if (pick.event === CHOOSE_SALE && shown) {
      sale = nextSale(shown, sale, tile);
      sounds.play('coin', { gain: 0.6 });
      ask(shown);
      return;
    }
    send(pick.event, pick.payload(tile));
    return;
  }
  hud.tile(shown, tile, names);
  const was = chosen;
  chosen = tile;
  const offers = (at: number | null) => !!shown && !!freeSale(shown, me, at);
  if (shown && !playing && !sending && !held && (offers(tile) || offers(was))) ask(shown);
});

/** How often the turn clock is drawn again (ms): each time repaints the rings round the cards. */
const CLOCK_EVERY = 50;
let clockedAt = 0;

/** The turn clock, from the last push's timer. */
function clock(now = 0) {
  requestAnimationFrame(clock);
  if (
    now - clockedAt < CLOCK_EVERY &&
    rollButton.hidden === (!rolling || playing || sending || held)
  )
    return;
  clockedAt = now;
  rollButton.hidden = !rolling || playing || sending || held;
  pauseButton.hidden = !solo || held || !shown || isOver(shown);
  if (!rollButton.hidden) {
    const r = board.diceRect();
    Object.assign(rollButton.style, {
      left: `${r.left}px`,
      top: `${r.top}px`,
      width: `${r.width}px`,
      height: `${r.height}px`,
    });
  }
  if (!timer || !shown || isOver(shown) || playing || held) {
    clockLeft = Infinity;
    hud.timer(null, -1);
    cards.timer(null);
    return;
  }
  const ms = Math.max(0, timer.ms - (Date.now() - timer.at));
  const full = shown.phase === 'quiz' ? QUIZ_MS : CLOCK_MS[shown.speed];
  const left = Math.min(1, ms / Math.min(full, timer.ms));
  if (decider(shown) === me && ticks(clockLeft, ms)) sounds.play('tick');
  clockLeft = ms;
  hud.timer(left, decider(shown));
  cards.timer(shown.phase === 'quiz' || shown.phase === 'card' ? left : null);
}
clock();

new ResizeObserver(() => board.resize(window.innerWidth, window.innerHeight)).observe(
  document.body,
);
board.resize(window.innerWidth, window.innerHeight);
void board.warm.then(() => bridge.ready());

const settled = () => !!shown && !playing && !sending && !held && !isOver(shown);
const buying = () => settled() && !!panel?.buttons.some((b) => b.event === 'buy');
createGuide({
  id: 'co-ty-phu',
  steps: [
    {
      text: 'Chạm xúc xắc để gieo và đi.',
      at: '#roll',
      when: () => settled() && !rollButton.hidden,
      done: () => sending || (playing && !!shown && shown.rolls > 0 && shown.turn === me),
    },
    {
      text: 'Mua đất để thu tiền khi người khác dừng ở đó.',
      at: '#panel-buttons',
      when: buying,
      change: () => sending,
    },
    {
      text: 'Chạm một ô trên bàn để xem giá và tiền thuê. Người cuối cùng còn tiền là thắng.',
      when: () => settled(),
    },
  ],
});
