/**
 * Đàn Kiến Tha Mồi's client. `createSoloApp` runs the rules and talks to the Hub, `FloorView` draws the
 * floor, `Book` holds the lists; this file turns strokes and taps into trails, writes the few words over
 * the floor, and says and sounds what happens.
 */
import { boxAround, createGuide } from '@xomdao/bridge';
import { createSoloApp } from '@xomdao/solo/client';
import { AntGame } from '../server/game/AntGame.js';
import { FOES, FOODS, NEST, ROOM_IDS, ROOMS, ZONES } from '../server/game/content.js';
import type { Event, Input, State } from '../server/game/model.js';
import {
  costOf,
  level,
  might,
  perkCost,
  rallyLasts,
  rallyWait,
  soldiersOf,
  workersOf,
} from '../server/game/nest.js';
import { trailFrom } from '../server/game/path.js';
import { decide } from '../server/game/player.js';
import { draw, LOOKS, sign } from './art.js';
import { Book } from './book.js';
import { el, number, pic, some, span, write } from './dom.js';
import { FloorView } from './scene.js';
import { sounds } from './sound.js';
import { packed } from './stroke.js';

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = byId<HTMLCanvasElement>('view');
const tagsEl = byId('tags');
const hudEl = byId('hud');
const shoutEl = byId('shout');
const sheetEl = byId('sheet');
const sweetEl = byId('sweet');

/** The words over the floor are written this often (ms). */
const HUD_MS = 100;

const params = new URLSearchParams(location.search);
const view = new FloorView(canvas);
let sinceHud = 0;
let sinceAuto = 0;
/** Food brought home since the last number rose from the nest, and how long ago that was (s). */
let gained = 0;
let sinceGain = 0;
/** The trail whose buttons are up, and for how much longer (s). */
let picked: { id: number; x: number; y: number; left: number } | null = null;

const app = createSoloApp({
  game: new AntGame(),
  demoOptions: undefined,
  onRun(state) {
    if (params.has('demo')) prepare(state);
    view.reset();
    book.turn(null);
    picked = null;
    gained = 0;
    sheetEl.hidden = true;
    if (state.away) welcome(state);
    hud(state);
  },
  onEvent: happen,
  onFrame(state, dt, alpha) {
    if (!state) return;
    if (params.has('auto')) autoplay(state, dt);
    if (!covered()) view.draw(state, app.runner.tick, alpha, dt);
    place(state, dt);
    sinceHud += dt * 1000;
    if (sinceHud < HUD_MS) return;
    sinceHud = 0;
    hud(state);
    book.refresh();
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

const act = (input: Input) => {
  app.act(input);
};

/** On a large window the floor shows beside the open book, as in style.css. */
const roomy = window.matchMedia('(min-width: 1000px) and (min-height: 560px)');
const covered = () => book.page !== null && !roomy.matches;

const book = new Book(byId('book'), {
  state: () => app.runner.state,
  act,
  close: () => {
    book.turn(null);
    sounds.play('scent', { rate: 0.8, gain: 0.5 });
  },
});

// The few things over the floor.
const purse = el('b');
const rate = el('small');
const workers = el('b');
const majors = el('b');
const majorsChip = el('span', { class: 'chip linh', label: 'Kiến lính' }, sign('linh'), majors);
const nestBadge = el('em');
const nestButton = el(
  'button',
  { class: 'big nest', onclick: () => book.turn(book.page ? null : 'to') },
  sign('to', 88),
  el('span', {}, 'Tổ kiến'),
  nestBadge,
);
const queenButton = el(
  'button',
  { class: 'big queen', onclick: () => act({ act: 'rally' }) },
  sign('chua', 88),
  el('span', {}, 'Gọi đàn'),
);
const onwardName = el('b');
const onward = el(
  'button',
  {
    class: 'onward',
    onclick: () => {
      const state = app.runner.state;
      if (state) act({ act: 'go', zone: state.open - 1 });
    },
  },
  onwardName,
  pic('dem'),
);
const hereName = el('b');
const goalArt = el('span', { class: 'prize' });
const goalFill = el('i');
const goalText = el('small');
const goal = el('span', { class: 'gauge' }, goalFill, goalText);
const here = el(
  'button',
  { class: 'here', onclick: () => book.turn('nha') },
  el('span', { class: 'words' }, hereName, goal),
  goalArt,
);
hudEl.append(
  el(
    'div',
    { class: 'store' },
    el('div', { class: 'purse' }, sign('moi', 64), purse, rate),
    el(
      'div',
      { class: 'chips' },
      el('span', { class: 'chip', label: 'Kiến thợ' }, sign('tho'), workers),
      majorsChip,
    ),
  ),
  here,
  el('div', { class: 'corner' }, nestButton, queenButton),
  onward,
);
const picker = el(
  'div',
  { class: 'picker' },
  el(
    'button',
    {
      label: 'Xóa đường mùi',
      onclick: () => {
        if (picked) act({ act: 'wipe', trail: picked.id });
        picked = null;
      },
    },
    pic('xoa'),
  ),
);
picker.hidden = true;
tagsEl.append(picker);

/** The feast of this place that the colony is growing for: the lightest one still there. */
function goalOf(state: State) {
  const zone = ZONES[state.zone];
  if (!zone) return null;
  const won = state.won[state.zone] ?? 0;
  const left = zone.trophies.findIndex((_, k) => !(won & (1 << k)));
  const k = left >= 0 ? left : zone.last && !(won & (1 << 7)) ? 7 : -1;
  const m = state.morsels.find(({ trophy }) => k >= 0 && trophy === k);
  return m ? { kind: m.kind, weight: m.weight } : null;
}

let goalKind = '';
function hud(state: State) {
  write(purse, number(state.food));
  write(rate, state.income >= 0.05 ? `+${some(state.income)}/giây` : '');
  write(workers, number(workersOf(state)));
  const troops = soldiersOf(state);
  write(majors, number(troops));
  majorsChip.hidden = !troops;
  write(hereName, ZONES[state.zone]?.name ?? '');
  const next = goalOf(state);
  here.classList.toggle('won', !next);
  if (goalKind !== (next?.kind ?? '')) {
    goalKind = next?.kind ?? '';
    goalArt.replaceChildren(...(next ? [draw(next.kind, 64, 52)] : []));
  }
  if (next) {
    const all = might(state);
    const need = Math.max(1, Math.ceil(next.weight));
    goalFill.style.transform = `scaleX(${Math.min(1, all / next.weight)})`;
    goal.classList.toggle('enough', all >= next.weight);
    write(goalText, `${number(Math.min(all, need))}/${number(need)}`);
  }
  const ready = ROOM_IDS.filter(
    (id) =>
      state.open > ROOMS[id].zone &&
      level(state, id) < ROOMS[id].max &&
      state.food >= costOf(state, id),
  ).length;
  const gift = state.jelly > 0 && state.jelly >= perkCost(state, 'dong') ? 1 : 0;
  nestBadge.hidden = !(ready + gift);
  write(nestBadge, String(ready + gift));
  nestButton.classList.toggle('on', book.page !== null);
  const rank = level(state, 'chua');
  queenButton.hidden = rank === 0;
  const rallied = state.rally > 0;
  const share = rallied ? state.rally / rallyLasts(rank) : 1 - state.rallyIn / rallyWait(rank);
  queenButton.style.setProperty('--share', share.toFixed(3));
  queenButton.classList.toggle('ready', state.rallyIn <= 0 && !rallied);
  queenButton.classList.toggle('on', rallied);
  const far = state.open - 1;
  onward.hidden = !(state.won[state.zone] && state.zone < far) || book.page !== null;
  write(onwardName, `Sang ${ZONES[far]?.name}`);
  sweetEl.classList.toggle('on', state.sweet > 0);
}

/** Tags of what is heavy: the strength on it against what it takes. */
const tags = new Map<number, { root: HTMLElement; now: HTMLElement; bar: HTMLElement }>();

function place(state: State, dt: number) {
  const out = covered();
  tagsEl.hidden = out;
  if (out) return;
  const all = might(state);
  const live = new Set<number>();
  for (const m of state.morsels) {
    if (m.weight <= 0) continue;
    live.add(m.id);
    let tag = tags.get(m.id);
    if (!tag) {
      const now = el('b');
      const bar = el('i');
      tag = {
        root: el('div', { class: `tag${m.trophy >= 0 ? ' trophy' : ''}` }, bar, pic('kien'), now),
        now,
        bar,
      };
      tags.set(m.id, tag);
      tagsEl.append(tag.root);
    }
    const load = view.swarm.loads.get(m.id) ?? m;
    const { ry } = LOOKS[m.kind];
    const { tall, scale } = view.layout;
    const spot = view.screenOf(load.x, load.y);
    const under = (tall ? LOOKS[m.kind].rx : ry) * scale;
    const inside = m.kind === 'mam' ? 0 : Math.min(innerHeight - 22, spot.y + under + 9) - spot.y;
    tag.root.style.transform = `translate(${spot.x}px, ${spot.y + inside}px) translate(-50%, 0)`;
    const need = Math.max(1, Math.ceil(m.weight));
    write(tag.now, m.crew > 0 ? `${number(m.crew)}/${number(need)}` : number(need));
    tag.bar.style.transform = `scaleX(${Math.min(1, m.crew / m.weight)})`;
    tag.root.classList.toggle('heavy', all < m.weight);
    tag.root.classList.toggle('up', m.t > 0);
    // The tray's own tag waits until its dishes are gone.
    tag.root.hidden = m.trophy === 7 && state.morsels.some((o) => o.trophy >= 0 && o.trophy < 7);
  }
  for (const [id, { root }] of tags) {
    if (live.has(id)) continue;
    root.remove();
    tags.delete(id);
  }

  if (picked) {
    picked.left -= dt;
    if (picked.left <= 0 || !state.trails.some(({ id, gone }) => id === picked?.id && !gone))
      picked = null;
  }
  picker.hidden = !picked;
  if (picked) {
    const at = view.screenOf(picked.x, picked.y);
    picker.style.transform = `translate(${at.x}px, ${at.y}px)`;
  }

  sinceGain += dt;
  if (gained > 0 && sinceGain > 0.55) {
    rise(`+${number(Math.max(1, gained))}`, NEST.x, NEST.y - 44);
    gained = 0;
    sinceGain = 0;
  }
}

/** A number that rises from a spot of the floor. */
function rise(text: string, x: number, y: number, kind = '') {
  if (document.hidden || covered()) return;
  const at = view.screenOf(x, y);
  const node = el('span', { class: `rise ${kind}` }, text);
  node.style.left = `${at.x}px`;
  node.style.top = `${at.y}px`;
  tagsEl.append(node);
  node.addEventListener('animationend', () => node.remove());
}

let shoutTimer = 0;
function shout(title: string, text = '', big = false) {
  shoutEl.replaceChildren(el('b', {}, title), text && el('span', {}, text));
  shoutEl.className = big ? 'big' : '';
  void shoutEl.offsetWidth;
  shoutEl.classList.add('on');
  window.clearTimeout(shoutTimer);
  shoutTimer = window.setTimeout(() => shoutEl.classList.remove('on'), big ? 3600 : 1700);
}

function welcome({ away }: State) {
  if (!away) return;
  sheetEl.replaceChildren(
    el(
      'div',
      {},
      el('h2', {}, 'Đàn kiến vẫn làm'),
      el('p', {}, `Bạn đi ${span(away.seconds)}, đàn tha về`),
      el('p', { class: 'sum' }, sign('moi', 72), el('b', {}, number(away.food))),
      el(
        'button',
        {
          onclick: () => {
            sheetEl.hidden = true;
            act({ act: 'back' });
            sounds.play('haul');
          },
        },
        'Vào tổ',
      ),
    ),
  );
  sheetEl.hidden = false;
}

/** Shows, says and sounds what has just happened. */
function happen(event: Event) {
  const state = app.runner.state;
  // A hidden tab plays on, but what it did is not all shown at once on coming back.
  if (!state || document.hidden) return;
  if (!covered()) view.happen(event, state);
  const near = (rate = 1) => rate * (0.94 + Math.random() * 0.12);
  const quiet = book.page ? 0.35 : 1;
  switch (event.kind) {
    case 'trail':
      if (!event.scout) sounds.play('scent', { rate: near() });
      break;
    case 'grab':
      sounds.play('grab', { rate: near(), gain: 0.3 * quiet });
      break;
    case 'bring':
      gained += event.food;
      sounds.play('bring', { rate: near(1.05), gain: 0.32 * quiet });
      break;
    case 'lift':
      sounds.play('lift', { rate: near(), gain: quiet });
      break;
    case 'hauled': {
      const { name } = FOODS[event.food];
      if (event.trophy) {
        sounds.play('trophy');
        shout(`${name} về tổ!`, `+${number(event.worth)} mồi`, true);
      } else {
        sounds.play('haul', { rate: near(), gain: 0.8 * quiet });
        rise(`+${number(event.worth)}`, NEST.x + 30, NEST.y - 80, 'gold');
        if (event.fresh) shout(name, 'Món mới trong sổ mồi');
      }
      break;
    }
    case 'open':
      window.setTimeout(() => shout(ZONES[event.zone]?.name ?? '', 'Khu mới đã mở', true), 3300);
      break;
    case 'feast':
      window.setTimeout(() => shout('Sạch mâm!', 'Cả mâm cỗ đã về tổ', true), 3300);
      break;
    case 'foe':
      sounds.play('foe', { gain: quiet });
      shout(FOES[event.foe].name, '');
      break;
    case 'bite':
      sounds.play('bite', { rate: near(), gain: 0.6 * quiet });
      break;
    case 'beaten':
      sounds.play('beaten', { gain: quiet });
      shout(`Hạ ${FOES[event.foe].name.toLowerCase()}!`);
      break;
    case 'shadow':
      sounds.play('warn', { gain: quiet });
      break;
    case 'stomp':
      sounds.play('stomp', { gain: quiet });
      if (event.alarm) rise('Thoát!', event.x, event.y, 'safe');
      else if (event.hit) rise(`${number(event.hit)} kiến choáng`, event.x, event.y, 'hurt');
      break;
    case 'alarm':
      sounds.play('alarm');
      break;
    case 'honey':
      sounds.play('honey', { gain: 0.8 * quiet });
      break;
    case 'sweet':
      sounds.play('sweet');
      shout('Say mật!', 'Mồi về tổ được gấp 3');
      break;
    case 'rally':
      sounds.play('rally');
      break;
    case 'dug':
      sounds.play('dig', { rate: near() });
      break;
    case 'perk':
      sounds.play('honey');
      break;
    case 'went':
      view.reset();
      sounds.play('rally', { rate: 1.2, gain: 0.6 });
      shout(ZONES[state.zone]?.name ?? '', '', true);
      break;
    case 'moved':
      view.reset();
      sounds.play('trophy');
      shout(`Nhà thứ ${state.house}`, `Kiến chúa mang theo ${event.jelly} sữa chúa`, true);
      break;
    case 'no':
      sounds.play('no');
      break;
  }
}

let finger: { id: number; pts: number[]; far: number } | null = null;

canvas.addEventListener('pointerdown', (e) => {
  const state = app.runner.state;
  if (!state || finger || e.button) return;
  if (book.page) {
    book.turn(null);
    return;
  }
  const { x, y } = view.mapOf(e.clientX, e.clientY);
  const on = view.at(state, x, y);
  if (on && 'stomp' in on && on.stomp) {
    act({ act: 'alarm', x: on.stomp.x, y: on.stomp.y });
    return;
  }
  canvas.setPointerCapture(e.pointerId);
  finger = { id: e.pointerId, pts: [x, y], far: 0 };
});

canvas.addEventListener('pointermove', (e) => {
  const state = app.runner.state;
  if (!state || finger?.id !== e.pointerId) return;
  const { pts } = finger;
  for (const move of e.getCoalescedEvents?.() ?? [e]) {
    const { x, y } = view.mapOf(move.clientX, move.clientY);
    const step = Math.hypot(x - (pts.at(-2) as number), y - (pts.at(-1) as number));
    if (step < 9) continue;
    pts.push(x, y);
    finger.far += step;
  }
  if (finger.far > 26) view.sketch = trailFrom(state.zone, packed(pts), state.trails);
});

canvas.addEventListener('pointerup', (e) => {
  const state = app.runner.state;
  if (!state || finger?.id !== e.pointerId) return;
  const { pts, far } = finger;
  finger = null;
  view.sketch = null;
  if (far > 26 && pts.length >= 4) {
    act({ act: 'trail', pts: packed(pts) });
    return;
  }
  const [x = 0, y = 0] = pts;
  const on = view.at(state, x, y);
  picked = null;
  if (!on) return;
  if ('nest' in on) book.turn('to');
  else if ('trail' in on && on.trail) {
    act({ act: 'focus', trail: on.trail });
    picked = { id: on.trail, x, y, left: 3.2 };
    sounds.play('scent', { rate: 1.3 });
  } else if ('food' in on && on.food) shout(FOODS[on.food.kind].name);
  else if ('foe' in on && on.foe) shout(on.foe);
});
canvas.addEventListener('pointercancel', (e) => {
  if (finger?.id !== e.pointerId) return;
  finger = null;
  view.sketch = null;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
  if (!app.runner.state || e.repeat || e.target instanceof HTMLButtonElement) return;
  if (e.key === 'Escape') book.turn(null);
  else if (e.key === ' ') act({ act: 'rally' });
  else if (e.key === 'Tab' || e.key === 'e') {
    e.preventDefault();
    book.turn(book.page ? null : 'to');
  }
});

function autoplay(state: State, dt: number) {
  sinceAuto += dt;
  if (sinceAuto < 1) return;
  sinceAuto = 0;
  for (const input of decide(state, true)) app.act(input);
}

/** `?demo&zone=<0-5>&food=<n>` starts there, with a nest dug for that much food. */
function prepare(state: State) {
  const zone = Number(params.get('zone') ?? 0);
  const game = new AntGame();
  if (params.has('food')) {
    state.open = ZONES.length;
    state.food = Number(params.get('food'));
    for (let i = 0; i < 400; i++) {
      const dig = decide(state).find(({ act }) => act === 'dig');
      if (!dig) break;
      game.step(state, [dig], () => {});
    }
  }
  if (!zone && !params.has('food')) return;
  state.open = zone + 1;
  state.zone = -1;
  game.step(state, [{ act: 'go', zone }], () => {});
}

function skip(seconds: number, auto: boolean) {
  const state = app.runner.state;
  if (!state || !params.has('demo')) return;
  const game = new AntGame();
  for (let i = 0; i < seconds * 10; i++)
    game.step(state, auto && i % 12 === 0 ? decide(state, true) : [], () => {});
}

const resize = () => view.resize(innerWidth, innerHeight);
window.addEventListener('resize', resize);
resize();
void Promise.all([
  view.ready,
  document.fonts.load('700 16px "Baloo 2"'),
  document.fonts.load('700 16px "Baloo 2"', 'ổ'),
]).finally(() => app.start());

declare global {
  interface Window {
    danKien: {
      /** Where a spot of the map is on the screen, for browser tests. */
      at(x: number, y: number): { x: number; y: number };
      /** Plays on this many seconds at once, in `?demo`; `auto` lets the computer play them. */
      skip(seconds: number, auto?: boolean): void;
      state(): State | null;
    };
  }
}
window.danKien = {
  at: (x, y) => view.screenOf(x, y),
  skip: (seconds, auto = true) => skip(seconds, auto),
  state: () => app.runner.state,
};

/** What a new player is shown of the floor: the nest, and the heap that the first trail goes to. */
const heapBox = () => {
  const heap = app.runner.state?.morsels.find(({ left }) => left > 0);
  return heap ? boxAround(view.screenOf(heap.x, heap.y), 84 * view.layout.scale + 24) : null;
};
const nestBox = () => boxAround(view.screenOf(NEST.x, NEST.y), 170 * view.layout.scale + 16);
const onFloor = () => !!app.runner.state && !book.page && sheetEl.hidden;

createGuide({
  id: 'dan-kien',
  known: () => (app.runner.state?.open ?? 0) > 1 || (app.runner.state?.house ?? 0) > 1,
  hold: app.wait,
  steps: [
    {
      text: 'Kéo từ tổ tới đống mồi để vạch đường cho kiến.',
      at: () => {
        const heap = heapBox();
        return heap && [nestBox(), heap];
      },
      hand: 'drag',
      when: onFloor,
      done: () => app.runner.state?.trails.some(({ gone }) => !gone),
    },
    {
      text: 'Đủ mồi rồi, vào tổ thôi.',
      at: '.big.nest',
      when: () => onFloor() && !nestBadge.hidden,
      done: () => book.page === 'to',
    },
    {
      text: 'Đào phòng này để đàn kiến đông hơn.',
      at: '.room .price:not(.poor)',
      when: () => book.page === 'to',
      change: () => Object.values(app.runner.state?.rooms ?? {}).join(),
    },
    {
      text: 'Mồi lớn phải đủ chừng này kiến mới khiêng nổi.',
      at: () => {
        const whole = document.querySelector('.tag:not(.trophy, .heavy)');
        if (!whole) return null;
        const { x, y, width, height } = whole.getBoundingClientRect();
        return { x: x - 14, y: y - 44, w: width + 28, h: height + 54 };
      },
      when: onFloor,
    },
    {
      text: 'Đàn đủ sức khiêng món này về tổ là mở được khu mới.',
      at: '.here',
      when: onFloor,
    },
  ],
});
