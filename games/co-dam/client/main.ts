/**
 * Cờ Đam's client: plays the Hub's pushes one after another on the Three.js board and sends the
 * player's moves. A tap picks a piece, a second tap on a marked square plays it, or the piece is
 * dragged there; when two captures end on the same square, the board asks for the next landing
 * first. `?demo[=seed]` plays a Match of two computers with no server.
 */
import {
  BRIDGE_RESET,
  BRIDGE_UNAVAILABLE,
  BridgeError,
  type BridgeSeat,
  type BridgeSettings,
  boxAround,
  createGameBridge,
  createGuide,
} from '@xomdao/bridge';
import { sideOf, turnSide } from '../server/game/CoDamGame.js';
import type { Ending, Move, State } from '../server/game/model.js';
import { legalMoves, play } from '../server/game/rules.js';
import { demo } from './demo.js';
import type { Trays } from './motion.js';
import { BoardView, type Cue } from './scene.js';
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

/** How far a finger goes before it drags the piece it picked. */
const DRAG_PX = 9;

const canvas = document.getElementById('board') as HTMLCanvasElement;
const table = document.querySelector('.table') as HTMLElement;
const seatMe = document.getElementById('seat-me') as HTMLElement;
const seatThem = document.getElementById('seat-them') as HTMLElement;
const sideMe = document.getElementById('side-me') as HTMLElement;
const sideThem = document.getElementById('side-them') as HTMLElement;
const spotEl = document.getElementById('spot') as HTMLElement;
const popsEl = document.getElementById('pops') as HTMLElement;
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
/** Counts the times the Hub had the whole Match drawn anew. */
let shows = 0;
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
    shows++;
    clearTimeout(doneTimer);
    delete document.body.dataset.end;
    ahead = null;
    prefix = null;
    bannerEl.classList.remove('shown');
    board.reset();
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
      const push = queue.shift();
      if (!push) break;
      const turn = shows;
      const fresh = push.matchId !== matchId;
      const v = push.view;
      status = push.status;
      // A Match still loading has no view yet: it is new until its first one.
      if (fresh && !v && status === 'loading') continue;
      matchId = push.matchId;
      if (fresh) {
        clearTimeout(doneTimer);
        delete document.body.dataset.end;
        bannerEl.classList.remove('shown');
        ahead = null;
        prefix = null;
        if (v) {
          confirmed = shown = v;
          board.setFlipped(seated(v) && sideOf(v, me) === 'w');
          if (v.plies === 0 && v.phase === 'play') {
            updateHud();
            if (seated(v)) banner(v.turn === me ? 'Bạn đi trước' : 'Đối thủ đi trước', '', 1500);
            await board.deal(v.board, cueOf(true, 0));
            if (turn !== shows) continue;
          } else {
            board.reset();
            board.setBoard(v.board);
          }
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
        // The Hub drew the Match anew while the move was playing.
        if (turn !== shows) continue;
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
    if (early && performance.now() - early.at < EARLY_MS && !prefix) pick(early.square);
    early = null;
    refresh();
  }
}

const samePath = (a: number[], b: number[]) =>
  a.length === b.length && a.every((s, i) => s === b[i]);

/** What a move sounds like, and what pops up over it; `takes` is how many pieces it takes. */
const cueOf =
  (mine: boolean, takes: number): Cue =>
  (name, n, square) => {
    const { x } = board.screenOf(square);
    const pan = (x / window.innerWidth) * 1.2 - 0.6;
    if (name === 'deal') sounds.play('move', { gain: 0.35, rate: 0.9 + Math.random() * 0.3, pan });
    else if (name === 'land') {
      if (takes) sounds.play('land', { rate: 1 - n * 0.03, pan });
      else sounds.play(mine ? 'move' : 'other', { rate: 0.96 + Math.random() * 0.08, pan });
    } else if (name === 'take') {
      sounds.play('capture', { rate: 0.98 + Math.random() * 0.06, pan });
      if (n > 1) {
        sounds.play('combo', { rate: 2 ** (([0, 0, 2, 4, 7, 9, 12][Math.min(n, 6)] ?? 12) / 12) });
        pop(square, `×${n}`);
      }
    } else if (name === 'tray') sounds.play('tray', { rate: 0.92 + Math.random() * 0.16 });
    else if (name === 'crown') {
      sounds.play('crown', { pan });
      pop(square, 'Vua!');
    }
  };

/** Words that spring up over a square and float away. */
function pop(square: number, text: string) {
  const at = board.screenOf(square);
  const el = document.createElement('span');
  el.textContent = text;
  el.style.left = `${at.x}px`;
  el.style.top = `${at.y}px`;
  el.addEventListener('animationend', () => el.remove());
  popsEl.append(el);
}

/** Plays the move from `before` to `after` on the board, with its sounds. */
async function animate(before: State, after: State) {
  const last = after.last;
  if (!last) return;
  const from = last.path[0] as number;
  board.setMarks({ picked: null, targets: [], hops: [], movable: [], prey: [], last: [from] });
  const takes = last.captures.length;
  await board.move(last.path, last.captures, last.crowned, cueOf(before.turn === me, takes));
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
  const mine = seated(state);
  const loser = name(state.players[0] === winner ? state.players[1] : state.players[0]);
  if (state.ending === 'resign' && winner) detail = `${loser} xin thua`;
  if (state.ending === 'leave' && !mine) detail = `${loser} đã rời bàn`;
  const title = !winner
    ? 'Hoà'
    : mine
      ? winner === me
        ? 'Thắng!'
        : 'Thua'
      : `${name(winner)} thắng`;
  const tone = !winner ? 'draw' : !mine || winner === me ? 'win' : 'lose';
  banner(title, detail, END_MS + 1200, tone);
  document.body.dataset.end = tone;
  if (sound) {
    sounds.play(tone);
    if (winner) board.cheer(sideOf(state, winner), tone === 'win');
  }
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
    prey: [] as number[],
    last: ahead
      ? []
      : [lastPath[0] as number, lastPath[lastPath.length - 1] as number].filter(
          (s) => s !== undefined,
        ),
  };
  if (prefix) {
    const { finals, hops, live } = choicesOf(moves, prefix);
    if (hints) marks.prey = [...new Set(live.flatMap((m) => m.captures))];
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

/** A dot for each of a side's twelve pieces: kings first, then men, then the ones taken. */
function showTally(el: HTMLElement, state: State, side: 'b' | 'w') {
  const own = [...state.board].filter((c) => c.toLowerCase() === side);
  const kings = own.filter((c) => c !== side).length;
  const label = `${own.length} quân${kings ? `, ${kings} vua` : ''}`;
  if (el.getAttribute('aria-label') === label) return;
  el.setAttribute('aria-label', label);
  while (el.children.length < 12) el.append(document.createElement('i'));
  for (const [i, dot] of [...el.children].entries())
    dot.className = i < kings ? 'king' : i < own.length ? '' : 'gone';
}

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
    showTally(card.querySelector('.tally') as HTMLElement, state, side);
    const won = state.phase === 'over' && state.winner === id;
    const offered = state.phase === 'play' && state.offer === id;
    card.classList.toggle('active', won || (state.phase === 'play' && state.turn === id));
    card.classList.toggle('won', won);
    (card.querySelector('.turn') as HTMLElement).textContent = won
      ? 'Thắng'
      : seat?.bot
        ? 'Đang nghĩ'
        : 'Đến lượt';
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
function banner(title: string, detail = '', ms = 1400, tone = '') {
  bannerEl.dataset.tone = tone;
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

/** The piece a finger holds, from where it went down; `dragged` once it has moved. */
let drag: {
  id: number;
  square: number;
  x: number;
  y: number;
  dragged: boolean;
  again: boolean;
} | null = null;

/** A piece tapped while the other side's move was still playing: picked once it has. */
let early: { square: number; at: number } | null = null;
const EARLY_MS = 1200;

/** Picks the piece on `square` if it can move. */
function pick(square: number) {
  if (!myMoves().some((m) => m.path[0] === square)) return false;
  if (prefix?.length !== 1 || prefix[0] !== square) sounds.play('pick');
  prefix = [square];
  return true;
}

canvas.addEventListener('pointerdown', (event) => {
  const state = shown;
  if (!state || !seated(state) || drag) return;
  const square = board.squareAt(event.clientX, event.clientY);
  if (!myTurn()) {
    if (square !== null && busy && !ahead) early = { square, at: performance.now() };
    return;
  }
  const moves = myMoves();
  if (square === null) {
    prefix = null;
    refresh();
    return;
  }
  if (prefix && step(square, moves)) return;
  const again = prefix?.[0] === square && prefix.length === 1;
  if (pick(square)) {
    drag = {
      id: event.pointerId,
      square,
      x: event.clientX,
      y: event.clientY,
      dragged: false,
      again,
    };
    canvas.setPointerCapture(event.pointerId);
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

/** Goes on from the picked piece to `square`: plays the move it ends, or asks for the rest of it. */
function step(square: number, moves: Move[]) {
  const { finals, hops } = choicesOf(moves, prefix as number[]);
  const done = finals.get(square);
  if (done) {
    void playMove(done);
    return true;
  }
  if (!hops.includes(square)) return false;
  prefix = [...(prefix as number[]), square];
  const next = choicesOf(moves, prefix);
  if (next.finals.size === 1 && !next.hops.length) {
    void playMove([...next.finals.values()][0] as Move);
    return true;
  }
  sounds.play('pick');
  refresh();
  return true;
}

canvas.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'mouse' && !drag) point(event);
  if (!drag || event.pointerId !== drag.id) return;
  if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > DRAG_PX) drag.dragged = true;
  if (drag.dragged && prefix) board.hold(drag.square, { x: event.clientX, y: event.clientY });
});

/** The mouse shows what can be tapped. */
function point(event: PointerEvent) {
  const square = board.squareAt(event.clientX, event.clientY);
  const moves = myMoves();
  const { finals, hops } = prefix
    ? choicesOf(moves, prefix)
    : { finals: null, hops: [] as number[] };
  const live =
    square !== null &&
    (moves.some((m) => m.path[0] === square) || finals?.has(square) || hops.includes(square));
  canvas.style.cursor = live ? 'pointer' : '';
}

for (const name of ['pointerup', 'pointercancel'] as const)
  canvas.addEventListener(name, (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const { square, dragged, again } = drag;
    drag = null;
    if (dragged) {
      const over = name === 'pointerup' ? board.squareAt(event.clientX, event.clientY) : null;
      const moves = myMoves();
      if (over !== null && over !== square && prefix && step(over, moves)) {
        if (prefix) board.hold(square, null);
        return;
      }
      board.hold(square, null);
    } else if (again) prefix = null;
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

/** How wide the board looks for its height, alone and with a tray on each side. */
const BOARD_LOOKS = 1.1;
const WITH_TRAYS = 1.42;

/** The board's height on screen in `arrangement`: `split` puts a panel on each side of it,
 * `column` both in one column on its right, `stack` one above and one below. */
function boardFit(arrangement: Arrangement, width: number, height: number) {
  table.dataset.layout = arrangement;
  const style = getComputedStyle(table);
  const gap = parseFloat(style.columnGap) || 0;
  const panel = parseFloat(style.getPropertyValue('--side'));
  const panels = sideMe.offsetHeight + sideThem.offsetHeight;
  if (arrangement === 'stack') return Math.min(width, (height - panels - 2 * gap) / WITH_TRAYS);
  if (arrangement === 'column')
    return height < panels + gap ? 0 : Math.min((width - panel - gap) / WITH_TRAYS, height);
  return Math.min((width - 2 * (panel + gap)) / BOARD_LOOKS, height);
}

let sized = '';
/** Picks the arrangement that leaves the board the most room, and fits the board to it. */
function layout() {
  const style = getComputedStyle(table);
  const width = table.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const height =
    table.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  let best: Arrangement = 'split';
  let most = 0;
  for (const arrangement of ['split', 'column', 'stack'] as const) {
    const fits = boardFit(arrangement, width, height);
    // Panels on both sides stay unless the board gains a good deal without them.
    if (fits > most * (best === 'split' ? 1.12 : 1)) [best, most] = [arrangement, fits];
  }
  table.dataset.layout = best;
  const { left, top, width: w, height: h } = spotEl.getBoundingClientRect();
  const key = [best, innerWidth, innerHeight, left, top, w, h].map(String).join(':');
  if (key === sized) return;
  sized = key;
  const trays: Trays = best === 'stack' ? 'across' : 'beside';
  const region = { x: left, y: top, width: Math.max(80, w), height: Math.max(80, h) };
  board.resize(innerWidth, innerHeight, region, trays, best === 'split');
}

/** `?splash`: a staged Match, large and low, for the Hub's art. */
function stage() {
  document.body.classList.add('splash');
  const staged =
    '.w.w.w..' +
    'w.w...w.' +
    '...w.w.w' +
    '....w...' +
    '.w.....W' +
    'b.b.b.B.' +
    '.b...b.b' +
    'b.b.....';
  board.stage(staged, {
    picked: 40,
    targets: [12],
    hops: [26],
    movable: [],
    prey: [33, 19],
    last: [],
  });
  const { innerWidth: width, innerHeight: height } = window;
  board.resize(width, height, { x: 0, y: 0, width, height }, 'beside', true);
  window.setTimeout(() => {
    board.drawStage();
    document.body.setAttribute('data-ready', '');
  }, 600);
}

const query = new URLSearchParams(location.search);
if (query.has('splash')) stage();
else {
  new ResizeObserver(layout).observe(table);
  layout();
  if (query.has('demo')) {
    seats = demo(Number(query.get('demo')) || 1, (push) => {
      queue.push(push);
      return pump();
    });
    me = query.get('as') === 'w' ? 'demo-w' : query.get('as') === 'b' ? 'demo-b' : '';
    board.setGraphics(query.has('low'));
  } else bridge.ready();
}

/** Where a square is on screen and whether the player may move, for browser tests. */
(window as unknown as { coDam: object }).coDam = {
  screenOf: (sq: number) => board.screenOf(sq),
  myTurn,
};

/** Where a square is in the window. */
const squareBox = (square: number) => {
  const [a, b] = [board.screenOf(square), board.screenOf(square % 8 < 7 ? square + 1 : square - 1)];
  return boxAround(a, Math.hypot(a.x - b.x, a.y - b.y));
};
let guideFrom = 0;
createGuide({
  id: 'co-dam',
  steps: [
    {
      text: 'Chạm một quân đang sáng để chọn.',
      at: () => [...new Set(myMoves().map((m) => m.path[0] as number))].map(squareBox),
      when: () => {
        guideFrom = shown?.plies ?? 0;
        return myTurn();
      },
      done: () => prefix !== null,
    },
    {
      text: 'Chạm ô sáng để đi chéo tới đó.',
      at: () => {
        const { finals, hops } = choicesOf(myMoves(), prefix ?? []);
        return [...finals.keys(), ...hops].map(squareBox);
      },
      when: () => myTurn() && prefix !== null && !drag?.dragged,
      done: () => !!ahead || (shown?.plies ?? 0) > guideFrom,
    },
    {
      text: 'Nhảy qua quân đối phương để ăn. Ăn hết là thắng.',
      when: () => status === 'playing' && shown?.phase === 'play' && !busy,
    },
  ],
});
