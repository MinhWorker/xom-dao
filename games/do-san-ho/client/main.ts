/**
 * Dò San Hô's client. `createSoloApp` runs the rules and talks to the Hub; `ReefView` draws the reef; this
 * file turns taps into moves and keeps the notes, the chart and the end of a level in step with the state.
 */
import { boxAround, createGuide, gapOf } from '@xomdao/bridge';
import { createSoloApp } from '@xomdao/solo/client';
import { ALL, CLOSED, type Event, MARKED, SHOWN, type State, ZONES } from '../server/game/model.js';
import { ReefGame } from '../server/game/ReefGame.js';
import { isReady, leftOf, levelAt, nextOf, pearlsFor } from '../server/game/rules.js';
import { buildChart } from './chart.js';
import { el, icon, pearls } from './dom.js';
import { towards } from './layout.js';
import { ReefView } from './scene.js';
import { playWave, sounds } from './sound.js';
import { stage } from './splash.js';
import { depthOf, WATERS } from './waters.js';
import { sayClue, sayHint } from './words.js';

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = byId<HTMLCanvasElement>('view');
const digButton = byId<HTMLButtonElement>('dig');
const markButton = byId<HTMLButtonElement>('mark');
const hintButton = byId<HTMLButtonElement>('hint');
const againButton = byId<HTMLButtonElement>('again');
const endEl = byId('end');
const chartEl = byId('chart');
const sayEl = byId('say');

/** A finger held this long marks instead of opening (ms). */
const HOLD_MS = 330;

const params = new URLSearchParams(location.search);
await Promise.all([
  document.fonts.load('400 16px "Paytone One"', '0123 Vực Thẳm'),
  document.fonts.load('400 16px Signika', 'Gợi ý'),
  document.fonts.load('600 16px Signika', 'Gợi ý'),
]).catch(() => {});

const view = new ReefView(canvas, {
  wave: ({ wave, cells, pan }) => playWave(wave, cells, pan),
});

/** What a tap does to a closed cell. */
let mode: 'dig' | 'mark' = 'dig';
/** The creature whose cells are lit up, -1 for none. */
let focused = -1;
/** The cell under the mouse or the arrow keys. */
let hovered = -1;
/** The cell opened last: the end spreads from it. */
let last = 0;
let ending = 0;

const app = createSoloApp({
  game: new ReefGame(),
  demoOptions: undefined,
  onRun(state) {
    if (params.has('demo')) prepare(state);
    closeChart();
    show(state);
    if (state.done) showEnd(state, null);
  },
  onEvent: happen,
  onFrame(state, dt) {
    if (state && chartEl.hidden) view.draw(dt);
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

/** `?demo&level=<n>&solved=<n>` starts there, with that many levels done. */
function prepare(state: State) {
  const level = Number(params.get('level') ?? 0);
  const solved = Number(params.get('solved') ?? level);
  state.pearls = state.pearls.map((n, i) => (i < solved ? 1 + ((i * 7) % 3 || 2) : n));
  if (ALL[level]) app.act({ act: 'open', level });
}

function show(state: State) {
  window.clearTimeout(ending);
  endEl.hidden = true;
  focused = -1;
  const { zone = 0, index = 0 } = ALL[state.level] ?? {};
  view.show(state, zone);
  // A creature seen for the first time shows what it counts.
  const level = levelAt(state.level);
  const newcomer = level.cells.findIndex(({ kind, open }) => open && kind && kind !== 'coral');
  if (index < 2 && zone > 0 && !state.pearls[state.level] && newcomer >= 0) focus(newcomer);
  document.documentElement.style.setProperty('--deep', WATERS[zone]?.deep ?? '');
  byId('zone').textContent = ZONES[zone]?.name ?? '';
  byId('depth').textContent = `Rạn ${index + 1}, sâu ${depthOf(zone, index)} m`;
  refresh(state);
}

function refresh(state: State) {
  const level = levelAt(state.level);
  const found = state.cells.filter((c) => c >= MARKED).length;
  const left = state.done ? 0 : level.urchins - found;
  byId('pearls').replaceChildren(pearls(pearlsFor(state.lost)));
  byId('left').replaceChildren(icon('urchin'), String(left));
  byId('left').setAttribute('aria-label', `Còn ${left} nhím chưa thả phao`);
  hintButton.disabled = state.done || state.hint !== null;
  document.body.classList.toggle('done', state.done);
  document.body.classList.toggle('total', state.hint?.clues.includes(-1) ?? false);
  say(state);
}

function say(state: State) {
  const level = levelAt(state.level);
  const kind = level.cells[focused]?.kind;
  if (state.done) sayEl.replaceChildren();
  else if (kind && state.cells[focused] === SHOWN) {
    const [name, rest] = sayClue(kind, leftOf(level, state.cells, focused));
    sayEl.replaceChildren(el('b', {}, name), ` ${rest}`);
  } else if (state.hint) sayEl.replaceChildren(sayHint(level, state.hint));
  else sayEl.replaceChildren();
}

function focus(cell: number) {
  if (cell === focused) return;
  focused = cell;
  view.focus(cell);
  if (app.runner.state) say(app.runner.state);
}

function setMode(now: typeof mode) {
  mode = now;
  digButton.setAttribute('aria-pressed', String(mode === 'dig'));
  markButton.setAttribute('aria-pressed', String(mode === 'mark'));
}

function happen(event: Event) {
  const state = app.runner.state;
  if (!state) return;
  if (event.kind === 'open') {
    closeChart();
    show(state);
    return;
  }
  view.happen(event, state);
  refresh(state);
  const near = 0.95 + Math.random() * 0.1;
  switch (event.kind) {
    case 'bloom':
      last = event.waves[0]?.[0] ?? last;
      // What lay under the pointer may have opened.
      if (hovered >= 0) look(hovered, true);
      break;
    case 'mark':
      sounds.play(event.on ? 'buoy' : 'lift', { rate: near });
      break;
    case 'hit':
      sounds.play('hurt');
      navigator.vibrate?.([30, 40, 60]);
      break;
    case 'hint':
      focus(-1);
      sounds.play('hint');
      break;
    case 'done': {
      focus(-1);
      view.aim(-1);
      const takes = view.celebrate(last);
      sounds.play('alive', { delay: 450 });
      ending = window.setTimeout(() => showEnd(state, event), (takes + 0.75) * 1000);
      break;
    }
  }
}

/** The pearls and where to go on. `event`: the level was finished just now. */
function showEnd(state: State, event: Extract<Event, { kind: 'done' }> | null) {
  const { zone = 0 } = ALL[state.level] ?? {};
  const got = pearlsFor(state.lost);
  const next = nextOf(state.pearls, state.level);
  const first = event?.before === 0;
  const whole = first && ALL.every((l, i) => l.zone !== zone || state.pearls[i]);
  const name = ZONES[zone]?.name ?? '';
  const title =
    first && next < 0
      ? 'Cả biển sống lại rồi'
      : whole
        ? `${name} sống lại rồi`
        : got === 3
          ? 'Rạn đẹp nguyên vẹn'
          : 'Rạn nở lại rồi';
  endEl.replaceChildren(
    el('h2', {}, title),
    pearls(got),
    el(
      'div',
      { class: 'row' },
      el(
        'button',
        { class: 'key', onclick: () => app.act({ act: 'open', level: state.level }) },
        'Lặn lại',
      ),
      next >= 0
        ? el(
            'button',
            { class: 'main', onclick: () => app.act({ act: 'open', level: next }) },
            'Rạn tiếp theo',
          )
        : el('button', { class: 'main', onclick: openChart }, 'Xem bản đồ'),
    ),
  );
  endEl.classList.toggle('still', !event);
  endEl.hidden = false;
  if (!event) return;
  for (let i = 0; i < got; i++)
    window.setTimeout(() => sounds.play('pearl', { rate: 1 + i * 0.125 }), 160 + i * 170);
  if (whole) window.setTimeout(() => sounds.play('zone'), 750);
}

function openChart() {
  const state = app.runner.state;
  if (!state) return;
  chartEl.replaceChildren(
    ...buildChart(state, {
      open: (level) =>
        level === state.level && !state.done ? closeChart() : app.act({ act: 'open', level }),
      back: closeChart,
    }),
  );
  chartEl.hidden = false;
  chartEl.querySelector('.here')?.scrollIntoView({ block: 'center' });
}

function closeChart() {
  chartEl.hidden = true;
}

/** Marks or unmarks; `false` when there is nothing to mark. */
function mark(cell: number) {
  const now = app.runner.state?.cells[cell];
  if (now !== CLOSED && now !== MARKED) return false;
  app.act({ act: 'mark', cell });
  return true;
}

function press(cell: number) {
  const state = app.runner.state;
  if (!state || state.done || cell < 0) return;
  switch (state.cells[cell]) {
    case CLOSED:
      if (mode === 'mark') mark(cell);
      else app.act({ act: 'dig', cell });
      break;
    case MARKED:
      if (mode === 'mark') mark(cell);
      else {
        view.refuse(cell);
        sounds.play('no');
      }
      break;
    case SHOWN:
      if (isReady(levelAt(state.level), state.cells, cell)) app.act({ act: 'dig', cell });
      break;
  }
}

/** Lights up what an open cell counts, or the closed cell itself. */
function look(cell: number, hover: boolean) {
  hovered = hover ? cell : -1;
  const state = app.runner.state;
  if (!state || state.done) return;
  const kind = levelAt(state.level).cells[cell]?.kind;
  const tells = state.cells[cell] === SHOWN && kind !== null && kind !== undefined;
  focus(tells ? cell : -1);
  view.aim(hover && !tells ? cell : -1);
}

let held: { id: number; cell: number; timer: number; used: boolean } | null = null;

canvas.addEventListener('pointerdown', (e) => {
  const cell = view.pick(e.clientX, e.clientY);
  if (e.button === 2) {
    mark(cell);
    return;
  }
  if (e.button !== 0 || held) return;
  look(cell, true);
  const timer = window.setTimeout(() => {
    if (!held || e.pointerType === 'mouse') return;
    if (app.runner.state?.done || !mark(held.cell)) return;
    held.used = true;
    navigator.vibrate?.(18);
  }, HOLD_MS);
  held = { id: e.pointerId, cell, timer, used: false };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') {
    look(view.pick(e.clientX, e.clientY), true);
    return;
  }
  if (held?.id !== e.pointerId || held.used) return;
  // A finger that slides away takes the tap back.
  const cell = view.pick(e.clientX, e.clientY);
  if (cell === held.cell) return;
  window.clearTimeout(held.timer);
  held.used = true;
  look(-1, false);
});
const release = (e: PointerEvent, tapped: boolean) => {
  if (held?.id !== e.pointerId) return;
  const { cell, timer, used } = held;
  held = null;
  window.clearTimeout(timer);
  if (e.pointerType !== 'mouse') {
    view.aim(-1);
    hovered = -1;
  }
  if (tapped && !used && cell === view.pick(e.clientX, e.clientY)) press(cell);
};
canvas.addEventListener('pointerup', (e) => release(e, true));
canvas.addEventListener('pointercancel', (e) => release(e, false));
canvas.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && look(-1, false));
window.addEventListener('contextmenu', (e) => e.preventDefault());

let cursor = 0;
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
window.addEventListener('keydown', (e) => {
  if (!app.runner.state) return;
  if (e.key === 'Escape' && !e.repeat) {
    if (chartEl.hidden) openChart();
    else closeChart();
    return;
  }
  if (!chartEl.hidden || e.target !== document.body) return;
  const arrow = ARROWS[e.key];
  if (arrow) {
    e.preventDefault();
    cursor = towards(view.board, cursor, ...arrow);
    look(cursor, true);
  } else if (e.repeat) return;
  else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    press(cursor);
  } else if (e.key === 'f' || e.key === 'F') mark(cursor);
});

byId('list').append(icon('list'));
digButton.append(icon('dig'), 'Mở');
markButton.append(icon('mark'), 'Phao');
hintButton.append(icon('hint'), 'Gợi ý');
againButton.append(icon('again'), 'Lặn lại');
byId('list').addEventListener('click', openChart);
digButton.addEventListener('click', () => setMode('dig'));
markButton.addEventListener('click', () => setMode('mark'));
hintButton.addEventListener('click', () => app.act({ act: 'hint' }));
againButton.addEventListener('click', () => {
  const { state } = app.runner;
  if (state) app.act({ act: 'open', level: state.level });
});
setMode('dig');

window.addEventListener('resize', () => view.resize(innerWidth, innerHeight));
view.setGraphics(params.has('low'));
view.resize(innerWidth, innerHeight);
if (params.has('splash')) stage(view);
else app.start();

declare global {
  interface Window {
    sanHo: {
      /** Where a cell is, for browser tests. */
      at(cell: number): { x: number; y: number };
      state(): State | null;
      cost(): { calls: number; triangles: number };
    };
  }
}
window.sanHo = {
  at: (cell) => view.screenOf(cell),
  state: () => app.runner.state,
  cost: () => view.cost,
};

const byTouch = matchMedia('(pointer: coarse)').matches;
/** Where a cell of the first reef is in the window. */
const cellBox = (cell: number) => {
  const all = levelAt(0).cells.map((_, i) => view.screenOf(i));
  return boxAround(view.screenOf(cell), gapOf(all) * 0.95);
};
const cellOf = (cell: number) => app.runner.state?.cells[cell];
const diving = () => app.runner.state?.level === 0 && !app.runner.state.done && chartEl.hidden;
createGuide({
  id: 'do-san-ho',
  known: () => !!app.runner.state?.pearls.some(Boolean),
  steps: [
    {
      text: 'Chạm ô này để mở.',
      at: () => cellBox(0),
      when: diving,
      done: () => cellOf(0) === SHOWN,
    },
    { text: 'Số cho biết có mấy con nhím ở các ô sát bên.', at: () => cellBox(0), when: diving },
    {
      text: byTouch
        ? 'Ô này có nhím. Giữ tay vào đó để thả phao.'
        : 'Ô này có nhím. Bấm chuột phải để thả phao.',
      at: () => cellBox(3),
      when: diving,
      done: () => cellOf(3) === MARKED,
    },
    { text: 'Mở hết các ô không có nhím là xong.', when: diving },
  ],
});
