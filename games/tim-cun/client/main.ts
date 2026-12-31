/**
 * Tìm Cún Con's client. `createSoloApp` runs the rules and talks to the Hub; `YardView` shows what they did; this
 * file takes keys, taps and drags, and keeps the buttons, the words and the end of a level in step.
 */
import { boxAround, createGuide, gapOf } from '@xomdao/bridge';
import { createSoloApp } from '@xomdao/solo/client';
import { ALL, type Event, PLACES, type State } from '../server/game/model.js';
import { PuppyGame } from '../server/game/PuppyGame.js';
import { bonesFor, levelAt, newRun, nextOf, pushesIn, step } from '../server/game/rules.js';
import { type Dir, move, solve } from '../server/game/yard.js';
import { bone, bones, el, icon } from './dom.js';
import { across, swipeOf } from './layout.js';
import { tapOn, trailOf } from './present.js';
import { type Beat, YardView } from './scene.js';
import { sounds } from './sound.js';
import { buildTown } from './town.js';
import { bark, cheer, HELLO, stuck, type Who } from './words.js';

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = byId<HTMLCanvasElement>('view');
const listButton = byId<HTMLButtonElement>('list');
const undoButton = byId<HTMLButtonElement>('undo');
const againButton = byId<HTMLButtonElement>('again');
const hintButton = byId<HTMLButtonElement>('hint');
const bubble = byId('bubble');
const endEl = byId('end');
const townEl = byId('town');

const params = new URLSearchParams(location.search);
const view = new YardView(canvas, hear);

/** `?demo&level=<1-60>`: that level at once, with every level open. */
class Demo extends PuppyGame {
  override start() {
    const run = newRun();
    const level = Number(params.get('level')) - 1;
    if (!ALL[level]) return run;
    run.bones.fill(1);
    step(run, [{ act: 'open', level }], () => {});
    run.bones[level] = 0;
    return run;
  }
}

/** What this try has just earned; `null` when the level was over before. */
let earned: { bones: number; before: number } | null = null;
/** The words on screen: who says them, and until when. */
let said: { who: Who; until: number } | null = null;
/** The direction a key or finger holds, and when it may go on by itself. */
let held: { dir: Dir; from: number } | null = null;

const app = createSoloApp({
  game: params.has('demo') ? new Demo() : new PuppyGame(),
  demoOptions: undefined,
  onRun(state) {
    townEl.hidden = true;
    lay(state);
  },
  onEvent: happen,
  onFrame(state, dt) {
    if (!state || !townEl.hidden) return;
    if (held && !state.done && performance.now() > held.from && view.ready) go(held.dir);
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
  const level = levelAt(state.level);
  earned = null;
  held = null;
  asked = null;
  endEl.hidden = true;
  hush();
  view.load(level, place, state.yard, trailOf(level, state.moves));
  refresh(state);
  if (state.done || state.moves) return;
  const hello = index === 0 ? HELLO[place] : null;
  if (hello) say(hello.who, hello.words, Number.POSITIVE_INFINITY);
  if (state.level === 0) point(state);
}

function refresh(state: State) {
  const { place = 0, index = 0 } = ALL[state.level] ?? {};
  const { par } = levelAt(state.level);
  const pushes = pushesIn(state.moves);
  byId('place').textContent = PLACES[place]?.name ?? '';
  listButton.replaceChildren(icon('list'), el('b', {}, String(index + 1)));
  // While it can still be had, a bone stays lit: the next push is what may cost it.
  byId('count').replaceChildren(
    el('b', {}, String(pushes)),
    el('span', {}, `/${par} đẩy`),
    bones(state.done ? (earned?.bones ?? 3) : bonesFor(par, pushes, state.hints)),
  );
  undoButton.disabled = againButton.disabled = !state.moves || state.done;
  hintButton.disabled = state.done;
  undoButton.classList.remove('call');
  document.body.classList.toggle('done', state.done);
}

undoButton.append(icon('undo'), el('span', {}, 'Lùi lại'));
againButton.append(icon('again'), el('span', {}, 'Làm lại'));
hintButton.append(
  icon('hint'),
  el('span', {}, 'Gợi ý'),
  el('small', { label: 'mất một khúc xương' }, '−1', bone(true)),
);

function happen(event: Event) {
  const { state } = app.runner;
  if (!state) return;
  switch (event.kind) {
    case 'open':
      townEl.hidden = true;
      lay(state);
      return;
    case 'step':
      if (said?.until === Number.POSITIVE_INFINITY && event.step.moved) hush();
      view.play(event.dir, event.step);
      break;
    case 'undo':
    case 'again':
      hush();
      endEl.hidden = true;
      earned = null;
      view.back(state.yard, trailOf(levelAt(state.level), state.moves));
      sounds.play('back');
      break;
    case 'done':
      earned = { bones: event.bones, before: event.before };
      held = null;
      view.celebrate();
      break;
  }
  refresh(state);
}

/** The sounds and words of what the picture shows, as it shows it. */
function hear(beat: Beat) {
  const near = 0.94 + Math.random() * 0.12;
  switch (beat.kind) {
    case 'step':
      sounds.play('step', { rate: near, gain: 0.55 });
      break;
    case 'push':
      sounds.play(beat.barrel ? 'roll' : 'push', { rate: near });
      break;
    case 'stuck':
      sounds.play('stuck', { rate: near });
      if (Math.random() < 0.5) say('kid', stuck(), performance.now() + 1100);
      break;
    case 'clank':
      sounds.play('clank', { rate: near, gain: Math.min(1, 0.45 + beat.cells * 0.14) });
      break;
    case 'splash':
      sounds.play('splash', { rate: near });
      break;
    case 'plate':
      sounds.play('plate', { rate: beat.on ? 1 : 0.8, gain: beat.on ? 1 : 0.6 });
      break;
    case 'gate':
      sounds.play('gate', { rate: beat.open ? 1.05 : 0.85, delay: 90 });
      break;
    case 'bark': {
      sounds.play('bark', { rate: near * (1 + beat.pup * 0.13), gain: 0.55 });
      if (!said) say(beat.pup, bark(), performance.now() + 900);
      break;
    }
    case 'found':
      sounds.play('found');
      sounds.play('bark', { rate: 1.12 * near, delay: 160 });
      break;
    case 'joy':
      sounds.play('win', { delay: 120 });
      break;
  }
}

function say(who: Who, words: string, until: number) {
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
  const { x, y } = view.headOf(said.who);
  const half = bubble.offsetWidth / 2 + 8;
  const left = Math.max(half, Math.min(innerWidth - half, x));
  const top = Math.max(bubble.offsetHeight + 14, y);
  bubble.style.transform = `translate(${left}px, ${top}px) translate(-50%, -100%)`;
  bubble.style.setProperty('--tail', `${x - left}px`);
}

function showEnd(state: State) {
  const { place = 0 } = ALL[state.level] ?? {};
  const got = earned?.bones ?? state.bones[state.level] ?? 1;
  const next = nextOf(state.bones, state.level);
  const first = earned?.before === 0;
  const whole = ALL.every((l, i) => l.place !== place || state.bones[i]);
  const name = PLACES[place]?.name ?? '';
  const title =
    first && next < 0 ? 'Cả xóm hết cún lạc' : first && whole ? `Xong ${name}` : cheer(got);
  const { par } = levelAt(state.level);
  const pushes = pushesIn(state.moves);
  endEl.replaceChildren(
    el('h2', {}, title),
    bones(got),
    el(
      'p',
      {},
      pushes <= par
        ? `${pushes} lần đẩy, không thể ít hơn`
        : `${pushes} lần đẩy, ít nhất là ${par}`,
    ),
    el(
      'div',
      { class: 'row' },
      el('button', { class: 'wood', onclick: () => app.act({ act: 'again' }) }, 'Chơi lại'),
      next >= 0
        ? el(
            'button',
            { class: 'wood main', onclick: () => app.act({ act: 'open', level: next }) },
            'Màn tiếp theo',
          )
        : el('button', { class: 'wood main', onclick: openTown }, 'Xem cả xóm'),
    ),
  );
  endEl.classList.toggle('still', earned === null);
  endEl.hidden = false;
  hush();
  if (!earned) return;
  for (let i = 0; i < got; i++) sounds.play('bone', { delay: 180 + i * 190, rate: 1 + i * 0.14 });
}

function openTown() {
  const { state } = app.runner;
  if (!state) return;
  held = null;
  townEl.replaceChildren(
    ...buildTown(state, {
      open: (level) => {
        if (level === state.level && !state.done) townEl.hidden = true;
        else app.act({ act: 'open', level });
      },
      back: () => {
        townEl.hidden = true;
      },
    }),
  );
  townEl.hidden = false;
  townEl.querySelector('.now')?.scrollIntoView({ block: 'center' });
}

/** Points at the next push of the shortest way; false when there is no way left. */
function point(state: State): boolean {
  const level = levelAt(state.level);
  const way = solve(level, state.yard);
  if (!way) return false;
  let yard = state.yard;
  for (const dir of way) {
    const made = move(level, yard, dir);
    if (made.push) {
      view.hint({ cell: made.push.from, dir });
      return true;
    }
    yard = made.yard;
  }
  // Nothing left to push: the puppy itself.
  view.hint({ cell: yard.kid, dir: across('D', view.over) });
  return true;
}
/** The yard the arrow on screen was paid for. */
let asked: string | null = null;

function hint() {
  const { state } = app.runner;
  if (!state || state.done) return;
  const here = state.moves.replace(/[a-z]+$/, '');
  if (asked === here) {
    point(state);
    return;
  }
  if (!point(state)) {
    undoButton.classList.add('call');
    say('kid', 'Kẹt rồi, lùi lại thôi', performance.now() + 1800);
    sounds.play('stuck');
    return;
  }
  asked = here;
  app.act({ act: 'hint' });
  sounds.play('hint');
}

/** A step the way the screen shows. */
function go(dir: Dir) {
  app.act({ act: 'step', dir: across(dir, view.over) });
}
/** The first step at once; more follow while it is held. */
function hold(dir: Dir) {
  held = { dir, from: performance.now() + 210 };
  go(dir);
}
function undo() {
  held = null;
  asked = null;
  app.act({ act: 'undo' });
}
function again() {
  held = null;
  asked = null;
  app.act({ act: 'again' });
}

function tap(x: number, y: number) {
  const { state } = app.runner;
  if (!state || state.done) return;
  const cell = view.cellUnder(x, y);
  if (cell < 0) return;
  const input = tapOn(levelAt(state.level), state.yard, cell);
  if (!input) return;
  if (input.act === 'walk') view.goal(input.to);
  app.act(input);
}

/** A finger down: a tap walks, a drag steps and goes on for as long as it is held. */
let finger: { id: number; x: number; y: number; dragged: boolean } | null = null;
canvas.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary) return;
  finger = { id: event.pointerId, x: event.clientX, y: event.clientY, dragged: false };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', (event) => {
  if (event.pointerId !== finger?.id) return;
  const [dx, dy] = [event.clientX - finger.x, event.clientY - finger.y];
  const dir = swipeOf(dx, dy, finger.dragged ? 18 : 26);
  if (!dir) return;
  // The middle comes along, so that turning back takes no long way.
  const far = Math.hypot(dx, dy);
  if (far > 48) {
    finger.x += dx * (1 - 48 / far);
    finger.y += dy * (1 - 48 / far);
  }
  if (finger.dragged && held?.dir === dir) return;
  finger.dragged = true;
  hold(dir);
});
canvas.addEventListener('pointerup', (event) => {
  if (event.pointerId !== finger?.id) return;
  if (!finger.dragged) tap(event.clientX, event.clientY);
  finger = null;
  held = null;
});
canvas.addEventListener('pointercancel', () => {
  finger = null;
  held = null;
});
addEventListener('contextmenu', (event) => event.preventDefault());

listButton.addEventListener('click', openTown);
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
/** The arrow keys that are down, the last one first. */
let down: string[] = [];
addEventListener('keydown', (event) => {
  const { state } = app.runner;
  if (!state || event.ctrlKey || event.metaKey || event.altKey) return;
  if (!townEl.hidden) {
    if (event.code === 'Escape') townEl.hidden = true;
    return;
  }
  const dir = KEYS[event.code];
  if (dir) {
    if (!event.repeat) {
      down = [event.code, ...down.filter((c) => c !== event.code)];
      hold(dir);
    }
  } else if (event.code === 'KeyZ' || event.code === 'Backspace') undo();
  else if (event.repeat) return;
  else if (event.code === 'KeyR') again();
  else if (event.code === 'KeyH') hint();
  else if (event.code === 'Escape') openTown();
  else return;
  event.preventDefault();
});
addEventListener('keyup', (event) => {
  if (!KEYS[event.code]) return;
  down = down.filter((c) => c !== event.code);
  const dir = KEYS[down[0] ?? ''];
  held = dir ? { dir, from: 0 } : null;
});
addEventListener('blur', () => {
  down = [];
  held = null;
  finger = null;
});

function resize() {
  document.body.classList.toggle('tall', innerHeight > innerWidth);
  view.resize(innerWidth, innerHeight);
}

async function open() {
  await Promise.all([
    document.fonts.load('400 24px "Paytone One"', 'Con hẻm nhỏ'),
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
    /** For the browser tests: how the run stands, the way to the puppies from here, and where a cell is. */
    timCun: {
      state(): State | null;
      way(): Dir[] | null;
      over(): boolean;
      caught(): boolean;
      at(cell: number): { x: number; y: number };
      cost(): { calls: number; triangles: number };
    };
  }
}
window.timCun = {
  state: () => app.runner.state,
  way: () => {
    const { state } = app.runner;
    return state && solve(levelAt(state.level), state.yard);
  },
  over: () => view.over,
  caught: () => view.caught,
  at: (cell) => view.cellAt(cell),
  cost: () => view.cost,
};
if (import.meta.env.DEV) Object.assign(window, { yardView: view });

/** Where a cell is in the window, with the box on it. */
const cellBox = (cell: number) => {
  const all = levelAt(app.runner.state?.level ?? 0).ground.map((_, i) => view.cellAt(i));
  const size = gapOf(all);
  const { x, y } = view.cellAt(cell);
  return boxAround({ x, y: y - size * 0.15 }, size, size * 1.3);
};
/** The push the first yard begins with: from which cell to which. */
const firstPush = (state: State) => {
  let { yard } = state;
  for (const dir of solve(levelAt(state.level), yard) ?? []) {
    const made = move(levelAt(state.level), yard, dir);
    if (made.push) return made.push;
    yard = made.yard;
  }
  return null;
};
let guidePush: { on: string; push: ReturnType<typeof firstPush> } | null = null;
const seeking = () => {
  const { state } = app.runner;
  return !!state && state.level === 0 && !state.done && townEl.hidden;
};
createGuide({
  id: 'tim-cun',
  known: () => !!app.runner.state?.bones.some(Boolean),
  steps: [
    {
      text: 'Chạm thùng sát bên để đẩy nó đi.',
      at: () => {
        const state = app.runner.state as State;
        if (guidePush?.on !== state.moves) guidePush = { on: state.moves, push: firstPush(state) };
        return guidePush.push && cellBox(guidePush.push.from);
      },
      when: seeking,
      done: () => /[A-Z]/.test(app.runner.state?.moves ?? ''),
    },
    {
      text: 'Mở lối tới chỗ cún là xong.',
      at: () => levelAt(0).pups.map(cellBox),
      when: seeking,
    },
    {
      text: 'Thùng không kéo lại được. Đẩy nhầm thì bấm Lùi lại.',
      at: '#undo',
      when: seeking,
    },
  ],
});
