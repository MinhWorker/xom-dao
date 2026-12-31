/**
 * Phá Đám Cưới Chuột's client. `createSoloApp` runs the rules and talks to the Hub, `View` draws their state; this
 * file takes drags, taps and keys, and keeps the seals, the fruit basket and the end of a level in step.
 */
import { boxAround, createGuide } from '@xomdao/bridge';
import { createSoloApp } from '@xomdao/solo/client';
import { ALL, type Event, PLACES, PULL, SEALS, SLING, type State } from '../server/game/model.js';
import { FRUITS, type Fruit, pieceOf } from '../server/game/pieces.js';
import {
  begin,
  canTrick,
  countSeals,
  levelAt,
  newRun,
  nextOf,
  ratsLeft,
} from '../server/game/rules.js';
import { SlingGame } from '../server/game/SlingGame.js';
import { drawLength, nudge, type Pull, pullBy, settle, spotAfter } from './aim.js';
import { el, icon, SEAL_LIST, seal, seals } from './dom.js';
import { sheet } from './ink.js';
import { buildRoad } from './road.js';
import { hear, sounds } from './sound.js';
import { View } from './view.js';
import { FRUIT_PRINTS } from './wares.js';
import { cheer, jeer, TRICKS } from './words.js';

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = byId<HTMLCanvasElement>('view');
const listButton = byId<HTMLButtonElement>('list');
const againButton = byId<HTMLButtonElement>('again');
const hintButton = byId<HTMLButtonElement>('hint');
const goalsEl = byId('goals');
const basketEl = byId('basket');
const tapEl = byId('tap');
const endEl = byId('end');
const roadEl = byId('road');

const params = new URLSearchParams(location.search);
const view = new View(canvas);

/** `?demo&level=<1-40>&solved=<n>`: that level at once, with every level (or the first `n`) solved. */
class Demo extends SlingGame {
  override start() {
    const run = newRun();
    const level = Number(params.get('level')) - 1;
    const solved = params.get('solved');
    if (!ALL[level]) return run;
    const some = [7, 3, 7, 5, 7, 1, 7];
    run.seals = run.seals.map((_, i) =>
      solved === null ? 1 : i < Number(solved) ? (some[i % some.length] as number) : 0,
    );
    run.seals[level] = 0;
    begin(run, level);
    return run;
  }
}

/** What this try has just earned; `null` when the level was over before. */
let earned: { seals: number; before: number } | null = null;
let hinting = false;
let endAt = 0;

const app = createSoloApp({
  game: params.has('demo') ? new Demo() : new SlingGame(),
  demoOptions: undefined,
  onRun(state) {
    roadEl.hidden = true;
    lay(state, true);
  },
  onEvent: happen,
  onFrame(state, dt, alpha) {
    if (!state || !roadEl.hidden) return;
    steer(dt);
    view.draw(state, dt, alpha);
    prompt(state);
    if ((state.phase === 'won' || state.phase === 'lost') && endEl.hidden) {
      endAt -= dt;
      if (endAt <= 0) showEnd(state);
    }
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
function lay(state: State, fresh: boolean) {
  const { place = 0 } = ALL[state.level] ?? {};
  earned = null;
  hinting = false;
  endAt = 0;
  drop();
  endEl.hidden = true;
  view.load(levelAt(state.level), place, state, fresh && state.shot === 0);
  refresh(state);
  if (state.level === 0 && !state.seals[0]) point(state);
}

const parOf = (state: State) => ALL[state.level]?.par ?? 1;

function refresh(state: State) {
  const { index = 0 } = ALL[state.level] ?? {};
  const { fruits } = levelAt(state.level);
  listButton.replaceChildren(icon('list'), el('b', {}, String(index + 1)));
  againButton.disabled = !state.shot;
  const over = state.phase === 'won' || state.phase === 'lost';
  hintButton.hidden = over || (state.lost[state.level] ?? 0) < 2;
  hintButton.disabled = state.phase !== 'aim' || !ALL[state.level]?.way[state.shot];
  document.body.classList.toggle('over', over);

  const had = state.seals[state.level] ?? 0;
  const rats = ratsLeft(state);
  const par = parOf(state);
  const lines: Record<(typeof SEAL_LIST)[number], [now: boolean, lostNow: boolean, text: string]> =
    {
      rats: [rats === 0, false, rats ? `Còn ${rats} chuột` : 'Hết chuột'],
      thrift: [state.phase === 'won' && state.shot <= par, state.shot > par, `Trong ${par} trái`],
      jar: [state.jar, false, 'Vỡ hũ vàng'],
    };
  goalsEl.replaceChildren(
    ...SEAL_LIST.map((face) => {
      const [now, gone, text] = lines[face];
      const row = el(
        'li',
        { class: gone ? 'gone' : now ? 'now' : '' },
        seal(face, now || (had & SEALS[face]) !== 0),
        text,
      );
      return row;
    }),
  );

  basketEl.replaceChildren(
    ...fruits
      .slice(state.shot)
      .map((fruit, i) =>
        el(
          'span',
          { class: i ? 'fruit' : 'fruit next' },
          picture(fruit),
          !i && el('b', {}, FRUITS[fruit].name),
          !i && el('small', {}, TRICKS[fruit]),
        ),
      ),
  );
}

const pictures = new Map<Fruit, string>();
/** A fruit as a picture for the basket. */
function picture(fruit: Fruit) {
  let src = pictures.get(fruit);
  if (!src) {
    const side = 108;
    const [canvas, pen] = sheet(side, side);
    pen.translate(side / 2, side * 0.56);
    const k = side / (fruit === 'sau' || fruit === 'mit' ? 1.36 : fruit === 'ot' ? 1.44 : 1.14);
    pen.scale(k, k);
    FRUIT_PRINTS[fruit]?.(pen);
    src = canvas.toDataURL();
    pictures.set(fruit, src);
  }
  const img = document.createElement('img');
  img.src = src;
  img.alt = FRUITS[fruit].name;
  return img;
}

function happen(event: Event) {
  const { state } = app.runner;
  if (!state) return;
  if (event.kind === 'open') {
    roadEl.hidden = true;
    lay(state, true);
    sounds.play('page');
    return;
  }
  if (event.kind === 'again') {
    earned = null;
    drop();
    endEl.hidden = true;
    view.restart();
    if (hinting) point(state);
    sounds.play('page');
    refresh(state);
    return;
  }
  view.happen(event, state);
  hear(event, (x) => (view.at(x, 0).x / innerWidth) * 1.4 - 0.7);
  if (event.kind === 'won') {
    earned = { seals: event.seals, before: event.before };
    endAt = 0.7;
    hinting = false;
  } else if (event.kind === 'lost') endAt = 0.5;
  else if (event.kind === 'ready' && hinting) point(state);
  if (event.kind === 'hit') return;
  if (event.kind === 'gone' && pieceOf(event.what).what !== 'rat' && event.what !== 'g') return;
  refresh(state);
}

/** The word by a fruit whose trick is new here, or that the hint wants set off. */
function prompt(state: State) {
  const { live } = state;
  const body =
    live && live.since < 0 && canTrick(state) && state.bodies.find((b) => b.id === live.id);
  const first =
    body &&
    ALL.findIndex(({ written }) =>
      written.split('/')[0]?.includes(FRUITS[body.kind as Fruit]?.letter),
    ) === state.level;
  const show = !!body && body.x > 4 && (hinting || (first && !state.seals[state.level]));
  tapEl.hidden = !show;
  if (!show || !body) return;
  const { x, y } = view.at(body.x, body.y);
  tapEl.style.transform = `translate(${x}px, ${y}px) translate(-50%, -190%)`;
}

function showEnd(state: State) {
  const won = state.phase === 'won';
  const next = nextOf(state.seals, state.level);
  const { place = 0 } = ALL[state.level] ?? {};
  const bits = earned?.seals ?? state.seals[state.level] ?? 0;
  const all = ALL.every((l, i) => l.place !== place || state.seals[i]);
  const first = earned?.before === 0;
  const again = el(
    'button',
    { class: won ? 'slip' : 'slip main', onclick: () => app.act({ act: 'again' }) },
    won ? 'Chơi lại' : 'Thử lại',
  );
  if (won) {
    const title =
      first && next < 0
        ? 'Hết sạch đám cưới chuột'
        : first && all
          ? `Dẹp xong ${PLACES[place]?.name}`
          : cheer(countSeals(bits));
    endEl.replaceChildren(
      el('h2', {}, title),
      seals(bits),
      el('p', {}, `${state.shot} trái, dấu tiết kiệm cần ${parOf(state)}`),
      el(
        'div',
        { class: 'row' },
        again,
        next >= 0
          ? el(
              'button',
              { class: 'slip main', onclick: () => app.act({ act: 'open', level: next }) },
              'Màn tiếp theo',
            )
          : el('button', { class: 'slip main', onclick: openRoad }, 'Xem các màn'),
      ),
    );
  } else {
    const lost = state.lost[state.level] ?? 0;
    endEl.replaceChildren(
      el('h2', {}, jeer(ratsLeft(state))),
      el(
        'div',
        { class: 'row' },
        lost >= 2 &&
          el(
            'button',
            {
              class: 'slip',
              onclick: () => {
                hinting = true;
                app.act({ act: 'again' });
              },
            },
            'Gợi ý',
          ),
        again,
      ),
    );
  }
  endEl.classList.toggle('still', won && earned === null);
  endEl.hidden = false;
  if (!won || !earned) return;
  let k = 0;
  SEAL_LIST.forEach((face) => {
    if (bits & SEALS[face]) sounds.play('stamp', { delay: 240 + 230 * k, rate: 1 + k++ * 0.07 });
  });
}

function openRoad() {
  const { state } = app.runner;
  if (!state) return;
  drop();
  roadEl.replaceChildren(
    ...buildRoad(state, {
      open: (level) => {
        if (level === state.level && state.phase === 'aim' && !state.shot) closeRoad();
        else if (level === state.level) app.act({ act: 'again' });
        else app.act({ act: 'open', level });
        roadEl.hidden = true;
      },
      back: closeRoad,
    }),
  );
  roadEl.hidden = false;
  roadEl.querySelector('.now')?.scrollIntoView({ block: 'center' });
}
function closeRoad() {
  roadEl.hidden = true;
  view.redraw();
}

/** Shows the shot that is known to work from here. */
function point(state: State) {
  const shot = ALL[state.level]?.way[state.shot];
  if (!shot) {
    view.hint = null;
    return;
  }
  const [x, y, trick] = shot;
  const { wind } = levelAt(state.level);
  view.hint = {
    pull: { x: x / 100, y: y / 100 },
    tap: trick ? spotAfter({ x, y }, trick, wind) : null,
  };
  view.redraw();
}

/** The pull in hand (cm), by a finger or by keys. */
let pull: Pull | null = null;
let finger: { id: number; x: number; y: number } | null = null;

function hold(to: Pull | null) {
  const before = pull ? Math.hypot(pull.x, pull.y) : 0;
  pull = to;
  view.pull = to && { x: to.x / 100, y: to.y / 100 };
  view.redraw();
  const now = to ? Math.hypot(to.x, to.y) : 0;
  if (Math.floor(now / 22) > Math.floor(before / 22))
    sounds.play('stretch', { rate: 0.85 + now / 260, gain: 0.5 });
}
function drop() {
  finger = null;
  hold(null);
}

function shoot() {
  const hint = view.hint && {
    x: Math.round(view.hint.pull.x * 100),
    y: Math.round(view.hint.pull.y * 100),
  };
  const made = pull && settle(pull, hint);
  drop();
  if (!made || Math.hypot(made.x, made.y) < PULL.least) return;
  view.release({ x: made.x / 100, y: made.y / 100 });
  app.act({ act: 'shoot', ...made });
}

/** A tap while something flies sets off its trick; `false` when there is none. */
function trick(): boolean {
  const { state } = app.runner;
  if (state?.phase !== 'fly') return false;
  if (canTrick(state)) app.act({ act: 'trick' });
  return true;
}

canvas.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || event.button > 0) return;
  const { state } = app.runner;
  if (!state || trick() || state.phase !== 'aim') return;
  finger = { id: event.pointerId, x: event.clientX, y: event.clientY };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', (event) => {
  if (event.pointerId !== finger?.id) return;
  const length = drawLength(innerWidth, innerHeight, view.metre);
  hold(pullBy(event.clientX - finger.x, event.clientY - finger.y, length));
});
canvas.addEventListener('pointerup', (event) => {
  if (event.pointerId === finger?.id) shoot();
});
canvas.addEventListener('pointercancel', drop);
addEventListener('contextmenu', (event) => event.preventDefault());
addEventListener('blur', () => {
  keys.clear();
  drop();
});

listButton.addEventListener('click', openRoad);
againButton.append(icon('again'));
againButton.addEventListener('click', () => app.act({ act: 'again' }));
hintButton.append(icon('hint'), 'Gợi ý');
hintButton.addEventListener('click', () => {
  const { state } = app.runner;
  if (!state) return;
  hinting = true;
  point(state);
});

/** The arrow keys that are down. */
const keys = new Set<string>();
const ARROWS: Record<string, string> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
};
/** Up and down turn the shot, left and right pull and let out. */
function steer(dt: number) {
  if (!keys.size || app.runner.state?.phase !== 'aim') return;
  const turn = (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0);
  const more = (keys.has('left') ? 1 : 0) - (keys.has('right') ? 1 : 0);
  aimed = {
    turn: aimed.turn + turn * dt * 38,
    more: aimed.more + more * dt * 75,
  };
  const [byTurn, byMore] = [Math.trunc(aimed.turn * 2) / 2, Math.trunc(aimed.more)];
  if (!byTurn && !byMore) return;
  aimed = { turn: aimed.turn - byTurn, more: aimed.more - byMore };
  hold(nudge(pull ?? { x: -PULL.most, y: -30 }, -byTurn, byMore));
}
let aimed = { turn: 0, more: 0 };

addEventListener('keydown', (event) => {
  const { state } = app.runner;
  if (!state || event.ctrlKey || event.metaKey || event.altKey) return;
  if (!roadEl.hidden) {
    if (event.code === 'Escape') closeRoad();
    return;
  }
  const arrow = ARROWS[event.code];
  if (arrow) {
    if (!event.repeat && state.phase === 'aim') {
      if (!pull) hold({ x: -PULL.most + 5, y: -32 });
      keys.add(arrow);
    }
  } else if (event.repeat) return;
  else if (event.code === 'Space' || event.code === 'Enter') {
    if (document.activeElement instanceof HTMLButtonElement) return;
    if (!trick() && pull) shoot();
  } else if (event.code === 'KeyR') app.act({ act: 'again' });
  else if (event.code === 'Escape') {
    if (pull) drop();
    else openRoad();
  } else return;
  event.preventDefault();
});
addEventListener('keyup', (event) => {
  const arrow = ARROWS[event.code];
  if (arrow) keys.delete(arrow);
});

const resize = () => view.resize(innerWidth, innerHeight);

async function open() {
  await Promise.all([
    document.fonts.load('24px "Alfa Slab One"', 'Đồng lúa ối'),
    document.fonts.load('700 16px Podkova', 'Vỡ hũ vàng'),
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
    /** For the browser tests: how the run stands, a shot that works from here and a way to make it, and where things are. */
    phaDam: {
      state(): State | null;
      way(): readonly (readonly [number, number, number])[];
      shoot(x: number, y: number): void;
      at(x: number, y: number): { x: number; y: number };
      length(): number;
    };
  }
}
window.phaDam = {
  state: () => app.runner.state,
  way: () => ALL[app.runner.state?.level ?? 0]?.way ?? [],
  shoot: (x, y) => {
    hold({ x, y });
    view.hint = null;
    shoot();
  },
  at: (x, y) => view.at(x, y),
  length: () => drawLength(innerWidth, innerHeight, view.metre),
};

const aiming = () => {
  const { state } = app.runner;
  return state?.phase === 'aim' && roadEl.hidden && view.home;
};
createGuide({
  id: 'pha-dam',
  known: () => !!app.runner.state?.seals.some(Boolean),
  steps: [
    {
      text: 'Kéo ngược hướng muốn bắn rồi thả tay.',
      at: () => {
        const [x, y] = ALL[0]?.way[0] ?? [-PULL.most, 0];
        const px = drawLength(innerWidth, innerHeight, view.metre) / PULL.most;
        const sling = view.at(SLING.x, SLING.y);
        // The drag may start anywhere: on a narrow screen further in, so that it ends in the window.
        const from = { ...sling, x: Math.max(sling.x, 40 - x * px) };
        return [boxAround(from, 64), boxAround({ x: from.x + x * px, y: from.y - y * px }, 56)];
      },
      hand: 'drag',
      when: () => aiming() && app.runner.state?.level === 0 && !app.runner.state.shot,
      done: () => (app.runner.state?.shot ?? 0) > 0,
    },
    {
      text: 'Đuổi hết chuột là thắng màn. Bắn ít trái và làm vỡ hũ vàng thì được thêm dấu.',
      at: '#goals',
      when: aiming,
    },
    {
      text: 'Có trái ra được chiêu: đang bay thì chạm một cái.',
      at: '#tap',
      open: true,
      hand: false,
      done: () => !!app.runner.state?.live?.spent,
    },
  ],
});
