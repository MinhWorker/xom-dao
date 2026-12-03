/**
 * Bài Cào's client: plays the Hub's pushes one after another on the Three.js table. The player
 * bets with the chips at the bottom, taps their face-down cards to peek at them one by one and
 * turns them over for everyone with "Lật bài"; the count pays the chips across the table.
 */
import {
  BRIDGE_RESET,
  BRIDGE_UNAVAILABLE,
  BridgeError,
  type BridgeSeat,
  type BridgeSettings,
  createGameBridge,
} from '@xomdao/bridge';
import { type Card, handName, handOf } from '../server/game/cards.js';
import { BETS, TIMES, type View } from '../server/game/model.js';
import { TableView } from './scene.js';
import { Sounds } from './sound.js';

const TOAST_MS = 2200;
const END_MS = 3600;

interface MatchPush {
  matchId: string;
  status: 'loading' | 'playing' | 'over';
  view?: View;
  result?: { seats: { player: string; place: number }[] };
}

const canvas = document.getElementById('view') as HTMLCanvasElement;
const platesEl = document.getElementById('plates') as HTMLElement;
const statusEl = document.getElementById('status') as HTMLElement;
const clockEl = document.getElementById('clock') as HTMLElement;
const betsEl = document.getElementById('bets') as HTMLElement;
const revealBtn = document.getElementById('reveal') as HTMLButtonElement;
const hintEl = document.getElementById('hint') as HTMLElement;
const bannerEl = document.getElementById('banner') as HTMLElement;
const toastEl = document.getElementById('toast') as HTMLElement;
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
let sending = false;
let shown: View | null = null;
/** Which of the player's own cards they have peeked at this round. */
let peeked = [false, false, false];
let phaseStart = performance.now();
const queue: MatchPush[] = [];

const applySettings = (settings: BridgeSettings) => {
  sounds.apply(settings);
  table.setGraphics(settings.graphics === 'low');
};

const bridge = createGameBridge({
  onInit(init) {
    applySettings(init.settings);
    me = init.player.id;
    seats = init.room.seats;
    matchId = null;
    queue.length = 0;
    clearTimeout(doneTimer);
    bannerEl.classList.remove('shown');
    const v = (init.match as View | null) ?? null;
    status = v ? (v.phase === 'over' ? 'over' : 'playing') : 'loading';
    if (v) setup(v);
    refresh();
  },
  onMessage(event, data) {
    if (event !== 'match:state') return;
    queue.push(data as MatchPush);
    void pump();
  },
  onSettings: applySettings,
  onVisibility(paused) {
    sounds.setHidden(paused);
    table.pause(paused);
    document.documentElement.classList.toggle('paused', paused);
  },
});

const nameOf = (seat: number) => seats[seat]?.name ?? `Ghế ${seat + 1}`;
const playerSeat = () => seats.findIndex((s) => s.id === me);

/** What each seat's cards look like on screen for `v`, and which are face up. */
function handsOf(v: View) {
  const up = v.hands.map((hand, s) =>
    (hand ?? []).map(
      (_, i) =>
        v.revealed[s] === true ||
        v.phase === 'showdown' ||
        v.phase === 'over' ||
        (s === mySeat && !!peeked[i]),
    ),
  );
  const cards = v.hands.map((hand, s) =>
    hand === null
      ? [null, null, null]
      : hand.map((c, i) => (up[s]?.[i] ? c : s === mySeat ? c : null)),
  );
  return { cards, up };
}

/** Draws a view at once, with no animation. */
function setup(v: View) {
  mySeat = playerSeat();
  peeked = [false, false, false];
  if (v.revealed[mySeat]) peeked = [true, true, true];
  table.setSeats(v.points.length, mySeat);
  table.setDealer(v.dealer);
  for (const [s, b] of v.bets.entries())
    table.setBet(s, v.phase === 'bet' || v.phase === 'reveal' ? (b ?? 0) : 0);
  const { cards, up } = handsOf(v);
  table.setHands(cards, up);
  shown = v;
  phaseStart = performance.now();
  layoutPlates();
}

/** Plays queued pushes one after another. */
async function pump() {
  if (busy) return;
  busy = true;
  refresh();
  try {
    while (queue.length) {
      const push = queue.shift() as MatchPush;
      const fresh = push.matchId !== matchId;
      matchId = push.matchId;
      status = push.status;
      const v = push.view;
      if (fresh) {
        clearTimeout(doneTimer);
        bannerEl.classList.remove('shown');
        if (v) {
          setup(v);
          if (v.step === 0) banner(`Ván 1/${v.rounds}`, dealerLine(v), 1500);
        }
      } else if (v && shown) {
        await play(shown, v);
        shown = v;
      }
      if (push.status === 'over') finish(push);
      refresh();
    }
  } finally {
    busy = false;
    refresh();
  }
}

const dealerLine = (v: View) =>
  v.dealer === mySeat ? 'Bạn làm cái' : `${nameOf(v.dealer)} làm cái`;

/** Plays the change from `a` to `b`. */
async function play(a: View, b: View) {
  if (b.phase !== a.phase) phaseStart = performance.now();
  for (const [s, bet] of b.bets.entries()) {
    if (bet !== null && a.bets[s] === null && b.phase === 'bet') {
      table.setBet(s, bet, true);
      sounds.play('chip');
    }
  }
  if (a.phase === 'bet' && b.phase === 'reveal') {
    for (const [s, bet] of b.bets.entries()) {
      if (bet !== null && a.bets[s] === null) {
        table.setBet(s, bet, true);
        sounds.play('chip');
      }
    }
    peeked = [false, false, false];
    const order = b.points.map((_, i) => (b.dealer + 1 + i) % b.points.length);
    await table.deal(order, () => sounds.play('deal'));
    const { cards, up } = handsOf(b);
    table.setHands(cards, up);
  }
  if (b.phase === 'reveal') {
    for (const [s, r] of b.revealed.entries()) {
      if (r && !a.revealed[s]) {
        sounds.play('flip');
        if (s === mySeat) peeked = [true, true, true];
        await table.flip(s, b.hands[s] ?? [], [0, 1, 2]);
      }
    }
  }
  if (b.phase === 'showdown' && a.phase !== 'showdown') {
    const late = b.hands
      .map((_, s) => s)
      .filter((s) => !a.revealed[s] && !(s === mySeat && peeked.every(Boolean)));
    for (const s of late) {
      sounds.play('flip');
      await table.flip(s, b.hands[s] ?? [], [0, 1, 2]);
    }
    if (mySeat >= 0) peeked = [true, true, true];
    await showdown(b);
  }
  if (b.phase === 'bet' && a.phase !== 'bet') {
    peeked = [false, false, false];
    table.setHands(
      b.hands.map(() => []),
      [],
    );
    table.setDealer(b.dealer);
    banner(`Ván ${b.round}/${b.rounds}`, dealerLine(b), 1500);
  }
  if (b.phase === 'over' && a.phase !== 'over') end(b);
}

/** The count: each result shows over its seat, and the chips go to whoever won. */
async function showdown(v: View) {
  shown = v;
  updatePlates(v);
  const results = v.results ?? [];
  const tay = v.hands.some((h) => h && handOf(h).tay);
  if (tay) sounds.play('tay');
  await wait(700);
  const moves = results
    .filter((r) => r.seat !== v.dealer)
    .map((r) => ({ from: r.seat, to: r.delta > 0 ? r.seat : v.dealer }));
  sounds.play('pay');
  for (const r of results) float(r.seat, r.delta);
  await table.pay(moves);
  const mine = results.find((r) => r.seat === mySeat);
  if (mine && mine.delta !== 0) sounds.play(mine.delta > 0 ? 'win' : 'lose', 100);
  await wait(900);
}

/** The Match is over: places by points. */
function end(v: View) {
  const best = Math.max(...v.points);
  const top = v.points.map((p, s) => (p === best ? s : -1)).filter((s) => s >= 0);
  if (mySeat >= 0) {
    const won = top.includes(mySeat);
    const place = 1 + v.points.filter((p) => p > (v.points[mySeat] ?? 0)).length;
    banner(won ? 'Thắng!' : `Hạng ${place}`, `${fmt(v.points[mySeat] ?? 0)} điểm`, END_MS);
    sounds.play(won ? 'win' : 'lose');
  } else banner(`${top.map(nameOf).join(', ')} thắng`, `${fmt(best)} điểm`, END_MS);
}

/** Tells the Hub once the end has shown, once per Match. */
function finish(push: MatchPush) {
  if (doneFor === push.matchId) return;
  doneFor = push.matchId;
  clearTimeout(doneTimer);
  doneTimer = window.setTimeout(() => bridge.done(), END_MS);
}

const fmt = (n: number) => (n > 0 ? `+${n}` : String(n));

const plates: HTMLElement[] = [];

/** Fills the seat plates: name, points, the dealer's mark, the bet and the hand's name. */
function updatePlates(v: View) {
  while (plates.length < v.points.length) {
    const el = document.createElement('section');
    el.className = 'plate';
    el.innerHTML =
      '<span class="avatar"><span class="initial"></span><img alt="" draggable="false" hidden /></span><span class="info"><span class="name"></span><span class="points"></span></span><span class="foot"><span class="tag"></span><span class="hand"></span></span><span class="delta"></span>';
    const img = el.querySelector('img') as HTMLImageElement;
    img.addEventListener('load', () => {
      img.hidden = false;
    });
    img.addEventListener('error', () => {
      img.hidden = true;
    });
    platesEl.append(el);
    plates.push(el);
  }
  for (const [i, el] of plates.entries()) el.hidden = i >= v.points.length;
  for (let s = 0; s < v.points.length; s++) {
    const el = plates[s] as HTMLElement;
    const seat = seats[s];
    el.classList.toggle('me', s === mySeat);
    el.classList.toggle('dealer', s === v.dealer);
    (el.querySelector('.name') as HTMLElement).textContent = seat?.name ?? `Ghế ${s + 1}`;
    (el.querySelector('.points') as HTMLElement).textContent = `${fmt(v.points[s] ?? 0)} điểm`;
    const tag = el.querySelector('.tag') as HTMLElement;
    const bet = v.bets[s];
    tag.textContent =
      s === v.dealer ? 'Cái' : bet !== null && bet !== undefined ? `Cược ${bet}` : '';
    tag.hidden = !tag.textContent;
    const hand = v.hands[s];
    const visible =
      hand &&
      hand.length === 3 &&
      (v.revealed[s] ||
        v.phase === 'showdown' ||
        v.phase === 'over' ||
        (s === mySeat && peeked.every(Boolean)));
    const handEl = el.querySelector('.hand') as HTMLElement;
    handEl.textContent = visible ? handName(handOf(hand as Card[])) : '';
    handEl.hidden = !handEl.textContent;
    handEl.classList.toggle('tay', !!visible && handOf(hand as Card[]).tay);
    const waiting =
      (v.phase === 'bet' && s !== v.dealer && bet === null) ||
      (v.phase === 'reveal' && !v.revealed[s]);
    el.classList.toggle('waiting', waiting);
    (el.querySelector('.initial') as HTMLElement).textContent = (
      seat?.name[0] ?? '?'
    ).toUpperCase();
    const img = el.querySelector('img') as HTMLImageElement;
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
  layoutPlates();
}

/** A result floating up over a seat's plate. */
function float(seat: number, delta: number) {
  const el = plates[seat]?.querySelector('.delta') as HTMLElement | undefined;
  if (!el) return;
  el.textContent = fmt(delta);
  el.className = `delta ${delta > 0 ? 'up' : delta < 0 ? 'down' : ''}`;
  void el.offsetWidth;
  el.classList.add('shown');
}

/** Puts each plate beside its seat's cards, out of their way and inside the window. */
function layoutPlates() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const top = 46;
  for (const [s, el] of plates.entries()) {
    if (el.hidden || s === mySeat) {
      el.style.left = '';
      el.style.top = '';
      continue;
    }
    const pw = el.offsetWidth;
    const ph = el.offsetHeight;
    const box = table.handBox(s);
    const mid = { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
    let x: number;
    let y: number;
    if (mid.y < h * 0.3) {
      x = box.left - pw - 10;
      y = mid.y - ph / 2;
    } else if (mid.x < w / 2) {
      x = box.left - pw - 10;
      y = mid.y - ph / 2;
      if (x < 8) {
        x = 8;
        y = box.top - ph - 8 < top ? box.bottom + 8 : box.top - ph - 8;
      }
    } else {
      x = box.right + 10;
      y = mid.y - ph / 2;
      if (x + pw > w - 8) {
        x = w - pw - 8;
        y = box.top - ph - 8 < top ? box.bottom + 8 : box.top - ph - 8;
      }
    }
    x = Math.min(w - pw - 8, Math.max(8, x));
    y = Math.min(h - ph - 8, Math.max(top, y));
    if (x + pw > w - 56 && y < 56) y = 56;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
  }
}

/** The status line, the bet chips, the reveal button and the glow on unpeeked cards. */
function refresh() {
  const v = shown;
  if (v) updatePlates(v);
  const live = status === 'playing' && !!v && mySeat >= 0 && !busy && !sending && !queue.length;
  const canBet = live && v?.phase === 'bet' && v.dealer !== mySeat && v.bets[mySeat] === null;
  const canReveal = live && v?.phase === 'reveal' && !v.revealed[mySeat];
  betsEl.hidden = !canBet;
  revealBtn.hidden = !canReveal;
  table.setGlow(canReveal ? [0, 1, 2].filter((i) => !peeked[i]) : []);
  hintEl.hidden = !(canReveal && peeked.some((p) => !p));
  if (!v) {
    statusEl.textContent = '';
    return;
  }
  const part =
    v.phase === 'bet'
      ? v.dealer === mySeat
        ? 'Chờ mọi người đặt cược'
        : 'Đặt cược'
      : v.phase === 'reveal'
        ? 'Xem và lật bài'
        : v.phase === 'showdown'
          ? 'So bài'
          : 'Kết thúc';
  statusEl.textContent = `Ván ${v.round}/${v.rounds} · ${part}`;
}

/** Counts down the current part's time. */
function tick() {
  const v = shown;
  const limit = v && (v.phase === 'bet' || v.phase === 'reveal') ? TIMES[v.phase] : 0;
  if (!limit || status !== 'playing') {
    clockEl.hidden = true;
  } else {
    const left = Math.max(0, Math.ceil((limit - (performance.now() - phaseStart)) / 1000));
    clockEl.hidden = false;
    if (clockEl.textContent !== String(left)) {
      clockEl.textContent = String(left);
      const mine =
        (v?.phase === 'bet' && !betsEl.hidden) || (v?.phase === 'reveal' && !revealBtn.hidden);
      clockEl.classList.toggle('urgent', left <= 5);
      if (left <= 5 && left > 0 && mine) sounds.play('tick');
    }
  }
  window.setTimeout(tick, 250);
}

let toastTimer = 0;
function say(message: string) {
  toastEl.textContent = message;
  toastEl.classList.add('shown');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('shown'), TOAST_MS);
}

let bannerTimer = 0;
function banner(title: string, detail = '', ms = 1400) {
  bannerEl.replaceChildren(title);
  if (detail) {
    const small = document.createElement('small');
    small.textContent = detail;
    bannerEl.append(small);
  }
  bannerEl.classList.add('shown');
  clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => bannerEl.classList.remove('shown'), ms);
}

const wait = (ms: number) => new Promise((done) => window.setTimeout(done, ms));

/** Sends an event; a refusal shows, unless the Hub explains it itself. */
function send(event: string, payload: object) {
  sending = true;
  refresh();
  return bridge
    .send(event, payload)
    .catch((error: unknown) => {
      const code = error instanceof BridgeError ? error.code : '';
      if (code && code !== BRIDGE_RESET && code !== BRIDGE_UNAVAILABLE) say(code);
    })
    .finally(() => {
      sending = false;
      refresh();
    });
}

for (const amount of BETS) {
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.className = `chip v${amount}`;
  chip.textContent = String(amount);
  chip.setAttribute('aria-label', `Cược ${amount}`);
  chip.addEventListener('click', () => {
    if (betsEl.hidden) return;
    if (mySeat >= 0) table.setBet(mySeat, amount, true);
    sounds.play('chip');
    void send('bet', { amount });
  });
  betsEl.append(chip);
}

revealBtn.addEventListener('click', () => {
  if (revealBtn.hidden || !shown) return;
  sounds.play('flip');
  const mine = shown.hands[mySeat] ?? [];
  const rest = [0, 1, 2].filter((i) => !peeked[i]);
  peeked = [true, true, true];
  void table.flip(mySeat, mine, rest);
  void send('reveal', {});
});

canvas.addEventListener('pointerdown', (event) => {
  const v = shown;
  if (!v || v.phase !== 'reveal' || mySeat < 0 || v.revealed[mySeat] || status !== 'playing')
    return;
  const hit = table.cardAt(event.clientX, event.clientY);
  if (!hit || hit.seat !== mySeat || peeked[hit.index]) return;
  peeked[hit.index] = true;
  sounds.play('flip');
  void table.flip(mySeat, v.hands[mySeat] ?? [], [hit.index]);
  refresh();
});

function layout() {
  table.resize(window.innerWidth, window.innerHeight);
  layoutPlates();
}

/** `?splash`: a staged round at its count, for the Hub's art. */
function stage() {
  document.body.classList.add('splash');
  table.splash = true;
  const w = Math.round(window.innerWidth * 0.66);
  canvas.style.width = `${w}px`;
  canvas.style.left = 'auto';
  canvas.style.right = '0';
  table.resize(w, window.innerHeight);
  table.setSeats(4, 0);
  table.setDealer(2);
  const card = (rank: number, suit: number) => rank * 4 + suit;
  const hands = [
    [card(10, 3), card(11, 2), card(12, 1)],
    [card(8, 0), card(0, 2), card(4, 1)],
    [card(6, 3), card(9, 0), card(1, 1)],
    [card(3, 2), card(11, 0), card(5, 3)],
  ];
  table.setHands(
    hands,
    hands.map(() => [true, true, true]),
  );
  table.setBet(0, 20);
  table.setBet(1, 10);
  table.setBet(3, 5);
  window.setTimeout(() => {
    table.draw();
    document.body.setAttribute('data-ready', '');
  }, 800);
}

if (new URLSearchParams(location.search).has('splash')) stage();
else {
  window.addEventListener('resize', layout);
  layout();
  tick();
  bridge.ready();
}

/** Where things are on screen, for the web smoke test. */
(window as unknown as { baiCao: object }).baiCao = {
  handScreen: (seat: number) => table.handScreen(seat),
};
