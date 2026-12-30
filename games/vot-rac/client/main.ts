/**
 * Vớt Rác Biển's client. `createSoloApp` runs the rules and talks to the Hub, `SeaView` draws the sea,
 * `Helm` steers, `Pages` holds the yard, the chart and the book between two trips; this file keeps the few
 * things over the sea, ends and starts the trips, tells what has happened, and sounds it.
 */
import { boxAround, createGuide } from '@xomdao/bridge';
import { createSoloApp } from '@xomdao/solo/client';
import { bayOf, layoutOf } from '../server/game/bays.js';
import {
  CREATURES,
  FINDS,
  HULLS,
  LETTERS,
  MEETING,
  PERK_SAYS,
  RETURNS,
} from '../server/game/content.js';
import { cleanOf, holdOf, hullOf, seaOf, tankOf } from '../server/game/economy.js';
import {
  type Ending,
  type Event,
  type Input,
  type State,
  TICK_RATE,
} from '../server/game/model.js';
import { shop, steer } from '../server/game/player.js';
import { SweepGame } from '../server/game/SweepGame.js';
import { goHome, sizeOf } from '../server/game/sea.js';
import { CAN, OPENS } from '../server/game/tuning.js';
import { clock, decimal, money, span, weight } from './format.js';
import { Helm } from './helm.js';
import {
  bottlePicture,
  canPicture,
  creaturePicture,
  findPicture,
  hullPicture,
  raftPicture,
  trashPicture,
  upgradePicture,
} from './icons.js';
import { el, Live, pic } from './live.js';
import { type Door, Pages } from './pages.js';
import { SeaView } from './scene.js';
import { sounds } from './sound.js';
import { stage } from './splash.js';
import { prepare } from './staging.js';

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = byId<HTMLCanvasElement>('view');
const labelsEl = byId('labels');
const bannerEl = byId('banner');
const veilEl = byId('veil');
const stampEl = byId('stamp');
const ashoreEl = byId('ashore');
const params = new URLSearchParams(location.search);

/** The words over the sea are written this often (s). */
const HUD_S = 0.1;
/** How long the end of a trip is seen on the water before the yard opens (s). */
const LANDING_S = 1.5;
/** The share of the tank, and the seconds of the clock, that call for attention. */
const LOW_FUEL = 0.25;
const LAST_S = 10;

const ENDINGS: Record<Ending, string> = {
  time: 'Hết giờ!',
  fuel: 'Hết xăng!',
  back: 'Về bến',
};

const view = new SeaView(canvas);
const live = new Live();
let sinceHud = 0;
let sinceAuto = 0;
/** What the book and the chart have shown, so that a button can mark what is new. */
let known = { book: 0, chart: 0 };
/** Money shown, which runs after what is there. */
let shown = 0;
/** Seconds until the yard opens, after a trip. */
let landing = 0;
/** The last second that was sounded, and whether the tank was low. */
let warned = { second: 0, low: false };

const app = createSoloApp({
  game: new SweepGame(),
  demoOptions: undefined,
  onRun(state) {
    if (params.has('demo')) prepare(state, params);
    view.reset(state);
    helm.reset();
    landing = 0;
    stampEl.classList.remove('on');
    if (state.phase === 'yard' && !params.has('auto')) dock(state);
    else cast();
    news.clear();
    known = { book: bookOf(state), chart: state.reached };
    shown = state.cash;
    veilEl.hidden = true;
    if (state.away) welcome(state);
    live.run();
  },
  onEvent: happen,
  onFrame(state, dt, alpha) {
    if (!state) return;
    if (params.has('auto')) autoplay(state, dt);
    else
      helm.steer(
        view.at(state.boat.x, state.boat.y),
        hullOf(state).r * view.camera.scale,
        !veilEl.hidden || state.phase === 'yard',
      );
    view.draw(state, dt, alpha);
    news.tick(dt);
    if (landing > 0) {
      landing -= dt;
      if (landing <= 0) dock(state);
    }
    shown += (state.cash - shown) * (1 - Math.exp(-dt * 9));
    if (Math.abs(state.cash - shown) < 1) shown = state.cash;
    sinceHud += dt;
    if (sinceHud < HUD_S) return;
    sinceHud = 0;
    live.run();
    pages.update();
    warn(state);
  },
  onOver() {
    app.finish();
  },
  onPause() {},
  onSettings(settings) {
    sounds.apply(settings);
    view.setGraphics(settings.graphics === 'low' || params.has('low'));
  },
  onHidden(hidden) {
    sounds.setHidden(hidden);
    if (hidden) rest();
  },
  background: true,
});

const act = (input: Input) => {
  app.act(input);
};
/** Only read while a run is on. */
const now = () => app.runner.state as State;

const stick = byId('stick');
const helm = new Helm(canvas, stick, (x, y) => act({ act: 'go', x, y }));
const pages = new Pages(byId('page'), now, act, letter, turn, marks);

function turn(door: Door) {
  if (door === pages.door) return;
  if (door === 'book') known.book = bookOf(now());
  if (door === 'chart') known.chart = now().reached;
  pages.open(door);
  sounds.play('page', { gain: 0.6 });
}

function marks(door: Door) {
  const s = now();
  if (door === 'chart') return { shown: s.reached > 0, fresh: s.reached > known.chart };
  if (door === 'book') return { shown: bookOf(s) > 0, fresh: bookOf(s) > known.book };
  return { shown: true, fresh: false };
}

/** Lets go of the wheel and stops the clock until the next push. */
function rest() {
  if (app.runner.state) act({ act: 'rest' });
  helm.let();
  helm.reset();
}

/** The yard: what the trip brought in, the pages, and the way out again. */
function dock(state: State) {
  const { end, no, kg, cash, cans } = state.trip;
  stampEl.classList.remove('on');
  const sum = (picture: string, text: string) => el('li', {}, pic(picture), text);
  const next = bayOf(state.reached).name;
  ashoreEl.replaceChildren(
    end
      ? el(
          'div',
          { class: 'catch' },
          el('span', {}, `Chuyến ${no}`),
          el('h2', {}, ENDINGS[end]),
          el('b', {}, `+${money(cash)}`),
          el(
            'ul',
            {},
            sum(trashPicture(0), weight(kg)),
            cans > 0 && sum(canPicture(), `${cans} bình`),
          ),
        )
      : '',
    el(
      'div',
      { class: 'ways' },
      el('button', { class: 'out', onclick: () => act({ act: 'out' }) }, 'Ra khơi'),
      state.reached > state.bay &&
        el('button', { class: 'far', onclick: () => sailOut(state.reached) }, `Tới ${next}`),
    ),
  );
  ashoreEl.hidden = false;
  pages.open(pages.door ?? 'shop');
}

const sailOut = (bay: number) => {
  act({ act: 'sail', bay });
  act({ act: 'out' });
};

/** Off the yard, on the water. */
function cast() {
  ashoreEl.hidden = true;
  pages.open(null);
}

/** Sounds the last seconds and a tank that runs low. */
function warn(state: State) {
  if (state.phase !== 'sea' || !state.going) return;
  const second = Math.ceil(state.left / TICK_RATE);
  if (second <= LAST_S && second !== warned.second) sounds.play('pop', { rate: 1.7, gain: 0.7 });
  const low = state.fuel < tankOf(state) * LOW_FUEL;
  if (low && !warned.low) sounds.play('no', { rate: 0.8, gain: 0.7 });
  warned = { second, low };
}

/** How much there is to read in the book. */
const bookOf = (state: State) =>
  state.seas.reduce((sum, { back, finds, letter: read }) => {
    let some = back + Number(read);
    for (let bits = finds; bits; bits >>= 1) some += bits & 1;
    return sum + some;
  }, 0);

/** The few things over the sea. */
function dress() {
  live.text(byId('cash'), () => (app.runner.state ? money(shown) : ''));
  const on =
    <T>(read: (state: State) => T, none: T) =>
    () => {
      const { state } = app.runner;
      return state ? read(state) : none;
    };
  live.fill(
    byId('load'),
    on((s) => s.hold / holdOf(s), 0),
  );
  live.text(
    byId('carried'),
    on(
      (s) =>
        s.hold >= holdOf(s) && s.swirl <= 0
          ? 'Khoang đầy'
          : `${weight(s.hold)} / ${weight(holdOf(s))}`,
      '',
    ),
  );
  live.flag(
    byId('hold'),
    'full',
    on((s) => s.hold >= holdOf(s) && s.swirl <= 0, false),
  );
  const share = (s: State) => s.fuel / tankOf(s);
  live.fill(byId('petrol'), on(share, 0));
  live.text(
    byId('litres'),
    on((s) => `Xăng ${Math.ceil(s.fuel)} lít`, ''),
  );
  live.flag(
    byId('fuel'),
    'low',
    on((s) => share(s) < LOW_FUEL, false),
  );
  live.text(
    byId('clock'),
    on((s) => clock(s.left / TICK_RATE), ''),
  );
  live.flag(
    byId('clock'),
    'last',
    on((s) => s.left <= LAST_S * TICK_RATE, false),
  );
  live.text(
    byId('bay-name'),
    on((s) => bayOf(s.bay).name, ''),
  );
  live.watch(
    on((s) => Math.round(cleanOf(s, s.bay) * 500) / 5, 0),
    (share) => byId('clean').style.setProperty('--clean', `${share}%`),
  );
  live.part(
    byId('marks'),
    on((s) => `${s.bay}:${seaOf(s).back}:${s.reached}`, ''),
    () => {
      const { state } = app.runner;
      if (!state) return [];
      const at = (node: HTMLElement, share: number) => {
        node.style.left = `${share * 100}%`;
        return node;
      };
      const lives = state.bay * 4 < CREATURES.length ? RETURNS : [];
      return [
        ...lives.map((share, i) => {
          const back = i < seaOf(state).back;
          return at(
            el(
              'span',
              { class: back ? 'mark back' : 'mark' },
              pic(creaturePicture(state.bay * 4 + i)),
            ),
            share,
          );
        }),
        at(el('span', { class: state.reached > state.bay ? 'gate open' : 'gate' }), OPENS),
      ];
    },
  );

  const whirl = byId<HTMLButtonElement>('whirl');
  whirl.append(pic(upgradePicture('swirl')));
  whirl.addEventListener('pointerdown', () => act({ act: 'swirl' }));
  live.watch(
    on((s) => Math.round(s.charge * 100), 0),
    (charge) => whirl.style.setProperty('--charge', String(charge)),
  );
  live.flag(
    whirl,
    'ready',
    on((s) => s.charge >= 1, false),
  );
  live.flag(
    whirl,
    'on',
    on((s) => s.swirl > 0, false),
  );
  live.flag(
    whirl,
    'away',
    on((s) => s.kg < 40, true),
  );

  const home = byId<HTMLButtonElement>('home');
  home.addEventListener('click', () => act({ act: 'home' }));
  live.flag(
    home,
    'away',
    on((s) => s.phase !== 'sea' || !seaOf(s).done, true),
  );
  live.watch(
    () => helm.used || params.has('auto'),
    (used) => document.body.classList.toggle('steered', used),
  );
}

interface News {
  pic?: string;
  title: string;
  text: string;
  more?: string;
  look: string;
  seconds: number;
  sound?: () => void;
}

/** One banner at a time; the rest wait for their turn. */
const news = {
  queue: [] as News[],
  left: 0,
  clear() {
    this.queue = [];
    this.left = 0;
    bannerEl.classList.remove('on');
  },
  tell(item: News) {
    this.queue.push(item);
    if (this.queue.length > 1 && this.left > 1.6) this.left = 1.6;
  },
  tick(dt: number) {
    if (this.left > 0) {
      this.left -= dt;
      if (this.left <= 0) bannerEl.classList.remove('on');
      return;
    }
    if (this.left > -0.28) {
      this.left -= dt;
      return;
    }
    const item = this.queue.shift();
    if (!item) return;
    this.left = item.seconds;
    bannerEl.replaceChildren(
      ...[
        item.pic ? pic(item.pic) : '',
        el(
          'div',
          {},
          el('b', {}, item.title),
          item.text && el('p', {}, item.text),
          item.more && el('em', {}, item.more),
        ),
      ].filter(Boolean),
    );
    bannerEl.className = `banner ${item.look} on`;
    item.sound?.();
  },
};

/** Words that rise from a place of the window. */
function rise(text: string, x: number, y: number, look: string) {
  if (!text || document.hidden || labelsEl.childElementCount > 14) return;
  const node = el('span', { class: look }, text);
  node.style.left = `${Math.max(60, Math.min(innerWidth - 60, x))}px`;
  node.style.top = `${Math.max(140, y)}px`;
  labelsEl.append(node);
  node.addEventListener('animationend', () => node.remove());
}
view.label = rise;

/** Steps of the scale that a chain of pieces climbs. */
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
let chain = 0;
let chainAt = 0;
let poppedAt = 0;
view.swallow = (size, pan) => {
  const time = performance.now();
  chain = time - chainAt > 700 ? 0 : chain + 1;
  chainAt = time;
  if (time - poppedAt < 42) return;
  poppedAt = time;
  const note = SCALE[Math.min(SCALE.length - 1, Math.floor(chain / 5))] ?? 0;
  const rate = 2 ** (note / 12) * (0.98 + Math.random() * 0.04);
  if (size < 2) sounds.play('pop', { rate, gain: 0.34, pan: pan * 0.6 });
  else if (size < 4) sounds.play('gulp', { rate: 0.8 + rate * 0.25, gain: 0.5, pan: pan * 0.6 });
  else sounds.play('clang', { rate: 0.85 + Math.random() * 0.25, gain: 0.55, pan: pan * 0.6 });
};

let sale = { cash: 0, ticks: 0, last: 0 };
let bumpedAt = 0;

function happen(event: Event) {
  const state = app.runner.state;
  if (!state) return;
  view.happen(event, state);
  switch (event.kind) {
    case 'full':
      sounds.play('full', { gain: 0.7 });
      break;
    case 'sell': {
      if (event.by >= 0) {
        const helper = state.fleet[event.by];
        const at = helper && view.at(helper.x, helper.y);
        if (at && at.x > 0 && at.x < innerWidth && at.y > 0 && at.y < innerHeight)
          rise(`+${money(event.cash)}`, at.x, at.y, 'small');
        break;
      }
      if (state.tick - sale.last > 20) sale = { cash: 0, ticks: 0, last: 0 };
      sale.cash += event.cash;
      if (sale.ticks++ % 4 === 0)
        sounds.play('coin', { rate: 1 + Math.min(1, sale.ticks * 0.022), gain: 0.4 });
      sale.last = state.tick;
      if (state.hold > 0) break;
      const { raft } = layoutOf(state.bay);
      const done = state.phase === 'yard' ? state.boat : raft;
      const at = view.at(done.x, done.y);
      rise(`+${money(sale.cash)}`, at.x, at.y - 30, 'cash');
      byId('cash').classList.remove('up');
      void byId('cash').offsetWidth;
      byId('cash').classList.add('up');
      break;
    }
    case 'can': {
      sounds.play('gulp', { rate: 1.2, gain: 0.7 });
      sounds.play('ready', { rate: 1.25, gain: 0.5 });
      const at = view.at(event.x, event.y);
      rise(`+${decimal(tankOf(state) * CAN.share)} lít`, at.x, at.y - 20, 'petrol');
      break;
    }
    case 'home':
      sounds.play(event.why === 'fuel' ? 'no' : 'horn', { rate: 0.8 });
      helm.let();
      helm.reset();
      if (params.has('auto')) break;
      stampEl.textContent = ENDINGS[event.why];
      stampEl.classList.add('on');
      landing = LANDING_S;
      break;
    case 'out':
      view.reset(state);
      cast();
      helm.let();
      helm.reset();
      sounds.play('horn', { rate: 1.25, gain: 0.5 });
      arrive();
      break;
    case 'swirl':
      sounds.play('swirl');
      break;
    case 'ready':
      sounds.play('ready', { gain: 0.6 });
      break;
    case 'return': {
      const creature = CREATURES[event.creature];
      if (!creature) break;
      news.tell({
        ...{ pic: creaturePicture(event.creature), title: `${creature.name} về rồi!` },
        ...{ text: creature.says, look: 'life', seconds: 5 },
        more: `${PERK_SAYS[creature.perk]} ${Math.round(creature.by * 100)}%`,
        sound: () => sounds.play('back'),
      });
      break;
    }
    case 'find': {
      const find = FINDS[event.find];
      sounds.play('find');
      if (find)
        news.tell({
          ...{ pic: findPicture(event.find), title: find.name, text: find.story },
          ...{ more: `+${money(event.cash)}`, look: 'odd', seconds: 7.5 },
        });
      break;
    }
    case 'freed': {
      sounds.play('freed');
      const at = view.at(event.x, event.y);
      rise(`+${money(event.cash)}`, at.x, at.y - 34, 'cash');
      break;
    }
    case 'letter':
      sounds.play('letter');
      window.setTimeout(() => letter(event.letter), 700);
      break;
    case 'meet':
      sounds.play('back');
      if (params.has('auto')) break;
      card(
        'back',
        'Ngồi xuống uống',
        () => sounds.play('clear'),
        pic(raftPicture()),
        el('h2', {}, 'Bà Sáu trên bè'),
        el('p', {}, MEETING),
      );
      break;
    case 'open':
      news.tell({
        ...{ title: `Mở ${bayOf(event.bay).name}`, text: bayOf(event.bay).says },
        ...{ look: 'open', seconds: 7, sound: () => sounds.play('open') },
      });
      break;
    case 'clear':
      news.tell({
        ...{ title: `${bayOf(event.bay).name} sạch bóng!`, text: 'Khách kéo ra ngắm biển' },
        ...{ more: `+${money(event.cash)}`, look: 'clear', seconds: 5 },
        sound: () => sounds.play('clear'),
      });
      break;
    case 'bump': {
      sounds.play('bump', { gain: Math.min(1, 0.3 + event.speed * 0.06) });
      const time = performance.now();
      if (event.i < 0 || time - bumpedAt < 9000) break;
      bumpedAt = time;
      const needed = HULLS[sizeOf(layoutOf(state.bay), event.i)];
      const at = view.at(event.x, event.y);
      if (needed) rise(`Cần ${needed.name}`, at.x, at.y - 30, 'need');
      break;
    }
    case 'bought':
      sounds.play('buy', { rate: 1 + Math.min(0.5, event.level * 0.03) });
      break;
    case 'launched': {
      const hull = HULLS[event.hull];
      sounds.play('horn');
      if (hull)
        news.tell({
          ...{ pic: hullPicture(event.hull), title: `${hull.name} hạ thủy!`, text: hull.says },
          ...{ look: 'hull', seconds: 5 },
        });
      break;
    }
    case 'sailed':
      view.reset(state);
      known.chart = Math.max(known.chart, state.reached);
      if (!ashoreEl.hidden) dock(state);
      arrive();
      break;
    case 'no':
      sounds.play('no', { gain: 0.6 });
      break;
  }
}

/** The water flashes in as the boat gets to another place. */
function arrive() {
  document.body.classList.remove('arrive');
  void document.body.offsetWidth;
  document.body.classList.add('arrive');
}

function card(look: string, button: string, done: () => void, ...content: HTMLElement[]) {
  const shut = () => {
    veilEl.hidden = true;
    done();
  };
  veilEl.replaceChildren(
    el('div', { class: `card ${look}` }, ...content, el('button', { onclick: shut }, button)),
  );
  veilEl.hidden = false;
  rest();
}

function letter(i: number) {
  if (params.has('auto')) return;
  card(
    'letter',
    'Cất thư',
    () => sounds.play('page', { gain: 0.6 }),
    el('header', {}, pic(bottlePicture()), el('span', {}, `Thư trong chai, lá thứ ${i + 1}`)),
    el('p', {}, LETTERS[i] ?? ''),
  );
}

function welcome({ away }: State) {
  if (!away) return;
  card(
    'back',
    'Ra khơi',
    () => {
      act({ act: 'back' });
      sounds.play('coin');
    },
    el('h2', {}, 'Bè vẫn chạy'),
    el('p', {}, `Bạn đi ${span(away.seconds)}, khách ghé biển sạch và đội thúng gom về`),
    el('b', { class: 'sum' }, `+${money(away.cash)}`),
  );
}

window.addEventListener('keydown', (e) => {
  if (!app.runner.state || e.repeat) return;
  if (e.target instanceof HTMLButtonElement) return;
  if (e.key === ' ') act({ act: 'swirl' });
  else if (e.key === 'Enter' && !ashoreEl.hidden) act({ act: 'out' });
});

/** `?demo&auto`: the computer steers and buys. */
function autoplay(state: State, dt: number) {
  sinceAuto += dt;
  if (sinceAuto < 0.13) return;
  sinceAuto = 0;
  for (const input of steer(state)) app.act(input);
  const wish = shop(state);
  if (wish) app.act(wish);
}

/** Plays on this many seconds at once; `auto` lets the computer play them. */
function skip(seconds: number, auto: boolean) {
  const { state } = app.runner;
  if (!state || !params.has('demo')) return;
  const game = new SweepGame();
  for (let i = 0; i < seconds * 30; i++) {
    const inputs = auto && i % 4 === 0 ? steer(state) : [];
    const wish = auto && i % 30 === 0 ? shop(state) : null;
    game.step(state, wish ? [...inputs, wish] : inputs, () => {});
  }
  view.reset(state);
}

dress();
const resize = () => view.resize(innerWidth, innerHeight);
window.addEventListener('resize', resize);
resize();
if (params.has('splash')) void document.fonts.ready.then(() => stage(view));
else
  void Promise.all([
    document.fonts.load('400 20px "Saira Stencil One"', 'Vớt 12'),
    document.fonts.load('700 14px "Saira Semi Condensed"', 'Vớt 12'),
    document.fonts.load('500 14px "Saira Semi Condensed"', 'Vớt 12'),
  ]).finally(() => app.start());

declare global {
  interface Window {
    votRac: {
      /** Where a place of the sea is in the window, for browser tests and pictures. */
      at(x: number, y: number): { x: number; y: number };
      skip(seconds: number, auto?: boolean): void;
      act(input: Input): void;
      /** Ends the trip at once, in `?demo`, and opens this page of the yard. */
      open(door: Door): void;
      letter(i: number): void;
      /** Where something of this bay lies. */
      spot(what: 'raft' | 'net' | 'find' | 'letter'): { x: number; y: number };
      /** Puts the boat there, in `?demo`. */
      put(x: number, y: number): void;
      state(): State | null;
    };
  }
}
window.votRac = {
  at: (x, y) => view.at(x, y),
  skip: (seconds, auto = true) => skip(seconds, auto),
  act,
  open(door) {
    if (!params.has('demo')) return;
    const state = now();
    if (state.phase === 'sea') goHome(state, 'time', () => {});
    dock(state);
    pages.open(door);
  },
  letter,
  spot(what) {
    const { raft, nets, finds, letter: bottle } = layoutOf(now().bay);
    return { raft, net: nets[0], find: finds[0], letter: bottle }[what] ?? raft;
  },
  put(x, y) {
    if (!params.has('demo')) return;
    Object.assign(now().boat, { x, y, vx: 0, vy: 0 });
    view.reset(now());
  },
  state: () => app.runner.state,
};

const byTouch = matchMedia('(pointer: coarse)').matches;
const sailing = () => !!app.runner.state && now().phase === 'sea' && veilEl.hidden;
const docked = () => !!app.runner.state && !ashoreEl.hidden && veilEl.hidden;
/** The first trip is over: what is taught on the water has had its time. */
const landed = () => !!app.runner.state && (now().phase === 'yard' || now().trip.no > 1);
/** The box around the boat, this many times its size. */
const boatBox = (times: number) => {
  const { boat } = now();
  return boxAround(view.at(boat.x, boat.y), hullOf(now()).r * view.camera.scale * times);
};
const boxOf = (node: Element | null | undefined) => {
  if (!node) return [];
  const { left: x, top: y, width: w, height: h } = node.getBoundingClientRect();
  return [{ x, y, w, h }];
};
/** The cans that can be seen, clear of what lies over the edges of the sea. */
const cansInSight = () =>
  now()
    .cans.map(({ x, y }) => view.at(x, y))
    .filter(({ x, y }) => x > 40 && x < innerWidth - 40 && y > 190 && y < innerHeight - 36)
    .map((at) => boxAround(at, view.camera.scale * 2.4));

createGuide({
  id: 'vot-rac',
  known: () => !!app.runner.state && (landed() || now().kg > 40),
  hold: app.wait,
  steps: [
    {
      text: byTouch ? 'Kéo ngón tay để lái thuyền.' : 'Đưa chuột tới đâu, thuyền chạy tới đó.',
      at: () => boatBox(3),
      open: true,
      when: sailing,
      done: () => !!app.runner.state && (now().hold > 0 || landed()),
    },
    {
      text: 'Rác lọt vào vòng trắng quanh thuyền thì tự bay vào khoang.',
      at: () => boatBox(5),
      hand: false,
      when: sailing,
    },
    {
      text: 'Hết giờ hoặc hết xăng là hết chuyến. Hút bình xăng đỏ để chạy thêm.',
      at: () => [...boxOf(byId('clock')), ...boxOf(byId('fuel')), ...cansInSight()],
      hand: false,
      when: () => sailing() && now().fuel < tankOf(now()) * 0.85,
    },
    {
      text: 'Khoang gần đầy, chạy về sát bè để bán.',
      at: '#hold',
      open: true,
      hand: false,
      when: () => sailing() && now().hold >= holdOf(now()) * 0.85,
      done: () => !!app.runner.state && (now().trip.cash > holdOf(now()) * 0.7 || landed()),
    },
    {
      text: 'Hết chuyến thì nâng cấp. Chạm giá để mua.',
      at: () => boxOf(document.querySelector('#page .gear .price:not([aria-disabled="true"])')),
      when: docked,
      change: () => Object.values(now().ups).join(),
    },
    {
      text: 'Mua xong thì ra khơi tiếp.',
      at: '.ways .out',
      open: true,
      when: docked,
      done: () => !!app.runner.state && now().phase === 'sea',
    },
  ],
});
