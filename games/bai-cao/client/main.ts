/**
 * Bài Cào's client: plays the Hub's pushes one after another on the Three.js table. The player
 * bets with the chips laid where their hand will be, peels each face-down card up by its corner
 * (or taps it) to look at it alone, and turns them over for everyone with "Lật bài"; then every
 * hand is weighed against the dealer's in turn and the chips change hands.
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
import {
  type Card,
  handName,
  handOf,
  isFace,
  pointsOf,
  RANKS,
  rankOf,
} from '../server/game/cards.js';
import { BETS, TIMES, type View } from '../server/game/model.js';
import type { Demo } from './demo.js';
import { platePlace } from './layout.js';
import { PEEL_FULL } from './motion.js';
import { TableView } from './scene.js';
import { Sounds } from './sound.js';

const TOAST_MS = 2200;
const END_MS = 3800;

interface MatchPush {
  matchId: string;
  status: 'loading' | 'playing' | 'over';
  view?: View;
}

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = byId<HTMLCanvasElement>('view');
const platesEl = byId('plates');
const handsEl = byId('hands');
const roundEl = byId('round');
const partEl = byId('part');
const clockEl = byId('clock');
const leftEl = byId('left');
const ringEl = document.getElementById('ring') as unknown as SVGCircleElement;
const betsEl = byId('bets');
const revealBtn = byId<HTMLButtonElement>('reveal');
const bannerEl = byId('banner');
const toastEl = byId('toast');

// The cards are painted with this font, so it must be there first (or be given up on).
await Promise.race([
  Promise.all([
    document.fonts.load('900 20px "Be Vietnam Pro"', 'AK10'),
    document.fonts.load('900 20px "Be Vietnam Pro"', 'Á'),
  ]).catch(() => {}),
  new Promise((done) => window.setTimeout(done, 1500)),
]);

const table = new TableView(canvas);
const sounds = new Sounds();

let me = '';
let mySeat = -1;
let seats: BridgeSeat[] = [];
let matchId: string | null = null;
let status: MatchPush['status'] = 'loading';
let doneFor: string | null = null;
let doneTimer = 0;
let busy = false;
/** The table is dealing or counting: the player can't act. */
let staging = false;
/** The part of the round the player has already acted in, so a button never comes back. */
let acted = '';
let shown: View | null = null;
/** The points on the plates, which change as the chips arrive. */
let points: number[] = [];
/** Which hands lie open for everyone to read. */
let open: boolean[] = [];
/** Which of the player's own cards they have looked at this round. */
let peeked = [false, false, false];
/** The player has already been cheered for this hand, when they looked at it alone. */
let praised = false;
let phaseStart = performance.now();
let offline: Demo | null = null;
/** Goes up with each `init`, so what was being played before it stops. */
let era = 0;
const queue: { push: MatchPush; at: number }[] = [];

const receive = (push: MatchPush) => {
  queue.push({ push, at: performance.now() });
  void pump();
};

const applySettings = (settings: BridgeSettings) => {
  sounds.apply(settings);
  table.setGraphics(settings.graphics === 'low');
  layoutPlates();
};

const bridge = createGameBridge({
  onInit(init) {
    applySettings(init.settings);
    era++;
    me = init.player.id;
    seats = init.room.seats;
    matchId = null;
    queue.length = 0;
    staging = false;
    clearTimeout(doneTimer);
    bannerEl.classList.remove('shown');
    const v = (init.match as View | null) ?? null;
    status = v ? (v.phase === 'over' ? 'over' : 'playing') : 'loading';
    if (v) setup(v, performance.now());
    refresh();
  },
  onMessage(event, data) {
    if (event === 'match:state') receive(data as MatchPush);
  },
  onSettings: applySettings,
  onVisibility(paused) {
    sounds.setHidden(paused);
    table.pause(paused);
    document.documentElement.classList.toggle('paused', paused);
  },
});

/** Where a seat is heard from, left (-1) to right. */
const panOf = (seat: number) =>
  seat < 0 ? 0 : (table.handScreen(seat).x / Math.max(1, window.innerWidth)) * 1.2 - 0.6;

let dealt = 0;
table.cue = (name, seat) => {
  const pan = panOf(seat);
  if (name === 'deal') sounds.play('deal', { pan, rate: 0.94 + (dealt++ % 5) * 0.035, gain: 0.8 });
  else if (name === 'flip') sounds.play('flip', { pan, rate: 0.95 + Math.random() * 0.12 });
  else if (name === 'chip')
    sounds.play('chip', { pan, rate: 0.92 + Math.random() * 0.2, gain: 0.55 });
  else if (name === 'slide') sounds.play('slide', { pan, gain: 0.7 });
  else if (name === 'shuffle') sounds.play('shuffle', { gain: 0.7 });
  else sounds.play('pay', { pan, gain: 0.8 });
};

const nameOf = (seat: number) => seats[seat]?.name ?? `Ghế ${seat + 1}`;
const playerSeat = () => seats.findIndex((s) => s.id === me);
const counted = (v: View) => v.phase === 'showdown' || v.phase === 'over';
const partOf = (v: View) => `${matchId} ${v.round} ${v.phase}`;

/** Draws a view at once, with no animation. */
function setup(v: View, at: number) {
  mySeat = playerSeat();
  points = [...v.points];
  open = v.hands.map((_, s) => counted(v) || v.revealed[s] === true);
  peeked = Array(3).fill(!!open[mySeat]);
  acted = '';
  praised = peeked.every(Boolean);
  table.setSeats(v.points.length, mySeat);
  table.setDealer(v.dealer);
  for (const [s, b] of v.bets.entries()) table.setBet(s, counted(v) ? 0 : (b ?? 0));
  table.setHands(
    v.hands.map((hand) => hand ?? [null, null, null]),
    v.hands.map((_, s) => Array(3).fill(!!open[s])),
  );
  shown = v;
  phaseStart = at;
  for (const el of handsEl.children) el.querySelector('.delta')?.classList.remove('shown');
}

/** Plays queued pushes one after another. */
async function pump() {
  if (busy) return;
  busy = true;
  try {
    while (queue.length) {
      const { push, at } = queue.shift() as (typeof queue)[number];
      const v = push.view;
      const fresh = push.matchId !== matchId;
      // A Match still loading has no view: it is set up from the first push that has one.
      if (v) matchId = push.matchId;
      status = push.status;
      const now = era;
      if (fresh) {
        clearTimeout(doneTimer);
        bannerEl.classList.remove('shown');
        if (v) {
          setup(v, at);
          if (v.step === 0) banner(`Ván 1/${v.rounds}`, dealerLine(v));
        }
      } else if (v && shown) {
        await play(shown, v, at);
        if (now !== era) continue;
        shown = v;
      }
      staging = false;
      if (push.status === 'over') finish(push);
      refresh();
    }
  } finally {
    busy = false;
    staging = false;
    refresh();
  }
}

const dealerLine = (v: View) =>
  v.dealer === mySeat ? 'Bạn làm cái' : `${nameOf(v.dealer)} làm cái`;

/** Plays the change from `a` to `b`. */
async function play(a: View, b: View, at: number) {
  const now = era;
  if (b.phase !== a.phase) {
    phaseStart = at;
    staging = b.phase !== 'bet';
  }
  if (a.phase === 'bet')
    for (const [s, bet] of b.bets.entries())
      if (bet !== null && a.bets[s] === null) table.setBet(s, bet, true);
  if (a.phase === 'bet' && b.phase === 'reveal') {
    peeked = [false, false, false];
    praised = false;
    shown = b;
    refresh();
    // The last bet lands before the cards come.
    await wait(260);
    const seatCount = b.points.length;
    await table.deal(Array.from({ length: seatCount }, (_, i) => (b.dealer + 1 + i) % seatCount));
    if (now !== era) return;
    const mine = b.hands[mySeat];
    if (mine) table.know(mySeat, mine);
    if (mySeat >= 0) table.tempt();
  }
  if (b.phase === 'reveal') {
    const turned = b.revealed.flatMap((r, s) => (r && !a.revealed[s] ? [s] : []));
    await Promise.all(turned.map((s, i) => show(b, s, i * 200)));
  }
  if (b.phase === 'showdown' && a.phase !== 'showdown') await showdown(b);
  if (b.phase === 'bet' && a.phase !== 'bet') {
    peeked = [false, false, false];
    open = open.map(() => false);
    points = [...b.points];
    for (const plate of plates) plate.points.className = 'points';
    table.gather();
    table.setDealer(b.dealer, true);
    shown = b;
    refresh();
    banner(`Ván ${b.round}/${b.rounds}`, dealerLine(b));
  }
  if (b.phase === 'over' && a.phase !== 'over') end(b);
}

/** Turns a seat's hand over for everyone, then says what it is worth. */
async function show(v: View, seat: number, delay = 0) {
  if (open[seat]) return;
  const now = era;
  await wait(delay);
  if (seat === mySeat) peeked = [true, true, true];
  const cards = v.hands[seat] ?? [];
  await table.flip(seat, cards, [0, 1, 2]);
  if (now !== era) return;
  open[seat] = true;
  updateWorth(v);
  if (seat !== mySeat || !praised) praise(seat, cards);
  if (seat === mySeat) praised = true;
}

/** Sparks and a chime for a hand of nine or Ba Tây; a dull note for a bù. */
function praise(seat: number, cards: readonly Card[]) {
  if (cards.length !== 3) return;
  const hand = handOf(cards);
  const pan = panOf(seat);
  if (hand.tay) {
    sounds.play('tay', { pan });
    table.sparkle(seat, 1.6);
    table.knock();
  } else if (hand.points === 9) {
    sounds.play('nine', { pan, gain: 0.8 });
    table.sparkle(seat, 0.8);
  } else if (hand.points === 0 && seat === mySeat) sounds.play('bu', { pan, gain: 0.8 });
}

/** The count: hands still down are turned over, then each player's is weighed against the
 * dealer's in turn, and their chips go to whoever won. */
async function showdown(v: View) {
  const now = era;
  shown = v;
  refresh();
  const late = v.hands.map((_, s) => s).filter((s) => !open[s]);
  await Promise.all(late.map((s, i) => show(v, s, i * 220)));
  await wait(late.length ? 420 : 260);
  if (now !== era) return;
  const n = v.points.length;
  const results = v.results ?? [];
  const jobs: Promise<void>[] = [];
  for (let i = 1; i < n; i++) {
    const seat = (v.dealer + i) % n;
    const delta = results.find((r) => r.seat === seat)?.delta ?? 0;
    const won = delta > 0;
    const winner = handOf(v.hands[won ? seat : v.dealer] ?? []);
    await table.weigh([won ? seat : v.dealer], [won ? v.dealer : seat]);
    if (now !== era) return;
    float(seat, delta);
    if (seat === mySeat) cheer(delta);
    jobs.push(
      table.pay(seat, v.dealer, won, winner.tay ? 2 : 1).then(() => {
        if (now !== era) return;
        points[seat] = (points[seat] ?? 0) + delta;
        points[v.dealer] = (points[v.dealer] ?? 0) - delta;
        bump(seat, delta);
        bump(v.dealer, -delta);
      }),
    );
    await wait(won ? 820 : 560);
  }
  await Promise.all(jobs);
  if (now !== era) return;
  points = [...v.points];
  updatePlates(v);
  const total = results.find((r) => r.seat === v.dealer)?.delta ?? 0;
  float(v.dealer, total);
  if (v.dealer === mySeat) cheer(total);
  await table.weigh(total > 0 ? [v.dealer] : [], total < 0 ? [v.dealer] : []);
  await wait(300);
}

/** How the player hears what they won or lost this round. */
function cheer(delta: number) {
  if (!delta) return;
  sounds.play(delta > 0 ? 'win' : 'lose', { gain: 0.7 });
  if (delta > 0) table.sparkle(mySeat, 0.9);
}

/** The Match is over: places by points. */
function end(v: View) {
  for (const plate of plates) plate.points.className = 'points';
  const best = Math.max(...v.points);
  const top = v.points.map((p, s) => (p === best ? s : -1)).filter((s) => s >= 0);
  const won = top.includes(mySeat);
  if (mySeat >= 0) {
    banner(
      won ? 'Thắng!' : `Hạng ${placeOf(v, mySeat)}`,
      `${fmt(v.points[mySeat] ?? 0)} điểm`,
      END_MS,
      won ? 'won' : 'lost',
    );
    sounds.play(won ? 'win' : 'lose');
  } else banner(`${top.map(nameOf).join(', ')} thắng`, `${fmt(best)} điểm`, END_MS, 'won');
  void table.weigh(
    top,
    v.points.map((_, s) => s).filter((s) => !top.includes(s)),
  );
  if (won || mySeat < 0) void table.petals();
}

const PLACES = ['Nhất', 'Nhì', 'Ba', 'Tư'];
const placeOf = (v: View, seat: number) =>
  1 + v.points.filter((p) => p > (v.points[seat] ?? 0)).length;

/** Tells the Hub once the end has shown, once per Match. */
function finish(push: MatchPush) {
  if (doneFor === push.matchId) return;
  doneFor = push.matchId;
  clearTimeout(doneTimer);
  doneTimer = window.setTimeout(() => bridge.done(), END_MS);
}

const fmt = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

interface Plate {
  el: HTMLElement;
  img: HTMLImageElement;
  initial: HTMLElement;
  name: HTMLElement;
  points: HTMLElement;
  mark: HTMLElement;
}
const plates: Plate[] = [];
const worths: { el: HTMLElement; nut: HTMLElement; delta: HTMLElement }[] = [];

function addSeat() {
  const el = document.createElement('section');
  el.className = 'plate';
  el.innerHTML =
    '<span class="avatar"><span class="initial"></span><span class="pic"><img alt="" draggable="false" hidden /></span><span class="mark" hidden></span></span><span class="info"><span class="name"></span><span class="points"></span></span>';
  const at = <T extends Element>(q: string) => el.querySelector(q) as T;
  const img = at<HTMLImageElement>('img');
  img.addEventListener('load', () => {
    img.hidden = false;
  });
  img.addEventListener('error', () => {
    img.hidden = true;
  });
  platesEl.append(el);
  plates.push({
    el,
    img,
    initial: at('.initial'),
    name: at('.name'),
    points: at('.points'),
    mark: at('.mark'),
  });
  const worth = document.createElement('div');
  worth.className = 'worth';
  worth.innerHTML =
    '<span class="nut" hidden></span><span class="delta" aria-hidden="true"></span>';
  handsEl.append(worth);
  worths.push({
    el: worth,
    nut: worth.querySelector('.nut') as HTMLElement,
    delta: worth.querySelector('.delta') as HTMLElement,
  });
}

/** Fills the seat plates: name, points, who deals and who the table waits for. */
function updatePlates(v: View) {
  while (plates.length < v.points.length) addSeat();
  for (const [s, plate] of plates.entries()) {
    const { el, img, initial, name, mark } = plate;
    el.hidden = (worths[s] as { el: HTMLElement }).el.hidden = s >= v.points.length;
    if (el.hidden) continue;
    const seat = seats[s];
    el.classList.toggle('me', s === mySeat);
    worths[s]?.el.classList.toggle('me', s === mySeat);
    el.classList.toggle('dealer', s === v.dealer && v.phase !== 'over');
    name.textContent = nameOf(s);
    plate.points.textContent = `${fmt(points[s] ?? 0)} điểm`;
    mark.textContent = v.phase === 'over' ? (PLACES[placeOf(v, s) - 1] ?? '') : 'Cái';
    mark.hidden = v.phase !== 'over' && s !== v.dealer;
    const waiting =
      !staging &&
      ((v.phase === 'bet' && s !== v.dealer && v.bets[s] === null) ||
        (v.phase === 'reveal' && !v.revealed[s]));
    el.classList.toggle('waiting', waiting && status === 'playing');
    initial.textContent = (seat?.name[0] ?? '?').toUpperCase();
    const picture = seat?.bot ? 'bot' : seat?.avatar;
    const src = picture ? `/avatars/${encodeURIComponent(picture)}.webp` : '';
    if (img.dataset.src !== src) {
      img.dataset.src = src;
      img.hidden = true;
      img.classList.toggle('bot', picture === 'bot');
      if (src) img.src = src;
      else img.removeAttribute('src');
    }
  }
  updateWorth(v);
  layoutPlates();
}

/** Says under each hand what it is worth: the open ones, and what the player has seen of theirs. */
function updateWorth(v: View) {
  for (const [s, { nut }] of worths.entries()) {
    const cards = v.hands[s];
    let text = '';
    let look = '';
    if (cards?.length === 3 && (open[s] || (s === mySeat && peeked.every(Boolean)))) {
      const hand = handOf(cards);
      text = handName(hand);
      look = hand.tay ? 'tay' : hand.points === 9 ? 'good' : hand.points === 0 ? 'bu' : '';
    } else if (s === mySeat && cards?.length === 3 && peeked.some(Boolean)) {
      const seen = cards.filter((_, i) => peeked[i]);
      text = `${
        seen.every(isFace)
          ? seen.map((c) => RANKS[rankOf(c)]).join(' + ')
          : seen.reduce((sum, c) => sum + pointsOf(c), 0) % 10
      } + ?`;
      look = 'part';
    }
    if (nut.textContent === text) continue;
    nut.textContent = text;
    nut.hidden = !text;
    nut.className = 'nut';
    void nut.offsetWidth;
    nut.className = `nut pop ${look}`;
  }
}

/** Restarts a one-shot CSS animation. */
function replay(el: HTMLElement, name: string) {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
}

/** What a seat won or lost, springing up over its hand. */
function float(seat: number, delta: number) {
  const el = worths[seat]?.delta;
  if (!el || !delta) return;
  el.textContent = fmt(delta);
  el.className = `delta ${delta > 0 ? 'up' : 'down'}`;
  replay(el, 'shown');
}

/** A seat's points change as the chips reach it. */
function bump(seat: number, delta: number) {
  const el = plates[seat]?.points;
  if (!el) return;
  el.textContent = `${fmt(points[seat] ?? 0)} điểm`;
  el.className = `points ${delta > 0 ? 'up' : 'down'}`;
  replay(el, 'bump');
}

/** Puts each plate beside its seat's hand, what it is worth under it, and the player's buttons
 * where their thumbs are. */
function layoutPlates() {
  if (!shown) return;
  const window_ = { w: window.innerWidth, h: window.innerHeight };
  for (let s = 0; s < shown.points.length; s++) {
    const el = plates[s]?.el;
    const worth = worths[s]?.el;
    if (!el || !worth) continue;
    const { side, tall } = table.spotOf(s);
    const box = table.handBox(s);
    worth.style.transform = `translate(${(box.left + box.right) / 2}px, ${box.bottom - 2}px)`;
    const height = box.bottom - box.top;
    const delta = worth.lastElementChild as HTMLElement;
    // Clear of the cards: over the hand, or beside the one under the status line.
    delta.style.top = `${side === 'far' ? -height * 0.36 : -height + 8}px`;
    delta.style.left = side === 'far' ? `${(box.right - box.left) / 2 + 34}px` : '0';
    if (s === mySeat) {
      el.style.transform = '';
      continue;
    }
    const at = platePlace(side, tall, box, { w: el.offsetWidth, h: el.offsetHeight }, window_);
    el.style.transform = `translate(${at.x}px, ${at.y}px)`;
  }
  const seat = Math.max(0, mySeat);
  const { tall } = table.spotOf(seat);
  const mine = table.handBox(seat);
  betsEl.style.left = `${(mine.left + mine.right) / 2}px`;
  betsEl.style.top = `${(mine.top + mine.bottom) / 2}px`;
  // Hidden, the button has no size of its own yet.
  const button = { w: revealBtn.offsetWidth || 142, h: revealBtn.offsetHeight || 54 };
  const place = tall
    ? { x: mine.right - button.w, y: Math.min(window_.h - button.h - 16, mine.bottom + 26) }
    : {
        x: Math.min(mine.right + 20, window_.w - button.w - 12),
        y: (mine.top + mine.bottom - button.h) / 2,
      };
  revealBtn.style.left = `${place.x}px`;
  revealBtn.style.top = `${place.y}px`;
}

/** The status line, the bet chips, the reveal button and the glow on cards not looked at yet. */
function refresh() {
  const v = shown;
  if (!v) return;
  updatePlates(v);
  const live = status === 'playing' && mySeat >= 0 && !staging && acted !== partOf(v);
  const canBet = live && v.phase === 'bet' && v.dealer !== mySeat && v.bets[mySeat] === null;
  const canReveal = live && v.phase === 'reveal' && !v.revealed[mySeat];
  betsEl.hidden = !canBet;
  revealBtn.hidden = !canReveal;
  if (canReveal) layoutPlates();
  table.setGlow(canReveal ? [0, 1, 2].filter((i) => !peeked[i]) : []);
  roundEl.textContent = `Ván ${v.round}/${v.rounds}`;
  partEl.textContent =
    v.phase === 'bet'
      ? 'Đặt cược'
      : v.phase === 'reveal'
        ? staging
          ? 'Chia bài'
          : 'Xem bài'
        : v.phase === 'showdown'
          ? 'So bài'
          : 'Kết thúc';
}

/** Counts down the current part's time. */
function tick() {
  const v = shown;
  const limit = v && (v.phase === 'bet' || v.phase === 'reveal') ? TIMES[v.phase] : 0;
  clockEl.hidden = !limit || status !== 'playing';
  if (!clockEl.hidden) {
    const ms = Math.max(0, limit - (performance.now() - phaseStart));
    const left = String(Math.ceil(ms / 1000));
    ringEl.style.strokeDashoffset = String(100 - Math.round((ms / limit) * 100));
    if (leftEl.textContent !== left) {
      leftEl.textContent = left;
      const mine = !betsEl.hidden || !revealBtn.hidden;
      const urgent = ms <= 5000 && ms > 0;
      clockEl.classList.toggle('urgent', urgent && mine);
      if (urgent && mine) sounds.play('tick');
    }
  }
  window.setTimeout(tick, 200);
}

let toastTimer = 0;
function say(message: string) {
  toastEl.textContent = message;
  toastEl.classList.add('shown');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('shown'), TOAST_MS);
}

let bannerTimer = 0;
function banner(title: string, detail: string, ms = 1300, look = '') {
  const small = document.createElement('small');
  small.textContent = detail;
  bannerEl.replaceChildren(title, small);
  bannerEl.className = `banner shown ${look}`;
  clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => bannerEl.classList.remove('shown'), ms);
}

const wait = (ms: number) =>
  document.hidden ? Promise.resolve() : new Promise<void>((done) => window.setTimeout(done, ms));

/** Sends an event; a refusal shows, unless the Hub explains it itself, and is taken back. */
async function send(event: string, payload: object, undo: () => void) {
  if (!shown) return;
  acted = partOf(shown);
  refresh();
  try {
    await (offline ? offline.send(event, payload) : bridge.send(event, payload));
  } catch (error) {
    const code = error instanceof BridgeError ? error.code : '';
    if (code === BRIDGE_RESET) return;
    if (code && code !== BRIDGE_UNAVAILABLE) say(code);
    acted = '';
    undo();
    refresh();
  }
}

for (const amount of BETS) {
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.className = `chip v${amount}`;
  chip.textContent = String(amount);
  chip.setAttribute('aria-label', `Cược ${amount}`);
  chip.addEventListener('click', () => {
    if (betsEl.hidden) return;
    const { round } = shown as View;
    table.setBet(mySeat, amount, true);
    void send('bet', { amount }, () => {
      if (shown?.round === round && shown.phase === 'bet' && shown.bets[mySeat] === null)
        table.setBet(mySeat, 0);
    });
  });
  betsEl.append(chip);
}

/** The player looks at some of their cards, for their own eyes. */
async function look(which: number[]) {
  const v = shown;
  const cards = v?.hands[mySeat];
  if (!v || !cards) return;
  const fresh = which.filter((i) => !peeked[i]);
  if (!fresh.length) return;
  for (const i of fresh) peeked[i] = true;
  refresh();
  if (!peeked.every(Boolean)) {
    await table.flip(mySeat, cards, fresh);
    return;
  }
  praised = true;
  await table.flip(mySeat, cards, fresh);
  if (shown?.round === v.round) praise(mySeat, cards);
}

revealBtn.addEventListener('click', () => {
  if (revealBtn.hidden || !shown) return;
  void look([0, 1, 2]);
  void send('reveal', {}, () => {});
});

let drag: { index: number; id: number; x: number; y: number; pull: number } | null = null;

/** Which of the player's cards is under the pointer and still to be looked at (-1: none). */
function hidden(event: PointerEvent) {
  const v = shown;
  if (v?.phase !== 'reveal' || staging || v.revealed[mySeat] || status !== 'playing') return -1;
  const i = table.cardAt(event.clientX, event.clientY);
  return i >= 0 && !peeked[i] ? i : -1;
}

canvas.addEventListener('pointerdown', (event) => {
  const index = hidden(event);
  if (index < 0 || drag) return;
  drag = { index, id: event.pointerId, x: event.clientX, y: event.clientY, pull: 0 };
  canvas.setPointerCapture(event.pointerId);
  canvas.className = 'grabbing';
});

canvas.addEventListener('pointermove', (event) => {
  if (!drag) {
    const index = event.pointerType === 'mouse' ? hidden(event) : -1;
    canvas.className = index >= 0 ? 'grab' : '';
    table.hover(index);
    return;
  }
  if (event.pointerId !== drag.id || peeked[drag.index]) return;
  const pull = table.pullOf(drag, { x: event.clientX, y: event.clientY });
  if (!drag.pull) {
    if (pull < 0.1) return;
    sounds.play('peel', { pan: panOf(mySeat), gain: 0.7 });
  }
  drag.pull = Math.max(0.01, pull);
  if (pull >= PEEL_FULL) letGo(true);
  else table.peel(drag.index, pull);
});

/** Ends a peel: the card turns over, or springs back. */
function letGo(turn: boolean) {
  if (!drag) return;
  const { index } = drag;
  drag = null;
  canvas.className = '';
  table.hover(-1);
  if (turn && !peeked[index] && shown?.phase === 'reveal') {
    table.release(-1);
    void look([index]);
  } else table.release(index);
}

canvas.addEventListener('pointerup', (event) => {
  if (event.pointerId === drag?.id) letGo(!drag.pull || drag.pull > PEEL_FULL * 0.72);
});
canvas.addEventListener('pointercancel', (event) => {
  if (event.pointerId === drag?.id) letGo(false);
});
canvas.addEventListener('pointerleave', () => {
  if (!drag) table.hover(-1);
});

function layout() {
  table.resize(window.innerWidth, window.innerHeight);
  layoutPlates();
}

/** `?splash`: a staged round at its count, for the Hub's art. */
function stage() {
  document.body.classList.add('splash');
  table.splash = true;
  table.resize(window.innerWidth, window.innerHeight);
  table.setSeats(4, 0);
  table.setDealer(2);
  const card = (rank: number, suit: number) => rank * 4 + suit;
  const hands = [
    [card(10, 2), card(11, 3), card(12, 1)],
    [card(8, 0), card(0, 2), card(4, 1)],
    [card(6, 3), card(9, 0), card(1, 1)],
    [card(3, 2), card(11, 0), card(5, 3)],
  ];
  table.setHands(
    hands,
    hands.map((_, s) => Array(3).fill(s !== 2)),
  );
  table.setBet(0, 20);
  table.setBet(1, 10);
  table.setBet(3, 20);
  void table.weigh([0]);
  window.setTimeout(() => {
    table.draw();
    document.body.setAttribute('data-ready', '');
  }, 800);
}

const query = new URLSearchParams(location.search);
if (query.has('splash')) stage();
else {
  window.addEventListener('resize', layout);
  layout();
  tick();
  if (query.has('demo')) {
    const { demo } = await import('./demo.js');
    offline = demo(query, receive);
    seats = offline.seats;
    me = seats[0]?.id ?? '';
    table.setGraphics(query.has('low'));
  } else bridge.ready();
}

/** Where things are on screen, for browser tests. */
(window as unknown as { baiCao: object }).baiCao = {
  handScreen: (seat: number) => table.handScreen(seat),
};

/** The player's cards in the window. */
const handBox = () => {
  const { left, right, top, bottom } = table.handBox(Math.max(0, mySeat));
  return { x: left, y: top, w: right - left, h: bottom - top };
};
createGuide({
  id: 'bai-cao',
  steps: [
    { text: 'Chạm một đồng để cược.', at: '#bets', change: () => betsEl.hidden },
    {
      text: 'Kéo góc lá bài để nặn, hoặc chạm để mở luôn.',
      at: handBox,
      when: () => !revealBtn.hidden && !drag,
      done: () => peeked.every(Boolean),
    },
    {
      text: 'Bấm Lật bài để so với nhà cái. Nhiều nút hơn thì ăn điểm.',
      at: '#reveal',
      change: () => revealBtn.hidden,
    },
  ],
});
