/**
 * Vựa Lúa's client. `createSoloApp` runs the rules and talks to the Hub; this file turns taps on the
 * scene into work, keeps the pages in step with the state, and says and sounds what happens.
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
import { buildCard, type Card, cardKey } from './card.js';
import { money, span } from './format.js';
import {
  buildDock,
  buildGoal,
  buildGuests,
  buildTop,
  type Desk,
  PAGES,
  type Page,
  pageTabs,
  type Side,
  toast,
} from './hud.js';
import { el, Live, pic } from './live.js';
import { PANELS, type Picks } from './panels.js';
import type { Target } from './places.js';
import { FarmView } from './scene.js';
import { sounds } from './sound.js';
import { stage } from './splash.js';
import { opensAt } from './words.js';

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = byId<HTMLCanvasElement>('view');
const pageEl = byId('panel');
const cardEl = byId('card');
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
/** The open page of the book; it covers the scene. */
let page: Page | null = null;
/** The one thing the small card is about. */
let card: Card | null = null;
/** Which half of the farm is in sight. */
let side: Side = 'ruong';
let live = new Live();
let pageLive = new Live();
let pageKey = '';
let cardLive = new Live();
let cardIs = '';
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
    card = null;
    build();
    if (state.away) welcome(state);
    layout(false);
  },
  onEvent: happen,
  onFrame(state, dt) {
    if (!state) return;
    if (params.has('auto')) autoplay(state, dt);
    hold(dt);
    if (!covered()) view.draw(state, dt);
    sinceHud += dt * 1000;
    if (sinceHud >= HUD_MS) {
      sinceHud = 0;
      refresh();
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

const desk: Desk = {
  state: () => app.runner.state as State,
  act: (input: Input) => {
    app.act(input);
  },
  open(next) {
    if (next === 'xuong' && page === 'xuong') picks.station = null;
    turnTo(page === next && next !== 'xuong' ? null : next);
  },
  sky() {
    show(card === 'sky' ? null : 'sky');
  },
  find,
};

let openedAt = 0;
/** On a large window the farm shows around the open book, as in style.css. */
const roomy = window.matchMedia('(min-width: 1000px) and (min-height: 620px)');
/** A page covers all of the scene once it has slid up. */
const covered = () => page !== null && !roomy.matches && performance.now() - openedAt > 400;

/** Opens a page of the book, or closes it. */
function turnTo(next: Page | null) {
  if (next && !page) openedAt = performance.now();
  page = next;
  if (next) card = null;
  refresh();
  if (!next) layout();
}

/** Puts the small card up about one thing, or takes it down. */
function show(next: Card | null) {
  if (card === next) return;
  card = next;
  layout();
}

function turnSide(next: Side) {
  if (side === next) return;
  side = next;
  card = null;
  picks.plot = null;
  layout();
}

/** Goes to the page where a good is made: its workshop's, or the fields' with its seed in hand. */
function find(item: Item) {
  const state = desk.state();
  const crop = CROP_IDS.find((c) => CROPS[c].item === item);
  const recipe =
    RECIPE_IDS.find(
      (r) => Object.keys(RECIPES[r].makes)[0] === item && RECIPES[r].level <= state.level,
    ) ?? RECIPE_IDS.find((r) => item in RECIPES[r].makes);
  if (crop || item === 'rom' || !recipe) {
    if (crop && CROPS[crop].level <= state.level) picks.seed = crop;
    turnTo('ruong');
  } else {
    picks.station = RECIPES[recipe].station;
    turnTo('xuong');
  }
}

function build() {
  live = new Live();
  buildTop(live, desk);
  buildGuests(live, desk);
  buildGoal(live, desk);
  buildDock(live, desk, {
    side: () => side,
    turn: () => turnSide(side === 'ruong' ? 'lang' : 'ruong'),
    seed: () => picks.seed,
    sow: (crop) => {
      picks.seed = crop;
    },
  });
  pageKey = '';
  cardIs = '';
  refresh();
}

function refresh() {
  if (!app.runner.state) return;
  live.run();
  drawPage();
  drawCard();
  view.chosen =
    card && card !== 'sky'
      ? { building: card.station }
      : side === 'ruong' && picks.plot !== null
        ? { plot: picks.plot }
        : null;
}

function drawPage() {
  if (pageEl.hidden !== (page === null)) pageEl.hidden = page === null;
  if (!page) {
    pageKey = '';
    return;
  }
  const { title, build: make, key } = PANELS[page];
  const now = `${page}/${key(desk.state(), picks)}`;
  if (now === pageKey) {
    pageLive.run();
    return;
  }
  const same = pageKey.split('/')[0] === page;
  pageKey = now;
  pageLive = new Live();
  const s = desk.state;
  const body = el('div', { class: 'body' }, ...make(pageLive, desk, picks));
  const top = same ? (pageEl.querySelector('.body')?.scrollTop ?? 0) : 0;
  pageEl.replaceChildren(
    el(
      'header',
      {},
      el('button', { class: 'shut', label: 'Đóng sổ', onclick: () => turnTo(null) }, '‹'),
      el('h2', {}, title),
      el(
        'span',
        { class: 'till' },
        pic('ui:tien'),
        pageLive.text(el('b'), () => money(s().cash)),
        pageLive.text(el('small'), () =>
          s().income * 60 >= 1 ? `+${money(s().income * 60)}/phút` : '',
        ),
      ),
    ),
    pageTabs(pageLive, desk, () => page),
    body,
  );
  pageEl.dataset.tab = page;
  body.scrollTop = top;
}

function drawCard() {
  if (cardEl.hidden !== (card === null)) cardEl.hidden = card === null;
  if (!card) {
    cardIs = '';
    return;
  }
  const now = cardKey(desk.state(), card);
  if (now === cardIs) {
    cardLive.run();
    return;
  }
  cardIs = now;
  cardLive = new Live();
  cardEl.classList.toggle('high', card === 'sky');
  cardEl.replaceChildren(
    ...buildCard(cardLive, desk, card, (id) => {
      picks.station = id;
      turnTo('xuong');
    }),
  );
}

/** Fits the scene to the window, all of which it fills. */
function layout(glide = true) {
  refresh();
  const tall = innerHeight > innerWidth;
  const low = card && card !== 'sky' ? cardEl.getBoundingClientRect().height : 0;
  view.look(
    side,
    {
      left: tall ? 4 : 58,
      right: innerWidth - (tall ? 4 : 14),
      top: tall ? 120 : 34,
      bottom: innerHeight - Math.max(tall ? 90 : 26, low + 8),
    },
    glide,
    card && card !== 'sky' ? card.station : null,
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
  // A hidden tab plays on, but what it did is not all shown at once on coming back.
  if (document.hidden && event.kind !== 'heir') return;
  if (!covered()) view.happen(event);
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
      card = null;
      side = 'ruong';
      build();
      turnTo('nha');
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
    if (first) turnTo(id === 'nha' ? 'nha' : id === 'cho' ? 'cho' : 'sam');
    return;
  }
  if (first) {
    if (STATIONS[id].level > state.level) return;
    show({ station: id });
  }
  const works = state.works[id];
  if (works && id !== 'san-phoi' && (!first || works.done >= 0 || works.crew === 0))
    desk.act({ act: 'poke', station: id });
}

canvas.addEventListener('pointerdown', (e) => {
  const state = app.runner.state;
  if (!state || finger) return;
  if (page) {
    turnTo(null);
    return;
  }
  canvas.setPointerCapture(e.pointerId);
  const on = view.at(e.clientX, e.clientY, state.plots.length);
  finger = { id: e.pointerId, x: e.clientX, y: e.clientY, wait: 0.34, on };
  byId('seeds').hidden = true;
  if (!on || 'plot' in on) show(null);
  if (!on) picks.plot = null;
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

window.addEventListener('keydown', (e) => {
  if (!app.runner.state || e.repeat) return;
  const next = PAGES[Number(e.key) - 1];
  if (next) desk.open(next.id);
  else if (e.key === 'Escape') page ? turnTo(null) : show(null);
  else if (e.key === 'Tab') {
    e.preventDefault();
    if (!page) turnSide(side === 'ruong' ? 'lang' : 'ruong');
  }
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
