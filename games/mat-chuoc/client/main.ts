/**
 * Mạt Chược's client: plays the Hub's pushes one after another on the Three.js table. On their turn
 * the player taps a tile to raise it and again to throw it (or drags it onto the table); ù, cống,
 * phỗng, ăn and "Bỏ qua" are buttons. Their own discard goes at the tap, before the server
 * answers, and comes back if it refuses.
 */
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
import { type Claim, claimSeconds, type HandResult, type View } from '../server/game/model.js';
import { FACES, kindName, kindOf, sortTiles, type Tile, WINDS } from '../server/game/tiles.js';
import { ATLAS, HAN } from './art.js';
import type { Demo } from './demo.js';
import { TILE_H } from './layout.js';
import {
  headline,
  hintOf,
  kongsOf,
  placeOf,
  roundWind,
  shouts,
  signed,
  waitsOf,
  windOf,
} from './present.js';
import { type Shown, TableView } from './scene.js';
import { Sounds } from './sound.js';

const TOAST_MS = 2200;
const END_MS = 4200;
/** A press that goes further than this (px) drags. */
const DRAG_PX = 9;
const PLACES = ['Nhất', 'Nhì', 'Ba', 'Tư'];

interface MatchPush {
  matchId: string;
  status: 'loading' | 'playing' | 'over';
  view?: View;
}

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = byId<HTMLCanvasElement>('view');
const platesEl = byId('plates');
const infoEl = byId('info');
const shoutsEl = byId('shouts');
const hintEl = byId('hint');
const waitsEl = byId('waits');
const actionsEl = byId('actions');
const resultEl = byId('result');
const nextBtn = byId<HTMLButtonElement>('next');
const toastEl = byId('toast');

// The tiles are painted with these fonts, so they must be there first (or be given up on).
await Promise.race([
  Promise.all([
    document.fonts.load(`900 40px "${HAN}"`, '萬東發'),
    document.fonts.load('900 20px "Be Vietnam Pro"', '123'),
    document.fonts.load('900 20px "Be Vietnam Pro"', 'Đắ'),
  ]).catch(() => {}),
  new Promise((done) => window.setTimeout(done, 1500)),
]);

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
/** Tiles are being dealt or shown: the player can't act. */
let staging = false;
let sending = false;
/** The view on screen, and the latest one the server sent. */
let shown: View | null = null;
let latest: View | null = null;
/** The result panel is up. */
let panel = false;
let points: number[] = [];
let selected: Tile | null = null;
let hover: Tile | null = null;
let hints = true;
let hint: Tile | null = null;
/** When the phase the server is in began, and which it is. */
let phaseStart = performance.now();
let phaseKey = '';
let offline: Demo | null = null;
/** Goes up with each `init`, so what was being played before it stops. */
let era = 0;
const queue: MatchPush[] = [];

const receive = (push: MatchPush) => {
  if (push.view) startClock(push.view);
  latest = push.view ?? latest;
  queue.push(push);
  void pump();
};

/** The clock starts as the phase arrives, whatever is still being played on screen. */
function startClock(v: View) {
  const key = `${v.hand} ${v.phase} ${v.turn} ${v.discards.flat().length} ${v.wall} ${v.melds.flat().length}`;
  if (key === phaseKey) return;
  phaseKey = key;
  phaseStart = performance.now();
}

const applySettings = (settings: BridgeSettings) => {
  sounds.apply(settings);
  table.setGraphics(settings.graphics === 'low');
  table.setNumbers(settings.preferences?.numbers !== false);
  hints = settings.preferences?.hints !== false;
  paintSheet();
  refresh();
};

const bridge = createGameBridge({
  onInit(init) {
    era++;
    me = init.player.id;
    seats = init.room.seats;
    matchId = null;
    queue.length = 0;
    staging = sending = panel = false;
    clearTimeout(doneTimer);
    applySettings(init.settings);
    const v = (init.match as View | null) ?? null;
    status = v ? (v.phase === 'over' ? 'over' : 'playing') : 'loading';
    if (v) {
      phaseKey = '';
      startClock(v);
      setup(v);
    }
    refresh();
  },
  onMessage(event, data) {
    if (event === 'match:state') receive(data as MatchPush);
  },
  onSettings: applySettings,
  onVisibility(paused) {
    sounds.setHidden(paused);
    table.pause(paused);
  },
});

const sideOf = (seat: number) => (seat - Math.max(0, mySeat) + 4) % 4;
const panOf = (seat: number) => (seat < 0 ? 0 : ([0, 0.6, 0, -0.6][sideOf(seat)] ?? 0));

let dealt = 0;
table.cue = (name, seat) => {
  const pan = panOf(seat);
  if (name === 'deal') sounds.play('deal', { pan, rate: 0.95 + (dealt++ % 5) * 0.03, gain: 0.7 });
  else if (name === 'throw')
    sounds.play('throw', {
      pan,
      rate: 0.94 + Math.random() * 0.12,
      gain: seat === mySeat ? 1 : 0.8,
    });
  else if (name === 'draw') sounds.play('draw', { pan, gain: seat === mySeat ? 0.8 : 0.4 });
  else sounds.play(name, { pan });
};
table.flowerSpot = (seat) => {
  const box = table.layout.plates[sideOf(seat)];
  return box ? { x: box.x + box.h * 0.4, y: box.y + box.h * 0.4 } : { x: 0, y: 0 };
};

const nameOf = (seat: number) =>
  seat === mySeat ? 'Bạn' : (seats[seat]?.name ?? `Ghế ${seat + 1}`);
const resultOf = (v: View | null): HandResult | undefined =>
  v && (v.phase === 'show' || v.phase === 'over') ? v.results.at(-1) : undefined;
const tableOf = (v: View): Shown => {
  const result = resultOf(v);
  return result ? { ...v, result } : v;
};

/** Draws a view at once, with no animation. */
function setup(v: View) {
  mySeat = seats.findIndex((s) => s.id === me);
  shown = latest = v;
  points = [...v.points];
  selected = hover = null;
  table.setViewer(mySeat);
  table.put(tableOf(v));
  panel = !!resultOf(v);
  if (panel) fillResult(v);
}

/** Plays queued pushes one after another. */
async function pump() {
  if (busy) return;
  busy = true;
  try {
    while (queue.length) {
      const push = queue.shift() as MatchPush;
      const v = push.view;
      const fresh = push.matchId !== matchId;
      if (v) matchId = push.matchId;
      status = push.status;
      const now = era;
      if (fresh) {
        clearTimeout(doneTimer);
        panel = false;
        if (v) {
          mySeat = seats.findIndex((s) => s.id === me);
          if (v.phase === 'deal' && v.hand === 1) {
            table.setViewer(mySeat);
            await deal(v);
          } else setup(v);
        }
      } else if (v && shown) await play(shown, v);
      if (now !== era) continue;
      if (v) shown = v;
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

async function deal(v: View) {
  staging = true;
  panel = false;
  selected = hover = null;
  shown = v;
  points = [...v.points];
  refresh();
  await table.deal(tableOf(v));
}

/** Plays the change from `a` to `b`. */
async function play(a: View, b: View) {
  if (b.phase === 'deal' && b.hand !== a.hand) return deal(b);
  const now = era;
  shown = b;
  if (selected !== null && !b.rack.includes(selected)) selected = null;
  const called = shouts(a, b);
  for (const { seat, text } of called) shout(seat, text);
  const result = b.phase === 'show' && a.phase !== 'show' ? resultOf(b) : undefined;
  if (result) staging = true;
  refresh();
  const moved = table.sync(tableOf(b));
  if (result) {
    await win(b, result, moved);
    return;
  }
  // The next push may start before the last tile lies still, so quick play stays quick.
  const least = called.length ? 460 : b.last && b.last.tile !== a.last?.tile ? 260 : 60;
  await Promise.race([moved, wait(queue.length > 2 ? 40 : least)]);
  if (now !== era) return;
  if (b.phase === 'turn' && b.turn === mySeat && (a.phase !== 'turn' || a.turn !== mySeat))
    sounds.play('ready', { gain: 0.5 });
  if (b.phase === 'over' && a.phase !== 'over') end(b);
}

const wait = (ms: number) =>
  document.hidden || ms <= 0
    ? Promise.resolve()
    : new Promise<void>((done) => window.setTimeout(done, ms));

/** A hand has ended: the winner calls it, everyone's tiles are laid open, then the sums. */
async function win(v: View, r: HandResult, moved: Promise<void>) {
  const now = era;
  if (r.winner >= 0) {
    shout(r.winner, 'Ù!', true);
    sounds.play(r.winner === mySeat || mySeat < 0 ? 'win' : 'lose');
  } else {
    shout(-1, 'Hòa ván');
    sounds.play('drawn');
  }
  await moved;
  if (now !== era) return;
  if (r.tile !== null) table.crown(r.tile);
  if (r.winner === mySeat && r.winner >= 0) table.confetti();
  await wait(r.winner >= 0 ? 1100 : 700);
  if (now !== era) return;
  points = [...v.points];
  panel = true;
  fillResult(v);
  if (r.winner >= 0) sounds.play('pay', { gain: 0.6 });
}

/** The Match is over: places by points, over the last hand's sums. */
function end(v: View) {
  panel = true;
  fillResult(v);
  if (placeOf(v.points, mySeat) === 1 && mySeat >= 0) {
    table.confetti();
    sounds.play('win');
  }
}

/** Tells the Hub once the end has shown, once per Match. */
function finish(push: MatchPush) {
  if (doneFor === push.matchId) return;
  doneFor = push.matchId;
  clearTimeout(doneTimer);
  doneTimer = window.setTimeout(() => bridge.done(), END_MS);
}

// ------------------------------------------------------------------------------ Tiles in the page

let sheetUrl = '';
/** Gives the page the sheet of faces, for the tiles drawn in it. */
function paintSheet() {
  const url = table.sheet.toDataURL('image/png');
  if (url === sheetUrl) return;
  sheetUrl = url;
  document.documentElement.style.setProperty('--sheet', `url(${url})`);
}

function tileEl(kind: number, look = '') {
  const el = document.createElement('i');
  el.className = `tile ${look}`;
  el.title = kindName(kind);
  if (kind >= 0 && kind < FACES) {
    const x = kind % ATLAS.columns;
    const y = Math.floor(kind / ATLAS.columns);
    el.style.backgroundPosition = `${(100 * x) / (ATLAS.columns - 1)}% ${(100 * y) / (ATLAS.rows - 1)}%`;
  }
  return el;
}

// ------------------------------------------------------------------------------ Plates and labels

interface Plate {
  el: HTMLElement;
  img: HTMLImageElement;
  at: (q: string) => HTMLElement;
}
const plates: Plate[] = Array.from({ length: 4 }, () => {
  const el = document.createElement('section');
  el.className = 'plate';
  el.innerHTML =
    '<span class="avatar"><span class="initial"></span><span class="pic"><img alt="" draggable="false" hidden /></span><span class="wind"></span></span><span class="text"><span class="name"></span><span class="points"></span></span><span class="flowers"></span>';
  const at = (q: string) => el.querySelector(q) as HTMLElement;
  const img = at('img') as HTMLImageElement;
  img.addEventListener('load', () => {
    img.hidden = false;
  });
  img.addEventListener('error', () => {
    img.hidden = true;
  });
  platesEl.append(el);
  return { el, img, at };
});

function updatePlates(v: View) {
  for (const [seat, { el, img, at }] of plates.entries()) {
    const box = table.layout.plates[sideOf(seat)];
    if (!box) continue;
    Object.assign(el.style, {
      left: `${box.x}px`,
      top: `${box.y}px`,
      width: `${box.w}px`,
      height: `${box.h}px`,
    });
    el.classList.toggle('column', !table.layout.tall && sideOf(seat) !== 2);
    el.classList.toggle('left', sideOf(seat) === 3);
    const s = seats[seat];
    const wind = windOf(v, seat);
    el.classList.toggle('me', seat === mySeat);
    el.classList.toggle('turn', v.phase === 'turn' && v.turn === seat);
    el.classList.toggle('dealer', wind === 0);
    at('.name').textContent = seat === mySeat ? 'Bạn' : (s?.name ?? `Ghế ${seat + 1}`);
    at('.points').textContent = `${signed(points[seat] ?? 0)} điểm`;
    at('.wind').textContent = WINDS[wind] as string;
    at('.initial').textContent = (s?.name[0] ?? '?').toUpperCase();
    const flowers = v.phase === 'deal' && staging ? [] : (v.flowers[seat] ?? []);
    const row = at('.flowers');
    const key = flowers.join();
    if (row.dataset.key !== key) {
      row.dataset.key = key;
      row.replaceChildren(...sortTiles(flowers).map((t) => tileEl(kindOf(t))));
    }
    const picture = s?.bot ? 'bot' : s?.avatar;
    const src = picture ? `/avatars/${encodeURIComponent(picture)}.webp` : '';
    if (img.dataset.src !== src) {
      img.dataset.src = src;
      img.hidden = true;
      img.classList.toggle('bot', picture === 'bot');
      if (src) img.src = src;
      else img.removeAttribute('src');
    }
  }
}

/** A word called out by a seat (−1: by nobody, in the middle). */
function shout(seat: number, text: string, big = false) {
  const el = document.createElement('b');
  el.textContent = text;
  el.className = big ? 'big' : '';
  const c = table.layout.eye.project(0, 0, 0);
  const p = seat < 0 ? c : table.seatPoint(seat);
  const pull = big ? 0.35 : 0;
  el.style.left = `${p.x + (c.x - p.x) * pull}px`;
  el.style.top = `${p.y + (c.y - p.y) * pull}px`;
  shoutsEl.append(el);
  window.setTimeout(() => el.remove(), big ? 1700 : 1000);
  if (!big && seat >= 0) sounds.play('call', { pan: panOf(seat), gain: 0.7 });
}

const myTurn = () => {
  const v = shown;
  return (
    !!v &&
    v.phase === 'turn' &&
    v.turn === mySeat &&
    mySeat >= 0 &&
    !staging &&
    !sending &&
    status === 'playing' &&
    latest?.step === v.step
  );
};
const claiming = () => {
  const v = shown;
  return v?.phase === 'claim' &&
    v.claims?.length &&
    !staging &&
    !sending &&
    status === 'playing' &&
    latest?.step === v.step
    ? v.claims
    : null;
};

interface Action {
  label: string;
  look: string;
  tiles?: number[];
  run: () => void;
}

/** What the player can do now besides throwing a tile. */
function actions(): Action[] {
  const v = shown;
  if (!v) return [];
  const claims = claiming();
  if (claims) {
    const kind = kindOf(v.last?.tile ?? (v.melds[v.turn]?.at(-1)?.tiles[0] as Tile) ?? 0);
    const claim = (c: Claim) => () => void send('claim', c);
    const out = claims.map((c): Action => {
      if (c.type === 'win') return { label: 'Ù', look: 'win', run: claim(c) };
      if (c.type === 'kong') return { label: 'Cống', look: '', run: claim(c) };
      if (c.type === 'pong') return { label: 'Phỗng', look: '', run: claim(c) };
      const tiles = [...c.tiles.map(kindOf), kind].sort((a, b) => a - b);
      return { label: 'Ăn', look: 'chow', tiles, run: claim(c) };
    });
    return [{ label: 'Bỏ qua', look: 'pass', run: () => void send('pass', {}) }, ...out.reverse()];
  }
  if (!myTurn()) return [];
  const out: Action[] = kongsOf(v, mySeat).map((kind) => ({
    label: 'Cống',
    look: '',
    tiles: [kind],
    run: () => void send('kong', { kind }),
  }));
  if (v.canWin) out.push({ label: 'Ù', look: 'win', run: () => void send('win', {}) });
  return out;
}

let actionKey = '';
function updateActions() {
  const list = actions();
  const { right, bottom, width } = table.layout.actions;
  actionsEl.hidden = !list.length;
  actionsEl.style.right = `${window.innerWidth - right}px`;
  actionsEl.style.bottom = `${window.innerHeight - bottom}px`;
  actionsEl.style.maxWidth = `${width}px`;
  const key = list.map((a) => `${a.label}${a.tiles}`).join('|') + (shown?.step ?? 0);
  if (key === actionKey) return;
  actionKey = key;
  actionsEl.replaceChildren(
    ...list.map((a) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = a.look;
      b.append(a.label);
      if (a.tiles) {
        const row = document.createElement('span');
        row.append(...a.tiles.map((k) => tileEl(k)));
        b.append(row);
        b.ariaLabel = `${a.label} ${a.tiles.map(kindName).join(', ')}`;
      }
      b.addEventListener('click', a.run);
      return b;
    }),
  );
}

/** The hint over a tile, and what the hand waits for (or would, without the raised tile). */
function updateHelp(v: View) {
  const mine = myTurn();
  hint = mine && hints ? hintOf(v, mySeat) : null;
  const at = hint === null || hint === selected ? null : table.handSpot(hint);
  hintEl.hidden = !at;
  if (at) {
    hintEl.style.left = `${at.px}px`;
    hintEl.style.top = `${at.py - (at.w * TILE_H) / 2}px`;
  }
  const live =
    mySeat >= 0 && !staging && !panel && !claiming() && (v.phase === 'turn' || v.phase === 'claim');
  const list = !live
    ? []
    : mine
      ? selected !== null
        ? waitsOf(v, mySeat, selected)
        : []
      : waitsOf(v, mySeat);
  waitsEl.hidden = !list.length;
  if (!list.length) return;
  const { rack, tall, plates: boxes } = table.layout;
  const box = boxes[0];
  if (box) {
    waitsEl.style.left = `${box.x + box.w + 8}px`;
    waitsEl.style.bottom = `${window.innerHeight - rack.top + rack.w * (tall ? 0.3 : 0.42)}px`;
  }
  const label = document.createElement('b');
  label.textContent = 'Chờ';
  waitsEl.replaceChildren(
    label,
    ...list.slice(0, 9).map(({ kind, left }) => {
      const el = document.createElement('span');
      const n = document.createElement('small');
      n.textContent = String(left);
      el.className = left ? '' : 'none';
      el.append(tileEl(kind), n);
      return el;
    }),
  );
}

// ------------------------------------------------------------------------------ The result

function fillResult(v: View) {
  const r = resultOf(v);
  if (!r) return;
  const over = v.phase === 'over';
  const { title, detail } = headline(r, nameOf);
  const place = placeOf(v.points, mySeat);
  byId('title').textContent =
    over && mySeat >= 0 ? (place === 1 ? 'Bạn thắng!' : `Hạng ${place}`) : title;
  byId('detail').textContent = over ? `Hết ${v.hands} ván` : detail;
  resultEl.classList.toggle('mine', over ? place === 1 : r.winner === mySeat);
  const wonEl = byId('won');
  const fansEl = byId('fans');
  wonEl.hidden = r.winner < 0 || over;
  fansEl.hidden = wonEl.hidden || !r.fans.length;
  if (r.winner >= 0) {
    const hand = (r.hands[r.winner] ?? []).filter((t) => t !== r.tile);
    const group = (tiles: readonly Tile[], look = '') => {
      const el = document.createElement('span');
      el.append(...tiles.map((t) => tileEl(kindOf(t), look)));
      return el;
    };
    wonEl.replaceChildren(
      ...(v.melds[r.winner] ?? []).map((m) => group(m.tiles)),
      group(hand),
      group(r.tile === null ? [] : [r.tile], 'taken'),
    );
    fansEl.replaceChildren(
      ...r.fans.map((f) => {
        const el = document.createElement('span');
        const b = document.createElement('b');
        b.textContent = String(f.fan);
        el.append(f.name, b);
        return el;
      }),
    );
  }
  const order = v.points
    .map((_, s) => s)
    .sort((a, b) => (over ? (v.points[b] ?? 0) - (v.points[a] ?? 0) : sideOf(a) - sideOf(b)));
  byId('scores').replaceChildren(
    ...order.map((s) => {
      const el = document.createElement('p');
      const delta = r.points[s] ?? 0;
      el.className = `${s === mySeat ? 'me' : ''} ${delta > 0 ? 'up' : delta < 0 ? 'down' : ''}`;
      const name = document.createElement('span');
      name.textContent = `${over ? `${PLACES[placeOf(v.points, s) - 1]} · ` : ''}${nameOf(s)}`;
      const change = document.createElement('i');
      change.textContent = over ? '' : signed(delta);
      const total = document.createElement('b');
      total.textContent = signed(v.points[s] ?? 0);
      el.append(name, change, total);
      return el;
    }),
  );
}

nextBtn.addEventListener('click', () => {
  sounds.play('select');
  void send('next', {});
});

// ------------------------------------------------------------------------------ The whole screen

function refresh() {
  const v = shown;
  if (!v) return;
  const { layout } = table;
  platesEl.hidden = infoEl.hidden = false;
  document.body.classList.toggle('tall', layout.tall);
  document.body.dataset.size = layout.size;
  infoEl.style.left = `${layout.info.x}px`;
  infoEl.style.top = `${layout.info.y}px`;
  byId('round').textContent = `Ván ${v.hand}/${v.hands}`;
  byId('wind').textContent = roundWind(v);
  updatePlates(v);
  updateActions();
  updateHelp(v);
  resultEl.hidden = !panel;
  nextBtn.hidden = v.phase !== 'show' || v.hand >= v.hands || mySeat < 0;
  nextBtn.disabled = sending || !!v.ready[mySeat];
  nextBtn.textContent = v.ready[mySeat] ? 'Chờ mọi người' : 'Ván tiếp';
  if (!myTurn()) selected = null;
  table.raise(selected, hover);
  updateClock();
}

function clockLimit(v: View) {
  if (v.phase === 'turn') return v.seconds * 1000;
  return v.phase === 'claim' ? claimSeconds(v.seconds) * 1000 : 0;
}

let lastTick = -1;
/** The console: the seconds left of the turn, and the tiles left in the wall. */
function updateClock() {
  const v = shown;
  if (!v) return;
  const limit = status === 'playing' && !staging ? clockLimit(v) : 0;
  const ms = Math.max(0, limit - (performance.now() - phaseStart));
  const left = Math.ceil(ms / 1000);
  const mine = v.phase === 'claim' ? !!claiming() : v.turn === mySeat;
  // Nobody else learns that a discard is being thought about for long: only one's own clock shows.
  const urgent = !!limit && mine && left <= 5;
  table.setConsole({
    winds: [0, 1, 2, 3].map((side) => windOf(v, (side + Math.max(0, mySeat)) % 4)),
    turn: v.phase === 'turn' && !staging ? sideOf(v.turn) : -1,
    big: limit && (v.phase === 'turn' || mine) ? String(left) : String(v.wall),
    small: limit && (v.phase === 'turn' || mine) ? `Còn ${v.wall}` : 'quân',
    urgent,
  });
  if (urgent && left !== lastTick && left > 0) sounds.play('tick');
  lastTick = left;
}

let toastTimer = 0;
function say(message: string) {
  toastEl.textContent = message;
  toastEl.classList.add('shown');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('shown'), TOAST_MS);
}

// ----------------------------------------------------------------------------- What the player does

/** Sends a move; a refusal puts the table back and shows, unless the Hub explains it itself. */
async function send(event: string, payload: object) {
  const v = shown;
  if (!v || sending) return;
  const now = era;
  sending = true;
  refresh();
  try {
    await (offline ? offline.send(event, payload) : bridge.send(event, payload));
  } catch (error) {
    const code = error instanceof BridgeError ? error.code : String((error as Error).message);
    if (code === BRIDGE_RESET || now !== era) return;
    if (code && code !== BRIDGE_UNAVAILABLE) say(code);
    if (latest && !busy) {
      shown = latest;
      void table.sync(tableOf(latest));
    }
  } finally {
    if (now === era) {
      sending = false;
      refresh();
    }
  }
}

/** Throws a tile, on screen at once. */
function discard(tile: Tile) {
  const v = shown;
  if (!v || !myTurn()) return;
  selected = hover = null;
  const foreseen: View = {
    ...v,
    rack: v.rack.filter((t) => t !== tile),
    counts: v.counts.map((n, s) => (s === mySeat ? n - 1 : n)),
    discards: v.discards.map((d, s) => (s === mySeat ? [...d, tile] : d)),
    drawn: null,
    drew: false,
    canWin: false,
    last: { seat: mySeat, tile },
  };
  shown = foreseen;
  table.drag(null);
  void table.sync(tableOf(foreseen));
  void send('discard', { tile });
}

let press: {
  tile: Tile;
  id: number;
  x: number;
  y: number;
  was: Tile | null;
  drags: boolean;
} | null = null;

canvas.addEventListener('pointerdown', (event) => {
  if (press || !myTurn()) return;
  const tile = table.tileAt(event.clientX, event.clientY);
  if (tile === null) {
    if (selected !== null) {
      selected = null;
      refresh();
    }
    return;
  }
  press = {
    tile,
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    was: selected,
    drags: false,
  };
  canvas.setPointerCapture(event.pointerId);
  if (selected !== tile) {
    selected = tile;
    sounds.play('select');
    refresh();
  }
});

canvas.addEventListener('pointermove', (event) => {
  if (!press) {
    const over =
      event.pointerType === 'mouse' && myTurn() ? table.tileAt(event.clientX, event.clientY) : null;
    if (over === hover) return;
    hover = over;
    canvas.style.cursor = over === null ? '' : 'pointer';
    table.raise(selected, hover);
    return;
  }
  if (event.pointerId !== press.id) return;
  if (!press.drags) {
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < DRAG_PX) return;
    press.drags = true;
  }
  if (myTurn()) table.drag(press.tile, event.clientX, event.clientY);
});

function release(event: PointerEvent, dropped: boolean) {
  if (!press || event.pointerId !== press.id) return;
  const { tile, was, drags } = press;
  press = null;
  if (drags) {
    const away = event.clientY < table.layout.rack.top - table.layout.rack.w * 0.35;
    if (dropped && away && myTurn()) discard(tile);
    else {
      table.drag(null);
      refresh();
    }
  } else if (dropped && was === tile) discard(tile);
}
canvas.addEventListener('pointerup', (event) => release(event, true));
canvas.addEventListener('pointercancel', (event) => release(event, false));

function layout() {
  table.resize(window.innerWidth, window.innerHeight);
  refresh();
}

/** `?splash`: a staged hand, for the Hub's art. */
function stage() {
  document.body.classList.add('splash');
  table.splash(window.innerWidth, window.innerHeight);
  window.setTimeout(() => {
    table.draw();
    document.body.setAttribute('data-ready', '');
  }, 500);
}

paintSheet();
const query = new URLSearchParams(location.search);
if (query.has('splash')) stage();
else {
  window.addEventListener('resize', layout);
  layout();
  window.setInterval(updateClock, 250);
  if (query.has('demo')) {
    const { demo } = await import('./demo.js');
    offline = demo(query, receive);
    seats = offline.seats;
    me = seats[0]?.id ?? '';
    table.setGraphics(query.has('low'));
  } else bridge.ready();
}

/** Where things are on screen, for browser tests. */
(window as unknown as { matChuoc: object }).matChuoc = {
  /** The player's tiles and where to tap them. */
  hand: () =>
    (shown?.rack ?? []).map((t) => {
      const s = table.handSpot(t);
      return { tile: t, name: kindName(kindOf(t)), x: s?.px, y: s?.py };
    }),
  ready: myTurn,
  hint: () => hint,
  view: () => shown,
};

/** The player's standing tiles in the window. */
const handBox = () => {
  const spots = (shown?.rack ?? []).flatMap((tile) => table.handSpot(tile) ?? []);
  if (!spots.length) return null;
  const { w } = spots[0] as { w: number };
  const {
    x,
    y,
    w: wide,
    h,
  } = boxOver(
    spots.map(({ px, py }) => ({ x: px, y: py })),
    w / 2,
  );
  const more = (w * (TILE_H - 1)) / 2;
  return { x, y: y - more, w: wide, h: h + 2 * more };
};
createGuide({
  id: 'mat-chuoc',
  steps: [
    { text: 'Gom đủ 4 bộ ba quân và 1 đôi trước là ù.', at: handBox, when: myTurn },
    {
      text: 'Tới lượt thì đánh đi một quân: chạm để nhấc, chạm lần nữa để đánh.',
      at: handBox,
      when: () => myTurn() && !press,
      done: () => sending || (latest?.discards[mySeat]?.length ?? 0) > 0,
    },
    {
      text: 'Bạn lấy được quân vừa đánh. Chọn một nút, hoặc Bỏ qua.',
      at: '#actions',
      when: () => !!claiming(),
      change: () => sending,
    },
  ],
});
