/** Cờ Vây's client: draws the Match from the Hub's pushes and sends the player's moves. */
import {
  BRIDGE_RESET,
  BRIDGE_UNAVAILABLE,
  BridgeError,
  type BridgeSeat,
  type BridgeSettings,
  boxAround,
  boxOver,
  createGameBridge,
  createGuide,
} from '@xomdao/bridge';
import { count } from '../server/game/board.js';
import { BLACK, EMPTY, SIZE, type State, type Stone } from '../server/game/model.js';
import { demo } from './demo.js';
import { type Arrangement, BOX, type Box, type Panels, stepIn } from './layout.js';
import { changes, countedBy, stoneOf, tryPlay } from './present.js';
import { BoardView, type Scene } from './scene.js';
import { type Sound, Sounds } from './sound.js';
import { Sprites } from './sprites.js';

const ABORT_MS = 600;
const TOAST_MS = 2200;
const CONFIRM_MS = 3000;
/** How long the result stays before the Hub is told. */
const RESULT_MS = 2600;
/** With steps smaller than this (CSS pixels) a finger gets a loupe over it. */
const LOUPE_STEP = 34;
const LOUPE = { size: 132, zoom: 2.3, above: 92 };
/** The narrowest a panel beside the board may be, and the tallest and lowest its bowls. */
const SIDE_LEAST = 166;
const TRAY = { most: 160, least: 44 };

interface MatchPush {
  matchId: string;
  status: 'loading' | 'playing' | 'over';
  view?: State;
  result?: { seats: { player: string; place: number }[] };
}

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = el<HTMLCanvasElement>('board');
const loupe = el<HTMLCanvasElement>('loupe');
const placeEl = el('place');
const table = document.querySelector('.table') as HTMLElement;
const [seatMe, seatThem] = [el('seat-me'), el('seat-them')];
const [sideMe, sideThem] = [el('side-me'), el('side-them')];
const [trayMe, trayThem] = [el('tray-me'), el('tray-them')];
const statusEl = el('status');
const bannerEl = el('banner');
const toastEl = el('toast');
const putBtn = el<HTMLButtonElement>('put');
const passBtn = el<HTMLButtonElement>('pass');
const resignBtn = el<HTMLButtonElement>('resign');
const resumeBtn = el<HTMLButtonElement>('resume');
const acceptBtn = el<HTMLButtonElement>('accept');
const query = new URLSearchParams(location.search);
const [sprites] = await Promise.all([
  Sprites.load(),
  // The board's letters are painted once, so their font comes first.
  document.fonts.load('500 16px "Be Vietnam Pro"', 'A1').catch(() => []),
]);
const view = new BoardView(canvas, sprites);
const sounds = new Sounds();

let me = '';
let seats: BridgeSeat[] = [];
let matchId: string | null = null;
let status: MatchPush['status'] = 'loading';
let doneFor: string | null = null;
let doneTimer = 0;
let hidden = false;
let sending = false;
let resignArmed = 0;
let low = false;
/** The state the server last sent, under any stone shown before the server answers. */
let confirmed: State | null = null;
const scene: Scene = { state: null, ghost: null, mine: null };
/** The end of the Match: when its result is told and when the Hub is, on the page's clock. */
let over: { told: number; done: number } | null = null;
/** The final count while it goes over the board. */
let counting: { state: State; from: number } | null = null;
/** Whether the result has been told: the cards wait for the count. */
let told = true;

const applySettings = (settings: BridgeSettings) => {
  sounds.apply(settings);
  low = settings.graphics === 'low';
  view.setGraphics(low);
  sized = '';
  layout();
  frame();
};

const cue = (sound: Sound, delay: number, loud?: number) =>
  sounds.play(sound, Math.max(0, delay), loud);

const bridge = createGameBridge({
  onInit(init) {
    applySettings(init.settings);
    me = init.player.id;
    seats = init.room.seats;
    matchId = null;
    status = 'loading';
    clearTimeout(doneTimer);
    reset();
    confirmed = (init.match as State | null) ?? null;
    // Play goes on at once: after a reconnect no push may follow until someone moves.
    if (confirmed) status = confirmed.phase === 'over' ? 'over' : 'playing';
    show(confirmed, false);
  },
  onMessage(event, data) {
    if (event === 'match:state') take(data as MatchPush);
  },
  onSettings: applySettings,
  onVisibility(paused) {
    hidden = paused;
    sounds.setHidden(paused);
    document.documentElement.classList.toggle('paused', paused);
    if (!paused) frame();
  },
});

/** Takes a push of the Match; a new Match begins with an empty board. */
function take(push: MatchPush) {
  const fresh = push.matchId !== matchId;
  // The first push after an `init` that already showed this Match's end has nothing to add.
  if (fresh && (push.view || matchId !== null)) reset();
  matchId = push.matchId;
  status = push.status;
  if (push.view) {
    // The server may say that the Match is loading, with no view, before its first position.
    const first = !scene.state;
    confirmed = push.view;
    show(push.view, !fresh);
    if (first && !push.view.moves && push.view.phase === 'play') begin(push.view);
  }
  if (status === 'over') finish(push);
}

/** The opening of a Match: who has which stones. */
function begin(state: State) {
  view.setup(performance.now());
  sounds.play('stir');
  const mine = stoneOf(state, me);
  if (mine) banner(`Bạn cầm ${colourName(mine)}`, mine === BLACK ? 'Đi trước' : 'Đi sau', 1700);
  frame();
}

function reset() {
  view.settle();
  scene.state = null;
  scene.ghost = null;
  press = null;
  over = counting = null;
  told = true;
  hideLoupe();
  for (const timer of [bannerTimer, wordsTimer, callTimer]) clearTimeout(timer);
  bannerEl.classList.remove('shown');
  statusEl.classList.remove('shown');
}

const colourName = (stone: Stone) => (stone === BLACK ? 'Đen' : 'Trắng');

/** Shows a state; `animate` plays what changed since the last one. */
function show(state: State | null, animate: boolean) {
  const before = scene.state;
  scene.state = state;
  scene.mine = state ? stoneOf(state, me) : null;
  if (state) {
    view.seat(scene.mine ?? BLACK, state.size);
    if (before && animate) moved(before, state);
    else if (state.phase === 'score') view.score(state, null, false);
    else if (state.phase === 'over') end(state, false);
  }
  if (scene.ghost && !myTurn()) scene.ghost = null;
  updateHud();
  frame();
}

/** Plays what happened between two states. */
function moved(before: State, state: State) {
  const { last } = state;
  const { placed, taken } = changes(before.board, state.board);
  if (state.moves > before.moves + 1) view.settle();
  else if (placed !== null) {
    const own = last !== null && 'x' in last && last.stone === scene.mine;
    view.play(before, state, placed, taken, own, cue);
  } else if (last && 'pass' in last && state.moves > before.moves) {
    sounds.play('lid');
    if (state.phase === 'play') call(`${colourName(last.pass)} bỏ lượt`, last.pass);
  }
  if (state.phase === 'score') {
    if (before.phase === 'play') {
      sounds.play('stir');
      banner('Đếm đất', '', 1300);
      view.score(state, null, true);
    } else if (before.dead.join() !== state.dead.join()) {
      const was = new Set(before.dead);
      const is = new Set(state.dead);
      const at = [...state.dead, ...before.dead].find((i) => was.has(i) !== is.has(i));
      sounds.play('lid', 0, 0.5);
      view.score(state, at ?? null, true);
    }
  }
  if (before.phase === 'score' && state.phase === 'play') {
    view.settle();
    say('Đánh tiếp');
  }
  if (before.phase !== 'over' && state.phase === 'over') end(state, true);
}

/** Two dull taps: that may not be. */
function refuse() {
  sounds.play('lid', 0, 0.7);
  sounds.play('lid', 110, 0.45);
}

let callTimer = 0;
/** Says something over a player's bowl, or their card where the bowls have no room. */
function call(words: string, stone: Stone) {
  clearTimeout(callTimer);
  const card = boxOf(stone === scene.mine || (!scene.mine && stone === BLACK) ? seatMe : seatThem);
  const at = view.bowlOnPage(stone) ?? { x: card.x + card.w / 2, y: card.y + card.h / 2 };
  statusEl.textContent = words;
  const half = statusEl.offsetWidth / 2 + 6;
  statusEl.style.left = `${Math.max(half, Math.min(innerWidth - half, at.x))}px`;
  statusEl.style.top = `${at.y}px`;
  statusEl.classList.add('shown');
  callTimer = window.setTimeout(() => statusEl.classList.remove('shown'), 1700);
}

let wordsTimer = 0;
/** The end of the Match: the count goes over the board, or stones are laid down; then the result. */
function end(state: State, animate: boolean) {
  const mine = stoneOf(state, me);
  const { winner } = state;
  const won = winner === me;
  const by = winner ? stoneOf(state, winner) : null;
  let detail = '';
  if (state.ending === 'count' && state.count) {
    const { black, white } = state.count;
    detail = `Đen ${points(black)} · Trắng ${points(white)}`;
  } else if (state.ending === 'resign' && by) detail = `${colourName((3 - by) as Stone)} xin thua`;
  else if (state.ending === 'leave')
    detail = mine || !by ? 'Đối thủ đã rời bàn' : `${colourName((3 - by) as Stone)} đã rời bàn`;
  const title = mine ? (won ? 'Thắng!' : 'Thua') : by ? `${colourName(by)} thắng` : 'Hết ván';
  const words = () => {
    told = true;
    counting = null;
    bannerEl.dataset.tone = mine && !won ? 'lose' : 'win';
    banner(title, detail, RESULT_MS + 1200);
    updateHud();
  };
  const now = performance.now();
  if (!animate) {
    view.ended(state);
    over = { told: now, done: now + 1200 };
    words();
    return;
  }
  told = false;
  let delay = 300;
  if (state.ending === 'count') {
    const { from, till } = view.count(state, cue);
    counting = { state, from: now + from };
    delay = till;
  } else if (state.ending === 'resign' && by) delay = view.resign((3 - by) as Stone, cue);
  if (by) view.cheer(state, by, delay, !mine || won);
  over = { told: now + delay, done: now + delay + RESULT_MS };
  clearTimeout(wordsTimer);
  wordsTimer = window.setTimeout(words, delay);
  sounds.play(!mine || won ? 'win' : 'lose', delay);
}

const points = (n: number) => String(n).replace('.', ',');

/** Tells the Hub once the end has shown, once per Match. */
function finish(push: MatchPush) {
  const id = push.matchId;
  if (doneFor === id) return;
  doneFor = id;
  if (!over) {
    const mine = push.result?.seats.find((s) => s.player === me);
    if (mine) {
      bannerEl.dataset.tone = mine.place === 1 ? 'win' : 'lose';
      banner(mine.place === 1 ? 'Thắng!' : 'Thua', '', RESULT_MS);
    }
  }
  const left = over ? over.done - performance.now() : ABORT_MS;
  clearTimeout(doneTimer);
  doneTimer = window.setTimeout(() => bridge.done(), Math.max(0, left));
}

function myTurn() {
  const { state } = scene;
  return status === 'playing' && !!state && state.phase === 'play' && state.turn === me && !sending;
}

/** What each side's card counts: stones taken, or points once the counting begins. */
function tallies(state: State, now: number): { black: string; white: string } {
  if (state.phase === 'score' || (state.phase === 'over' && state.ending === 'count')) {
    const { black, white } = counting
      ? countedBy(counting.state, now - counting.from)
      : (state.count ?? count(state.board, state.size, new Set(state.dead)));
    return { black: `${points(black)} điểm`, white: `${points(white)} điểm` };
  }
  const [b, w] = state.players.map((id) => `Bắt ${state.captures[id] ?? 0}`) as [string, string];
  return { black: b, white: w };
}

function updateTallies(now: number) {
  if (!scene.state) return;
  const tally = tallies(scene.state, now);
  for (const card of [seatMe, seatThem]) {
    const line = card.querySelector('.tally') as HTMLElement;
    const text = tally[card.dataset.stone === 'white' ? 'white' : 'black'];
    if (line.textContent !== text) line.textContent = text;
  }
}

/** Fills both cards and the buttons. */
function updateHud() {
  const { state } = scene;
  const seated = !!state && !!scene.mine;
  const meId = seated ? me : state?.players[0];
  const themId = state?.players.find((id) => id !== meId);
  const scoring = state?.phase === 'score';
  for (const [card, id] of [
    [seatMe, meId],
    [seatThem, themId],
  ] as const) {
    card.hidden = !id || !state;
    if (!id || !state) continue;
    card.dataset.stone = stoneOf(state, id) === BLACK ? 'black' : 'white';
    const seat = seats.find((s) => s.id === id);
    (card.querySelector('.name') as HTMLElement).textContent = seat?.name ?? '';
    showAvatar(card, seat);
    const wins = card.querySelector('.wins') as HTMLElement;
    const won = state.phase === 'over' && state.winner === id;
    const score = String((state.wins[id] ?? 0) - (won && !told ? 1 : 0));
    if (wins.dataset.player === id && wins.textContent !== score) {
      wins.classList.remove('bump');
      void wins.offsetWidth;
      wins.classList.add('bump');
    }
    wins.dataset.player = id;
    wins.textContent = score;
    const agreed = scoring && state.agreed.includes(id);
    card.classList.toggle(
      'active',
      (won && told) || (state.phase === 'play' && state.turn === id) || (scoring && !agreed),
    );
    card.classList.toggle('won', won && told);
    (card.querySelector('.turn') as HTMLElement).textContent = won
      ? 'Thắng'
      : scoring
        ? 'Đang xem'
        : 'Đến lượt';
    (card.querySelector('.agreed') as HTMLElement).hidden = !agreed;
  }
  updateTallies(performance.now());
  const live = seated && status === 'playing';
  const playing = live && state?.phase === 'play';
  const choosing = playing && !!scene.ghost?.chosen;
  putBtn.hidden = !choosing;
  putBtn.disabled = !!scene.ghost?.wrong;
  passBtn.hidden = !playing || choosing;
  passBtn.disabled = !myTurn();
  resignBtn.hidden = !playing;
  resumeBtn.hidden = acceptBtn.hidden = !(live && scoring);
  const agreed = !!state && state.agreed.includes(me);
  acceptBtn.textContent = agreed ? 'Đã đồng ý' : 'Đồng ý';
  acceptBtn.disabled = agreed || sending;
  resumeBtn.disabled = resignBtn.disabled = sending;
  if (!resignArmed) resignBtn.textContent = 'Xin thua';
  // The panels' heights only follow what is in them.
  const panels = [!!state, live, scoring].join();
  if (panels === shownPanels) return;
  shownPanels = panels;
  layout();
}
let shownPanels = '';

function showAvatar(card: HTMLElement, seat: BridgeSeat | undefined) {
  (card.querySelector('.initial') as HTMLElement).textContent = (
    seat?.name[0] ?? '?'
  ).toUpperCase();
  const img = card.querySelector('.avatar img') as HTMLImageElement;
  const picture = seat?.bot ? 'bot' : seat?.avatar;
  const src = picture ? `/avatars/${encodeURIComponent(picture)}.webp` : '';
  if (img.dataset.src === src) return;
  img.dataset.src = src;
  img.hidden = true;
  img.classList.toggle('bot', picture === 'bot');
  if (src) img.src = src;
  else img.removeAttribute('src');
}

for (const img of document.querySelectorAll<HTMLImageElement>('.avatar img')) {
  img.addEventListener('load', () => {
    img.hidden = false;
  });
  img.addEventListener('error', () => {
    img.hidden = true;
  });
}

let raf = 0;
function frame() {
  if (raf || hidden) return;
  raf = requestAnimationFrame((now) => {
    raf = 0;
    const more = view.draw(scene, now);
    if (press?.touch) drawLoupe();
    if (counting) updateTallies(performance.now());
    if (more) frame();
  });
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
  if (!over) delete bannerEl.dataset.tone;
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

/** Sends a move; a refusal shows, unless the Hub explains it itself. */
function send(event: string, payload: object) {
  sending = true;
  updateHud();
  return bridge
    .send(event, payload)
    .catch((error: unknown) => {
      const code = error instanceof BridgeError ? error.code : '';
      // After a new `init` the board already shows the server's state.
      if (code !== BRIDGE_RESET && confirmed && scene.state && scene.state !== confirmed) {
        const { last } = scene.state;
        view.settle();
        show(confirmed, false);
        if (last && 'x' in last) view.back(last.stone, last.y * confirmed.size + last.x);
      }
      if (code && code !== BRIDGE_RESET && code !== BRIDGE_UNAVAILABLE) {
        refuse();
        say(code);
      }
    })
    .finally(() => {
      sending = false;
      updateHud();
      frame();
    });
}

// ---- The player's hand ---------------------------------------------------------------------

/** A finger or button held down on the board. `sure` when it came down on the point already chosen. */
let press: { id: number; touch: boolean; sure: boolean; x: number; y: number } | null = null;

/** Points at a place: `chosen` keeps it until it is confirmed. */
function aim(point: number | null, chosen: boolean) {
  const { state } = scene;
  if (point === null || !state || state.board[point] !== EMPTY) {
    if (!scene.ghost) return;
    scene.ghost = null;
  } else {
    if (scene.ghost?.point === point && scene.ghost.chosen === chosen) return;
    scene.ghost = { point, chosen, wrong: 'error' in tryPlay(state, point) };
  }
  updateHud();
  frame();
}

/** Puts the stone down at once, then sends it. */
function put(point: number) {
  const { state } = scene;
  if (!state || !myTurn()) return;
  const after = tryPlay(state, point);
  scene.ghost = null;
  if ('error' in after) {
    refuse();
    say(after.error);
    updateHud();
    frame();
    return;
  }
  scene.state = after;
  view.play(state, after, point, changes(state.board, after.board).taken, true, cue);
  frame();
  void send('place', { x: point % state.size, y: Math.floor(point / state.size) });
}

canvas.addEventListener('pointermove', (event) => {
  const [x, y] = [event.clientX, event.clientY];
  if (press?.touch) {
    if (event.pointerId !== press.id) return;
    const point = view.pointAt(x, y);
    if (point !== scene.ghost?.point) press.sure = false;
    [press.x, press.y] = [x, y];
    if (myTurn()) aim(point, true);
    frame();
    return;
  }
  if (event.pointerType !== 'mouse' || scene.ghost?.chosen) return;
  const point = view.pointAt(x, y);
  aim(myTurn() ? point : null, false);
  const { state } = scene;
  const live =
    !!state &&
    point !== null &&
    (scene.ghost ? !scene.ghost.wrong : state.phase === 'score' && state.board[point] !== EMPTY);
  canvas.style.cursor = live ? 'pointer' : '';
});

canvas.addEventListener('pointerleave', () => {
  if (!press && !scene.ghost?.chosen) aim(null, false);
});

canvas.addEventListener('pointerdown', (event) => {
  const { state } = scene;
  if (!state || status !== 'playing' || press) return;
  const [x, y] = [event.clientX, event.clientY];
  const point = view.pointAt(x, y);
  if (point === null) return;
  if (state.phase === 'score') {
    if (!scene.mine || state.board[point] === EMPTY || sending) return;
    void send('dead', { x: point % state.size, y: Math.floor(point / state.size) });
    return;
  }
  if (!myTurn()) return;
  if (event.pointerType === 'mouse') {
    put(point);
    return;
  }
  // A second tap near the chosen point means it: a finger is wider than a step.
  const chosen = scene.ghost?.chosen ? scene.ghost.point : null;
  const at = chosen === null ? null : view.onPage(chosen);
  const sure = !!at && Math.hypot(at.x - x, at.y - y) < Math.max(view.step * 0.8, 15);
  press = { id: event.pointerId, touch: true, sure, x, y };
  canvas.setPointerCapture(event.pointerId);
  if (!sure) aim(point, true);
  frame();
});

const release = (event: PointerEvent) => {
  if (event.pointerId !== press?.id) return;
  const { sure } = press;
  press = null;
  hideLoupe();
  if (event.type === 'pointerup' && sure && scene.ghost) put(scene.ghost.point);
};
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);

/** Shows what is under the finger, larger, above it. */
function drawLoupe() {
  if (!press || press.sure || !scene.ghost || view.step >= LOUPE_STEP) {
    hideLoupe();
    return;
  }
  const { size, zoom, above } = LOUPE;
  const ratio = canvas.width / innerWidth;
  const px = Math.round(size * ratio);
  if (loupe.width !== px) loupe.width = loupe.height = px;
  const at = view.onPage(scene.ghost.point);
  const g = loupe.getContext('2d') as CanvasRenderingContext2D;
  const wide = px / zoom;
  g.fillStyle = '#2b2723';
  g.fillRect(0, 0, px, px);
  g.imageSmoothingQuality = 'high';
  g.drawImage(canvas, at.x * ratio - wide / 2, at.y * ratio - wide / 2, wide, wide, 0, 0, px, px);
  // Beside the finger where there is no room above it.
  const high = press.y - above - size / 2 < 4;
  const x = high ? press.x + (press.x < innerWidth / 2 ? above : -above) : press.x;
  const y = high ? press.y : press.y - above;
  const half = size / 2 + 4;
  const clear = (v: number, most: number) => Math.max(half, Math.min(most - half, v));
  loupe.style.translate = `${clear(x, innerWidth) - size / 2}px ${clear(y, innerHeight) - size / 2}px`;
  loupe.classList.add('shown');
}
function hideLoupe() {
  loupe.classList.remove('shown');
}

putBtn.addEventListener('click', () => {
  if (scene.ghost) put(scene.ghost.point);
});
passBtn.addEventListener('click', () => {
  if (myTurn()) void send('pass', {});
});
resignBtn.addEventListener('click', () => {
  if (!resignArmed) {
    resignBtn.textContent = 'Chắc chắn?';
    resignBtn.classList.add('confirm');
    resignArmed = window.setTimeout(() => {
      resignArmed = 0;
      resignBtn.classList.remove('confirm');
      resignBtn.textContent = 'Xin thua';
    }, CONFIRM_MS);
    return;
  }
  clearTimeout(resignArmed);
  resignArmed = 0;
  resignBtn.classList.remove('confirm');
  void send('resign', {});
});
acceptBtn.addEventListener('click', () => void send('accept', {}));
resumeBtn.addEventListener('click', () => void send('resume', {}));

// ---- The page's layout ---------------------------------------------------------------------

function boxOf(element: HTMLElement): Box {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left, y: top, w: width, h: height };
}

/** Sets the bowls' height in the panels. */
const setTray = (height: number) => table.style.setProperty('--tray', `${height}px`);

/** What the panels take in `arrangement` without their bowls. */
function panels(arrangement: Arrangement): Panels {
  table.dataset.layout = arrangement;
  const style = getComputedStyle(table);
  return {
    side: arrangement === 'column' ? parseFloat(style.getPropertyValue('--side')) : SIDE_LEAST,
    gap: parseFloat(style.columnGap) || 0,
    high: sideMe.offsetHeight + sideThem.offsetHeight,
  };
}

let sized = '';
/** Picks the arrangement that leaves the board the most room and lays the board out in it. */
function layout() {
  setTray(0);
  const style = getComputedStyle(table);
  const width = table.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const height =
    table.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  let best: Arrangement = 'split';
  let step = 0;
  for (const arrangement of ['split', 'column', 'stack'] as const) {
    const fits = stepIn(arrangement, width, height, panels(arrangement));
    if (fits > step * 1.04) [best, step] = [arrangement, fits];
  }
  const { high, gap } = panels(best);
  step = Math.max(8, Math.floor(step * 8) / 8);
  // The bowls take what is left.
  const left =
    best === 'split'
      ? height - Math.max(sideMe.offsetHeight, sideThem.offsetHeight)
      : best === 'column'
        ? (height - high - gap) / 2
        : (height - high - 2 * gap - step * BOX.h) / 2;
  setTray(left < TRAY.least ? 0 : Math.min(TRAY.most, Math.floor(left)));
  placeEl.style.width = `${step * BOX.w}px`;
  placeEl.style.height = `${step * BOX.h}px`;
  const at = boxOf(placeEl);
  const trays = { mine: boxOf(trayMe), theirs: boxOf(trayThem) };
  const now = JSON.stringify([innerWidth, innerHeight, devicePixelRatio, step, at, trays]);
  if (now === sized) return;
  sized = now;
  view.resize(innerWidth, innerHeight, step, at.x + at.w / 2, at.y + at.h / 2, trays);
  document.documentElement.style.setProperty('--cx', `${at.x + at.w / 2}px`);
  document.documentElement.style.setProperty('--cy', `${at.y + at.h / 2}px`);
  frame();
}

new ResizeObserver(layout).observe(table);
layout();
/** For browser tests: where a point is on the page, and whether anything still moves. */
Object.assign(window, {
  coVay: {
    at: (x: number, y: number) => view.onPage(y * (scene.state?.size ?? SIZE) + x),
    busy: () => view.busy,
  },
});

if (query.has('demo')) {
  me = query.get('as') === 'w' ? 'demo-w' : 'demo-b';
  applySettings({ volume: 1, muted: false, graphics: query.has('low') ? 'low' : 'high' });
  seats = demo(query, take);
  updateHud();
} else bridge.ready();

const guideSize = () => scene.state?.size ?? SIZE;
/** The player has a stone on the board. */
const stonePut = () => !!scene.state?.board.some((stone) => stone === scene.mine);
createGuide({
  id: 'co-vay',
  steps: [
    {
      text: 'Chạm một giao điểm để đặt quân.',
      at: () => boxOver([view.onPage(0), view.onPage(guideSize() ** 2 - 1)], view.step / 2),
      when: myTurn,
      done: () => scene.ghost?.chosen || stonePut(),
    },
    {
      text: 'Chạm lại chỗ đó hoặc bấm Đặt quân.',
      at: () => {
        const { left: x, top: y, width: w, height: h } = putBtn.getBoundingClientRect();
        const ghost = boxAround(
          view.onPage(scene.ghost?.point ?? 0),
          Math.max(view.step * 1.6, 30),
        );
        return w ? [ghost, { x, y, w, h }] : ghost;
      },
      when: () => myTurn() && !press && !!scene.ghost?.chosen,
      done: stonePut,
    },
    {
      text: 'Vây kín quân đối phương để bắt. Cuối ván, ai chiếm nhiều đất hơn thì thắng.',
      when: () => scene.state?.phase === 'play' && !press,
    },
  ],
});
