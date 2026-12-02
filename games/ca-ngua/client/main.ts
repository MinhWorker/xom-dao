/**
 * Cá Ngựa's client. Each `match:state` push is played one after another: the die is thrown on
 * the drum, the horse hops square by square, kicked horses fly home, and only then does the next
 * push show. On the player's turn the die (or the button under it) rolls, and the horses that can
 * move glow; a tap moves one.
 */
import {
  BRIDGE_RESET,
  BRIDGE_UNAVAILABLE,
  BridgeError,
  type BridgeSeat,
  createGameBridge,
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
import { demoSteps, demoView } from './demo.js';
import { glowOf } from './pieces.js';
import { BoardView, STEP_MS } from './scene.js';
import { Sounds } from './sound.js';

const BANNER_MS = 1300;
const TOAST_MS = 2200;
/** How long the end shows before the Hub's results. */
const END_MS = 3600;
/** With one move only, it is played after this pause. */
const AUTO_MS = 650;

interface MatchPush {
  matchId: string;
  status: 'loading' | 'playing' | 'over';
  view?: View;
  result?: { seats: { player: string; place: number }[] };
}

const canvas = document.getElementById('view') as HTMLCanvasElement;
const seatsEl = document.getElementById('seats') as HTMLElement;
const rollBtn = document.getElementById('roll') as HTMLButtonElement;
const bannerEl = document.getElementById('banner') as HTMLElement;
const toastEl = document.getElementById('toast') as HTMLElement;

const board = new BoardView(canvas);
const sounds = new Sounds();

let me = '';
let seats: BridgeSeat[] = [];
let matchId: string | null = null;
let shown: View | null = null;
const queue: MatchPush[] = [];
let busy = false;
let sending = false;
let ending = false;
let doneFor: string | null = null;
let doneTimer = 0;
let autoTimer = 0;
let hovered: number | null = null;
/** A staged Match (`?demo`, `?splash`): nothing is sent. */
let staged = false;

const bridge = createGameBridge({
  onInit(init) {
    sounds.apply(init.settings);
    board.setGraphics(init.settings.graphics === 'low');
    me = init.player.id;
    seats = init.room.seats;
    matchId = null;
    queue.length = 0;
    clearTimeout(doneTimer);
    ending = false;
    sending = false;
    const match = (init.match as View | null) ?? null;
    shown = match;
    if (match) draw(match);
    layout();
    document.body.setAttribute('data-ready', '');
  },
  onMessage(event, data) {
    if (event !== 'match:state') return;
    queue.push(data as MatchPush);
    void pump();
  },
  onSettings(settings) {
    sounds.apply(settings);
    board.setGraphics(settings.graphics === 'low');
  },
  onVisibility(hidden) {
    sounds.setHidden(hidden);
    board.pause(hidden);
  },
});

/** The viewer's seat, or -1 for a spectator. */
const mySeat = (v: View) => v.players.indexOf(me);
const colorOf = (v: View, seat: number) => v.colors[seat] ?? 0;
const nameOf = (v: View, seat: number) =>
  seats.find((s) => s.id === v.players[seat])?.name ?? `Ghế ${seat + 1}`;
const idle = () => !busy && !queue.length && !ending;
const myTurn = (v: View | null) =>
  !!v && v.phase !== 'over' && v.turn === mySeat(v) && idle() && !sending;
const myMoves = (v: View): Move[] =>
  myTurn(v) && v.phase === 'move' ? legalMoves(v, v.turn, v.dice ?? 0) : [];

/** Draws a view at once, with no animation. */
function draw(v: View) {
  const seat = mySeat(v);
  board.setViewer(colorOf(v, seat < 0 ? 0 : seat));
  board.setHorses(v.colors, v.horses);
  const roll = v.last?.kind === 'roll' ? v.last.value : (v.dice ?? null);
  if (roll) board.setDie(roll);
  refresh(v);
}

/** Plays queued pushes one after another. */
async function pump() {
  if (busy) return;
  busy = true;
  refresh(shown);
  try {
    while (queue.length) {
      const push = queue.shift() as MatchPush;
      const fresh = push.matchId !== matchId;
      matchId = push.matchId;
      const v = push.view;
      if (fresh) {
        clearTimeout(doneTimer);
        ending = false;
        if (v) {
          shown = v;
          draw(v);
          if (v.step === 0) {
            sounds.play('game-start');
            banner(v.turn === mySeat(v) ? 'Bạn đi trước' : `${nameOf(v, v.turn)} đi trước`, 'calm');
          }
        }
      } else if (v) {
        const before = shown;
        if (before && v.last && v.step === before.step + 1) await play(v.last, before, v);
        shown = v;
        draw(v);
      }
      if (push.status === 'over') finish(push);
    }
  } finally {
    busy = false;
    refresh(shown);
  }
}

/** Plays one roll or move; `after` is the view once it is done. */
async function play(last: Last, before: View, after: View) {
  board.showPreview(0, null);
  board.setMovable([]);
  board.setCanRoll(false);
  hideRoll();
  const mine = last.seat === mySeat(after);
  const who = nameOf(after, last.seat);
  board.setActive(colorOf(after, last.seat));
  if (last.kind === 'roll') {
    sounds.play('dice-roll');
    await board.roll(colorOf(after, last.seat), last.value);
    if (last.value === 6) {
      sounds.play('dice-six');
      banner('Thêm lượt!', 'good', 1000);
    }
    if (last.stuck) {
      sounds.play('no-move', 120);
      await board.stuck(last.seat);
      if (last.value !== 6) banner(mine ? 'Không đi được' : `${who} không đi được`, 'calm', 1000);
      await wait(650);
    }
    return;
  }
  if (last.from < 0) sounds.play('token-leave');
  else for (let i = 0; i < last.path.length; i++) sounds.play('token-step', i * STEP_MS + 150);
  const team = after.horses[last.seat] ?? [];
  const done = finishedCount(team) === HORSES;
  if (last.kick) {
    const delay = last.from < 0 ? 600 : (last.path.length - 1) * STEP_MS + 380;
    sounds.play('token-bump', delay);
    sounds.play('token-return', delay + 950);
    window.setTimeout(
      () => banner(mine ? 'Đá ngựa!' : `${who} đá ngựa!`, mine ? 'good' : 'bad'),
      delay,
    );
  }
  await board.move(last.seat, last);
  if (last.finish) {
    sounds.play('token-finish');
    if (!done) banner('Về đích!', 'good');
  } else if (last.to > 51 && last.from <= 51) sounds.play('final-lap');
  board.setHorses(after.colors, after.horses);
  updateSeats(after);
  if (done) {
    const over = after.phase === 'over';
    const winner = after.rankings[0] === last.seat;
    if (over) ending = true;
    if (mine)
      banner(
        winner ? 'Chiến thắng!' : `Về đích hạng ${after.rankings.indexOf(last.seat) + 1}`,
        'good',
        END_MS,
      );
    else
      banner(
        winner ? `${who} thắng!` : `${who} về đích`,
        over && mySeat(after) >= 0 ? 'bad' : 'good',
        END_MS,
      );
    sounds.play(mine || mySeat(after) < 0 || !over ? 'win' : 'lose');
    await board.celebrate(last.seat, over);
  } else if (before.dice === 6) {
    banner('Thêm lượt!', 'good', 900);
  }
}

/** The Match is over: once its end has shown, tells the Hub, once per Match. */
function finish(push: MatchPush) {
  if (doneFor === push.matchId) return;
  doneFor = push.matchId;
  ending = true;
  clearTimeout(doneTimer);
  doneTimer = window.setTimeout(() => bridge.done(), END_MS);
  refresh(shown);
}

/** Fills the seats, the button and the glowing horses for the view on screen. */
function refresh(v: View | null) {
  clearTimeout(autoTimer);
  if (!v) return;
  updateSeats(v);
  if (!idle()) return;
  board.setActive(v.phase === 'over' ? -1 : colorOf(v, v.turn));
  const mine = myTurn(v);
  board.setCanRoll(mine && v.phase === 'roll');
  if (mine && v.phase === 'roll') showRoll();
  else hideRoll();
  const moves = myMoves(v);
  const seat = mySeat(v);
  board.setMovable(moves.map((m) => ({ seat, horse: m.horse })));
  board.showPreview(seat, moves.find((m) => m.horse === hovered) ?? null);
  if (moves.length === 1) {
    const only = moves[0] as Move;
    board.showPreview(seat, only);
    autoTimer = window.setTimeout(() => send('move', { horse: only.horse }), AUTO_MS);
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
  rollBtn.style.top = `${Math.min(window.innerHeight - 54, p.y + 8)}px`;
  rollBtn.hidden = false;
}

function hideRoll() {
  rollBtn.hidden = true;
}

let bannerTimer = 0;
function banner(text: string, tone: 'good' | 'bad' | 'calm', ms = BANNER_MS) {
  bannerEl.textContent = text;
  bannerEl.className = `banner shown ${tone}`;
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

const wait = (ms: number) => new Promise((done) => window.setTimeout(done, ms));

/** Sends a roll or a move; a refusal shows unless the Hub already explains it. */
function send(event: 'roll' | 'move', payload: object) {
  if (!myTurn(shown) || sending || staged) return;
  clearTimeout(autoTimer);
  sending = true;
  hideRoll();
  board.setCanRoll(false);
  board.setMovable([]);
  board.showPreview(0, null);
  if (event === 'move') sounds.play('token-select');
  bridge
    .send(event, payload)
    .catch((error: unknown) => {
      const code = error instanceof BridgeError ? error.code : '';
      if (code && code !== BRIDGE_RESET && code !== BRIDGE_UNAVAILABLE) say(code);
    })
    .finally(() => {
      sending = false;
      refresh(shown);
    });
}

function roll() {
  if (shown?.phase !== 'roll') return;
  if (staged && myTurn(shown)) void stagedRoll(shown);
  else send('roll', {});
}

/** `?demo=roll`: throws the die locally, again and again, with no server. */
async function stagedRoll(v: View) {
  busy = true;
  const value = 1 + Math.floor(Math.random() * 6);
  await play({ kind: 'roll', seat: 0, value, stuck: false }, v, v);
  busy = false;
  refresh(v);
}

function pick(horse: number) {
  const v = shown;
  if (!v || !myMoves(v).some((m) => m.horse === horse)) return false;
  send('move', { horse });
  return true;
}

rollBtn.addEventListener('click', roll);
rollBtn.addEventListener('pointerenter', () => board.setDieUp(true));
rollBtn.addEventListener('pointerleave', () => board.setDieUp(false));

canvas.addEventListener('pointerdown', (event) => {
  const v = shown;
  if (!v || !myTurn(v)) return;
  if (v.phase === 'roll') {
    if (board.dieAt(event.clientX, event.clientY)) roll();
    return;
  }
  const hit = board.horseAt(event.clientX, event.clientY);
  if (hit && hit.seat === mySeat(v) && pick(hit.index)) return;
  if (hit && hit.seat === mySeat(v)) sounds.play('no-move');
});

canvas.addEventListener('pointermove', (event) => {
  const v = shown;
  if (!v) return;
  const hit = board.horseAt(event.clientX, event.clientY);
  const own = hit && hit.seat === mySeat(v) ? hit.index : null;
  board.setPointed(mySeat(v), own);
  const up = myTurn(v) && v.phase === 'roll' && board.dieAt(event.clientX, event.clientY);
  board.setDieUp(up);
  if (up || !myTurn(v) || v.phase !== 'move') {
    canvas.style.cursor = up ? 'pointer' : '';
    return;
  }
  if (own === hovered) return;
  hovered = own;
  const move = myMoves(v).find((m) => m.horse === hovered) ?? null;
  if (move) board.showPreview(mySeat(v), move);
  canvas.style.cursor = move ? 'pointer' : '';
});

canvas.addEventListener('pointerleave', () => {
  const v = shown;
  if (v) board.setPointed(mySeat(v), null);
  board.setDieUp(false);
});

window.addEventListener('keydown', (event) => {
  const v = shown;
  if (!v || !myTurn(v)) return;
  if ((event.key === ' ' || event.key === 'Enter') && v.phase === 'roll') {
    event.preventDefault();
    roll();
    return;
  }
  const n = Number(event.key);
  if (n >= 1 && n <= HORSES) pick(n - 1);
});

let sized = '';
/** The canvas area the board and the drum fit into: between the side plaques. */
function layout() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const splash = document.body.classList.contains('splash');
  const side = splash ? 0 : Math.min(170, w * 0.17);
  const rect = splash
    ? { x: w * 0.4, y: h * 0.04, w: w * 0.58, h: h * 0.92 }
    : { x: side, y: 6, w: Math.max(50, w - side * 2), h: h - 12 };
  const key = JSON.stringify([w, h, rect]);
  if (key === sized) return;
  sized = key;
  board.resize(w, h, rect);
  if (!rollBtn.hidden) showRoll();
}

new ResizeObserver(layout).observe(document.body);
const params = new URLSearchParams(location.search);
if (params.has('demo') || params.has('splash')) {
  const demo = demoView();
  staged = true;
  hovered = 0;
  me = demo.players[0] as string;
  seats = demo.players.map((id, i) => ({
    id,
    name: ['Minh', 'Máy 1', 'Máy 2', 'Máy 3'][i] as string,
    bot: i > 0,
  }));
  if (params.has('splash')) document.body.classList.add('splash');
  layout();
  const view: View = params.get('demo') === 'roll' ? { ...demo, phase: 'roll', dice: null } : demo;
  shown = view;
  draw(view);
  board.setActive(colorOf(demo, 0));
  window.setTimeout(() => document.body.setAttribute('data-ready', ''), 1500);
  if (params.get('demo') === 'play') {
    window.setTimeout(async () => {
      busy = true;
      for (const { last, after } of demoSteps(demo)) {
        await play(last, shown as View, after);
        shown = after;
        draw(after);
      }
      busy = false;
      refresh(shown);
    }, 1200);
  }
} else bridge.ready();
layout();
board.frame();
