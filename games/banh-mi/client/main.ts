/**
 * Xe Bánh Mì's client. `createSoloApp` runs the rules and talks to the Hub; this file turns taps into
 * inputs, keeps the pages in step with the state, and says and sounds what happens.
 */
import { createGuide } from '@xomdao/bridge';
import { createSoloApp } from '@xomdao/solo/client';
import {
  COMBOS,
  FILL_IDS,
  FILLINGS,
  type FillId,
  PLACES,
  REGULARS,
  STORY_AT,
} from '../server/game/content.js';
import type { Event, State } from '../server/game/model.js';
import { decide, guess, hands, treat } from '../server/game/player.js';
import { SandwichGame } from '../server/game/SandwichGame.js';
import { fillsOf, maskOf } from '../server/game/sandwich.js';
import { slots } from '../server/game/shops.js';
import { breadUrl, type Desk, faceUrl, TABS, type Tab } from './desk.js';
import { foodUrl } from './foods.js';
import { money, number, span, times } from './format.js';
import { buildBench, buildHud, buildRush, toast, type Verdict } from './hud.js';
import { el, img, Live, pic } from './live.js';
import { PAGES } from './panels.js';
import { GUEST_X, StreetView } from './scene.js';
import { sounds } from './sound.js';
import { stage } from './splash.js';
import { BARKS, CREW_NAMES, LINE_NAMES } from './words.js';

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = byId<HTMLCanvasElement>('view');
const panel = byId('panel');
const body = byId('body');
const bench = byId('bench');
const sheet = byId('sheet');
const say = byId('say');

/** The HUD is written this often (ms), and a finger held down taps this often (s). */
const HUD_MS = 100;
const HOLD = 0.16;

const params = new URLSearchParams(location.search);
const view = new StreetView(canvas);
let tab: Tab = 'quay';
let many = 1;
let book = false;
let draft: FillId[] = [];
let serving = false;
let verdict: Verdict | null = null;
let live = new Live();
let pageLive = new Live();
let pageKey = '';
let sinceHud = 0;
let sinceAuto = 0;
let bark: { text: string; left: number } | null = null;
let sinceBark = 0;

const app = createSoloApp({
  game: new SandwichGame(),
  demoOptions: undefined,
  onRun(state) {
    view.reset();
    tab = 'quay';
    serving = false;
    draft = [];
    waiting = [];
    sheet.hidden = true;
    build();
    view.go(state.shops.length - 1);
    layout();
    if (state.away) welcome(state);
  },
  onEvent: happen,
  onFrame(state, dt) {
    if (!state) return;
    if (params.has('auto')) autoplay(state, dt);
    hold(dt);
    view.draw(state, dt);
    talk(state, dt);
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
  act: (input) => {
    app.act(input);
  },
  place: () => view.place,
  visit(place) {
    if (!desk.state().shops[place]) return;
    view.go(place);
    bark = null;
    if (tab === 'kep' && !serving) desk.setDraft(fillsOf(desk.state().shops[place]?.menu ?? 0));
    refresh();
  },
  tab: () => tab,
  open(next) {
    if (next !== tab) body.scrollTop = 0;
    tab = next;
    if (next === 'kep') {
      book = false;
      if (!serving) desk.setDraft(fillsOf(desk.state().shops[view.place]?.menu ?? 0));
    } else serving = false;
    view.mode = next === 'kep' ? 'bench' : 'street';
    layout();
  },
  many: () => many,
  setMany(n) {
    many = n;
    refresh();
  },
  book: () => book,
  setBook(on) {
    book = on;
    body.scrollTop = 0;
    refresh();
  },
  draft: () => draft,
  toggle(id) {
    if (draft.includes(id)) {
      draft = draft.filter((f) => f !== id);
      sounds.play('lift');
    } else {
      if (draft.length >= slots(desk.state())) {
        sounds.play('no', { gain: 0.6 });
        toast(`Ổ chỉ kẹp được ${slots(desk.state())} nhân`);
        return;
      }
      draft = [...draft, id];
      sounds.play('drop', { rate: 0.92 + draft.length * 0.05, delay: 160 });
    }
    view.setDraft(draft);
    refresh();
  },
  setDraft(fills) {
    draft = fills.slice(0, slots(desk.state()));
    view.setDraft(draft);
    refresh();
  },
  serving: () => serving,
  serve(on) {
    serving = on && desk.state().guest !== null;
    if (serving) {
      desk.open('kep');
      desk.setDraft([]);
    } else desk.open('quay');
  },
};

function build() {
  live = new Live();
  buildHud(live, desk);
  buildBench(live, desk, () => verdict);
  buildRush(live, desk);
  byId('tabs').replaceChildren(
    ...TABS.map((id) => {
      const page = PAGES[id];
      const node = el(
        'button',
        { label: page.title, onclick: () => desk.open(id) },
        pic(page.icon),
        el('span', {}, page.title),
      );
      live.watch(
        () => !page.shown(desk.state()),
        (gone) => {
          node.hidden = gone;
        },
      );
      live.flag(node, 'on', () => tab === id);
      return live.flag(node, 'calls', () => tab !== id && (page.calls?.(desk.state()) ?? false));
    }),
  );
  live.watch(
    () => tab === 'kep',
    (on) => {
      bench.hidden = !on;
      document.body.classList.toggle('benching', on);
    },
  );
  pageKey = '';
}

function refresh() {
  if (!app.runner.state) return;
  live.run();
  const page = PAGES[tab];
  const key = `${tab}/${page.key(desk.state(), desk)}`;
  if (key === pageKey) {
    pageLive.run();
    return;
  }
  const top = pageKey.split('/')[0] === tab ? body.scrollTop : 0;
  pageKey = key;
  byId('open').textContent = page.title;
  pageLive = new Live();
  body.className = tab;
  body.replaceChildren(...page.build(pageLive, desk).filter((c): c is Node | string => c !== null));
  body.scrollTop = top;
}

/** Fits the picture to the part of the window the panel leaves free. */
function layout() {
  refresh();
  const box = panel.getBoundingClientRect();
  const tall = document.body.classList.contains('tall');
  const right = tall ? innerWidth : box.left;
  const bottom = tall ? box.top : innerHeight;
  const small = Math.min(right, bottom) < 420;
  const benching = tab === 'kep';
  view.fit(
    benching
      ? { left: 8, right: right - 8, top: small ? 74 : 104, bottom: bottom - (small ? 78 : 104) }
      : { left: 4, right: right - 4, top: small ? 26 : 60, bottom: bottom - (small ? 26 : 44) },
  );
}

function resize() {
  document.body.classList.toggle('tall', innerHeight > innerWidth * 1.05);
  view.resize(innerWidth, innerHeight);
  layout();
}

/** Sheets that wait for the one shown to be closed. */
let waiting: HTMLElement[] = [];

function put(...children: (HTMLElement | null)[]) {
  waiting.push(el('div', { class: 'card' }, ...children));
  if (sheet.hidden) close();
}
/** Goes on to the next sheet, if any. */
function close() {
  const next = waiting.shift();
  sheet.hidden = !next;
  if (next) sheet.replaceChildren(next);
}
sheet.addEventListener('click', (e) => {
  if (e.target === sheet) close();
});

function welcome({ away }: State) {
  if (!away) return;
  put(
    el('h2', {}, 'Bạn về rồi!'),
    el('p', {}, `Vắng ${span(away.seconds)}, các tiệm bán được`),
    el('b', { class: 'sum' }, money(away.cash)),
    el(
      'button',
      {
        class: 'go',
        onclick: () => {
          close();
          desk.act({ act: 'back' });
          sounds.play('coin');
        },
      },
      'Cất tiền',
    ),
  );
}

/** A secret recipe has turned up. */
function reveal(finds: readonly number[]) {
  const worth = (i: number) => COMBOS[i]?.times ?? 1;
  const found = [...finds].sort((a, b) => worth(b) - worth(a));
  const combo = COMBOS[found[0] ?? 0];
  if (!combo) return;
  put(
    el('small', {}, found.length > 1 ? `${found.length} món bí mật!` : 'Món bí mật!'),
    el('h2', {}, combo.name),
    img(breadUrl(maskOf(combo.needs)), 'bread'),
    el(
      'div',
      { class: 'needs' },
      ...combo.needs.map((id) => img(foodUrl(id), '', FILLINGS[id].name)),
    ),
    el('b', { class: 'sum' }, `Giá ${times(combo.times)}`),
    el('p', {}, combo.tale),
    ...found
      .slice(1)
      .map((i) => el('p', { class: 'also' }, `${COMBOS[i]?.name} ${times(COMBOS[i]?.times ?? 1)}`)),
    el('button', { class: 'go', onclick: close }, 'Ghi vào sổ'),
  );
}

function friend(who: keyof typeof REGULARS, heart: number) {
  const chapter = (STORY_AT as readonly number[]).indexOf(heart);
  if (chapter < 0) return;
  put(
    img(faceUrl(who, 'glad'), 'face'),
    el('h2', {}, REGULARS[who].name),
    el('p', {}, REGULARS[who].story[chapter] ?? ''),
    el('button', { class: 'go', onclick: close }, 'Hẹn gặp lại'),
  );
}

const some = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)] as T;
const PLAIN = [
  'Cũng được, chưa có gì lạ.',
  'Ăn no, không nhớ.',
  'Hai nhân này chưa thân nhau.',
  'Hiền quá, thiếu một cú bất ngờ.',
];

/** Shows, says and sounds what has just happened. */
function happen(event: Event) {
  // A hidden tab plays on, but what it did is not all shown at once on coming back.
  if (document.hidden && event.kind !== 'franchise') return;
  view.happen(event);
  const near = (rate = 1) => rate * (0.94 + Math.random() * 0.12);
  switch (event.kind) {
    case 'tap':
      sounds.play((['coals', 'knife', 'wrap'] as const)[event.step] ?? 'knife', {
        rate: near(),
        gain: 0.55,
      });
      break;
    case 'sold':
      if (event.place === view.place && view.mode === 'street')
        sounds.play('coin', {
          rate: near(),
          gain: (desk.state().shops[event.place]?.crew ?? 0) >= 3 ? 0.1 : 0.5,
        });
      break;
    case 'bought':
      sounds.play('buy', { rate: near() });
      break;
    case 'mark':
      sounds.play('open', { gain: 0.6, rate: 1.15 });
      toast(`${PLACES[event.place]?.name}: ${event.level} quầy, bán gấp đôi`, 'quay', true);
      break;
    case 'hired':
      sounds.play('open', { gain: 0.6 });
      toast(
        event.crew >= 3 ? 'Đủ thợ rồi, tiệm tự chạy!' : `${CREW_NAMES[event.crew - 1]} vào làm`,
        'tho',
        event.crew >= 3,
      );
      break;
    case 'line':
      sounds.play('open');
      toast(`${LINE_NAMES[event.line - 1]} chạy rồi, nhanh gấp đôi`, 'may', true);
      break;
    case 'opened':
      sounds.play('open');
      desk.open('quay');
      desk.visit(event.place);
      toast(PLACES[event.place]?.hello ?? '', 'chuoi', true);
      break;
    case 'tasted':
      if (event.found.length) {
        sounds.play('find');
        view.party();
        verdict = null;
        reveal(event.found);
        break;
      }
      if (event.near === 'have')
        verdict = {
          menu: event.menu,
          text: 'Gần ra món lạ! Thiếu một nhân bạn đang có.',
          warm: true,
        };
      else if (event.near === 'lack')
        verdict = { menu: event.menu, text: 'Gần ra món lạ! Thiếu một nhân chưa mua.', warm: true };
      else verdict = { menu: event.menu, text: some(PLAIN), warm: false };
      sounds.play(event.near === 'no' ? 'bite' : 'near');
      refresh();
      break;
    case 'menu':
      sounds.play('stamp', { gain: 0.6 });
      toast(`${PLACES[event.place]?.name} đổi món`, 'kep');
      desk.open('quay');
      break;
    case 'guest':
      sounds.play('bell');
      bark = null;
      break;
    case 'served': {
      const who = REGULARS[event.who];
      serving = false;
      desk.open('quay');
      sounds.play(event.good ? 'heart' : 'no');
      bark = { text: some(event.good ? who.yums : who.nahs), left: 3.6 };
      if (event.heart) friend(event.who, event.heart);
      break;
    }
    case 'hint':
      toast(
        `Mách nước: có món bí mật cần ${FILLINGS[FILL_IDS[event.fill] as FillId].name.toLowerCase()}`,
        'so',
        true,
      );
      break;
    case 'gone':
      if (serving) {
        serving = false;
        desk.open('quay');
      }
      toast(`${REGULARS[event.who].name} đợi lâu quá nên về`, 'khach');
      break;
    case 'van':
      sounds.play('horn');
      break;
    case 'rush':
      sounds.play('rush');
      if (event.what === 'sop') toast(`Khách sộp bao cả xóm: +${money(event.cash)}`, 'loa', true);
      break;
    case 'goal':
      sounds.play('coin');
      toast(`+${money(event.cash)}`, 'dich');
      break;
    case 'franchise':
      sounds.play('stamp');
      view.reset();
      build();
      desk.open('dau');
      view.party();
      toast(`Nhận ${number(event.marks)} dấu son`, 'dau', true);
      break;
    case 'no':
      sounds.play('no');
      toast(event.why);
      break;
  }
}

/** The bubble of the regular who waits, or of somebody in the queue. */
function talk(state: State, dt: number) {
  const { guest } = state;
  if (bark) {
    bark.left -= dt;
    if (bark.left <= 0) bark = null;
  }
  sinceBark += dt;
  if (!guest && !bark && sinceBark > 14) {
    sinceBark = 0;
    bark = { text: some(BARKS[view.place] ?? BARKS[0] ?? []), left: 3 };
  }
  const asks = guest && !bark && guest.wait - guest.left > 1.6;
  const text = asks ? REGULARS[guest.who].asks[guest.line] : bark?.text;
  const show = text !== undefined && view.mode === 'street' && sheet.hidden;
  if (say.hidden === show) say.hidden = !show;
  if (!show) return;
  const key = `${asks ? guest.who : ''}/${text}`;
  if (say.dataset.key !== key) {
    say.dataset.key = key;
    say.classList.toggle('asks', Boolean(asks));
    say.replaceChildren(
      ...(asks ? [img(faceUrl(guest.who), 'face')] : []),
      el('span', {}, text ?? ''),
      ...(asks ? [el('b', {}, 'Kẹp cho'), el('i', { class: 'clock' }, el('i'))] : []),
    );
  }
  const bar = say.querySelector<HTMLElement>('.clock > i');
  if (bar && guest) bar.style.transform = `scaleX(${(guest.left / guest.wait).toFixed(3)})`;
  // A regular speaks on the right of the stall, the queue on its left.
  say.classList.toggle('left', !asks && !guest && bark !== null && sinceBark < 4);
}
say.addEventListener('click', () => app.runner.state?.guest && desk.serve(true));

let finger: { id: number; wait: number; held: boolean } | null = null;

const tap = () => desk.act({ act: 'tap', place: view.place });

canvas.addEventListener('pointerdown', (e) => {
  const state = app.runner.state;
  if (!state) return;
  const spot = view.hit(e.clientX, e.clientY, state);
  if (!spot) return;
  if (typeof spot === 'object') {
    const id = draft[spot.strip];
    if (id) desk.toggle(id);
  } else if (spot === 'van') desk.act({ act: 'van' });
  else if (spot === 'guest') desk.serve(true);
  else {
    finger = { id: e.pointerId, wait: 0.4, held: false };
    tap();
  }
});
canvas.addEventListener('pointermove', (e) => {
  const state = app.runner.state;
  if (state && e.pointerType === 'mouse')
    canvas.style.cursor = view.hit(e.clientX, e.clientY, state) ? 'pointer' : 'default';
});
for (const name of ['pointerup', 'pointercancel', 'blur'] as const)
  window.addEventListener(name, () => {
    finger = null;
  });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

function hold(dt: number) {
  if (!finger || view.mode !== 'street') return;
  finger.wait -= dt;
  if (finger.wait > 0) return;
  finger.wait = HOLD;
  tap();
}

window.addEventListener('keydown', (e) => {
  if (!app.runner.state) return;
  if (!sheet.hidden) {
    if (e.key === 'Escape' || e.key === 'Enter') sheet.querySelector<HTMLElement>('.go')?.click();
    return;
  }
  if (e.key === ' ' && view.mode === 'street') {
    e.preventDefault();
    if (!e.repeat) tap();
    return;
  }
  if (e.repeat) return;
  const next = TABS[Number(e.key) - 1];
  if (next && PAGES[next].shown(desk.state())) desk.open(next);
  else if (e.key === 'ArrowLeft') desk.visit(view.place - 1);
  else if (e.key === 'ArrowRight') desk.visit(view.place + 1);
  else if (e.key === 'Escape') desk.open('quay');
});

function autoplay(state: State, dt: number) {
  sinceAuto += dt;
  if (sinceAuto < 0.25) return;
  sinceAuto = 0;
  const guest =
    state.guest && state.guest.wait - state.guest.left > 8 && Math.random() < 0.1
      ? treat(state, Math.random)
      : null;
  const find = Math.random() < 0.01 ? guess(state) : null;
  for (const input of [hands(state), ...(Math.random() < 0.4 ? decide(state) : []), guest, find])
    if (input) app.act(input);
}

window.addEventListener('resize', resize);
// The letters of the shop sign are painted, so the font has to be there first.
const fonts = Promise.all(
  ['400 20px Bungee', '500 16px Signika', '700 16px Signika'].flatMap((font) => [
    document.fonts.load(font, 'B'),
    document.fonts.load(font, 'ẾỜ'),
  ]),
);
if (params.has('splash')) void fonts.then(() => stage(view));
else {
  resize();
  void fonts.finally(() => {
    resize();
    app.start();
  });
}

declare global {
  interface Window {
    banhMi: {
      /** Where something of the street is on the screen, for browser tests. */
      at(spot: 'stall' | 'guest' | 'van'): { x: number; y: number } | null;
      /** Plays on this many seconds at once with the computer at work, in `?demo`. */
      skip(seconds: number): void;
      state(): State | null;
      /** Changes the state by hand, in `?demo`, to look at something. */
      edit(change: Partial<State>): void;
    };
  }
}
window.banhMi = {
  at: (spot) => (app.runner.state ? view.screenOf(spot, app.runner.state) : null),
  skip(seconds) {
    const state = app.runner.state;
    if (!state || !params.has('demo')) return;
    const game = new SandwichGame();
    for (let i = 0; i < seconds * 10; i++) {
      const inputs = i % 5 ? [] : [hands(state), ...decide(state)];
      const more =
        i % 700 === 699
          ? guess(state)
          : state.guest && i % 300 === 299
            ? treat(state, Math.random)
            : null;
      if (more) inputs.push(more);
      game.step(state, inputs, () => {});
    }
    build();
    desk.visit(state.shops.length - 1);
  },
  state: () => app.runner.state,
  edit(change) {
    if (app.runner.state && params.has('demo')) Object.assign(app.runner.state, change);
  },
};

const selling = () => !!app.runner.state && sheet.hidden && !serving;
/** The stall in the window. */
const stallBox = () => {
  const state = app.runner.state as State;
  const [a, b] = [view.screenOf('stall', state), view.screenOf('guest', state)];
  // The stall reaches 210 to each side of its middle, 40 over the guest's.
  const far = (Math.abs(b.x - a.x) * 210) / Math.abs(GUEST_X);
  return { x: a.x - far, y: a.y - far * 1.05, w: far * 2, h: far * 1.65 };
};
createGuide({
  id: 'banh-mi',
  known: () => (app.runner.state?.tried.length ?? 0) > 1,
  steps: [
    {
      text: 'Chạm xe để làm bánh. Giữ tay thì làm liên tục.',
      at: stallBox,
      when: () => selling() && tab === 'quay',
      done: () => (app.runner.state?.run ?? 0) >= 4,
    },
    {
      text: 'Mua thêm quầy để mỗi lượt bán được nhiều ổ hơn.',
      at: '#body .price.wide:not([aria-disabled="true"])',
      when: () => selling() && tab === 'quay',
      change: () => app.runner.state?.shops[0]?.level,
    },
    {
      text: 'Vào đây để kẹp món mới.',
      at: '#tabs button:nth-child(2)',
      when: selling,
      done: () => tab === 'kep',
    },
    {
      text: 'Chạm nhân để kẹp vào hay bỏ ra. Nhân hợp nhau thành món bí mật, bán rất đắt.',
      at: '#body .fills > :not(.new):not(.far)',
      when: () => selling() && tab === 'kep',
      change: () => draft.join(),
    },
    {
      text: 'Nếm thử, vừa ý thì bán món này.',
      at: '#bench',
      when: () => selling() && tab === 'kep' && draft.length > 0,
      next: 'Đã hiểu',
      change: () => app.runner.state?.tried.length,
    },
  ],
});
