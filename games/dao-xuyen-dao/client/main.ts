/**
 * Đào Xuyên Đảo's client. `createSoloApp` runs the rules and talks to the Hub; this file steers,
 * and writes what lies over the scene. A finger steers by dragging anywhere, keys and a mouse by
 * pointing, or keys alone if the player prefers (`control` in the manifest); the digger
 * keeps going the way it was last sent.
 */
import { createGuide } from '@xomdao/bridge';
import { createSoloApp } from '@xomdao/solo/client';
import { haulOf } from '../server/game/bag.js';
import {
  ARTIFACTS,
  BEASTS,
  type Boon,
  ISLANDS,
  K,
  LAYERS,
  RELICS,
  TOOL_EVERY,
  TOOLS,
  toolOf,
} from '../server/game/content.js';
import { DigGame } from '../server/game/DigGame.js';
import { artifact, layerAt, metresAt, streakPay, TOPS } from '../server/game/economy.js';
import { DOWN, type Event, type State, TICK_RATE } from '../server/game/model.js';
import { dig, shop } from '../server/game/player.js';
import { newRun } from '../server/game/rules.js';
import { BEAST, STREAK } from '../server/game/tuning.js';
import { Camp, pic } from './camp.js';
import { Column } from './column.js';
import { coins, decimal, depth, span } from './format.js';
import { beastPicture, icon, thingPicture, toolPicture } from './icons.js';
import { el, Live } from './live.js';
import { strataOf } from './looks.js';
import { GroundView } from './scene.js';
import { type SoundId, sounds } from './sound.js';
import { Drag, Keys, wayTo } from './steer.js';

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const params = new URLSearchParams(location.search);
const canvas = byId<HTMLCanvasElement>('view');
const banner = byId('banner');
const hint = byId('hint');
const tale = byId('tale');
const gift = byId('gift');
const pauseVeil = byId('pause');
const goButton = byId('go');

const BOON_WORDS: Record<Boon, string> = {
  xien: 'Nước tăng lực! Sức ×3',
  phao: '+2 thuốc nổ',
  dau: '+8 giây đèn',
  tien: 'Rương đầy vàng!',
};
/** The core's last light, before what it held is offered (ms). */
const THROUGH_MS = 2300;

const view = new GroundView(canvas);

/** `?demo&layer=<n>&tools=<n>&islands=<n>` starts a demo further on, to look at things. */
class StagedGame extends DigGame {
  override start(seed: number) {
    const state = super.start(seed);
    const layer = Number(params.get('layer') ?? 0);
    const tools = Number(params.get('tools') ?? 0);
    if (layer) Object.assign(state, { reached: layer, deepest: (TOPS[layer] ?? 0) + 2 });
    if (tools) {
      state.ups.tool = tools;
      for (const id of ['pace', 'lamp', 'bomb', 'price', 'luck', 'streak', 'blast'] as const)
        state.ups[id] = Math.min(5, Math.floor(tools / 4));
      state.ups.mole = Math.min(3, Math.floor(tools / 9));
    }
    state.islands = Number(params.get('islands') ?? 0);
    state.cash = Number(params.get('cash') ?? 0);
    return state;
  }
}

const app = createSoloApp({
  game: params.has('demo') ? new StagedGame() : new DigGame(),
  demoOptions: undefined,
  onRun(state) {
    view.reset(state);
    steered = Boolean(state.dive?.way);
    lateGift = false;
    show(state);
    tell(state);
  },
  onEvent: happen,
  onFrame: frame,
  onOver: () => app.finish(),
  onPause(paused) {
    // The clock only matters under the ground: at the camp nothing waits for the player.
    if (paused && !hidden && !app.runner.state?.dive) queueMicrotask(() => app.pause(false));
    const asks = paused && Boolean(app.runner.state?.dive);
    pauseVeil.hidden = !asks;
    if (asks) byId('resume').focus({ preventScroll: true });
  },
  onSettings(settings) {
    sounds.apply(settings);
    view.setGraphics(settings.graphics === 'low');
    steerBy(settings.preferences?.control === 'keys');
  },
  onHidden(now) {
    hidden = now;
    sounds.setHidden(now);
    if (!now && !app.runner.state?.dive) app.pause(false);
  },
});

let hidden = false;
let steered = false;
let lateGift = false;
/** The run on screen; before there is one, a blank one to build the pages from. */
const blank = newRun(0);
const now = (): State => app.runner.state ?? blank;

const camp = new Camp(byId('camp'), now, (input) => app.act(input));
let column: Column | null = null;
const live = new Live();

/** Everything that depends on where the run is. */
function show(state: State) {
  document.body.dataset.mode = state.dive ? 'dive' : state.phase;
  goButton.hidden = state.phase !== 'camp';
  hint.hidden = !state.dive || state.dives > 1 || steered;
  if (state.phase === 'gift' && !lateGift) offer(state);
  else if (state.phase !== 'gift') gift.hidden = true;
}

function say(text: string, more = '', look: 'layer' | 'good' | 'plain' = 'plain', colour = '') {
  banner.replaceChildren(el('b', {}, text), more && el('span', {}, more));
  banner.className = 'banner';
  void banner.offsetWidth;
  banner.className = `banner shown ${look}`;
  if (colour) banner.style.setProperty('--ground', colour);
}

/** A beast's picture in the banner. */
function portrait(kind: number) {
  const img = el('img');
  img.src = beastPicture(kind);
  banner.prepend(img);
  banner.classList.add('beast');
}

const STONY: ReadonlySet<number> = new Set([
  K.rock,
  K.brick,
  K.seam,
  K.weak,
  K.chest,
  K.pot,
  K.gold,
]);
const RICH: ReadonlySet<number> = new Set([K.oreB, K.gold, K.pot, K.relic]);
const PLAIN: ReadonlySet<number> = new Set([K.soil, K.sand, K.rock, K.brick, K.seam, K.weak]);

/** Plays and writes what has just happened. */
function happen(event: Event) {
  const state = now();
  view.happen(event, state);
  const pan = 'x' in event ? Math.max(-0.7, Math.min(0.7, (event.x - 6) / 9)) : 0;
  const play = (sound: SoundId, voice = {}) => sounds.play(sound, { pan, ...voice });
  const jitter = () => 0.92 + Math.random() * 0.16;
  switch (event.kind) {
    case 'strike': {
      const stony = STONY.has(event.what) || layerAt(event.y) > 1;
      play(stony ? 'stone' : 'soil', { rate: jitter(), gain: 0.55 });
      if (event.crit) play('crit', { rate: jitter() });
      break;
    }
    case 'broke': {
      const quiet = event.by === 'hand' ? 1 : 0.5;
      play(STONY.has(event.what) ? 'rubble' : 'open', { rate: jitter(), gain: 0.6 * quiet });
      const streak = state.dive?.streak ?? 0;
      if (RICH.has(event.what)) play('rich', { rate: jitter() });
      else if (!PLAIN.has(event.what) && event.what < K.cyan && event.cash > 0)
        play('coin', { rate: 1 + Math.min(12, streak % 13) * 0.05, gain: 0.8 * quiet });
      else if (event.what === K.cyan || event.what === K.pink || event.what === K.lime)
        play('crystal');
      break;
    }
    case 'shatter':
      play('crystal', {
        rate: 2 ** (([0, 2, 4, 7, 9, 12, 14, 16, 19, 21][Math.min(9, event.n)] ?? 0) / 12),
      });
      break;
    case 'boom':
      play(event.what === 'gas' ? 'puff' : 'boom', { rate: jitter() });
      break;
    case 'hurt':
      play(event.clang ? 'clang' : 'thwack', { rate: jitter(), gain: 0.8 });
      break;
    case 'slain':
      play('squeal', { rate: jitter() });
      play('rich', { rate: 0.9 });
      if (event.star) {
        say(BEASTS[event.beast]?.name ?? '', `Bán giá +${Math.round(BEAST.star * 100)}%`, 'good');
        portrait(event.beast);
      }
      break;
    case 'ate':
      play('munch', { rate: jitter(), gain: 0.7 });
      break;
    case 'bite':
      play('bite', { rate: jitter() });
      flash('sack', 'hurt');
      break;
    case 'gone':
      play('no', { rate: 0.8 });
      break;
    case 'fuse':
      play('fuse');
      break;
    case 'wave':
      play('drum');
      break;
    case 'bolt':
      play('bolt', { rate: jitter() });
      break;
    case 'burn':
      play(event.good ? 'oil' : 'burn');
      if (!event.good) flash('lamp', 'hurt');
      break;
    case 'oil':
      play('oil');
      flash('lamp', 'fed');
      break;
    case 'boon':
      play('boon');
      say(BOON_WORDS[event.boon], '', 'good');
      break;
    case 'relic':
      play('relic');
      say(RELICS[event.relic] ?? '', 'Đồ cổ mới', 'good');
      break;
    case 'layer': {
      const layer = LAYERS[event.layer];
      play('layer', { rate: event.first ? 1 : 1.12, gain: event.first ? 1 : 0.7 });
      say(
        layer?.name ?? '',
        depth(metresAt(TOPS[event.layer] ?? 0)),
        'layer',
        strataOf(event.layer).mark,
      );
      break;
    }
    case 'core':
      play('core', { rate: jitter(), gain: event.spill ? 1 : 0.6 });
      if (event.spill) say(`Lõi còn ${Math.max(0, Math.round(event.left * 100))}%`);
      break;
    case 'through':
      play('through');
      lateGift = true;
      window.setTimeout(() => {
        lateGift = false;
      }, THROUGH_MS);
      break;
    case 'down':
      play('winch');
      steered = false;
      keys.clear();
      mouse = null;
      banner.className = 'banner';
      break;
    case 'up':
      play('winch', { rate: 1.15 });
      tell(state);
      window.setTimeout(() => sounds.play('sold'), 900);
      break;
    case 'bought':
      if (
        event.id === 'tool' &&
        event.level % TOOL_EVERY === 0 &&
        event.level / TOOL_EVERY < TOOLS.length
      ) {
        play('tool');
        const tier = toolOf(event.level);
        say(TOOLS[tier]?.name ?? '', '', 'good');
        const img = el('img');
        img.src = toolPicture(tier);
        banner.prepend(img);
      } else play('buy', { rate: 1 + Math.min(10, event.level) * 0.03 });
      break;
    case 'rigged':
      play('rig');
      break;
    case 'island': {
      const here = ISLANDS[event.island % ISLANDS.length];
      play('layer');
      say(here?.name ?? '', here?.quirk, 'good');
      tale.hidden = true;
      break;
    }
    case 'no':
      play('no');
      break;
  }
}

function flash(id: string, name: string) {
  const node = byId(id);
  node.classList.remove(name);
  void node.offsetWidth;
  node.classList.add(name);
}

/** What the last dive brought up, or what the rigs dug while the player was away. */
function tell(state: State) {
  const { away, tale: last } = state;
  tale.replaceChildren();
  tale.hidden = !(away || last);
  if (away) {
    tale.append(
      el('span', { class: 'tale-head' }, `Vắng ${span(away.seconds)}`),
      el('b', { class: 'tale-sum' }, `+${coins(away.cash)}`),
      el('span', { class: 'tale-foot' }, 'Giàn khoan vẫn chạy'),
    );
    return;
  }
  if (!last) return;
  const goods = el('span', { class: 'goods' });
  Object.entries(last.haul)
    .map(([key, [count, cash]]) => ({ ...haulOf(Number(key)), count, cash }))
    .filter(({ kind, count }) => count > 0 && !PLAIN.has(kind) && kind !== K.gas)
    .sort((a, b) => b.cash - a.cash)
    .slice(0, 6)
    .forEach(({ kind, layer, count }, i) => {
      const img = el('img');
      img.src = kind === K.beast ? beastPicture(layer) : thingPicture(kind, layer);
      const item = el('span', { class: 'good' }, img, String(count));
      item.style.animationDelay = `${900 + i * 90}ms`;
      goods.append(item);
    });
  tale.append(
    el(
      'span',
      { class: `tale-head${last.record ? ' record' : ''}` },
      `${last.record ? 'Kỷ lục ' : 'Sâu '}${depth(metresAt(last.deepest))}`,
    ),
    el('b', { class: 'tale-sum' }, `+${coins(last.cash)}`),
    goods,
    ...last.relics.map((id) => el('span', { class: 'tale-relic' }, pic(`relic:${id}`), RELICS[id])),
  );
}

/** The three things the core held. */
function offer(state: State) {
  if (!gift.hidden && gift.childElementCount) return;
  const next = ISLANDS[(state.islands + 1) % ISLANDS.length];
  const cards = state.offer.map((id, i) => {
    const level = artifact(state, id);
    return el(
      'button',
      { class: 'card', onclick: () => app.act({ act: 'gift', pick: i }) },
      pic(`artifact:${id}`),
      el('b', {}, `${ARTIFACTS[id].name}${level ? ` ${'I'.repeat(level + 1)}` : ''}`),
      el('span', {}, ARTIFACTS[id].says[level] ?? ''),
    );
  });
  if (!cards.length)
    cards.push(
      el(
        'button',
        { class: 'card', onclick: () => app.act({ act: 'gift', pick: 0 }) },
        pic('rope'),
        el('b', {}, 'Chui lên'),
      ),
    );
  gift.replaceChildren(
    el(
      'div',
      { class: 'gift-sheet' },
      el('h2', {}, 'Xuyên qua lõi trái đất!'),
      el('p', {}, `Chọn một cổ vật, rồi chui lên ${next?.name ?? ''}`),
      el('div', { class: 'cards' }, ...cards),
    ),
  );
  gift.hidden = false;
}

// ---- What is read all the time

byId('bomb').innerHTML = `${icon('bomb')}<b></b>`;
byId('rise').innerHTML = icon('rope');
const flame = byId('lamp').firstElementChild as HTMLElement;
flame.innerHTML = icon('lamp');

live.text(byId('metres'), () => depth(metresAt((now().dive?.digger.y ?? -1) + 1)));
live.text(byId('where'), () => LAYERS[layerAt(Math.max(0, now().dive?.digger.y ?? 0))]?.name ?? '');
live.text(byId('bag'), () => coins(now().dive?.cash ?? 0));
live.text(byId('seconds'), () => String(Math.ceil((now().dive?.lamp ?? 0) / TICK_RATE)));
live.fill(byId('oil'), () => (now().dive ? (now().dive?.lamp ?? 0) / (now().dive?.full ?? 1) : 0));
live.watch(
  () => Math.ceil((now().dive?.lamp ?? 9999) / TICK_RATE),
  (left) => {
    document.body.classList.toggle('dim', left <= 5);
    if (left <= 5 && left > 0 && now().dive) sounds.play('low', { rate: 1 + (5 - left) * 0.04 });
  },
);
live.text(byId('times'), () => `×${decimal(streakPay(now().dive?.streak ?? 0), 2)}`);
live.flag(byId('streak'), 'on', () => (now().dive?.streak ?? 0) >= 4);
live.fill(byId('heat'), () => (now().dive?.hot ?? 0) / STREAK.window);
live.text(byId('bomb').lastElementChild as HTMLElement, () => String(now().dive?.bombs ?? 0));
live.watch(
  () => (now().dive?.bombs ?? 0) > 0,
  (some) => {
    byId('bomb').hidden = !some;
  },
);
live.watch(
  () => `${now().phase}:${lateGift}:${now().tick > 0}`,
  () => show(now()),
);
live.watch(
  () => `${column?.from}:${now().reached}:${now().dives > 0}`,
  () => {
    goButton.replaceChildren(
      pic('pick'),
      el('b', {}, now().dives ? 'Xuống đào' : 'Đào thôi!'),
      column && column.from > 0 ? el('span', {}, `từ ${LAYERS[column.from]?.name}`) : '',
    );
  },
);

/** `?demo&auto`: the computer plays. */
const auto = params.has('demo') && params.has('auto');
let autoAt = 0;
function autoplay(state: State) {
  if (state.tick < autoAt || view.riding) return;
  autoAt = state.tick + 10;
  if (state.dive) for (const input of dig(state, state.dive)) app.act(input);
  else if (state.phase === 'gift') app.act({ act: 'gift', pick: 0 });
  else {
    autoAt = state.tick + 24;
    app.act(shop(state) ?? { act: 'dive', from: column?.from ?? 0 });
  }
}

function frame(state: State | null, dt: number) {
  if (!state) return;
  column ??= new Column(byId('column'), now, () => live.run());
  if (auto) autoplay(state);
  if (state.dive && !view.riding) {
    if (mouse) followMouse(state);
    if (!state.dive.way && !steered && !app.runner.paused) app.act({ act: 'go', way: DOWN });
  }
  view.draw(state, app.runner.paused ? 0 : dt);
  column.update();
  live.run();
  if (!state.dive) camp.update(dt);
}

// ---- Steering

const keys = new Keys();
const drag = new Drag();
let finger = -1;
let mouse: [number, number] | null = null;
let keysAlone = false;

/** By keys alone the mouse neither steers nor throws; else the last one touched steers. */
function steerBy(alone: boolean) {
  keysAlone = alone;
  if (alone) mouse = null;
  const coarse = matchMedia('(pointer: coarse)').matches;
  hint.textContent = coarse
    ? 'Kéo ngón tay để lái'
    : alone
      ? 'Bấm phím mũi tên để lái'
      : 'Rê chuột để lái';
}

function head(way: number) {
  const { dive } = now();
  if (!dive || dive.way === way) return;
  if (app.act({ act: 'go', way })) {
    steered = true;
    hint.hidden = true;
  }
}

/** The digger goes to where the mouse points, and stops there. */
function followMouse(state: State) {
  if (!mouse || !state.dive) return;
  const [dx, dy] = view.toward(state, ...mouse);
  const far = Math.max(Math.abs(dx), Math.abs(dy));
  if (far > 0.95) head(wayTo(dx, dy));
  else if (far < 0.6) head(0);
}

const throwBomb = () => {
  if ((now().dive?.bombs ?? 0) > 0 && !view.riding) app.act({ act: 'bomb' });
};
const goDown = () => {
  if (now().phase === 'camp' && !view.riding) app.act({ act: 'dive', from: column?.from ?? 0 });
};

canvas.addEventListener('pointerdown', (event) => {
  if (!now().dive) return;
  if (event.pointerType === 'mouse') {
    if (keysAlone) return;
    mouse = [event.clientX, event.clientY];
    if (event.button === 0) throwBomb();
    return;
  }
  if (finger >= 0) return;
  finger = event.pointerId;
  mouse = null;
  canvas.setPointerCapture(finger);
  drag.start(event.clientX, event.clientY);
});
canvas.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'mouse') {
    if (now().dive && !keysAlone) mouse = [event.clientX, event.clientY];
    return;
  }
  if (event.pointerId !== finger || view.riding) return;
  const way = drag.move(event.clientX, event.clientY);
  if (way !== null) head(way);
});
for (const end of ['pointerup', 'pointercancel'] as const)
  canvas.addEventListener(end, (event) => {
    if (event.pointerId === finger) finger = -1;
  });
addEventListener('contextmenu', (event) => event.preventDefault());

addEventListener('keydown', (event) => {
  const state = now();
  if ((event.code === 'Escape' || event.code === 'KeyP') && state.dive) {
    app.pause(!app.runner.paused);
    return;
  }
  if (app.runner.paused) return;
  if (!state.dive) {
    const enter = event.code === 'Enter' || event.code === 'Space';
    if (enter && !event.repeat && !(event.target instanceof HTMLButtonElement)) goDown();
    return;
  }
  const way = keys.press(event.code, true);
  if (way !== null) {
    mouse = null;
    if (!view.riding) head(way);
  } else if ((event.code === 'Space' || event.code === 'KeyE') && !event.repeat) throwBomb();
  else return;
  event.preventDefault();
});
addEventListener('keyup', (event) => {
  const way = keys.press(event.code, false);
  if (way !== null && now().dive) head(way);
});

// Whoever looks away lets go of the keys, though no `keyup` comes.
addEventListener('blur', () => keys.clear());

goButton.addEventListener('click', () => {
  goDown();
  goButton.blur();
});
byId('bomb').addEventListener('click', (event) => {
  throwBomb();
  (event.currentTarget as HTMLElement).blur();
});
byId('rise').addEventListener('click', () => {
  if (!view.riding) app.act({ act: 'up' });
});
pauseVeil.append(
  el(
    'div',
    { class: 'pause-sheet' },
    el('h2', {}, 'Tạm dừng'),
    el('button', { class: 'resume', onclick: () => app.pause(false) }, 'Đào tiếp'),
  ),
);
pauseVeil.querySelector('.resume')?.setAttribute('id', 'resume');

function resize() {
  view.resize(innerWidth, innerHeight);
  const { tall, panel, free } = view.layout;
  document.body.classList.toggle('tall', tall);
  const root = document.documentElement.style;
  for (const [name, value] of Object.entries({
    'panel-x': panel.x,
    'panel-y': panel.y,
    'panel-w': panel.w,
    'panel-h': panel.h,
    'free-w': free.w,
    'free-h': free.h,
  }))
    root.setProperty(`--${name}`, `${value}px`);
}

async function open() {
  await Promise.all([
    document.fonts.load('800 20px "Big Shoulders"', 'Đảo Dừa 123'),
    document.fonts.load('700 20px "Encode Sans Semi Condensed"', 'Đảo'),
  ]).catch(() => {});
  resize();
  steerBy(params.get('control') === 'keys');
  if (params.has('splash')) {
    const { stage } = await import('./splash.js');
    stage(view);
    return;
  }
  addEventListener('resize', resize);
  app.start();
}
void open();

/** For the browser tests: where to tap, how the run stands, and playing on at once. */
(window as unknown as { daoXuyenDao: object }).daoXuyenDao = {
  at: (x: number, y: number) => view.at(x, y),
  state: () => app.runner.state,
  /** The way the computer would dig now. */
  way: () => {
    const { dive } = now();
    return dive ? (dig(now(), dive).find((i) => i.act === 'go') ?? null) : null;
  },
};

createGuide({
  id: 'dao-xuyen-dao',
  known: () => !!app.runner.state && now().dives > 1,
  hold: app.wait,
  steps: [
    {
      text: 'Bấm để xuống đào.',
      at: '#go',
      when: () => now().phase === 'camp',
      done: () => !!now().dive,
    },
    {
      text: 'Đèn cạn là phải lên. Nhặt bình dầu để thêm giờ.',
      at: '#lamp',
      when: () => !!now().dive && !view.riding && steered,
    },
    {
      text: 'Đồ đào được đã bán. Nâng cấp cái xẻng rồi xuống tiếp.',
      at: '.up-tool:not([aria-disabled="true"])',
      when: () => now().phase === 'camp' && now().dives > 0 && !view.riding,
      change: () => now().ups.tool,
    },
  ],
});
