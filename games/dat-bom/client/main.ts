/** Đặt Bom's client: draws the server's snapshots in Three.js and sends the player's inputs. */
import {
  type BridgeSeat,
  type BridgeSettings,
  createGameBridge,
  createGuide,
} from '@xomdao/bridge';
import { SPAWNS } from '../server/game/arena.js';
import {
  BOMB_DAMAGE,
  COUNTDOWN_TICKS,
  type Dir,
  MATCH_TICKS,
  MAX_BOMBS,
  MAX_HP,
  type State,
  TICK_RATE,
} from '../server/game/model.js';
import { attachControls } from './controls.js';
import { smooth } from './motion.js';
import { type Position, Predictor } from './predict.js';
import { type ArenaEvent, ArenaView, SEAT_COLORS } from './scene.js';
import { Sounds } from './sound.js';
import { type Frame, type Picture, picture, Timeline } from './sync.js';

/** How long the final banner shows before the Hub is told the Match has played out. */
const OUTRO_MS = 3200;
/** How long the last blow is left to be seen before the banner. */
const LAST_BLOW_MS = 800;
/** How long "Bắt đầu!" shows after the countdown. */
const GO_MS = 700;
/** How long the line saying who is out shows. */
const TOAST_MS = 1900;
/** Seconds at the end of the Match that are counted aloud. */
const LAST_SECONDS = 10;
const HEARTS = Math.ceil(MAX_HP / BOMB_DAMAGE);

/** The part of a `match:state` push the client reads. */
interface MatchPush {
  matchId: string;
  status: 'loading' | 'playing' | 'over';
  view?: State;
  tick?: number;
  ack?: number;
  result?: { seats: { player: string; place: number }[] };
}

const canvas = document.getElementById('view') as HTMLCanvasElement;
const rosterEl = document.getElementById('roster') as HTMLElement;
const clockEl = document.getElementById('clock') as HTMLElement;
const bannerEl = document.getElementById('banner') as HTMLElement;
const toastEl = document.getElementById('toast') as HTMLElement;
const hurtEl = document.getElementById('hurt') as HTMLElement;
const bombEl = document.getElementById('bomb') as HTMLElement;
SEAT_COLORS.forEach((color, seat) => {
  document.documentElement.style.setProperty(`--seat-${seat}`, color);
});

const sounds = new Sounds();
const view = new ArenaView(canvas);
view.onEvent = witness;
const timeline = new Timeline();
const predictor = new Predictor(-1);

let myId = '';
let me = -1;
let seats: BridgeSeat[] = [];
let matchId: string | null = null;
let status: MatchPush['status'] = 'loading';
/** The state `init` carried, drawn until the first snapshot arrives. */
let still: State | null = null;
let fightSent = false;
let goUntil = 0;
let doneFor: string | null = null;
let doneTimer = 0;
let outro = '';
let winners: number[] = [];
/** When the banner of the end is due; `Infinity` while playing. */
let outroAt = Number.POSITIVE_INFINITY;
/** Where the viewer's character was last drawn, and when the Match ended there. */
let lastMine: Position | null = null;
let overAt = 0;

const bridge = createGameBridge({
  onInit(init) {
    myId = init.player.id;
    seats = init.room.seats;
    me = seats.findIndex((s) => s.id === myId);
    predictor.seat = me;
    predictor.reset();
    timeline.clear();
    matchId = null;
    status = 'loading';
    fightSent = false;
    clearOutro();
    view.reset();
    applySettings(init.settings);
    still = (init.match as State | null) ?? null;
    controls.release();
    buildRoster();
  },
  onMessage(event, data) {
    if (event === 'match:state') receive(data as MatchPush);
  },
  onSettings: applySettings,
  onVisibility(hidden) {
    sounds.setHidden(hidden);
    if (hidden) controls.release();
  },
});

function applySettings(settings: BridgeSettings) {
  sounds.apply(settings);
  view.setGraphics(settings.graphics === 'low');
}

function clearOutro() {
  outro = '';
  winners = [];
  outroAt = Number.POSITIVE_INFINITY;
  lastMine = null;
  clearTimeout(doneTimer);
  doneFor = null;
  toastEl.classList.remove('shown');
}

/** Sounds what the arena has just shown, and says who is out. */
function witness(event: ArenaEvent) {
  const pan = event.x * 0.6;
  const rate = 0.94 + Math.random() * 0.12;
  if (event.kind === 'hurt' || event.kind === 'out') {
    const mine = event.seat === me;
    sounds.play(event.kind, { pan, rate, gain: mine ? 1 : 0.55 });
    if (mine) replay(hurtEl);
    if (event.kind === 'out')
      toast(mine ? 'Bạn đã bị loại' : `${seats[event.seat]?.name ?? ''} bị loại`, event.seat);
  } else sounds.play(event.kind, { pan, rate });
}

let toastTimer = 0;
function toast(text: string, seat: number) {
  toastEl.textContent = text;
  toastEl.style.setProperty('--c', `var(--seat-${seat % SEAT_COLORS.length})`);
  replay(toastEl);
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('shown'), TOAST_MS);
}

/** Starts an element's `shown` animation over. */
function replay(el: HTMLElement) {
  el.classList.remove('shown');
  void el.offsetWidth;
  el.classList.add('shown');
}

/** Takes one `match:state` push. */
function receive(push: MatchPush) {
  const now = performance.now();
  if (push.matchId !== matchId) {
    if (matchId !== null) view.reset();
    matchId = push.matchId;
    timeline.clear();
    predictor.reset();
    fightSent = false;
    clearOutro();
    still = null;
  }
  status = push.status;
  if (push.status === 'over' && !overAt) overAt = now;
  else if (push.status !== 'over') overAt = 0;
  if (push.view && push.tick !== undefined && push.tick > (timeline.latest?.tick ?? -1)) {
    timeline.push(push.tick, push.view, now);
    predictor.receive(push.view, push.tick, push.ack, now);
    if (push.tick >= COUNTDOWN_TICKS && !fightSent) {
      // Keys held through the countdown count for nothing on the server: say what is held now.
      fightSent = true;
      if (controls.held() !== 'none') sendInput(controls.held(), false);
    }
  }
  if (push.status === 'over') finish(push);
}

/** Shows the player's place, then tells the Hub the end of the Match has played out. */
function finish(push: MatchPush) {
  if (doneFor === push.matchId) return;
  doneFor = push.matchId;
  const places = push.result?.seats ?? [];
  const place = places.find((s) => s.player === myId)?.place;
  const first = places.filter((s) => s.place === 1).map((s) => s.player);
  const draw = first.length === places.length && places.length > 1;
  if (place === undefined) outro = 'Hết trận';
  else if (draw) outro = 'Hoà';
  else outro = place === 1 ? 'Thắng!' : `Hạng ${place}`;
  winners = draw ? [] : first.map((id) => seats.findIndex((s) => s.id === id));
  outroAt = performance.now() + LAST_BLOW_MS;
  clearTimeout(doneTimer);
  doneTimer = window.setTimeout(() => bridge.done(), OUTRO_MS);
}

/** Sends the direction held (and a bomb, if asked) as one numbered input. */
function sendInput(move: Dir, bomb: boolean) {
  const mine = timeline.latest?.state.players[me];
  if (status !== 'playing' || !mine || mine.out !== null) return;
  const now = performance.now();
  const { seq, input } = predictor.press(move, bomb, now);
  bridge
    .send('input', { seq, input })
    .then(() => predictor.noteRoundTrip(performance.now() - now))
    .catch(() => {});
}

const controls = attachControls(
  { onChange: sendInput },
  document.getElementById('pad') as HTMLElement,
  bombEl,
);
addEventListener('blur', () => controls.release());

// The roster beside the arena: who is who, and how many hits each can still take.
let rosterKey = '';
let hudKey = '';
let faces: HTMLCanvasElement[] = [];
function buildRoster() {
  if (faces.length < seats.length) faces = view.portraits(seats.length, 96);
  rosterEl.replaceChildren(
    ...seats.map((seat, i) => {
      const item = document.createElement('li');
      item.className = `seat${i === me ? ' me' : ''}`;
      item.style.setProperty('--c', `var(--seat-${i % SEAT_COLORS.length})`);
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = seat.name;
      const hearts = document.createElement('span');
      hearts.className = 'hearts';
      hearts.append(...Array.from({ length: HEARTS }, () => document.createElement('i')));
      item.append(faces[i] as HTMLCanvasElement, name, hearts);
      return item;
    }),
  );
  rosterKey = '';
  hudKey = '';
}

const clockText = (ticks: number) => {
  const seconds = Math.max(0, Math.ceil(ticks / TICK_RATE));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

let saidCount = 0;
/** The countdown and the last seconds, each said once. */
function announce(tick: number, now: number) {
  const toGo = Math.ceil((COUNTDOWN_TICKS - tick) / TICK_RATE);
  const left = Math.ceil((MATCH_TICKS - (tick - COUNTDOWN_TICKS)) / TICK_RATE);
  const count = toGo > 0 ? toGo : left <= LAST_SECONDS && left > 0 ? -left : 0;
  if (count === saidCount) return;
  if (saidCount > 0 && count <= 0) {
    goUntil = now + GO_MS;
    sounds.play('go');
  } else if (count > 0) sounds.play('count');
  else if (count < 0 && outroAt > now) sounds.play('tick');
  saidCount = count;
}

/** Refreshes the roster, clock and banner from the picture on screen; only touches what changed. */
function updateHud(pic: Picture | null, bombsLeft: number, now: number) {
  let banner = '';
  let quiet = false;
  let clock = clockText(MATCH_TICKS);
  let low = false;
  let count = false;
  const players = pic?.players ?? [];
  if (!pic || status === 'loading') {
    banner = 'Đang chờ mọi người';
    quiet = true;
  } else if (pic.tick < COUNTDOWN_TICKS) {
    announce(pic.tick, now);
    banner = String(Math.max(1, Math.ceil((COUNTDOWN_TICKS - pic.tick) / TICK_RATE)));
    count = true;
  } else {
    announce(pic.tick, now);
    const left = MATCH_TICKS - (pic.tick - COUNTDOWN_TICKS);
    clock = clockText(left);
    low = left <= 20 * TICK_RATE;
    if (now < goUntil) banner = 'Bắt đầu!';
  }
  const ended = now >= outroAt;
  if (ended) {
    banner = outro;
    quiet = count = false;
  }

  const key = `${players.map((p) => `${p.hp}${p.out === null ? '' : 'x'}`).join()}|${clock}|${banner}|${low}|${quiet}|${bombsLeft}`;
  if (key === hudKey) return;
  hudKey = key;
  if (clockEl.textContent !== clock) {
    clockEl.textContent = clock;
    if (low) replay(clockEl);
  }
  clockEl.classList.toggle('low', low);
  if (bannerEl.textContent !== banner) {
    if (banner) {
      bannerEl.textContent = banner;
      replay(bannerEl);
    } else {
      bannerEl.textContent = '';
      bannerEl.classList.remove('shown');
    }
  }
  bannerEl.classList.toggle('count', count);
  bannerEl.classList.toggle('won', winners.includes(me) && ended);
  document.body.classList.toggle('ended', ended);
  bombEl.classList.toggle('empty', bombsLeft === 0);
  bombEl.querySelectorAll('.stock i').forEach((pip, i) => {
    pip.classList.toggle('used', i >= bombsLeft);
  });
  bannerEl.classList.toggle('quiet', quiet);
  const rosterNow = players.map((p) => p.hp).join();
  if (rosterNow === rosterKey) return;
  rosterKey = rosterNow;
  [...rosterEl.children].forEach((item, i) => {
    const player = players[i];
    if (!player) return;
    item.classList.toggle('out', player.out !== null);
    const filled = Math.ceil(Math.max(0, player.hp) / BOMB_DAMAGE);
    [...(item.querySelector('.hearts')?.children ?? [])].forEach((heart, h) => {
      heart.classList.toggle('lost', h >= filled);
    });
  });
}

/** The state `init` carried as a frame: at the opening only if nobody has moved yet. */
const still0 = (state: State): Frame => {
  const fresh = state.players.every(
    (p, seat) => p.x === (SPAWNS[seat]?.x ?? 0) + 0.5 && p.y === (SPAWNS[seat]?.y ?? 0) + 0.5,
  );
  const tick = fresh && !state.bombs.length ? 0 : COUNTDOWN_TICKS;
  const snap = { tick, state };
  return { tick, from: snap, to: snap, alpha: 0 };
};

/** Where to draw the viewer's character: ahead of the snapshots while playing, back with them after. */
function placeMine(pic: Picture, now: number, dt: number): Position | null {
  if (me < 0 || !timeline.latest) return null;
  if (status === 'playing') {
    lastMine = predictor.position(now, dt);
    return lastMine;
  }
  const seen = pic.players[me];
  if (!lastMine || !seen) return null;
  const k = smooth((now - overAt) / 400);
  return { x: lastMine.x + (seen.x - lastMine.x) * k, y: lastMine.y + (seen.y - lastMine.y) * k };
}

let before = performance.now();
function loop(now: number) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, Math.max(0, (now - before) / 1000));
  before = now;
  const frame = timeline.frame(now) ?? (still ? still0(still) : null);
  if (!frame) {
    view.idle();
    updateHud(null, MAX_BOMBS, now);
    return;
  }
  const pic = picture(frame);
  const playing = status === 'playing' && timeline.latest !== null && me >= 0;
  const ghosts = playing && !demo ? predictor.ghosts(now, pic.bombs) : [];
  if (now >= outroAt && !cheered) {
    cheered = true;
    view.celebrate(winners, now);
    if (me >= 0) sounds.play(winners.includes(me) ? 'win' : 'lose');
  } else if (now < outroAt) cheered = false;
  view.draw({
    picture: pic,
    me,
    mine: demo ? null : placeMine(pic, now, dt),
    held: status === 'playing' ? controls.held() : 'none',
    ghosts,
    now,
    dt,
  });
  const down = pic.bombs.filter((b) => b.owner === me).length + ghosts.length;
  updateHud(pic, Math.max(0, MAX_BOMBS - down), now);
}
let cheered = false;

function layout() {
  view.resize(canvas.clientWidth, canvas.clientHeight);
}
const params = new URLSearchParams(location.search);
const demo = params.has('demo');
if (params.has('splash')) void showSplash();
else {
  new ResizeObserver(layout).observe(canvas);
  layout();
  requestAnimationFrame(loop);
  if (demo) void playDemo();
  else bridge.ready();
}

/** `?demo[=seed]`: four computers play a Match here, with no server. */
async function playDemo() {
  const { DemoMatch, DEMO_NAMES } = await import('./demo.js');
  const match = new DemoMatch(Number(params.get('demo')) || 7);
  seats = DEMO_NAMES.map((name, i) => ({ id: `${i}`, name, bot: i > 0 }));
  myId = '0';
  me = 0;
  buildRoster();
  const began = performance.now();
  const step = () => {
    const push = (status: MatchPush['status']) =>
      receive({ matchId: 'demo', status, view: match.state, tick: match.tick, ...match.result });
    while (!match.over && match.tick * 50 < performance.now() - began) {
      match.step();
      if (match.over) push('over');
      else if (match.tick % 2 === 0) push('playing');
    }
    if (!match.over) requestAnimationFrame(step);
  };
  step();
}

/** `?splash`: the staged moment the Hub's art is made from (`scripts/splash.mjs`). */
async function showSplash() {
  const { splashState } = await import('./demo.js');
  document.body.classList.add('splash');
  view.resize(innerWidth, innerHeight);
  view.stage(splashState());
  document.body.setAttribute('data-ready', '');
}

const byTouch = matchMedia('(pointer: coarse)').matches;
const myself = () => timeline.latest?.state.players[me];
const fighting = () =>
  status === 'playing' &&
  !outro &&
  (timeline.latest?.tick ?? 0) >= COUNTDOWN_TICKS &&
  myself()?.out === null;
const myBombs = () => timeline.latest?.state.bombs.filter((b) => b.owner === me).length ?? 0;
let bombed = false;
createGuide({
  id: 'dat-bom',
  steps: [
    {
      text: byTouch ? 'Giữ các nút này để đi.' : 'Đi bằng phím WASD hoặc mũi tên.',
      ...(byTouch && { at: '#pad' }),
      open: true,
      when: fighting,
      change: () => `${myself()?.x} ${myself()?.y}`,
    },
    {
      text: byTouch
        ? 'Tới cạnh thùng gỗ rồi bấm nút này để đặt bom.'
        : 'Tới cạnh thùng gỗ rồi bấm phím cách để đặt bom.',
      ...(byTouch && { at: '#bomb' }),
      open: true,
      when: fighting,
      done: () => myBombs() > 0,
    },
    {
      text: 'Bom nổ theo hình chữ thập. Tránh ra khỏi ô đỏ!',
      open: true,
      when: () => {
        bombed ||= myBombs() > 0;
        return fighting() && myBombs() > 0;
      },
      done: () => bombed && !myBombs(),
    },
    {
      text: 'Người cuối cùng còn đứng là thắng.',
      open: true,
      when: fighting,
    },
  ],
});
