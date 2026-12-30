/**
 * Hải Chiến's client: the player places their fleet, then fires at the other sea with one tap,
 * their own sea in the minimap, which grows while it is shot at. Their shell flies at the tap and the
 * server's answer is shown where it lands. Each push is played one after another: the shell, the
 * water or the fire, and only then the next.
 */
import {
  BRIDGE_RESET,
  BRIDGE_UNAVAILABLE,
  BridgeError,
  type BridgeSeat,
  boxOver,
  createGameBridge,
  createGuide,
} from '@xomdao/bridge';
import { cellName, cellsOf, index, randomFleet, shipAt } from '../server/game/fleet.js';
import {
  FLEET,
  Hit,
  PACE,
  type Placement,
  type Point,
  Unknown,
  type View,
} from '../server/game/model.js';
import { MARGIN, SPAN } from './chart.js';
import { type Beat, beats, continues } from './present.js';
import {
  type Aim,
  BattleView,
  MAP_GROWS,
  type Rect,
  type SeaPicture,
  type Side,
  wait,
} from './scene.js';
import { badShips, cellIndexes, dragTo, turn, turnAt, withShip } from './setup.js';
import { Sounds } from './sound.js';

const TOAST_MS = 2200;
const BANNER_MS = 1400;
/** How long the end of the Match shows before the Hub's results. */
const END_MS = 3600;
const ABORT_MS = 600;

interface MatchPush {
  matchId: string;
  status: 'loading' | 'playing' | 'over';
  view?: View;
  result?: { seats: { player: string; place: number }[] };
}

const canvas = document.getElementById('view') as HTMLCanvasElement;
const fleetMe = document.getElementById('fleet-me') as HTMLElement;
const fleetThem = document.getElementById('fleet-them') as HTMLElement;
const mini = document.getElementById('mini') as HTMLElement;
const actions = document.getElementById('actions') as HTMLElement;
const map = document.getElementById('map') as HTMLCanvasElement;
const spot = document.getElementById('spot') as HTMLElement;
const bannerEl = document.getElementById('banner') as HTMLElement;
const callEl = document.getElementById('call') as HTMLElement;
const toastEl = document.getElementById('toast') as HTMLElement;
const shuffleBtn = document.getElementById('shuffle') as HTMLButtonElement;
const radarBtn = document.getElementById('radar') as HTMLButtonElement;
const goBtn = document.getElementById('go') as HTMLButtonElement;

const view = new BattleView(canvas);
const sounds = new Sounds();

let me = '';
let seats: BridgeSeat[] = [];
let matchId: string | null = null;
/** The Match whose view is on screen, `null` from an `init` until the first push with a view: the
 * server's first pushes of a Match have none, as its players are still loading. */
let viewed: string | null = null;
/** Grows with each `init`, so that what was still playing before it stops. */
let epoch = 0;
let hidden = false;
/** The view on screen (pushes still to play wait in `queue`). */
let shown: View | null = null;
const queue: MatchPush[] = [];
let busy = false;
/** The player's fleet while they place it; kept for the next Match. */
let layout: Placement[] = randomFleet(Math.random);
let radarMode = false;
let sending = false;
/** The player's shell, in the air since the tap. */
let shell: { p: Point; landed: Promise<void> } | null = null;
/** The cell just scanned, aimed at until the server answers. */
let target: Point | null = null;
/** Where the mouse is over the canvas, or the finger that aims. */
let pointer: { x: number; y: number } | null = null;
/** The finger or button held down to aim: letting go fires. */
let press: { id: number; touch: boolean } | null = null;
/** The ship last touched while placing, and the cell it was touched by, for the R key. */
let picked = { id: -1, grab: 0 };
let doneSentFor: string | null = null;
let donePendingFor: string | null = null;
let doneTimer = 0;
let ending = false;
let drag: {
  id: number;
  grab: number;
  start: Point;
  at: Placement;
  moved: boolean;
  pointer: number;
} | null = null;

for (const panel of [fleetMe, fleetThem]) {
  const list = panel.querySelector('.ships') as HTMLElement;
  for (const ship of FLEET) {
    const li = document.createElement('li');
    const name = document.createElement('span');
    name.className = 'ship';
    name.textContent = ship.name;
    const hp = document.createElement('span');
    hp.className = `hp hull-${FLEET.indexOf(ship)}`;
    hp.style.setProperty('--size', String(ship.size));
    for (let i = 0; i < ship.size; i++) hp.append(document.createElement('i'));
    li.append(name, hp);
    list.append(li);
  }
}

const bridge = createGameBridge({
  onInit(init) {
    sounds.apply(init.settings);
    view.setGraphics(init.settings.graphics === 'low');
    me = init.player.id;
    seats = init.room.seats;
    matchId = null;
    viewed = null;
    epoch++;
    busy = false;
    queue.length = 0;
    clearTimeout(doneTimer);
    donePendingFor = null;
    ending = false;
    radarMode = false;
    sending = false;
    target = null;
    shell = null;
    press = null;
    drag = null;
    view.clear();
    swell(false, 0);
    const match = (init.match as View | null) ?? null;
    shown = match;
    const mine = match?.seas[me]?.ships.filter((s) => s !== null) ?? [];
    if (mine.length === FLEET.length) layout = mine;
    if (match) {
      ending = match.phase === 'over';
      draw(match, false);
      if (ending) view.end(endOf(match), false);
    }
    layoutHud();
  },
  onMessage(event, data) {
    if (event !== 'match:state') return;
    queue.push(data as MatchPush);
    void pump();
  },
  onSettings(settings) {
    sounds.apply(settings);
    view.setGraphics(settings.graphics === 'low');
  },
  onVisibility(now) {
    hidden = now;
    sounds.setHidden(hidden);
    view.pause(hidden);
    document.documentElement.classList.toggle('paused', hidden);
  },
});

/** Takes the player's moves in a Match with no server. */
let local: ((event: string, payload: object) => Promise<void>) | null = null;
const send = (event: string, payload: object): Promise<unknown> =>
  local ? local(event, payload) : bridge.send(event, payload);

/** The seat whose sea is the minimap: the player's, or the first seat's for a spectator. */
const homeId = (v: View) => (v.players.includes(me) ? me : v.players[0]);
const enemyId = (v: View) => (v.players[0] === homeId(v) ? v.players[1] : v.players[0]);
const sideOf = (v: View, id: string): Side => (id === homeId(v) ? 'home' : 'enemy');
const seated = (v: View | null) => !!v && v.players.includes(me);
const placing = (v: View | null) => !!v && v.phase === 'setup' && seated(v) && !v.seas[me]?.ready;
const myTurn = (v: View | null) =>
  !!v && v.phase === 'battle' && v.turn === me && !busy && !queue.length && !ending && !shell;
const endOf = (v: View) => (!seated(v) ? 'watch' : v.winner === me ? 'win' : 'lose');

/** The fleet being placed, with the ship being dragged where it is. */
const placed = () => (drag ? withShip(layout, drag.id, drag.at) : layout);

/** What the player's own sea shows: the fleet being placed, or the view's. */
function homePicture(v: View): SeaPicture {
  const sea = v.seas[homeId(v)];
  if (placing(v) || !sea) {
    return {
      ships: placed(),
      sunk: FLEET.map(() => false),
      marks: sea?.marks ?? [],
      scans: [],
    };
  }
  if (v.phase === 'setup' && !sea.ships.some(Boolean) && seated(v)) {
    return { ...sea, ships: layout };
  }
  return sea;
}

/** Draws a view at once (`animate`: sinkings and reveals play out). */
function draw(v: View, animate: boolean) {
  view.show('home', homePicture(v), animate);
  const enemy = v.seas[enemyId(v)];
  if (enemy) view.show('enemy', enemy, animate, MIDDLE);
  void view.focus(mainSide(v), animate);
  showPlacing(v);
  updateHud(v);
}

/** Where the fog lifts from when no shot opened it. */
const MIDDLE: Point = { x: 5, y: 5 };

/** The sea in the middle of the screen: the player's own while placing, then the other. */
const mainSide = (v: View): Side => (v.phase === 'setup' ? 'home' : 'enemy');

/** Tints the ships that may not stay where they lie, and the cells of the one being dragged. */
function showPlacing(v: View) {
  if (!placing(v)) {
    view.placing([], []);
    return;
  }
  const ships = placed();
  const bad = badShips(ships);
  const shades = ships.flatMap((at, id) =>
    bad[id] || drag?.id === id ? [{ cells: cellIndexes(id, at), ok: !bad[id] }] : [],
  );
  view.placing(shades, bad);
}

/** Plays queued pushes one after another; those that pile up (a hidden tab) are only drawn. */
async function pump() {
  if (busy) return;
  busy = true;
  const mine = epoch;
  try {
    await drain(() => epoch !== mine);
  } finally {
    if (epoch === mine) {
      busy = false;
      if (shown) updateHud(shown);
    }
  }
}

async function drain(stale: () => boolean) {
  while (queue.length) {
    const push = queue.shift() as MatchPush;
    const after = push.view;
    if (push.matchId !== matchId) {
      matchId = push.matchId;
      clearTimeout(doneTimer);
      donePendingFor = null;
    }
    if (after) {
      // The first push after an `init` goes on from the Match that the `init` showed.
      const follows =
        viewed === push.matchId || (viewed === null && !!shown && continues(shown, after));
      viewed = push.matchId;
      if (follows) {
        const before = shown;
        const rushed = hidden || queue.length > 1;
        for (const beat of rushed ? [] : beats(before, after)) {
          await play(beat, after, stale);
          if (stale()) return;
        }
        shell = null;
        const wasMine = before?.turn === me && before.phase === 'battle';
        shown = after;
        if (after.phase === 'over' && !ending) {
          ending = true;
          view.end(endOf(after), false);
        }
        draw(after, !rushed);
        if (after.phase === 'battle' && after.turn === me && !wasMine) sounds.play('turn');
      } else open(after);
    }
    if (push.status === 'over') finish(push);
    updateHud(shown);
  }
}

/** Shows a new Match from its first view: the player's fleet sails in. */
function open(v: View) {
  ending = v.phase === 'over';
  radarMode = false;
  shell = null;
  press = null;
  drag = null;
  view.clear();
  shown = v;
  draw(v, false);
  if (v.phase !== 'setup') return;
  sounds.play('horn');
  if (!hidden) view.arrive();
}

/** Plays one beat on screen; the view after it is `after`. Stops when `stale`. */
async function play(beat: Beat, after: View, stale: () => boolean) {
  if (beat.kind === 'battle') {
    draw(after, true);
    banner('Khai hoả!', 'good');
    sounds.play('turn');
    await wait(1300);
    return;
  }
  if (beat.kind === 'over') {
    ending = true;
    shown = after;
    draw(after, true);
    const how = endOf(after);
    view.end(how, true);
    if (how === 'watch') banner(`${nameOf(beat.winner ?? '')} thắng`, 'good', END_MS);
    else if (how === 'win') banner('Chiến thắng!', 'good', END_MS);
    else banner('Thua trận', 'bad', END_MS);
    sounds.play(how === 'lose' ? 'lose' : 'win');
    if (how !== 'lose') sounds.play('flyby', { delay: 250 });
    return;
  }
  const side = sideOf(after, beat.target);
  const mine = beat.by === me;
  const home = side === 'home';
  const pan = panOf(side, beat.x);
  const show = () =>
    view.show(side, home ? homePicture(after) : sea(after, beat.target), true, beat);
  await view.focus('enemy');
  if (stale()) return;
  if (home) swell(true);
  if (beat.kind === 'scan') {
    sounds.play('radar', { pan });
    target = null;
    view.setAim(null);
    await view.scan(side, beat);
    if (stale()) return;
    show();
    call(side, beat, beat.count ? `${beat.count} ô có tàu` : 'Không có tàu', 'scan');
    await wait(PACE.scan - 1150);
    if (home) swell(false);
    return;
  }
  const flying = shell && mine && shell.p.x === beat.x && shell.p.y === beat.y ? shell : null;
  if (!flying) launch(side, beat);
  await (flying ? flying.landed : wait(PACE.flight));
  if (stale()) return;
  const what = sea(after, beat.target);
  show();
  fillFleet(home ? fleetMe : fleetThem, after, beat.target);
  if (beat.result === 'miss') {
    view.splash(side, beat);
    sounds.play('splash', { pan });
    call(side, beat, mine ? 'Trượt' : 'Hụt', 'calm');
    await wait(PACE.miss);
    if (home) swell(false);
    return;
  }
  if (home) strike();
  const at = beat.ship !== undefined ? what.ships[beat.ship] : null;
  const sunk =
    beat.result === 'sunk' && at && beat.ship !== undefined ? cellsOf(beat.ship, at) : null;
  view.explode(side, beat, sunk);
  sounds.play(sunk ? 'sunk' : 'hit', { pan });
  const ship = FLEET[beat.ship ?? -1]?.name ?? '';
  const tone = home ? 'bad' : 'good';
  if (sunk) call(side, beat, mine ? `Chìm ${ship}!` : `Mất ${ship}`, tone, 1700);
  else call(side, beat, mine ? 'Trúng!' : 'Trúng tàu ta', tone);
  await wait(sunk ? PACE.sunk : PACE.hit);
  if (home) swell(false);
}

const sea = (v: View, id: string) => v.seas[id] as SeaPicture;
/** Where a cell sounds from, left to right; the player's own sea lies to the left. */
const panOf = (side: Side, x: number) => (side === 'home' ? -0.5 : (x - 4.5) * 0.12);

/** Sends a shell on its way, with its sounds. */
function launch(side: Side, p: Point) {
  const pan = panOf(side, p.x);
  sounds.play('fire', { pan: side === 'home' ? 0.6 : -0.4 });
  sounds.play('whistle', { delay: PACE.flight - 700, pan });
  return view.fire(side, p);
}

let swellTimer = 0;
/** The minimap grows while the player's own sea is shot at. */
function swell(on: boolean, after = 450) {
  clearTimeout(swellTimer);
  if (on) mini.classList.add('swell');
  else swellTimer = window.setTimeout(() => mini.classList.remove('swell'), after);
}

/** The Match is over: once its end has shown, tells the Hub, once per Match. */
function finish(push: MatchPush) {
  const id = push.matchId;
  if (doneSentFor === id || donePendingFor === id) return;
  let left = END_MS;
  if (!ending) {
    left = ABORT_MS;
    const mine = push.result?.seats.find((s) => s.player === me);
    if (mine) {
      const won = mine.place === 1;
      ending = true;
      view.end(won ? 'win' : 'lose', true);
      banner(won ? 'Chiến thắng!' : 'Thua trận', won ? 'good' : 'bad', END_MS);
      left = END_MS;
    }
  }
  donePendingFor = id;
  clearTimeout(doneTimer);
  doneTimer = window.setTimeout(() => {
    donePendingFor = null;
    doneSentFor = id;
    bridge.done();
  }, left);
}

const nameOf = (id: string) => seats.find((s) => s.id === id)?.name ?? '';

/** The minimap's sea was hit: its frame flares. */
function strike() {
  mini.classList.remove('struck');
  void mini.offsetWidth;
  mini.classList.add('struck');
}

/** Fills both fleets, the minimap's caption and the buttons. */
function updateHud(v: View | null) {
  if (!v) {
    fleetMe.hidden = fleetThem.hidden = mini.hidden = true;
    return;
  }
  const home = homeId(v);
  const enemy = enemyId(v);
  fillFleet(fleetMe, v, home);
  fillFleet(fleetThem, v, enemy);

  const setup = v.phase === 'setup';
  const battle = v.phase === 'battle';
  mini.hidden = setup;
  (mini.querySelector('figcaption') as HTMLElement).textContent =
    home === me ? 'Biển ta' : nameOf(home);
  const myReady = !!v.seas[me]?.ready;
  const theirReady = !!v.seas[enemy]?.ready;
  shuffleBtn.hidden = !setup || !seated(v) || myReady;
  radarBtn.hidden = !battle || !seated(v) || ((v.seas[me]?.radar ?? 0) <= 0 && !radarMode);
  (radarBtn.querySelector('.count') as HTMLElement).textContent = String(v.seas[me]?.radar ?? 0);
  radarBtn.setAttribute('aria-pressed', String(radarMode));
  radarBtn.disabled = !myTurn(v) || sending;

  view.setTurn(!battle || !seated(v) || v.turn === me);
  goBtn.hidden = !setup || !seated(v);
  goBtn.classList.toggle('waiting', myReady);
  (goBtn.querySelector('span') as HTMLElement).textContent = myReady ? 'Sửa lại' : 'Sẵn sàng';
  goBtn.disabled =
    sending || (myReady && theirReady) || (!myReady && badShips(layout).some(Boolean));

  layoutHud();
  hover();
}

/** One seat's panel: who, series score, turn, and each ship with what is left of it. */
function fillFleet(card: HTMLElement, v: View, id: string) {
  card.hidden = false;
  const seat = seats.find((s) => s.id === id);
  (card.querySelector('.name') as HTMLElement).textContent = seat?.name ?? '';
  (card.querySelector('.who') as HTMLElement).textContent =
    v.phase === 'setup'
      ? v.seas[id]?.ready
        ? 'Sẵn sàng'
        : 'Đang xếp tàu'
      : id === me
        ? 'Bạn'
        : seat?.bot
          ? 'Máy'
          : '';
  showAvatar(card, seat);
  const wins = card.querySelector('.wins') as HTMLElement;
  const score = String(v.wins[id] ?? 0);
  if (wins.dataset.player === id && wins.textContent !== score) {
    wins.classList.remove('bump');
    void wins.offsetWidth;
    wins.classList.add('bump');
  }
  wins.dataset.player = id;
  wins.textContent = score;
  const won = v.phase === 'over' && v.winner === id;
  const active =
    won || (v.phase === 'battle' && v.turn === id) || (v.phase === 'setup' && !v.seas[id]?.ready);
  card.classList.toggle('active', active);
  card.classList.toggle('won', won);
  (card.querySelector('.turn') as HTMLElement).textContent = won
    ? 'Thắng'
    : v.phase === 'setup'
      ? 'Đang xếp'
      : 'Đến lượt';

  const sea = v.seas[id];
  const visible = id === homeId(v) ? homePicture(v) : sea;
  for (const [ship, li] of [...card.querySelectorAll('.ships li')].entries()) {
    const size = FLEET[ship]?.size ?? 0;
    const sunk = !!sea?.sunk[ship];
    const at = visible?.ships[ship];
    const hits = sunk
      ? size
      : at
        ? cellsOf(ship, at).filter((c) => sea?.marks[index(c)] === Hit).length
        : 0;
    li.classList.toggle('sunk', sunk);
    li.classList.toggle('hurt', !sunk && hits > 0);
    for (const [i, seg] of [...li.querySelectorAll('i')].entries()) {
      seg.classList.toggle('lost', i >= size - hits);
    }
  }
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

let bannerTimer = 0;
function banner(text: string, tone: 'good' | 'bad', ms = BANNER_MS) {
  bannerEl.textContent = text;
  bannerEl.className = `banner shown ${tone}`;
  clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => bannerEl.classList.remove('shown'), ms);
}

/** Says what a shot did, rising from its cell; the player's own sea is in the grown minimap. */
function call(
  side: Side,
  p: Point,
  text: string,
  tone: 'good' | 'bad' | 'calm' | 'scan',
  ms = 950,
) {
  const px = (mini.clientWidth * MAP_GROWS) / SPAN;
  const at =
    side === 'enemy'
      ? view.screen('enemy', p)
      : {
          x: mini.offsetLeft + (p.x + 0.5 + MARGIN) * px,
          y: mini.offsetTop + (p.y + 0.5 + MARGIN) * px,
        };
  callEl.textContent = text;
  callEl.className = `call ${tone} ${side}`;
  // It pops in larger than it stays.
  const half = callEl.offsetWidth * 0.58 + 8;
  const x = Math.max(half, Math.min(window.innerWidth - half, at.x));
  // Near the top edge it goes below the cell.
  callEl.style.left = `${x}px`;
  callEl.style.top = `${at.y + (at.y < 84 ? 44 : -44)}px`;
  callEl.style.animationDuration = `${ms}ms`;
  void callEl.offsetWidth;
  callEl.classList.add('shown');
}

let toastTimer = 0;
function say(message: string) {
  toastEl.textContent = message;
  toastEl.classList.add('shown');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('shown'), TOAST_MS);
}

/** Shows a refusal from the server, unless the Hub already explains it. */
function refused(error: unknown) {
  const code = error instanceof BridgeError ? error.code : '';
  if (code && code !== BRIDGE_RESET && code !== BRIDGE_UNAVAILABLE) {
    sounds.play('refused');
    say(code);
  }
}

/** Whether the player may fire (or scan, in radar mode) at a cell of the other sea. */
function canShootAt(v: View, cell: Point) {
  return radarMode || v.seas[enemyId(v)]?.marks[index(cell)] === Unknown;
}

/** What the pointer is over: the cell to fire at, or a cell while placing. */
function aimAt(v: View, x: number, y: number): Aim | null {
  if (placing(v) && view.focused === 'home') {
    const p = view.cellAt('home', x, y);
    return p && { side: 'home', p, kind: 'cell' };
  }
  if (!myTurn(v) || sending || view.focused !== 'enemy') return null;
  const p = view.cellAt('enemy', x, y);
  return p && canShootAt(v, p) ? { side: 'enemy', p, kind: radarMode ? 'radar' : 'fire' } : null;
}

/** Lights the cell under the mouse or the finger, or the one being scanned. */
function hover() {
  const v = shown;
  const aim: Aim | null = target
    ? { side: 'enemy', p: target, kind: 'radar' }
    : v && pointer && !drag
      ? aimAt(v, pointer.x, pointer.y)
      : null;
  view.setAim(aim);
  const onShip = aim?.kind === 'cell' && shipAt(placed(), aim.p) >= 0;
  canvas.style.cursor = drag ? 'grabbing' : onShip ? 'grab' : aim ? 'crosshair' : '';
  // A finger hides the cell it is on, so its name shows above.
  const named = !!press?.touch && !!aim && aim.kind !== 'cell';
  spot.classList.toggle('shown', named);
  if (!named) return;
  const at = view.screen('enemy', aim.p);
  spot.textContent = cellName(aim.p);
  spot.style.translate = `calc(${at.x.toFixed(1)}px - 50%) ${(at.y - 92).toFixed(1)}px`;
}

/** Fires (or scans) at a cell: the shell leaves at once and lands with the server's answer. */
function shoot(cell: Point) {
  if (!myTurn(shown) || sending) return;
  const event = radarMode ? 'scan' : 'fire';
  const mine = epoch;
  sending = true;
  if (radarMode) target = cell;
  else shell = { p: cell, landed: launch('enemy', cell) };
  updateHud(shown);
  send(event, cell)
    .then(() => {
      radarMode = false;
    })
    .catch((error: unknown) => {
      if (epoch !== mine) return;
      shell = null;
      view.recall();
      refused(error);
    })
    .finally(() => {
      if (epoch !== mine) return;
      sending = false;
      target = null;
      if (shown) updateHud(shown);
    });
}

/** Redraws the player's own sea while they place their fleet. */
function redrawPlacing() {
  if (!shown) return;
  view.show('home', homePicture(shown), true);
  showPlacing(shown);
  updateHud(shown);
}

canvas.addEventListener('pointerdown', (event) => {
  const v = shown;
  if (!v) return;
  if (event.pointerType === 'mouse') pointer = { x: event.clientX, y: event.clientY };
  if (placing(v)) {
    const cell = view.cellAt('home', event.clientX, event.clientY);
    if (view.focused !== 'home' || !cell) return;
    const id = shipAt(layout, cell);
    if (id < 0) return;
    const at = layout[id] as Placement;
    const grab = at.v ? cell.y - at.y : cell.x - at.x;
    picked = { id, grab };
    drag = { id, grab, start: cell, at, moved: false, pointer: event.pointerId };
    canvas.setPointerCapture(event.pointerId);
    view.lift(id, true);
    hover();
    return;
  }
  if (press || !event.isPrimary || !myTurn(v) || view.focused !== 'enemy') return;
  press = { id: event.pointerId, touch: event.pointerType !== 'mouse' };
  pointer = { x: event.clientX, y: event.clientY };
  canvas.setPointerCapture(event.pointerId);
  hover();
});

canvas.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'mouse' || press?.id === event.pointerId) {
    pointer = { x: event.clientX, y: event.clientY };
  }
  if (!drag || event.pointerId !== drag.pointer || !shown) {
    hover();
    return;
  }
  const point = view.pointAt('home', event.clientX, event.clientY);
  if (!point) return;
  const cell = { x: Math.floor(point.x), y: Math.floor(point.y) };
  if (!drag.moved && cell.x === drag.start.x && cell.y === drag.start.y) return;
  drag.moved = true;
  const next = dragTo(drag.id, drag.at, drag.grab, cell);
  if (next.x === drag.at.x && next.y === drag.at.y) return;
  drag.at = next;
  redrawPlacing();
});

canvas.addEventListener('pointerleave', () => {
  pointer = null;
  hover();
});

function endDrag(event: PointerEvent) {
  if (!drag || event.pointerId !== drag.pointer || !shown) return;
  const { id, grab, at, moved } = drag;
  drag = null;
  view.lift(id, false);
  layout = withShip(layout, id, moved ? at : (turn(layout, id, grab) ?? at));
  const ok = !badShips(layout)[id];
  if (!ok || !moved) sounds.play(ok ? 'rotate' : 'refused');
  redrawPlacing();
}

/** Letting go fires at the cell under the finger; off the sea, or on a known cell, it does not. */
function release(event: PointerEvent, fires: boolean) {
  if (!press || press.id !== event.pointerId) return;
  const { touch } = press;
  press = null;
  const v = shown;
  if (fires && v && myTurn(v) && view.focused === 'enemy') {
    const cell = view.cellAt('enemy', event.clientX, event.clientY);
    if (cell && canShootAt(v, cell)) shoot(cell);
    else if (cell) sounds.play('refused');
  }
  if (touch) pointer = null;
  hover();
}

canvas.addEventListener('pointerup', (event) => {
  endDrag(event);
  release(event, true);
});
canvas.addEventListener('pointercancel', (event) => {
  endDrag(event);
  release(event, false);
});
view.onDock = () => sounds.play('place', { loud: 0.8 });

/** R turns the ship being dragged, else the one under the mouse, else the one last touched. */
window.addEventListener('keydown', (event) => {
  if (event.key.toLowerCase() !== 'r' || event.ctrlKey || event.metaKey || event.altKey) return;
  if (!placing(shown)) return;
  if (drag) {
    drag.at = turnAt(drag.id, drag.at, drag.grab);
    drag.moved = true;
    sounds.play('rotate');
    redrawPlacing();
    return;
  }
  const cell = pointer && view.cellAt('home', pointer.x, pointer.y);
  const under = cell ? shipAt(layout, cell) : -1;
  const at = layout[under];
  const { id, grab } =
    under >= 0 && cell && at ? { id: under, grab: at.v ? cell.y - at.y : cell.x - at.x } : picked;
  if (!layout[id]) return;
  picked = { id, grab };
  layout = withShip(layout, id, turn(layout, id, grab) ?? (layout[id] as Placement));
  sounds.play(badShips(layout)[id] ? 'refused' : 'rotate');
  redrawPlacing();
});

shuffleBtn.addEventListener('click', () => {
  if (!placing(shown) || !shown) return;
  layout = randomFleet(Math.random);
  sounds.play('rotate');
  redrawPlacing();
});

goBtn.addEventListener('click', () => {
  const v = shown;
  if (!v || sending || v.phase !== 'setup') return;
  const ready = !!v.seas[me]?.ready;
  sending = true;
  updateHud(v);
  if (!ready) sounds.play('ready');
  send(ready ? 'unready' : 'fleet', ready ? {} : { ships: layout })
    .catch(refused)
    .finally(() => {
      sending = false;
      if (shown) updateHud(shown);
    });
});

radarBtn.addEventListener('click', () => {
  if (!myTurn(shown)) return;
  radarMode = !radarMode;
  sounds.play('rotate');
  if (shown) updateHud(shown);
});

/** Where an element lies when nothing scales it (the minimap grows), or `null` when hidden. */
const shownRect = (el: HTMLElement) => {
  if (getComputedStyle(el).display === 'none') return null;
  const { offsetLeft: left, offsetTop: top, offsetWidth: w, offsetHeight: h } = el;
  return { left, top, right: left + w, bottom: top + h };
};

let sized = '';
/** The rect between the panels where the main sea is drawn, and the minimap's. */
function layoutHud() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const pad = 6;
  const left = [mini, fleetMe].map(shownRect).filter((r) => r !== null);
  const right = [fleetThem, actions].map(shownRect).filter((r) => r !== null);
  const top = [mini, fleetThem].map(shownRect).filter((r) => r !== null);
  const bottom = [fleetMe, actions].map(shownRect).filter((r) => r !== null);
  let rect: Rect;
  if (w > h) {
    const x = Math.max(0, ...left.map((r) => r.right)) + pad;
    const end = Math.min(w, ...right.map((r) => r.left)) - pad;
    rect = { x, y: pad, w: Math.max(50, end - x), h: h - pad * 2 };
  } else {
    const y = Math.max(0, ...top.map((r) => r.bottom)) + pad;
    const end = Math.min(h, ...bottom.map((r) => r.top)) - pad;
    rect = { x: pad, y, w: w - pad * 2, h: Math.max(50, end - y) };
  }
  const splash = document.body.classList.contains('splash');
  if (splash) rect = { x: w * 0.42, y: h * 0.06, w: w * 0.52, h: h * 0.88 };
  const m = splash ? null : shownRect(mini);
  const size = m ? mini.clientWidth : 0;
  const key = JSON.stringify([w, h, rect, size]);
  if (key === sized) return;
  sized = key;
  view.resize(w, h, rect);
  view.setMap(size ? map : null, size);
}

new ResizeObserver(layoutHud).observe(document.body);
const query = new URLSearchParams(location.search);
if (query.has('demo') || query.has('splash')) void stage();
else bridge.ready();
layoutHud();

/** Plays with no server (`demo.ts`). */
async function stage() {
  const { DEMO_SEATS, demo, staged } = await import('./demo.js');
  me = DEMO_SEATS[0]?.id ?? '';
  seats = DEMO_SEATS;
  view.setGraphics(query.has('low'));
  if (query.has('splash')) {
    document.body.classList.add('splash');
    layoutHud();
    draw(staged(), false);
    window.setTimeout(() => {
      view.stage();
      document.body.setAttribute('data-ready', '');
    }, 500);
    return;
  }
  local = demo(query, (push) => {
    queue.push(push);
    void pump();
  });
}

/** Where cells are in the window, and what a frame costs, for browser tests. */
Object.assign(window, {
  haiChien: { at: (side: Side, x: number, y: number) => view.screen(side, { x, y }), view },
});

/** Where a whole sea is in the window. */
const seaBox = (side: Side) => {
  const [a, b, c, d] = [
    [-0.5, -0.5],
    [9.5, -0.5],
    [-0.5, 9.5],
    [9.5, 9.5],
  ].map(([x, y]) => view.screen(side, { x: x as number, y: y as number }));
  return boxOver([a, b, c, d] as { x: number; y: number }[]);
};
/** How many shots the player has fired. */
const shots = () => (shown ? (shown.seas[enemyId(shown)]?.marks.filter(Boolean).length ?? 0) : 0);
createGuide({
  id: 'hai-chien',
  steps: [
    {
      text: 'Kéo tàu để dời, chạm vào tàu để xoay.',
      at: () => seaBox('home'),
      when: () => placing(shown) && !busy && !drag,
      next: 'Tiếp',
      change: () => JSON.stringify(layout),
    },
    {
      text: 'Xếp xong thì bấm Sẵn sàng.',
      at: '#go',
      when: () => placing(shown) && !busy && !drag && !goBtn.disabled,
      done: () => !!shown && !placing(shown),
    },
    {
      text: 'Chạm một ô trên biển đối phương để bắn.',
      at: () => seaBox('enemy'),
      when: () => myTurn(shown) && view.focused === 'enemy',
      done: () => !!shell || shots() > 0,
    },
    {
      text: 'Ra-đa cho biết vùng 3×3 có mấy ô có tàu. Mỗi ván dùng một lần.',
      at: '#radar',
      when: () => myTurn(shown) && !radarBtn.hidden && !radarBtn.disabled,
      next: 'Đã hiểu',
      change: () => radarMode,
    },
  ],
});
