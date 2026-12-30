/**
 * Ô Ăn Quan's client: plays the Hub's pushes one after another in the yard and sends the player's
 * moves. A tap picks a square and an arrow beside it sows it that way; a swipe from the square, or
 * the keys 1 to 5 and the arrows, do the same. `?demo` plays with no server (`demo.ts`).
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
import { type Dir, QUAN_WORTH, ROW, type State } from '../server/game/model.js';
import { afterMove } from '../server/game/OAnQuanGame.js';
import { pointsOf, sow } from '../server/game/rules.js';
import { demo } from './demo.js';
import { type Cue, YardView } from './scene.js';
import { Sounds } from './sound.js';

const TOAST_MS = 2200;
const CONFIRM_MS = 3000;
/** How long the end shows before the Hub's results. */
const END_MS = 3400;
/** How far a finger goes from a square to sow it. */
const SWIPE_PX = 26;

interface MatchPush {
  matchId: string;
  status: 'loading' | 'playing' | 'over';
  view?: State;
  result?: { seats: { player: string; place: number }[] };
}

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = byId<HTMLCanvasElement>('yard');
const table = document.querySelector('.table') as HTMLElement;
const spotEl = byId('spot');
const leafMe = byId('leaf-me');
const leafThem = byId('leaf-them');
const seatMe = byId('seat-me');
const seatThem = byId('seat-them');
const popsEl = byId('pops');
const bannerEl = byId('banner');
const toastEl = byId('toast');
const resignBtn = byId<HTMLButtonElement>('resign');
const ways = [
  { dir: -1 as Dir, el: byId<HTMLButtonElement>('left') },
  { dir: 1 as Dir, el: byId<HTMLButtonElement>('right') },
];
const yard = new YardView(canvas);
const sounds = new Sounds();

let me = '';
let seats: BridgeSeat[] = [];
let matchId: string | null = null;
let status: MatchPush['status'] = 'loading';
let doneFor: string | null = null;
let doneTimer = 0;
let busy = false;
let resignArmed = 0;
let foresee = false;
/** What the yard shows, or will once the move under way has played. */
let shown: State | null = null;
/** The state the server last sent, under a move played before the server answers. */
let confirmed: State | null = null;
/** Whether the player's own move plays ahead of the server's push. */
let ahead = false;
let picked: number | null = null;
/** The points on the cards while a move plays. */
let points: [number, number] = [0, 0];
const queue: MatchPush[] = [];
/** Counts the times the Hub had the whole Match drawn anew. */
let shows = 0;
/** The player's own move, while it plays. */
let local: Promise<void> = Promise.resolve();
let sowDemo: ((square: number, dir: Dir) => void) | null = null;

const applySettings = (settings: BridgeSettings) => {
  sounds.apply(settings);
  yard.setGraphics(settings.graphics === 'low');
  yard.setNumbers(settings.preferences?.counts !== false);
  foresee = settings.preferences?.foresee === true;
  refresh();
};

const bridge = createGameBridge({
  onInit(init) {
    me = init.player.id;
    seats = init.room.seats;
    matchId = null;
    status = 'loading';
    queue.length = 0;
    shows++;
    clearTimeout(doneTimer);
    delete document.body.dataset.end;
    ahead = false;
    picked = null;
    bannerEl.classList.remove('shown');
    const match = (init.match as State | null) ?? null;
    if (match) status = match.phase === 'over' ? 'over' : 'playing';
    confirmed = shown = match;
    if (match) lay(match);
    applySettings(init.settings);
    if (match?.phase === 'over') end(match, false);
  },
  onMessage(event, data) {
    if (event !== 'match:state') return;
    queue.push(data as MatchPush);
    void pump();
  },
  onSettings: applySettings,
  onVisibility(paused) {
    sounds.setHidden(paused);
    document.documentElement.classList.toggle('paused', paused);
  },
});

const seated = (state: State | null) => !!state && state.players.includes(me);
/** The side at the bottom of the window: the player's, or the first player's for a watcher. */
const sideOf = (state: State): 0 | 1 => (state.players[1] === me ? 1 : 0);
const myTurn = () =>
  status === 'playing' &&
  !!shown &&
  shown.phase === 'play' &&
  seated(shown) &&
  shown.turn === sideOf(shown) &&
  !busy &&
  !ahead &&
  !queue.length;
/** The player's squares that can be sown now. */
const open = () => {
  const state = shown;
  if (!state || !myTurn()) return [];
  const first = sideOf(state) * 6;
  return Array.from({ length: ROW }, (_, i) => first + i).filter((s) => state.board.dan[s]);
};

/** Shows a state at once. */
function lay(state: State) {
  points = state.taken.map(pointsOf) as [number, number];
  yard.show(state, sideOf(state));
}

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
        ahead = false;
        picked = null;
        if (v) {
          confirmed = shown = v;
          lay(v);
          if (v.turns === 0 && v.phase === 'play' && seated(v))
            banner(v.turn === sideOf(v) ? 'Bạn đi trước' : 'Đối thủ đi trước', '', 1500);
        }
      } else if (v) {
        confirmed = v;
        const before = shown;
        const played = ahead && before?.turns === v.turns;
        ahead = false;
        if (!played && before && v.last && v.turns === before.turns + 1) {
          picked = null;
          refresh();
          await animate(before, v);
        } else if (before?.turns !== v.turns) lay(v);
        // The Hub drew the Match anew while the move was playing.
        if (turn !== shows) continue;
        shown = v;
        yard.settle(v);
        points = v.taken.map(pointsOf) as [number, number];
        if (v.phase === 'over' && document.body.dataset.end === undefined) end(v, true);
      }
      if (push.status === 'over') finish(push);
      refresh();
    }
  } finally {
    busy = false;
    refresh();
  }
}

/** Plays the last move of `after` from `before`, with its sounds and numbers. */
async function animate(before: State, after: State) {
  const last = after.last;
  if (!last) return;
  const { steps } = afterMove(before, last.square, last.dir);
  yard.setMarks({ open: [], picked: null, last: last.square });
  await yard.play(before, after, steps, (cue) => play(cue, last.side));
}

function play(cue: Cue, side: 0 | 1) {
  if (cue.kind === 'deal') {
    points[side ? 0 : 1] -= ROW;
    updateHud();
    return;
  }
  const at = yard.whereIs(cue.square);
  const pan = (at.x / window.innerWidth) * 1.2 - 0.6;
  if (cue.kind === 'lift') sounds.play('lift', { pan, rate: 0.95 + Math.random() * 0.1 });
  else if (cue.kind === 'drop')
    sounds.play('drop', { pan, rate: 0.94 + Math.min(cue.n, 24) * 0.012, gain: 0.8 });
  else {
    points[side] += cue.points;
    updateHud();
    sounds.play('take', { pan });
    if (cue.quan) sounds.play('quan');
    pop(at.x, at.y, `+${cue.points}`, cue.quan);
  }
}

/** Words that spring up over a square and float away. */
function pop(x: number, y: number, text: string, big: boolean) {
  const el = document.createElement('span');
  el.textContent = text;
  el.classList.toggle('big', big);
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.addEventListener('animationend', () => el.remove());
  popsEl.append(el);
}

/** Points with a true minus sign: a player may owe stones. */
const signed = (n: number) => (n < 0 ? `−${-n}` : String(n));

/** The end of the Match, once its last move has played. */
function end(state: State, sound: boolean) {
  const { winner, ending } = state;
  const nameOf = (id: string) => seats.find((s) => s.id === id)?.name ?? '';
  const loser = state.players.find((id) => id !== winner) ?? '';
  const mine = seated(state);
  const [a, b] = state.taken.map(pointsOf) as [number, number];
  let detail = (sideOf(state) ? [b, a] : [a, b]).map(signed).join(' : ');
  if (ending === 'quiet') detail += ' · 30 lượt không ai ăn';
  if (ending === 'resign') detail = loser === me ? 'Bạn xin thua' : `${nameOf(loser)} xin thua`;
  if (ending === 'leave') detail = `${nameOf(loser)} đã rời bàn`;
  const title = !winner
    ? 'Hoà'
    : !mine
      ? `${nameOf(winner)} thắng`
      : winner === me
        ? 'Thắng!'
        : 'Thua';
  const tone = !winner ? 'draw' : mine && winner !== me ? 'lose' : 'win';
  banner(title, detail, END_MS + 1200, tone);
  document.body.dataset.end = tone;
  if (sound) sounds.play(tone === 'lose' ? 'lose' : 'win', { gain: tone === 'draw' ? 0.6 : 1 });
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

/** Fills the cards, the marks in the yard and the arrows. */
function refresh() {
  updateHud();
  const squares = open();
  if (picked !== null && !squares.includes(picked)) picked = null;
  if (!busy && !ahead) yard.setMarks({ open: squares, picked, last: shown?.last?.square ?? null });
  placeWays();
}

/** Puts the two arrows beside the picked square. */
function placeWays() {
  const state = shown;
  for (const { dir, el } of ways) {
    el.hidden = picked === null;
    if (picked === null || !state) continue;
    const { x, y, cw, ch, board } = yard.whereIs(picked);
    const size = Math.min(64, Math.max(46, cw * 0.5));
    const edge = size / 2 + 4;
    el.style.setProperty('--size', `${size}px`);
    el.style.left = `${Math.min(innerWidth - edge, Math.max(edge, x + dir * Math.max(cw * 0.78, size * 0.6)))}px`;
    // Under the board where there is room, else over the lower edge of the row.
    const under = board.y + board.height + size * 0.72;
    const roomy = under + size * 0.6 < spotEl.getBoundingClientRect().bottom;
    el.style.top = `${roomy ? under : Math.min(y + ch * 0.36, board.y + board.height)}px`;
    const { gain } = sow(state.board, picked, dir, state.young);
    const worth = gain.dan + gain.quan * QUAN_WORTH;
    el.dataset.gain = foresee && worth ? `+${worth}` : '';
  }
}

function updateHud() {
  const state = shown;
  const mine = state ? sideOf(state) : 0;
  for (const [card, side] of [
    [seatMe, mine],
    [seatThem, mine ? 0 : 1],
  ] as const) {
    card.hidden = !state;
    if (!state) continue;
    const id = state.players[side];
    const seat = seats.find((s) => s.id === id);
    (card.querySelector('.name') as HTMLElement).textContent = seat?.name ?? '';
    const now = points[side] ?? 0;
    const owes = now < 0 ? `Nợ ${-now} sỏi` : '';
    (card.querySelector('.who') as HTMLElement).textContent =
      owes || (id === me ? 'Bạn' : seat?.bot && seat.name !== 'Máy' ? 'Máy' : '');
    showAvatar(card, seat);
    const el = card.querySelector('.points') as HTMLElement;
    const text = signed(now);
    if (el.dataset.player === id && el.textContent !== text) {
      el.classList.remove('bump');
      void el.offsetWidth;
      el.classList.add('bump');
    }
    el.dataset.player = id;
    el.textContent = text;
    const won = state.phase === 'over' && state.winner === id;
    card.classList.toggle('active', won || (state.phase === 'play' && state.turn === side));
    card.classList.toggle('won', won);
    (card.querySelector('.turn') as HTMLElement).textContent = won
      ? 'Thắng'
      : seat?.bot
        ? 'Đang nghĩ'
        : 'Đến lượt';
  }
  resignBtn.hidden = !(seated(state) && status === 'playing' && state?.phase === 'play');
  if (!resignArmed) resignBtn.textContent = 'Xin thua';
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
async function send(event: string, payload: object) {
  const turn = shows;
  try {
    await bridge.send(event, payload);
  } catch (error) {
    if (turn === shows && ahead && confirmed) {
      ahead = false;
      shown = confirmed;
      lay(confirmed);
    }
    const code = error instanceof BridgeError ? error.code : '';
    if (code && code !== BRIDGE_RESET && code !== BRIDGE_UNAVAILABLE) {
      sounds.play('refused');
      say(code);
    }
    refresh();
  }
}

/** Plays the player's move at once and sends it. */
function sowFrom(square: number, dir: Dir) {
  const state = shown;
  if (!state || !open().includes(square)) return;
  picked = null;
  if (sowDemo) {
    sowDemo(square, dir);
    return;
  }
  const { state: after, ending } = afterMove(state, square, dir);
  // The server says how the Match ended; the last stones are gathered at once.
  const next: State = ending ? { ...after, phase: 'over' } : after;
  ahead = true;
  refresh();
  const turn = shows;
  void send('sow', { square, dir });
  local = animate(state, next).then(() => {
    if (turn !== shows || !ahead) return;
    shown = next;
    points = next.taken.map(pointsOf) as [number, number];
    refresh();
  });
}

function pick(square: number) {
  if (picked !== square) sounds.play('pick');
  picked = square;
  refresh();
}

/** The square a finger went down on, and where. */
let press: { id: number; square: number; x: number; again: boolean } | null = null;

canvas.addEventListener('pointerdown', (event) => {
  const square = yard.squareAt(event.clientX, event.clientY);
  if (!myTurn() || press) return;
  if (square !== null && open().includes(square)) {
    press = { id: event.pointerId, square, x: event.clientX, again: picked === square };
    canvas.setPointerCapture(event.pointerId);
    pick(square);
    return;
  }
  if (square !== null && shown) {
    const mine = Math.floor(square / 6) === sideOf(shown) && square % 6 < ROW;
    if (mine) say('Ô này hết sỏi rồi');
    else if (square % 6 === ROW) say('Không được bốc ô quan');
  }
  picked = null;
  refresh();
});

canvas.addEventListener('pointermove', (event) => {
  if (press && event.pointerId === press.id) {
    const dx = event.clientX - press.x;
    for (const { dir, el } of ways) el.classList.toggle('aimed', dx * dir > SWIPE_PX);
    return;
  }
  if (event.pointerType !== 'mouse') return;
  const square = yard.squareAt(event.clientX, event.clientY);
  canvas.style.cursor = square !== null && open().includes(square) ? 'pointer' : '';
});

for (const name of ['pointerup', 'pointercancel'] as const)
  canvas.addEventListener(name, (event) => {
    if (!press || event.pointerId !== press.id) return;
    const { square, x, again } = press;
    press = null;
    for (const { el } of ways) el.classList.remove('aimed');
    const dx = event.clientX - x;
    if (name === 'pointerup' && Math.abs(dx) > SWIPE_PX) sowFrom(square, dx > 0 ? 1 : -1);
    else if (again) {
      picked = null;
      refresh();
    }
  });

for (const { dir, el } of ways)
  el.addEventListener('click', () => {
    if (picked !== null) sowFrom(picked, dir);
  });

window.addEventListener('keydown', (event) => {
  const n = Number(event.key);
  if (n >= 1 && n <= ROW && shown) {
    const square = sideOf(shown) * 6 + n - 1;
    if (open().includes(square)) pick(square);
  } else if (picked !== null && event.key === 'ArrowLeft') sowFrom(picked, -1);
  else if (picked !== null && event.key === 'ArrowRight') sowFrom(picked, 1);
  else if (event.key === 'Escape') {
    picked = null;
    refresh();
  } else return;
  event.preventDefault();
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

const rectOf = (el: HTMLElement) => {
  const { left: x, top: y, width, height } = el.getBoundingClientRect();
  return { x, y, width, height };
};

let sized = '';
/** Fits the board and the leaves to the room the page leaves them. */
function layout() {
  const rects = [spotEl, leafMe, leafThem].map(rectOf);
  const key = JSON.stringify([innerWidth, innerHeight, devicePixelRatio, rects]);
  if (key === sized) return;
  sized = key;
  const [spot, mine, theirs] = rects as [DOMRect, DOMRect, DOMRect];
  yard.resize(innerWidth, innerHeight, spot, [mine, theirs]);
  placeWays();
}

/** `?splash`: a Match under way, large and seen from the ground, for the Hub's art. */
function stage() {
  document.body.classList.add('splash');
  const [width, height] = [4400, 2700];
  Object.assign(canvas.style, {
    inset: 'auto',
    width: `${width}px`,
    height: `${height}px`,
    left: `${1700 - width / 2}px`,
    top: `${600 - height / 2}px`,
    transform: 'perspective(2400px) rotateX(38deg) rotateZ(-11deg)',
  });
  const region = { x: 1340, y: 1080, width: 1720, height: 560 };
  yard.setNumbers(false);
  yard.upright = 1.28;
  yard.resize(width, height, region, [
    { x: 1560, y: 1690, width: 1060, height: 290 },
    { x: 1800, y: 770, width: 960, height: 260 },
  ]);
  const state = {
    board: { dan: [4, 7, 0, 6, 3, 8, 5, 1, 9, 0, 6, 5], quan: [5, 11] },
    taken: [
      { dan: 11, quan: 0 },
      { dan: 6, quan: 0 },
    ],
    young: true,
  } as unknown as State;
  yard.show(state, 0);
  window.setTimeout(() => document.body.setAttribute('data-ready', ''), 800);
}

const query = new URLSearchParams(location.search);
if (query.has('splash')) stage();
else {
  new ResizeObserver(layout).observe(table);
  window.addEventListener('resize', layout);
  layout();
  void document.fonts?.load('800 20px "Be Vietnam Pro"', 'non 1/5').then(() => refresh());
  if (query.has('demo')) {
    yard.setGraphics(query.has('low'));
    foresee = query.has('foresee');
    me = query.get('as') === 'b' ? 'demo-b' : query.has('watch') ? '' : 'demo-a';
    const played = demo(query, (push) => {
      queue.push(push);
      return pump();
    });
    seats = played.seats;
    if (query.has('play')) sowDemo = played.sow;
  } else bridge.ready();
}

/** Where a square is on screen and whether the player may move, for browser tests. */
(window as unknown as { oAnQuan: object }).oAnQuan = {
  at: (square: number) => yard.whereIs(square),
  myTurn,
  state: () => shown,
};

/** Where a square is in the window. */
const squareBox = (square: number) => {
  const { x, y, cw, ch } = yard.whereIs(square);
  return boxAround({ x, y }, cw, ch);
};
createGuide({
  id: 'o-an-quan',
  steps: [
    {
      text: 'Chạm một ô của bạn để bốc sỏi.',
      at: () => open().map(squareBox),
      when: myTurn,
      done: () => picked !== null || ahead,
    },
    {
      text: 'Chọn chiều rải, mỗi ô một viên.',
      at: ['#left', '#right'],
      when: () => myTurn() && picked !== null && !press,
      done: () => ahead,
    },
    {
      text: 'Rải hết mà gặp một ô trống thì ăn cả ô ngay sau nó.',
      when: () => status === 'playing' && shown?.phase === 'play' && !busy && !ahead,
    },
    {
      text: 'Ô quan đáng 10 điểm. Nhiều điểm hơn là thắng.',
      at: () => [5, 11].map(squareBox),
      when: () => status === 'playing' && shown?.phase === 'play' && !busy && !ahead,
    },
  ],
});
