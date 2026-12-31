/**
 * Xúc Xắc Nói Dối's client: plays the Hub's pushes one after another on the Three.js table. The
 * player looks at their own dice, picks a face and how many of it lie on the whole table, or
 * calls the claim before theirs; then the bowls come off, the dice are counted one by one and
 * whoever was wrong has one flicked off the table.
 */
import {
  BRIDGE_RESET,
  BRIDGE_UNAVAILABLE,
  BridgeError,
  type BridgeSeat,
  type BridgeSettings,
  createGameBridge,
  createGuide,
  hubCorner,
} from '@xomdao/bridge';
import { type Claim, PACE, TURN_MS, type View } from '../server/game/model.js';
import { counts, diceLeft, facesOf, leastCount } from '../server/game/rules.js';
import { COLORS, PIPS, star } from './art.js';
import type { Demo } from './demo.js';
import { type Box, layoutTable, type TableLayout } from './layout.js';
import { countOrder, distinct, lostDie, open, opening, settle } from './present.js';
import { TableView } from './scene.js';
import { Sounds } from './sound.js';

const TOAST_MS = 2200;
const END_MS = 4200;

interface MatchPush {
  matchId: string;
  status: 'loading' | 'playing' | 'over';
  view?: View;
}

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = byId<HTMLCanvasElement>('view');
const platesEl = byId('plates');
const claimEl = byId('claim');
const whoEl = byId('who');
const sumEl = byId('sum');
const verdictEl = byId('verdict');
const callBtn = byId<HTMLButtonElement>('call');
const panelEl = byId('panel');
const facesEl = byId('faces');
const lessBtn = byId<HTMLButtonElement>('less');
const moreBtn = byId<HTMLButtonElement>('more');
const countEl = byId('count');
const bidBtn = byId<HTMLButtonElement>('bid');
const clockEl = byId('clock');
const shoutEl = byId('shout');
const bannerEl = byId('banner');
const toastEl = byId('toast');

const table = new TableView(canvas);
const sounds = new Sounds();

let me = '';
let mySeat = -1;
let seats: BridgeSeat[] = [];
let names: string[] = [];
let matchId: string | null = null;
let status: MatchPush['status'] = 'loading';
let doneFor: string | null = null;
let doneTimer = 0;
let busy = false;
/** The table is rolling or counting: the player can't act. */
let staging = false;
/** The change the player has already answered, so a button is not tapped twice. */
let acted = -1;
let shown: View | null = null;
/** How many dice each plate shows, which changes as a die is lost. */
let left: number[] = [];
let pick: Claim = { count: 1, face: 6 };
let turnStart = performance.now();
let layout: TableLayout | null = null;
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
};

const bridge = createGameBridge({
  onInit(init) {
    applySettings(init.settings);
    era++;
    me = init.player.id;
    seat(init.room.seats);
    matchId = null;
    queue.length = 0;
    staging = false;
    clearTimeout(doneTimer);
    bannerEl.className = 'banner';
    const v = (init.match as View | null) ?? null;
    status = v ? (v.phase === 'over' ? 'over' : 'playing') : 'loading';
    if (v) setup(v, performance.now());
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

function seat(all: BridgeSeat[]) {
  seats = all;
  names = distinct(all.map((s) => s.name));
}

const nameOf = (s: number) => (s === mySeat ? 'Bạn' : (names[s] ?? `Ghế ${s + 1}`));
const spotOf = (s: number) => {
  const n = shown?.counts.length ?? 1;
  return layout?.spots[(s - Math.max(0, mySeat) + n) % n];
};
/** Where a seat is heard from, left (-1) to right. */
const panOf = (s: number) => ((spotOf(s)?.x ?? 0) / Math.max(1, window.innerWidth)) * 1.2 - 0.6;

table.cue = (name, s) => {
  const mine = s === mySeat;
  const pan = panOf(s);
  const rate = 0.94 + ((s * 5) % 7) * 0.02;
  if (name === 'shake') sounds.play('shake', { pan, rate, gain: mine ? 0.9 : 0.28 });
  else if (name === 'slam') sounds.play('slam', { pan, rate, gain: mine ? 0.9 : 0.35 });
  else if (name === 'lift') sounds.play('lift', { pan, rate, gain: mine ? 0.6 : 0.5 });
  else if (name === 'fling') sounds.play('fling', { pan });
};

// ------------------------------------------------------------------------------------ Playing pushes

/** Draws a view at once, with no animation. */
function setup(v: View, at: number) {
  shown = v;
  mySeat = seats.findIndex((s) => s.id === me);
  left = [...v.counts];
  acted = -1;
  turnStart = at;
  pick = opening(v.dice[mySeat] ?? [], v.wild);
  arrange();
  table.setSeats(v.counts.length, Math.max(0, mySeat), v.wild);
  table.set(v.dice, v.counts);
  const bid = v.bids.at(-1);
  if (v.phase !== 'bid' && bid) markAll(v, bid.face);
  refresh();
}

/** Lights the dice that count for `face` and darkens the rest. */
function markAll(v: View, face: number) {
  for (const [s, dice] of v.dice.entries())
    for (const [i, d] of (dice ?? []).entries()) table.mark(s, i, counts(d, face, v.wild));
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
        bannerEl.className = 'banner';
        if (v) {
          setup(v, at);
          if (v.step === 0) await roll(v, at);
        }
      } else if (v && shown && v.step !== shown.step) await play(shown, v, at);
      if (now !== era) continue;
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

/** Plays the change from `a` to `b`. */
async function play(a: View, b: View, at: number) {
  if (b.phase === 'over') {
    if (a.phase !== 'over') end(b);
    return;
  }
  if (b.phase === 'reveal') return reveal(b);
  if (b.round !== a.round) return roll(b, at);
  shown = b;
  turnStart = at;
  const bid = b.bids.at(-1);
  if (bid) {
    sounds.play('bid', { pan: panOf(bid.seat), rate: 0.92 + Math.min(12, bid.count) * 0.03 });
    replay(claimEl, 'fresh');
  }
  refresh();
  if (b.turn === mySeat) sounds.play('turn', { gain: 0.7 });
  // A quick answer still leaves the claim before it time to be read.
  if (queue.length) await wait(380);
}

/** A new round: the bowls are shaken and the player sees what they rolled. */
async function roll(v: View, at: number) {
  shown = v;
  staging = true;
  left = [...v.counts];
  turnStart = at + PACE.roll;
  pick = opening(v.dice[mySeat] ?? [], v.wild);
  verdictEl.textContent = '';
  refresh();
  await table.roll(v.counts, v.dice[mySeat] ?? null);
  if (v.turn === mySeat) sounds.play('turn', { gain: 0.7 });
}

/** A claim was called: the shout, the bowls come off, the count, the verdict and the lost die. */
async function reveal(v: View) {
  const now = era;
  const { verdict } = v;
  const bid = v.bids.at(-1);
  if (!verdict || !bid) return;
  const { caller, bidder, total, honest, loser } = verdict;
  shown = v;
  staging = true;
  refresh();
  table.think(null);
  shout(caller);
  await wait(PACE.shout);
  if (now !== era) return;
  const isIt = (d: number) => counts(d, bid.face, v.wild);
  await Promise.all([
    ...v.dice.map((dice, s) =>
      table.open(s, dice ?? [], (((s - bidder + v.dice.length) % v.dice.length) - 1) * 45),
    ),
    wait(PACE.lift),
  ]);
  if (now !== era) return;
  void table.dim(isIt);
  sum(0, bid);
  for (const [i, die] of countOrder(v.dice, bid.face, v.wild, bidder).entries()) {
    void table.count(die.seat, die.index);
    sum(i + 1, bid);
    sounds.play('count', { pan: panOf(die.seat) * 0.6, rate: 2 ** (Math.min(i, 17) / 12) });
    await wait(PACE.count);
    if (now !== era) return;
  }
  const good = loser !== mySeat && (caller === mySeat || bidder === mySeat);
  verdictEl.textContent = `${nameOf(bidder)} nói ${honest ? 'thật' : 'dối'}`;
  verdictEl.className = `verdict shown ${honest ? 'true' : 'false'}`;
  sounds.play(honest ? 'honest' : 'liar');
  if (good) sounds.play('good', { gain: 0.6 });
  if (!honest) table.knock(0.6);
  await wait(PACE.verdict);
  if (now !== era) return;
  const lost = v.dice[loser] ?? [];
  await Promise.all([table.lose(loser, lostDie(lost, bid.face, v.wild)), take(loser)]);
}

/** A die leaves a seat's plate. */
async function take(s: number) {
  const now = era;
  await wait(320);
  if (now !== era) return;
  left[s] = Math.max(0, (left[s] ?? 0) - 1);
  verdictEl.textContent = left[s] ? `${nameOf(s)} mất một viên` : `${nameOf(s)} hết xúc xắc`;
  replay(verdictEl, 'shown');
  if (!left[s]) sounds.play('out');
  if (shown) updatePlates(shown);
}

/** The Match is over: the last with dice wins. */
function end(v: View) {
  shown = v;
  left = [...v.counts];
  const winner = v.counts.findIndex((n) => n > 0);
  const won = winner === mySeat;
  const place = placeOf(v, mySeat);
  const out = mySeat >= 0 && !won;
  banner(won ? 'Thắng!' : `${nameOf(winner)} thắng`, out ? `Bạn hạng ${place}` : '', END_MS, won);
  sounds.play(won || mySeat < 0 ? 'win' : 'lose');
  for (const i of (v.dice[winner] ?? []).keys()) table.mark(winner, i, true);
  if (won || mySeat < 0) table.confetti();
}

const placeOf = (v: View, s: number) => {
  const order = v.out.indexOf(s);
  return order < 0 ? 1 : v.counts.length - order;
};

/** Tells the Hub once the end has shown, once per Match. */
function finish(push: MatchPush) {
  if (doneFor === push.matchId) return;
  doneFor = push.matchId;
  clearTimeout(doneTimer);
  doneTimer = window.setTimeout(() => bridge.done(), END_MS);
}

// -------------------------------------------------------------------------------------------- Plates

interface Plate {
  el: HTMLElement;
  img: HTMLImageElement;
  initial: HTMLElement;
  name: HTMLElement;
  dice: HTMLElement;
  bubble: HTMLElement;
}
const plates: Plate[] = [];

function addSeat() {
  const el = document.createElement('section');
  el.className = 'plate';
  el.innerHTML =
    '<span class="avatar"><span class="initial"></span><span class="pic"><img alt="" draggable="false" hidden /></span></span><span class="info"><span class="name"></span><span class="left"></span></span>';
  const at = <T extends Element>(q: string) => el.querySelector(q) as T;
  const img = at<HTMLImageElement>('img');
  img.addEventListener('load', () => {
    img.hidden = false;
  });
  img.addEventListener('error', () => {
    img.hidden = true;
  });
  const bubble = document.createElement('p');
  bubble.className = 'bubble';
  platesEl.append(el, bubble);
  el.style.setProperty('--seat', COLORS[plates.length] ?? '#888');
  plates.push({
    el,
    img,
    initial: at('.initial'),
    name: at('.name'),
    dice: at('.left'),
    bubble,
  });
}

/** Fills the plates: name, dice left, whose turn it is, and what each last claimed. */
function updatePlates(v: View) {
  while (plates.length < v.counts.length) addSeat();
  for (const [s, plate] of plates.entries()) {
    const { el, img, initial, name, dice, bubble } = plate;
    const spot = spotOf(s);
    el.hidden = s >= v.counts.length || !spot;
    if (el.hidden || !spot) {
      bubble.hidden = true;
      continue;
    }
    put(el, spot.plate);
    const who = seats[s];
    name.textContent = names[s] ?? nameOf(s);
    const n = left[s] ?? 0;
    const most = Math.max(...left, n);
    const text = n ? '' : 'Hết';
    if (dice.dataset.n !== `${n} ${most}`) {
      dice.dataset.n = `${n} ${most}`;
      dice.replaceChildren(
        ...(n ? Array.from({ length: n }, () => document.createElement('i')) : [text]),
      );
      dice.setAttribute('aria-label', `${n} viên`);
    }
    el.classList.toggle('out', !n);
    el.classList.toggle(
      'turn',
      status === 'playing' && v.phase === 'bid' && !staging && v.turn === s,
    );
    initial.textContent = (who?.name[0] ?? '?').toUpperCase();
    const picture = who?.bot ? 'bot' : who?.avatar;
    const src = picture ? `/avatars/${encodeURIComponent(picture)}.webp` : '';
    if (img.dataset.src !== src) {
      img.dataset.src = src;
      img.hidden = true;
      img.classList.toggle('bot', picture === 'bot');
      if (src) img.src = src;
      else img.removeAttribute('src');
    }
    const bid = v.phase === 'bid' && !staging ? v.bids.findLast((b) => b.seat === s) : undefined;
    const said = bid ? `${bid.count} ${bid.face}` : '';
    bubble.hidden = !bid;
    if (bid && bubble.dataset.said !== said) {
      bubble.replaceChildren(`${bid.count}×`, dieIcon(bid.face, v.wild));
      replay(bubble, 'pop');
    }
    bubble.dataset.said = said;
    bubble.classList.toggle('last', bid === v.bids.at(-1));
    const mine = s === Math.max(0, mySeat);
    bubble.style.left = `${mine ? spot.plate.x + spot.plate.w / 2 : spot.x}px`;
    bubble.style.top = `${mine ? spot.plate.y - 20 * (layout?.scale ?? 1) : spot.y + spot.die * 1.12}px`;
  }
}

// --------------------------------------------------------------------------------- Claims and controls

/** A die's face as a picture. */
function dieIcon(face: number, wild: boolean) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('class', 'die');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `mặt ${face}`);
  const red = face === 1 || face === 4;
  const fill = red ? '#c9241f' : '#231915';
  const pips =
    face === 1 && wild
      ? `<polygon points="${star(50, 53, 34)
          .map((p) => p.map((n) => n.toFixed(1)).join())
          .join(' ')}" fill="${fill}"/>`
      : (PIPS[face] ?? [])
          .map(
            ([x, y]) =>
              `<circle cx="${x * 100}" cy="${y * 100}" r="${face === 1 ? 19 : 10.5}" fill="${fill}"/>`,
          )
          .join('');
  svg.innerHTML = `<rect x="3" y="3" width="94" height="94" rx="20" fill="#fbf0da"/>${pips}`;
  return svg;
}

/** The number in the middle: the claim, or how far the count has got. */
function sum(n: number | null, bid: Claim) {
  const v = shown;
  if (!v) return;
  const big = document.createElement('b');
  big.textContent = String(n ?? bid.count);
  const parts: (Node | string)[] = [big];
  if (n !== null) {
    const of = document.createElement('small');
    of.textContent = `/${bid.count}`;
    parts.push(of);
    sumEl.classList.toggle('enough', n >= bid.count);
    replay(big, 'beat');
  } else {
    sumEl.classList.remove('enough');
    const times = document.createElement('i');
    times.textContent = '×';
    parts.push(times);
  }
  sumEl.replaceChildren(...parts, dieIcon(bid.face, v.wild));
}

const canAct = (v: View) =>
  status === 'playing' && v.phase === 'bid' && !staging && v.turn === mySeat && acted !== v.step;

/** Brings the plates, the claim and the panel to the view shown. */
function refresh() {
  const v = shown;
  if (!v || !layout) return;
  updatePlates(v);
  const bid = v.bids.at(-1);
  const act = canAct(v);
  claimEl.dataset.phase = staging && v.phase === 'bid' ? 'roll' : v.phase;
  if (v.phase === 'bid') {
    verdictEl.className = 'verdict';
    whoEl.textContent = bid
      ? `${nameOf(bid.seat)} đoán`
      : staging
        ? ''
        : `${nameOf(v.turn)} mở lời`;
    if (bid) sum(null, bid);
    else sumEl.replaceChildren();
    verdictEl.textContent = staging ? '' : `Cả bàn ${diceLeft(v)} viên`;
  } else if (bid && v.phase === 'reveal') whoEl.textContent = `${nameOf(bid.seat)} đoán`;
  // Drawn at once from a snapshot, the count is already known.
  if (!staging && v.phase === 'reveal' && bid && v.verdict) {
    sum(v.verdict.total, bid);
    verdictEl.textContent = `${nameOf(bid.seat)} nói ${v.verdict.honest ? 'thật' : 'dối'}`;
    verdictEl.className = `verdict shown ${v.verdict.honest ? 'true' : 'false'}`;
  }
  callBtn.hidden = !act || !bid;
  updatePanel(v, act);
}

function updatePanel(v: View, act: boolean) {
  const own = v.dice[mySeat] ?? [];
  panelEl.hidden = mySeat < 0 || !v.counts[mySeat] || v.phase !== 'bid' || staging;
  if (panelEl.hidden) {
    // Once a claim is called, the light on the dice belongs to the count.
    if (v.phase === 'bid') table.think(null);
    return;
  }
  const settled = settle(v, pick);
  if (settled) pick = settled;
  const faces = facesOf(v.wild);
  if (facesEl.childElementCount !== faces.length)
    facesEl.replaceChildren(
      ...faces.map((face) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.face = String(face);
        button.setAttribute('role', 'radio');
        button.append(dieIcon(face, v.wild));
        button.addEventListener('click', () => choose({ ...pick, face }));
        return button;
      }),
    );
  for (const button of facesEl.children as Iterable<HTMLButtonElement>) {
    const face = Number(button.dataset.face);
    button.disabled = !open(v, face);
    button.setAttribute('aria-checked', String(!!settled && face === pick.face));
  }
  countEl.textContent = settled ? String(pick.count) : '–';
  lessBtn.disabled = !settled || pick.count <= leastCount(v, pick.face);
  moreBtn.disabled = !settled || pick.count >= diceLeft(v);
  bidBtn.disabled = !act || !settled;
  panelEl.classList.toggle('ready', act);
  if (own.length) table.think(settled ? (d) => counts(d, pick.face, v.wild) : null);
}

function choose(next: Claim) {
  const v = shown;
  if (!v) return;
  const settled = settle(v, next);
  if (!settled || (settled.count === pick.count && settled.face === pick.face)) return;
  // Another face starts from the least that can be claimed on it.
  pick = next.face !== pick.face ? { face: next.face, count: leastCount(v, next.face) } : settled;
  sounds.play('pick', { rate: next.face === pick.face ? 1 : 1.2 });
  updatePanel(v, canAct(v));
}

lessBtn.addEventListener('click', () => choose({ ...pick, count: pick.count - 1 }));
moreBtn.addEventListener('click', () => choose({ ...pick, count: pick.count + 1 }));

/** Sends an event; a refusal shows, unless the Hub explains it itself, and is taken back. */
async function send(event: string, payload: object) {
  const v = shown;
  if (!v || !canAct(v)) return;
  acted = v.step;
  refresh();
  try {
    await (offline ? offline.send(event, payload) : bridge.send(event, payload));
  } catch (error) {
    const code = error instanceof BridgeError ? error.code : '';
    if (code === BRIDGE_RESET) return;
    if (code && code !== BRIDGE_UNAVAILABLE) say(code);
    acted = -1;
    refresh();
  }
}

bidBtn.addEventListener('click', () => void send('bid', { ...pick }));
callBtn.addEventListener('click', () => void send('call', {}));

window.addEventListener('keydown', (event) => {
  if (panelEl.hidden || event.repeat) return;
  const face = Number(event.key);
  if (face >= 1 && face <= 6 && shown && facesOf(shown.wild).includes(face))
    choose({ ...pick, face });
  else if (event.key === 'ArrowUp' || event.key === '+') choose({ ...pick, count: pick.count + 1 });
  else if (event.key === 'ArrowDown' || event.key === '-')
    choose({ ...pick, count: pick.count - 1 });
});

/** Runs the ring round whose turn it is, and the player's own bar. */
function tick() {
  const v = shown;
  if (v?.phase === 'bid' && status === 'playing' && !staging) {
    const ms = Math.min(TURN_MS, Math.max(0, TURN_MS - (performance.now() - turnStart)));
    const part = (ms / TURN_MS).toFixed(3);
    plates[v.turn]?.el.style.setProperty('--time', part);
    const mine = canAct(v);
    clockEl.style.scale = `${mine ? part : 0} 1`;
    const urgent = mine && ms <= 6000 && ms > 0;
    panelEl.classList.toggle('urgent', urgent);
    const second = Math.ceil(ms / 1000);
    if (urgent && second !== lastSecond) sounds.play('tick');
    lastSecond = second;
  }
  window.setTimeout(tick, 200);
}
let lastSecond = 0;

// ------------------------------------------------------------------------------------- Words over all

/** "Nói dối!" bursts out over whoever called. */
function shout(s: number) {
  const spot = spotOf(s);
  if (!spot || !layout) return;
  const half = 92 * layout.scale;
  const x = Math.min(window.innerWidth - half, Math.max(half, spot.x));
  const y = Math.max(50 * layout.scale, spot.y - (s === mySeat ? 30 : 0) * layout.scale);
  shoutEl.style.left = `${x}px`;
  shoutEl.style.top = `${y}px`;
  replay(shoutEl, 'shown');
  sounds.play('call', { pan: panOf(s) });
  table.knock();
}

/** Restarts a one-shot CSS animation. */
function replay(el: HTMLElement, name: string) {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
}

let toastTimer = 0;
function say(message: string) {
  toastEl.textContent = message;
  toastEl.classList.add('shown');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('shown'), TOAST_MS);
}

let bannerTimer = 0;
function banner(title: string, detail: string, ms: number, won: boolean) {
  const small = document.createElement('small');
  small.textContent = detail;
  bannerEl.replaceChildren(title, ...(detail ? [small] : []));
  bannerEl.className = `banner shown ${won ? 'won' : ''}`;
  clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => bannerEl.classList.remove('shown'), ms);
}

const wait = (ms: number) =>
  document.hidden ? Promise.resolve() : new Promise<void>((done) => window.setTimeout(done, ms));

// -------------------------------------------------------------------------------------------- Layout

const put = (el: HTMLElement, { x, y, w, h }: Box) =>
  Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });

/** Lays everything out for the window and the seats. */
function arrange() {
  const [w, h] = [window.innerWidth, window.innerHeight];
  layout = layoutTable(w, h, hubCorner(), shown?.counts.length ?? 2);
  document.documentElement.style.fontSize = `${16 * layout.scale}px`;
  put(claimEl, layout.claim);
  put(panelEl, layout.panel);
  table.resize(w, h, layout);
}

window.addEventListener('resize', () => {
  arrange();
  if (shown && !staging) {
    const bid = shown.bids.at(-1);
    table.set(shown.dice, left);
    if (shown.phase !== 'bid' && bid) markAll(shown, bid.face);
  }
  refresh();
});

/** `?splash`: a staged count, for the Hub's art. */
async function stage() {
  document.body.classList.add('splash');
  const [w, h] = [window.innerWidth, window.innerHeight];
  table.resize(w, h, splashLayout(w, h));
  table.setSeats(4, 0, true);
  const dice = [[1, 4, 4, 5, 6], null, [2, 4, 4], null];
  table.set(dice, [5, 5, 3, 4]);
  for (const [s, i, on] of [
    [0, 0, true],
    [0, 1, true],
    [0, 2, true],
  ] as const)
    table.mark(s, i, on);
  await wait(900);
  table.draw();
  document.body.setAttribute('data-ready', '');
}

/** The staged table: large, off to the right of the Game's name. */
function splashLayout(w: number, h: number): TableLayout {
  const base = layoutTable(w, h, { width: 0, height: 0 }, 4);
  const spot = (x: number, y: number, die: number) => ({
    ...(base.spots[0] as TableLayout['spots'][number]),
    x: x * w,
    y: y * h,
    die: die * h,
  });
  return {
    ...base,
    scale: 3.6,
    claim: { x: 0.68 * w - 1, y: 0.52 * h - 1, w: 2, h: 2 },
    spots: [
      spot(0.67, 0.72, 0.15),
      spot(0.5, 0.36, 0.115),
      spot(0.7, 0.2, 0.1),
      spot(0.89, 0.4, 0.115),
    ],
  };
}

const query = new URLSearchParams(location.search);
if (query.has('splash')) void stage();
else {
  arrange();
  tick();
  if (query.has('demo')) {
    const { demo } = await import('./demo.js');
    offline = demo(query, receive);
    seat(offline.seats);
    me = seats[0]?.id ?? '';
    table.setGraphics(query.has('low'));
  } else bridge.ready();
}

const bidding = () => !!shown && canAct(shown) && !panelEl.hidden;
createGuide({
  id: 'xuc-xac-noi-doi',
  steps: [
    {
      text: 'Đây là xúc xắc của bạn. Người khác không thấy.',
      at: () => {
        const { x, y, die } = spotOf(mySeat) as { x: number; y: number; die: number };
        return { x: x - die * 3.2, y: y - die * 0.9, w: die * 6.4, h: die * 1.8 };
      },
      when: bidding,
    },
    {
      text: 'Đoán xem cả bàn có mấy viên cùng mặt nào. Chọn một mặt.',
      at: '#faces',
      when: bidding,
    },
    { text: 'Chọn số viên.', at: ['#less', '#count', '#more'], when: bidding },
    { text: 'Bấm Đoán. Bạn được quyền nói dối.', at: '#bid', when: bidding, change: () => acted },
    {
      text: 'Không tin lời đoán vừa rồi thì bấm Nói dối! Ai sai mất một viên.',
      at: '#call',
      when: () => bidding() && !callBtn.hidden,
      next: 'Đã hiểu',
      change: () => acted,
    },
  ],
});
