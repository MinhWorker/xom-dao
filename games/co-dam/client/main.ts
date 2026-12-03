/**
 * Cờ Đam's client: plays the Hub's pushes one after another on the Three.js board and sends the
 * player's moves. A tap picks a piece, a second tap on a marked square plays it; when two
 * captures end on the same square, the board asks for the next landing first.
 */
import {
  BRIDGE_RESET,
  BRIDGE_UNAVAILABLE,
  BridgeError,
  type BridgeSeat,
  type BridgeSettings,
  createGameBridge,
} from '@xomdao/bridge';
import { sideOf, turnSide } from '../server/game/CoDamGame.js';
import type { Ending, Move, State } from '../server/game/model.js';
import { legalMoves, play } from '../server/game/rules.js';
import { BoardView } from './scene.js';
import { Sounds } from './sound.js';

const TOAST_MS = 2200;
const CONFIRM_MS = 3000;
/** How long the end shows before the Hub's results. */
const END_MS = 3200;

interface MatchPush {
  matchId: string;
  status: 'loading' | 'playing' | 'over';
  view?: State;
  result?: { seats: { player: string; place: number }[] };
}

const canvas = document.getElementById('board') as HTMLCanvasElement;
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
const board = new BoardView(canvas);
const sounds = new Sounds();

let me = '';
let seats: BridgeSeat[] = [];
let matchId: string | null = null;
let status: MatchPush['status'] = 'loading';
let doneFor: string | null = null;
let doneTimer = 0;
let sending = false;
let busy = false;
let resignArmed = 0;
let hints = true;
/** What the board shows. */
let shown: State | null = null;
/** The state the server last sent, under a move played before the server answers. */
let confirmed: State | null = null;
/** The path of the move played ahead of the server, until its push arrives. */
let ahead: number[] | null = null;
/** The picked piece's path so far (its square first), or null. */
let prefix: number[] | null = null;
const queue: MatchPush[] = [];
/** The player's own move, while it plays on the board. */
let local: Promise<void> = Promise.resolve();

const applySettings = (settings: BridgeSettings) => {
  sounds.apply(settings);
  board.setGraphics(settings.graphics === 'low');
  hints = settings.preferences?.hints !== false;
  refresh();
};

const bridge = createGameBridge({
  onInit(init) {
    applySettings(init.settings);
    me = init.player.id;
    seats = init.room.seats;
    matchId = null;
    status = 'loading';
    queue.length = 0;
    clearTimeout(doneTimer);
    ahead = null;
    prefix = null;
    bannerEl.classList.remove('shown');
    const match = (init.match as State | null) ?? null;
    if (match) status = match.phase === 'over' ? 'over' : 'playing';
    confirmed = shown = match;
    board.setFlipped(!!match && sideOf(match, me) === 'w' && match.players.includes(me));
    if (match) board.setBoard(match.board);
    if (match?.phase === 'over') end(match, false);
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
    board.pause(paused);
    document.documentElement.classList.toggle('paused', paused);
  },
});

const seated = (state: State | null) => !!state && state.players.includes(me);
const myTurn = () =>
  status === 'playing' &&
  !!shown &&
  shown.phase === 'play' &&
  shown.turn === me &&
  !sending &&
  !busy &&
  !ahead &&
  !queue.length;
const myMoves = (): Move[] => (myTurn() && shown ? legalMoves(shown.board, turnSide(shown)) : []);

/** Plays queued pushes one after another. */
async function pump() {
  if (busy) return;
  busy = true;
  refresh();
  try {
    while (queue.length) {
      await local;
      const push = queue.shift() as MatchPush;
      const fresh = push.matchId !== matchId;
      matchId = push.matchId;
      status = push.status;
      const v = push.view;
      if (fresh) {
        clearTimeout(doneTimer);
        bannerEl.classList.remove('shown');
        ahead = null;
        prefix = null;
        if (v) {
          confirmed = shown = v;
          board.setFlipped(seated(v) && sideOf(v, me) === 'w');
          board.setBoard(v.board);
          if (v.plies === 0 && v.phase === 'play' && seated(v))
            banner(v.turn === me ? 'Bạn đi trước' : 'Đối thủ đi trước', '', 1300);
        }
      } else if (v) {
        confirmed = v;
        const before = shown;
        const last = v.last;
        if (ahead && last && samePath(ahead, last.path)) {
          ahead = null;
        } else if (before && last && v.plies === before.plies + 1) {
          ahead = null;
          await animate(before, v);
        } else {
          ahead = null;
          board.setBoard(v.board);
        }
        if (before && v.offer && v.offer !== before.offer && v.offer !== me && seated(v)) {
          sounds.play('offer');
          say('Đối thủ cầu hoà');
        }
        if (before?.offer === me && !v.offer && v.phase === 'play' && v.plies === before.plies)
          say('Đối thủ không đồng ý hoà');
        if (v.phase === 'over' && before?.phase !== 'over') end(v, true);
        shown = v;
        board.setBoard(v.board);
      }
      if (push.status === 'over') finish(push);
      refresh();
    }
  } finally {
    busy = false;
    refresh();
  }
}

const samePath = (a: number[], b: number[]) =>
  a.length === b.length && a.every((s, i) => s === b[i]);

/** Plays the move from `before` to `after` on the board, with its sounds. */
async function animate(before: State, after: State) {
  const last = after.last;
  if (!last) return;
  board.setMarks({ picked: null, targets: [], hops: [], movable: [], last: [] });
  const mine = before.turn === me;
  await board.move(last.path, last.captures, last.crowned, (cue) => {
    if (cue === 'take') sounds.play('capture');
    else if (cue === 'crown') sounds.play('crown');
    else if (!last.captures.length) sounds.play(mine ? 'move' : 'other');
  });
}

const ENDINGS: Record<Ending, string> = {
  blocked: '',
  repetition: 'Hoà vì lặp lại thế cờ',
  quiet: 'Hoà vì 40 nước không ăn quân',
  agreement: 'Hai bên đồng ý hoà',
  resign: '',
  leave: 'Đối thủ đã rời bàn',
};

/** The end of the Match: the result shows once the last move settles. */
function end(state: State, sound: boolean) {
  const winner = state.winner;
  const name = (id: string) => (sideOf(state, id) === 'b' ? 'Đen' : 'Trắng');
  let detail = state.ending ? ENDINGS[state.ending] : '';
  if (state.ending === 'blocked' && winner) {
    const loser = state.players[0] === winner ? 'w' : 'b';
    const left = [...state.board].some((c) => c.toLowerCase() === loser);
    detail = left ? 'Hết nước đi' : 'Hết quân';
  }
  if (state.ending === 'resign' && winner)
    detail = `${name(state.players[0] === winner ? state.players[1] : state.players[0])} xin thua`;
  const mine = seated(state);
  const title = !winner
    ? 'Hoà'
    : mine
      ? winner === me
        ? 'Thắng!'
        : 'Thua'
      : `${name(winner)} thắng`;
  banner(title, detail, END_MS + 1200);
  if (sound) sounds.play(!winner ? 'draw' : !mine || winner === me ? 'win' : 'lose');
}

/** Tells the Hub once the end has shown, once per Match. */
function finish(push: MatchPush) {
  if (doneFor === push.matchId) return;
  doneFor = push.matchId;
  if (!push.view && shown?.phase !== 'over') {
    const mine = push.result?.seats.find((s) => s.player === me);
    if (mine) banner(mine.place === 1 ? 'Thắng!' : 'Thua', '', END_MS);
  }
  clearTimeout(doneTimer);
  doneTimer = window.setTimeout(() => bridge.done(), END_MS);
}

/** Fills the cards, the buttons and the marks on the board. */
function refresh() {
  updateHud();
  if (busy && !ahead) return;
  const state = shown;
  const moves = myMoves();
  if (prefix && !moves.some((m) => startsWith(m.path, prefix as number[]))) prefix = null;
  const lastPath = state?.last ? state.last.path : [];
  const marks = {
    picked: prefix ? (prefix[0] as number) : null,
    targets: [] as number[],
    hops: [] as number[],
    movable: [] as number[],
    last: ahead
      ? []
      : [lastPath[0] as number, lastPath[lastPath.length - 1] as number].filter(
          (s) => s !== undefined,
        ),
  };
  if (prefix) {
    const { finals, hops } = choicesOf(moves, prefix);
    marks.targets = hints ? [...finals.keys()] : [];
    marks.hops = hints ? hops : [];
    if (prefix.length > 1) marks.hops = [...marks.hops, ...prefix.slice(1)];
  } else if (hints && moves.length) {
    marks.movable = [
      ...new Set(moves.filter((m) => m.captures.length).map((m) => m.path[0] as number)),
    ];
  }
  board.setMarks(marks);
}

const startsWith = (path: number[], head: number[]) => head.every((s, i) => path[i] === s);

/** Where a tap can go next: squares that finish exactly one move, and landings on the way. */
function choicesOf(moves: Move[], head: number[]) {
  const live = moves.filter((m) => m.path.length > head.length && startsWith(m.path, head));
  const byFinal = new Map<number, Move[]>();
  for (const m of live) {
    const end = m.path[m.path.length - 1] as number;
    byFinal.set(end, [...(byFinal.get(end) ?? []), m]);
  }
  const finals = new Map<number, Move>();
  const hops = new Set<number>();
  for (const [sq, list] of byFinal) {
    if (list.length === 1) finals.set(sq, list[0] as Move);
    else for (const m of list) hops.add(m.path[head.length] as number);
  }
  for (const sq of finals.keys()) hops.delete(sq);
  return { finals, hops: [...hops], live };
}

/** The count of each side's pieces. */
const countOf = (state: State, side: 'b' | 'w') =>
  [...state.board].filter((c) => c.toLowerCase() === side).length;

function updateHud() {
  const state = shown;
  const sitting = seated(state);
  const meId = sitting ? me : state?.players[0];
  const themId = state
    ? state.players[0] === meId
      ? state.players[1]
      : state.players[0]
    : undefined;
  for (const [card, id] of [
    [seatMe, meId],
    [seatThem, themId],
  ] as const) {
    card.hidden = !id || !state;
    if (!id || !state) continue;
    const side = sideOf(state, id);
    card.dataset.stone = side === 'b' ? 'black' : 'white';
    const seat = seats.find((s) => s.id === id);
    (card.querySelector('.name') as HTMLElement).textContent = seat?.name ?? '';
    (card.querySelector('.who') as HTMLElement).textContent =
      id === me ? 'Bạn' : seat?.bot ? 'Máy' : '';
    showAvatar(card, seat);
    const wins = card.querySelector('.wins') as HTMLElement;
    const score = String(state.wins[id] ?? 0);
    if (wins.dataset.player === id && wins.textContent !== score) {
      wins.classList.remove('bump');
      void wins.offsetWidth;
      wins.classList.add('bump');
    }
    wins.dataset.player = id;
    wins.textContent = score;
    (card.querySelector('.tally') as HTMLElement).textContent = `${countOf(state, side)} quân`;
    const won = state.phase === 'over' && state.winner === id;
    const offered = state.phase === 'play' && state.offer === id;
    card.classList.toggle('active', won || (state.phase === 'play' && state.turn === id));
    card.classList.toggle('won', won);
    (card.querySelector('.turn') as HTMLElement).textContent = won ? 'Thắng' : 'Đến lượt';
    (card.querySelector('.offer') as HTMLElement).hidden = !offered;
  }
  const live = sitting && status === 'playing' && state?.phase === 'play';
  const theirOffer = live && !!state?.offer && state.offer !== me;
  const myOffer = live && state?.offer === me;
  drawBtn.hidden = resignBtn.hidden = !live;
  declineBtn.hidden = !theirOffer;
  drawBtn.textContent = theirOffer ? 'Đồng ý hoà' : myOffer ? 'Đã cầu hoà' : 'Cầu hoà';
  drawBtn.classList.toggle('primary', theirOffer);
  drawBtn.classList.toggle('done', myOffer);
  drawBtn.disabled = myOffer || sending || (state?.plies ?? 0) < 2;
  declineBtn.disabled = resignBtn.disabled = sending;
  if (!resignArmed) resignBtn.textContent = 'Xin thua';
  statusEl.textContent = '';
  layout();
}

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
      if (ahead && confirmed) {
        ahead = null;
        shown = confirmed;
        board.setBoard(confirmed.board);
      }
      const code = error instanceof BridgeError ? error.code : '';
      if (code && code !== BRIDGE_RESET && code !== BRIDGE_UNAVAILABLE) {
        sounds.play('refused');
        say(code);
      }
    })
    .finally(() => {
      sending = false;
      refresh();
    });
}

/** Plays a move on the board at once, then sends it. */
async function playMove(move: Move) {
  const state = shown as State;
  prefix = null;
  ahead = move.path;
  const { board: next, taken, crowned } = play(state.board, move);
  const after: State = {
    ...state,
    board: next,
    turn: state.players[0] === state.turn ? state.players[1] : state.players[0],
    plies: state.plies + 1,
    last: { ...move, taken, crowned },
    offer: null,
  };
  const request = send('move', { path: move.path });
  local = animate(state, after);
  await local;
  if (ahead === move.path) {
    shown = after;
    board.setBoard(after.board);
  }
  await request;
  refresh();
}

canvas.addEventListener('pointerdown', (event) => {
  const state = shown;
  if (!state || !seated(state) || !myTurn()) return;
  const square = board.squareAt(event.clientX, event.clientY);
  const moves = myMoves();
  if (square === null) {
    prefix = null;
    refresh();
    return;
  }
  if (prefix) {
    const { finals, hops } = choicesOf(moves, prefix);
    const done = finals.get(square);
    if (done) {
      void playMove(done);
      return;
    }
    if (hops.includes(square)) {
      prefix = [...prefix, square];
      const next = choicesOf(moves, prefix);
      if (next.finals.size === 1 && !next.hops.length) {
        void playMove([...next.finals.values()][0] as Move);
        return;
      }
      sounds.play('pick');
      refresh();
      return;
    }
  }
  if (moves.some((m) => m.path[0] === square)) {
    prefix = prefix?.[0] === square && prefix.length === 1 ? null : [square];
    sounds.play('pick');
  } else {
    const mine = (state.board[square] ?? '.').toLowerCase() === sideOf(state, me);
    if (mine) {
      sounds.play('refused');
      say('Quân này chưa đi được');
    }
    prefix = null;
  }
  refresh();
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

type Arrangement = 'split' | 'column' | 'stack';

const fit = (w: number, h: number) => (w > 0 && h > 0 ? Math.min(w, h) : 0);

/** The board's side in `arrangement`: `split` puts a panel on each side of it, `column` both in
 * one column on its right, `stack` one above and one below. */
function boardFit(arrangement: Arrangement, width: number, height: number) {
  table.dataset.layout = arrangement;
  const style = getComputedStyle(table);
  const gap = parseFloat(style.columnGap) || 0;
  const panel = parseFloat(style.getPropertyValue('--side'));
  const panels = sideMe.offsetHeight + sideThem.offsetHeight;
  if (arrangement === 'stack') return fit(width, height - panels - 2 * gap);
  if (arrangement === 'column') return height < panels + gap ? 0 : fit(width - panel - gap, height);
  return fit(width - 2 * (panel + gap), height);
}

let sized = '';
/** Picks the arrangement that leaves the board the most room and sizes the board to it. */
function layout() {
  if (document.body.classList.contains('splash')) return;
  const style = getComputedStyle(table);
  const width = table.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const height =
    table.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  const was = table.dataset.layout;
  let best: Arrangement = 'split';
  let side = 0;
  for (const arrangement of ['split', 'column', 'stack'] as const) {
    const fits = boardFit(arrangement, width, height);
    if (fits > side) [best, side] = [arrangement, fits];
  }
  table.dataset.layout = best;
  side = Math.max(120, Math.floor(side));
  const key = `${best}:${side}`;
  if (key === sized && was === best) return;
  sized = key;
  document.documentElement.style.setProperty('--board', `${side}px`);
  canvas.style.width = canvas.style.height = `${side}px`;
  board.resize(side, side);
}

/** `?splash`: a staged Match, large and low, for the Hub's art. */
function stage() {
  document.body.classList.add('splash');
  board.splash = true;
  const staged =
    '.w.w.W.w' +
    'w.....w.' +
    '.w...w.w' +
    '..w.....' +
    '.b.b....' +
    'b...b.B.' +
    '.b...b.b' +
    'b.b.b...';
  board.setBoard(staged);
  board.setMarks({ picked: 41, targets: [27], hops: [], movable: [], last: [] });
  const w = Math.round(window.innerWidth * 0.62);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${window.innerHeight}px`;
  board.resize(w, window.innerHeight);
  window.setTimeout(() => {
    board.draw();
    document.body.setAttribute('data-ready', '');
  }, 600);
}

if (new URLSearchParams(location.search).has('splash')) stage();
else {
  new ResizeObserver(() => {
    sized = '';
    layout();
  }).observe(table);
  layout();
  bridge.ready();
}

/** Where a square is on screen, for the web smoke test. */
(window as unknown as { coDam: object }).coDam = { screenOf: (sq: number) => board.screenOf(sq) };
