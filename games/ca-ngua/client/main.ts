/**
 * Cá Ngựa's client. Each `match:state` push is played one after another: the die is thrown on
 * the drum, the horse gallops to its square, a kicked horse flies home, and only then does the
 * next push show. On the player's turn the die (or the button under it) rolls, and a tap on a
 * horse that may go, or on where it would land, moves it at once, before the server has answered.
 */
import {
  BRIDGE_RESET,
  BRIDGE_UNAVAILABLE,
  BridgeError,
  type BridgeSeat,
  boxAround,
  createGameBridge,
  createGuide,
} from '@xomdao/bridge';
import {
  finishedCount,
  HORSES,
  type Last,
  legalMoves,
  type Move,
  TURN_MS,
  type View,
} from '../server/game/model.js';
import { glowOf } from './colors.js';
import { type Demo, demo, keyArt, stage } from './demo.js';
import { changeOf, foreseen, horsesAfter } from './present.js';
import { BoardView } from './scene.js';
import { Sounds } from './sound.js';

const BANNER_MS = 1200;
const TOAST_MS = 2200;
/** How long the end stays on screen, once it has played, before the Hub's results. */
const END_MS = 1300;
/** With one move only, it is played after this pause. */
const AUTO_MS = 700;
/** With more pushes than this waiting, the client has fallen behind and catches up at once. */
const BEHIND = 3;

interface MatchPush {
  matchId: string;
  status: 'loading' | 'playing' | 'over';
  view?: View;
}

const canvas = document.getElementById('view') as HTMLCanvasElement;
const seatsEl = document.getElementById('seats') as HTMLElement;
const rollBtn = document.getElementById('roll') as HTMLButtonElement;
const bannerEl = document.getElementById('banner') as HTMLElement;
const toastEl = document.getElementById('toast') as HTMLElement;

const board = new BoardView(canvas);
const sounds = new Sounds();
board.cue = (name, power, delay) => sounds.cue(name, power, delay);

let me = '';
let seats: BridgeSeat[] = [];
let matchId: string | null = null;
let shown: View | null = null;
const queue: MatchPush[] = [];
let busy = false;
/** Counts the `init`s: what was playing before one must not touch what is shown after it. */
let life = 0;
let sending = false;
let ending = false;
let doneFor: string | null = null;
let doneTimer = 0;
let autoTimer = 0;
/** The player's own move, shown since the tap and not yet confirmed. */
let ahead: { seat: number; move: Move; played: Promise<void> } | null = null;
let local: Demo | null = null;

const bridge = createGameBridge({
  onInit(init) {
    sounds.apply(init.settings);
    board.setGraphics(init.settings.graphics === 'low');
    life++;
    queue.length = 0;
    clearTimeout(doneTimer);
    clearTimeout(autoTimer);
    busy = sending = ending = false;
    ahead = null;
    board.cancel();
    me = init.player.id;
    seats = init.room.seats;
    matchId = null;
    shown = (init.match as View | null) ?? null;
    if (shown) draw(shown);
    else hideRoll();
    document.body.setAttribute('data-ready', '');
  },
  onMessage(event, data) {
    if (event === 'match:state') take(data as MatchPush);
  },
  onSettings(settings) {
    sounds.apply(settings);
    board.setGraphics(settings.graphics === 'low');
  },
  onVisibility: pause,
});

function pause(hidden: boolean) {
  sounds.setHidden(hidden);
  board.pause(hidden);
  document.documentElement.classList.toggle('paused', hidden);
}

/** The viewer's seat, or -1 for a spectator. */
const mySeat = (v: View) => v.players.indexOf(me);
const colorOf = (v: View, seat: number) => v.colors[seat] ?? 0;
const nameOf = (v: View, seat: number) =>
  seats.find((s) => s.id === v.players[seat])?.name ?? `Ghế ${seat + 1}`;
const idle = () => !busy && !queue.length && !ending && !ahead;
const myTurn = (v: View | null) =>
  !!v && v.phase !== 'over' && v.turn === mySeat(v) && idle() && !sending;
const myMoves = (v: View): Move[] =>
  myTurn(v) && v.phase === 'move' ? legalMoves(v, v.turn, v.dice ?? 0) : [];

/** Shows a view as it stands, with no animation. */
function draw(v: View) {
  place(v);
  refresh(v);
}

function place(v: View) {
  board.setViewer(colorOf(v, Math.max(0, mySeat(v))));
  board.setHorses(v.colors, v.horses);
  const roll = v.last?.kind === 'roll' ? v.last.value : v.dice;
  if (roll) board.setDie(roll);
}

function take(push: MatchPush) {
  queue.push(push);
  void pump();
}

/** Plays queued pushes one after another. */
async function pump() {
  if (busy) return;
  busy = true;
  const mine = life;
  refresh(shown);
  while (queue.length) {
    const push = queue.shift() as MatchPush;
    // The first push after an `init` goes on from the view that the `init` showed.
    if (matchId !== null && push.matchId !== matchId) {
      clearTimeout(doneTimer);
      ending = false;
      ahead = null;
      if (push.view || push.status === 'loading') shown = null;
    }
    matchId = push.matchId;
    const v = push.view;
    if (v) {
      const change = queue.length > BEHIND ? 'jump' : changeOf(shown, v);
      const before = shown;
      if (change === 'open') await open(v);
      else if (change === 'play' && before && v.last) await play(v.last, before, v);
      if (mine !== life) return;
      ahead = null;
      shown = v;
      place(v);
    }
    if (push.status === 'over') finish(push);
  }
  busy = false;
  refresh(shown);
}

/** The start of a Match: the horses are set out and the first to go is named. */
async function open(v: View) {
  const mine = life;
  ending = false;
  place(v);
  updateSeats(v);
  sounds.play('game-start');
  await board.open();
  if (mine !== life) return;
  banner(v.turn === mySeat(v) ? 'Bạn đi trước' : `${nameOf(v, v.turn)} đi trước`, 'calm');
}

/** Plays one roll or move; `after` is the view once it is done. */
async function play(last: Last, before: View, after: View) {
  const mine = life;
  const own = last.seat === mySeat(after);
  const who = nameOf(after, last.seat);
  const color = colorOf(after, last.seat);
  stopAsking();
  board.setActive(color);
  if (last.kind === 'roll') {
    await board.roll(color, last.value);
    if (mine !== life) return;
    if (last.value === 6) {
      sounds.play('dice-six');
      if (last.stuck) banner('Thêm lượt!', 'good', 900);
    }
    if (last.stuck) {
      sounds.play('no-move');
      if (last.value !== 6) banner(own ? 'Không đi được' : `${who} không đi được`, 'calm', 900);
      await board.stuck(last.seat);
    }
    return;
  }
  if (ahead && foreseen(last, ahead.seat, ahead.move)) await ahead.played;
  else {
    if (ahead) {
      board.cancel();
      place(before);
    }
    await show(last.seat, last, after);
  }
  if (mine !== life) return;
  board.setHorses(after.colors, after.horses);
  updateSeats(after);
  if (finishedCount(after.horses[last.seat] ?? []) < HORSES) {
    if (before.dice === 6) banner('Thêm lượt!', 'good', 900);
    return;
  }
  const over = after.phase === 'over';
  const first = after.rankings[0] === last.seat;
  if (over) ending = true;
  const place1 = after.rankings.indexOf(last.seat) + 1;
  const text = own
    ? first
      ? 'Chiến thắng!'
      : `Về đích hạng ${place1}`
    : first
      ? `${who} thắng!`
      : `${who} về đích`;
  const lost = over && !own && mySeat(after) >= 0;
  banner(text, lost ? 'bad' : 'good', over ? 6000 : 1800);
  sounds.play(lost ? 'lose' : 'win');
  await board.celebrate(last.seat, over);
}

/** Moves a horse on the board and says what comes of it. */
async function show(seat: number, move: Move, v: View) {
  const own = seat === mySeat(v);
  const mine = life;
  const moved = board.move(seat, move);
  if (move.kick) {
    const hit = move.kick.seat === mySeat(v);
    const text = own ? 'Đá ngựa!' : hit ? 'Ngựa bạn bị đá!' : `${nameOf(v, seat)} đá ngựa!`;
    onKick = () => banner(text, own ? 'good' : hit ? 'bad' : 'calm');
  }
  await moved;
  if (mine !== life) return;
  if (move.finish && finishedCount(v.horses[seat] ?? []) < HORSES) banner('Về đích!', 'good', 900);
}

let onKick = () => {};
board.onKick = () => onKick();

/** The Match is over: once its end has shown, tells the Hub, once per Match. */
function finish(push: MatchPush) {
  if (doneFor === push.matchId) return;
  doneFor = push.matchId;
  ending = true;
  clearTimeout(doneTimer);
  doneTimer = window.setTimeout(() => bridge.done(), END_MS);
}

/** Takes back everything that asks the player for something. */
function stopAsking() {
  clearTimeout(autoTimer);
  hideRoll();
  board.setCanRoll(false);
  board.setMoves(0, []);
  canvas.style.cursor = '';
}

/** Fills the seats and, on the player's turn, asks for the roll or the move. */
function refresh(v: View | null) {
  clearTimeout(autoTimer);
  if (!v) return;
  updateSeats(v);
  if (!idle()) return;
  board.setActive(v.phase === 'over' ? -1 : colorOf(v, v.turn));
  const roll = myTurn(v) && v.phase === 'roll';
  board.setCanRoll(roll);
  if (roll) showRoll();
  else hideRoll();
  const moves = myMoves(v);
  board.setMoves(mySeat(v), moves);
  const [only] = moves;
  if (only && moves.length === 1) {
    autoTimer = window.setTimeout(() => go(only), AUTO_MS);
  }
}

let turnKey = '';
const plates: HTMLElement[] = [];

function updateSeats(v: View) {
  const viewer = colorOf(v, Math.max(0, mySeat(v)));
  const corners = ['bl', 'tl', 'tr', 'br'];
  while (plates.length < v.players.length) {
    const el = document.createElement('section');
    el.className = 'seat';
    el.innerHTML = `<span class="avatar"><span class="face"><span class="initial"></span><img alt="" draggable="false" hidden /></span><svg viewBox="0 0 44 44" aria-hidden="true"><circle class="track" cx="22" cy="22" r="20" /><circle class="clock" cx="22" cy="22" r="20" /></svg></span><span class="name"></span><span class="foot"></span>`;
    const img = el.querySelector('img') as HTMLImageElement;
    img.addEventListener('load', () => {
      img.hidden = false;
    });
    img.addEventListener('error', () => {
      img.hidden = true;
    });
    seatsEl.append(el);
    plates.push(el);
  }
  for (const [i, el] of plates.entries()) el.hidden = i >= v.players.length;
  for (const [seat, id] of v.players.entries()) {
    const el = plates[seat] as HTMLElement;
    const color = colorOf(v, seat);
    const s = seats.find((x) => x.id === id);
    el.className = `seat ${corners[(color - viewer + 4) % 4]}`;
    el.style.setProperty('--seat', glowOf(color));
    const name = el.querySelector('.name') as HTMLElement;
    name.textContent = s?.name ?? `Ghế ${seat + 1}`;
    const tag = id === me ? 'Bạn' : s?.bot && !s.name.startsWith('Máy') ? 'Máy' : '';
    if (tag) {
      const who = document.createElement('span');
      who.className = 'who';
      who.textContent = tag;
      name.append(who);
    }
    (el.querySelector('.initial') as HTMLElement).textContent = (s?.name[0] ?? '?').toUpperCase();
    const img = el.querySelector('img') as HTMLImageElement;
    const picture = s?.bot ? 'bot' : s?.avatar;
    const src = picture ? `/avatars/${encodeURIComponent(picture)}.webp` : '';
    if (img.dataset.src !== src) {
      img.dataset.src = src;
      img.hidden = true;
      if (src) img.src = src;
      else img.removeAttribute('src');
    }
    const foot = el.querySelector('.foot') as HTMLElement;
    const home = finishedCount(v.horses[seat] ?? []);
    const had = foot.querySelectorAll('i.home').length;
    foot.replaceChildren();
    for (let h = 0; h < HORSES; h++) {
      const pip = document.createElement('i');
      if (h < home) pip.className = h >= had && had + 1 === home ? 'home pop' : 'home';
      foot.append(pip);
    }
    const place = v.rankings.indexOf(seat);
    if (place >= 0) {
      const badge = document.createElement('b');
      badge.className = 'place';
      badge.textContent = `Hạng ${place + 1}`;
      foot.append(badge);
    }
    const active = v.phase !== 'over' && v.turn === seat;
    el.classList.toggle('active', active);
    el.classList.toggle('done', place >= 0);
  }
  const key = `${v.step}:${v.turn}:${v.phase}`;
  if (idle() && v.phase !== 'over' && key !== turnKey) {
    turnKey = key;
    const el = plates[v.turn];
    if (el) {
      el.classList.remove('ticking');
      void el.offsetWidth;
      el.style.setProperty('--clock-ms', `${TURN_MS}ms`);
      el.classList.add('ticking');
    }
    if (v.turn === mySeat(v) && v.phase === 'roll') sounds.play('turn');
  } else if (key === turnKey) {
    plates[v.turn]?.classList.add('ticking');
  }
}

function showRoll() {
  const p = board.dieScreen();
  rollBtn.style.left = `${p.x}px`;
  rollBtn.style.top = `${Math.min(window.innerHeight - 50, p.y - 14)}px`;
  rollBtn.hidden = false;
}

function hideRoll() {
  rollBtn.hidden = true;
}

let bannerTimer = 0;
function banner(text: string, tone: 'good' | 'bad' | 'calm', ms = BANNER_MS) {
  bannerEl.textContent = text;
  bannerEl.className = `banner ${tone}`;
  void bannerEl.offsetWidth;
  bannerEl.classList.add('shown');
  clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => bannerEl.classList.remove('shown'), ms);
}

let toastTimer = 0;
function say(message: string) {
  toastEl.textContent = message;
  toastEl.classList.add('shown');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('shown'), TOAST_MS);
}

/** Sends a roll or a move. When it is refused, what was shown of it is taken back, and the reason
 * shows unless the Hub already explains it. */
function send(event: 'roll' | 'move', payload: object) {
  const mine = life;
  sending = true;
  stopAsking();
  const sent = local ? local.send(event, payload) : bridge.send(event, payload);
  sent
    .catch((error: unknown) => {
      if (mine !== life) return;
      board.letGo();
      if (ahead) {
        ahead = null;
        board.cancel();
        if (shown) place(shown);
      }
      const code = error instanceof BridgeError ? error.code : '';
      if (code && code !== BRIDGE_RESET && code !== BRIDGE_UNAVAILABLE) say(code);
    })
    .finally(() => {
      if (mine !== life) return;
      sending = false;
      refresh(shown);
    });
}

function roll() {
  const v = shown;
  if (!v || !myTurn(v) || v.phase !== 'roll') return;
  void board.hold(colorOf(v, v.turn));
  send('roll', {});
}

/** Moves one of the player's horses, on the board at once. */
function go(move: Move) {
  const v = shown;
  if (!v || !myMoves(v).some((m) => m.horse === move.horse)) return;
  const seat = v.turn;
  sounds.play('token-select');
  stopAsking();
  const after = { ...v, horses: horsesAfter(v, seat, move) };
  ahead = { seat, move, played: show(seat, move, after) };
  send('move', { horse: move.horse });
}

function pick(horse: number | null) {
  const move = shown && myMoves(shown).find((m) => m.horse === horse);
  if (move) go(move);
  return !!move;
}

rollBtn.addEventListener('click', roll);
rollBtn.addEventListener('pointerenter', () => board.setDieUp(true));
rollBtn.addEventListener('pointerleave', () => board.setDieUp(false));

canvas.addEventListener('pointerdown', (event) => {
  const v = shown;
  if (!v || !myTurn(v)) return;
  const [x, y] = [event.clientX, event.clientY];
  if (v.phase === 'roll') {
    if (board.dieAt(x, y)) roll();
    return;
  }
  if (pick(board.moveAt(x, y))) return;
  const own = board.horseAt(mySeat(v), x, y);
  if (own === null) return;
  board.refuse(mySeat(v), own);
  sounds.play('no-move');
});

canvas.addEventListener('pointermove', (event) => {
  const v = shown;
  if (event.pointerType !== 'mouse' || !v || !myTurn(v)) return;
  const [x, y] = [event.clientX, event.clientY];
  const die = v.phase === 'roll' && board.dieAt(x, y);
  const horse = v.phase === 'move' ? board.moveAt(x, y) : null;
  board.setDieUp(die);
  board.setPointed(horse);
  canvas.style.cursor = die || horse !== null ? 'pointer' : '';
});

canvas.addEventListener('pointerleave', () => {
  board.setPointed(null);
  board.setDieUp(false);
});

window.addEventListener('keydown', (event) => {
  const v = shown;
  if (!v || !myTurn(v) || event.repeat) return;
  if ((event.key === ' ' || event.key === 'Enter') && v.phase === 'roll') {
    event.preventDefault();
    roll();
    return;
  }
  const n = Number(event.key);
  if (n >= 1 && n <= HORSES) pick(n - 1);
});

let sized = '';
function layout() {
  const [w, h] = [window.innerWidth, window.innerHeight];
  if (`${w} ${h}` === sized) return;
  sized = `${w} ${h}`;
  document.body.classList.toggle('tall', h > w * 1.05);
  board.resize(w, h);
  const { x, y } = board.wordScreen();
  bannerEl.style.left = `${x}px`;
  bannerEl.style.top = `${y}px`;
  if (!rollBtn.hidden) showRoll();
}

const query = new URLSearchParams(location.search);
board.splash = query.has('splash');
new ResizeObserver(layout).observe(document.body);
window.addEventListener('resize', layout);
layout();
if (board.splash) {
  document.body.classList.add('splash');
  const { view, seat, move, ms } = keyArt();
  me = view.players[seat] as string;
  place(view);
  board.setActive(seat);
  void board.move(seat, move);
  void board.freeze(ms).then(() => document.body.setAttribute('data-ready', ''));
} else if (query.has('demo') || query.has('stage')) {
  board.setGraphics(query.has('low'));
  local = query.has('stage') ? stage(query.get('stage') ?? '', take) : demo(query, take);
  me = local.me;
  seats = local.seats;
  document.addEventListener('visibilitychange', () => pause(document.hidden));
  document.body.setAttribute('data-ready', '');
} else bridge.ready();
/** For browser tests: where a horse of a seat is on the screen. */
Object.assign(window, {
  caNgua: { horseScreen: (s: number, h: number) => board.horseScreen(s, h) },
});

createGuide({
  id: 'ca-ngua',
  steps: [
    { text: 'Chạm để gieo xúc xắc.', at: '#roll', change: () => rollBtn.hidden },
    {
      text: 'Ra 1 hoặc 6 mới được đưa ngựa ra khỏi chuồng.',
      when: () => !!shown && shown.phase !== 'over' && idle(),
    },
    {
      text: 'Chạm con ngựa có vòng sáng để đi.',
      at: () => {
        const v = shown as View;
        const size = Math.max(44, Math.min(innerWidth, innerHeight) * 0.11);
        return myMoves(v).flatMap(({ horse }) => {
          const at = board.horseScreen(mySeat(v), horse);
          return at ? [boxAround(at, size)] : [];
        });
      },
      when: () => !!shown && myMoves(shown).length > 0 && !sending,
      done: () => !!ahead,
    },
    {
      text: 'Dừng đúng ô có ngựa đối phương thì đá nó về chuồng.',
      when: () => !!shown && shown.phase !== 'over' && idle(),
    },
  ],
});
