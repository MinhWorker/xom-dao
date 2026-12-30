/**
 * Rào Làng's client: plays the Hub's pushes one after another in the Three.js yard and sends the
 * player's moves. A tap on a lit plot steps there. A mouse shows the fence it would build and
 * builds it with a click; a finger places the fence, can drag it along, and builds it with the
 * button or a second tap. `?demo[=seed]` plays with no server (`demo.ts`).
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
import type { Last, State } from '../server/game/model.js';
import { FAULTS } from '../server/game/RaoLangGame.js';
import { fenceFault, legalSteps, stepsLeft } from '../server/game/rules.js';
import { animalOf } from './colors.js';
import { demo, type Push } from './demo.js';
import { type Cue, YardView } from './scene.js';
import { Sounds } from './sound.js';
import { firstGhost, staged } from './staging.js';

const TOAST_MS = 2200;
/** How long the end shows before the Hub's results. */
const END_MS = 3400;
/** How far a finger goes before a tap on a plot becomes dragging a fence. */
const DRAG_PX = 10;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('yard');
const table = document.querySelector('.table') as HTMLElement;
const seatsEl = $('seats');
const seatTemplate = $<HTMLTemplateElement>('seat');
const spotEl = $('spot');
const bannerEl = $('banner');
const toastEl = $('toast');
const faultEl = $('fault');
const pileBtn = $<HTMLButtonElement>('pile');
const turnBtn = $<HTMLButtonElement>('turn-fence');
const buildBtn = $<HTMLButtonElement>('build');
const dropBtn = $<HTMLButtonElement>('drop');
const yard = new YardView(canvas);
const sounds = new Sounds();
const query = new URLSearchParams(location.search);

let me = '';
let seats: BridgeSeat[] = [];
let matchId: string | null = null;
let status: Push['status'] = 'loading';
let doneFor: string | null = null;
let doneTimer = 0;
let sending = false;
let busy = false;
let hints = true;
/** What the yard shows. */
let shown: State | null = null;
/** The player's own move, played before the server answers, until its push arrives. */
let ahead: Last | null = null;
/** That move, while it plays in the yard. */
let local: Promise<void> = Promise.resolve();
/** The fence being placed, and whether a mouse merely passes over it. */
let ghost: { slot: number; passing: boolean } | null = null;
let over: number | null = null;
const queue: Push[] = [];
/** Counts the times the Hub had the whole Match drawn anew. */
let shows = 0;

const applySettings = (settings: BridgeSettings) => {
  sounds.apply(settings);
  yard.setGraphics(settings.graphics === 'low');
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
    ahead = ghost = null;
    bannerEl.classList.remove('shown');
    delete document.body.dataset.end;
    yard.reset();
    shown = (init.match as State | null) ?? null;
    if (shown) {
      status = shown.phase === 'over' ? 'over' : 'playing';
      yard.show(shown, viewerOf(shown));
      if (shown.phase === 'over') end(shown, false);
    }
    refresh();
  },
  onMessage(event, data) {
    if (event !== 'match:state') return;
    queue.push(data as Push);
    void pump();
  },
  onSettings: applySettings,
  onVisibility(paused) {
    sounds.setHidden(paused);
    yard.pause(paused);
    document.documentElement.classList.toggle('paused', paused);
  },
});
const practice = query.has('demo') ? demo(query) : null;
const port = practice ?? bridge;

const mySeat = (state: State | null) => state?.runners.findIndex((r) => r.id === me) ?? -1;
const viewerOf = (state: State) => state.runners[mySeat(state)]?.edge ?? 0;
const nameOf = (id: string) => seats.find((s) => s.id === id)?.name ?? '';
const myTurn = () =>
  status === 'playing' &&
  shown?.phase === 'play' &&
  shown.runners[shown.turn]?.id === me &&
  !sending &&
  !busy &&
  !ahead &&
  !queue.length;
const mySteps = () => (shown && myTurn() ? legalSteps(shown, shown.turn) : []);
const faultOf = (slot: number) => (shown ? fenceFault(shown, shown.turn, slot) : null);

const same = (a: Last, b: Last | null) =>
  a.kind === b?.kind &&
  a.by === b.by &&
  (a.kind !== 'step' || a.to === (b as typeof a).to) &&
  (a.kind !== 'fence' || a.slot === (b as typeof a).slot);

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
      if (fresh) await begin(v);
      else if (v) await goOn(v);
      // The Hub drew the Match anew while this played.
      if (turn !== shows) continue;
      if (push.status === 'over') finish(push);
      refresh();
    }
  } finally {
    busy = false;
    announce();
    refresh();
  }
}

/** Shows a new Match. */
async function begin(v: State | undefined) {
  clearTimeout(doneTimer);
  delete document.body.dataset.end;
  bannerEl.classList.remove('shown');
  ahead = ghost = null;
  heard = -1;
  if (!v) return;
  yard.reset();
  shown = v;
  yard.show(v, viewerOf(v));
  updateHud();
  if (v.phase === 'over') end(v, false);
  if (v.plies || v.phase !== 'play') return;
  const first = v.runners[v.turn] as State['runners'][number];
  sounds.play('start');
  banner(first.id === me ? 'Bạn đi trước' : `${nameOf(first.id)} đi trước`, '', 1500);
  await yard.open(cue('step'));
}

/** Plays what led from the Match on show to `v`. */
async function goOn(v: State) {
  const turn = shows;
  const before = shown;
  const { last } = v;
  const foreseen = ahead && same(ahead, last);
  ahead = null;
  if (!foreseen && before && last && (v.plies === before.plies + 1 || last.kind === 'leave'))
    await animate(last);
  if (turn !== shows) return;
  shown = v;
  yard.show(v, viewerOf(v));
  if (v.phase === 'over' && before?.phase !== 'over') end(v, true);
}

function animate(last: Last): Promise<void> {
  if (last.kind === 'step') return yard.step(last.by, last.from, last.to, cue('step', last));
  if (last.kind === 'fence') return yard.build(last.slot, last.by, cue('fence'));
  sounds.play('away');
  say(`${nameOf(shown?.runners[last.by]?.id ?? '')} đã rời sân`);
  return yard.leave(last.by);
}

/** What a move sounds like: a jump over another animal is longer than a step. */
function cue(_kind: string, last?: Last & { kind: 'step' }): Cue {
  const far = last && ![1, 9].includes(Math.abs(last.from - last.to));
  return (name, x) => {
    const pan = x / 8;
    const rate = 0.94 + Math.random() * 0.12;
    if (name === 'hop') sounds.play(far ? 'jump' : 'hop', { pan, rate });
    else sounds.play(name, { pan, rate });
  };
}

let heard = -1;
/** A soft call when the turn comes to the player. */
function announce() {
  if (!shown || !myTurn() || heard === shown.plies) return;
  heard = shown.plies;
  if (shown.plies) sounds.play('turn');
}

/** The end of the Match. */
function end(state: State, sound: boolean) {
  const mine = mySeat(state);
  const left = stepsLeft(state);
  const { winner } = state;
  const by = state.runners.findIndex((r) => r.id === winner);
  const won = winner !== null && winner === me;
  const place =
    1 +
    state.runners.filter((r, i) => !r.left && (left[i] as number) < (left[mine] as number)).length;
  const detail =
    state.ending === 'leave'
      ? 'Mọi người đã rời sân'
      : state.ending === 'limit'
        ? 'Hết lượt, tính theo số bước còn lại'
        : mine >= 0 && !won
          ? `${nameOf(winner ?? '')} về chuồng trước${state.runners.length > 2 ? `, bạn hạng ${place}` : ''}`
          : '';
  const title = !winner ? 'Hoà' : won ? 'Thắng!' : mine >= 0 ? 'Thua' : `${nameOf(winner)} thắng`;
  const tone = !winner ? 'draw' : won || mine < 0 ? 'win' : 'lose';
  banner(title, detail, END_MS + 1200, tone);
  document.body.dataset.end = tone;
  if (!sound) return;
  sounds.play(tone);
  if (by >= 0) yard.cheer(by, tone === 'win');
}

/** Tells the Hub once the end has shown, once per Match. */
function finish(push: Push) {
  if (doneFor === push.matchId) return;
  doneFor = push.matchId;
  if (!push.view && shown?.phase !== 'over') {
    const mine = push.result?.seats.find((s) => s.player === me);
    if (mine) banner(mine.place === 1 ? 'Thắng!' : 'Thua', '', END_MS);
  }
  clearTimeout(doneTimer);
  doneTimer = window.setTimeout(() => bridge.done(), END_MS);
}

// ------------------------------------------------------------------------------------------ HUD

/** Fills the cards, the buttons and the marks in the yard. */
function refresh() {
  const live = myTurn();
  if (!live) {
    ghost = null;
    over = null;
  }
  updateHud();
  const playing = shown?.phase === 'play';
  const next = ahead ? null : (shown?.turn ?? null);
  yard.setMarks({
    steps: hints && !(busy && !live) ? mySteps() : [],
    over,
    ghost: ghost && { slot: ghost.slot, ok: !faultOf(ghost.slot) },
    turn: playing && status === 'playing' ? next : null,
  });
}

function seatCard(i: number) {
  while (seatsEl.children.length <= i) {
    seatsEl.append(seatTemplate.content.cloneNode(true));
    const img = seatsEl.lastElementChild?.querySelector('img') as HTMLImageElement;
    img.addEventListener('load', () => {
      img.hidden = false;
    });
    img.addEventListener('error', () => {
      img.hidden = true;
    });
  }
  return seatsEl.children[i] as HTMLElement;
}

function updateHud() {
  const state = shown;
  const runners = state?.runners ?? [];
  while (seatsEl.children.length > runners.length) seatsEl.lastElementChild?.remove();
  const left = state ? stepsLeft(state) : [];
  const fault = state && ghost ? faultOf(ghost.slot) : null;
  const then =
    state && ghost && !fault
      ? stepsLeft({ ...state, fences: [...state.fences, { slot: ghost.slot, by: state.turn }] })
      : left;
  for (const [i, runner] of runners.entries()) {
    const card = seatCard(i);
    const seat = seats.find((s) => s.id === runner.id);
    card.style.setProperty('--own', animalOf(i).color);
    (card.querySelector('.name') as HTMLElement).textContent = seat?.name ?? '';
    (card.querySelector('.who') as HTMLElement).textContent = [
      animalOf(i).name,
      runner.left ? 'đã rời' : runner.id === me ? 'bạn' : seat?.bot ? 'máy' : '',
    ]
      .filter(Boolean)
      .join(' · ');
    showAvatar(card, seat);
    const steps = card.querySelector('.steps') as HTMLElement;
    const more = (then[i] as number) - (left[i] as number);
    (steps.firstElementChild as HTMLElement).textContent = runner.left ? '' : String(then[i]);
    steps.classList.toggle('longer', more > 0);
    steps.hidden = runner.left;
    const fences = card.querySelector('.fences') as HTMLElement;
    fences.setAttribute('aria-label', `còn ${runner.fences} rào`);
    if (fences.children.length !== runner.fences)
      fences.replaceChildren(
        ...Array.from({ length: runner.fences }, () => document.createElement('i')),
      );
    const won = state?.phase === 'over' && state.winner === runner.id;
    card.classList.toggle(
      'active',
      won || (state?.phase === 'play' && status === 'playing' && state.turn === i && !ahead),
    );
    card.classList.toggle('gone', runner.left);
  }
  const live = myTurn();
  const mine = runners[mySeat(state)];
  const placing = !!ghost && !ghost.passing;
  pileBtn.hidden = placing || !mine || state?.phase !== 'play';
  pileBtn.disabled = !live || !mine?.fences;
  pileBtn.textContent = mine?.fences ? `Rào: ${mine.fences}` : 'Hết rào';
  turnBtn.hidden = buildBtn.hidden = dropBtn.hidden = !placing;
  buildBtn.disabled = !!fault;
  faultEl.textContent = placing && fault ? FAULTS[fault] : '';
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

// ---------------------------------------------------------------------------------------- Moves

/** Plays the player's move in the yard at once and sends it; a refusal takes it back. */
function play(last: Last & { kind: 'step' | 'fence' }) {
  const before = shown as State;
  const turn = shows;
  ghost = null;
  over = null;
  ahead = last;
  sending = true;
  refresh();
  local = animate(last);
  const sent =
    last.kind === 'step'
      ? port.send('step', { to: last.to })
      : port.send('fence', { slot: last.slot });
  sent
    .catch(async (error: unknown) => {
      await local;
      if (turn !== shows) return;
      if (ahead === last) {
        ahead = null;
        yard.show(before, viewerOf(before));
      }
      const code =
        error instanceof BridgeError ? error.code : error instanceof Error ? error.message : '';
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

function stepTo(cell: number) {
  const state = shown as State;
  const from = state.runners[state.turn]?.cell as number;
  play({ kind: 'step', by: state.turn, from, to: cell });
}

function build() {
  if (!ghost || !shown || !myTurn()) return;
  const fault = faultOf(ghost.slot);
  if (fault) {
    sounds.play('refused');
    say(FAULTS[fault]);
    return;
  }
  play({ kind: 'fence', by: shown.turn, slot: ghost.slot });
}

function setGhost(slot: number | null, passing = false) {
  if (ghost?.slot === slot && ghost?.passing === passing) return;
  if (slot !== null && ghost?.slot !== slot && !passing) sounds.play('aim', { gain: 0.6 });
  ghost = slot === null ? null : { slot, passing };
  refresh();
}

/** The finger on the yard: where it went down, and what a tap there would do. */
let press: { id: number; x: number; y: number; step: number | null; build: boolean } | null = null;

const canBuild = () => myTurn() && !!shown?.runners[shown.turn]?.fences;

/** Shows what the mouse points at: a plot, or the fence a click would build. */
function point(event: PointerEvent) {
  const aim = myTurn() ? yard.aimAt(event.clientX, event.clientY, mySteps()) : null;
  const cell = aim && 'cell' in aim ? aim.cell : null;
  const slot = aim && 'slot' in aim && canBuild() ? aim.slot : null;
  canvas.style.cursor = cell !== null || slot !== null ? 'pointer' : '';
  if (cell !== over) {
    over = cell;
    refresh();
  }
  setGhost(slot, true);
}

canvas.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || event.button > 0) return;
  if (!myTurn()) return;
  const mouse = event.pointerType === 'mouse';
  if (mouse) point(event);
  const aim = yard.aimAt(event.clientX, event.clientY, mySteps());
  if (!aim) {
    setGhost(null);
    return;
  }
  if ('cell' in aim) {
    press = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      step: aim.cell,
      build: false,
    };
  } else {
    if (!canBuild()) {
      sounds.play('refused');
      say(FAULTS['none-left']);
      return;
    }
    const again = !mouse && ghost?.slot === aim.slot;
    press = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      step: null,
      build: mouse || again,
    };
    if (!mouse) setGhost(aim.slot);
  }
  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'mouse') {
    if (!press) point(event);
    return;
  }
  if (!press || press.id !== event.pointerId) return;
  if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < DRAG_PX) return;
  press.step = null;
  press.build = false;
  if (!canBuild()) return;
  // Once it moves, the finger drags a fence, over the lit plots too.
  const aim = yard.aimAt(event.clientX, event.clientY, []);
  if (aim && 'slot' in aim) setGhost(aim.slot);
});

for (const name of ['pointerup', 'pointercancel'] as const)
  canvas.addEventListener(name, (event) => {
    if (!press || press.id !== event.pointerId) return;
    const { step, build: ready, x, y } = press;
    press = null;
    if (name === 'pointercancel' || !myTurn()) return;
    if (event.pointerType === 'mouse' && Math.hypot(event.clientX - x, event.clientY - y) > DRAG_PX)
      return;
    if (step !== null) stepTo(step);
    else if (ready) build();
  });

canvas.addEventListener('pointerleave', (event) => {
  if (event.pointerType !== 'mouse' || press) return;
  over = null;
  if (ghost?.passing) setGhost(null);
  else refresh();
});

pileBtn.addEventListener('click', () => {
  if (shown && canBuild()) setGhost(firstGhost(shown));
});
turnBtn.addEventListener('click', () => {
  if (ghost) setGhost(ghost.slot ^ 1);
});
dropBtn.addEventListener('click', () => setGhost(null));
buildBtn.addEventListener('click', build);

// --------------------------------------------------------------------------------------- Layout

let sized = '';
/** Side by side in a wide window, one above the other in a tall one, and the yard fits between. */
function layout() {
  const tall = innerHeight > innerWidth * 0.95;
  table.dataset.layout = tall ? 'stack' : 'split';
  table.dataset.seats = String(shown?.runners.length ?? 2);
  const { left, top, width, height } = spotEl.getBoundingClientRect();
  const key = [innerWidth, innerHeight, left, top, width, height].map(Math.round).join();
  if (key === sized) return;
  sized = key;
  document.body.style.setProperty('--middle', `${left + width / 2}px`);
  yard.resize(innerWidth, innerHeight, {
    x: left,
    y: top,
    width: Math.max(80, width),
    height: Math.max(80, height),
  });
}

if (query.has('splash')) {
  document.body.classList.add('splash');
  const { state, marks } = staged();
  yard.stage(state, marks);
  yard.resize(innerWidth, innerHeight, { x: 0, y: 0, width: innerWidth, height: innerHeight });
  window.setTimeout(() => {
    yard.drawStage();
    document.body.setAttribute('data-ready', '');
  }, 500);
} else {
  new ResizeObserver(layout).observe(table);
  layout();
  if (practice) {
    ({ me, seats } = practice);
    yard.setGraphics(query.has('low'));
    void practice.run((push) => {
      queue.push(push);
      return pump();
    });
  } else bridge.ready();
}

/** Where things are on screen and whether the player may move, for browser tests. */
(window as unknown as { raoLang: object }).raoLang = {
  cellAt: (cell: number) => yard.cellAt(cell),
  slotAt: (slot: number) => yard.slotAt(slot),
  steps: mySteps,
  myTurn,
};

/** Where a plot is in the window. */
const plotBox = (cell: number) => {
  const [a, b] = [yard.cellAt(cell), yard.cellAt(cell % 9 < 8 ? cell + 1 : cell - 1)];
  return boxAround(a, Math.hypot(a.x - b.x, a.y - b.y));
};
createGuide({
  id: 'rao-lang',
  steps: [
    {
      text: 'Chạm ô sáng để đi một bước.',
      at: () => mySteps().map(plotBox),
      when: myTurn,
      done: () => !!ahead,
    },
    {
      text: 'Sang hết sân bên kia trước là thắng.',
      when: myTurn,
    },
    {
      text: 'Muốn chặn đường người khác, chạm khe giữa hai ô để dựng rào.',
      when: () => canBuild() && !ghost,
    },
  ],
});
