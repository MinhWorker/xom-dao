/**
 * Lò Rèn Cuối Xóm's client. `createSoloApp` runs the rules; the canvas shows the smithy and the
 * fights, the page around it the order, the shelf and the cards. This file turns presses into inputs.
 */
import { createSpotlight, hubCorner, type LightBox, type Spotlight } from '@xomdao/bridge';
import { createSoloApp } from '@xomdao/solo/client';
import { quenchAt } from '../server/game/craft.js';
import { ForgeGame } from '../server/game/ForgeGame.js';
import {
  type Blow,
  CELLS,
  type Event,
  type Job,
  type Mix,
  STEPS,
  type State,
  TICK_RATE,
} from '../server/game/model.js';
import { work } from '../server/game/player.js';
import { Arena } from './arena.js';
import { el } from './dom.js';
import { portrait } from './folk.js';
import { Fx } from './fx.js';
import { hand } from './hand.js';
import { along, type Bench, type Box, bench } from './layout.js';
import { GAUGE, isDone, METAL, type Scene, SEEN, tipOf } from './lesson.js';
import { madeCard, type Page, Pages, resultCard } from './pages.js';
import { dataUrl, Pictures } from './pictures.js';
import { Smithy } from './smithy.js';
import { sounds } from './sound.js';
import { glow } from './steel.js';
import { markWord, STEP_NAMES } from './words.js';

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const view = byId<HTMLCanvasElement>('view');
const ctx = view.getContext('2d') as CanvasRenderingContext2D;
const workEl = byId('work');
const stepsEl = byId('steps');
const holdButton = byId<HTMLButtonElement>('hold');
const doneButton = byId<HTMLButtonElement>('done');
const helperButton = byId<HTMLButtonElement>('helper');
const stampEl = byId('stamp');
const fightEl = byId('fight');
const fastButton = byId<HTMLButtonElement>('fast');
const cardEl = byId('card');
const pauseEl = byId('pause');

const params = new URLSearchParams(location.search);
const pictures = new Pictures();
const fx = new Fx();
const smithy = new Smithy(pictures, fx);

/** Seconds to draw the arm all the way back. */
const DRAW = 0.55;
/** Ticks between two of the stone's touches sent to the rules. */
const TOUCH_MS = 50;

type Phase = 'home' | 'work' | 'made' | 'fight' | 'result';
let phase: Phase | null = null;
let w = 0;
let h = 0;
let at: Bench = bench(844, 390, hubCorner(), 'dao');
/** The part of the window the shop stands on. */
let stage: Box = { x: 0, y: 0, w: 0, h: 0 };
let fightOver = false;
let fresh: readonly string[] = [];
let mixing: Page | null = null;
/** The pointer on the canvas: since when it is down, and where. */
let press: { id: number; since: number; x: number; y: number } | null = null;
let held = false;
let touched = { x: -1, at: 0 };
let puffs = 0;
/** The lesson that is on, and what has been read. */
let lesson: { read: Set<string>; light: Spotlight } | null = null;
/** The level to go back to once in the shop again, after a lesson; 0 for none. */
let back = 0;
/** The lesson holds the clock, and is just about to change that. */
let stopped = false;
let turning = false;
/** Hundredths of the arm behind the last blow of this shaping; -1 before the first. */
let blow = -1;
let shown = '';
/** The order on screen. */
let level = -1;

const app = createSoloApp({
  game: new ForgeGame(),
  demoOptions: undefined,
  onRun(state) {
    if (params.has('demo')) prepare(state);
    letGo();
    phase = null;
    fightOver = true;
    pages.open = mixing;
    pages.settle(state);
    enter(state);
    if (!lesson && state.made === 0 && TEACHES && !seen()) teach(0);
  },
  onEvent: happen,
  onFrame(state, dt) {
    if (!state) return;
    enter(state);
    draw(state, app.runner.paused ? 0 : dt);
    if (lesson) guide(state);
    else if (back > 0 && phase === 'home') {
      app.act({ act: 'level', n: back });
      back = 0;
    }
  },
  onOver() {},
  onPause(paused) {
    if (turning) return;
    letGo();
    // Only the work is against the clock.
    if (paused && !app.runner.state?.job) window.setTimeout(() => app.pause(false));
    else pauseEl.hidden = !paused;
    const job = app.runner.state?.job;
    if (!paused && job?.on && job.step !== 'quench') app.act({ act: 'hold', on: false });
    if (!pauseEl.hidden) byId('resume').focus({ preventScroll: true });
  },
  onSettings(settings) {
    sounds.apply(settings);
    const low = settings.graphics === 'low' || params.has('low');
    fx.low = low;
    smithy.low = low;
    arena.low = low;
    document.body.classList.toggle('low', low);
    if (w) resize();
  },
  onHidden: (hidden) => sounds.setHidden(hidden),
  background: false,
});

const pages = new Pages(byId('home'), byId('page'), byId('purse'), {
  act: (input) => {
    app.act(input);
  },
  sound: (name) => sounds.play(name),
  open(page) {
    const state = app.runner.state;
    if (!state) return;
    pages.open = page;
    mixing = page === 'bench' ? page : null;
    if (page === 'bench') pages.settle(state);
    sounds.play('page');
    pages.draw(state);
  },
  teach() {
    const state = app.runner.state;
    if (!state || lesson) return;
    teach(state.level);
    app.act({ act: 'level', n: 0 });
  },
});

const arena = new Arena(pictures, fx, tell);

/** `?demo&level=&coins=&scales=&tools=&stock=` sets a run up for pictures and browser tests. */
function prepare(state: State) {
  const n = (name: string, other: number) => Number(params.get(name) ?? other);
  state.level = n('level', state.level);
  for (let i = 0; i < state.level; i++) state.seals[i] ??= i % 4 === 1 ? 3 : 7;
  state.made = state.level;
  state.coins = n('coins', state.coins);
  state.scales = n('scales', state.scales);
  for (const [name, into] of [
    ['tools', state.tools],
    ['stock', state.stock],
  ] as const)
    for (const pair of params.get(name)?.split(',') ?? []) {
      const [id, count] = pair.split(':');
      if (id) into[id] = Number(count ?? 1);
    }
  state.alloys = params.get('alloys')?.split(',') ?? state.alloys;
}

// ---------------------------------------------------------------- the lesson

/** Not for tests and pictures, unless they ask for it. */
const TEACHES = params.has('guide') || !(params.has('demo') || params.has('harness'));

function seen(): boolean {
  try {
    return localStorage.getItem(SEEN) !== null;
  } catch {
    return false;
  }
}

function teach(from: number) {
  back = from;
  const light = createSpotlight({ onSkip: endLesson, face: dataUrl(portrait('tho')) });
  lesson = { read: new Set(), light };
  mixing = null;
  pages.bare = true;
  pages.clear();
}

function endLesson() {
  if (!lesson) return;
  lesson.light.remove();
  lesson = null;
  stop(false);
  pages.bare = false;
  try {
    localStorage.setItem(SEEN, '1');
  } catch {}
}

/** Holds the run's clock for the lesson, or lets it go on. */
function stop(on: boolean) {
  if (stopped === on) return;
  stopped = on;
  turning = true;
  app.pause(on);
  turning = false;
}

/** The clock stands until the metal is dipped or lifted by the player's own hand. */
const waits = () => stopped && ['quench-dip', 'quench-lift'].includes(lesson?.light.id ?? '');

function boxOf(name: string): LightBox | string {
  if (name === GAUGE) return at.gauge;
  if (name === METAL) return { x: at.x, y: at.y - 58 * at.u, w: at.long, h: 116 * at.u };
  return name;
}

function guide(state: State) {
  if (!lesson || !phase) return;
  const { read, light } = lesson;
  if (app.runner.paused && !stopped) return light.show(null);
  const scene: Scene = { phase, page: pages.open, state, mix: pages.mix, held, read, blow };
  if (isDone(scene)) return endLesson();
  const tip = tipOf(scene);
  stop(tip?.still === true);
  if (!tip) return light.show(null);
  const { at: spot, ...step } = tip;
  light.show({
    ...step,
    ...(spot && { at: () => [spot].flat().map(boxOf) }),
    onNext: () => read.add(tip.id),
  });
}

// ---------------------------------------------------------------- where the run is

function phaseOf(state: State): Phase {
  if (state.job) return 'work';
  if (state.fight) return fightOver ? 'result' : 'fight';
  return state.weapon ? 'made' : 'home';
}

/** Puts on screen what the state asks for, when that has changed. */
function enter(state: State) {
  const now = phaseOf(state);
  if (now !== phase) {
    const before = phase;
    phase = now;
    document.body.dataset.phase = now;
    workEl.hidden = now !== 'work';
    fightEl.hidden = now !== 'fight';
    cardEl.hidden = now !== 'made' && now !== 'result';
    if (now !== 'home') pages.hide();
    byId('purse').hidden = now !== 'home' && now !== 'result';
    shown = '';
    if (now === 'home') {
      fx.clear();
      pages.draw(state);
    } else if (now === 'work') {
      fx.clear();
      if (state.job) at = bench(w, h, hubCorner(), state.job.kind);
    } else if (now === 'made') {
      cardEl.replaceChildren(
        madeCard(state, fresh, () => {
          if (app.act({ act: 'fight' })) sounds.play('page');
        }),
      );
      cardEl.querySelector<HTMLElement>('.go')?.focus({ preventScroll: true });
    } else if (state.fight && state.weapon && state.spoils) {
      if (now === 'fight' || before === null)
        arena.start(state.spoils.level, state.fight, state.weapon, now === 'result');
      if (now === 'result') {
        pages.drawPurse(state);
        cardEl.replaceChildren(
          resultCard(state, (again) => {
            mixing = again ? 'bench' : null;
            app.act({ act: 'home' });
          }),
        );
      }
    }
  }
  if (now === 'home' && state.level !== level) pages.draw(state);
  level = state.level;
  if (state.job) drawWork(state, state.job);
}

const HOLDS = { melt: 'Thổi bễ', shape: 'Nung lại', quench: 'Nhúng nước tôi', edge: '' } as const;

/** The step chips and the buttons of the work, drawn again only when they change. */
function drawWork(state: State, job: Job) {
  const ready =
    job.step === 'shape' || job.step === 'edge'
      ? job.cells.reduce((sum, c) => sum + c, 0) / CELLS >= (job.step === 'shape' ? 0.7 : 0.45)
      : false;
  const phu = state.tools.phu ?? 0;
  const look = [job.step, ready, job.on, job.rest > 0, phu].join();
  if (look === shown) return;
  shown = look;
  stepsEl.replaceChildren(
    ...STEPS.map((step, i) => {
      const mark = job.marks[i];
      const chip = el(
        'li',
        { class: mark !== undefined ? 'did' : step === job.step ? 'now' : '' },
        STEP_NAMES[step],
        mark !== undefined && el('b', {}, String(Math.round(mark * 100))),
      );
      return chip;
    }),
  );
  workEl.dataset.step = job.step;
  workEl.classList.toggle('rest', job.rest > 0);
  holdButton.hidden = job.step === 'edge';
  holdButton.textContent = HOLDS[job.step];
  holdButton.classList.toggle('on', job.on);
  doneButton.hidden = !ready;
  helperButton.hidden = phu === 0;
  helperButton.textContent = 'Thợ phụ làm';
}

// ---------------------------------------------------------------- drawing

function draw(state: State, dt: number) {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  if (state.job) {
    const { job } = state;
    if (press && job.step === 'shape')
      smithy.hand = {
        x: press.x,
        y: press.y,
        arm: Math.min(1, (performance.now() - press.since) / 1000 / DRAW),
      };
    if (press && job.step === 'edge') touch(press.x);
    if (job.step === 'melt' && job.on) {
      puffs -= dt;
      if (puffs <= 0) {
        puffs = 0.57;
        sounds.play('bellows');
      }
    } else puffs = 0;
    if (job.step === 'edge' && job.at >= 0) {
      grinds -= dt;
      if (grinds <= 0) {
        grinds = 0.2;
        sounds.play('grind', { rate: 0.94 + Math.random() * 0.14 });
      }
    }
    smithy.bench(ctx, job, state.tools, w, h, at, dt);
    idle = press || held || job.rest > 0 ? 0 : idle + dt;
    if (lesson && !stopped && idle > 0.8) show(job, idle - 0.8);
  } else if (state.fight) arena.draw(ctx, dt);
  else smithy.shop(ctx, state, w, h, stage, dt);
  fx.draw(ctx, dt);
}
let grinds = 0;
let scale = 1;
/** Seconds since the last touch: over the first weapon a hand then shows what to do. */
let idle = 0;

function show(job: Job, time: number) {
  const { u, long } = at;
  const on = holdButton.getBoundingClientRect();
  const beat = (time % 1.5) / 1.5;
  if (job.step === 'edge') {
    const x = at.x + long * (0.5 - 0.38 * Math.cos((time * Math.PI) / 1.2));
    return hand(ctx, x, at.y + 6 * u, u, 1);
  }
  const down = beat > 0.25 && beat < 0.8 ? 1 : 0;
  if (job.step === 'shape' && job.heat > 0.5) {
    const least = job.cells.indexOf(Math.min(...job.cells));
    return hand(ctx, at.x + (long * (least + 0.5)) / CELLS, at.y, u, down);
  }
  if (job.step === 'melt' && job.heat > 0.6) return;
  if (job.step === 'quench' && (job.on || job.heat > quenchAt(job.mix.metals) + 0.08)) return;
  hand(ctx, on.x + on.width / 2, on.y - 12 * u, u, down, true);
}

function resize() {
  w = innerWidth;
  h = innerHeight;
  scale = Math.min(fx.low ? 1 : 2, devicePixelRatio || 1);
  view.width = Math.round(w * scale);
  view.height = Math.round(h * scale);
  const tall = h > w;
  document.body.classList.toggle('tall', tall);
  const u = tall ? Math.min(w / 390, h / 780) : Math.min(w / 844, h / 390);
  document.documentElement.style.setProperty('--k', String(Math.min(1.7, Math.max(0.74, u))));
  stage = tall ? { x: 0, y: h * 0.06, w, h: h * 0.42 } : { x: 0, y: 0, w: w * 0.54, h: h * 0.93 };
  smithy.resize(w, h, scale);
  arena.resize(w, h, scale);
  const job = app.runner.state?.job;
  at = bench(w, h, hubCorner(), job?.kind ?? 'dao');
}

// ---------------------------------------------------------------- the hands

function touch(x: number) {
  const now = performance.now();
  const to = along(at, x) ?? -1;
  if (now - touched.at < TOUCH_MS || Math.abs(to - touched.x) < 6) return;
  touched = { x: to, at: now };
  app.act({ act: 'grind', x: to });
}

function hold(on: boolean) {
  if (held === on) return;
  held = on;
  if (waits()) stop(false);
  const step = app.runner.state?.job?.step;
  if (step && step !== 'edge') app.act({ act: 'hold', on });
}

/** Lets go of everything. */
function letGo() {
  if (press) smithy.hand = null;
  if (touched.x >= 0) app.act({ act: 'grind', x: -1 });
  touched = { x: -1, at: 0 };
  press = null;
  // Out of the bath is the end of that step: only the player's own hand does it.
  if (app.runner.state?.job?.step !== 'quench') hold(false);
}

view.addEventListener('pointerdown', (e) => {
  const job = app.runner.state?.job;
  if (!job || press || job.rest > 0 || app.runner.paused) return;
  press = { id: e.pointerId, since: performance.now(), x: e.clientX, y: e.clientY };
  view.setPointerCapture(e.pointerId);
  if (job.step === 'melt' || job.step === 'quench') hold(true);
  else if (job.step === 'edge') {
    smithy.hand = { x: e.clientX, y: e.clientY, arm: 0 };
    touch(e.clientX);
  }
});
view.addEventListener('pointermove', (e) => {
  const step = app.runner.state?.job?.step;
  if (press?.id === e.pointerId) {
    press.x = e.clientX;
    press.y = e.clientY;
  }
  if (step === 'edge' || (step === 'shape' && e.pointerType === 'mouse' && !press))
    smithy.hand = { x: e.clientX, y: e.clientY, arm: 0 };
});
const lift = (e: PointerEvent) => {
  if (press?.id !== e.pointerId) return;
  const job = app.runner.state?.job;
  const { since, x } = press;
  press = null;
  hold(false);
  if (job?.step === 'edge' && touched.x >= 0) {
    app.act({ act: 'grind', x: -1 });
    touched = { x: -1, at: 0 };
  }
  if (job?.step === 'shape' && !job.on && e.type === 'pointerup') {
    const spot = along(at, x);
    const arm = Math.min(1, (performance.now() - since) / 1000 / DRAW);
    if (spot !== null) app.act({ act: 'hit', x: spot, p: Math.round(arm * 100) });
  }
  if (job?.step === 'shape')
    smithy.hand = e.pointerType === 'mouse' ? { x, y: at.y, arm: 0 } : null;
};
view.addEventListener('pointerup', lift);
view.addEventListener('pointercancel', lift);

holdButton.addEventListener('pointerdown', (e) => {
  holdButton.setPointerCapture(e.pointerId);
  hold(true);
});
for (const kind of ['pointerup', 'pointercancel'] as const)
  holdButton.addEventListener(kind, () => hold(false));
for (const target of [view, holdButton])
  target.addEventListener('contextmenu', (e) => e.preventDefault());
doneButton.addEventListener('click', () => app.act({ act: 'done' }));
helperButton.addEventListener('click', () => app.act({ act: 'helper' }));
fastButton.addEventListener('click', () => {
  arena.speed = arena.speed === 1 ? 2 : 1;
  fastButton.setAttribute('aria-pressed', String(arena.speed === 2));
});
byId('skip').addEventListener('click', () => arena.skip());
byId('resume').addEventListener('click', () => app.pause(false));

window.addEventListener('keydown', (e) => {
  if (e.repeat) {
    if (e.code === 'Space') e.preventDefault();
    return;
  }
  if (e.code === 'Space' && phase === 'work' && (!app.runner.paused || waits())) {
    e.preventDefault();
    hold(true);
  }
  if (e.key === 'Escape') {
    if (phase === 'home' && pages.open) {
      pages.open = null;
      mixing = null;
      if (app.runner.state) pages.draw(app.runner.state);
    } else if (phase === 'work' && !stopped) app.pause(!app.runner.paused);
    else if (phase === 'fight') arena.skip();
  }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') hold(false);
});
window.addEventListener('blur', letGo);
window.addEventListener('resize', () => {
  resize();
  const state = app.runner.state;
  if (state && phase === 'made') phase = null;
});

// ---------------------------------------------------------------- what happens

function stamp(mark: number) {
  stampEl.textContent = markWord(mark);
  stampEl.dataset.tone = mark >= 0.85 ? 'good' : mark >= 0.7 ? 'fair' : 'poor';
  stampEl.hidden = true;
  void stampEl.offsetWidth;
  stampEl.hidden = false;
}

function happen(event: Event) {
  const state = app.runner.state;
  if (!state) return;
  const { u } = at;
  switch (event.kind) {
    case 'buy':
      sounds.play('buy', { gain: 0.8 });
      return pages.draw(state);
    case 'tool':
      lesson?.read.add('tool');
      sounds.play('tool');
      return pages.draw(state);
    case 'no':
      return sounds.play('no');
    case 'begin':
      return;
    case 'hit': {
      blow = event.p;
      const x = at.x + (event.x / 1000) * at.long;
      const power = event.p / 100;
      smithy.hit(x, at.y, power, event.soft);
      if (event.cold) {
        sounds.play('cold');
        fx.sparks(x, at.y, 6, 260 * u, -Math.PI / 2, 1.3, [220, 226, 240], 1.6 * u);
        fx.text(x, at.y - 64 * u, 'Nguội rồi!', 22 * u, [190, 214, 240]);
        return;
      }
      sounds.play('hammer', { gain: 0.45 + power * 0.55, rate: 0.92 + event.soft * 0.12 });
      const colour = glow(state.job?.heat ?? 0.8);
      const n = 6 + power * event.soft * 26;
      fx.sparks(x, at.y + 6 * u, n, (300 + power * 380) * u, -Math.PI / 2, 1.45, colour, 2 * u);
      fx.ring(x, at.y, 14 * u, (150 + power * 200) * u, [255, 236, 190], 0.24);
      if (event.over) fx.text(x, at.y - 64 * u, 'Quá tay!', 22 * u, [255, 150, 110]);
      return;
    }
    case 'hold': {
      const step = state.job?.step;
      if (step === 'shape' && event.on) sounds.play('coals');
      else if (step === 'quench' && event.on) {
        sounds.play('quench');
        const y = at.y + 44 * u;
        for (let i = 0; i < 12; i++)
          fx.puff(at.x + Math.random() * at.long, y, 1, 34 * u, [230, 236, 244], 0.5, 170 * u);
      } else if (!event.on && step !== 'melt' && step !== 'shape') sounds.play('out');
      return;
    }
    case 'burn':
      sounds.play('burn');
      fx.text(w / 2, at.y - 78 * u, 'Cháy!', 28 * u, [255, 120, 70]);
      for (let i = 0; i < 8; i++)
        fx.puff(at.x + Math.random() * at.long, at.y, 1, 26 * u, [90, 70, 72], 0.5, 90 * u);
      return;
    case 'mark':
      blow = -1;
      held = false;
      press = null;
      smithy.hand = null;
      touched = { x: -1, at: 0 };
      stamp(event.mark);
      sounds.play('mark', { gain: 1, rate: 0.85 + event.mark * 0.3 });
      if (event.mark >= 0.95)
        fx.sparks(w / 2, at.y, 40, 520 * u, -Math.PI / 2, Math.PI, [255, 220, 130], 2.2 * u);
      return;
    case 'made':
      fresh = event.alloys;
      sounds.play(fresh.length ? 'found' : 'ready');
      return;
    case 'fight':
      fightOver = false;
      return sounds.play('growl', { delay: 250 });
    case 'home':
      lesson?.read.add('onward');
      pages.open = mixing;
      if (mixing) pages.settle(state);
      return;
  }
}

/** What the arena shows, as it shows it. */
function tell(what: Blow | 'fall' | 'done') {
  const won = app.runner.state?.fight?.won;
  if (what === 'done') fightOver = true;
  else if (what === 'fall') {
    sounds.play('fall');
    sounds.play(won ? 'win' : 'lose', { delay: 350 });
    if (won) sounds.play('cheer', { delay: 500, gain: 0.7 });
  } else if (what.kind === 'snap') sounds.play('snap');
  else if (what.kind === 'miss') sounds.play('miss');
  else if (what.by === 'beast') sounds.play('hurt');
  else sounds.play(what.kind === 'soak' ? 'soak' : 'strike');
}

// ---------------------------------------------------------------- start

resize();
const ready = Promise.all([
  pictures.load(),
  document.fonts.load('700 16px Rowdies', 'Lò Rèn'),
  document.fonts.load('400 16px Rowdies', 'Lò Rèn'),
  document.fonts.load('500 16px Signika', 'Nặng'),
  document.fonts.load('700 16px Signika', 'Nặng'),
]);
if (params.has('splash'))
  void Promise.all([ready, import('./splash.js')]).then(([, it]) => it.stage(pictures));
else void ready.finally(() => app.start());

declare global {
  interface Window {
    loRen: {
      state(): State | null;
      /** Plays the open step out with a steady hand, `ticks` at most; for pictures and browser tests. */
      work(ticks?: number): void;
      /** Puts a mix on the bench. */
      mix(mix: Partial<Mix>): void;
      /** Where a thousandth of the metal's length is in the window. */
      spot(x: number): { x: number; y: number };
    };
  }
}
let robot = 0;
window.loRen = {
  state: () => app.runner.state,
  work(ticks = Number.POSITIVE_INFINITY) {
    const until = performance.now() + (ticks / TICK_RATE) * 1000;
    const { step } = app.runner.state?.job ?? {};
    window.clearInterval(robot);
    robot = window.setInterval(() => {
      const job = app.runner.state?.job;
      if (!job || job.step !== step || performance.now() > until)
        return window.clearInterval(robot);
      const input = work(job);
      if (input) app.act(input);
    }, 1000 / TICK_RATE);
  },
  mix(mix) {
    Object.assign(pages.mix, mix);
    if (app.runner.state) pages.draw(app.runner.state);
  },
  spot: (x) => ({ x: at.x + (x / 1000) * at.long, y: at.y }),
};
