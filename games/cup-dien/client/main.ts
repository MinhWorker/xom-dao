/**
 * Cúp Điện's client. `createSoloApp` runs the rules and talks to the Hub; this file turns taps into
 * turns, tells the board where the current goes, and keeps the notes, the end of a level and the
 * list of levels.
 */
import { boxAround, createGuide, gapOf } from '@xomdao/bridge';
import { createSoloApp } from '@xomdao/solo/client';
import { type Flow, flow } from '../server/game/circuit.js';
import { LEVELS } from '../server/game/levels.js';
import { CLEAN, type Event, LIT, NEAT, type State } from '../server/game/model.js';
import { PowerGame } from '../server/game/PowerGame.js';
import { isOpen, levelAt, newRun, nextHint, step } from '../server/game/rules.js';
import { towards } from './layout.js';
import { BoardView } from './scene.js';
import { sounds } from './sound.js';
import { bulbs, drawStreets, sumOf } from './streets.js';
import { addressOf, BULBS, placeName, TIPS } from './words.js';

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = byId<HTMLCanvasElement>('view');
const winEl = byId('win');
const streetsEl = byId('streets');
const tipEl = byId('tip');
const hintBtn = byId<HTMLButtonElement>('hint');

/** From the last house lit to the whole town, and on to the level's bulbs (ms). */
const TOWN_MS = 420;
const CARD_MS = 1250;
/** How long the hint button waits to be pressed again (ms). */
const ARMED_MS = 3500;

const params = new URLSearchParams(location.search);
const view = new BoardView(canvas);
let shown: Flow | null = null;
let armed = 0;
let aimed = -1;
let ending: number[] = [];

/** `?demo&level=<1-48>`: that level at once, with every level open. */
class Demo extends PowerGame {
  override start() {
    const run = newRun();
    const level = Number(params.get('level')) - 1;
    if (!levelAt(level)) return run;
    run.bulbs.fill(LIT);
    step(run, [{ act: 'open', level }], () => {});
    run.bulbs[level] = 0;
    return run;
  }
}

const app = createSoloApp({
  game: new Demo(),
  demoOptions: undefined,
  onRun(state) {
    streetsEl.hidden = true;
    lay(state);
  },
  onEvent: happen,
  onFrame(state, dt) {
    if (state && streetsEl.hidden) view.draw(dt);
  },
  onOver() {
    app.finish();
  },
  onPause() {},
  onSettings(settings) {
    sounds.apply(settings);
    view.setGraphics(settings.graphics === 'low' || params.has('low'));
  },
  onHidden: (hidden) => sounds.setHidden(hidden),
  background: true,
});

/** Puts the open level on the board. */
function lay(state: State) {
  for (const timer of ending) clearTimeout(timer);
  ending = [];
  winEl.hidden = true;
  aimed = -1;
  disarm();
  const level = levelAt(state.level);
  view.load(level, state.turns);
  shown = flow(level, state.turns);
  view.power(shown, { at: state.solved });
  if (state.solved) {
    view.celebrate(true);
    finish(state, state.bulbs[state.level] ?? LIT);
  }
  write(state);
}

function happen(event: Event) {
  const { state } = app.runner;
  if (!state) return;
  switch (event.kind) {
    case 'open':
      lay(state);
      return;
    case 'turn': {
      view.turn(event.boxes);
      if (event.hint) view.mark(event.boxes[0]?.cell ?? -1, 'hint');
      sounds.play(event.boxes.length > 1 ? 'gear' : 'turn', { rate: 0.96 + Math.random() * 0.08 });
      follow(state);
      break;
    }
    case 'bolted':
      view.mark(event.cell, 'stuck');
      sounds.play('stuck');
      break;
    case 'solved': {
      const { earned } = event;
      aimed = -1;
      view.mark(-1, null);
      const far = Math.max(0, ...(shown?.live.flat().map((live) => live?.far ?? 0) ?? []));
      const lit = 350 + far * 55;
      ending.push(
        window.setTimeout(() => {
          view.celebrate();
          sounds.play('win');
        }, lit + TOWN_MS),
        window.setTimeout(() => finish(state, earned), lit + TOWN_MS + CARD_MS),
      );
      break;
    }
  }
  write(state);
}

/** Tells the board, and the ear, what a turn has done to the current. */
function follow(state: State) {
  const before = shown;
  const now = flow(levelAt(state.level), state.turns);
  shown = now;
  const tripped = now.faults.length > 0 && !before?.faults.length;
  view.power(now, { tripped });
  if (tripped) {
    sounds.play('trip', { delay: 130 });
    return;
  }
  const live = (it: Flow | null) => it?.live.flat().filter(Boolean).length ?? 0;
  const lit = now.lit.flatMap((on, i) => (on && !before?.lit[i] ? [i] : []));
  if (live(now) > live(before)) sounds.play('hum', { delay: 120, gain: 0.7 });
  for (const n of lit.keys()) sounds.play('lamp', { delay: 330 + n * 90, rate: 1 + n * 0.06 });
  if (before?.lit.some((on, i) => on && !now.lit[i])) sounds.play('dark');
}

const text = (id: string, words: string) => {
  const el = byId(id);
  if (el.textContent !== words) el.textContent = words;
};

function write(state: State) {
  text('address', addressOf(state.level));
  text('place', placeName(state.level));
  text('total', sumOf(state));
  const { par } = levelAt(state.level);
  text('moves', `${state.moves}/${par} lượt`);
  byId('clean').classList.toggle('on', state.trips === 0 && !state.hinted);
  byId('neat').classList.toggle('on', state.moves <= par && !state.hinted);
  document.body.classList.toggle('solved', state.solved);
  const tip = TIPS.get(state.level);
  tipEl.hidden = !tip || state.moves > 0 || state.solved;
  if (tip) text('tip', tip);
}

/** The level's end: the bulbs of this try, and where to go next. */
function finish(state: State, earned: number) {
  const next = nextLevel(state);
  text('cheer', next < 0 ? 'Cả xóm sáng đèn!' : 'Có điện rồi!');
  const lamps = bulbs(earned);
  byId('earned').replaceChildren(
    ...BULBS.map(({ bit, name }, i) => {
      const li = document.createElement('li');
      li.className = earned & bit ? 'on' : '';
      li.style.setProperty('--n', String(i));
      li.append(lamps[i] as HTMLElement, name);
      if (earned & bit) sounds.play('bulb', { delay: 200 + i * 170, rate: 1 + i * 0.12 });
      return li;
    }),
  );
  text('next', next < 0 ? 'Chọn màn' : 'Màn tiếp');
  winEl.hidden = false;
  byId('next').focus({ preventScroll: true });
}

/** The next level still dark, looking on from this one; -1 when all are lit. */
function nextLevel(state: State): number {
  for (let n = 1; n <= LEVELS.length; n++) {
    const level = (state.level + n) % LEVELS.length;
    if (!((state.bulbs[level] ?? 0) & LIT) && isOpen(state, level)) return level;
  }
  return -1;
}

const state = () => app.runner.state;

function turn(cell: number) {
  if (state()?.solved || levelAt(state()?.level ?? 0).cells[cell]?.kind !== 'box') return;
  app.act({ act: 'turn', cell });
}

function disarm() {
  clearTimeout(armed);
  armed = 0;
  hintBtn.textContent = 'Gợi ý';
  hintBtn.classList.remove('armed');
}

/** A hint costs this try two bulbs, so the first one asks. */
function hint() {
  const now = state();
  if (!now || now.solved || !nextHint(now)) return;
  const had = now.bulbs[now.level] ?? 0;
  if (!now.hinted && !armed && had !== (LIT | CLEAN | NEAT)) {
    hintBtn.textContent = 'Mất 2 bóng?';
    hintBtn.classList.add('armed');
    armed = window.setTimeout(disarm, ARMED_MS);
    sounds.play('tap');
    return;
  }
  disarm();
  app.act({ act: 'hint' });
}

function reset() {
  sounds.play('tap');
  app.act({ act: 'reset' });
}

function showStreets(show: boolean) {
  const now = state();
  if (!now) return;
  sounds.play('tap');
  streetsEl.hidden = !show;
  if (!show) return;
  text('sum', sumOf(now));
  drawStreets(byId('list'), now, (level) => {
    streetsEl.hidden = true;
    sounds.play('tap');
    if (level !== now.level || now.solved) app.act({ act: 'open', level });
  });
  const current = byId('list').querySelector<HTMLElement>('[aria-current]');
  current?.scrollIntoView({ block: 'center' });
  current?.focus({ preventScroll: true });
}

function next() {
  const now = state();
  const level = now ? nextLevel(now) : -1;
  if (level < 0) showStreets(true);
  else {
    sounds.play('tap');
    app.act({ act: 'open', level });
  }
}

canvas.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  turn(view.pick(event.clientX, event.clientY));
});
canvas.addEventListener('pointermove', (event) => {
  if (event.pointerType !== 'mouse') return;
  const cell = view.pick(event.clientX, event.clientY);
  const box = levelAt(state()?.level ?? 0).cells[cell];
  const over = box?.kind === 'box' && !box.bolted && !state()?.solved ? cell : -1;
  canvas.style.cursor = over >= 0 ? 'pointer' : '';
  if (over === aimed) return;
  aimed = over;
  view.mark(over, 'aim');
});
canvas.addEventListener('pointerleave', () => {
  aimed = -1;
  view.mark(-1, null);
});
addEventListener('contextmenu', (event) => event.preventDefault());

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (!streetsEl.hidden) {
    if (event.code === 'Escape') showStreets(false);
    return;
  }
  const now = state();
  if (!now || (event.target instanceof HTMLButtonElement && /Enter|Space/.test(event.code))) return;
  const arrow = ARROWS[event.code];
  if (arrow) {
    const boxes = levelAt(now.level).cells.flatMap((c, i) => (c.kind === 'box' ? [i] : []));
    const to = towards(view.board, boxes, aimed, ...arrow);
    if (to >= 0) {
      aimed = to;
      view.mark(to, 'aim');
    }
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  } else if (event.repeat) return;
  else if (/Enter|Space/.test(event.code)) turn(aimed);
  else if (event.code === 'KeyH') hint();
  else if (event.code === 'KeyR') reset();
  else if (event.code === 'KeyM' || event.code === 'Escape') showStreets(true);
  else return;
  event.preventDefault();
});

byId('address').addEventListener('click', () => showStreets(true));
byId('back').addEventListener('click', () => showStreets(false));
byId('reset').addEventListener('click', reset);
byId('again').addEventListener('click', reset);
byId('next').addEventListener('click', next);
hintBtn.addEventListener('click', hint);

const resize = () => {
  document.body.classList.toggle('tall', innerHeight > innerWidth);
  view.resize(innerWidth, innerHeight);
};

async function open() {
  resize();
  if (params.has('splash')) {
    const { stage } = await import('./splash.js');
    stage(view);
    return;
  }
  await document.fonts.load('700 24px "Barlow Semi Condensed"', 'Hẻm 1/2').catch(() => {});
  addEventListener('resize', resize);
  app.start();
}
void open();

/** For the browser tests: where to tap, how the run stands, and any level at once. */
(window as unknown as { cupDien: object }).cupDien = {
  at: (cell: number) => view.screenOf(cell),
  state,
  level: () => levelAt(state()?.level ?? 0),
  cost: () => view.cost,
  hint: () => {
    const now = state();
    return now && nextHint(now);
  },
};

/** Where a cell is in the window. */
const cellBox = (cell: number) => {
  const { cells } = levelAt(state()?.level ?? 0);
  return boxAround(view.screenOf(cell), gapOf(cells.map((_, i) => view.screenOf(i))) * 0.9);
};
const turning = () => !!state() && !state()?.solved && streetsEl.hidden;
createGuide({
  id: 'cup-dien',
  known: () => !!state()?.bulbs.some(Boolean),
  steps: [
    {
      text: 'Chạm hộp nối để xoay một nấc.',
      at: () => cellBox(nextHint(state() as State)?.cell ?? 0),
      when: turning,
      done: () => (state()?.moves ?? 0) > 0,
    },
    {
      text: 'Dây chạm nhau thì điện chạy qua. Dẫn điện từ trạm về mọi nhà là xong.',
      at: () =>
        levelAt((state() as State).level).cells.flatMap(({ kind }, i) =>
          kind === 'source' || kind === 'house' ? [cellBox(i)] : [],
        ),
      when: turning,
    },
  ],
});
