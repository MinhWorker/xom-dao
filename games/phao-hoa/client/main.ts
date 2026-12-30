/**
 * Lò Pháo Hoa's client. `createSoloApp` runs the rules and talks to the Hub; `Show` draws the sky; this
 * file aims, keeps the words over the sky in step with the night, and opens the workshop after it.
 */
import { boxAround, createGuide } from '@xomdao/bridge';
import { createSoloApp } from '@xomdao/solo/client';
import { MIXES } from '../server/game/content.js';
import { FireworkGame } from '../server/game/FireworkGame.js';
import { type Event, type State, TICK_RATE } from '../server/game/model.js';
import { decide, aim as thickest } from '../server/game/player.js';
import { isEve, mostLights } from '../server/game/rules.js';
import { breakAfter, goalOf, hasDrones, LINGER, level, skySize } from '../server/game/tuning.js';
import { el, money } from './dom.js';
import { icon } from './icons.js';
import { toScreen, toSky } from './layout.js';
import { DRAWN, Show, windowTall } from './show.js';
import { sounds } from './sound.js';
import { stage } from './splash.js';
import { nightName, placeName, Workshop } from './workshop.js';

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = byId<HTMLCanvasElement>('view');
const aimEl = byId('aim');
const chainEl = byId('chain');
const countEl = byId('count');
const earnedEl = byId('earned');
const eveEl = byId('eve');
const clockEl = byId('clock');
const barEl = byId('bar');
const goalEl = byId('goal');
const bossEl = byId('boss');
const bloodEl = byId('blood');
const knockedEl = byId('knocked');
const lightsEl = byId('lights');
const endEl = byId('end');
const pauseEl = byId('pause');

const params = new URLSearchParams(location.search);
const show = new Show(canvas);
show.partner = (kind, mix) => {
  const [a = -1, b = -1] = MIXES[mix]?.of ?? [];
  return a === kind ? b : a;
};

/** How long the last embers hang before the workshop opens (ms). */
const EMBERS = 1100;
/** The words for long chains. */
const PRAISE: readonly [number, string][] = [
  [10, 'Đẹp!'],
  [25, 'Rực rỡ!'],
  [50, 'Sáng cả xóm!'],
  [100, 'Rung cả trời!'],
  [200, 'Nức lòng!'],
  [400, 'Vang bốn bể!'],
  [800, 'Để đời!'],
];

let opening = 0;
let bump = 0;
let written = '';
let sinceAuto = 0;
/** Fire of the last salute, for show only, until this long from now (s). */
let salute = 0;
/** The drones are drawing in the sky. */
let drawn = false;

const app = createSoloApp({
  game: new FireworkGame(),
  demoOptions: undefined,
  onRun(state) {
    if (params.has('demo')) prepare(state);
    window.clearTimeout(opening);
    show.clear();
    salute = 0;
    resize();
    if (state.phase === 'ready' && state.tall !== windowTall()) night();
    if (state.phase === 'shop' || state.phase === 'pick') workshop.show(state, true);
    else workshop.close();
    dress(state);
  },
  onEvent: happen,
  onFrame(state, dt, alpha) {
    if (!state) return;
    if (params.has('auto')) autoplay(state, dt);
    if (workshop.open) return;
    show.draw(state, app.runner.paused ? 0 : dt, alpha);
    if (!app.runner.paused) after(dt);
    write(state, dt);
  },
  onOver() {
    app.finish();
  },
  onPause(paused) {
    // Between nights and before the shot nothing is lost by going on at once, but the dragon eats.
    const state = app.runner.state;
    if (paused && state?.phase !== 'fire' && !state?.dragon) {
      app.runner.paused = false;
      return;
    }
    pauseEl.hidden = !paused;
  },
  onSettings(settings) {
    sounds.apply(settings);
    show.setGraphics(settings.graphics === 'low' || params.has('low'));
  },
  onHidden: (hidden) => sounds.setHidden(hidden),
});

const workshop = new Workshop(byId('workshop'), {
  buy: (id) => app.act({ act: 'buy', id }),
  pick: (id) => app.act({ act: 'pick', id }),
  night,
});

function night() {
  app.act({ act: 'night', tall: windowTall() });
}

/** `?demo&place=<n>&night=<n>&rich` starts there; `rich` buys much of the workshop. */
function prepare(state: State) {
  if (!['place', 'night', 'rich', 'cash', 'slain'].some((key) => params.has(key))) return;
  const game = new FireworkGame();
  state.place = Number(params.get('place') ?? 0);
  state.night = Number(params.get('night') ?? 0);
  state.phase = 'shop';
  state.cash = params.has('rich') ? 1e9 : Number(params.get('cash') ?? 0);
  state.slain = Number(params.get('slain') ?? 0);
  state.parts = Number(params.get('parts') ?? 0);
  if (params.has('rich')) {
    const all = Number(params.get('rich')) || 70;
    for (let i = 0; i < all; i++)
      game.step(
        state,
        decide(state).filter(({ act }) => act === 'buy'),
        () => {},
      );
  }
  if (!params.has('shop')) game.step(state, [{ act: 'night', tall: windowTall() }], () => {});
}

function resize() {
  const state = app.runner.state;
  const tall = state && state.phase !== 'shop' ? state.tall : windowTall();
  show.resize(state, skySize(state?.place ?? 0, tall));
  document.body.classList.toggle('tall', windowTall());
}

/** On the very first night a ring beats where the shells hang thickest: tap there. */
function cue(state: State) {
  const on = state.booms === 0 && state.year === 1 && state.phase === 'ready';
  aimEl.classList.toggle('cue', on);
  const spot = on && window.phaoHoa.best();
  if (!spot) return;
  aimEl.style.setProperty('--r', `${165 * show.layout.scale}px`);
  aimEl.style.transform = `translate(${spot.x}px, ${spot.y}px)`;
  aimEl.hidden = false;
}

/** Writes what stays the same all night. */
function dress(state: State) {
  byId('night').textContent = nightName(state.night);
  byId('where').textContent = placeName(state.place);
  eveEl.hidden = !isEve(state);
  drawn = false;
  byId('dragon').textContent = `Rồng đời ${state.slain + 1}`;
  goalEl.textContent = String(goalOf(state.place));
  chainEl.hidden = true;
  written = '';
  cue(state);
}

function write(state: State, dt: number) {
  const eve = isEve(state);
  const lit = state.phase === 'fire';
  bump *= Math.exp(-dt * 9);
  if (state.chain > 0 || (lit && state.count > 0)) {
    chainEl.hidden = false;
    chainEl.style.setProperty('--bump', bump.toFixed(3));
    chainEl.classList.toggle('broken', state.chain === 0);
  } else if (state.phase === 'ready') chainEl.hidden = true;
  const left = Math.ceil(state.clock / TICK_RATE);
  const waiting =
    lit && state.lights > 0 && state.quiet > breakAfter(state) && !(eve && state.clock > 0);
  const now = [
    state.chain,
    state.earned,
    state.lights,
    left,
    state.count,
    waiting,
    state.phase,
  ].join();
  bossEl.hidden = !state.dragon;
  if (state.dragon) {
    const { down, need } = state.dragon;
    bloodEl.style.width = `${Math.max(0, 1 - down / need) * 100}%`;
    knockedEl.textContent = `${Math.max(0, need - down)}/${need}`;
  }
  if (waiting) endEl.style.setProperty('--left', String(1 - state.quiet / LINGER));
  if (now === written) return;
  written = now;
  if (state.chain > 0) countEl.textContent = String(state.chain);
  earnedEl.textContent = `+${money(state.earned)}`;
  endEl.hidden = !waiting;
  if (eve) {
    clockEl.textContent = left > 0 ? `23:59:${String(60 - left).padStart(2, '0')}` : '00:00:00';
    const goal = goalOf(state.place);
    const count = state.clock > 0 ? state.count : (state.last?.booms ?? state.count);
    barEl.style.width = `${Math.min(100, (count / goal) * 100)}%`;
    goalEl.textContent = `${count}/${goal}`;
    eveEl.classList.toggle('met', count >= goal);
    eveEl.classList.toggle('soon', left > 0 && left <= 10);
  }
  const most = Math.max(mostLights(state), state.lights);
  if (lightsEl.childElementCount !== most)
    lightsEl.replaceChildren(...Array.from({ length: most }, () => icon('moi')));
  [...lightsEl.children].forEach((match, i) => {
    match.classList.toggle('used', i >= state.lights);
  });
}

function shout(text: string, look = '') {
  const word = el('span', { class: look }, text);
  byId('shout').replaceChildren(word);
  word.addEventListener('animationend', () => word.remove());
}

/** The steps the notes of a chain climb: a pentatonic scale over two octaves and a half. */
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
const climb = (chain: number) => {
  const last = SCALE.length - 1;
  // At the top it goes on up and down the upper steps.
  const i = chain <= last ? chain : last - Math.abs((chain % 12) - 6);
  return 2 ** ((SCALE[i] ?? 0) / 12);
};
let ticked = 0;

/** Whistles closer than this (ms) would be one long screech. */
const WHISTLE_MS = 700;
let whistled = -WHISTLE_MS;

function happen(event: Event) {
  const state = app.runner.state;
  if (!state) return;
  show.happen(event);
  const { layout } = show;
  const pan =
    'x' in event ? Math.max(-0.8, Math.min(0.8, (event.x / layout.sky.w) * 1.6 - 0.8)) : 0;
  const near = 0.92 + Math.random() * 0.16;
  switch (event.kind) {
    case 'night':
      window.clearTimeout(opening);
      show.clear();
      workshop.close();
      resize();
      dress(state);
      if (state.dragon) {
        shout('Rồng tới!', 'fierce');
        sounds.play('roar', { delay: 200 });
      }
      break;
    case 'shot':
      sounds.play(event.main ? 'launch' : 'light', { pan, rate: near });
      break;
    case 'burst': {
      bump = Math.min(1, bump + 0.5);
      // One loud bang among many: the rest would only be noise.
      const crowd = Math.max(0.35, 1 - event.chain / 160);
      if (event.k === 4 || event.mix >= 0) sounds.play('boom', { pan, rate: near, gain: 0.9 });
      else if (event.k === 1) sounds.play('willow', { pan, rate: near, gain: 0.7 * crowd });
      else if (event.k === 3) sounds.play('crackler', { pan, rate: near, gain: crowd });
      else sounds.play('burst', { pan, rate: near, gain: 0.6 * crowd });
      if (event.k === 1) sounds.play('crackle', { pan, rate: near, gain: 0.35, delay: 380 });
      if (event.k === 2 && performance.now() - whistled > WHISTLE_MS) {
        whistled = performance.now();
        sounds.play('whistle', { pan, rate: near, gain: 0.4 * crowd });
      }
      sounds.play('note', { pan: pan * 0.5, rate: climb(event.chain - 1), gain: 0.5 });
      const praise = PRAISE.find(([n]) => n === event.chain);
      if (praise) {
        shout(praise[1]);
        sounds.play('cheer', { gain: Math.min(1, 0.45 + event.chain / 200) });
      }
      break;
    }
    case 'dried':
      sounds.play('dry', { pan, rate: near, gain: 0.4 });
      break;
    case 'found':
      shout(MIXES[event.mix]?.name ?? '', 'blend');
      sounds.play('found');
      break;
    case 'light':
      sounds.play('tick', { rate: 1.5, gain: 0.5 });
      break;
    case 'broke':
      if (event.chain >= 5) sounds.play('sigh', { gain: 0.5 });
      break;
    case 'swept':
      shout('Sạch trời!', 'gold');
      sounds.play('cheer');
      if (level(state, 'hinh') > 0) {
        drawn = true;
        show.draws(state.place);
        sounds.play('found', { delay: 500, rate: 0.75 });
      }
      break;
    case 'ate':
      sounds.play('gulp', { pan, rate: near, gain: 0.6 });
      break;
    case 'spit':
      sounds.play('splash', { pan, rate: near, gain: 0.5 });
      break;
    case 'carry':
      sounds.play('light', { pan, rate: near * 1.3, gain: 0.3 });
      break;
    case 'down':
      sounds.play('zap', { pan, rate: near, gain: 0.7 });
      break;
    case 'beaten':
      shout('Hạ rồng!', 'gold long');
      sounds.play('roar', { rate: 0.72 });
      sounds.play('cheer', { delay: 300 });
      break;
    case 'slain':
      sounds.play('gong');
      sounds.play('found', { delay: 200 });
      break;
    case 'midnight':
      shout('Chúc mừng năm mới', 'gold long');
      sounds.play('gong');
      sounds.play('finale', { gain: 0.8, delay: 250 });
      sounds.play('cheer', { delay: 300 });
      salute = 4;
      break;
    case 'over':
      endEl.hidden = true;
      window.clearTimeout(opening);
      opening = window.setTimeout(
        () => {
          const now = app.runner.state;
          if (now && (now.phase === 'shop' || now.phase === 'pick')) workshop.show(now, true);
        },
        params.has('fast') ? 100 : drawn ? DRAWN * 1000 : salute > 0 ? 2600 : EMBERS,
      );
      break;
    case 'bought':
      workshop.show(state);
      for (const node of document.querySelectorAll(`#workshop [data-id="${event.id}"]`))
        node.classList.add('bought');
      sounds.play('buy', { rate: 0.95 + level(state, event.id) * 0.03 });
      break;
    case 'picked':
      workshop.show(state, true);
      sounds.play('found');
      break;
    case 'no':
      workshop.refuse();
      sounds.play('no');
      break;
  }
}

/** The clock's last seconds, and the salute that fills the sky once the year has turned. */
function after(dt: number) {
  const state = app.runner.state;
  if (!state) return;
  const left = Math.ceil(state.clock / TICK_RATE);
  if (isEve(state) && state.phase === 'fire' && left > 0 && left <= 10 && left !== ticked)
    sounds.play('tick', { rate: left <= 3 ? 1.25 : 1 });
  ticked = left;
  if (salute <= 0) return;
  salute -= dt;
  if (Math.random() > dt * 9) return;
  const { w, h } = show.layout.sky;
  const k = Math.floor(Math.random() * 5);
  const a = Math.random() * 6.3;
  show.spray({
    ...{ x: w * (0.08 + Math.random() * 0.84), y: h * (0.08 + Math.random() * 0.6) },
    ...{ life: 40, n: 20, dx: Math.cos(a) * 1024, dy: Math.sin(a) * 1024, arc: 0 },
    ...{ far: h * (0.2 + Math.random() * 0.2), fall: h * 0.16, pop: 0, k },
  });
  if (Math.random() < 0.6) sounds.play(Math.random() < 0.3 ? 'boom' : 'burst', { gain: 0.5 });
}

let finger: number | null = null;
const canShoot = (state: State) =>
  state.phase === 'ready' ||
  (state.phase === 'fire' && state.lights > 0 && !(isEve(state) && state.clock <= 0));

/** Shows how far the shot's first ring will reach. */
function aim(e: PointerEvent) {
  const state = app.runner.state;
  aimEl.classList.remove('cue');
  const on = state !== null && canShoot(state) && !workshop.open;
  aimEl.hidden = !on;
  if (!on) return;
  const main = state.phase === 'ready';
  const size = main ? 1 + level(state, 'dau') * 0.15 : 0.62 * (1 + level(state, 'moi-to') * 0.25);
  aimEl.style.setProperty('--r', `${165 * size * show.layout.scale}px`);
  aimEl.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
}

canvas.addEventListener('pointerdown', (e) => {
  if (finger !== null) return;
  finger = e.pointerId;
  canvas.setPointerCapture(e.pointerId);
  aim(e);
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse' || finger === e.pointerId) aim(e);
});
canvas.addEventListener('pointerup', (e) => {
  if (finger !== e.pointerId) return;
  finger = null;
  aimEl.hidden = true;
  const state = app.runner.state;
  if (state && canShoot(state))
    app.act({ act: 'fire', ...toSky(show.layout, e.clientX, e.clientY) });
});
canvas.addEventListener('pointercancel', () => {
  finger = null;
  aimEl.hidden = true;
});
canvas.addEventListener('pointerleave', () => {
  aimEl.hidden = true;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

endEl.addEventListener('click', () => app.act({ act: 'end' }));
pauseEl.addEventListener('click', () => {
  app.runner.paused = false;
  pauseEl.hidden = true;
});

window.addEventListener('resize', () => {
  const state = app.runner.state;
  resize();
  workshop.settle();
  if (state?.phase === 'ready' && state.tall !== windowTall()) night();
});

function autoplay(state: State, dt: number) {
  sinceAuto += dt;
  const wait = state.phase === 'fire' ? 0.3 : params.has('fast') ? 0.15 : 1.2;
  if (sinceAuto < wait || (state.phase !== 'ready' && state.phase !== 'fire' && !workshop.open))
    return;
  sinceAuto = 0;
  for (const input of decide(state, 20, windowTall())) app.act(input);
}

const fonts = Promise.all([
  document.fonts.load('400 30px Bungee', 'Giao thừa 0123'),
  document.fonts.load('500 16px "Saira Semi Condensed"', 'Pháo nổ'),
  document.fonts.load('700 16px "Saira Semi Condensed"', 'Pháo nổ'),
]);
if (params.has('splash')) void fonts.then(() => stage(show));
else {
  resize();
  void fonts.finally(() => app.start());
}

declare global {
  interface Window {
    phaoHoa: {
      /** Where the thickest part of the sky is on the screen, for browser tests. */
      best(): { x: number; y: number } | null;
      state(): State | null;
    };
  }
}
window.phaoHoa = {
  best() {
    const state = app.runner.state;
    if (!state) return null;
    const spot = thickest(state, 200);
    return toScreen(show.layout, spot.x, spot.y);
  },
  state: () => app.runner.state,
};

let thickSpot: { on: string; at: { x: number; y: number } } | null = null;
createGuide({
  id: 'phao-hoa',
  known: () => (app.runner.state?.night ?? 0) > 1,
  steps: [
    {
      text: 'Chạm vào chỗ đông pháo nhất để bắn. Mỗi đêm chỉ một phát.',
      at: () => {
        const on = `${app.runner.state?.night} ${innerWidth} ${innerHeight}`;
        const at = thickSpot?.on === on ? thickSpot.at : window.phaoHoa.best();
        if (!at) return null;
        thickSpot = { on, at };
        return boxAround(at, 240 * show.layout.scale);
      },
      when: () => app.runner.state?.phase === 'ready' && !workshop.open,
      done: () => app.runner.state?.phase === 'fire',
    },
    {
      text: 'Lửa lan càng dài thì càng nhiều tiền. Dùng tiền nâng cấp để đêm sau nổ to hơn.',
      at: '#workshop .label.can',
      when: () => app.runner.state?.phase === 'shop' && workshop.open,
      done: () => !!document.querySelector('#workshop .label.chosen'),
    },
    {
      text: 'Chạm lần nữa để mua.',
      at: '#workshop .label.chosen.can',
      when: () => app.runner.state?.phase === 'shop' && workshop.open,
      change: () => app.runner.state?.cash,
    },
    {
      text: 'Xong thì bắn đêm tiếp theo.',
      at: '#workshop .go',
      when: () => app.runner.state?.phase === 'shop' && workshop.open,
      done: () => app.runner.state?.phase === 'ready',
    },
  ],
});
