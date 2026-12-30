/**
 * Sudoku's client: a page of a morning paper on a café table. `createSoloApp` runs the rules and talks to the
 * Hub, `Grid` keeps the cells, and this file the buttons, the clock, the pile of papers and the end of a level.
 */

import { createGuide } from '@xomdao/bridge';
import { createSoloApp } from '@xomdao/solo/client';
import { boxOf, columnOf, rowOf } from '../server/game/board.js';
import { reason } from '../server/game/logic.js';
import { ALL, type Event, GRADES, type State } from '../server/game/model.js';
import { gridOf, isFree, levelAt, nextOf, starsFor } from '../server/game/rules.js';
import { SudokuGame } from '../server/game/SudokuGame.js';
import { adsOf } from './ads.js';
import { glass, PEN } from './art.js';
import { el, icon, stars } from './dom.js';
import { glyph } from './glyphs.js';
import { firstCell, Grid } from './grid.js';
import { buildPile, worth } from './pile.js';
import { clockOf, moved, why } from './present.js';
import { sounds } from './sound.js';
import { stage } from './splash.js';

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const boardEl = byId('board');
const sayEl = byId('say');
const clockButton = byId<HTMLButtonElement>('clock');
const padEl = byId('pad');
const toolsEl = byId('tools');
const endEl = byId('end');
const pileEl = byId('pile');
const restEl = byId('rest');
const params = new URLSearchParams(location.search);

const SAY_MS = 6000;
/** From the last digit to the stamp, while the wash runs over the grid (ms). */
const STAMP_MS = 900;

let pencil = false;
let dirty = false;
let shownTime = '';
let sayTimer = 0;
let endTimer = 0;
/** The cell last written in, where the wash of a finished grid starts. */
let last = 40;
/** What the level had given until it was solved just now; `null` when it was done all along. */
let gained: Extract<Event, { kind: 'done' }> | null = null;
let grade = 0;

const grid = new Grid(boardEl, (cell) => {
  grid.selected = cell;
  dirty = true;
});

const near = () => 0.95 + Math.random() * 0.1;

const app = createSoloApp({
  game: new SudokuGame(),
  demoOptions: undefined,
  onRun(state) {
    if (params.has('demo')) prepare(state);
    turnTo(state);
  },
  onEvent: happen,
  onFrame(state) {
    if (!state) return;
    if (dirty) refresh(state);
    const time = clockOf(state.ticks);
    if (time === shownTime) return;
    shownTime = time;
    clockButton.querySelector('span')?.replaceChildren(time);
  },
  onOver() {
    app.finish();
  },
  onPause(paused) {
    restEl.hidden = !paused;
    document.body.classList.toggle('paused', paused);
  },
  onSettings(settings) {
    sounds.apply(settings);
    document.body.classList.toggle('low', settings.graphics === 'low' || params.has('low'));
  },
  onHidden: (hidden) => sounds.setHidden(hidden),
});

/** `?demo&level=<n>&solved=<n>&left=<n>` starts there, with that many levels done and all but `left` cells written. */
function prepare(state: State) {
  const solved = Number(params.get('solved') ?? 0);
  state.stars = state.stars.map((n, i) => {
    const { index = 0 } = ALL[i] ?? {};
    return index < solved ? 3 - ((i * 5) % 7 === 0 ? 1 : 0) : n;
  });
  state.best = state.stars.map((n, i) => (n ? 9000 + ((i * 977) % 7000) : 0));
  const level = Number(params.get('level') ?? 0);
  if (ALL[level]) state.level = level;
  state.ticks = Number(params.get('ticks') ?? 0);
  const left = params.get('left');
  if (left === null) return;
  const { given, answer } = levelAt(state.level);
  const open = answer.flatMap((_, cell) => (given[cell] ? [] : [cell]));
  const order = open.sort((a, b) => ((a * 37) % 83) - ((b * 37) % 83));
  for (const cell of order.slice(Number(left))) state.marks[cell] = answer[cell] ?? 0;
}

/** Shows the level the state is on, from nothing. */
function turnTo(state: State) {
  window.clearTimeout(endTimer);
  gained = null;
  endEl.hidden = true;
  pileEl.hidden = true;
  document.body.classList.remove('done');
  grid.clear();
  grid.selected = state.done ? -1 : firstCell(state);
  pencil = false;
  say('');
  grade = ALL[state.level]?.grade ?? 0;
  byId('ads').replaceChildren(...adsOf(state.level));
  refresh(state);
  if (state.done) showEnd(false);
}

function refresh(state: State) {
  dirty = false;
  const at = ALL[state.level];
  byId('grade').textContent = GRADES[at?.grade ?? 0]?.name ?? '';
  byId('number').textContent = `Đề ${(at?.index ?? 0) + 1}`;
  byId('left').replaceChildren(stars(starsFor(state.hints)));
  grid.show(state);
  const all = gridOf(state);
  const { selected } = grid;
  const free = selected >= 0 && isFree(state, selected);
  keys.forEach((key, i) => {
    const digit = i + 1;
    const left = Math.max(0, 9 - all.filter((d) => d === digit).length);
    key.lastElementChild?.replaceChildren(String(left));
    key.classList.toggle('spent', left === 0);
    key.classList.toggle('on', selected >= 0 && all[selected] === digit);
  });
  padEl.classList.toggle('pencil', pencil);
  tools.note.classList.toggle('on', pencil);
  tools.note.setAttribute('aria-pressed', String(pencil));
  tools.undo.disabled = state.done || !state.undo.length;
  tools.erase.disabled = !free || !(state.marks[selected] || state.notes[selected]);
}

/** A line in the place of the clock, for a while. */
function say(text: string) {
  window.clearTimeout(sayTimer);
  sayEl.textContent = text;
  byId('status').classList.toggle('says', text !== '');
  if (text) sayTimer = window.setTimeout(() => say(''), SAY_MS);
}

function happen(event: Event) {
  const state = app.runner.state;
  if (!state) return;
  dirty = true;
  if (event.kind !== 'done') say('');
  switch (event.kind) {
    case 'open':
      sounds.play('page');
      turnTo(state);
      break;
    case 'write': {
      last = event.cell;
      grid.write(event.cell);
      sounds.play('write', { rate: near(), pan: (columnOf(event.cell) - 4) / 12 });
      const all = gridOf(state);
      const clash = all.some(
        (digit, cell) =>
          digit === event.digit &&
          cell !== event.cell &&
          (rowOf(cell) === rowOf(event.cell) ||
            columnOf(cell) === columnOf(event.cell) ||
            boxOf(cell) === boxOf(event.cell)),
      );
      if (clash) {
        grid.shake(event.cell);
        sounds.play('clash', { delay: 130 });
      }
      finished(event.full, event.cell);
      break;
    }
    case 'note':
      sounds.play('note', { rate: near() });
      break;
    case 'pencil':
      sounds.play('pencil');
      break;
    case 'erase':
    case 'undo':
      sounds.play('erase', { rate: near() });
      break;
    case 'hint':
      last = event.cell;
      grid.selected = event.cell;
      grid.write(event.cell);
      if (event.unit !== null) grid.point(event.unit);
      say(why(event.digit, event.unit));
      sounds.play('hint');
      finished(event.full, event.cell);
      break;
    case 'wrong':
      grid.selected = event.cell;
      grid.shake(event.cell);
      say(`Số ${event.digit} ở ô này sai, đã xoá`);
      sounds.play('hint');
      sounds.play('erase', { delay: 120 });
      break;
    case 'done':
      gained = event;
      pencil = false;
      document.body.classList.add('done');
      grid.finish(last);
      sounds.play('done', { delay: 160 });
      endTimer = window.setTimeout(() => showEnd(true), STAMP_MS);
      break;
  }
}

function finished(units: readonly number[], cell: number) {
  if (!units.length || app.runner.state?.done) return;
  grid.sweep(units, cell);
  sounds.play('full', { delay: 120 });
}

/** The stamp on the grid, and what the level gave in the place of the digits. */
function showEnd(fresh: boolean) {
  const state = app.runner.state;
  if (!state?.done) return;
  const at = ALL[state.level];
  const got = gained?.stars ?? state.stars[state.level] ?? 1;
  const next = nextOf(state.stars, state.level);
  const name = GRADES[at?.grade ?? 0]?.name ?? '';
  const first = gained?.before === 0;
  const whole = first && ALL.every((l, i) => l.grade !== at?.grade || state.stars[i]);
  const quicker = gained && gained.best > 0 && state.ticks < gained.best;
  const more = gained ? got - gained.before : 0;
  document.body.classList.add('done');
  boardEl.querySelector('.stamp')?.remove();
  boardEl.append(el('div', { class: fresh ? 'stamp fresh' : 'stamp' }, el('b', {}, 'Đã giải')));
  endEl.replaceChildren(
    el(
      'h2',
      {},
      first && next < 0
        ? 'Giải hết cả chồng báo'
        : whole
          ? `Xong cả bậc ${name}`
          : `Xong đề ${(at?.index ?? 0) + 1}`,
    ),
    el('div', { class: 'got' }, stars(got), more > 0 && worth(at?.grade ?? 0, more)),
    el(
      'p',
      { class: 'time' },
      clockOf(state.ticks),
      quicker
        ? el('em', {}, 'Nhanh nhất')
        : gained?.best
          ? el('span', {}, `Nhanh nhất ${clockOf(state.best[state.level] ?? 0)}`)
          : false,
    ),
    next >= 0
      ? el(
          'button',
          { class: 'main', onclick: () => app.act({ act: 'open', level: next }) },
          'Đề tiếp theo',
        )
      : el('button', { class: 'main', onclick: openPile }, 'Xem chồng báo'),
    el('button', { class: 'again', onclick: () => app.act({ act: 'restart' }) }, 'Giải lại'),
  );
  endEl.hidden = false;
  if (fresh) sounds.play('stamp', { delay: 60 });
}

const put = (digit: number) => {
  const state = app.runner.state;
  const cell = grid.selected;
  if (!state || state.done || cell < 0) return;
  if (!isFree(state, cell)) {
    grid.shake(cell);
    return;
  }
  app.act({ act: pencil && !state.marks[cell] ? 'note' : 'write', cell, digit });
};

const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) =>
  el(
    'button',
    { class: 'key', label: `Số ${digit}`, onclick: () => put(digit) },
    el('i', { html: glyph(digit) }),
    el('small', {}, '9'),
  ),
);
padEl.append(...keys);

const tool = (id: Parameters<typeof icon>[0], text: string, onclick: () => void) =>
  el('button', { class: 'tool', onclick }, icon(id), el('span', {}, text));
const erase = () => grid.selected >= 0 && app.act({ act: 'erase', cell: grid.selected });
const swap = () => {
  if (app.runner.state?.done) return;
  pencil = !pencil;
  dirty = true;
};
const tools = {
  undo: tool('undo', 'Lùi lại', () => app.act({ act: 'undo' })),
  erase: tool('erase', 'Xoá', erase),
  note: tool('note', 'Nháp', swap),
  pencil: tool('pencil', 'Tự nháp', () => app.act({ act: 'pencil' })),
  hint: tool('hint', 'Gợi ý', () => app.act({ act: 'hint' })),
};
toolsEl.append(...Object.values(tools));

const listButton = byId('list');
listButton.append(icon('list'));
clockButton.append(icon('pause'), el('span', {}, '0:00'));
restEl.append(
  el('i', { html: glass('rest') }),
  el('button', { class: 'main', onclick: () => app.pause(false) }, 'Giải tiếp'),
);
byId('table').innerHTML = `<i class="glass">${glass('table')}</i><i class="biro">${PEN}</i>`;

function openPile() {
  const state = app.runner.state;
  if (!state) return;
  pileEl.replaceChildren(
    ...buildPile(state, grade, {
      open: (level) => {
        if (level === state.level && !state.done) closePile();
        else app.act({ act: 'open', level });
        app.pause(false);
      },
      back: closePile,
      turn(to) {
        grade = to;
        sounds.play('page', { gain: 0.6 });
        openPile();
      },
    }),
  );
  pileEl.hidden = false;
  pileEl.querySelector('.now')?.scrollIntoView({ block: 'nearest' });
}

function closePile() {
  pileEl.hidden = true;
  app.pause(false);
}

listButton.addEventListener('click', () => {
  sounds.play('page');
  openPile();
});
clockButton.addEventListener('click', () => app.pause(!app.runner.paused));

window.addEventListener('keydown', (e) => {
  const state = app.runner.state;
  if (!state || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') {
    if (pileEl.hidden) openPile();
    else closePile();
    return;
  }
  if (!pileEl.hidden || !restEl.hidden || state.done) return;
  const to = moved(Math.max(0, grid.selected), e.key);
  if (to !== null) {
    e.preventDefault();
    grid.selected = grid.selected < 0 ? 40 : to;
    dirty = true;
    return;
  }
  const digit = Number(e.code.match(/^(?:Digit|Numpad)([1-9])$/)?.[1] ?? 0);
  if (digit) {
    const before = pencil;
    pencil = pencil !== e.shiftKey;
    put(digit);
    pencil = before;
  } else if (['Backspace', 'Delete', '0'].includes(e.key)) erase();
  else if (e.repeat) return;
  else if (e.code === 'KeyN' || e.key === ' ') {
    e.preventDefault();
    swap();
  } else if (e.code === 'KeyZ') app.act({ act: 'undo' });
  else if (e.code === 'KeyH') app.act({ act: 'hint' });
});

const fonts = Promise.all([
  document.fonts.load('400 16px "Old Standard TT"', 'Gợi ý 0123'),
  document.fonts.load('700 16px "Old Standard TT"', 'Đề 0123'),
  document.fonts.load('italic 400 16px "Old Standard TT"', 'Số ra'),
]);
if (params.has('splash')) void fonts.then(stage);
else void fonts.finally(() => app.start());

declare global {
  interface Window {
    sudoku: {
      state(): State | null;
      /** The digits of the level's answer, for browser tests. */
      answer(): readonly number[];
    };
  }
}
window.sudoku = {
  state: () => app.runner.state,
  answer: () => levelAt(app.runner.state?.level ?? 0).answer,
};

const filling = () => {
  const { state } = app.runner;
  return !!state && !state.done && pileEl.hidden && !app.runner.paused;
};
/** The cell and digit a beginner can be sure of now. */
let sure: { on: string; found: ReturnType<typeof reason> } | null = null;
const sureOf = () => {
  const now = gridOf(app.runner.state as State);
  if (sure?.on !== now.join()) sure = { on: now.join(), found: reason(now) };
  return sure.found;
};
const written = () => !!app.runner.state?.marks.some(Boolean);
createGuide({
  id: 'sudoku',
  known: () => written() || !!app.runner.state?.stars.some(Boolean),
  hold: app.wait,
  steps: [
    {
      text: 'Mỗi hàng, mỗi cột, mỗi khối 3 × 3 phải đủ các số từ 1 đến 9.',
      at: '#board',
      when: filling,
    },
    {
      text: 'Chạm ô này.',
      at: () => {
        const box = document
          .querySelector(`[data-cell="${sureOf()?.cell}"]`)
          ?.getBoundingClientRect();
        return box ? { x: box.x, y: box.y, w: box.width, h: box.height } : null;
      },
      when: filling,
      done: () => written() || (filling() && grid.selected === sureOf()?.cell),
    },
    {
      text: () => `Ở đây chỉ còn số ${sureOf()?.digit} là hợp. Chạm số ${sureOf()?.digit}.`,
      at: () => {
        const box = keys[(sureOf()?.digit ?? 1) - 1]?.getBoundingClientRect();
        return box ? { x: box.x, y: box.y, w: box.width, h: box.height } : null;
      },
      when: filling,
      done: written,
    },
    {
      text: 'Chưa chắc thì ghi Nháp. Bí quá thì bấm Gợi ý, mất 1 sao.',
      at: ['#tools .tool:nth-child(3)', '#tools .tool:nth-child(5)'],
      when: filling,
    },
  ],
});
