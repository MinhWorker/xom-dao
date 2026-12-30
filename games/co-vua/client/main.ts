/** Cờ Vua's client: draws the Match from the Hub's pushes and sends the player's moves. */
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
import { findMove, fromOf, Position, sq64, toOf } from '../server/game/chess.js';
import type { Ending, State } from '../server/game/model.js';
import { demo, stage } from './demo.js';
import { type Arrangement, BOX, type Box, type Panels, squareIn } from './layout.js';
import { continues } from './present.js';
import { BoardView, type Cue, END_MS, type Scene } from './scene.js';
import { Sounds } from './sound.js';
import { column, row, Sprites } from './sprites.js';

const ABORT_MS = 600;
const TOAST_MS = 2200;
const CONFIRM_MS = 3000;
const DRAG_PX = 6;
/** The end starts this long after the last move has landed, and its words this long after that. */
const END_AFTER_MS = 420;
const WORDS_MS = 900;
const CALL_MS = 1500;
const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

interface MatchPush {
  matchId: string;
  status: 'loading' | 'playing' | 'over';
  view?: State;
  result?: { seats: { player: string; place: number }[] };
}

const canvas = document.getElementById('board') as HTMLCanvasElement;
const placeEl = document.getElementById('place') as HTMLElement;
const veil = document.getElementById('veil') as HTMLElement;
const promoEl = document.getElementById('promo') as HTMLElement;
const trayMe = document.getElementById('tray-me') as HTMLElement;
const trayThem = document.getElementById('tray-them') as HTMLElement;
const table = document.querySelector('.table') as HTMLElement;
const seatMe = document.getElementById('seat-me') as HTMLElement;
const seatThem = document.getElementById('seat-them') as HTMLElement;
const sideMe = document.getElementById('side-me') as HTMLElement;
const sideThem = document.getElementById('side-them') as HTMLElement;
const statusEl = document.getElementById('status') as HTMLElement;
const bannerEl = document.getElementById('banner') as HTMLElement;
const toastEl = document.getElementById('toast') as HTMLElement;
const drawBtn = document.getElementById('draw') as HTMLButtonElement;
const declineBtn = document.getElementById('decline') as HTMLButtonElement;
const resignBtn = document.getElementById('resign') as HTMLButtonElement;
const query = new URLSearchParams(location.search);
const sprites = await Sprites.load();
const view = new BoardView(canvas, sprites);
const sounds = new Sounds();

let me = '';
let seats: BridgeSeat[] = [];
let matchId: string | null = null;
let status: MatchPush['status'] = 'loading';
/** The Match whose view the board shows, `null` from an `init` until the first push with a view. The
 * server's first pushes of a Match have none: its players are still loading. */
let viewed: string | null = null;
let doneFor: string | null = null;
let doneTimer = 0;
let hidden = false;
let sending = false;
let resignArmed = 0;
/** The state the server last sent, under any move shown before the server answers. */
let confirmed: State | null = null;
const scene: Scene = {
  state: null,
  flipped: false,
  picked: null,
  targets: new Set(),
  hints: true,
  drag: null,
  promo: null,
};
/** When the end began, on the page's clock. */
let overAt: number | null = null;
/** When the last move played will have landed. */
let landsAt = 0;

const applySettings = (settings: BridgeSettings) => {
  sounds.apply(settings);
  scene.hints = settings.preferences?.hints !== false;
  if (low !== (settings.graphics === 'low')) {
    low = settings.graphics === 'low';
    view.setGraphics(low);
    document.documentElement.classList.toggle('low', low);
    sized = '';
    layout();
  }
  frame();
};
let low = false;
let sized = '';

/** Plays what a move sounds like as it happens. */
const cue = (name: Cue, delay: number) => sounds.play(name, Math.max(0, delay));

const bridge = createGameBridge({
  onInit(init) {
    applySettings(init.settings);
    me = init.player.id;
    seats = init.room.seats;
    matchId = null;
    viewed = null;
    status = 'loading';
    clearTimeout(doneTimer);
    reset();
    scene.state = null;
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

/** Takes a push of the Match; a new Match sets its pieces out first. */
function take(push: MatchPush) {
  const first = !!push.view && viewed !== push.matchId;
  // The first push after an `init` goes on from the Match that the `init` showed.
  const follows = viewed === null && !!confirmed && (!push.view || continues(confirmed, push.view));
  if ((first || push.matchId !== matchId) && !follows) reset();
  matchId = push.matchId;
  status = push.status;
  if (push.view) {
    viewed = push.matchId;
    confirmed = push.view;
    show(push.view, !first || follows);
    if (first && !push.view.sans.length && push.view.phase === 'play') {
      view.setup(push.view, scene.flipped, performance.now());
      cue('setup', 60);
    }
  }
  if (status === 'over') finish(push);
}

function reset() {
  view.settle();
  overAt = null;
  landsAt = 0;
  scene.drag = null;
  press = null;
  closePromo();
  unpick();
  clearTimeout(bannerTimer);
  clearTimeout(wordsTimer);
  clearTimeout(callTimer);
  bannerEl.classList.remove('shown');
  statusEl.classList.remove('shown');
  veil.classList.remove('shown');
}

const white = (state: State) => state.turn === state.players[0];
const positionOf = (state: State) =>
  Position.from(
    state.board,
    white(state) ? 'w' : 'b',
    state.castling,
    state.ep,
    state.half,
    state.full,
  );
const colourOf = (state: State, id: string) =>
  state.players[0] === id ? 'white' : state.players[1] === id ? 'black' : null;
const isMine = (state: State, piece: string) =>
  piece !== '.' && (piece === piece.toUpperCase()) === (colourOf(state, me) === 'white');

/** Shows a state; `animate` slides the move made since the last one and plays its sound. */
function show(state: State | null, animate: boolean) {
  const before = scene.state;
  scene.flipped = !!state && colourOf(state, me) === 'black';
  if (state && before && animate && state.sans.length === before.sans.length + 1 && state.last) {
    played(before, state, null);
  } else if (state && before && state.sans.length !== before.sans.length) view.settle();
  if (
    state &&
    before &&
    animate &&
    state.offer &&
    state.offer !== before.offer &&
    state.offer !== me &&
    colourOf(state, me)
  ) {
    sounds.play('offer');
    say('Đối thủ cầu hoà');
  }
  if (
    state &&
    before?.offer === me &&
    !state.offer &&
    state.phase === 'play' &&
    state.sans.length === before.sans.length
  )
    say('Đối thủ không đồng ý hoà');
  scene.state = state;
  if (state && state.phase === 'over' && before?.phase !== 'over') end(state, animate && !!before);
  if (
    scene.picked !== null &&
    !(state && myTurn() && isMine(state, state.board[scene.picked] ?? '.'))
  )
    unpick();
  updateHud();
  frame();
}

/** Plays the move from `before` to `after`, from the `hand` when it was dragged there. */
function played(before: State, after: State, hand: { x: number; y: number } | null) {
  const last = after.last;
  if (!last) return;
  const piece = before.board[last.from] as string;
  let taken: { at: number; piece: string } | undefined;
  if (before.board[last.to] !== '.')
    taken = { at: last.to, piece: before.board[last.to] as string };
  else if (last.capture) {
    const at = (last.from & ~7) | (last.to & 7);
    taken = { at, piece: before.board[at] as string };
  }
  const rook = last.rook && { ...last.rook, piece: before.board[last.rook.from] as string };
  const became = last.san.includes('=') ? (after.board[last.to] as string) : undefined;
  const now = performance.now();
  const ms = view.play(
    { piece, from: last.from, to: last.to, became, rook, taken },
    after,
    scene.flipped,
    now,
    hand && view.handSpot(hand),
    cue,
  );
  landsAt = now + ms;
  if (last.check) {
    view.check(after, scene.flipped, now, ms - 40);
    if (after.phase !== 'over') {
      sounds.play('check', ms);
      call(after, ms);
    }
  }
}

let callTimer = 0;
/** Calls out the check over the king's head, `delay` ms from now. */
function call(state: State, delay: number) {
  clearTimeout(callTimer);
  callTimer = window.setTimeout(() => {
    const king = state.board.indexOf(state.turn === state.players[0] ? 'K' : 'k');
    const at = view.onPage(king, scene.flipped, 1.9);
    const half = 60;
    statusEl.style.left = `${Math.max(half, Math.min(innerWidth - half, at.x))}px`;
    statusEl.style.top = `${Math.max(26, at.y)}px`;
    statusEl.textContent = 'Chiếu!';
    statusEl.classList.add('shown');
    callTimer = window.setTimeout(() => {
      statusEl.classList.remove('shown');
      callTimer = window.setTimeout(() => {
        statusEl.textContent = '';
      }, 250);
    }, CALL_MS);
  }, delay);
}

const ENDINGS: Record<Ending, string> = {
  checkmate: 'Chiếu hết',
  stalemate: 'Hoà vì hết nước đi',
  repetition: 'Hoà vì lặp lại thế cờ',
  fifty: 'Hoà theo luật 50 nước',
  material: 'Hoà vì không đủ quân chiếu hết',
  agreement: 'Hai bên đồng ý hoà',
  resign: '',
  leave: 'Đối thủ đã rời bàn',
};

/** The end of the Match: the result shows once the last move settles. */
function end(state: State, animate: boolean) {
  const now = performance.now();
  const delay = Math.max(0, landsAt - now) + (animate ? END_AFTER_MS : 0);
  overAt = animate ? now + delay : now - END_MS;
  closePromo();
  const mine = colourOf(state, me);
  const winner = state.winner;
  const by = winner ? colourOf(state, winner) : null;
  const name = (c: string | null) => (c === 'white' ? 'Trắng' : 'Đen');
  let detail = state.ending ? ENDINGS[state.ending] : '';
  const loser = name(by === 'white' ? 'black' : 'white');
  if (state.ending === 'resign') detail = `${loser} xin thua`;
  if (state.ending === 'leave' && !mine) detail = `${loser} đã rời bàn`;
  const title = !winner ? 'Hoà' : mine ? (winner === me ? 'Thắng!' : 'Thua') : `${name(by)} thắng`;
  const words = () => {
    told = true;
    updateHud();
    const king = winner ? state.board.indexOf(by === 'white' ? 'k' : 'K') : -1;
    const at =
      king < 0 ? { x: innerWidth / 2, y: innerHeight / 2 } : view.onPage(king, scene.flipped);
    veil.style.setProperty('--x', `${at.x}px`);
    veil.style.setProperty('--y', `${at.y}px`);
    veil.style.setProperty('--r', `${view.square * 1.7}px`);
    veil.classList.add('shown');
    bannerEl.dataset.tone = !winner ? 'draw' : mine && winner !== me ? 'lose' : 'win';
    banner(title, detail, END_MS + 1200);
  };
  told = false;
  if (!animate) {
    view.ended(state);
    words();
    return;
  }
  view.end(state, scene.flipped, now, delay, !mine || winner === me);
  clearTimeout(wordsTimer);
  wordsTimer = window.setTimeout(words, delay + (winner ? WORDS_MS : 300));
  if (winner) sounds.play('topple', delay + 330);
  sounds.play(
    !winner ? 'draw' : !mine || winner === me ? 'win' : 'lose',
    delay + (winner ? 820 : 200),
  );
}
let wordsTimer = 0;
/** Whether the end of the Match has been told: the cards wait for the king to fall. */
let told = true;

/** Tells the Hub once the end has shown, once per Match. */
function finish(push: MatchPush) {
  const id = push.matchId;
  if (doneFor === id) return;
  doneFor = id;
  if (overAt === null) {
    const mine = push.result?.seats.find((s) => s.player === me);
    if (mine) banner(mine.place === 1 ? 'Thắng!' : 'Thua', '', END_MS);
  }
  const left = overAt === null ? ABORT_MS : overAt + END_MS + 600 - performance.now();
  clearTimeout(doneTimer);
  doneTimer = window.setTimeout(() => bridge.done(), Math.max(0, left));
}

function myTurn() {
  const state = scene.state;
  return status === 'playing' && !!state && state.phase === 'play' && state.turn === me && !sending;
}

/** Material ahead for each side, from what is left on the board. */
function material(board: string) {
  let w = 0;
  let b = 0;
  for (const ch of board) {
    if (ch === '.') continue;
    const v = VALUE[ch.toLowerCase()] ?? 0;
    if (ch === ch.toUpperCase()) w += v;
    else b += v;
  }
  return { white: w - b, black: b - w };
}

/** Fills both cards and the buttons. */
function updateHud() {
  const state = scene.state;
  const seated = !!state && !!colourOf(state, me);
  const meId = seated ? me : state?.players[0];
  const themId = state
    ? state.players[0] === meId
      ? state.players[1]
      : state.players[0]
    : undefined;
  const ahead = state ? material(state.board) : null;
  for (const [card, id] of [
    [seatMe, meId],
    [seatThem, themId],
  ] as const) {
    card.hidden = !id || !state;
    if (!id || !state) continue;
    const colour = colourOf(state, id) as 'white' | 'black';
    card.dataset.stone = colour;
    const seat = seats.find((s) => s.id === id);
    (card.querySelector('.name') as HTMLElement).textContent = seat?.name ?? '';
    (card.querySelector('.who') as HTMLElement).textContent =
      id === me ? 'Bạn' : seat?.bot ? 'Máy' : '';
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
    const lead = ahead?.[colour] ?? 0;
    (card.querySelector('.tally') as HTMLElement).textContent = lead > 0 ? `+${lead}` : '';
    const offered = state.phase === 'play' && state.offer === id;
    card.classList.toggle('active', (won && told) || (state.phase === 'play' && state.turn === id));
    card.classList.toggle('won', won && told);
    (card.querySelector('.turn') as HTMLElement).textContent = won ? 'Thắng' : 'Đến lượt';
    (card.querySelector('.offer') as HTMLElement).hidden = !offered;
  }
  const live = seated && status === 'playing' && state?.phase === 'play';
  const theirOffer = live && !!state?.offer && state.offer !== me;
  const myOffer = live && state?.offer === me;
  drawBtn.hidden = resignBtn.hidden = !live;
  declineBtn.hidden = !theirOffer;
  drawBtn.textContent = theirOffer ? 'Đồng ý hoà' : myOffer ? 'Đã cầu hoà' : 'Cầu hoà';
  drawBtn.classList.toggle('primary', theirOffer);
  drawBtn.classList.toggle('done', myOffer);
  drawBtn.disabled = myOffer || sending || (state?.sans.length ?? 0) < 2;
  declineBtn.disabled = resignBtn.disabled = sending;
  if (!resignArmed) resignBtn.textContent = 'Xin thua';
  // The panels' heights only follow what is in them.
  const panels = [!!state, live, theirOffer].join();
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
    if (view.draw(scene, now)) frame();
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

/** Sends an event; a refusal shows, unless the Hub explains it itself. */
function send(event: string, payload: object) {
  sending = true;
  updateHud();
  return bridge
    .send(event, payload)
    .catch((error: unknown) => {
      if (confirmed && scene.state !== confirmed) {
        const wrong = scene.state?.last;
        view.settle();
        show(confirmed, false);
        // The piece goes back where it came from.
        if (wrong)
          view.back(
            confirmed.board[wrong.from] as string,
            wrong.from,
            view.centre(wrong.to, scene.flipped),
            scene.flipped,
            performance.now(),
          );
      }
      const code = error instanceof BridgeError ? error.code : '';
      if (code && code !== BRIDGE_RESET && code !== BRIDGE_UNAVAILABLE) {
        sounds.play('refused');
        say(code);
      }
    })
    .finally(() => {
      sending = false;
      updateHud();
      frame();
    });
}

function pick(square: number) {
  const state = scene.state as State;
  const pos = positionOf(state);
  scene.picked = square;
  scene.targets = new Set(
    pos
      .legal()
      .filter((m) => sq64(fromOf(m)) === square)
      .map((m) => sq64(toOf(m))),
  );
}

function unpick() {
  scene.picked = null;
  scene.targets = new Set();
}

/** Asks what the pawn becomes, beside the square it goes to. */
function askPromo(from: number, to: number) {
  scene.promo = { from, to };
  scene.targets = new Set([to]);
  const white = scene.state?.board[from] === 'P';
  const at = view.onPage(to, scene.flipped);
  const size = Math.max(52, Math.min(76, view.square * 1.1));
  promoEl.style.setProperty('--size', `${size}px`);
  const half = size * 2 + 14;
  promoEl.style.left = `${Math.max(half + 6, Math.min(innerWidth - half - 6, at.x))}px`;
  promoEl.style.top = `${at.y + view.square * 0.62}px`;
  promoEl.replaceChildren(
    ...PROMOS.map(([kind, name]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-label', name);
      const piece = white ? kind.toUpperCase() : kind;
      button.style.setProperty('--col', String(column(piece)));
      button.style.setProperty('--row', String(row(piece)));
      button.addEventListener('click', () => {
        closePromo();
        move(from, to, null, kind);
      });
      return button;
    }),
  );
  promoEl.hidden = false;
}
const PROMOS = [
  ['q', 'Hậu'],
  ['n', 'Mã'],
  ['r', 'Xe'],
  ['b', 'Tượng'],
] as const;

function closePromo() {
  if (!scene.promo) return;
  scene.promo = null;
  scene.targets = new Set();
  promoEl.hidden = true;
}

/** Plays a move at once on the board, then sends it; a pawn on the last row asks for its piece. */
function move(from: number, to: number, hand: { x: number; y: number } | null, promo?: string) {
  const state = scene.state as State;
  const piece = state.board[from] ?? '.';
  if (!promo && piece.toLowerCase() === 'p' && (to < 8 || to >= 56)) {
    if (hand) view.back(piece, from, view.handSpot(hand), scene.flipped, performance.now());
    unpick();
    askPromo(from, to);
    frame();
    return;
  }
  const pos = positionOf(state);
  const m = findMove(pos, from, to, promo);
  unpick();
  if (m === null) return;
  const san = pos.san(m);
  const capture = state.board[to] !== '.' || san.includes('x');
  pos.make(m);
  const check = pos.inCheck();
  const after: State = {
    ...state,
    board: pos.boardString(),
    turn: state.players[0] === state.turn ? state.players[1] : state.players[0],
    sans: [...state.sans, san],
    last: { from, to, san, capture, check },
    offer: null,
  };
  if (san.startsWith('O-O')) {
    const row = from - (from % 8);
    (after.last as NonNullable<State['last']>).rook = san.startsWith('O-O-O')
      ? { from: row, to: row + 3 }
      : { from: row + 7, to: row + 5 };
  }
  played(state, after, hand);
  scene.state = after;
  updateHud();
  frame();
  void send('move', { from, to, ...(promo && { promo }) });
}

/** What a press at a page position means: a square the picked piece may go to, else a piece of the
 * player's own, else nothing. */
function squareFor(x: number, y: number): number | null {
  const state = scene.state as State;
  const near = view.squaresAt(x, y, state, scene.flipped);
  return (
    near.find((i) => scene.targets.has(i)) ??
    near.find((i) => isMine(state, state.board[i] ?? '.')) ??
    null
  );
}

let press: { id: number; x: number; y: number; square: number; was: number | null } | null = null;

canvas.addEventListener('pointerdown', (event) => {
  const state = scene.state;
  if (!state || status !== 'playing' || !colourOf(state, me) || press) return;
  if (scene.promo) {
    closePromo();
    frame();
    return;
  }
  if (!myTurn()) return;
  const [x, y] = [event.clientX, event.clientY];
  const square = squareFor(x, y);
  if (square !== null && scene.picked !== null && scene.targets.has(square)) {
    move(scene.picked, square, null);
    return;
  }
  if (square !== null && isMine(state, state.board[square] ?? '.')) {
    const was = scene.picked;
    pick(square);
    sounds.play('pick');
    press = { id: event.pointerId, x, y, square, was };
    canvas.setPointerCapture(event.pointerId);
  } else unpick();
  frame();
});

canvas.addEventListener('pointermove', (event) => {
  const [x, y] = [event.clientX, event.clientY];
  if (!press) {
    if (event.pointerType !== 'mouse' || !scene.state) return;
    const square = myTurn() ? squareFor(x, y) : null;
    const live =
      square !== null &&
      (scene.targets.has(square) || isMine(scene.state, scene.state.board[square] ?? '.'));
    canvas.style.cursor = live ? 'pointer' : '';
    return;
  }
  if (event.pointerId !== press.id) return;
  if (!scene.drag && Math.hypot(x - press.x, y - press.y) < DRAG_PX) return;
  scene.drag = { from: press.square, x, y };
  canvas.style.cursor = 'grabbing';
  frame();
});

const release = (event: PointerEvent) => {
  if (event.pointerId !== press?.id) return;
  const start = press;
  press = null;
  canvas.style.cursor = '';
  const { drag, state } = scene;
  if (drag && state) {
    scene.drag = null;
    const hand = { x: event.clientX, y: event.clientY };
    const square = view.squareAt(hand.x, hand.y, scene.flipped);
    if (square !== null && scene.targets.has(square) && myTurn()) move(start.square, square, hand);
    else {
      const piece = state.board[start.square] as string;
      view.back(piece, start.square, view.handSpot(hand), scene.flipped, performance.now());
    }
  } else if (start.was === start.square) unpick();
  frame();
};
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', (event) => {
  if (event.pointerId !== press?.id) return;
  press = null;
  scene.drag = null;
  frame();
});

drawBtn.addEventListener('click', () => void send('draw', {}));
declineBtn.addEventListener('click', () => void send('decline', {}));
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

const boxOf = (el: HTMLElement): Box => {
  const { left, top, width, height } = el.getBoundingClientRect();
  return { x: left, y: top, w: width, h: height };
};

/** What the panels take in `arrangement`, measured as the page lays them out in it. */
function panels(arrangement: Arrangement): Panels {
  table.dataset.layout = arrangement;
  const style = getComputedStyle(table);
  const both = sideMe.offsetHeight + sideThem.offsetHeight;
  return {
    side: parseFloat(style.getPropertyValue('--side')),
    gap: parseFloat(style.columnGap) || 0,
    stacked: both,
    columned: both,
  };
}

/** Picks the arrangement that leaves the board the most room and lays the board out in it. */
function layout() {
  const style = getComputedStyle(table);
  const width = table.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const height =
    table.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  let best: Arrangement = 'split';
  let square = 0;
  for (const arrangement of ['split', 'column', 'stack'] as const) {
    const fits = squareIn(arrangement, width, height, panels(arrangement));
    if (fits > square * 1.02) [best, square] = [arrangement, fits];
  }
  table.dataset.layout = best;
  square = Math.max(14, Math.floor(square * 4) / 4);
  placeEl.style.width = `${square * BOX.w}px`;
  placeEl.style.height = `${square * BOX.h}px`;
  document.documentElement.style.setProperty('--board', `${square * BOX.w}px`);
  const at = boxOf(placeEl);
  const trays = { mine: boxOf(trayMe), theirs: boxOf(trayThem) };
  // The bare table: between the panels in a column, or under the far one at the side.
  const [mine, them] = [boxOf(sideMe), boxOf(sideThem)];
  const top = them.y + them.h;
  const spare: Box = {
    x: them.x,
    y: top,
    w: them.w,
    h: best === 'stack' ? 0 : (best === 'column' ? mine.y : innerHeight) - top,
  };
  const now = JSON.stringify([innerWidth, innerHeight, devicePixelRatio, square, at, trays]);
  if (now === sized) return;
  sized = now;
  view.resize(
    innerWidth,
    innerHeight,
    square,
    at.x + at.w / 2,
    at.y + square * BOX.up,
    trays,
    spare,
  );
  document.documentElement.style.setProperty('--cx', `${at.x + at.w / 2}px`);
  document.documentElement.style.setProperty('--cy', `${at.y + at.h / 2}px`);
  if (scene.promo) closePromo();
  frame();
}

new ResizeObserver(layout).observe(table);
layout();
void document.fonts.load('800 16px "Be Vietnam Pro"', 'a1').then(() => {
  view.repaint();
  frame();
});
/** For browser tests: where a square is on the page, and whether anything still moves. */
const tools = {
  at: (square: number) => view.onPage(square, scene.flipped),
  busy: () => view.busy,
};
Object.assign(window, { coVua: tools });

const staged = query.get('stage');
if (staged || query.has('demo')) {
  me = query.get('as') === 'b' ? 'demo-b' : 'demo-w';
  applySettings({
    volume: 1,
    muted: false,
    graphics: query.has('low') ? 'low' : 'high',
  } as BridgeSettings);
  if (staged) {
    const { seats: sitting, next } = stage(staged, (query.get('moves') ?? '').split(','), take);
    seats = sitting;
    Object.assign(tools, { go: next });
    updateHud();
  } else seats = demo(Number(query.get('demo')) || 1, take);
} else bridge.ready();

/** Where a square and the piece on it are in the window. */
const squareBox = (square: number) => {
  const { x, y } = view.onPage(square, scene.flipped);
  return boxAround({ x, y: y - view.square * 0.2 }, view.square, view.square * 1.4);
};
const movable = () => [
  ...new Set(
    positionOf(scene.state as State)
      .legal()
      .map((m) => sq64(fromOf(m))),
  ),
];
let guideFrom = 0;
createGuide({
  id: 'co-vua',
  steps: [
    {
      text: 'Chạm một quân của bạn để chọn.',
      at: () => {
        const boxes = movable().map(squareBox);
        return boxOver(
          boxes.flatMap(({ x, y, w, h }) => [
            { x, y },
            { x: x + w, y: y + h },
          ]),
        );
      },
      when: () => {
        guideFrom = scene.state?.sans.length ?? 0;
        return myTurn();
      },
      done: () => scene.picked !== null,
    },
    {
      text: 'Chạm ô sáng để đi tới đó.',
      at: () => [...scene.targets].map(squareBox),
      when: () => myTurn() && scene.picked !== null && !scene.drag,
      done: () => (scene.state?.sans.length ?? 0) > guideFrom,
    },
    {
      text: 'Chiếu hết vua đối phương là thắng.',
      at: () => {
        const king = isMine(scene.state as State, 'K') ? 'k' : 'K';
        return squareBox((scene.state as State).board.indexOf(king));
      },
      when: () => status === 'playing' && scene.state?.phase === 'play',
    },
  ],
});
