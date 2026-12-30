/**
 * 2048 Sơn Mài's client. `createSoloApp` runs the rules and talks to the Hub; `BoardView` shows what they did;
 * this file takes the swipes and keeps the sums, the undo button and the panel in step.
 */
import { createGuide, hubCorner } from '@xomdao/bridge';
import { createSoloApp } from '@xomdao/solo/client';
import { LacquerGame } from '../server/game/LacquerGame.js';
import { CELLS, type Dir, type Event, GOAL, type State } from '../server/game/model.js';
import { stuck, swipe as swiped } from '../server/game/rules.js';
import { paintPond } from './art.js';
import { cellSpot, type Layout, layoutOf, type Rect, swipeOf } from './layout.js';
import { BoardView } from './scene.js';
import { sounds } from './sound.js';

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const back = byId<HTMLCanvasElement>('back');
const undoButton = byId<HTMLButtonElement>('undo');
const panel = byId('panel');
const sums = document.querySelector('.sums') as HTMLElement;

const params = new URLSearchParams(location.search);
const view = new BoardView(byId<HTMLCanvasElement>('view'));
const number = new Intl.NumberFormat('vi-VN');
let layout: Layout | null = null;
let low = false;
/** A panel on its way: it waits for the swipe to be seen. */
let due = 0;

/** `?demo&board=1,2,0,...&score=<n>&undos=<n>`: a run from that board, where `n` is the tile 2^n. */
class Demo extends LacquerGame {
  override start(seed: number) {
    const state = super.start(seed);
    const board = params.get('board')?.split(',').map(Number);
    if (board?.length === CELLS) {
      state.board = board;
      state.top = Math.max(...board);
      state.score = Number(params.get('score') ?? 0);
      state.undos = Number(params.get('undos') ?? state.undos);
    }
    return state;
  }
}

const app = createSoloApp({
  game: params.has('demo') ? new Demo() : new LacquerGame(),
  demoOptions: undefined,
  onRun(state, fresh) {
    closePanel();
    document.body.classList.remove('over');
    view.set(state.board, fresh ? 'deal' : 'still');
    refresh(state, true);
    if (!state.over && stuck(state.board)) showStuck(state);
  },
  onEvent: happen,
  onFrame(_, dt) {
    view.draw(dt);
  },
  onOver(state, replayed) {
    closePanel();
    refresh(state);
    document.body.classList.add('over');
    if (replayed) {
      app.finish();
      return;
    }
    due = window.setTimeout(() => {
      sounds.play('stuck');
      openPanel('Hết nước đi', `${number.format(state.score)} điểm`, []);
      due = window.setTimeout(() => app.finish(), 2000);
    }, 450);
  },
  onPause() {},
  onSettings(settings) {
    sounds.apply(settings);
    low = settings.graphics === 'low' || params.has('low');
    view.setGraphics(low);
  },
  onHidden: (hidden) => sounds.setHidden(hidden),
  background: true,
});

let shownUndos = 0;
function refresh(state: State, quiet = false) {
  const best = number.format(Math.max(app.best, state.score));
  byId('score').textContent = number.format(state.score);
  byId('best').textContent = best;
  sums.style.setProperty('--digits', String(Math.max(5, best.length)));
  byId('undos').textContent = String(state.undos);
  undoButton.disabled = !state.undos || !state.past.length || state.over;
  if (!quiet && state.undos > shownUndos) replay(undoButton, 'gift');
  shownUndos = state.undos;
}

/** Plays a CSS animation again from its start. */
function replay(node: HTMLElement, name: string) {
  node.classList.remove(name);
  void node.offsetWidth;
  node.classList.add(name);
}

function gain(points: number) {
  const rise = document.createElement('i');
  rise.className = 'gain';
  rise.textContent = `+${number.format(points)}`;
  rise.addEventListener('animationend', () => rise.remove());
  sums.querySelector('.gain')?.remove();
  sums.querySelector('.sum')?.append(rise);
}

function happen(event: Event) {
  const { state } = app.runner;
  if (!state) return;
  const near = 0.96 + Math.random() * 0.08;
  switch (event.kind) {
    case 'swipe': {
      view.play(event, state.board);
      sounds.play('slide', { rate: near, gain: 0.6 });
      if (event.gained) {
        const high = Math.max(...event.merged.map((cell) => state.board[cell] ?? 0));
        sounds.play('merge', {
          rate: near * (0.86 + Math.min(high, 12) * 0.045),
          gain: Math.min(1, 0.5 + high * 0.05),
          delay: 85,
        });
        gain(event.gained);
      }
      if (event.top !== null && event.top >= 7) celebrate(event.top, state);
      break;
    }
    case 'blocked':
      view.nudge(event.dir);
      sounds.play('blocked', { rate: near, gain: 0.6 });
      return;
    case 'undo':
      closePanel();
      view.set(state.board, 'fade');
      sounds.play('undo');
      break;
    case 'stuck':
      if (!state.over) due = window.setTimeout(() => showStuck(state), 550);
      break;
  }
  refresh(state);
}

function celebrate(top: number, state: State) {
  if (top < GOAL) {
    sounds.play('gong', { rate: 0.8 + (top - 7) * 0.1, delay: 90 });
    return;
  }
  sounds.play('win', { delay: 120 });
  const cell = state.board.indexOf(top);
  for (const ms of [130, 330, 530]) window.setTimeout(() => view.burst(cell, top, 1.6), ms);
  const { moves } = state;
  due = window.setTimeout(() => {
    openPanel(String(2 ** top), `Sau ${number.format(moves)} lượt vuốt`, [
      { text: 'Chơi tiếp', main: true, act: goOn },
    ]);
  }, 900);
}

function goOn() {
  closePanel();
  const { state } = app.runner;
  if (state && !state.over && stuck(state.board)) showStuck(state);
}

function showStuck(state: State) {
  sounds.play('stuck');
  openPanel('Hết nước đi', `${number.format(state.score)} điểm`, [
    { text: 'Kết thúc ván', act: () => app.act({ act: 'end' }) },
    { text: `Lùi lại (còn ${state.undos})`, main: true, act: undo },
  ]);
}

interface Choice {
  text: string;
  main?: boolean;
  act: () => void;
}

function openPanel(title: string, line: string, choices: Choice[]) {
  const head = document.createElement('h2');
  head.textContent = title;
  const words = document.createElement('p');
  words.textContent = line;
  const row = document.createElement('div');
  row.className = 'row';
  for (const { text, main, act } of choices) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = text;
    if (main) button.className = 'main';
    button.addEventListener('click', act);
    row.append(button);
  }
  panel.replaceChildren(head, words, ...(choices.length ? [row] : []));
  panel.hidden = false;
  panel.querySelector<HTMLButtonElement>('.main')?.focus({ preventScroll: true });
}

function closePanel() {
  window.clearTimeout(due);
  panel.hidden = true;
}

function swipe(dir: Dir) {
  if (panel.hidden) app.act({ act: 'swipe', dir });
}
function undo() {
  app.act({ act: 'undo' });
}

let finger: { id: number; x: number; y: number } | null = null;
addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || (event.target as Element).closest('button, .panel')) return;
  finger = { id: event.pointerId, x: event.clientX, y: event.clientY };
});
addEventListener('pointermove', (event) => {
  if (event.pointerId !== finger?.id) return;
  const dir = swipeOf(event.clientX - finger.x, event.clientY - finger.y);
  if (!dir) return;
  finger = null;
  swipe(dir);
});
for (const end of ['pointerup', 'pointercancel'] as const)
  addEventListener(end, () => {
    finger = null;
  });
addEventListener('contextmenu', (event) => event.preventDefault());
undoButton.addEventListener('click', () => {
  undoButton.blur();
  undo();
});

const KEYS: Record<string, Dir> = {
  ArrowUp: 'U',
  ArrowRight: 'R',
  ArrowDown: 'D',
  ArrowLeft: 'L',
  KeyW: 'U',
  KeyD: 'R',
  KeyS: 'D',
  KeyA: 'L',
};
addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const dir = KEYS[event.code];
  if (dir) {
    if (!event.repeat) swipe(dir);
  } else if (event.code === 'KeyZ' || event.code === 'Backspace') {
    if (!event.repeat) undo();
  } else return;
  event.preventDefault();
});

function place(node: HTMLElement, { x, y, w, h }: Rect) {
  Object.assign(node.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
}

function resize() {
  const [w, h] = [innerWidth, innerHeight];
  layout = layoutOf(w, h, hubCorner());
  document.body.classList.toggle('tall', layout.tall);
  document.body.style.setProperty('--cell', `${layout.cell}px`);
  place(sums, layout.sums);
  sums.style.setProperty('--w', `${layout.sums.w}px`);
  place(undoButton, layout.tools);
  const { tray } = layout;
  Object.assign(panel.style, {
    left: `${tray.x + tray.w / 2}px`,
    top: `${tray.y + tray.h / 2}px`,
    maxWidth: `${tray.w - 16}px`,
  });
  const ratio = Math.min(devicePixelRatio || 1, 2);
  back.width = Math.ceil(w * ratio);
  back.height = Math.ceil(h * ratio);
  const ctx = back.getContext('2d') as CanvasRenderingContext2D;
  ctx.scale(ratio, ratio);
  paintPond(ctx, w, h, layout);
  view.resize(layout);
}

async function open() {
  await Promise.all([
    document.fonts.load('400 24px "Yeseva One"', '0123456789 Hết nước đi'),
    document.fonts.load('600 16px "Be Vietnam Pro"', 'Điểm Lùi lại'),
  ]).catch(() => {});
  if (params.has('splash')) {
    const { stage } = await import('./splash.js');
    stage(view, back);
    return;
  }
  resize();
  addEventListener('resize', resize);
  app.start();
}
void open();

declare global {
  interface Window {
    /** For the browser tests: how the run stands, which swipes move something, and where a cell is. */
    sonMai: {
      state(): State | null;
      ways(): Dir[];
      at(cell: number): { x: number; y: number };
    };
  }
}
window.sonMai = {
  state: () => app.runner.state,
  ways: () => {
    const board = app.runner.state?.board ?? [];
    return (['L', 'D', 'R', 'U'] as const).filter((dir) => swiped(board, dir).moved);
  },
  at: (cell) => {
    if (!layout) return { x: 0, y: 0 };
    const { x, y } = cellSpot(layout, cell);
    const half = layout.cell / 2;
    return { x: layout.tray.x + x + half, y: layout.tray.y + y + half };
  },
};

createGuide({
  id: 'son-mai',
  known: () => (app.runner.state?.score ?? 0) > 100,
  steps: [
    {
      text: matchMedia('(pointer: coarse)').matches
        ? 'Vuốt khay để mọi ô trượt hết cỡ về một phía.'
        : 'Bấm phím mũi tên, hoặc kéo khay, để mọi ô trượt hết cỡ về một phía.',
      at: () => {
        if (!layout) return null;
        const { x, y, w, h } = layout.tray;
        return [
          { x, y, w: w / 2, h },
          { x: x + w / 2, y, w: w / 2, h },
        ];
      },
      hand: 'drag',
      when: () => !!app.runner.state && panel.hidden,
      done: () => (app.runner.state?.moves ?? 0) > 0,
    },
    {
      text: 'Hai ô cùng số chạm nhau thì nhập thành một. Dồn cho tới ô 2048.',
      at: () => layout?.tray ?? null,
      hand: false,
      when: () => !!app.runner.state && panel.hidden,
    },
    {
      text: 'Vuốt nhầm thì lùi lại, mỗi ván có 3 lượt.',
      at: '#undo',
      when: () => !!app.runner.state && panel.hidden,
    },
  ],
});
