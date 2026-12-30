/**
 * Trâu Về Chuồng's client. `createSoloApp` runs the rules and talks to the Hub; `FieldView` shows what they did;
 * this file takes the swipes and keeps the buttons, the herd's remarks and the end of a level in step.
 */
import { boxAround, boxOver, createGuide, gapOf } from '@xomdao/bridge';
import { createSoloApp } from '@xomdao/solo/client';
import { HerdGame } from '../server/game/HerdGame.js';
import { type Dir, solve } from '../server/game/herd.js';
import { ALL, type Event, PLACES, type State } from '../server/game/model.js';
import { bellsFor, levelAt, newRun, nextOf, step } from '../server/game/rules.js';
import { bell, bells, el, icon } from './dom.js';
import { across, swipeOf } from './layout.js';
import { type Beat, FieldView } from './scene.js';
import { sounds } from './sound.js';
import { buildVillage } from './village.js';
import { cheer, HELLO, remark } from './words.js';

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = byId<HTMLCanvasElement>('view');
const listButton = byId<HTMLButtonElement>('list');
const undoButton = byId<HTMLButtonElement>('undo');
const againButton = byId<HTMLButtonElement>('again');
const hintButton = byId<HTMLButtonElement>('hint');
const bubble = byId('bubble');
const endEl = byId('end');
const villageEl = byId('village');

const params = new URLSearchParams(location.search);
const view = new FieldView(canvas, hear);

/** `?demo&level=<1-72>`: that level at once, with every level open. */
class Demo extends HerdGame {
  override start() {
    const run = newRun();
    const level = Number(params.get('level')) - 1;
    if (!ALL[level]) return run;
    run.bells.fill(1);
    step(run, [{ act: 'open', level }], () => {});
    run.bells[level] = 0;
    return run;
  }
}

/** What this try has just earned; `null` when the level was over before. */
let earned: { bells: number; before: number } | null = null;
/** The words on screen: who says them, and until when. */
let said: { who: number | 'duck'; until: number } | null = null;

const app = createSoloApp({
  game: params.has('demo') ? new Demo() : new HerdGame(),
  demoOptions: undefined,
  onRun(state) {
    villageEl.hidden = true;
    lay(state);
  },
  onEvent: happen,
  onFrame(state, dt) {
    if (!state || !villageEl.hidden) return;
    view.draw(dt);
    if (state.done && endEl.hidden && view.caught) showEnd(state);
    follow();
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

/** Puts the open level on screen. */
function lay(state: State) {
  const { place = 0, index = 0 } = ALL[state.level] ?? {};
  earned = null;
  endEl.hidden = true;
  hush();
  view.load(levelAt(state.level), place, state.herd);
  refresh(state);
  if (state.done || state.moves) return;
  const hello = index === 0 ? HELLO[place] : null;
  if (hello) say(hello.who, hello.words, Number.POSITIVE_INFINITY);
  if (state.level === 0) view.hint(levelAt(0).way[0] ?? null);
}

function refresh(state: State) {
  const { place = 0, index = 0 } = ALL[state.level] ?? {};
  const { par } = levelAt(state.level);
  const moves = state.moves.length;
  byId('place').textContent = PLACES[place]?.name ?? '';
  listButton.replaceChildren(icon('list'), el('b', {}, String(index + 1)));
  // While it can still be had, a bell stays lit: the next swipe is what may cost it.
  byId('count').replaceChildren(
    el('b', {}, String(moves)),
    el('span', {}, `/${par} bước`),
    bells(state.done ? (earned?.bells ?? 3) : bellsFor(par, moves + 1, state.hints)),
  );
  undoButton.disabled = againButton.disabled = !moves || state.done;
  hintButton.disabled = state.done;
  undoButton.classList.remove('call');
  document.body.classList.toggle('done', state.done);
}

undoButton.append(icon('undo'), el('span', {}, 'Lùi lại'));
againButton.append(icon('again'), el('span', {}, 'Làm lại'));
hintButton.append(
  icon('hint'),
  el('span', {}, 'Gợi ý'),
  el('small', { label: 'mất một mõ' }, '−1', bell(true)),
);

function happen(event: Event) {
  const { state } = app.runner;
  if (!state) return;
  switch (event.kind) {
    case 'open':
      villageEl.hidden = true;
      lay(state);
      return;
    case 'swipe':
      hush();
      view.play(event.dir, event.swipe);
      break;
    case 'undo':
    case 'again':
      hush();
      endEl.hidden = true;
      earned = null;
      view.back(state.herd);
      sounds.play('back');
      break;
    case 'done':
      earned = { bells: event.bells, before: event.before };
      view.celebrate();
      break;
  }
  refresh(state);
}

/** The sounds and words of what the picture shows, as it shows it. */
function hear(beat: Beat) {
  const near = 0.94 + Math.random() * 0.12;
  switch (beat.kind) {
    case 'slide':
      sounds.play('slide', { rate: near, gain: Math.min(1, 0.45 + beat.cells * 0.12) });
      break;
    case 'hop':
      sounds.play('hop', { rate: near });
      break;
    case 'stuck':
      sounds.play('stuck', { rate: near });
      break;
    case 'land': {
      const { stop } = beat.slide;
      const kind = levelAt(app.runner.state?.level ?? 0).beasts[beat.beast]?.kind;
      const voice = kind === 'nghe' ? 'calf' : 'moo';
      const deep = kind === 'li' ? 0.78 : 0.92 + beat.beast * 0.1;
      const gain = Math.min(1, 0.35 + beat.cells * 0.18);
      if (stop === 'stump') sounds.play('bonk', { rate: near, gain });
      else if (stop === 'ditch') sounds.play('splash', { rate: near });
      else if (stop === 'hay') sounds.play('munch', { rate: near });
      else if (stop === 'none') sounds.play('hop', { rate: near * 0.9, gain: 0.5 });
      else sounds.play('thud', { rate: stop === 'beast' ? 1.15 * near : near, gain });
      if (stop === 'beast' && beat.cells > 1) sounds.play(voice, { rate: deep * near, delay: 90 });
      else if (stop === 'stump' && beat.cells > 2)
        sounds.play(voice, { rate: deep * near, delay: 160, gain: 0.7 });
      break;
    }
    case 'rammed':
      sounds.play('moo', { rate: 0.74, delay: 60 });
      break;
    case 'ducks':
      sounds.play('quack', { rate: near });
      sounds.play('quack', { rate: near * 1.15, delay: 130, gain: 0.7 });
      break;
    case 'home':
      sounds.play('bell', { rate: 1 + beat.beast * 0.12, gain: 0.5 });
      break;
    case 'joy':
      sounds.play('win');
      sounds.play('moo', { rate: 1.1, delay: 350, gain: 0.7 });
      break;
  }
  if (said && said.until > performance.now() + 300) return;
  const words = remark(beat);
  if (words) say(words.who, words.words, performance.now() + 1100);
}

function say(who: number | 'duck', words: string, until: number) {
  said = { who, until };
  bubble.textContent = words;
  bubble.hidden = false;
  bubble.style.animation = 'none';
  void bubble.offsetWidth;
  bubble.style.animation = '';
  follow();
}

function hush() {
  said = null;
  bubble.hidden = true;
}

/** Keeps the bubble over its speaker, and inside the window. */
function follow() {
  if (!said) return;
  if (performance.now() > said.until) {
    hush();
    return;
  }
  const { x, y } = said.who === 'duck' ? view.duckAt(0) : view.headOf(said.who);
  const half = bubble.offsetWidth / 2 + 8;
  const left = Math.max(half, Math.min(innerWidth - half, x));
  const top = Math.max(bubble.offsetHeight + 14, y);
  bubble.style.transform = `translate(${left}px, ${top}px) translate(-50%, -100%)`;
  bubble.style.setProperty('--tail', `${x - left}px`);
}

function showEnd(state: State) {
  const { place = 0 } = ALL[state.level] ?? {};
  const got = earned?.bells ?? state.bells[state.level] ?? 1;
  const next = nextOf(state.bells, state.level);
  const first = earned?.before === 0;
  const whole = ALL.every((l, i) => l.place !== place || state.bells[i]);
  const name = PLACES[place]?.name ?? '';
  const title =
    first && next < 0 ? 'Cả làng hết trâu lạc' : first && whole ? `Xong ${name}` : cheer(got);
  const { par } = levelAt(state.level);
  endEl.replaceChildren(
    el('h2', {}, title),
    bells(got),
    el(
      'p',
      {},
      state.moves.length <= par
        ? `${state.moves.length} bước, không thể ít hơn`
        : `${state.moves.length} bước, ít nhất là ${par}`,
    ),
    el(
      'div',
      { class: 'row' },
      el('button', { class: 'wood', onclick: () => app.act({ act: 'again' }) }, 'Lùa lại'),
      next >= 0
        ? el(
            'button',
            { class: 'wood main', onclick: () => app.act({ act: 'open', level: next }) },
            'Ruộng tiếp theo',
          )
        : el('button', { class: 'wood main', onclick: openVillage }, 'Xem cả làng'),
    ),
  );
  endEl.classList.toggle('still', earned === null);
  endEl.hidden = false;
  hush();
  if (!earned) return;
  for (let i = 0; i < got; i++) sounds.play('bell', { delay: 180 + i * 190, rate: 1 + i * 0.14 });
}

function openVillage() {
  const { state } = app.runner;
  if (!state) return;
  villageEl.replaceChildren(
    ...buildVillage(state, {
      open: (level) => {
        if (level === state.level && !state.done) villageEl.hidden = true;
        else app.act({ act: 'open', level });
      },
      back: () => {
        villageEl.hidden = true;
      },
    }),
  );
  villageEl.hidden = false;
  villageEl.querySelector('.now')?.scrollIntoView({ block: 'center' });
}

/** The next swipe of the shortest way from here, for a bell; nothing when there is no way left. */
function hint() {
  const { state } = app.runner;
  if (!state || state.done || hinted === state.moves) return;
  const way = solve(levelAt(state.level), state.herd);
  if (!way) {
    undoButton.classList.add('call');
    say(0, 'Kẹt rồi, lùi lại đi', performance.now() + 1800);
    sounds.play('stuck');
    return;
  }
  app.act({ act: 'hint' });
  hinted = state.moves;
  view.hint(way[0] ?? null);
  sounds.play('hint');
}
/** The position the arrow on screen belongs to. */
let hinted: string | null = null;

function swipe(dir: Dir) {
  hinted = null;
  app.act({ act: 'swipe', dir: across(dir, view.over) });
}
function undo() {
  hinted = null;
  app.act({ act: 'undo' });
}
function again() {
  hinted = null;
  app.act({ act: 'again' });
}

let finger: { id: number; x: number; y: number } | null = null;
canvas.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary) return;
  finger = { id: event.pointerId, x: event.clientX, y: event.clientY };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', (event) => {
  if (event.pointerId !== finger?.id) return;
  const dir = swipeOf(event.clientX - finger.x, event.clientY - finger.y);
  if (!dir) return;
  finger = null;
  swipe(dir);
});
for (const end of ['pointerup', 'pointercancel'] as const)
  canvas.addEventListener(end, () => {
    finger = null;
  });
addEventListener('contextmenu', (event) => event.preventDefault());

listButton.addEventListener('click', openVillage);
undoButton.addEventListener('click', undo);
againButton.addEventListener('click', again);
hintButton.addEventListener('click', hint);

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
  const { state } = app.runner;
  if (!state || event.ctrlKey || event.metaKey || event.altKey) return;
  if (!villageEl.hidden) {
    if (event.code === 'Escape') villageEl.hidden = true;
    return;
  }
  const dir = KEYS[event.code];
  if (dir && !event.repeat) swipe(dir);
  else if (event.code === 'KeyZ' || event.code === 'Backspace') undo();
  else if (event.repeat) return;
  else if (event.code === 'KeyR') again();
  else if (event.code === 'KeyH') hint();
  else if (event.code === 'Escape') openVillage();
  else if (!dir) return;
  event.preventDefault();
});

function resize() {
  document.body.classList.toggle('tall', innerHeight > innerWidth);
  view.resize(innerWidth, innerHeight);
}

async function open() {
  await Promise.all([
    document.fonts.load('400 24px "Paytone One"', 'Ruộng đầu làng'),
    document.fonts.load('800 16px Nunito', 'Lùi lại'),
  ]).catch(() => {});
  resize();
  if (params.has('splash')) {
    const { stage } = await import('./splash.js');
    stage(view);
    return;
  }
  addEventListener('resize', resize);
  app.start();
}
void open();

declare global {
  interface Window {
    /** For the browser tests: how the run stands, and the way home from here. */
    trauVeChuong: {
      state(): State | null;
      way(): Dir[] | null;
      over(): boolean;
      caught(): boolean;
      cost(): { calls: number; triangles: number };
    };
  }
}
window.trauVeChuong = {
  state: () => app.runner.state,
  way: () => {
    const { state } = app.runner;
    return state && solve(levelAt(state.level), state.herd);
  },
  over: () => view.over,
  caught: () => view.caught,
  cost: () => view.cost,
};
if (import.meta.env.DEV) Object.assign(window, { herdView: view });

const herding = () => {
  const { state } = app.runner;
  return !!state && state.level === 0 && !state.done && villageEl.hidden;
};
const STEPS: Record<Dir, [number, number]> = { U: [0, -1], R: [1, 0], D: [0, 1], L: [-1, 0] };
/** The first field in the window, and the way to swipe over it: from its middle to its edge. */
const swipeBoxes = () => {
  const cells = levelAt(0).ground.map((_, i) => view.cellAt(i));
  const size = gapOf(cells);
  const field = boxOver(cells, size / 2);
  const [dx, dy] = STEPS[across(levelAt(0).way[0] ?? 'U', view.over)];
  const middle = { x: field.x + field.w / 2, y: field.y + field.h / 2 };
  const end = { x: middle.x + (dx * field.w) / 3, y: middle.y + (dy * field.h) / 3 };
  return [boxAround(middle, size), field, boxAround(end, size)];
};
createGuide({
  id: 'trau-ve-chuong',
  known: () => !!app.runner.state?.bells.some(Boolean),
  steps: [
    {
      text: 'Vuốt một hướng, cả đàn trâu trượt theo tới khi bị chặn.',
      at: swipeBoxes,
      hand: 'drag',
      when: herding,
      done: () => !!app.runner.state?.moves,
    },
    {
      text: 'Mỗi con phải đứng trong chuồng cùng màu khăn của nó.',
      when: herding,
    },
  ],
});
