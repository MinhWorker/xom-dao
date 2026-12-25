/**
 * Tiệm Thuốc Bắc's client, HTML and SVG. `createSoloApp` runs the rules; this file keeps what is being
 * put together (`mix`), cooks it on its own clock and sends the brew when the pot comes off the fire.
 */
import { hubCorner } from '@xomdao/bridge';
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
import { Fx } from './fx.js';
import { type Box, type Layout, layout } from './layout.js';
import { face, fan, flame, glyph, jug, type Mood, paddle, room, stove } from './scene.js';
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
const drawersEl = byId('drawers');
const tabsEl = byId('tabs');
const cardEl = byId('card');
const bookButton = byId('open-book');

const params = new URLSearchParams(location.search);
const fx = new Fx(byId<HTMLCanvasElement>('fx'));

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
let cooking: { at: number; mark: number; steam: number } | null = null;
/** The pot is off the fire and its brew on the way to the rules. */
let lifted = false;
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
  },
  onEvent: happen,
  onFrame(state, dt) {
    if (state && cooking) cook(dt);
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

function put(id: string, from: HTMLElement) {
  const state = app.runner.state;
  if (!state || cooking || lifted || !hasItem(state, id)) return;
  const at = mix.items.indexOf(id);
  if (at >= 0) {
    mix.items.splice(at, 1);
    sounds.play('back');
  } else if (mix.items.length >= MOST_ITEMS) {
    say('sad', 'Ông lang', 'Nồi chỉ chứa bốn vị thôi.');
    sounds.play('close');
    nudge(slotsEl);
    return;
  } else {
    mix.items.push(id);
    sounds.play('pick', { rate: 0.94 + Math.random() * 0.12 });
    const slot = drawMix().children[mix.items.length - 1] as HTMLElement | undefined;
    if (slot) fly(id, from.getBoundingClientRect(), slot.getBoundingClientRect(), 300, slot);
    return;
  }
  drawMix();
}

function setBase(base: Base) {
  if (cooking || lifted || mix.base === base) return;
  mix.base = base;
  sounds.play(base === 'kho' ? 'back' : 'pour');
  drawMix();
  const { x, y } = mouth();
  if (base !== 'kho') fx.splash(x, y, place.u, LIQUID[base], 12);
}

function setFire(fire: number) {
  if (cooking || lifted || mix.fire === fire) return;
  mix.fire = fire;
  sounds.play(fire ? 'fire' : 'close', { rate: 0.9 + fire * 0.1 });
  drawMix();
  if (fire) {
    byId('fan').classList.remove('wave');
    void byId('fan').offsetWidth;
    byId('fan').classList.add('wave');
    const { x, y, w, h } = place.pot;
    fx.burst(x + w / 2, y + h * 0.6, place.u * 0.7, ['#ffb52e', '#f0541e'], 5 + fire * 4, 120);
  }
}

/** Shows the mix on the jugs, the fire, the slots and the shelf; returns the slots. */
function drawMix() {
  for (const button of basesEl.querySelectorAll<HTMLElement>('button'))
    button.setAttribute('aria-pressed', String(button.dataset.base === mix.base));
  for (const button of firesEl.querySelectorAll<HTMLElement>('button'))
    button.setAttribute('aria-pressed', String(button.dataset.fire === String(mix.fire)));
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
            onclick: () => {
              if (cooking || lifted) return;
              mix.items.splice(i, 1);
              sounds.play('back');
              drawMix();
            },
          })
        : el('span', { class: 'slot' });
    }),
  );
  for (const tile of drawersEl.querySelectorAll<HTMLElement>('[data-item]'))
    tile.setAttribute('aria-pressed', String(mix.items.includes(tile.dataset.item ?? '')));
  cookButton.disabled = mix.items.length === 0 || lifted;
  cookButton.textContent = cooking ? 'Nhấc nồi' : 'Nấu';
  if (!cooking) colour(0);
  return slotsEl;
}

const channels = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));

/** The pot's colour, `t` of the way from what was poured in to what the ingredients make of it. */
function colour(t: number) {
  const tints = mix.items.map((id) => TINT[id]).filter((c) => c !== undefined);
  const from = channels(LIQUID[mix.base]);
  const all = tints.map(channels);
  const to = from.map((c, k) =>
    all.length ? all.reduce((sum, tint) => sum + (tint[k] ?? 0), 0) / all.length : c,
  );
  const dark = mix.fire === 3 ? 1 - t * 0.3 : 1;
  const share = t * (mix.base === 'kho' ? 0.35 : 0.8);
  const mixed = from.map((c, k) => Math.round((c + ((to[k] ?? c) - c) * share) * dark));
  const value = `rgb(${mixed.join(' ')})`;
  potEl.style.setProperty('--soup', value);
  return value;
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
  const slots = [...slotsEl.children];
  cooking = { at: 0, mark: 0, steam: 0 };
  document.body.classList.add('cooking');
  const floats = potEl.querySelector('.floats') as HTMLElement;
  floats.replaceChildren(...mix.items.map((id) => pic(icon(id), 'float')));
  mix.items.forEach((id, i) => {
    const from = slots[i]?.getBoundingClientRect();
    const to = floats.children[i] as HTMLElement | undefined;
    if (from && to) fly(id, from, to.getBoundingClientRect(), 260 + i * 70, to);
    window.setTimeout(
      () => {
        sounds.play('drop', { rate: 0.9 + i * 0.08 });
        fx.splash(x, y, place.u, LIQUID[mix.base], 7);
      },
      240 + i * 70,
    );
  });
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
  const soup = colour(t);
  const { x, y } = mouth();
  cooking.steam -= dt * (mix.fire ? 5 + mix.fire * 7 : 1.2);
  while (cooking.steam < 0) {
    cooking.steam += 1;
    if (mix.fire) fx.steam(x, y - 4 * place.u, place.u, mix.base === 'kho' ? '#d8c8b4' : '#ffffff');
    if (mix.base !== 'kho')
      fx.bubble(x, y, place.u, soup === '' ? '#fff' : 'rgb(255 255 255 / 0.8)');
  }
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
  potEl.querySelector('.floats')?.replaceChildren();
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
function fly(id: string, from: DOMRect, to: DOMRect, ms: number, target: HTMLElement) {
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
  };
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
          drawersEl.scrollTop = 0;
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
        { class: 'drawer', data: { item: id }, onclick: () => put(id, drawer) },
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
  potEl.innerHTML = `<i class="paddle">${paddle()}</i>${stove()}<div class="floats"></div>`;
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
  firesEl.replaceChildren(
    ...Array.from({ length: FIRES }, (_, fire) =>
      el(
        'button',
        { data: { fire: String(fire) }, onclick: () => setFire(fire) },
        pic(flame(fire)),
        el('span', {}, FIRE_NAMES[fire] ?? ''),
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
  lay(slotsEl, place.slots);
  lay(incenseEl, place.slots);
  lay(byId('fan'), place.fan);
  lay(firesEl, place.fires);
  lay(cookButton, place.cook);
  byId('cabinet').style.setProperty('--tabs', `${place.tabs.h + (place.tall ? 0 : 6)}px`);
  drawersEl.style.setProperty('--cols', String(place.cols));
  drawersEl.style.setProperty('--tile', `${place.tile}px`);
  fx.resize(innerWidth, innerHeight);
}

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
window.thuocBac = {
  state: () => app.runner.state,
  set(base, fire, items) {
    Object.assign(mix, { base, fire, items: [...items] });
    drawMix();
  },
};
