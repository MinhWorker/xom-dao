/**
 * Vựa Lúa's client. `createSoloApp` runs the rules and talks to the Hub; this file turns taps on the
 * scene into work, keeps the pages in step with the state, and says and sounds what happens.
 */
import { boxAround, createGuide, gapOf } from '@xomdao/bridge';
import { createSoloApp } from '@xomdao/solo/client';
import {
  CROP_IDS,
  CROPS,
  type Item,
  type NodeId,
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
import { isOpen, rankOf } from '../server/game/tree.js';
import { beside, boxOf, perch, unperch } from './beside.js';
import { buildCard, type Card, cardKey } from './card.js';
import { money, span } from './format.js';
import { Effects } from './fx.js';
import { buildGoods, shelfKey } from './goods.js';
import {
  buildDock,
  buildGoal,
  buildGuests,
  buildParts,
  buildTop,
  type Desk,
  PAGES,
  pageTabs,
  type Side,
  toast,
} from './hud.js';
import { type Account, Ledger } from './ledger.js';
import { el, Live, pic } from './live.js';
import { PANELS, type Picks } from './panels.js';
import { type Page, pagesOf } from './parts.js';
import type { Spot, Target } from './places.js';
import { FarmView } from './scene.js';
import { sounds } from './sound.js';
import { stage } from './splash.js';
import { TreePage } from './tree-page.js';
import { opensAt } from './words.js';

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = byId<HTMLCanvasElement>('view');
const pageEl = byId('panel');
const cardEl = byId('card');
const sheetEl = byId('sheet');
const treeEl = byId('tree');
const goodsEl = byId('goods');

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
  heir: false,
};
/** The open page of the book; it covers the scene. */
let page: Page | null = null;
/** The one thing the small card is about. */
let card: Card | null = null;
/** Which half of the farm is in sight. */
let side: Side = 'ruong';
let live = new Live();
/** What is written with every frame in which an amount is counted. */
let numbers = new Live();
let writeGoods = () => {};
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
    ledger.reset(state);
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
    if (reward !== null) sounds.play('coin', { gain: 0.7, rate: reward });
    reward = null;
    if (!state) return;
    if (params.has('auto')) autoplay(state, dt);
    hold(dt);
    if (!covered()) view.draw(state, dt);
    // The place of a new good must be there before the first of it flies in.
    if (shelfKey(state) !== knew) refresh();
    if (ledger.step(dt, state)) count();
    fx.step(dt);
    lastFrame = performance.now();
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
    setGraphics(settings.graphics === 'low');
  },
  onHidden(hidden) {
    sounds.setHidden(hidden);
    if (!hidden && app.runner.state) ledger.reset(app.runner.state);
  },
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
  good: (item) => {
    turnTo(null);
    show(card && card !== 'sky' && 'good' in card && card.good === item ? null : { good: item });
  },
  guest(order) {
    turnTo(null);
    show(orderOf(card) === order ? null : { order });
  },
  tree(node) {
    treeAt = node ?? null;
    turnTo('cay');
  },
  station(id) {
    picks.station = id;
    turnTo('xuong');
  },
};

const orderOf = (of: Card | null) => (of && of !== 'sky' && 'order' in of ? of.order : null);

const middle = (node: Element | null | undefined): Spot | null => {
  const box = node?.getBoundingClientRect();
  return box?.width ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null;
};
const one = (selector: string) => document.querySelector(`${selector}:not(.unmet)`);
/** The button to the half of the farm that is out of sight. */
const elsewhere = () => middle(one('#dock [data-part="village"]'));

const fx = new Effects(byId<HTMLCanvasElement>('fx'));
const ledger: Ledger = new Ledger(fx, {
  account(id) {
    if (page === 'cay') return id === 'tien' ? tree.spot('till') : null;
    if (page) return id === 'tien' ? middle(pageEl.querySelector('.till')) : null;
    if (id === 'tien') return middle(one('.purse'));
    if (id === 'tieng') return middle(one('.seal'));
    return middle(document.querySelector(`#goods .chip[data-good="${id}"] .pic`));
  },
  plot: (index) => (page ? null : side === 'ruong' ? view.screenOf({ plot: index }) : elsewhere()),
  building: (id) => (page || side === 'ruong' ? null : view.screenOf({ building: id })),
  exit: () => (page ? null : elsewhere()),
  guest: (order) =>
    page ? null : middle(document.querySelector(`#guests [data-order="${order}"]`)),
  goal: () => (page ? null : middle(document.querySelector('#goal .disk'))),
  arrived: (id) => pop(id),
});
const tree: TreePage = new TreePage(treeEl, desk, ledger, () => turnTo(null));
/** The node the tree opens at. */
let treeAt: NodeId | null = null;
let knew = '';
let lastFrame = 0;

function setGraphics(asked: boolean) {
  const low = asked || params.has('low');
  view.setGraphics(low);
  fx.calm = low || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
setGraphics(false);

/** What has just got more bounces once. */
function pop(id: Account) {
  if (fx.calm || page) return;
  const node = one(
    id === 'tien' ? '.purse' : id === 'tieng' ? '.seal' : `#goods .chip[data-good="${id}"]`,
  );
  if (!node || node.getAnimations().length) return;
  node.animate([{ scale: 1 }, { scale: 1.16 }, { scale: 1 }], {
    duration: 230,
    easing: 'ease-out',
  });
}

function count() {
  numbers.run();
  writeGoods();
  tree.runNumbers();
}

let openedAt = 0;
/** On a large window the farm shows around the open book, as in style.css. */
const roomy = window.matchMedia('(min-width: 1000px) and (min-height: 620px)');
/** A page covers all of the scene once it has slid up. */
const covered = () =>
  page !== null && (page === 'cay' || !roomy.matches) && performance.now() - openedAt > 400;

/** Opens a page of the book, or closes it. */
function turnTo(next: Page | null) {
  if (next && !pagesOf(desk.state()).includes(next)) return;
  if (page !== next) {
    if (next === 'cay') tree.show(treeAt);
    else tree.hide();
  } else if (next === 'cay' && treeAt) tree.show(treeAt);
  treeAt = null;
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
  refresh();
  layout();
}

function turnSide(next: Side) {
  if (side === next) return;
  side = next;
  card = null;
  picks.plot = null;
  refresh();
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
    return;
  }
  const { station } = RECIPES[recipe];
  if (state.works[station]) desk.station(station);
  else desk.tree(station);
}

function build() {
  live = new Live();
  numbers = new Live();
  ledger.reset(desk.state());
  buildTop(live, numbers, desk, ledger);
  writeGoods = buildGoods(live, desk, ledger);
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
  buildParts(live, desk, () => layout());
  tree.reset();
  pageKey = '';
  cardIs = '';
  refresh();
}

function refresh() {
  if (!app.runner.state) return;
  live.run();
  const shelves = shelfKey(desk.state());
  if (shelves !== knew) {
    knew = shelves;
    layout();
  }
  count();
  tree.refresh();
  drawPage();
  drawCard();
  view.chosen =
    card && card !== 'sky' && 'station' in card
      ? { building: card.station }
      : side === 'ruong' && picks.plot !== null
        ? { plot: picks.plot }
        : null;
}

function drawPage() {
  const shut = page === null || page === 'cay';
  if (pageEl.hidden !== shut) pageEl.hidden = shut;
  if (!page || page === 'cay') {
    pageKey = '';
    return;
  }
  const { title, build: make, key } = PANELS[page];
  const now = `${page}/${pagesOf(desk.state())}/${key(desk.state(), picks)}`;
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
  const order = orderOf(card);
  if (order !== null && !desk.state().orders.some((o) => o.id === order)) card = null;
  if (cardEl.hidden !== (card === null)) cardEl.hidden = card === null;
  if (!card) {
    cardIs = '';
    return;
  }
  const now = cardKey(desk.state(), card);
  if (now === cardIs) {
    cardLive.run();
    perchCard();
    return;
  }
  cardIs = now;
  cardLive = new Live();
  cardEl.classList.toggle('beside', card === 'sky' || (card !== null && 'good' in card));
  cardEl.replaceChildren(
    ...buildCard(cardLive, desk, card, (id) => {
      picks.station = id;
      turnTo('xuong');
    }),
  );
  unperch(cardEl);
  perchCard();
}

/** Keeps an order's card by its customer's face, which moves up when another leaves. */
function perchCard() {
  const order = orderOf(card);
  cardEl.classList.toggle('perched', order !== null);
  const faces = [...document.querySelectorAll<HTMLElement>('#guests .guest')];
  const face = faces.find(({ dataset }) => dataset.order === String(order));
  for (const other of faces) other.classList.toggle('on', other === face);
  if (!face) return;
  perch(
    cardEl,
    beside(
      boxOf(face),
      { w: cardEl.offsetWidth, h: cardEl.offsetHeight },
      { x: 6, y: 6, w: innerWidth - 12, h: innerHeight - 12 },
      [...faces.filter((other) => other !== face), byId('top')].map(boxOf),
    ),
  );
}

/** Fits the scene to the window, all of which it fills, clear of what lies over it. */
function layout(glide = true) {
  const tall = innerHeight > innerWidth;
  const station = card && card !== 'sky' && 'station' in card ? card.station : null;
  const low = station ? cardEl.getBoundingClientRect().height : 0;
  const shelves = goodsEl.classList.contains('unmet') ? null : goodsEl.getBoundingClientRect();
  const big = roomy.matches;
  document.body.style.setProperty(
    '--goods',
    `${shelves?.width && !tall ? innerWidth - shelves.left : 0}px`,
  );
  view.look(
    side,
    {
      left: tall ? 6 : big ? 76 : 56,
      right: tall ? innerWidth - 6 : (shelves?.width ? shelves.left : innerWidth) - 10,
      top: tall ? Math.max(118, (shelves?.bottom ?? 0) + 10) : big ? 78 : 52,
      bottom: innerHeight - Math.max(tall ? 150 : big ? 100 : 68, low + 8),
    },
    glide,
    station,
  );
}

function resize() {
  view.resize(innerWidth, innerHeight);
  fx.resize(innerWidth, innerHeight);
  if (app.runner.state) refresh();
  layout(false);
  tree.settle();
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
          const at = middle(document.querySelector('.sum'));
          sheetEl.hidden = true;
          ledger.gain('tien', away.cash, 've', () => at);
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

/** Pitch of the coins of a reward, heard with the next frame unless it brought a new level, which sounds alone. */
let reward: number | null = null;

/** Shows, says and sounds what has just happened. */
function happen(event: Event) {
  // A hidden tab plays on, but what it did is not all shown at once on coming back.
  const late = performance.now() - lastFrame > 1500;
  if ((document.hidden || late) && event.kind !== 'heir') return;
  if (!covered()) view.happen(event);
  ledger.happen(event);
  const near = (rate = 1) => rate * (0.95 + Math.random() * 0.1);
  switch (event.kind) {
    case 'work': {
      if (event.by === 'drone' && (event.job === 'cham' || side !== 'ruong')) break;
      const sound = {
        cay: 'hoe',
        gieo: 'sow',
        tuoi: 'water',
        sau: 'hoe',
        gat: 'cut',
        cham: 'sow',
      } as const;
      sounds.play(sound[event.job], { rate: near(), gain: event.by === 'drone' ? 0.1 : 0.6 });
      break;
    }
    case 'done':
      if (event.job === 'tuoi')
        sounds.play('water', { rate: near(), gain: side === 'ruong' ? 0.5 : 0.1 });
      break;
    case 'reap':
      sounds.play('cut', { rate: near(0.88), gain: side === 'ruong' ? 1 : 0.15 });
      break;
    case 'feed':
      sounds.play('sow', { rate: 0.8 });
      break;
    case 'poke':
      sounds.play('pound', { rate: near() });
      break;
    case 'made':
      if (side === 'lang') sounds.play('pound', { rate: near(0.85), gain: 0.25 });
      break;
    case 'built':
      sounds.play('pound', { rate: 0.8 });
      grew(event.station);
      if (event.level === 1 && page !== 'cay')
        toast(`Dựng xong ${STATIONS[event.station].name.toLowerCase()}`, `xuong:${event.station}`);
      break;
    case 'bought':
      sounds.play('hoe', { rate: near(0.9), gain: 0.45 });
      grew(event.node);
      break;
    case 'sold':
      if (!event.auto) sounds.play('coin', { gain: 0.7, rate: near() });
      break;
    case 'delivered':
      reward = near(0.95);
      if (page) toast(`+${money(event.cash)}`, 'ui:tien');
      break;
    case 'lost':
      toast('Khách chờ lâu quá nên đi mất');
      break;
    case 'level':
      reward = null;
      sounds.play('level');
      celebrate(event.level);
      break;
    case 'goal':
      reward = near();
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
      break;
    }
    case 'waste':
      if (event.why !== 'bao' && side === 'ruong') sounds.play('cut', { rate: 0.7, gain: 0.25 });
      break;
    case 'heir':
      reward = null;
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
      // Grain that spills over: the store is full, or the purse too light.
      if (toast(event.why)) sounds.play('sow', { rate: 0.72, gain: 0.8 });
      if (page === 'cay') tree.refuse();
      break;
  }
}

/** A branch of the tree lights up where the player is looking at it. */
function grew(node: NodeId) {
  if (page !== 'cay') return;
  fx.spark(tree.spot(node));
  if (rankOf(desk.state(), node) === 1) sounds.play('bloom');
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
    if (id === 'kho') desk.tree('kho');
    else turnTo(id);
    return;
  }
  if (first) {
    if (!state.works[id] && !isOpen(state, id)) return;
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
  if (e.key === 'Escape' && page === 'cay' && tree.chosen) {
    tree.chosen = null;
    tree.refresh();
    return;
  }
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

const farming = () => !!app.runner.state && !page && !card && sheetEl.hidden;
/** Where a plot is in the window. */
const plotBox = (plot: number) => {
  const size = gapOf([0, 1, 2].map((i) => view.screenOf({ plot: i })));
  return boxAround(view.screenOf({ plot }), size * 0.95, size * 0.6);
};
/** The first plot that needs `job`. */
const plotFor = (job: ReturnType<typeof jobOf>) => {
  const at = app.runner.state?.plots.findIndex((plot) => jobOf(plot) === job) ?? -1;
  return at < 0 ? null : plotBox(at);
};
const counted = (what: string) => app.runner.state?.counts[what] ?? 0;
createGuide({
  id: 'vua-lua',
  known: () => (app.runner.state?.goal ?? 0) > 3,
  steps: [
    {
      text: 'Chạm thửa ruộng để cày.',
      at: () => plotFor('cay'),
      when: farming,
      done: () => counted('cay') > 0,
    },
    {
      text: 'Chạm lần nữa để gieo lúa.',
      at: () => plotFor('gieo'),
      when: farming,
      done: () => counted('gieo') > 0,
    },
    {
      text: 'Việc nên làm tiếp ghi ở đây. Xong thì chạm để nhận thưởng.',
      at: '#goal',
      when: farming,
    },
    {
      text: 'Ruộng khô rồi, chạm để tưới.',
      at: () => plotFor('tuoi'),
      when: farming,
      done: () => counted('tuoi') > 0,
    },
    {
      text: 'Lúa chín rồi, chạm để gặt.',
      at: () => plotFor('gat'),
      when: farming,
      done: () => counted('gat') > 0,
    },
  ],
});
