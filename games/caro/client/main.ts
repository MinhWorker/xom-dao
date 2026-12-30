/** Caro's client: draws the Match from the Hub's pushes and sends the player's marks. */
import {
  BRIDGE_RESET,
  BRIDGE_UNAVAILABLE,
  BridgeError,
  type BridgeSeat,
  type BridgeSettings,
  boxOver,
  createGameBridge,
  createGuide,
} from '@xomdao/bridge';
import { at, isDraw, markOf } from '../server/game/board.js';
import type { Mark, Point, State } from '../server/game/model.js';
import type { Demo } from './demo.js';
import { planOf } from './layout.js';
import { added, continues, grew } from './present.js';
import { type Cue, type Ending, type Scene, SceneView, STRUCK_MS } from './scene.js';
import { type Sound, Sounds } from './sound.js';
import { loadSprites } from './sprites.js';

/** How soon a Match that ended without a winner or a draw (aborted) hands over to the Hub. */
const ABORT_MS = 400;
/** How long a refusal stays on screen. */
const TOAST_MS = 2200;
/** The turn cue waits until the other side's ink is dry. */
const TURN_CUE_MS = 60;
/** Below this many CSS pixels a cell, a finger that stays down for a while aims with the loupe. */
const SMALL_CELL = 44;
const LOUPE_MS = 140;
const LOUPE = 116;

/** The part of a `match:state` push the client reads. */
interface MatchPush {
  matchId: string;
  status: 'loading' | 'playing' | 'over';
  view?: State;
  result?: { seats: { player: string; place: number }[] };
}

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = byId<HTMLCanvasElement>('board');
const table = document.querySelector('.table') as HTMLElement;
const space = byId('space');
const seatLeft = byId('seat-left');
const seatRight = byId('seat-right');
const veil = byId('veil');
const loupe = byId<HTMLCanvasElement>('loupe');
const toast = byId('toast');
const query = new URLSearchParams(location.search);

const view = new SceneView(canvas, await loadSprites());
const sounds = new Sounds();

let me = '';
let seats: BridgeSeat[] = [];
let status: MatchPush['status'] = 'loading';
/** The Match whose view the board shows, `null` from an `init` until the first push with a view. The
 * server's first pushes of a Match have none: its players are still loading. */
let viewed: string | null = null;
let doneSentFor: string | null = null;
let donePendingFor: string | null = null;
let doneTimer = 0;
let hidden = false;
let low = query.has('low');
/** The player's mark in the last Match shown, to tell them when sides swap. */
let lastMine: Mark | null = null;
/** The mark the player just made, until the server answers. */
let pending: Point | null = null;
/** When the last ink is dry, on the page's clock. */
let dryAt = 0;
/** How the Match ended, and when all of it has played. */
let ending: Ending | null = null;
let endsAt = 0;
/** Whether the cards tell who won: they wait until the line is struck. */
let told = true;
let toldTimer = 0;
let mouse: { x: number; y: number } | null = null;
let press: { id: number; from: Point | null; loupe: boolean; x: number; y: number } | null = null;
let pressTimer = 0;
const scene: Scene = { state: null, mine: null, aim: null, turn: null };

const cue = (name: Cue, delay: number) => sounds.play(name as Sound, Math.max(0, delay));

function applySettings(settings: BridgeSettings) {
  sounds.apply(settings);
  const next = settings.graphics === 'low' || query.has('low');
  if (next === low) return;
  low = next;
  layout();
}

const bridge = createGameBridge({
  onInit(init) {
    applySettings(init.settings);
    me = init.player.id;
    seats = init.room.seats;
    viewed = null;
    status = 'loading';
    clearTimeout(doneTimer);
    donePendingFor = null;
    const match = (init.match as State | null) ?? null;
    // Play goes on at once: after a reconnect no push may follow until someone moves.
    if (match) status = match.line || isDraw(match.board) ? 'over' : 'playing';
    show(match, false);
  },
  onMessage(event, data) {
    if (event === 'match:state') take(data as MatchPush);
  },
  onSettings: applySettings,
  onVisibility: pause,
});

function take(push: MatchPush) {
  const first = !!push.view && viewed !== push.matchId;
  // The first push after an `init` goes on from the Match that the `init` showed.
  const follows =
    viewed === null && !!scene.state && (!push.view || continues(scene.state, push.view));
  status = push.status;
  if (push.view) {
    viewed = push.matchId;
    if (first && !follows && !push.view.last) begin(push.view);
    else show(push.view, !first || follows);
  } else if (status !== 'over' && !follows) idle();
  if (first && status === 'playing' && scene.state && !scene.state.last && myTurn()) {
    sounds.play('turn', 500);
  }
  if (status === 'over') finish(push);
}

/** Mutes and stops every animation while the Hub's tab is hidden; redraws when it shows again. */
function pause(paused: boolean) {
  hidden = paused;
  sounds.setHidden(paused);
  document.documentElement.classList.toggle('paused', paused);
  if (!paused) frame();
  else if (raf) {
    cancelAnimationFrame(raf);
    raf = 0;
  }
}

/** Forgets how the last Match ended. */
function reset() {
  pending = null;
  ending = null;
  endsAt = dryAt = 0;
  told = true;
  clearTimeout(toldTimer);
  document.documentElement.classList.remove('lost');
}

/** A new Match is loading: the last one stays on the desk until its first view. */
function idle() {
  scene.aim = null;
  scene.turn = null;
  frame();
}

/** Lays out a new Match on a fresh sheet. */
function begin(state: State) {
  reset();
  const now = performance.now();
  view.begin(state.board, now, cue);
  scene.state = state;
  sides(state, true);
  updateSeats();
  refresh();
}

/** Shows a state; `animate` plays what changed since the last one. */
function show(state: State | null, animate: boolean) {
  const now = performance.now();
  const before = scene.state;
  scene.state = state;
  const news = state && animate && before ? added(before, state) : [];
  if (!state || !animate || !before || news.length > 1) {
    reset();
    view.settle(state?.board ?? null);
    if (state?.last) view.ring(state.last, 0);
  } else if (news[0]) moved(before, state, news[0], now);
  pending = null;
  if (state) sides(state, animate);
  const how = state && endingOf(state);
  if (state && how && !ending) end(state, how, animate);
  updateSeats();
  refresh();
}

/** Plays the mark `p` between two states, and what it brings. */
function moved(before: State, state: State, p: Point, now: number) {
  const mark = at(state.board, p) as Mark;
  const theirs = mark !== scene.mine;
  // The player's own is on the paper since the tap.
  if (!view.has(p)) dryAt = view.write(p, mark, false, now, cue);
  const dry = Math.max(now, dryAt);
  if (!state.line) view.ring(p, dry);
  if (grew(before, state)) view.grow(state.board, dry + 40, now, cue);
  if (theirs && status === 'playing' && state.turn === me && !endingOf(state)) {
    sounds.play('turn', dry - now + TURN_CUE_MS);
  }
}

/** Seats the player's mark on their side of the desk, and tells them when it changed. */
function sides(state: State, animate: boolean) {
  const mine = markOf(state, me);
  scene.mine = mine;
  view.seat(mine ?? 'X', performance.now(), animate);
  if (mine && lastMine && mine !== lastMine && status === 'playing' && !state.last) {
    say(mine === 'X' ? 'Đổi bên: bạn cầm X, đi trước' : 'Đổi bên: bạn cầm O');
    if (animate) sounds.play('pen');
  }
  if (mine) lastMine = mine;
}

/** How the Match on the board ended for this player, `null` while it goes on. */
function endingOf(state: State): Ending | null {
  if (state.line) {
    const winner = at(state.board, state.line[0] as Point);
    return !scene.mine ? 'watch' : winner === scene.mine ? 'win' : 'lose';
  }
  return isDraw(state.board) ? 'draw' : null;
}

/** Plays the end of the Match: the winning line, or the draw; at once on a redraw. */
function end(state: State, how: Ending, animate: boolean) {
  const now = performance.now();
  ending = how;
  const from = animate ? Math.max(now, dryAt) : 0;
  let until = 0;
  if (state.line) {
    until = view.win(state, state.line, how !== 'lose', from, cue);
    if (how === 'lose') dim(state.line, animate ? from + STRUCK_MS + 150 - now : 0);
  } else if (how === 'draw') until = view.tie(from, cue);
  else if (how === 'lose') until = now + 900;
  else if (animate) until = view.cheer(now, cue);
  endsAt = animate ? until : now;
  if (animate && state.line) {
    told = false;
    toldTimer = window.setTimeout(
      () => {
        told = true;
        updateSeats();
      },
      from + STRUCK_MS - now,
    );
  }
  if (animate)
    sounds.play(how === 'watch' ? 'win' : how, from - now + (state.line ? STRUCK_MS : 300));
}

let dimTimer = 0;
/** The light goes down around the line that beat the player. */
function dim(line: readonly Point[], delay: number) {
  clearTimeout(dimTimer);
  dimTimer = window.setTimeout(() => {
    if (ending !== 'lose') return;
    const [a, b] = [view.spot(line[0] as Point), view.spot(line[line.length - 1] as Point)];
    veil.style.setProperty('--line-x', `${(a.x + b.x) / 2}px`);
    veil.style.setProperty('--line-y', `${(a.y + b.y) / 2}px`);
    veil.style.setProperty('--line-r', `${Math.hypot(a.x - b.x, a.y - b.y) / 2 + a.cell * 0.7}px`);
    document.documentElement.classList.add('lost');
  }, delay);
}

/**
 * The Match is over: once its end has played out, tells the Hub, once per Match. The end starts
 * here when the last view did not show it (someone left), from the result.
 */
function finish(push: MatchPush) {
  const id = push.matchId;
  if (doneSentFor === id || donePendingFor === id) return;
  if (!ending && scene.state && push.result) {
    const places = push.result.seats;
    const mine = places.find((seat) => seat.player === me);
    const draw = places.every((seat) => seat.place === places[0]?.place);
    if (!draw) end(scene.state, !mine ? 'watch' : mine.place === 1 ? 'win' : 'lose', true);
    updateSeats();
    refresh();
  }
  const left = ending ? endsAt - performance.now() : ABORT_MS;
  donePendingFor = id;
  clearTimeout(doneTimer);
  doneTimer = window.setTimeout(
    () => {
      donePendingFor = null;
      doneSentFor = id;
      bridge.done();
    },
    Math.max(0, left),
  );
}

const myTurn = () =>
  status === 'playing' &&
  !!scene.state &&
  !pending &&
  ending === null &&
  scene.state.turn === me &&
  scene.mine !== null;

/** Fills the seat cards: the player's own on the left (X for a spectator), with the series score. */
function updateSeats() {
  const state = scene.state;
  const order = scene.mine === 'O' ? [1, 0] : [0, 1];
  for (const [el, index] of [
    [seatLeft, order[0]],
    [seatRight, order[1]],
  ] as const) {
    const id = state?.players[index as 0 | 1];
    el.hidden = !id;
    if (!id) {
      el.classList.remove('active', 'won');
      continue;
    }
    const mark = index ? 'O' : 'X';
    if (el.dataset.mark !== mark) {
      el.dataset.mark = mark;
      el.classList.remove('swapped');
      void el.offsetWidth;
      el.classList.add('swapped');
    }
    const seat = seats.find((s) => s.id === id);
    (el.querySelector('.name') as HTMLElement).textContent = seat?.name ?? '';
    showAvatar(el, seat);
    const wins = el.querySelector('.wins') as HTMLElement;
    const won = !!state.line && at(state.board, state.line[0] as Point) === mark;
    const score = String((state.wins?.[id] ?? 0) - (won && !told ? 1 : 0));
    if (wins.dataset.player === id && wins.textContent !== score) {
      wins.classList.remove('bump');
      void wins.offsetWidth;
      wins.classList.add('bump');
    }
    wins.dataset.player = id;
    wins.textContent = score;
    el.classList.toggle(
      'active',
      (won && told) || (status === 'playing' && ending === null && state.turn === id),
    );
    el.classList.toggle('won', won && told);
    (el.querySelector('.turn') as HTMLElement).textContent = won ? 'Thắng' : 'Đến lượt';
    el.classList.toggle('me', id === me);
    (el.querySelector('.swap') as HTMLElement).hidden = !(id === me && canSwap());
    (el.querySelector('.who') as HTMLElement).textContent = id === me ? 'Bạn' : '';
  }
}

/** The seat's account picture (the computer's own for a bot), its initial until it loads. */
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

/** What follows from the state: whose pen is up, and what the player points at. */
function refresh() {
  const { state } = scene;
  scene.turn =
    state && status === 'playing' && ending === null && !pending ? markOf(state, state.turn) : null;
  if (!press) aimMouse();
  else if (!myTurn()) letGo();
  frame();
}

let raf = 0;
function frame() {
  if (raf || hidden) return;
  raf = requestAnimationFrame(() => {
    raf = 0;
    const more = view.draw(scene, performance.now());
    if (press?.loupe) drawLoupe();
    if (more) frame();
  });
}

// ---- Pointing ----------------------------------------------------------------------------------

const cellAt = (x: number, y: number) =>
  scene.state ? view.cellAt(scene.state.board, x, y) : null;

/** Points the player's pen at the cell under the mouse. */
function aimMouse() {
  const cell = mouse && myTurn() ? cellAt(mouse.x, mouse.y) : null;
  scene.aim = cell && !view.has(cell) ? { cell, touch: false } : null;
  canvas.classList.toggle('aiming', !!scene.aim && view.hasPens);
}

/** Marks a cell: the player's pen writes at once, and the server's answer follows. */
function put(cell: Point) {
  if (!myTurn()) return;
  const now = performance.now();
  if (view.has(cell)) {
    view.poke(cell, now);
    sounds.play('refused');
    frame();
    return;
  }
  pending = cell;
  dryAt = view.write(cell, scene.mine as Mark, true, now, cue);
  updateSeats();
  refresh();
  if (played) {
    played.place(cell);
    return;
  }
  bridge.send('place', cell).catch((error: unknown) => {
    if (pending?.x === cell.x && pending.y === cell.y) {
      pending = null;
      view.erase(cell);
    }
    updateSeats();
    refresh();
    const refusal = error instanceof BridgeError ? error.code : '';
    if (refusal && refusal !== BRIDGE_RESET && refusal !== BRIDGE_UNAVAILABLE) {
      sounds.play('refused');
      say(refusal);
    }
  });
}

canvas.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'mouse') {
    mouse = { x: event.clientX, y: event.clientY };
    const before = scene.aim;
    aimMouse();
    const { aim } = scene;
    if (aim?.cell.x !== before?.cell.x || aim?.cell.y !== before?.cell.y) frame();
    return;
  }
  if (press?.id !== event.pointerId) return;
  press.x = event.clientX;
  press.y = event.clientY;
  aimFinger();
});

canvas.addEventListener('pointerleave', (event) => {
  if (event.pointerType !== 'mouse') return;
  mouse = null;
  refresh();
});

canvas.addEventListener('pointerdown', (event) => {
  if (event.pointerType === 'mouse') {
    if (event.button) return;
    mouse = { x: event.clientX, y: event.clientY };
    const cell = cellAt(event.clientX, event.clientY);
    if (cell) put(cell);
    return;
  }
  mouse = null;
  if (press || !myTurn()) return;
  const { clientX: x, clientY: y } = event;
  press = { id: event.pointerId, from: cellAt(x, y), loupe: false, x, y };
  canvas.setPointerCapture(event.pointerId);
  aimFinger();
  clearTimeout(pressTimer);
  pressTimer = window.setTimeout(openLoupe, LOUPE_MS);
});

/** A finger marks the cell where it is lifted. */
canvas.addEventListener('pointerup', (event) => {
  if (press?.id !== event.pointerId) return;
  const cell = cellAt(event.clientX, event.clientY);
  letGo();
  if (cell) put(cell);
  frame();
});

canvas.addEventListener('pointercancel', (event) => {
  if (press?.id !== event.pointerId) return;
  letGo();
  frame();
});

canvas.addEventListener('contextmenu', (event) => event.preventDefault());

function aimFinger() {
  if (!press) return;
  const cell = cellAt(press.x, press.y);
  scene.aim = cell && !view.has(cell) ? { cell, touch: true } : null;
  if (cell && press.from && (cell.x !== press.from.x || cell.y !== press.from.y)) openLoupe();
  frame();
}

function openLoupe() {
  if (!press || press.loupe || view.spot({ x: 0, y: 0 }).cell >= SMALL_CELL) return;
  press.loupe = true;
  frame();
}

function letGo() {
  clearTimeout(pressTimer);
  press = null;
  scene.aim = null;
  loupe.classList.remove('shown');
}

/** Shows what lies under the finger, above it (or beside it at the top of the screen). */
function drawLoupe() {
  if (!press) return;
  const size = Math.round(LOUPE * Math.min(devicePixelRatio || 1, 2));
  if (loupe.width !== size) loupe.width = loupe.height = size;
  view.magnify(loupe, press.x, press.y, 1.7);
  const above = press.y - LOUPE - 34;
  const beside = press.x > innerWidth / 2 ? press.x - LOUPE - 40 : press.x + 40;
  const x = above < 4 ? beside : press.x - LOUPE / 2;
  const left = Math.max(4, Math.min(innerWidth - LOUPE - 4, x));
  loupe.style.transform = `translate(${left}px, ${Math.max(4, above)}px)`;
  loupe.classList.add('shown');
}

/** Before the first mark, the player may hand the other side X or take it, with no question. */
const canSwap = () =>
  status === 'playing' &&
  !!scene.state &&
  !scene.state.last &&
  !pending &&
  ending === null &&
  scene.mine !== null;

for (const button of document.querySelectorAll<HTMLButtonElement>('.swap')) {
  button.addEventListener('click', () => {
    if (!canSwap()) return;
    button.disabled = true;
    bridge
      .send('swap', {})
      .catch((error: unknown) => {
        const refusal = error instanceof BridgeError ? error.code : '';
        if (refusal && refusal !== BRIDGE_RESET && refusal !== BRIDGE_UNAVAILABLE) say(refusal);
      })
      .finally(() => {
        button.disabled = false;
      });
  });
}

let toastTimer = 0;
/** Says something to the player, such as the server's refusal of a move. */
function say(message: string) {
  toast.textContent = message;
  toast.classList.add('shown');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('shown'), TOAST_MS);
}

/** Shares the window between the cards, the pens and the sheet. */
function layout() {
  if (query.has('splash')) return;
  const box = space.getBoundingClientRect();
  const [w, h] = [window.innerWidth, window.innerHeight];
  if (!w || !h) return;
  const plan = planOf(
    { x: box.left, y: box.top, w: box.width, h: box.height },
    matchMedia('(orientation: portrait)').matches,
    Math.min(w, h),
  );
  view.resize(w, h, plan, low);
  frame();
}

declare global {
  interface Window {
    /** Where the middle of a cell is on the page, for browser tests. */
    caro: { at(x: number, y: number): { x: number; y: number } };
  }
}
window.caro = { at: (x, y) => view.spot({ x, y }) };

// The cards stay hidden, but keep their room, until the first state: the sheet's place is known.
new ResizeObserver(layout).observe(table);
new ResizeObserver(layout).observe(space);
layout();

let played: Demo | null = null;
if (query.has('splash')) {
  const { splash } = await import('./splash.js');
  splash(view);
} else if (query.has('demo')) {
  const { demo } = await import('./demo.js');
  played = demo(query, take);
  me = played.me;
  seats = played.seats;
} else bridge.ready();

/** How many marks the player has on the sheet, the one under way included. */
const written = () =>
  (scene.state?.board.cells.filter((cell) => cell === scene.mine).length ?? 0) + (pending ? 1 : 0);
/** The whole sheet in the window. */
const sheetBox = () => {
  const { left, top, cols, rows } = (scene.state as State).board;
  const [a, b] = [
    view.spot({ x: left, y: top }),
    view.spot({ x: left + cols - 1, y: top + rows - 1 }),
  ];
  return boxOver([a, b], a.cell / 2);
};
createGuide({
  id: 'caro',
  steps: [
    {
      text: 'Chạm một ô trống để đánh dấu của bạn.',
      at: sheetBox,
      when: myTurn,
      done: () => written() > 0,
    },
    {
      text: 'Đủ 5 dấu liền nhau, ngang, dọc hay chéo, là thắng.',
      when: () => status === 'playing' && !ending,
    },
  ],
});
