/**
 * Bãi Giữ Xe's client. `createSoloApp` runs the rules and talks to the Hub; `LotView` shows what they did; this file
 * takes the taps and keeps the buttons, what people say and the end of a level in step.
 */
import { boxAround, createGuide } from '@xomdao/bridge';
import { createSoloApp } from '@xomdao/solo/client';
import { type Dir, drive, drives, type Move, waysOf } from '../server/game/lot.js';
import { ALL, type Event, GOALS, PLACES, type State } from '../server/game/model.js';
import { ParkingGame } from '../server/game/ParkingGame.js';
import { count, levelAt, movesOf, newRun, nextOf, step } from '../server/game/rules.js';
import { solve } from '../server/game/solve.js';
import { buildBook } from './book.js';
import { el, helmet, icon } from './dom.js';
import { across, swipeOf } from './layout.js';
import { LOOKS } from './looks.js';
import { type Beat, LotView } from './scene.js';
import { sounds } from './sound.js';
import { cheer, HELLO, moan, refusal, STUCK, TANGLED, thanks } from './words.js';

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = byId<HTMLCanvasElement>('view');
const listButton = byId<HTMLButtonElement>('list');
const undoButton = byId<HTMLButtonElement>('undo');
const againButton = byId<HTMLButtonElement>('again');
const hintButton = byId<HTMLButtonElement>('hint');
const bubble = byId('bubble');
const combo = byId('combo');
const endEl = byId('end');
const bookEl = byId('book');

const params = new URLSearchParams(location.search);
const view = new LotView(canvas, hear);

/** Positions a hint looks at before it gives up; the player waits for it. */
const HINT_LOOKS = 40_000;

/** `?demo&level=<1-72>`: that level at once, with every level open. */
class Demo extends ParkingGame {
  override start() {
    const run = newRun();
    const level = Number(params.get('level')) - 1;
    if (!ALL[level]) return run;
    run.helmets.fill(1);
    step(run, [{ act: 'open', level }], () => {});
    run.helmets[level] = 0;
    return run;
  }
}

/** What this try has just earned; `null` when the level was over before. */
let earned: { got: number; before: number } | null = null;
/** The words on screen: over whom, and until when. */
let said: { at: () => { x: number; y: number }; until: number } | null = null;

const app = createSoloApp({
  game: params.has('demo') ? new Demo() : new ParkingGame(),
  demoOptions: undefined,
  onRun(state) {
    bookEl.hidden = true;
    lay(state);
  },
  onEvent: happen,
  onFrame(state, dt) {
    if (!state || !bookEl.hidden) return;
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
  combo.hidden = true;
  hush();
  view.load(levelAt(state.level), place, state.parked);
  refresh(state);
  if (state.done || state.moves) return;
  if (index === 0) say(view.overKeeper, HELLO[place] ?? '', Number.POSITIVE_INFINITY);
  const first = levelAt(0).way[0];
  if (state.level === 0 && first)
    view.ask({ vehicle: first.vehicle, dirs: [first.dir], hint: true });
}

const two = (n: number) => String(n).padStart(2, '0');

function refresh(state: State) {
  const { place = 0, index = 0 } = ALL[state.level] ?? {};
  const level = levelAt(state.level);
  const moves = movesOf(state);
  listButton.replaceChildren(
    el('b', {}, two(index + 1)),
    el('span', {}, PLACES[place]?.name ?? ''),
  );
  listButton.style.setProperty('--paper', LOOKS[place]?.page[0] ?? '');
  // While it can still be had, the helmet for few moves stays lit: the next one is what may cost it.
  const left = !state.hinted && (state.done ? moves <= level.par : moves < level.par);
  byId('goals').replaceChildren(
    el(
      'p',
      { label: `${moves} trên ${level.par} lượt` },
      helmet(left),
      el('span', {}, el('b', {}, String(moves)), `/${level.par} lượt`),
    ),
    el(
      'p',
      {},
      helmet(!state.hinted && state.chain >= level.chain),
      el('span', {}, 'liền ', el('b', {}, String(level.chain)), ' xe'),
    ),
  );
  undoButton.disabled = againButton.disabled = !moves || state.done;
  hintButton.disabled = state.done;
  undoButton.classList.remove('call');
  document.body.classList.toggle('done', state.done);
}

undoButton.append(icon('undo'), el('span', {}, 'Lùi lại'));
againButton.append(icon('again'), el('span', {}, 'Làm lại'));
hintButton.append(icon('hint'), el('span', {}, 'Gợi ý'));

function happen(event: Event) {
  const { state } = app.runner;
  if (!state) return;
  switch (event.kind) {
    case 'open':
      bookEl.hidden = true;
      lay(state);
      return;
    case 'drive':
      hush();
      view.play(event.drive);
      if (!state.done && !drives(levelAt(state.level), state.parked).length) {
        undoButton.disabled = false;
        window.setTimeout(callUndo, 900, state.moves);
      }
      break;
    case 'no':
      view.refuse(event.move, event.why);
      return;
    case 'undo':
    case 'again':
      hush();
      endEl.hidden = true;
      earned = null;
      view.ask(null);
      view.set(state.parked, true);
      sounds.play('back');
      break;
    case 'done':
      earned = { got: event.got, before: event.before };
      view.celebrate();
      break;
  }
  refresh(state);
}

/** Nothing can move any more: the way on is back. */
function callUndo(moves: string) {
  if (app.runner.state?.moves !== moves) return;
  undoButton.classList.add('call');
  say(view.overKeeper, STUCK, performance.now() + 2600);
  sounds.play('full');
}

/** The sounds and words of what the picture shows, as it shows it. */
function hear(beat: Beat) {
  const near = 0.94 + Math.random() * 0.12;
  const level = levelAt(app.runner.state?.level ?? 0);
  const now = performance.now();
  const free = !said || said.until < now + 400;
  switch (beat.kind) {
    case 'go': {
      const kind = level.vehicles[beat.vehicle]?.kind;
      const sound = ({ may: 'motor', dap: 'bell', lo: 'pedal', gac: 'diesel' } as const)[
        kind ?? 'may'
      ];
      sounds.play(sound, { rate: near, gain: 0.8 });
      break;
    }
    case 'bump':
      sounds.play('bump', { rate: near, gain: beat.hard ? 1 : 0.7 });
      if (beat.into >= 0 && (beat.hard || Math.random() < 0.5))
        sounds.play('horn', { rate: 0.85 + (beat.into % 5) * 0.09, delay: 110, gain: 0.55 });
      if (!beat.hard && free && Math.random() < 0.6)
        say(
          () => view.overCar(beat.into >= 0 ? beat.into : beat.vehicle),
          refusal('stuck'),
          now + 1000,
        );
      break;
    case 'shove':
      sounds.play('shove', { rate: near });
      break;
    case 'bay': {
      sounds.play('park', { rate: near });
      const words = moan();
      if (words && free) say(() => view.overHead(0), words, now + 1200);
      break;
    }
    case 'hand': {
      sounds.play('hand', {
        rate: 2 ** (([0, 2, 4, 7, 9, 12][Math.min(5, beat.n - 1)] as number) / 12),
      });
      sounds.play('zoom', { rate: near + beat.n * 0.05, delay: 150, gain: 0.7 });
      if (beat.n > 1) chainUp(beat.n);
      const words = thanks(beat.n);
      if (words && free) say(beat.n > 2 ? view.overKeeper : view.overPick, words, now + 900);
      break;
    }
    case 'unlock':
      sounds.play('unlock', { rate: near });
      break;
    case 'no':
      sounds.play(beat.why === 'locked' ? 'locked' : 'full', { rate: near });
      say(
        beat.why === 'full' ? view.overKeeper : () => view.overCar(beat.vehicle),
        refusal(beat.why),
        now + 1200,
      );
      break;
    case 'joy':
      sounds.play('win');
      break;
  }
}

/** The number of a chain, over the pick-up point. */
function chainUp(n: number) {
  const { x, y } = view.overPick();
  combo.textContent = `×${n}`;
  combo.style.setProperty('--n', String(Math.min(6, n)));
  combo.style.left = `${Math.min(innerWidth - 60, x)}px`;
  combo.style.top = `${y - 26}px`;
  combo.hidden = false;
  combo.style.animation = 'none';
  void combo.offsetWidth;
  combo.style.animation = '';
}
combo.addEventListener('animationend', () => {
  combo.hidden = true;
});

function say(at: () => { x: number; y: number }, words: string, until: number) {
  said = { at, until };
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

/** Keeps the bubble over its speaker, inside the window and clear of the Hub's buttons. */
function follow() {
  if (!said) return;
  if (performance.now() > said.until) {
    hush();
    return;
  }
  const { x, y } = said.at();
  const half = bubble.offsetWidth / 2 + 8;
  const left = Math.max(half, Math.min(innerWidth - half, x));
  const style = getComputedStyle(document.documentElement);
  const [w, h] = ['--hub-w', '--hub-h'].map((name) =>
    Number.parseFloat(style.getPropertyValue(name)),
  );
  const under = left + half > innerWidth - (w || 156) ? h || 52 : 0;
  const top = Math.max(under + bubble.offsetHeight + 12, y);
  bubble.style.transform = `translate(${left}px, ${top}px) translate(-50%, -100%)`;
  bubble.style.setProperty('--tail', `${x - left}px`);
}

function showEnd(state: State) {
  const { place = 0 } = ALL[state.level] ?? {};
  const level = levelAt(state.level);
  const got = earned?.got ?? state.helmets[state.level] ?? 1;
  const next = nextOf(state.helmets, state.level);
  const first = earned?.before === 0;
  const whole = ALL.every((l, i) => l.place !== place || state.helmets[i]);
  const name = PLACES[place]?.name ?? '';
  const title =
    first && next < 0 ? 'Cả xóm hết kẹt xe' : first && whole ? `Xong ${name}` : cheer(count(got));
  const goal = (bit: number, words: string) =>
    el('li', { class: got & bit ? 'got' : '' }, helmet((got & bit) > 0), el('span', {}, words));
  endEl.replaceChildren(
    el('h2', {}, title),
    el(
      'ul',
      {},
      goal(GOALS.empty, 'Trả hết xe'),
      goal(GOALS.moves, `Trong ${level.par} lượt`),
      goal(GOALS.chain, `Liền ${level.chain} xe`),
    ),
    el(
      'div',
      { class: 'row' },
      el('button', { class: 'key', onclick: () => app.act({ act: 'again' }) }, 'Chơi lại'),
      next >= 0
        ? el(
            'button',
            { class: 'key main', onclick: () => app.act({ act: 'open', level: next }) },
            'Bãi tiếp theo',
          )
        : el('button', { class: 'key main', onclick: openBook }, 'Xem các bãi'),
    ),
  );
  endEl.classList.toggle('still', earned === null);
  endEl.hidden = false;
  hush();
  if (!earned) return;
  for (let i = 0; i < count(got); i++)
    sounds.play('helmet', { delay: 180 + i * 190, rate: 1 + i * 0.14 });
}

function openBook() {
  const { state } = app.runner;
  if (!state) return;
  bookEl.replaceChildren(
    ...buildBook(state, {
      open: (level) => {
        if (level === state.level && !state.done) bookEl.hidden = true;
        else app.act({ act: 'open', level });
      },
      back: () => {
        bookEl.hidden = true;
      },
    }),
  );
  bookEl.hidden = false;
  bookEl.querySelector('.now')?.scrollIntoView({ block: 'center' });
}

/** The next move of a way from here, or `null`; `undefined` when there is surely none. */
function wayOn(state: State): Move | null | undefined {
  const level = levelAt(state.level);
  // On the level's own way the next move is known.
  const made = level.way.map((m) => String.fromCharCode(97 + m.vehicle) + m.dir).join('');
  if (made.startsWith(state.moves)) return level.way[movesOf(state)] ?? null;
  const { way, sure } = solve(level, state.parked, { most: HINT_LOOKS, haste: 3 });
  return way ? (way[0] ?? null) : sure ? undefined : null;
}

function hint() {
  const { state } = app.runner;
  if (!state || state.done || hinted === state.moves) return;
  const move = wayOn(state);
  if (!move) {
    undoButton.classList.add('call');
    say(view.overKeeper, move === null ? TANGLED : STUCK, performance.now() + 2200);
    sounds.play('full');
    return;
  }
  app.act({ act: 'hint' });
  hinted = state.moves;
  view.ask({ vehicle: move.vehicle, dirs: [move.dir], hint: true });
  sounds.play('hint');
}
/** The position the hint on screen belongs to. */
let hinted: string | null = null;

function go(move: Move) {
  hinted = null;
  app.act({ act: 'drive', ...move });
}

/** A tap: off it goes when it is clear where to, else the player chooses among arrows. */
function tap(vehicle: number) {
  const { state } = app.runner;
  if (!state) return;
  const level = levelAt(state.level);
  const v = level.vehicles[vehicle];
  if (!v) return;
  const ways = waysOf(v);
  const can = ways
    .map((dir) => drive(level, state.parked, { vehicle, dir }))
    .filter((made) => typeof made !== 'string');
  // Out is out, by whichever side.
  const out = can.find((made) => made.out);
  if (out || can.length === 1) go({ vehicle, dir: (out ?? can[0])?.dir as Dir });
  else if (can.length > 1) {
    view.ask({ vehicle, dirs: can.map((made) => made.dir) });
    sounds.play('park', { rate: 1.5, gain: 0.5 });
  } else {
    view.ask(null);
    // The reason that says most: a full kerb rather than a bump.
    const why = ways.find((dir) => drive(level, state.parked, { vehicle, dir }) === 'full');
    go({ vehicle, dir: why ?? (ways[0] as Dir) });
  }
}

let finger: { id: number; x: number; y: number; vehicle: number } | null = null;
canvas.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary) return;
  const [x, y] = [event.clientX, event.clientY];
  const asked = view.askedAt(x, y);
  if (asked) {
    go(asked);
    return;
  }
  const vehicle = view.carAt(x, y);
  if (vehicle < 0) {
    if (!hinted) view.ask(null);
    return;
  }
  finger = { id: event.pointerId, x, y, vehicle };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', (event) => {
  if (event.pointerId !== finger?.id) {
    if (event.pointerType === 'mouse')
      canvas.style.cursor =
        view.askedAt(event.clientX, event.clientY) || view.carAt(event.clientX, event.clientY) >= 0
          ? 'pointer'
          : '';
    return;
  }
  const dir = swipeOf(event.clientX - finger.x, event.clientY - finger.y);
  if (!dir) return;
  const { vehicle } = finger;
  finger = null;
  view.ask(null);
  go({ vehicle, dir: across(dir, view.tall) });
});
canvas.addEventListener('pointerup', (event) => {
  if (event.pointerId !== finger?.id) return;
  const { vehicle } = finger;
  finger = null;
  tap(vehicle);
});
canvas.addEventListener('pointercancel', () => {
  finger = null;
});
addEventListener('contextmenu', (event) => event.preventDefault());

const undo = () => {
  hinted = null;
  app.act({ act: 'undo' });
};
const again = () => {
  hinted = null;
  app.act({ act: 'again' });
};
listButton.addEventListener('click', openBook);
undoButton.addEventListener('click', undo);
againButton.addEventListener('click', again);
hintButton.addEventListener('click', hint);

addEventListener('keydown', (event) => {
  if (!app.runner.state || event.ctrlKey || event.metaKey || event.altKey) return;
  if (!bookEl.hidden) {
    if (event.code === 'Escape') bookEl.hidden = true;
    return;
  }
  if (event.code === 'KeyZ' || event.code === 'Backspace') undo();
  else if (event.repeat) return;
  else if (event.code === 'KeyR') again();
  else if (event.code === 'KeyH') hint();
  else if (event.code === 'Escape') openBook();
  else return;
  event.preventDefault();
});

function resize() {
  document.body.classList.toggle('tall', innerHeight > innerWidth);
  view.resize(innerWidth, innerHeight);
}

async function open() {
  await Promise.all([
    document.fonts.load('400 24px "Saira Stencil One"', 'Bãi Giữ Xe 0123'),
    document.fonts.load('800 16px "Saira Semi Condensed"', 'Lùi lại'),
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
    /** For the browser tests: how the run stands, the moves left from here, and where to tap. */
    baiGiuXe: {
      state(): State | null;
      way(): Move[] | null;
      at(vehicle: number): { x: number; y: number };
      drive(move: Move): void;
      caught(): boolean;
      cost(): { calls: number; triangles: number };
    };
  }
}
window.baiGiuXe = {
  state: () => app.runner.state,
  way: () => {
    const { state } = app.runner;
    if (!state) return null;
    const level = levelAt(state.level);
    const made = level.way.map((m) => String.fromCharCode(97 + m.vehicle) + m.dir).join('');
    if (made.startsWith(state.moves)) return level.way.slice(movesOf(state));
    return solve(level, state.parked, { haste: 3 }).way;
  },
  at: (vehicle) => view.spotOf(vehicle),
  drive: go,
  caught: () => view.caught,
  cost: () => view.cost,
};

const parking = () => {
  const { state } = app.runner;
  return !!state && state.level === 0 && !state.done && bookEl.hidden;
};
createGuide({
  id: 'bai-giu-xe',
  known: () => !!app.runner.state?.helmets.some(Boolean),
  steps: [
    {
      text: 'Chạm vào xe để nó chạy ra.',
      at: () => boxAround(view.spotOf(levelAt(0).way[0]?.vehicle ?? 0), 116, 76),
      when: parking,
      done: () => !!app.runner.state?.moves,
    },
    {
      text: 'Trả xe đúng màu cho khách đứng đầu hàng.',
      at: () => {
        const { x, y } = view.overHead(0);
        return boxAround({ x, y: y + 26 }, 56, 72);
      },
      when: parking,
    },
    {
      text: 'Xe chưa tới lượt thì vào chỗ chờ. Đầy chỗ chờ là kẹt, bấm Lùi lại để gỡ.',
      at: '#undo',
      when: parking,
    },
  ],
});
