/** Bom Nguyên Tố's client: the pick, then the server's snapshots drawn in Three.js. */
import {
  type BridgeSeat,
  type BridgeSettings,
  createGameBridge,
  createGuide,
} from '@xomdao/bridge';
import {
  blastCells,
  bombFor,
  canAct,
  frostCells,
  gustCells,
  newArena,
} from '../server/game/arena.js';
import {
  BOMBS,
  type Cell,
  DASH_COOLDOWN,
  type Dir,
  ELEMENTS,
  type Element,
  endOf,
  fightAt,
  MATCH_TICKS,
  MAX_BOMBS,
  MAX_HP,
  MAX_RINGS,
  PICK_TICKS,
  type Player,
  ringAt,
  SHRINK_WARN,
  SKILL_COOLDOWN,
  type State,
  TICK_RATE,
} from '../server/game/model.js';
import { type Act, attachControls } from './controls.js';
import { ITEM_LOOKS, LOOKS, SEAT_COLORS, TEAM_COLORS } from './elements.js';
import { smooth } from './motion.js';
import { type Position, Predictor } from './predict.js';
import { type GardenEvent, GardenView } from './scene.js';
import { type Sound, Sounds } from './sound.js';
import { type Frame, type Picture, picture, Timeline } from './sync.js';

/** How long the final banner shows before the Hub is told the Match has played out. */
const OUTRO_MS = 3400;
/** How long the last blow is left to be seen before the banner. */
const LAST_BLOW_MS = 850;
/** How long "Bắt đầu!" shows after the countdown. */
const GO_MS = 700;
/** How long the line saying who is out shows. */
const TOAST_MS = 1900;
/** Seconds at the end of the Match that are counted aloud. */
const LAST_SECONDS = 10;
/** Pixels of a buddy's picture, in the pick and in the roster. */
const FACE = { card: 320, chip: 96 };
const PICK_KEY = 'bom-nguyen-to:pick';

interface MatchPush {
  matchId: string;
  status: 'loading' | 'playing' | 'over';
  view?: State;
  tick?: number;
  ack?: number;
  result?: { seats: { player: string; place: number }[] };
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('view');
const rosterEl = $('roster');
const clockEl = $('clock');
const bannerEl = $('banner');
const alertEl = $('alert');
const toastEl = $('toast');
const hurtEl = $('hurt');
const floatersEl = $('floaters');
const pickEl = $('pick');
const cardsEl = $('cards');
const picksEl = $('picks');
const pickClockEl = $('pick-clock');
const readyEl = $<HTMLButtonElement>('ready');
const skillEl = $('skill');
const dashEl = $('dash');
const bombEl = $('bomb');
const stockEl = $('stock');

const view = new GardenView(canvas);
view.onEvent = witness;
const timeline = new Timeline();
const predictor = new Predictor(-1);
const sounds = new Sounds();

let myId = '';
let me = -1;
let seats: BridgeSeat[] = [];
let colors: readonly string[] = SEAT_COLORS;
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
let cheered = false;
/** When the banner of the end is due; `Infinity` while playing. */
let outroAt = Number.POSITIVE_INFINITY;
/** Where the viewer's buddy was last drawn, and when the Match ended there. */
let lastMine: Position | null = null;
let overAt = 0;
/** The element asked for and not yet in a snapshot, so the card lights at once. */
let wanted: Element | null = null;
let restored = false;
let readySent = false;
let saidCount = 0;

const bridge = createGameBridge({
  onInit(init) {
    applySettings(init.settings);
    myId = init.player.id;
    seats = init.room.seats;
    me = seats.findIndex((s) => s.id === myId);
    predictor.seat = me;
    predictor.reset();
    timeline.clear();
    view.reset();
    matchId = null;
    status = 'loading';
    still = (init.match as State | null) ?? null;
    resetMatch();
    controls.release();
    if (still) setColors(still);
    buildRoster();
    buildCards();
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

function resetMatch() {
  fightSent = false;
  outro = '';
  winners = [];
  cheered = false;
  outroAt = Number.POSITIVE_INFINITY;
  lastMine = null;
  clearTimeout(doneTimer);
  doneFor = null;
  wanted = null;
  restored = false;
  readySent = false;
  saidCount = 0;
  toastEl.classList.remove('shown');
  floatersEl.replaceChildren();
}

const colorOf = (seat: number) => colors[seat % colors.length] as string;

/** Teams get warm against cool colours; that is only known from the first state. */
function setColors(state: State) {
  const teams = state.players.some((p) => p.side !== p.seat);
  const next = teams ? TEAM_COLORS : SEAT_COLORS;
  if (next === colors) return;
  colors = next;
  view.setColors(colors);
  buildRoster();
  buildCards();
}

function receive(push: MatchPush) {
  const now = performance.now();
  if (push.matchId !== matchId) {
    if (matchId !== null) view.reset();
    matchId = push.matchId;
    timeline.clear();
    predictor.reset();
    still = null;
    resetMatch();
  }
  status = push.status;
  if (push.status !== 'over') overAt = 0;
  else if (!overAt) overAt = now;
  if (push.view && push.tick !== undefined && push.tick > (timeline.latest?.tick ?? -1)) {
    setColors(push.view);
    timeline.push(push.tick, push.view, now);
    predictor.receive(push.view, push.tick, push.ack, now);
    if (push.view.phase === 'pick') restorePick(push.view);
    if (push.view.phase === 'fight' && push.tick >= fightAt(push.view) && !fightSent) {
      // Keys held through the countdown count for nothing on the server: say what is held now.
      fightSent = true;
      if (controls.held() !== 'none') sendInput(controls.held(), null);
    }
  }
  if (push.status === 'over') finish(push);
}

const BLAST_SOUNDS = {
  plain: 'boom',
  fire: 'blaze',
  water: 'wave',
  lightning: 'thunder',
  wind: 'gust',
  frost: 'freeze',
  gust: 'gust',
} as const satisfies Record<string, Sound>;

/** Sounds what the garden has just shown, and puts words to it. */
function witness(event: GardenEvent) {
  const voice = { pan: event.x * 0.6, rate: 0.95 + Math.random() * 0.1 };
  const quieter = { ...voice, gain: 0.5 };
  switch (event.kind) {
    case 'blast':
      sounds.play(BLAST_SOUNDS[event.what], voice);
      if (event.what === 'wind') sounds.play('boom', quieter);
      return;
    case 'cast':
      if (event.element !== 'ice' && event.element !== 'wind')
        sounds.play('skill', event.seat === me ? voice : quieter);
      return;
    case 'hurt':
    case 'out': {
      const mine = event.seat === me;
      sounds.play(event.kind, mine ? voice : quieter);
      if (mine) replay(hurtEl);
      if (event.kind === 'hurt') floater(event.seat, `−${event.amount}`, mine ? 'hit mine' : 'hit');
      else
        toast(
          mine ? 'Bạn đã bị loại' : `${seats[event.seat]?.name ?? ''} bị loại`,
          colorOf(event.seat),
        );
      return;
    }
    case 'gain':
      sounds.play('pickup', event.seat === me ? voice : { ...voice, gain: 0.3 });
      if (event.seat === me) {
        const { gain, color } = ITEM_LOOKS[event.item];
        floater(me, gain, 'gain', color);
      }
      return;
    case 'dash':
      sounds.play('dash', event.seat === me ? voice : quieter);
      return;
    default:
      sounds.play(event.kind, voice);
  }
}

/** Words that rise from over a buddy and fade. */
function floater(seat: number, text: string, look: string, color?: string) {
  const at = view.over(seat);
  if (!at) return;
  const el = document.createElement('span');
  el.className = `floater ${look}`;
  el.textContent = text;
  el.style.left = `${at.x}px`;
  el.style.top = `${at.y}px`;
  if (color) el.style.setProperty('--c', color);
  el.addEventListener('animationend', () => el.remove());
  while (floatersEl.childElementCount > 7) floatersEl.firstElementChild?.remove();
  floatersEl.append(el);
}

let toastTimer = 0;
function toast(text: string, color: string) {
  toastEl.textContent = text;
  toastEl.style.setProperty('--c', color);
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

/** Shows the player's place, then tells the Hub the end of the Match has played out. */
function finish(push: MatchPush) {
  if (doneFor === push.matchId) return;
  doneFor = push.matchId;
  const places = push.result?.seats ?? [];
  const place = places.find((s) => s.player === myId)?.place;
  const first = places.filter((s) => s.place === 1).map((s) => s.player);
  const draw = first.length === places.length && places.length > 1;
  if (place === undefined || places.length === 1) outro = 'Hết trận';
  else if (draw) outro = 'Hoà';
  else if (colors === TEAM_COLORS) outro = place === 1 ? 'Thắng!' : 'Thua';
  else outro = place === 1 ? 'Thắng!' : `Hạng ${place}`;
  const alone = places.length === 1;
  winners = draw || alone ? [] : first.map((id) => seats.findIndex((s) => s.id === id));
  outroAt = performance.now() + LAST_BLOW_MS;
  clearTimeout(doneTimer);
  doneTimer = window.setTimeout(() => bridge.done(), OUTRO_MS);
}

function send(seq: number, input: object) {
  const now = performance.now();
  bridge
    .send('input', { seq, input })
    .then(() => predictor.noteRoundTrip(performance.now() - now))
    .catch(() => {});
}

/** Sends the direction held, and an action if asked, as one numbered input. */
function sendInput(move: Dir, act: Act | null) {
  const latest = timeline.latest;
  const mine = latest?.state.players[me];
  if (status !== 'playing' || !latest || !mine || mine.out !== null) return;
  if (latest.state.phase !== 'fight') return;
  const now = performance.now();
  const { seq, input } = predictor.press(move, act ? { [act]: true } : {}, now);
  // A skill or a dash that is sure to be taken shows at once.
  if (act && latest.tick >= fightAt(latest.state) && canAct(mine)) {
    if (act === 'dash' && mine.dashCd <= 0) view.foresee(me, 'dash', now);
    if (act === 'skill' && mine.skillCd <= 0) view.foresee(me, 'cast', now);
  }
  send(seq, input);
}

// The pick: five buddies, who picked what, and Sẵn sàng.

function choose(element: Element) {
  const mine = timeline.latest?.state.players[me];
  if (!mine || mine.ready || readySent || status !== 'playing') return;
  wanted = element;
  try {
    localStorage.setItem(PICK_KEY, element);
  } catch {}
  sounds.play('pick', { rate: 0.9 + ELEMENTS.indexOf(element) * 0.09 });
  send(predictor.next(), { move: 'none', pick: element });
  renderPick(timeline.latest?.state ?? null);
}

function ready() {
  const mine = timeline.latest?.state.players[me];
  if (!mine || mine.ready || readySent || status !== 'playing') return;
  readySent = true;
  sounds.play('go', { gain: 0.7 });
  send(predictor.next(), { move: 'none', ready: true });
  renderPick(timeline.latest?.state ?? null);
}

/** Picks the buddy chosen last time, once, at the start of the pick. */
function restorePick(state: State) {
  if (restored || me < 0) return;
  restored = true;
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(PICK_KEY);
  } catch {}
  const mine = state.players[me];
  if (saved && ELEMENTS.includes(saved as Element) && mine && mine.element !== saved)
    choose(saved as Element);
}

const controls = attachControls({ onChange: sendInput }, $('pad'), {
  bomb: bombEl,
  skill: skillEl,
  dash: dashEl,
});
addEventListener('blur', () => controls.release());
addEventListener('keydown', (event) => {
  const state = timeline.latest?.state;
  if (state?.phase !== 'pick' || event.repeat) return;
  const element = ELEMENTS[Number.parseInt(event.key, 10) - 1];
  if (element) choose(element);
  if (event.code === 'Enter' || event.code === 'Space') {
    event.preventDefault();
    ready();
  }
});

/** The 7 × 7 sketch of what an element's skill or bomb covers, round the buddy. */
function shapeOf(element: Element): Cell[] {
  const arena = newArena(1, false, () => 1);
  const rows = arena.rows.map(() => '...........');
  const at = { x: 5, y: 4 };
  const buddy = { ...(arena.players[0] as Player), element, boost: 10, facing: 'right' as const };
  if (element === 'ice') return frostCells(rows, at);
  if (element === 'wind') return gustCells(rows, at, 'right');
  return blastCells(rows, bombFor(buddy, at));
}

const span = (className: string, text = '') => {
  const el = document.createElement('span');
  el.className = className;
  el.textContent = text;
  return el;
};

function buildCards() {
  cardsEl.replaceChildren(
    ...ELEMENTS.map((element, i) => {
      const look = LOOKS[element];
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'card';
      card.dataset.element = element;
      card.style.setProperty('--c', look.color);
      card.style.setProperty('--glow', look.glow);
      card.setAttribute('aria-label', `${look.buddy} (${i + 1})`);
      const stand = span('stand');
      stand.append(view.portrait(element, colorOf(Math.max(0, me)), FACE.card));
      const shape = span('shape');
      const cells = shapeOf(element);
      for (let y = 1; y <= 7; y++) {
        for (let x = 2; x <= 8; x++) {
          const dot = document.createElement('i');
          if (x === 5 && y === 4) dot.className = 'at';
          else if (cells.some((c) => c.x === x && c.y === y)) dot.className = 'on';
          shape.append(dot);
        }
      }
      stand.append(shape);
      card.append(
        stand,
        span('buddy', look.buddy),
        span('skill', look.skill),
        span('effect', look.effect),
      );
      card.addEventListener('click', () => choose(element));
      return card;
    }),
  );
  pickKey = '';
}
readyEl.addEventListener('click', ready);

let pickKey = '';
function renderPick(state: State | null) {
  const picking = state?.phase === 'pick';
  if (pickEl.hidden === picking) {
    pickEl.hidden = !picking;
    document.body.classList.toggle('picking', picking);
  }
  if (!state || !picking) return;
  const mine = state.players[me];
  const chosen = mine?.ready ? mine.element : (wanted ?? mine?.element);
  const locked = !mine || mine.ready || readySent;
  const key = `${chosen}|${locked}|${state.players.map((p) => `${p.element}${p.ready}`).join()}`;
  if (key === pickKey) return;
  pickKey = key;
  for (const card of cardsEl.children as HTMLCollectionOf<HTMLButtonElement>) {
    card.classList.toggle('chosen', card.dataset.element === chosen);
    card.disabled = locked;
  }
  readyEl.disabled = locked;
  readyEl.textContent = locked && mine ? 'Đã sẵn sàng' : 'Sẵn sàng';
  picksEl.replaceChildren(
    ...state.players.map((p, i) => {
      const item = document.createElement('li');
      item.classList.toggle('ready', p.ready || (i === me && readySent));
      item.style.setProperty('--c', colorOf(i));
      item.append(
        view.portrait(i === me && chosen ? chosen : p.element, colorOf(i), FACE.chip),
        span('name', seats[i]?.name ?? `Ghế ${i + 1}`),
      );
      return item;
    }),
  );
}

// The roster beside the garden: who is who, and how much HP each has left.
let rosterKey = '';
let hudKey = '';
function buildRoster() {
  rosterEl.replaceChildren(
    ...seats.map((seat, i) => {
      const item = document.createElement('li');
      item.className = `seat${i === me ? ' me' : ''}`;
      item.style.setProperty('--c', colorOf(i));
      const hp = span('hp');
      hp.append(document.createElement('b'), document.createElement('i'));
      item.append(span('face'), span('name', seat.name), hp);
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

/** The countdown and the last seconds, each said once. */
function announce(state: State, tick: number, now: number) {
  const toGo = Math.ceil((fightAt(state) - tick) / TICK_RATE);
  const left = Math.ceil((endOf(state) - tick) / TICK_RATE);
  const count = toGo > 0 ? toGo : left <= LAST_SECONDS && left > 0 ? -left : 0;
  if (count === saidCount) return;
  if (saidCount > 0 && count <= 0) {
    goUntil = now + GO_MS;
    sounds.play('go');
  } else if (count > 0) sounds.play('count');
  else if (count < 0 && outroAt > now) sounds.play('tick');
  saidCount = count;
}

/** A button's cooldown: the sweep over it, the seconds left, and a pop when it is ready again. */
function cooldown(el: HTMLElement, ticks: number, whole: number) {
  const left = Math.max(0, ticks);
  el.style.setProperty('--cool', (left / whole).toFixed(3));
  const seconds = left > 0 ? String(Math.ceil(left / TICK_RATE)) : '';
  if (el.dataset.left === seconds) return;
  if (el.dataset.left && !seconds) replay(el);
  el.dataset.left = seconds;
}

let skillFace = '';
function updateHud(pic: Picture | null, ghosts: number, serverTick: number, now: number) {
  const state = timeline.latest?.state ?? still;
  renderPick(state ?? null);
  const ended = now >= outroAt;
  let banner = '';
  let quiet = false;
  let count = false;
  let clock = clockText(MATCH_TICKS);
  let low = false;
  let alert = false;
  const players = pic?.players ?? [];
  if (!pic || status === 'loading') {
    banner = 'Đang chờ mọi người';
    quiet = true;
  } else if (state?.phase === 'pick') {
    const left = Math.max(0, Math.ceil((PICK_TICKS - serverTick) / TICK_RATE));
    if (pickClockEl.textContent !== `${left}`) {
      pickClockEl.textContent = `${left}`;
      pickClockEl.classList.toggle('low', left <= 5);
    }
  } else if (state && pic.phase === 'fight') {
    if (!ended) announce(state, pic.tick, now);
    if (pic.tick < fightAt(state)) {
      banner = String(Math.max(1, Math.ceil((fightAt(state) - pic.tick) / TICK_RATE)));
      count = true;
    } else {
      const left = endOf(state) - Math.min(pic.tick, timeline.latest?.tick ?? pic.tick);
      clock = clockText(left);
      low = left <= 20 * TICK_RATE;
      if (now < goUntil) banner = 'Bắt đầu!';
      if (state.rings < MAX_RINGS && status === 'playing') {
        const falls = ringAt(state, state.rings) - serverTick;
        alert = falls <= SHRINK_WARN && falls > 0;
      }
    }
  }
  if (ended) {
    banner = outro;
    quiet = count = false;
  }

  const mine = players[me];
  if (mine) {
    const look = LOOKS[mine.element];
    if (skillFace !== `${mine.element}${colorOf(me)}`) {
      skillFace = `${mine.element}${colorOf(me)}`;
      $('skill-face').replaceChildren(view.portrait(mine.element, colorOf(me), FACE.chip));
      $('skill-name').textContent = look.skill;
      skillEl.setAttribute('aria-label', look.skill);
      skillEl.style.setProperty('--glow', look.glow);
      skillEl.style.setProperty('--c', look.color);
    }
    cooldown(skillEl, mine.skillCd, SKILL_COOLDOWN);
    cooldown(dashEl, mine.dashCd, DASH_COOLDOWN);
    skillEl.classList.toggle('boosted', mine.boost > 0);
  }
  const down = (pic?.bombs.filter((b) => b.owner === me).length ?? 0) + ghosts;
  const most = mine?.bombs ?? BOMBS;
  const bombsLeft = Math.max(0, most - down);
  const gone = mine ? mine.out !== null : false;
  const icy = (mine?.frozen ?? 0) > 0 && !gone;

  const key = `${players.map((p) => `${p.hp}${p.element}${p.out === null ? '' : 'x'}`).join()}|${clock}|${banner}|${low}|${quiet}|${alert}|${bombsLeft}/${most}|${icy}`;
  if (key === hudKey) return;
  hudKey = key;
  if (clockEl.textContent !== clock) {
    clockEl.textContent = clock;
    if (low) replay(clockEl);
  }
  clockEl.classList.toggle('low', low);
  alertEl.classList.toggle('shown', alert);
  if (bannerEl.textContent !== banner) {
    bannerEl.textContent = banner;
    if (banner) replay(bannerEl);
    else bannerEl.classList.remove('shown');
  }
  bannerEl.classList.toggle('quiet', quiet);
  bannerEl.classList.toggle('count', count);
  bannerEl.classList.toggle('won', ended && winners.includes(me));
  document.body.classList.toggle('ended', ended);
  document.body.classList.toggle('icy', icy);
  document.body.classList.toggle('gone', gone);
  bombEl.classList.toggle('empty', bombsLeft === 0);
  if (stockEl.childElementCount !== most)
    stockEl.replaceChildren(
      ...Array.from({ length: Math.min(MAX_BOMBS, most) }, () => document.createElement('i')),
    );
  [...stockEl.children].forEach((pip, i) => {
    pip.classList.toggle('used', i >= bombsLeft);
  });
  const rosterNow = players.map((p) => `${p.hp}${p.element}${p.out}`).join();
  if (rosterNow === rosterKey) return;
  rosterKey = rosterNow;
  [...rosterEl.children].forEach((item, i) => {
    const player = players[i];
    if (!player) return;
    item.classList.toggle('out', player.out !== null);
    const face = item.querySelector('.face') as HTMLElement;
    if (face.dataset.element !== player.element) {
      face.dataset.element = player.element;
      face.replaceChildren(view.portrait(player.element, colorOf(i), FACE.chip));
    }
    const share = `${(Math.max(0, player.hp) / MAX_HP) * 100}%`;
    for (const bar of item.querySelectorAll<HTMLElement>('.hp > *')) bar.style.width = share;
    item.classList.toggle('weak', player.hp > 0 && player.hp <= 35);
  });
}

/** The state `init` carried as a frame: in the middle of the fight, unless the pick goes on. */
const stillFrame = (state: State): Frame => {
  const tick = state.phase === 'pick' ? 0 : fightAt(state);
  const snap = { tick, state };
  return { tick, from: snap, to: snap, alpha: 0 };
};

/** Where to draw the viewer's buddy: ahead of the snapshots while playing, back with them after. */
function placeMine(pic: Picture, now: number, dt: number): Position | null {
  if (me < 0 || !timeline.latest || demo) return null;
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
  const frame = timeline.frame(now) ?? (still ? stillFrame(still) : null);
  if (!frame) {
    view.idle();
    updateHud(null, 0, 0, now);
    return;
  }
  const pic = picture(frame);
  const serverTick = timeline.serverTick(now) ?? frame.tick;
  const playing = status === 'playing' && timeline.latest !== null && me >= 0;
  const ghosts = playing && !demo ? predictor.ghosts(now, pic.bombs) : [];
  if (now >= outroAt && !cheered) {
    cheered = true;
    view.celebrate(winners, now);
    if (me >= 0) sounds.play(winners.length && !winners.includes(me) ? 'lose' : 'win');
  }
  view.draw({
    picture: pic,
    me,
    mine: placeMine(pic, now, dt),
    held: status === 'playing' ? controls.held() : 'none',
    ghosts,
    serverTick,
    now,
    dt,
  });
  updateHud(pic, ghosts.length, serverTick, now);
}

const params = new URLSearchParams(location.search);
const demo = params.has('demo');
if (params.has('splash')) void showSplash();
else {
  const layout = () => view.resize(canvas.clientWidth, canvas.clientHeight);
  new ResizeObserver(layout).observe(canvas);
  layout();
  requestAnimationFrame(loop);
  if (demo) void playDemo();
  else bridge.ready();
}

/** `?demo[=seed]&pick=<s>&skip=<s>&teams`: four computers play a Match here, with no server. */
async function playDemo() {
  const { DemoMatch, DEMO_NAMES } = await import('./demo.js');
  const number = (name: string) => Number(params.get(name)) || 0;
  const match = new DemoMatch({
    seed: number('demo') || 7,
    pick: number('pick'),
    skip: number('skip'),
    teams: params.has('teams'),
  });
  if (params.has('low')) view.setGraphics(true);
  seats = DEMO_NAMES.map((name, i) => ({ id: `${i}`, name, bot: i > 0 }));
  myId = '0';
  me = 0;
  buildRoster();
  buildCards();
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
const nowState = () => timeline.latest?.state;
const myself = () => nowState()?.players[me];
const fighting = () =>
  status === 'playing' &&
  !outro &&
  nowState()?.phase === 'fight' &&
  performance.now() > goUntil &&
  myself()?.out === null;
const myBombs = () => nowState()?.bombs.filter((b) => b.owner === me).length ?? 0;
createGuide({
  id: 'bom-nguyen-to',
  steps: [
    {
      text: 'Chọn một bạn nhỏ. Mỗi bạn có kỹ năng riêng.',
      at: '#cards',
      when: () => nowState()?.phase === 'pick' && !readySent,
      next: 'Tiếp',
      change: () => wanted,
    },
    {
      text: 'Bấm Sẵn sàng để vào trận.',
      at: '#ready',
      when: () => nowState()?.phase === 'pick',
      done: () => readySent || nowState()?.phase === 'fight',
    },
    {
      text: byTouch ? 'Giữ các nút này để đi.' : 'Đi bằng phím WASD hoặc mũi tên.',
      ...(byTouch && { at: '#pad' }),
      open: true,
      when: fighting,
      change: () => `${myself()?.x} ${myself()?.y}`,
    },
    {
      text: byTouch
        ? 'Đặt bom cạnh thùng gỗ rồi tránh ra xa.'
        : 'Bấm phím cách để đặt bom, rồi tránh ra xa.',
      at: '#bomb',
      open: true,
      when: fighting,
      done: () => myBombs() > 0,
    },
    {
      text: byTouch ? 'Bấm để dùng kỹ năng của bạn.' : 'Bấm phím E để dùng kỹ năng của bạn.',
      at: '#skill',
      open: true,
      when: () => fighting() && !myBombs(),
      next: 'Đã hiểu',
      done: () => (myself()?.skillCd ?? 0) > 0,
    },
  ],
});
