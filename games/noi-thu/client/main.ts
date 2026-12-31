/**
 * Nối Thú Chợ Nổi's client. `createSoloApp` runs the rules and talks to the Hub; `RiverView` draws the river
 * and takes taps; this file keeps the HUD, the page of markets and the ends of a level in step with the state.
 */
import { boxAround, createGuide } from '@xomdao/bridge';
import { createSoloApp } from '@xomdao/solo/client';
import { LEVELS, levelAt, MARKETS } from '../server/game/levels.js';
import { type Event, HINTS, MIXES, STAR_AT, type State, TICK_RATE } from '../server/game/model.js';
import { PairGame } from '../server/game/PairGame.js';
import { comboTicks, flowOf, nextOf, pairsOf } from '../server/game/rules.js';
import { el, FLOW_NAMES, flowIcon, icon, star } from './dom.js';
import { lookOf } from './looks.js';
import { buildMarkets } from './markets.js';
import { RiverView } from './scene.js';
import { sounds } from './sound.js';
import { stage } from './splash.js';
import { loadAnimals } from './sprites.js';

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const hintButton = byId<HTMLButtonElement>('hint');
const mixButton = byId<HTMLButtonElement>('mix');
const clockEl = byId('clock');
const comboEl = byId('combo');
const cardEl = byId('card');
const marketsEl = byId('markets');

const params = new URLSearchParams(location.search);

/** A run of this many pairs is called out over the river. */
const SHOUTS: Record<number, string> = {
  5: 'Đắt hàng!',
  10: 'Trúng mối!',
  15: 'Cháy chợ!',
  20: 'Vua chợ nổi!',
  30: 'Cả sông vỗ tay!',
};
/** Notes of the pentatonic scale, in semitones: every pair in a row sounds one higher. */
const SCALE = [0, 2, 4, 7, 9];
const pitch = (step: number) => {
  const n = Math.min(step, 13);
  return 2 ** ((Math.floor(n / 5) * 12 + (SCALE[n % 5] ?? 0)) / 12);
};
const HURRY = 15;

const view = new RiverView(byId<HTMLCanvasElement>('view'), {
  act: (input) => app.act(input),
  sound: (name) => sounds.play(name, { rate: 0.96 + Math.random() * 0.08 }),
});

let endTimer = 0;
let shown = { purse: -1, hurry: 0 };
/** Something happened that `refresh` has yet to show. */
let stale = false;

const app = createSoloApp({
  game: new PairGame(),
  demoOptions: undefined,
  onRun(state, fresh) {
    if (params.has('demo')) prepare(state);
    begin(state, fresh);
    if (state.phase !== 'play') showEnd(state, null);
  },
  onEvent: happen,
  onFrame(state, dt) {
    if (!state || !marketsEl.hidden) return;
    if (stale) refresh(state);
    view.draw(dt);
    tell(state);
  },
  onOver() {
    app.finish();
  },
  onPause(paused) {
    view.hide(paused);
    if (paused && marketsEl.hidden) showPause();
    else if (!paused && app.runner.state?.phase === 'play') cardEl.hidden = true;
  },
  onSettings(settings) {
    sounds.apply(settings);
    view.setGraphics(settings.graphics === 'low' || params.has('low'));
  },
  onHidden: (hidden) => sounds.setHidden(hidden),
});

/** `?demo&level=<1-48>` starts there, with the levels before it done. */
function prepare(state: State) {
  const level = Number(params.get('level') ?? 1) - 1;
  if (level <= 0 || !LEVELS[level]) return;
  state.stars.fill(2, 0, level);
  app.act({ act: 'open', level });
}

/** A level comes on screen. */
function begin(state: State, fresh: boolean) {
  window.clearTimeout(endTimer);
  cardEl.hidden = true;
  const { market, index } = levelAt(state.level);
  const look = lookOf(market);
  const { style } = document.documentElement;
  style.setProperty('--hull', look.hull[0]);
  style.setProperty('--shade', look.hull[1]);
  style.setProperty('--stripe', look.hull[2]);
  style.setProperty('--deep', look.deep);
  byId('market').textContent = `Chợ ${MARKETS[market]?.name ?? ''}`;
  byId('number').textContent = `Màn ${index + 1}`;
  shown = { purse: -1, hurry: 0 };
  view.show(state, fresh);
  refresh(state);
  tell(state);
}

/** What changes only when something happens. */
function refresh(state: State) {
  stale = false;
  const level = levelAt(state.level);
  const tool = (button: HTMLButtonElement, name: string, left: number, most: number) => {
    const dots = el('span', { class: 'dots' });
    for (let i = 0; i < most; i++) dots.append(el('i', { class: i < left ? 'on' : '' }));
    button.replaceChildren(
      icon(button === hintButton ? 'hint' : 'mix'),
      el('span', {}, name),
      dots,
    );
    button.disabled = !left || state.phase !== 'play';
  };
  tool(hintButton, 'Gợi ý', state.hints, HINTS);
  tool(mixButton, 'Đổi chỗ', state.mixes, MIXES);
  const now = flowOf(state);
  const next = level.flows[(state.flow + 1) % level.flows.length] ?? now;
  const { tall } = view.layout;
  byId('flow').replaceChildren(
    ...(now === 'still'
      ? []
      : level.every
        ? [
            flowIcon(now, tall),
            el(
              'span',
              { class: 'then', label: `Đổi dòng sau ${state.turnIn} cặp` },
              String(state.turnIn),
            ),
            flowIcon(next, tall),
          ]
        : [flowIcon(now, tall), el('span', {}, FLOW_NAMES[now])]),
  );
}

/** What runs: the clock, the purse and the fuse of the pairs in a row. */
function tell(state: State) {
  const level = levelAt(state.level);
  const share = state.left / (level.seconds * TICK_RATE);
  clockEl.style.setProperty('--share', String(share));
  clockEl.classList.toggle('three', share >= STAR_AT[0]);
  clockEl.classList.toggle('two', share >= STAR_AT[1]);
  const seconds = Math.ceil(state.left / TICK_RATE);
  const hurry = state.phase === 'play' && !app.runner.paused && seconds <= HURRY ? seconds : 0;
  if (hurry !== shown.hurry) {
    shown.hurry = hurry;
    clockEl.classList.toggle('hurry', hurry > 0);
    if (hurry) sounds.play('tick', { rate: hurry <= 5 ? 1.25 : 1 });
  }
  if (state.purse !== shown.purse) {
    shown.purse = state.purse;
    byId('purse').textContent = state.purse.toLocaleString('vi-VN');
  }
  const run = state.combo >= 2 && state.phase === 'play';
  comboEl.classList.toggle('on', run);
  if (!run) return;
  byId('count').textContent = `×${state.combo}`;
  byId('fuse').style.transform = `scaleX(${state.comboLeft / comboTicks(state.combo)})`;
}

function happen(event: Event) {
  const state = app.runner.state;
  if (!state) return;
  if (event.kind === 'open') {
    closeMarkets();
    begin(state, true);
    sounds.play('splash', { gain: 0.6 });
    return;
  }
  view.happen(event, state);
  stale = true;
  switch (event.kind) {
    case 'pair': {
      const { combo, herd, sun } = event;
      sounds.play('link', { rate: pitch(combo - 1) });
      sounds.play('splash', { rate: 0.92 + Math.random() * 0.16, delay: 340, gain: 0.55 });
      if (herd.length) sounds.play('horn');
      if (sun) sounds.play('sun', { delay: 120 });
      if (sun) flash(clockEl);
      const words = SHOUTS[combo];
      if (words) view.shout(words);
      flash(comboEl);
      break;
    }
    case 'weeds':
    case 'hats':
      sounds.play('leaves', { rate: 0.9 + Math.random() * 0.2, delay: 90 });
      break;
    case 'horn':
      sounds.play('gift', { delay: 260 });
      break;
    case 'turn':
      sounds.play('turn', { delay: 60 });
      flash(byId('flow'));
      break;
    case 'hint':
      sounds.play('hint');
      break;
    case 'mix':
      sounds.play('mix', { delay: event.auto ? 380 : 0 });
      break;
    case 'won':
      sounds.play('win', { delay: 450 });
      endTimer = window.setTimeout(() => showEnd(state, event), 1150);
      break;
    case 'lost':
      sounds.play('lost');
      endTimer = window.setTimeout(() => showEnd(state, null), 700);
      break;
  }
}

/** Plays an element's `flash` animation from its start. */
function flash(node: HTMLElement) {
  node.classList.remove('flash');
  void node.offsetWidth;
  node.classList.add('flash');
}

/** Puts a card over the river. */
function card(kind: string, ...children: (Node | null)[]) {
  cardEl.className = `card ${kind}`;
  cardEl.replaceChildren(el('div', { class: 'mat' }, ...children));
  cardEl.hidden = false;
}

const main = (text: string, onclick: () => void) =>
  el('button', { class: 'board main', onclick }, text);
const other = (text: string, onclick: () => void) =>
  el('button', { class: 'other', onclick }, text);
const again = () => {
  const state = app.runner.state;
  if (state) openLevel(state.level);
};

/** The end of a level; `event` when it was won just now. */
function showEnd(state: State, event: Extract<Event, { kind: 'won' }> | null) {
  if (state.phase === 'lost') {
    const left = state.cells.filter((c) => c >= 0).length / 2;
    card(
      'lost',
      el('h2', {}, 'Chợ tan rồi'),
      el('p', {}, `Còn ${left} cặp chưa về bến`),
      main('Chơi lại', again),
      other('Chọn màn khác', openMarkets),
    );
    return;
  }
  const got = event?.stars ?? state.stars[state.level] ?? 1;
  const next = nextOf(state.stars, state.level);
  const { market } = levelAt(state.level);
  const whole = LEVELS.every((l, i) => l.market !== market || state.stars[i]);
  const first = event?.before === 0;
  const title =
    first && next < 0
      ? 'Đi hết sáu chợ!'
      : first && whole
        ? `Xong chợ ${MARKETS[market]?.name}`
        : got === 3
          ? 'Bán sạch ghe!'
          : got === 2
            ? 'Chợ đông vui!'
            : 'Vừa kịp chợ!';
  const row = el('div', { class: 'got' }, ...[0, 1, 2].map((i) => star(i < got)));
  row.setAttribute('role', 'img');
  row.setAttribute('aria-label', `${got} trên 3 sao`);
  card(
    event ? 'won' : 'won still',
    el('h2', {}, title),
    row,
    el(
      'p',
      { class: 'coins' },
      icon('coin'),
      state.purse.toLocaleString('vi-VN'),
      !!event?.best && event.before > 0 && el('b', {}, 'Kỷ lục mới'),
    ),
    next >= 0 ? main('Màn tiếp theo', () => openLevel(next)) : main('Xem các chợ', openMarkets),
    other('Chơi lại', again),
  );
  if (event)
    for (let i = 0; i < got; i++) sounds.play('star', { delay: 200 + i * 220, rate: pitch(i * 2) });
}

function showPause() {
  card(
    'pause',
    el('h2', {}, 'Neo ghe nghỉ'),
    main('Chơi tiếp', () => app.pause(false)),
    other('Chọn màn khác', openMarkets),
  );
}

function openLevel(level: number) {
  app.pause(false);
  app.act({ act: 'open', level });
}

function openMarkets() {
  const state = app.runner.state;
  if (!state) return;
  marketsEl.replaceChildren(
    ...buildMarkets(state, {
      open: (level) =>
        level === state.level && state.phase === 'play' ? closeMarkets() : openLevel(level),
      back: closeMarkets,
    }),
  );
  marketsEl.hidden = false;
  app.pause(true);
  marketsEl.querySelector('.now')?.scrollIntoView({ block: 'center' });
}

function closeMarkets() {
  if (marketsEl.hidden) return;
  marketsEl.hidden = true;
  app.pause(false);
}

byId('list').append(icon('list'));
byId('list').addEventListener('click', openMarkets);
byId('purse').before(icon('coin'));
hintButton.addEventListener('click', () => app.act({ act: 'hint' }));
mixButton.addEventListener('click', () => app.act({ act: 'mix' }));

window.addEventListener('keydown', (e) => {
  if (e.repeat || !app.runner.state) return;
  if (e.key === 'Escape') {
    if (marketsEl.hidden) openMarkets();
    else closeMarkets();
  } else if (!marketsEl.hidden) return;
  else if (e.key === 'h' || e.key === 'H') hintButton.click();
  else if (e.key === 'd' || e.key === 'D') mixButton.click();
});

function resize() {
  document.body.classList.toggle('tall', innerHeight > innerWidth);
  view.resize(innerWidth, innerHeight);
  if (app.runner.state) refresh(app.runner.state);
}
window.addEventListener('resize', resize);

const ready = Promise.all([
  loadAnimals(),
  document.fonts.load('400 16px Bungee', '+0123 Đắt hàng'),
  document.fonts.load('600 16px "Baloo 2"', 'Gợi ý'),
  document.fonts.load('800 16px "Baloo 2"', 'Gợi ý'),
]);
if (params.has('splash')) void ready.then(() => stage(byId<HTMLCanvasElement>('view')));
else {
  resize();
  void ready.finally(() => app.start());
}

declare global {
  interface Window {
    noiThu: {
      /** Where a cell is on screen, for browser tests. */
      at(cell: number): { x: number; y: number };
      /** Two cells that pair now. */
      pair(): [number, number] | null;
      state(): State | null;
    };
  }
}
window.noiThu = {
  at: (cell) => view.cellAt(cell),
  pair: () => (app.runner.state && pairsOf(app.runner.state, 1)[0]) ?? null,
  state: () => app.runner.state,
};

const fishing = () => {
  const { state } = app.runner;
  return state?.phase === 'play' && !state.lead && marketsEl.hidden && !app.runner.paused;
};
let guidePair: { on: string; pair: [number, number] | undefined } | null = null;
createGuide({
  id: 'noi-thu',
  known: () => !!app.runner.state?.stars.some(Boolean),
  hold: app.wait,
  steps: [
    {
      text: 'Chạm hai con giống nhau để nối dây.',
      at: () => {
        const state = app.runner.state as State;
        const on = state.cells.join();
        if (guidePair?.on !== on) guidePair = { on, pair: pairsOf(state, 1)[0] };
        const size = view.layout.cell;
        return guidePair.pair?.map((cell) => boxAround(view.cellAt(cell), size)) ?? null;
      },
      when: fishing,
      done: () => (app.runner.state?.purse ?? 0) > 0,
    },
    { text: 'Dây chỉ đi trên mặt nước trống và rẽ nhiều nhất hai lần.', when: fishing },
    { text: 'Nối hết trước khi mặt trời lặn.', at: '#clock', when: fishing },
    {
      text: 'Tìm không ra thì có Gợi ý và Đổi chỗ.',
      at: ['#hint', '#mix'],
      when: fishing,
    },
  ],
});
