/**
 * Vựa Lúa's client. `createSoloApp` runs the rules and talks to the Hub; this file turns taps on the
 * scene into work, keeps the panels in step with the state, and says and sounds what happens.
 */
import { createSoloApp } from '@xomdao/solo/client';
import {
  CROP_IDS,
  CROPS,
  type Item,
  RECIPE_IDS,
  RECIPES,
  SEASONS,
  STATIONS,
  WEATHER,
} from '../server/game/content.js';
import { jobOf } from '../server/game/farm.js';
import type { Event, Input, State } from '../server/game/model.js';
import { decide, hands } from '../server/game/player.js';
import { RiceGame } from '../server/game/RiceGame.js';
import { money, span } from './format.js';
import { buildGoal, buildOrders, buildTabs, buildTop, type Desk, type Tab, toast } from './hud.js';
import { el, Live, pic } from './live.js';
import { PANELS, type Picks } from './panels.js';
import type { Target } from './places.js';
import { FarmView } from './scene.js';
import { sounds } from './sound.js';
import { stage } from './splash.js';
import { opensAt } from './words.js';

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = byId<HTMLCanvasElement>('view');
const panelEl = byId('panel');
const sheetEl = byId('sheet');

/** While a finger stays down it works this often (ms). */
const HOLD_MS = 190;
/** The HUD is written this often (ms). */
const HUD_MS = 120;

const params = new URLSearchParams(location.search);
const view = new FarmView(canvas);
const picks: Picks = {
  seed: 'te',
  plot: null,
  station: null,
  item: null,
  branch: 'ruong',
  heir: false,
};
/** A phone starts with the whole field in sight. */
let tab: Tab | null = innerHeight < 560 || innerWidth < 700 ? null : 'ruong';
/** Which half of the farm is in sight. */
let side: 'ruong' | 'lang' = 'ruong';
let live = new Live();
let panelLive = new Live();
let panelKey = '';
let sinceHud = 0;
let sinceAuto = 0;

const app = createSoloApp({
  game: new RiceGame(),
  demoOptions: undefined,
  onRun(state) {
    view.reset();
    picks.plot = null;
    picks.station = null;
    picks.seed = 'te';
    build();
    if (state.away) welcome(state);
    layout(false);
  },
  onEvent: happen,
  onFrame(state, dt) {
    if (!state) return;
    if (params.has('auto')) autoplay(state, dt);
    hold(dt);
    view.draw(state, dt);
    sinceHud += dt * 1000;
    if (sinceHud >= HUD_MS) {
      sinceHud = 0;
      refresh();
    }
  },
  onOver() {
    app.finish();
  },
  onPause(paused) {
    if (!paused) {
      sheetEl.hidden = true;
      return;
    }
    sheet(
      el('h2', {}, 'Tạm nghỉ tay'),
      el('button', { class: 'buy', onclick: () => app.pause(false) }, el('span', {}, 'Làm tiếp')),
    );
  },
  onSettings(settings) {
    sounds.apply(settings);
    view.setGraphics(settings.graphics === 'low' || params.has('low'));
  },
  onHidden: (hidden) => sounds.setHidden(hidden),
});

const desk: Desk = {
  state: () => app.runner.state as State,
  act: (input: Input) => {
    app.act(input);
  },
  open(next) {
    if (tab === next && (next !== 'xuong' || !picks.station)) tab = null;
    else {
      tab = next;
      if (next === 'xuong') picks.station = null;
    }
    if (next === 'ruong') side = 'ruong';
    if (next === 'xuong') side = 'lang';
    layout();
  },
  find,
};

/** Goes to where a good is made: its workshop, or the seed it grows from. */
function find(item: Item) {
  const state = desk.state();
  const crop = CROP_IDS.find((c) => CROPS[c].item === item);
  if (crop) {
    picks.seed = CROPS[crop].level <= state.level ? crop : picks.seed;
    tab = 'ruong';
    side = 'ruong';
  } else {
    const recipe =
      RECIPE_IDS.find(
        (r) => Object.keys(RECIPES[r].makes)[0] === item && RECIPES[r].level <= state.level,
      ) ?? RECIPE_IDS.find((r) => item in RECIPES[r].makes);
    if (item === 'rom' || !recipe) {
      tab = 'ruong';
      side = 'ruong';
    } else {
      tab = 'xuong';
      side = 'lang';
      picks.station = RECIPES[recipe].station;
    }
  }
  layout();
}

function build() {
  live = new Live();
  buildTop(live, desk);
  buildOrders(live, desk);
  buildGoal(live, desk);
  buildTabs(live, desk, () => tab);
  panelKey = '';
  refresh();
}

function refresh() {
  if (!app.runner.state) return;
  live.run();
  drawPanel();
  if (tab === 'xuong' && picks.station !== shownStation) {
    shownStation = picks.station;
    layout();
    return;
  }
  view.gauges = tab === 'ruong';
  view.chosen =
    tab === 'ruong' && picks.plot !== null
      ? { plot: picks.plot }
      : tab === 'xuong' && picks.station
        ? { building: picks.station }
        : null;
}

function drawPanel() {
  panelEl.hidden = tab === null;
  if (!tab) {
    panelKey = '';
    return;
  }
  const { title, build: make, key } = PANELS[tab];
  const now = `${tab}/${key(desk.state(), picks)}`;
  if (now === panelKey) {
    panelLive.run();
    return;
  }
  const same = panelKey.split('/')[0] === tab;
  panelKey = now;
  panelLive = new Live();
  const body = el('div', { class: 'body' }, ...make(panelLive, desk, picks));
  const top = same ? (panelEl.querySelector('.body')?.scrollTop ?? 0) : 0;
  panelEl.replaceChildren(
    el(
      'header',
      {},
      el('h2', {}, title),
      el('button', { class: 'x', label: 'Đóng', onclick: () => tab && close() }, '×'),
    ),
    body,
  );
  panelEl.dataset.tab = tab;
  body.scrollTop = top;
}

function close() {
  tab = null;
  layout();
}

let shownStation: Picks['station'] = null;

/** Fits the scene into what the panels leave free. */
function layout(glide = true) {
  if (app.runner.state) refresh();
  const tall = innerHeight > innerWidth;
  const orders = byId('orders').getBoundingClientRect();
  const tabs = byId('tabs').getBoundingClientRect();
  const top = byId('top').getBoundingClientRect();
  const panel = panelEl.hidden ? null : panelEl.getBoundingClientRect();
  view.look(
    side,
    tall
      ? {
          left: 6,
          right: innerWidth - 6,
          top: orders.bottom + 6,
          bottom: (panel ? panel.top : byId('goal').getBoundingClientRect().top || tabs.top) - 6,
        }
      : {
          left: orders.right + 8,
          right: (panel ? panel.left : innerWidth) - 8,
          top: top.bottom + 4,
          bottom: tabs.top - 4,
        },
    glide,
    tab === 'xuong' ? picks.station : null,
  );
}

function resize() {
  view.resize(innerWidth, innerHeight);
  layout(false);
}

function sheet(...children: HTMLElement[]) {
  sheetEl.replaceChildren(el('div', { class: 'paper' }, ...children));
  sheetEl.hidden = false;
  sheetEl.querySelector('button')?.focus({ preventScroll: true });
}

function welcome({ away }: State) {
  if (!away) return;
  sheet(
    el('h2', {}, 'Bạn đã về'),
    el('p', {}, `Bạn vắng nhà ${span(away.seconds)}. Người nhà bán được`),
    el('p', { class: 'sum' }, pic('ui:tien'), el('b', {}, money(away.cash))),
    el(
      'button',
      {
        class: 'buy',
        onclick: () => {
          sheetEl.hidden = true;
          app.pause(false);
          desk.act({ act: 'back' });
          sounds.play('coin');
        },
      },
      el('span', {}, 'Vào làm thôi'),
    ),
  );
}

function celebrate(level: number) {
  const news = opensAt(level);
  if (!news.length) {
    toast(`Lên cấp ${level}`, 'ui:tieng', true);
    return;
  }
  document.querySelector('.scroll')?.remove();
  const card = el(
    'button',
    { class: 'scroll', onclick: () => card.remove() },
    el('h2', {}, `Lên cấp ${level}`),
    el('div', { class: 'soon' }, ...news.map((n) => el('span', {}, pic(n.icon), n.text))),
  );
  document.body.append(card);
  window.setTimeout(() => card.remove(), 5200);
}

/** Shows, says and sounds what has just happened. */
function happen(event: Event) {
  view.happen(event);
  const near = (rate = 1) => rate * (0.95 + Math.random() * 0.1);
  switch (event.kind) {
    case 'work': {
      const sound = {
        cay: 'hoe',
        gieo: 'sow',
        tuoi: 'water',
        sau: 'hoe',
        gat: 'cut',
        cham: 'sow',
      } as const;
      sounds.play(sound[event.job], { rate: near(), gain: 0.6 });
      break;
    }
    case 'done':
      if (event.job === 'tuoi')
        sounds.play('water', { rate: near(), gain: side === 'ruong' ? 0.5 : 0.1 });
      break;
    case 'reap':
      sounds.play('reap', { rate: near(), gain: side === 'ruong' ? 0.7 : 0.15 });
      break;
    case 'feed':
      sounds.play('sow', { rate: 0.8 });
      break;
    case 'poke':
      sounds.play('pound', { rate: near() });
      break;
    case 'made':
      sounds.play('made', {
        rate: near(event.lucky ? 1.25 : 1),
        gain: side === 'lang' ? 0.5 : 0.12,
      });
      break;
    case 'built':
      sounds.play('level', { gain: 0.7 });
      if (event.level === 1)
        toast(`Dựng xong ${STATIONS[event.station].name.toLowerCase()}`, `xuong:${event.station}`);
      break;
    case 'bought':
      sounds.play('buy');
      break;
    case 'sold':
      sounds.play('coin', { gain: event.auto ? 0.12 : 0.8, rate: near() });
      break;
    case 'order':
      sounds.play('order', { gain: 0.7 });
      break;
    case 'delivered':
      sounds.play('deliver');
      toast(`+${money(event.cash)}`, 'ui:tien');
      break;
    case 'lost':
      toast('Khách chờ lâu quá nên đi mất');
      break;
    case 'level':
      sounds.play('level');
      celebrate(event.level);
      break;
    case 'goal':
      sounds.play('deliver', { rate: 1.12 });
      toast(`Thưởng ${money(event.cash)}`, 'ui:dich');
      break;
    case 'day': {
      const state = app.runner.state;
      if (event.weather === 'bao') {
        sounds.play('thunder');
        toast('Bão về, lúa sắp chín bị đổ', 'troi:bao', true);
      } else if (event.season && state) {
        toast(
          `Sang mùa ${SEASONS[Math.floor(state.day / 9) % 4]?.toLowerCase()} · ${WEATHER[event.weather].name}`,
          `troi:${event.weather}`,
          true,
        );
      }
      if (event.season) sounds.play('season');
      break;
    }
    case 'heir':
      sounds.play('level');
      picks.plot = null;
      picks.station = null;
      picks.seed = 'te';
      tab = 'nha';
      build();
      layout();
      toast(`Đời sau nhận ruộng cùng ${event.gold} hạt vàng`, 'ui:vang', true);
      break;
    case 'no':
      sounds.play('no');
      toast(event.why);
      break;
  }
}

let finger: { id: number; x: number; y: number; wait: number; on: Target } | null = null;

/** Does what a tap on something of the scene means. `first` is the tap itself, not the holding. */
function touch(target: Target, first: boolean) {
  const state = app.runner.state;
  if (!target || !state) return;
  if ('plot' in target) {
    const plot = state.plots[target.plot];
    if (!plot) {
      if (first) desk.act({ act: 'land' });
      return;
    }
    if (first) picks.plot = target.plot;
    const job = jobOf(plot);
    // Holding works on along the rows, but does not go on to hurry crops that need nothing.
    if ((job === 'gieo' || job === 'cay') && plot.plan !== picks.seed)
      desk.act({ act: 'plan', plot: target.plot, crop: picks.seed });
    desk.act({ act: 'tap', plot: target.plot });
    return;
  }
  const id = target.building;
  if (id === 'nha' || id === 'kho' || id === 'cho') {
    if (!first) return;
    tab = id === 'nha' ? 'nha' : id === 'cho' ? 'cho' : 'sam';
    if (id === 'kho') picks.branch = 'xuong';
    layout();
    return;
  }
  if (first) {
    if (STATIONS[id].level > state.level) return;
    picks.station = id;
    tab = 'xuong';
    layout();
  }
  const works = state.works[id];
  if (works && id !== 'san-phoi' && (!first || works.done >= 0 || works.crew === 0))
    desk.act({ act: 'poke', station: id });
}

canvas.addEventListener('pointerdown', (e) => {
  const state = app.runner.state;
  if (!state || finger) return;
  canvas.setPointerCapture(e.pointerId);
  const on = view.at(e.clientX, e.clientY, state.plots.length);
  finger = { id: e.pointerId, x: e.clientX, y: e.clientY, wait: 0.34, on };
  touch(on, true);
});
canvas.addEventListener('pointermove', (e) => {
  const state = app.runner.state;
  if (state && e.pointerType === 'mouse' && !finger)
    canvas.style.cursor = view.at(e.clientX, e.clientY, state.plots.length) ? 'pointer' : 'default';
  if (!state || finger?.id !== e.pointerId) return;
  finger.x = e.clientX;
  finger.y = e.clientY;
  const on = view.at(e.clientX, e.clientY, state.plots.length);
  const same = JSON.stringify(on) === JSON.stringify(finger.on);
  if (same) return;
  finger.on = on;
  // A finger drawn over the field works each plot it comes to.
  if (on && 'plot' in on && state.plots[on.plot]) {
    touch(on, false);
    finger.wait = HOLD_MS / 1000;
  }
});
const lift = (e: PointerEvent) => {
  if (finger?.id === e.pointerId) finger = null;
};
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

function hold(dt: number) {
  if (!finger) return;
  finger.wait -= dt;
  if (finger.wait > 0) return;
  finger.wait = HOLD_MS / 1000;
  const state = app.runner.state;
  if (!state || !finger.on) return;
  if ('plot' in finger.on && !state.plots[finger.on.plot]) return;
  touch(finger.on, false);
}

const KEYS: Record<string, Tab> = { 1: 'ruong', 2: 'xuong', 3: 'cho', 4: 'sam', 5: 'nha' };
window.addEventListener('keydown', (e) => {
  if (!app.runner.state || e.repeat) return;
  const next = KEYS[e.key];
  if (next) desk.open(next);
  else if (e.key === 'Escape' && tab) close();
});

function autoplay(state: State, dt: number) {
  sinceAuto += dt;
  if (sinceAuto < 0.25) return;
  sinceAuto = 0;
  for (const input of [...hands(state, 1), ...(Math.random() < 0.3 ? decide(state) : [])])
    app.act(input);
}

window.addEventListener('resize', resize);
if (params.has('splash')) void document.fonts.ready.then(() => stage(view));
else {
  resize();
  void Promise.all([
    document.fonts.load('800 14px "Alegreya Sans"'),
    document.fonts.load('900 20px "Alegreya"'),
  ]).finally(() => app.start());
}

declare global {
  interface Window {
    vuaLua: {
      /** Where a plot or a building is on the screen, for browser tests. */
      at(target: Exclude<Target, null>): { x: number; y: number };
      /** Plays on this many seconds at once, in `?demo`. */
      skip(seconds: number): void;
      state(): State | null;
    };
  }
}
window.vuaLua = {
  at: (target) => view.screenOf(target),
  skip(seconds) {
    const state = app.runner.state;
    if (!state || !params.has('demo')) return;
    const game = new RiceGame();
    for (let i = 0; i < seconds * 10; i++) {
      const inputs =
        params.has('auto') && i % 5 === 0
          ? [...hands(state, 1), ...(i % 10 ? [] : decide(state))]
          : [];
      game.step(state, inputs, () => {});
    }
    build();
  },
  state: () => app.runner.state,
};
