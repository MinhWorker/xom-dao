/**
 * Múa Rối Bóng's client. `createSoloApp` runs the rules and talks to the Hub; this file turns drags and dials
 * into poses, lets a thing slip into its place under the finger, and plays the scene when the picture is whole.
 */
import { boxAround, createGuide, hubCorner } from '@xomdao/bridge';
import { createSoloApp } from '@xomdao/solo/client';
import { CHAPTERS, LEVELS } from '../server/game/levels.js';
import {
  ALONE,
  DEFT,
  type Dial,
  DONE,
  type Event,
  GRID,
  type State,
} from '../server/game/model.js';
import { PuppetGame } from '../server/game/PuppetGame.js';
import { isOpen, levelAt, newRun, nextHint, slotFor, step } from '../server/game/rules.js';
import { holdOf, type Pose, STEPS } from '../server/game/shadow.js';
import { THINGS } from '../server/game/things.js';
import { ACTS } from './acts.js';
import { buildBook } from './book.js';
import { makeDials } from './dials.js';
import { el, icon, lantern } from './dom.js';
import { sounds, VOICES } from './sound.js';
import { StageView } from './stage.js';
import { CHEERS, TIPS, WORDS } from './words.js';

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = byId<HTMLCanvasElement>('view');
const endEl = byId('end');
const bookEl = byId('book');
const tipEl = byId('tip');
const hintBtn = byId<HTMLButtonElement>('hint');

/** From the picture made to its scene, and on to the lanterns (ms). */
const SCENE_MS = 420;
const CARD_MS = 2100;
/** How long the hint button waits to be pressed again (ms). */
const ARMED_MS = 3500;
/** A key or the mouse wheel is told to the rules once it rests (ms). */
const REST_MS = 260;
/** How far from a thing a finger may be, and a mouse (px). */
const REACH = { touch: 34, mouse: 14 };

const params = new URLSearchParams(location.search);
const view = new StageView(canvas);

/** `?demo&level=<1-40>`: that level at once, with every level open; `&solved=<n>` only so many. */
class Demo extends PuppetGame {
  override start() {
    const run = newRun();
    const level = Number(params.get('level')) - 1;
    const solved = Number(params.get('solved'));
    run.lit = run.lit.map((_, i) =>
      params.has('solved')
        ? i < solved
          ? ([DONE | ALONE | DEFT, DONE | ALONE, DONE | ALONE | DEFT, DONE][i % 4] ?? DONE)
          : 0
        : level >= 0
          ? DONE
          : 0,
    );
    if (levelAt(level)) {
      step(run, [{ act: 'open', level }], () => {});
      if (!params.has('solved')) run.lit[level] = 0;
    }
    return run;
  }
}

/** The poses as the player holds them, ahead of the rules' while a finger is down. */
let poses: Pose[] = [];
let chosen = -1;
let armed = 0;
let resting = 0;
let ending: number[] = [];

const app = createSoloApp({
  game: new Demo(),
  demoOptions: undefined,
  onRun(state) {
    bookEl.hidden = true;
    lay(state);
  },
  onEvent: happen,
  onFrame(state, dt) {
    if (state && bookEl.hidden) view.draw(dt);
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
const run = () => app.runner.state;

const text = (id: string, words: string) => {
  const it = byId(id);
  if (it.textContent !== words) it.textContent = words;
};

/** Sets the open level on the stage. */
function lay(state: State) {
  for (const timer of ending) clearTimeout(timer);
  ending = [];
  endEl.hidden = true;
  drag = null;
  settleKeys(false);
  disarm();
  const level = levelAt(state.level);
  poses = state.poses.map((pose) => ({ ...pose }));
  view.load(level, poses);
  choose(-1);
  dials.offer(level.dials);
  write(state);
  if (state.solved) {
    perform(state);
    finish(state, state.lit[state.level] ?? DONE);
  }
}

function write(state: State) {
  const { id, chapter } = levelAt(state.level);
  const first = LEVELS.findIndex((it) => it.chapter === chapter);
  byId('list').replaceChildren(
    icon('list'),
    el(
      'span',
      {},
      el('small', {}, CHAPTERS[chapter]?.name ?? ''),
      `Màn ${state.level - first + 1}`,
    ),
  );
  text('riddle', state.solved ? '' : (WORDS[id]?.riddle ?? ''));
  const tip = TIPS[id];
  // Its place is the riddle's, which comes after it.
  tipEl.hidden = !tip || state.solved || state.takes > 1;
  byId('riddle').hidden = !tipEl.hidden;
  if (tip) text('tip', tip);
  document.body.classList.toggle('solved', state.solved);
}

function choose(i: number) {
  if (chosen === i && i >= 0) return;
  chosen = i;
  view.choose(i);
  const thing = levelAt(run()?.level ?? 0).goals[i]?.thing;
  text('named', thing ? THINGS[thing].name : '');
  document.body.classList.toggle('holding', i >= 0);
}

function happen(event: Event) {
  const state = run();
  if (!state) return;
  switch (event.kind) {
    case 'open':
      lay(state);
      return;
    case 'place': {
      const pose = state.poses[event.item];
      if (pose && (drag?.item !== event.item || event.hint)) {
        poses[event.item] = { ...pose };
        view.hold(event.item, holdOf(pose));
      }
      if (event.hint) {
        choose(event.item);
        view.glow();
        sounds.play('hint');
      }
      break;
    }
    case 'solved': {
      drag = null;
      const { earned } = event;
      const id = levelAt(state.level).id;
      ending.push(
        window.setTimeout(() => {
          perform(state);
          sounds.play('alive');
          const voice = VOICES[id];
          if (voice) sounds.play(voice, { delay: 620, gain: 0.9 });
        }, SCENE_MS),
        window.setTimeout(() => finish(state, earned), SCENE_MS + CARD_MS),
      );
      break;
    }
  }
  write(state);
}

/** Every thing goes to a place in the picture, and the scene begins. */
function perform(state: State) {
  choose(-1);
  const { id, goals } = levelAt(state.level);
  // The picture may be made with a thing where the goal has another like it.
  const free = goals.map((_, g) => g).filter((g) => !state.slots.includes(g));
  const slots = state.slots.map((slot, i) => {
    if (slot >= 0) return slot;
    const at = free.findIndex((g) => goals[g]?.thing === goals[i]?.thing);
    return free.splice(at, 1)[0] ?? i;
  });
  const act = ACTS[id];
  if (act) {
    view.play(
      act,
      slots.map((g, i) => holdOf((goals[g] ?? (goals[i] as (typeof goals)[number])).pose)),
      slots,
    );
  }
}

/** The level's end: what it was, the lanterns of this try, and where to go next. */
function finish(state: State, earned: number) {
  const { id, par } = levelAt(state.level);
  const words = WORDS[id];
  const next = nextLevel(state);
  const marks = [
    [DONE, 'Thành hình'],
    [ALONE, 'Tự tay làm'],
    [DEFT, `Cầm ${state.takes}/${par} lượt`],
  ] as const;
  const row = marks.map(([bit, name], i) => {
    const on = (earned & bit) > 0;
    const li = el('li', { class: on ? 'on' : '' }, lantern(on), name);
    li.style.setProperty('--n', String(i));
    if (on) sounds.play('lantern', { delay: 260 + i * 200, rate: 1 + i * 0.122 });
    return li;
  });
  const go = el(
    'button',
    { class: 'main', onclick: () => (next < 0 ? showBook(true) : open(next)) },
    next < 0 ? 'Chọn màn' : 'Màn tiếp',
  );
  endEl.replaceChildren(
    el('p', { class: 'cheer' }, CHEERS[state.level % CHEERS.length] ?? ''),
    el('h2', {}, words?.name ?? ''),
    el('p', { class: 'line' }, words?.line ?? ''),
    el('ul', {}, ...row),
    el(
      'div',
      { class: 'row' },
      el('button', { onclick: reset, label: 'Chơi lại' }, icon('again')),
      go,
    ),
  );
  endEl.hidden = false;
  go.focus({ preventScroll: true });
}

/** The next level not yet done, looking on from this one; -1 when all are. */
function nextLevel(state: State): number {
  for (let n = 1; n <= LEVELS.length; n++) {
    const level = (state.level + n) % LEVELS.length;
    if (!((state.lit[level] ?? 0) & DONE) && isOpen(state, level)) return level;
  }
  return -1;
}

function open(level: number) {
  sounds.play('tap');
  app.act({ act: 'open', level });
}
function reset() {
  sounds.play('tap');
  app.act({ act: 'reset' });
}

function disarm() {
  clearTimeout(armed);
  armed = 0;
  hintBtn.replaceChildren(icon('hint'), 'Gợi ý');
  hintBtn.classList.remove('armed');
}
/** A hint costs this try two lanterns, so the first one asks. */
function hint() {
  const state = run();
  if (!state || state.solved) return;
  settleKeys();
  if (!nextHint(state)) return;
  if (!state.hinted && !armed && (state.lit[state.level] ?? 0) !== (DONE | ALONE | DEFT)) {
    hintBtn.replaceChildren(icon('hint'), 'Mất 2 đèn?');
    hintBtn.classList.add('armed');
    armed = window.setTimeout(disarm, ARMED_MS);
    sounds.play('tap');
    return;
  }
  disarm();
  app.act({ act: 'hint' });
}

/** Tells the rules how a thing is held now. */
function commit(item: number) {
  const pose = poses[item];
  if (!pose) return;
  app.act({
    act: 'place',
    item,
    x: Math.round(pose.x * GRID),
    y: Math.round(pose.y * GRID),
    roll: pose.roll,
    turn: pose.turn,
    size: pose.size,
  });
}

/** Moves a thing under the finger; near its place it slips in, and the rules hear of it at once. */
function shift(item: number, x: number, y: number) {
  const state = run();
  const pose = poses[item];
  if (!state || !pose || state.solved) return;
  const clamp = (v: number, most: number) =>
    Math.round(Math.max(-most, Math.min(most, v)) * GRID) / GRID;
  const want: Pose = { ...pose, x: clamp(x, 6), y: clamp(y, 5) };
  if (want.x === pose.x && want.y === pose.y) return;
  const slot = slotFor(state, item, want);
  const goal = levelAt(state.level).goals[slot]?.pose;
  if (goal) {
    want.x = goal.x;
    want.y = goal.y;
  }
  const caught =
    slot >= 0 && slot !== state.slots[item] && (pose.x !== want.x || pose.y !== want.y);
  poses[item] = want;
  view.hold(item, holdOf(want), !goal);
  if (caught) fitted(item);
}

function fitted(item: number) {
  view.glow();
  sounds.play('fit');
  commit(item);
}

/** Turns the chosen thing by some steps of a dial. */
function turnBy(dial: Dial, steps: number): boolean {
  const state = run();
  if (!state || state.solved) return false;
  if (chosen < 0) {
    const first = state.slots.indexOf(-1);
    choose(first < 0 ? 0 : first);
  }
  const pose = poses[chosen];
  if (!pose || !levelAt(state.level).dials.includes(dial)) return false;
  const next = { ...pose };
  if (dial === 'size') {
    next.size = Math.max(0, Math.min(6, pose.size + steps));
    if (next.size === pose.size) return false;
  } else {
    // A wheel to the right turns clockwise.
    const way = dial === 'roll' ? -steps : steps;
    next[dial] = (((pose[dial] + way) % STEPS) + STEPS) % STEPS;
  }
  dials.spin(dial, steps);
  sounds.play('notch', { rate: 0.94 + Math.random() * 0.12, gain: 0.8 });
  const slot = slotFor(state, chosen, next);
  const goal = levelAt(state.level).goals[slot]?.pose;
  if (goal) {
    next.x = goal.x;
    next.y = goal.y;
  }
  poses[chosen] = next;
  view.hold(chosen, holdOf(next));
  if (slot >= 0 && slot !== state.slots[chosen]) {
    clearTimeout(resting);
    resting = 0;
    fitted(chosen);
  } else rest();
  return true;
}

function rest() {
  clearTimeout(resting);
  resting = window.setTimeout(settleKeys, REST_MS);
}
/** Tells the rules at once what a dial, key or wheel has done. */
function settleKeys(tell = true) {
  if (!resting) return;
  clearTimeout(resting);
  resting = 0;
  if (tell && chosen >= 0) commit(chosen);
}

const dials = makeDials(byId('dials'), { by: turnBy, end: () => settleKeys() });

interface Drag {
  pointer: number;
  item: number;
  /** Pixels to units of the screen. */
  gain: { x: number; y: number };
  from: { px: number; py: number; x: number; y: number };
  moved: boolean;
  /** It was the chosen thing already. */
  was: boolean;
  /** The finger came down on nothing: the chosen thing only follows once it moves. */
  loose: boolean;
  /** A second finger turns the thing about the first. */
  second: { pointer: number; x: number; y: number; angle: number; far: number } | null;
  last: { x: number; y: number };
}
let drag: Drag | null = null;

canvas.addEventListener('pointerdown', (event) => {
  const state = run();
  if (!state || event.button) return;
  if (state.solved) {
    view.again();
    return;
  }
  if (drag) {
    if (event.pointerType === 'touch' && !drag.second) {
      const [dx, dy] = [event.clientX - drag.last.x, event.clientY - drag.last.y];
      drag.second = {
        pointer: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        angle: Math.atan2(dy, dx),
        far: Math.hypot(dx, dy),
      };
    }
    return;
  }
  settleKeys();
  const touch = event.pointerType !== 'mouse';
  const hit = view.pick(event.clientX, event.clientY, touch ? REACH.touch : REACH.mouse);
  const item = hit?.item ?? chosen;
  const pose = poses[item];
  if (!pose) return;
  const was = item === chosen;
  if (hit) {
    if (item !== chosen) sounds.play('take');
    choose(item);
  }
  const { unit } = view.layout;
  drag = {
    pointer: event.pointerId,
    item,
    gain: hit && !hit.shadow ? view.gain(item) : { x: 1 / unit, y: -1 / unit },
    from: { px: event.clientX, py: event.clientY, x: pose.x, y: pose.y },
    moved: false,
    was,
    loose: !hit,
    second: null,
    last: { x: event.clientX, y: event.clientY },
  };
  canvas.setPointerCapture(event.pointerId);
  canvas.style.cursor = 'grabbing';
});

canvas.addEventListener('pointermove', (event) => {
  if (!drag) {
    if (event.pointerType === 'mouse' && !run()?.solved) {
      canvas.style.cursor = view.pick(event.clientX, event.clientY, REACH.mouse) ? 'grab' : '';
    }
    return;
  }
  if (event.pointerId === drag.second?.pointer) {
    twist(event.clientX, event.clientY);
    return;
  }
  if (event.pointerId !== drag.pointer) return;
  drag.last = { x: event.clientX, y: event.clientY };
  if (drag.second) return;
  const [dx, dy] = [event.clientX - drag.from.px, event.clientY - drag.from.py];
  if (!drag.moved && Math.hypot(dx, dy) < (drag.loose ? 8 : 3)) return;
  drag.moved = true;
  shift(drag.item, drag.from.x + dx * drag.gain.x, drag.from.y + dy * drag.gain.y);
});

/** Two fingers: turned about each other they roll the thing, spread they bring it nearer the lamp. */
function twist(x: number, y: number) {
  const second = drag?.second;
  if (!drag || !second) return;
  const [dx, dy] = [x - drag.last.x, y - drag.last.y];
  let by = Math.atan2(dy, dx) - second.angle;
  by -= Math.round(by / (2 * Math.PI)) * 2 * Math.PI;
  const step = (2 * Math.PI) / STEPS;
  if (Math.abs(by) > step * 0.6) {
    const steps = Math.sign(by);
    if (turnBy('roll', steps)) second.angle += steps * step;
  }
  const grown = Math.hypot(dx, dy) / Math.max(30, second.far);
  if (grown > 1.17 || grown < 0.85) {
    turnBy('size', grown > 1 ? 1 : -1);
    second.far = Math.hypot(dx, dy);
  }
}

function drop(event: PointerEvent) {
  if (!drag) return;
  if (event.pointerId === drag.second?.pointer) {
    drag.second = null;
    // The first finger goes on from where it is.
    const pose = poses[drag.item];
    if (pose) drag.from = { px: drag.last.x, py: drag.last.y, x: pose.x, y: pose.y };
    return;
  }
  if (event.pointerId !== drag.pointer) return;
  const { item, moved, was } = drag;
  drag = null;
  canvas.style.cursor = '';
  settleKeys();
  if (run()?.solved) return;
  if (!moved) {
    // A tap on the chosen thing goes on to the one it lies over.
    const other = was ? view.pick(event.clientX, event.clientY, 2, true) : null;
    if (other) {
      sounds.play('take');
      choose(other.item);
    }
    return;
  }
  sounds.play('put', { rate: 0.95 + Math.random() * 0.1 });
  commit(item);
}
canvas.addEventListener('pointerup', drop);
canvas.addEventListener('pointercancel', drop);
addEventListener('contextmenu', (event) => event.preventDefault());

let wheeled = 0;
canvas.addEventListener(
  'wheel',
  (event) => {
    event.preventDefault();
    wheeled += Math.abs(event.deltaY) > Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
    if (Math.abs(wheeled) < 40) return;
    const dial: Dial = event.shiftKey ? 'turn' : event.ctrlKey || event.altKey ? 'size' : 'roll';
    turnBy(dial, Math.sign(wheeled) * (dial === 'size' ? -1 : 1));
    wheeled = 0;
  },
  { passive: false },
);

const KEYS: Record<string, [Dial, number]> = {
  KeyQ: ['roll', -1],
  KeyE: ['roll', 1],
  KeyA: ['turn', -1],
  KeyD: ['turn', 1],
  KeyS: ['size', -1],
  KeyW: ['size', 1],
};
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};
addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (!bookEl.hidden) {
    if (event.code === 'Escape') showBook(false);
    return;
  }
  const state = run();
  if (!state || (event.target instanceof HTMLButtonElement && /Enter|Space/.test(event.code)))
    return;
  const arrow = ARROWS[event.code];
  const key = KEYS[event.code];
  const digit = Number(/^Digit(\d)$/.exec(event.code)?.[1]) - 1;
  const pose = poses[chosen];
  if (key) turnBy(...key);
  else if (arrow && pose) {
    const far = event.shiftKey ? 0.5 : 0.15;
    shift(chosen, pose.x + arrow[0] * far, pose.y + arrow[1] * far);
    rest();
  } else if (event.code === 'Tab' && !state.solved) {
    settleKeys();
    const n = poses.length;
    choose((chosen + (event.shiftKey ? n - 1 : 1) + (chosen < 0 && event.shiftKey ? 1 : 0)) % n);
    sounds.play('take');
  } else if (digit >= 0 && poses[digit] && !state.solved) {
    settleKeys();
    choose(digit);
    sounds.play('take');
  } else if (event.repeat) return;
  else if (event.code === 'KeyH') hint();
  else if (event.code === 'KeyR') reset();
  else if (event.code === 'KeyM' || event.code === 'Escape') showBook(true);
  else return;
  event.preventDefault();
});

function showBook(show: boolean) {
  const state = run();
  if (!state) return;
  settleKeys();
  sounds.play('tap');
  bookEl.hidden = !show;
  if (!show) return;
  bookEl.replaceChildren(
    ...buildBook(state, {
      open(level) {
        bookEl.hidden = true;
        if (level !== state.level || state.solved) open(level);
        else sounds.play('tap');
      },
      back: () => showBook(false),
    }),
  );
  const current = bookEl.querySelector<HTMLElement>('.now');
  current?.scrollIntoView({ block: 'center' });
  current?.focus({ preventScroll: true });
}

byId('list').addEventListener('click', () => showBook(true));
byId('reset').append(icon('again'));
byId('reset').addEventListener('click', reset);
hintBtn.addEventListener('click', hint);

function resize() {
  view.resize(innerWidth, innerHeight, hubCorner().height);
  const { tall, wall, room, unit } = view.layout;
  document.body.classList.toggle('tall', tall);
  document.body.classList.toggle('tight', !tall && room.width < 300);
  const { style } = document.documentElement;
  const px = (name: string, n: number) => style.setProperty(name, `${Math.round(n)}px`);
  px('--wall-left', wall.left);
  px('--wall-top', wall.top);
  px('--wall-width', wall.width);
  px('--wall-height', wall.height);
  px('--room-top', room.top);
  px('--room-width', room.width);
  px('--room-height', room.height);
  px('--unit', unit);
}

async function begin() {
  resize();
  await Promise.all(
    ['800 24px Phudu', '600 24px Phudu', '24px "Patrick Hand"'].map((font) =>
      document.fonts.load(font, 'Rối bóng 1/2').catch(() => {}),
    ),
  );
  if (params.has('splash')) {
    const { stage } = await import('./splash.js');
    stage(view);
    return;
  }
  addEventListener('resize', resize);
  app.start();
}
void begin();

/** For the browser tests: where a thing and its shadow are, how the run stands, and the way to the end. */
(window as unknown as { muaRoiBong: object }).muaRoiBong = {
  state: run,
  level: () => levelAt(run()?.level ?? 0),
  spot: (item: number) => view.spotOf(item),
  wall: (x: number, y: number) => view.wallAt(x, y),
  poses: () => poses,
  hint: () => {
    const state = run();
    return state && nextHint(state);
  },
  cost: () => view.cost,
};

const lighting = () => {
  const state = run();
  return !!state && state.level === 0 && !state.solved && bookEl.hidden;
};
/** A thing of the first level still out of its place, and where that is. */
const loose = () => nextHint(run() as State) ?? { item: 0, goal: 0 };
createGuide({
  id: 'mua-roi-bong',
  known: () => !!run()?.lit.some(Boolean),
  steps: [
    {
      text: 'Kéo cái bóng vào nét phấn trên vách.',
      at: () => {
        const { item, goal } = loose();
        const { x, y } = levelAt(0).goals[goal]?.pose ?? { x: 0, y: 0 };
        const spot = view.spotOf(item);
        const size = view.layout.unit * 3.6;
        return spot && [boxAround(spot.shadow, size), boxAround(view.wallAt(x, y), size)];
      },
      hand: 'drag',
      when: lighting,
      done: () => {
        const { item, goal } = run() ? loose() : { item: 0, goal: 0 };
        const { x, y } = levelAt(0).goals[goal]?.pose ?? { x: 0, y: 0 };
        const pose = poses[item];
        return lighting() && !drag && !!pose && Math.hypot(pose.x - x, pose.y - y) < 1.5;
      },
    },
    {
      text: 'Vuốt vòng Xoay cho đúng chiều. Khớp rồi thì nét phấn hoá vàng.',
      at: () => {
        const dial = byId('dials').querySelector('.roll')?.getBoundingClientRect();
        const { left: x, top: y, width: w, height: h } = view.layout.wall;
        return dial
          ? [
              { x: dial.x, y: dial.y, w: dial.width, h: dial.height },
              { x, y, w, h },
            ]
          : null;
      },
      when: () => lighting() && !drag,
      done: () => !!run()?.slots.some((slot) => slot >= 0),
    },
  ],
});
