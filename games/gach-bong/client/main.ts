/**
 * Gạch Bông's client. `createSoloApp` runs the rules and talks to the Hub; `FloorView` draws the floor and
 * takes the hand; this file keeps the buttons, the street and the end of a level in step with the state.
 */
import { boxOver, createGuide } from '@xomdao/bridge';
import { createSoloApp } from '@xomdao/solo/client';
import { ALL, type Event, HOUSES, type State } from '../server/game/model.js';
import { levelAt, nextOf, starsFor } from '../server/game/rules.js';
import { TileGame } from '../server/game/TileGame.js';
import { el, flower, flowers, icon } from './dom.js';
import { FloorView } from './scene.js';
import { sounds } from './sound.js';
import { stage } from './splash.js';
import { buildStreet } from './street.js';

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = byId<HTMLCanvasElement>('view');
const listButton = byId<HTMLButtonElement>('list');
const hintButton = byId<HTMLButtonElement>('hint');
const clearButton = byId<HTMLButtonElement>('clear');
const endEl = byId('end');
const streetEl = byId('street');

const params = new URLSearchParams(location.search);

const view = new FloorView(canvas, {
  act: (input) => app.act(input),
  sound: (name) => sounds.play(name, { rate: 0.96 + Math.random() * 0.08 }),
  shown: () => showEnd(),
});

/** What the level had given before it was finished just now; `null` when it was done all along. */
let gained: { stars: number; before: number } | null = null;

const app = createSoloApp({
  game: new TileGame(),
  demoOptions: undefined,
  onRun(state) {
    if (params.has('demo')) prepare(state);
    gained = null;
    endEl.hidden = true;
    view.show(state);
    refresh(state);
  },
  onEvent: happen,
  onFrame(state, dt) {
    if (state && streetEl.hidden) view.draw(dt);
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
  const solved = Number(params.get('solved') ?? 0);
  state.stars = state.stars.map((n, i) => (i < solved ? 1 + ((i * 7) % 3 || 2) : n));
  const level = Number(params.get('level') ?? -1);
  if (ALL[level]) app.act({ act: 'open', level });
  if (params.has('level') && !state.stars[level]) state.stars.fill(3, 0, Math.max(0, level));
}

function refresh(state: State) {
  const at = ALL[state.level];
  byId('house').textContent = HOUSES[at?.house ?? 0]?.name ?? '';
  byId('number').textContent = `Nền ${(at?.index ?? 0) + 1}`;
  const now = starsFor(state.fixed.length);
  hintButton.replaceChildren(icon('hint'), el('span', {}, 'Gợi ý'), flowers(now));
  hintButton.disabled = state.done;
  clearButton.disabled =
    state.done || state.spots.every((spot, i) => !spot || state.fixed.includes(i));
  document.body.classList.toggle('done', state.done);
}

listButton.append(icon('list'));
clearButton.append(icon('clear'), el('span', {}, 'Dọn lại'));

function happen(event: Event) {
  const state = app.runner.state;
  if (!state) return;
  view.happen(event, state);
  refresh(state);
  const near = 0.95 + Math.random() * 0.1;
  switch (event.kind) {
    case 'open':
      gained = null;
      endEl.hidden = true;
      closeStreet();
      break;
    case 'put':
      sounds.play('put', { rate: near });
      break;
    case 'lift':
    case 'clear':
      sounds.play('back', { rate: near });
      break;
    case 'hint':
      sounds.play('hint');
      break;
    case 'done': {
      gained = { stars: event.stars, before: event.before };
      sounds.play('knock', { delay: 120 });
      sounds.play('fill', { delay: 380 });
      break;
    }
  }
}

/** The finished floor's flowers and where to go on, laid over the empty crate. */
function showEnd() {
  const state = app.runner.state;
  if (!state?.done) return;
  const { house = 0 } = ALL[state.level] ?? {};
  const stars = gained?.stars ?? state.stars[state.level] ?? 1;
  const next = nextOf(state.stars, state.level);
  const whole = ALL.every((l, i) => l.house !== house || state.stars[i]);
  const first = gained !== null && gained.before === 0;
  const name = HOUSES[house]?.name ?? '';
  const title =
    first && next < 0
      ? 'Cả xóm đã có nền mới'
      : first && whole
        ? `Xong ${name}`
        : stars === 3
          ? 'Nền đẹp quá'
          : 'Xong nền';
  const row = el('div', { class: 'got' }, ...[0, 1, 2].map((i) => flower(i < stars)));
  row.setAttribute('role', 'img');
  row.setAttribute('aria-label', `${stars} trên 3 bông`);
  endEl.replaceChildren(
    el('h2', {}, title),
    row,
    next >= 0
      ? el(
          'button',
          { class: 'main', onclick: () => app.act({ act: 'open', level: next }) },
          'Nền tiếp theo',
        )
      : el('button', { class: 'main', onclick: openStreet }, 'Xem cả xóm'),
    el(
      'button',
      { class: 'again', onclick: () => app.act({ act: 'open', level: state.level }) },
      'Lát lại',
    ),
  );
  endEl.classList.toggle('still', gained === null);
  place();
  endEl.hidden = false;
  if (!gained) return;
  for (let i = 0; i < stars; i++)
    sounds.play('flower', { delay: 150 + i * 180, rate: 1 + i * 0.12 });
  if (first && whole) sounds.play('house', { delay: 700 });
}

/** The end of a level takes the crate's place, which is empty by then. */
function place() {
  const { x, y, w, h } = view.layout.crate;
  Object.assign(endEl.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
}

function openStreet() {
  const state = app.runner.state;
  if (!state) return;
  streetEl.replaceChildren(
    ...buildStreet(state, {
      open: (level) =>
        level === state.level && !state.done ? closeStreet() : app.act({ act: 'open', level }),
      back: closeStreet,
    }),
  );
  streetEl.hidden = false;
  streetEl.querySelector('.now')?.scrollIntoView({ block: 'center' });
}

function closeStreet() {
  streetEl.hidden = true;
}

listButton.addEventListener('click', openStreet);
hintButton.addEventListener('click', () => app.act({ act: 'hint' }));
clearButton.addEventListener('click', () => app.act({ act: 'clear' }));

window.addEventListener('keydown', (e) => {
  if (e.repeat || !app.runner.state) return;
  if (e.key === 'Escape') {
    if (streetEl.hidden) openStreet();
    else closeStreet();
    return;
  }
  if (!streetEl.hidden) return;
  if (e.key === 'r' || e.key === 'R' || (e.key === ' ' && e.target === document.body)) {
    e.preventDefault();
    view.turn();
  }
});

function resize() {
  view.resize(innerWidth, innerHeight);
  document.body.classList.toggle('tall', view.layout.tall);
  place();
}
window.addEventListener('resize', resize);

const fonts = Promise.all([
  document.fonts.load('600 16px Grandstander', 'Gợi ý'),
  document.fonts.load('800 16px Grandstander', '0123 Nền'),
  document.fonts.load('400 16px "Yeseva One"', 'Gạch Bông'),
]);
if (params.has('splash')) void fonts.then(() => stage(canvas));
else {
  resize();
  void fonts.finally(() => app.start());
}

declare global {
  interface Window {
    gachBong: {
      /** Where to take a piece, and where a floor cell is, for browser tests. */
      piece(i: number): { x: number; y: number };
      cell(x: number, y: number): { x: number; y: number };
      state(): State | null;
    };
  }
}
window.gachBong = {
  piece: (i) => view.pieceAt(i),
  cell: (x, y) => view.cellAt(x, y),
  state: () => app.runner.state,
};

const laying = () => {
  const { state } = app.runner;
  return state && !state.done && streetEl.hidden && endEl.hidden ? state : null;
};
createGuide({
  id: 'gach-bong',
  known: () => (app.runner.state?.level ?? 0) > 1,
  steps: [
    {
      text: 'Số ở mép cho biết hàng hay cột đó có mấy viên gạch.',
      at: () => {
        const { width: w, height: h } = levelAt(laying()?.level ?? 0);
        return boxOver([view.cellAt(-1, -1), view.cellAt(w - 1, h - 1)], view.layout.cell / 2);
      },
      when: () => laying()?.level === 0,
    },
    {
      text: 'Kéo mảnh gạch vào đúng chỗ.',
      at: () => [
        view.pieceBox(0),
        boxOver([view.cellAt(0, 2), view.cellAt(2, 2)], view.layout.cell / 2),
      ],
      // The floor shows the way by itself on its first level.
      hand: false,
      when: () => laying()?.level === 0,
      done: () => !!laying()?.spots[0],
    },
    {
      text: 'Chạm mảnh gạch để xoay.',
      at: () => view.pieceBox(0),
      when: () => laying()?.level === 1,
      next: 'Đã hiểu',
    },
  ],
});
