/**
 * Tiệm Thuốc Bắc's client, HTML and SVG. `createSoloApp` runs the rules; this file keeps what is being
 * put together (`mix`), cooks it on its own clock and sends the brew when the pot comes off the fire.
 */
import { createGuide, hubCorner } from '@xomdao/bridge';
import { createSoloApp } from '@xomdao/solo/client';
import { RAWS, RECIPES } from '../server/game/content.js';
import { HerbGame } from '../server/game/HerbGame.js';
import {
  BASES,
  type Base,
  type Event,
  FIRES,
  MOST_ITEMS,
  type State,
  TIMES,
} from '../server/game/model.js';
import { hasItem, isNear, isUsed, nameOf, recipeOf, total, won } from '../server/game/rules.js';
import { icon, TINT } from './art.js';
import { Book } from './book.js';
import { el, pic } from './dom.js';
import { dragFrom, type Held, holding } from './drag.js';
import { Fx } from './fx.js';
import { Hearth } from './hearth.js';
import { Scale } from './heat.js';
import { type Box, type Layout, layout } from './layout.js';
import { BASE_LORE, FIRE_LORE, LORE, type Lore } from './lore.js';
import {
  face,
  fan,
  flame,
  glyph,
  herbs,
  jug,
  kettle,
  type Mood,
  paddle,
  room,
  stove,
} from './scene.js';
import { sounds } from './sound.js';
import { BASE_NAMES, FIRE_NAMES, saying, timeName } from './words.js';

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const stageEl = byId('stage');
const basesEl = byId('bases');
const firesEl = byId('fires');
const slotsEl = byId('slots');
const potEl = byId('pot');
const incenseEl = byId('incense');
const cookButton = byId<HTMLButtonElement>('cook');
const talkEl = byId('talk');
const noteEl = byId('note');
const drawersEl = byId('drawers');
const tabsEl = byId('tabs');
const cardEl = byId('card');
const bookButton = byId('open-book');

const params = new URLSearchParams(location.search);
const fx = new Fx(byId<HTMLCanvasElement>('fx'));
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const part = (html: string) => pic(html, 'part');
const flamesEl = el('canvas', { class: 'flames' });
const soupEl = el('canvas', { class: 'soup' });
const floatsEl = el('div', { class: 'floats' });
potEl.append(
  part(stove()),
  flamesEl,
  pic(kettle(), 'part kettle'),
  soupEl,
  pic(paddle(), 'paddle'),
  floatsEl,
  el('i', { class: 'aim' }),
);
const hearth = new Hearth(flamesEl, soupEl, byId('glow'));
const scale = new Scale(firesEl, { free: () => !cooking && !lifted, set: setFire });

/** How long the pot takes from one mark of the incense to the next (s). */
const MARK = 1.5;
const LIQUID: Record<Base, string> = {
  kho: '#4a2a1c',
  nuoc: '#8cc4d8',
  ruou: '#e6dcc0',
  dau: '#e2b332',
};

/** What is being put together; it stays after a brew that failed, so that one thing can be changed. */
const mix = { base: 'nuoc' as Base, fire: 1, items: [] as string[] };
let cooking: { at: number; mark: number } | null = null;
/** The pot is off the fire and its brew on the way to the rules. */
let lifted = false;
/** The pot's colour as it is and as it will be, and the steam not let out yet. */
let shade = channels(LIQUID.nuoc);
let shadeTo = shade;
let steam = 0;
let shelf: 'raw' | 'made' = 'raw';
/** Finished goods that came to the shelf while it was turned away. */
let freshGoods = false;
let clue = -1;
let place: Layout = layout(innerWidth, innerHeight, hubCorner());
let ending = false;

const book = new Book(byId('book'), {
  close: () => {
    sounds.play('page');
    book.hide();
  },
  hint: (id) => app.act({ act: 'hint', id }),
  turn: () => sounds.play('page', { gain: 0.6 }),
});

const app = createSoloApp({
  game: new HerbGame(),
  demoOptions: undefined,
  onRun(state) {
    if (params.has('demo')) prepare(state);
    cooking = null;
    lifted = false;
    ending = false;
    mix.items = mix.items.filter((id) => hasItem(state, id));
    cardEl.hidden = true;
    book.hide();
    document.body.classList.remove('cooking');
    clue = -1;
    drawShelf(state);
    drawMix();
    drawCount(state);
    nextClue();
    tellItem(RAWS[0]?.id ?? '');
  },
  onEvent: happen,
  onFrame(state, dt) {
    if (state && cooking && !waits()) cook(dt);
    drawPot(dt);
    fx.draw(dt);
  },
  onOver(_state, replayed) {
    ending = true;
    if (replayed) showEnd();
  },
  onPause() {},
  onSettings(settings) {
    sounds.apply(settings);
    fx.low = settings.graphics === 'low' || params.has('low');
    hearth.low = fx.low || calm.matches;
    document.body.classList.toggle('low', fx.low);
  },
  onHidden: (hidden) => sounds.setHidden(hidden),
  background: true,
});

/** `?demo&found=<n>` starts with the first `n` recipes that can be made found. */
function prepare(state: State) {
  const n = Math.min(Number(params.get('found') ?? 0), RECIPES.length - 1);
  while (state.found.length < n) {
    const next = RECIPES.find((r) => isNear(state, r));
    if (!next) break;
    state.found.push(next.id);
  }
}

// ---------------------------------------------------------------- the mix

const free = () => !!app.runner.state && !cooking && !lifted;

/** Puts an ingredient in the pot, its picture coming from `from`; false if it can't go in. */
function add(id: string, from: DOMRect): boolean {
  const state = app.runner.state;
  if (!state || !free() || !hasItem(state, id) || mix.items.includes(id)) return false;
  if (mix.items.length >= MOST_ITEMS) {
    say('sad', 'Ông lang', 'Nồi chỉ chứa bốn vị thôi.');
    sounds.play('close');
    nudge(slotsEl);
    return false;
  }
  mix.items.push(id);
  sounds.play('pick', { rate: 0.94 + Math.random() * 0.12 });
  drawMix();
  const float = floatOf(id);
  if (!float) return true;
  const far = Math.abs(from.y - float.getBoundingClientRect().y) + Math.abs(from.x - place.pot.x);
  fly(id, from, float.getBoundingClientRect(), Math.min(420, 220 + far * 0.4), float, () => {
    const { x, y } = mouth();
    sounds.play('drop', { rate: 0.9 + mix.items.length * 0.07 });
    if (mix.base !== 'kho') fx.splash(x, y, place.u, LIQUID[mix.base], 9);
    potEl.animate([{ scale: 1 }, { scale: '1.02 0.98' }, { scale: 1 }], { duration: 160 });
  });
  return true;
}

function remove(id: string) {
  const at = mix.items.indexOf(id);
  if (at < 0 || !free()) return;
  mix.items.splice(at, 1);
  sounds.play('back');
  drawMix();
}

function setBase(base: Base, from?: DOMRect) {
  if (!free()) return;
  tell(jug(base), BASE_NAMES[base], BASE_LORE[base]);
  if (mix.base === base) return;
  mix.base = base;
  sounds.play(base === 'kho' ? 'back' : 'pour');
  drawMix();
  const button = basesEl.querySelector(`[data-base="${base}"]`);
  if (base === 'kho')
    potEl.animate([{}, { rotate: '-7deg' }, { rotate: '5deg' }, {}], { duration: 380 });
  else if (button) pour(base, from ?? button.getBoundingClientRect());
}

/** The jug goes to the pot, tips and pours. */
function pour(base: Base, from: DOMRect) {
  const { x, y } = mouth();
  const { u } = place;
  const size = 58 * u;
  const it = pic(jug(base), 'flying');
  Object.assign(it.style, { width: `${size}px`, left: '0', top: '0' });
  const stream = el('i', { class: 'stream' });
  Object.assign(stream.style, {
    left: `${x - 13 * u}px`,
    top: `${y - 60 * u}px`,
    width: `${9 * u}px`,
    height: `${60 * u}px`,
    background: LIQUID[base],
  });
  document.body.append(stream, it);
  const at = (px: number, py: number, turn: number, scaled = 1) => ({
    transform: `translate(${px - size / 2}px, ${py - size / 2}px) rotate(${turn}deg) scale(${scaled})`,
  });
  const over = [x - 40 * u, y - 62 * u] as const;
  it.animate(
    [
      at(from.x + from.width / 2, from.y + from.height / 2, 0, 0.7),
      { ...at(over[0], over[1], 0), offset: 0.3 },
      { ...at(over[0], over[1], 68), offset: 0.45 },
      { ...at(over[0], over[1] - 3 * u, 80), offset: 0.8, opacity: 1 },
      { ...at(over[0] - 14 * u, over[1] - 6 * u, 20), opacity: 0 },
    ],
    { duration: 820, easing: 'ease-in-out' },
  ).onfinish = () => it.remove();
  stream.animate(
    [
      { transform: 'scaleY(0)', transformOrigin: '50% 0' },
      { transform: 'scaleY(1)', transformOrigin: '50% 0', offset: 0.25 },
      { transform: 'scaleY(1)', transformOrigin: '50% 100%', offset: 0.7 },
      { transform: 'scaleY(0)', transformOrigin: '50% 100%' },
    ],
    { duration: 430, delay: 330, fill: 'both' },
  ).onfinish = () => stream.remove();
  for (const ms of [430, 560, 690])
    window.setTimeout(() => fx.splash(x - 9 * u, y, u * 0.8, LIQUID[base], 6), ms);
}

function setFire(fire: number) {
  if (!free()) return;
  tell(flame(fire), FIRE_NAMES[fire] ?? '', FIRE_LORE[fire]);
  if (mix.fire === fire) return;
  const less = fire < mix.fire;
  mix.fire = fire;
  sounds.play(fire ? 'fire' : 'close', { rate: 0.9 + fire * 0.1 });
  drawMix();
  const { x, y, w, h } = place.pot;
  if (!fire) fx.smoke(x + w / 2, y + h * 0.7, place.u * 0.7, '#b8b0a8');
  if (less) return;
  byId('fan').classList.remove('wave');
  void byId('fan').offsetWidth;
  byId('fan').classList.add('wave');
}

const floatOf = (id: string) =>
  [...floatsEl.children].find((it) => (it as HTMLElement).dataset.id === id) as
    | HTMLElement
    | undefined;

/** Shows what the pot holds afloat; what was there already goes on bobbing. */
function drawFloats() {
  for (const it of [...floatsEl.children] as HTMLElement[])
    if (!mix.items.includes(it.dataset.id ?? '')) it.remove();
  for (const id of mix.items)
    if (!floatOf(id)) floatsEl.append(el('i', { class: 'float', data: { id }, html: icon(id) }));
}

/** Shows the mix on the jugs, the fire, the slots, the pot and the shelf. */
function drawMix() {
  for (const button of basesEl.querySelectorAll<HTMLElement>('button'))
    button.setAttribute('aria-pressed', String(button.dataset.base === mix.base));
  scale.show(mix.fire);
  drawFloats();
  stageEl.dataset.fire = String(mix.fire);
  stageEl.dataset.base = mix.base;
  slotsEl.replaceChildren(
    ...Array.from({ length: MOST_ITEMS }, (_, i) => {
      const id = mix.items[i];
      return id
        ? el('button', {
            class: 'slot full',
            label: `Bỏ ${nameOf(id)} ra`,
            html: icon(id),
            data: { in: id },
            onclick: () => remove(id),
          })
        : el('span', { class: 'slot' });
    }),
  );
  for (const tile of drawersEl.querySelectorAll<HTMLElement>('[data-item]'))
    tile.setAttribute('aria-pressed', String(mix.items.includes(tile.dataset.item ?? '')));
  cookButton.disabled = mix.items.length === 0 || lifted;
  cookButton.textContent = cooking ? 'Nhấc nồi' : 'Nấu';
  if (!cooking) colour(0);
}

function channels(hex: string) {
  return [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
}

/** Turns the pot's colour `t` of the way from what was poured in to what the ingredients make of it. */
function colour(t: number) {
  const tints = mix.items.map((id) => TINT[id]).filter((c) => c !== undefined);
  const from = channels(LIQUID[mix.base]);
  const all = tints.map(channels);
  const to = from.map((c, k) =>
    all.length ? all.reduce((sum, tint) => sum + (tint[k] ?? 0), 0) / all.length : c,
  );
  const dark = mix.fire === 3 ? 1 - t * 0.3 : 1;
  const share = 0.14 + t * 0.7;
  shadeTo = from.map((c, k) => (c + ((to[k] ?? c) - c) * share) * dark);
}

/** The fire, the soup and the steam, always on the move. */
function drawPot(dt: number) {
  const wet = mix.base !== 'kho';
  const near = 1 - Math.exp(-dt * 5);
  shade = shade.map((c, k) => c + ((shadeTo[k] ?? c) - c) * near);
  hearth.draw(dt, {
    fire: scale.value,
    soup: wet ? `rgb(${shade.map(Math.round).join(' ')})` : null,
    cooking: !!cooking,
  });
  const { heat } = hearth;
  if (wet) steam += dt * (heat * heat * (cooking ? 2.2 : 0.9) + (cooking ? 3 : 0));
  else if (cooking) steam += dt * mix.fire * 4;
  const { x, y } = mouth();
  for (; steam >= 1; steam--)
    if (heat > 0.3) fx.steam(x, y - 4 * place.u, place.u, wet ? '#ffffff' : '#d8c8b4');
}

// ---------------------------------------------------------------- cooking

/** The middle of the pot's mouth, in px of the window. */
function mouth() {
  const { x, y, w, h } = place.pot;
  return { x: x + w / 2, y: y + h * 0.17 };
}

function startCooking() {
  if (cooking || lifted || !mix.items.length || !app.runner.state) return;
  const { x, y } = mouth();
  cooking = { at: 0, mark: 0 };
  document.body.classList.add('cooking');
  sounds.play('drop', { rate: 0.8 });
  if (mix.base !== 'kho') fx.splash(x, y, place.u, LIQUID[mix.base], 14);
  incenseEl.replaceChildren(
    ...Array.from({ length: TIMES }, (_, i) => el('span', {}, timeName(mix.fire, i))),
    el('i', { class: 'stick' }),
    el('i', { class: 'tip' }),
  );
  incenseEl.hidden = false;
  incenseEl.dataset.mark = '0';
  drawMix();
  if (mix.fire && mix.base !== 'kho')
    sounds.play('boil', { delay: 300, gain: 0.5 + mix.fire * 0.2 });
}

function cook(dt: number) {
  if (!cooking) return;
  cooking.at += dt;
  const t = Math.min(1, cooking.at / (MARK * TIMES));
  incenseEl.style.setProperty('--burnt', String(t));
  colour(t);
  const mark = Math.min(TIMES - 1, Math.floor(cooking.at / MARK));
  if (mark !== cooking.mark) {
    cooking.mark = mark;
    incenseEl.dataset.mark = String(mark);
    sounds.play('mark', { rate: 1 + mark * 0.12 });
    if (mix.fire && mix.base !== 'kho') sounds.play('boil', { gain: 0.5 + mix.fire * 0.2 });
  }
  if (t >= 1) lift();
}

function lift() {
  if (!cooking) return;
  const time = cooking.mark;
  cooking = null;
  lifted = true;
  sounds.play('lift');
  app.act({ act: 'brew', base: mix.base, fire: mix.fire, time, items: [...mix.items] });
}

// ---------------------------------------------------------------- what came of it

function happen(event: Event) {
  const state = app.runner.state;
  if (!state) return;
  if (event.kind === 'hint') {
    sounds.play('hint');
    book.draw(state);
    return;
  }
  lifted = false;
  document.body.classList.remove('cooking');
  incenseEl.hidden = true;
  const { verdict } = event;
  const { x, y } = mouth();
  if (verdict.kind === 'new') {
    mix.items = [];
    fx.burst(x, y, place.u, ['#ffd65a', '#fff3c0', '#e8602e', '#8fd0a8'], 46);
    sounds.play('found', { delay: 120 });
    say('happy', 'Ông lang', `Ra rồi! ${nameOf(verdict.id)}!`);
    clue = -1;
    if (isUsed(verdict.id)) freshGoods = shelf !== 'made';
    drawShelf(state);
    drawMix();
    drawCount(state);
    const fresh = event.raws[0] ?? (isUsed(verdict.id) ? verdict.id : null);
    if (fresh) tellItem(fresh);
    showCard(verdict.id, event.points, event.raws);
    return;
  }
  const text = saying(verdict, state.brews);
  if (verdict.kind === 'known') {
    mix.items = [];
    rise(verdict.id);
    sounds.play('known');
    say('calm', 'Ông lang', text);
  } else {
    const near = verdict.kind !== 'none';
    fx.smoke(x, y - 6 * place.u, place.u, near ? '#e9d9a8' : '#4d4640');
    sounds.play(near ? 'close' : 'fail');
    say(near ? 'calm' : 'sad', 'Ông lang', text);
    potEl.classList.remove('shake');
    void potEl.offsetWidth;
    potEl.classList.add('shake');
    if (verdict.kind === 'base') nudge(basesEl);
    if (verdict.kind === 'fire') nudge(firesEl);
    if (verdict.kind === 'time') nudge(cookButton);
    if (verdict.kind === 'less' || verdict.kind === 'more') nudge(slotsEl);
  }
  drawMix();
}

/** A finished good comes up out of the pot and is gone. */
function rise(id: string) {
  const { x, y } = mouth();
  const size = 84 * place.u;
  const it = pic(icon(id), 'flying');
  Object.assign(it.style, { width: `${size}px`, left: `${x - size / 2}px`, top: `${y - size}px` });
  document.body.append(it);
  it.animate(
    [
      { transform: 'translateY(40%) scale(0.3)', opacity: 0 },
      { transform: 'translateY(-20%) scale(1.05)', opacity: 1, offset: 0.3 },
      { transform: 'translateY(-25%) scale(1)', opacity: 1, offset: 0.75 },
      { transform: 'translateY(-60%) scale(0.9)', opacity: 0 },
    ],
    { duration: 1300, easing: 'ease-out' },
  ).onfinish = () => it.remove();
}

/** Carries a picture from one place to another and shows it there on arrival. */
function fly(
  id: string,
  from: DOMRect,
  to: DOMRect,
  ms: number,
  target: HTMLElement,
  then?: () => void,
) {
  const size = Math.min(from.width, from.height) * 0.9;
  const it = pic(icon(id), 'flying');
  const [x0, y0] = [from.x + from.width / 2 - size / 2, from.y + from.height / 2 - size / 2];
  const [x1, y1] = [to.x + to.width / 2 - size / 2, to.y + to.height / 2 - size / 2];
  Object.assign(it.style, { width: `${size}px`, left: `${x0}px`, top: `${y0}px` });
  document.body.append(it);
  target.classList.add('coming');
  const [dx, dy] = [x1 - x0, y1 - y0];
  it.animate(
    [
      { transform: 'translate(0, 0)' },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 40 * place.u}px) rotate(12deg)` },
      { transform: `translate(${dx}px, ${dy}px) scale(${to.width / size})` },
    ],
    { duration: ms, easing: 'ease-in-out' },
  ).onfinish = () => {
    it.remove();
    target.classList.remove('coming');
    then?.();
  };
}

// ---------------------------------------------------------------- what is known of things

function tell(picture: string, name: string, lore: Lore | undefined) {
  if (!lore) return;
  noteEl.replaceChildren(
    pic(picture),
    el(
      'p',
      {},
      el('b', {}, name),
      el('i', { class: 'taste' }, lore.taste),
      el('span', {}, lore.text),
    ),
  );
}
const tellItem = (id: string) => tell(icon(id), nameOf(id), LORE[id]);

/** Tells of whatever is pointed at, pressed or reached by keys in `root`. */
function tellOf(root: HTMLElement) {
  const look = (e: globalThis.Event) => {
    if (holding() || !(e.target instanceof Element)) return;
    if (e instanceof PointerEvent && e.type === 'pointerover' && e.pointerType !== 'mouse') return;
    const { item, in: put, base } = e.target.closest<HTMLElement>('button')?.dataset ?? {};
    const id = item ?? put;
    if (id) tellItem(id);
    else if (base) tell(jug(base as Base), BASE_NAMES[base as Base], BASE_LORE[base as Base]);
  };
  for (const type of ['pointerover', 'pointerdown', 'focusin']) root.addEventListener(type, look);
}

function nudge(target: HTMLElement) {
  target.classList.remove('nudge');
  void target.offsetWidth;
  target.classList.add('nudge');
}

// ---------------------------------------------------------------- words

function say(mood: Mood, who: string, words: string) {
  const faceEl = byId('face');
  if (faceEl.dataset.mood !== mood) {
    faceEl.dataset.mood = mood;
    faceEl.innerHTML = face(mood);
  }
  byId('who').textContent = who;
  byId('words').textContent = words;
  talkEl.classList.remove('spoken');
  void talkEl.offsetWidth;
  talkEl.classList.add('spoken');
}

/** Lets the next guest ask for something that can be made. */
function nextClue() {
  const state = app.runner.state;
  if (!state) return;
  const near = RECIPES.filter((r) => isNear(state, r));
  if (!near.length) return;
  clue = (clue + 1) % near.length;
  say('calm', 'Khách hỏi', near[clue]?.clue ?? '');
}

// ---------------------------------------------------------------- the shelf

function drawCount(state: State) {
  bookButton.replaceChildren(
    pic(glyph('book')),
    el('span', {}, `${state.found.length}/${RECIPES.length}`),
  );
  bookButton.setAttribute(
    'aria-label',
    `Sổ thuốc: ${state.found.length} trên ${RECIPES.length} bài`,
  );
}

/** A tap on a drawer: in it goes, or back out. */
function take(id: string, drawer: HTMLElement) {
  if (mix.items.includes(id)) remove(id);
  else add(id, drawer.getBoundingClientRect());
}

function drawShelf(state: State) {
  const tab = (id: 'raw' | 'made', name: string, dot: boolean) => {
    const button = el(
      'button',
      {
        class: dot ? 'tab dot' : 'tab',
        data: { shelf: id },
        onclick: () => {
          if (shelf === id) return;
          shelf = id;
          if (id === 'made') freshGoods = false;
          sounds.play('page', { gain: 0.7 });
          drawersEl.scrollTo(0, 0);
          const now = app.runner.state;
          if (now) drawShelf(now);
          drawMix();
        },
      },
      name,
    );
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-selected', String(shelf === id));
    return button;
  };
  tabsEl.replaceChildren(tab('raw', 'Vị thuốc', false), tab('made', 'Đã chế', freshGoods));

  const all =
    shelf === 'raw' ? RAWS.map((r) => r.id) : RECIPES.filter((r) => isUsed(r.id)).map((r) => r.id);
  const there = all.filter((id) => hasItem(state, id));
  if (shelf === 'made') there.sort((a, b) => state.found.indexOf(b) - state.found.indexOf(a));
  const closed = all.length - there.length;
  drawersEl.replaceChildren(
    ...there.map((id) => {
      const drawer: HTMLButtonElement = el(
        'button',
        { class: 'drawer', data: { item: id }, onclick: () => take(id, drawer) },
        pic(icon(id)),
        el('span', { class: 'label' }, nameOf(id)),
      );
      return drawer;
    }),
    ...Array.from({ length: closed }, () =>
      el('span', { class: 'drawer shut' }, el('i', { class: 'ring' })),
    ),
  );
}

// ---------------------------------------------------------------- the card of a new recipe, and the end

function showCard(id: string, points: number, raws: readonly string[]) {
  const recipe = recipeOf(id);
  if (!recipe) return;
  const last = app.runner.state !== null && won(app.runner.state);
  const shelfNote = isUsed(id) ? 'Đã lên kệ' : null;
  cardEl.replaceChildren(
    el('div', { class: 'rays' }),
    el(
      'div',
      { class: 'card' },
      pic(icon(id), 'pic prize'),
      el('h2', {}, recipe.name),
      el('p', {}, recipe.note),
      el('p', { class: 'gain' }, el('b', {}, `+${points}`), shelfNote && el('span', {}, shelfNote)),
      raws.length > 0 &&
        el(
          'div',
          { class: 'wares' },
          el('h3', {}, 'Hàng mới về'),
          ...raws.map((raw) => el('span', { class: 'ware' }, pic(icon(raw)), nameOf(raw))),
        ),
      el('button', { class: 'go', onclick: closeCard }, last ? 'Mở cuốn sổ' : 'Nấu tiếp'),
    ),
  );
  if (raws.length) sounds.play('wares', { delay: 900 });
  cardEl.hidden = false;
  cardEl.querySelector<HTMLElement>('.go')?.focus({ preventScroll: true });
}

function closeCard() {
  cardEl.hidden = true;
  sounds.play('page', { gain: 0.6 });
  if (ending) showEnd();
  else nextClue();
}

function showEnd() {
  const state = app.runner.state;
  if (!state || !won(state)) return;
  sounds.play('win');
  const rows = RECIPES.map((r) => pic(icon(r.id)));
  cardEl.replaceChildren(
    el('div', { class: 'rays' }),
    el(
      'div',
      { class: 'card end' },
      el('h2', {}, 'Cuốn sổ đã đầy'),
      el('p', {}, `Đủ ${RECIPES.length} bài sau ${state.brews} nồi.`),
      el('div', { class: 'all' }, ...rows),
      el('p', { class: 'gain' }, el('b', {}, `${total(state)} điểm`)),
      el('button', { class: 'go', onclick: () => app.finish() }, 'Xem kết quả'),
    ),
  );
  cardEl.hidden = false;
}

// ---------------------------------------------------------------- the room

function build() {
  byId('room').innerHTML = room();
  byId('herbs').innerHTML = herbs();
  byId('fan').innerHTML = fan();
  basesEl.replaceChildren(
    ...BASES.map((base) =>
      el(
        'button',
        { data: { base }, onclick: () => setBase(base) },
        pic(jug(base)),
        el('span', {}, BASE_NAMES[base]),
      ),
    ),
  );
}

function resize() {
  place = layout(innerWidth, innerHeight, hubCorner());
  const lay = (target: HTMLElement, { x, y, w, h }: Box, off = { x: 0, y: 0 }) =>
    Object.assign(target.style, {
      left: `${x - off.x}px`,
      top: `${y - off.y}px`,
      width: `${w}px`,
      height: `${h}px`,
    });
  document.documentElement.style.setProperty('--u', `${place.u}px`);
  document.body.classList.toggle('tall', place.tall);
  lay(stageEl, place.stage);
  lay(byId('cabinet'), place.cabinet);
  lay(tabsEl, place.tabs, place.cabinet);
  lay(bookButton, place.book);
  lay(talkEl, place.talk);
  lay(basesEl, place.bases);
  lay(potEl, place.pot);
  lay(byId('glow'), place.pot);
  lay(slotsEl, place.slots);
  lay(incenseEl, place.slots);
  lay(byId('fan'), place.fan);
  lay(firesEl, place.fires);
  lay(cookButton, place.cook);
  byId('cabinet').style.setProperty('--top', `${place.note.y + place.note.h - place.cabinet.y}px`);
  lay(noteEl, place.note, place.cabinet);
  noteEl.style.setProperty('--f', `${place.note.h * (place.note.w < 340 ? 0.17 : 0.222)}px`);
  drawersEl.style.setProperty('--lanes', String(place.lanes));
  drawersEl.style.setProperty('--tile', `${place.tile}px`);
  hearth.resize(place.u);
  fx.resize(innerWidth, innerHeight);
}

/** Over the pot or its slots, with some to spare: where a thing let go falls in. */
function overPot({ x, y }: { x: number; y: number }) {
  const { pot, slots, u } = place;
  return (
    x > pot.x - 18 * u && x < pot.x + pot.w + 18 * u && y > slots.y - 24 * u && y < pot.y + pot.h
  );
}
const dragging = {
  start(held: Held) {
    document.body.classList.add('dragging');
    sounds.play('pick', { rate: 1.1, gain: 0.6 });
    if (held.id in LORE) tellItem(held.id);
  },
  move: (at: { x: number; y: number }) => potEl.classList.toggle('over', overPot(at)),
  end() {
    document.body.classList.remove('dragging');
    potEl.classList.remove('over');
  },
};
dragFrom(drawersEl, {
  ...dragging,
  what({ dataset: { item } }) {
    if (!item || !free() || mix.items.includes(item)) return null;
    return { id: item, html: icon(item), size: Math.max(64, place.tile) };
  },
  scrolls: () => (place.tall ? 'x' : 'y'),
  drop: ({ id }, box, at) => overPot(at) && add(id, box),
});
dragFrom(slotsEl, {
  ...dragging,
  what: ({ dataset: { in: id } }) =>
    id && free() ? { id, html: icon(id), size: 60 * place.u } : null,
  drop({ id }, _box, at) {
    if (overPot(at)) return false;
    remove(id);
    return true;
  },
});
dragFrom(basesEl, {
  ...dragging,
  what: ({ dataset: { base } }) =>
    base && free() ? { id: base, html: jug(base as Base), size: 60 * place.u } : null,
  drop({ id }, box, at) {
    if (!overPot(at) || mix.base === id) return false;
    setBase(id as Base, box);
    return true;
  },
});
tellOf(drawersEl);
tellOf(basesEl);
tellOf(slotsEl);
cookButton.addEventListener('click', () => (cooking ? lift() : startCooking()));
byId('fan').addEventListener('click', () => setFire((mix.fire + 1) % FIRES));
talkEl.addEventListener('click', () => {
  sounds.play('page', { gain: 0.6 });
  nextClue();
});
bookButton.addEventListener('click', () => {
  const state = app.runner.state;
  if (!state || cooking || lifted) return;
  sounds.play('page');
  const near = RECIPES.filter((r) => isNear(state, r));
  book.show(state, byId('who').textContent === 'Khách hỏi' ? near[clue]?.id : undefined);
});
cardEl.addEventListener('click', (e) => {
  if (e.target !== cardEl) return;
  if (cardEl.querySelector('.end')) return;
  closeCard();
});
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.repeat) return;
  if (book.open) book.hide();
});
window.addEventListener('resize', resize);

build();
resize();
say('calm', 'Ông lang', '');
const fonts = Promise.all([
  document.fonts.load('900 16px Alegreya', 'Sổ thuốc'),
  document.fonts.load('500 16px "Alegreya Sans"', 'Khách hỏi'),
  document.fonts.load('800 16px "Alegreya Sans"', 'Nấu'),
]);
if (params.has('splash'))
  void Promise.all([fonts, import('./splash.js')]).then(([, it]) => it.stage());
else void fonts.finally(() => app.start());

declare global {
  interface Window {
    thuocBac: {
      state(): State | null;
      /** Sets the mix at once, for pictures and browser tests. */
      set(base: Base, fire: number, items: string[]): void;
    };
  }
}
/** The step to lift the pot is being read: the incense waits at its first mark. */
const waits = () => guide.step === LIFT && !!cooking && cooking.at > MARK * 0.6;
const LIFT = 5;
const brewing = () => free() && !book.open && cardEl.hidden;
const guide = createGuide({
  id: 'thuoc-bac',
  known: () => !!app.runner.state?.brews,
  steps: [
    {
      text: 'Kéo gừng thả vào nồi.',
      at: ['[data-item="gung"]', '#pot .kettle g'],
      hand: 'drag',
      when: brewing,
      done: () => mix.items.includes('gung'),
    },
    {
      text: 'Nhãn này kể về vị vừa cầm. Muốn đoán bài thì đọc nó.',
      at: '#note',
      when: brewing,
    },
    {
      text: 'Thêm đường phèn.',
      at: ['[data-item="duong"]', '#pot .kettle g'],
      hand: 'drag',
      when: brewing,
      done: () => mix.items.includes('duong'),
    },
    {
      text: 'Kéo lửa về mức vừa.',
      at: ['#fires .knob', '[data-fire="2"]'],
      hand: 'drag',
      when: () => brewing() && (mix.fire !== 2 || scale.held),
      done: () => mix.fire === 2 && !scale.held,
    },
    {
      text: 'Bấm Nấu.',
      at: '#cook',
      when: () => brewing() && mix.items.length > 0,
      done: () => !!cooking || lifted,
    },
    {
      text: 'Nhang còn ở đoạn Nhanh thì nhấc nồi. Mỗi bài nấu lâu mau khác nhau.',
      at: ['#cook', '#incense'],
      when: () => !!cooking,
      done: () => !cooking,
    },
    {
      text: 'Bài tìm được nằm trong sổ, chưa ra thì sổ có gợi ý.',
      at: '#open-book',
      when: () => brewing() && !!app.runner.state?.brews,
    },
  ],
});

window.thuocBac = {
  state: () => app.runner.state,
  set(base, fire, items) {
    Object.assign(mix, { base, fire, items: [...items] });
    drawMix();
  },
};
