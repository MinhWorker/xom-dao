/** Bom Nguyên Tố's client: the pick, then the server's snapshots drawn in Three.js. */
import { type BridgeSeat, type BridgeSettings, createGameBridge } from '@xomdao/bridge';
import { blastCells, bombFor, frostCells, gustCells, newArena } from '../server/game/arena.js';
import {
  type Cell,
  DASH_COOLDOWN,
  type Dir,
  ELEMENTS,
  type Element,
  endOf,
  fightAt,
  MATCH_TICKS,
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
import { faceSvg, LOOKS, SEAT_COLORS, TEAM_COLORS } from './elements.js';
import { Predictor } from './predict.js';
import { GardenView } from './scene.js';
import { Sounds } from './sound.js';
import { type Frame, type Picture, picture, Timeline } from './sync.js';

const OUTRO_MS = 1800;
const GO_MS = 700;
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
const toastEl = $('toast');
const pickEl = $('pick');
const cardsEl = $('cards');
const picksEl = $('picks');
const pickClockEl = $('pick-clock');
const readyEl = $<HTMLButtonElement>('ready');
const skillEl = $('skill');
const dashEl = $('dash');

const view = new GardenView(canvas);
const timeline = new Timeline();
const predictor = new Predictor(-1);
const sounds = new Sounds();
const applySettings = (settings: BridgeSettings) => sounds.apply(settings);

let myId = '';
let me = -1;
let seats: BridgeSeat[] = [];
let colors: readonly string[] = SEAT_COLORS;
let matchId: string | null = null;
let status: MatchPush['status'] = 'loading';
let still: State | null = null;
let fightSent = false;
let goUntil = 0;
let doneFor: string | null = null;
let doneTimer = 0;
let outro = '';
/** The element asked for and not yet in a snapshot, so the card lights at once. */
let wanted: Element | null = null;
let restored = false;
let readySent = false;
let lastCount = -1;

const bridge = createGameBridge({
  onInit(init) {
    applySettings(init.settings);
    myId = init.player.id;
    seats = init.room.seats;
    me = seats.findIndex((s) => s.id === myId);
    predictor.seat = me;
    predictor.reset();
    timeline.clear();
    matchId = null;
    status = 'loading';
    still = (init.match as State | null) ?? null;
    resetMatch();
    controls.release();
    if (still) setColors(still);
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

function resetMatch() {
  fightSent = false;
  outro = '';
  clearTimeout(doneTimer);
  doneFor = null;
  wanted = null;
  restored = false;
  readySent = false;
  lastCount = -1;
}

/** Teams get warm against cool colours; that is only known from the first state. */
function setColors(state: State) {
  const teams = state.players.some((p) => p.side !== p.seat);
  const next = teams ? TEAM_COLORS : SEAT_COLORS;
  if (next === colors) return;
  colors = next;
  view.setColors(colors);
  buildRoster();
}

function receive(push: MatchPush) {
  const now = performance.now();
  if (push.matchId !== matchId) {
    matchId = push.matchId;
    timeline.clear();
    predictor.reset();
    still = null;
    resetMatch();
  }
  status = push.status;
  if (push.view && push.tick !== undefined && push.tick > (timeline.latest?.tick ?? -1)) {
    const before = timeline.latest?.state ?? null;
    setColors(push.view);
    timeline.push(push.tick, push.view, now);
    predictor.receive(push.view, push.tick, push.ack, now);
    listen(before, push.view);
    if (push.view.phase === 'pick') restorePick(push.view);
    if (push.view.phase === 'fight' && push.tick >= fightAt(push.view) && !fightSent) {
      fightSent = true;
      goUntil = now + GO_MS;
      sounds.play('go');
      if (controls.held() !== 'none') sendInput(controls.held(), null);
    }
  }
  if (push.status === 'over') finish(push);
}

/** Sounds for what changed between two snapshots. */
function listen(before: State | null, after: State) {
  if (!before) return;
  const mine = after.players[me];
  const was = before.players[me];
  const oldBombs = new Set(before.bombs.map((b) => b.id));
  if (after.bombs.some((b) => !oldBombs.has(b.id) && b.owner !== me)) sounds.play('place');
  const oldBlasts = new Set(before.blasts.map((b) => b.id));
  const fresh = after.blasts.filter((b) => !oldBlasts.has(b.id));
  if (fresh.some((b) => b.damage > 0)) sounds.play('boom');
  if (fresh.some((b) => b.kind === 'frost')) sounds.play('freeze');
  if (fresh.some((b) => b.kind === 'gust')) sounds.play('gust');
  if (after.zaps.length > before.zaps.length) sounds.play('zap');
  if (after.rings > before.rings) sounds.play('ring');
  if (mine && was) {
    if (mine.hp < was.hp) sounds.play('hurt');
    const grew =
      mine.hp > was.hp ||
      mine.range > was.range ||
      mine.bombs > was.bombs ||
      mine.speed > was.speed;
    if (grew) sounds.play('pickup');
    if (mine.skillCd > was.skillCd && mine.element !== 'ice' && mine.element !== 'wind')
      sounds.play('skill');
  }
}

function finish(push: MatchPush) {
  if (doneFor === push.matchId) return;
  doneFor = push.matchId;
  const places = push.result?.seats ?? [];
  const place = places.find((s) => s.player === myId)?.place;
  const winners = places.filter((s) => s.place === 1).length;
  if (place === undefined || places.length === 1) outro = 'Hết trận';
  else if (winners === places.length && places.length > 1) outro = 'Hoà';
  else if (colors === TEAM_COLORS) outro = place === 1 ? 'Thắng!' : 'Thua';
  else outro = place === 1 ? 'Thắng!' : `Hạng ${place}`;
  if (place !== undefined) sounds.play(outro === 'Thắng!' ? 'win' : 'lose');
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
  const state = timeline.latest?.state;
  const mine = state?.players[me];
  if (status !== 'playing' || !state || !mine || mine.out !== null) return;
  if (state.phase !== 'fight') return;
  const { seq, input } = predictor.press(move, act ? { [act]: true } : {}, performance.now());
  if (act === 'dash' && mine.dashCd <= 0) sounds.play('dash');
  if (act === 'bomb') sounds.play('place');
  send(seq, input);
}

function choose(element: Element) {
  const mine = timeline.latest?.state.players[me];
  if (!mine || mine.ready || status !== 'playing') return;
  wanted = element;
  try {
    localStorage.setItem(PICK_KEY, element);
  } catch {}
  sounds.play('pick');
  send(predictor.next(), { move: 'none', pick: element });
  renderPick(timeline.latest?.state ?? null);
}

function ready() {
  const mine = timeline.latest?.state.players[me];
  if (!mine || mine.ready || readySent || status !== 'playing') return;
  readySent = true;
  sounds.play('pick');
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
  bomb: $('bomb'),
  skill: skillEl,
  dash: dashEl,
});
addEventListener('blur', () => controls.release());
addEventListener('keydown', (event) => {
  const state = timeline.latest?.state;
  if (state?.phase !== 'pick' || event.repeat) return;
  const n = Number.parseInt(event.key, 10);
  const element = ELEMENTS[n - 1];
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
  const me = { ...(arena.players[0] as Player), element, boost: 10, facing: 'right' as const };
  if (element === 'ice') return frostCells(rows, at);
  if (element === 'wind') return gustCells(rows, at, 'right');
  return blastCells(rows, bombFor(me, at));
}

function buildCards() {
  cardsEl.replaceChildren(
    ...ELEMENTS.map((element, i) => {
      const look = LOOKS[element];
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'card';
      card.dataset.element = element;
      card.style.setProperty('--c', look.color);
      card.setAttribute('aria-label', `${look.buddy} (${i + 1})`);
      const face = document.createElement('span');
      face.className = 'face';
      face.innerHTML = faceSvg(element);
      const buddy = document.createElement('span');
      buddy.className = 'buddy';
      buddy.textContent = look.buddy;
      const skill = document.createElement('span');
      skill.className = 'skill';
      skill.textContent = look.skill;
      const effect = document.createElement('span');
      effect.className = 'effect';
      effect.textContent = look.effect;
      const shape = document.createElement('span');
      shape.className = 'shape';
      const cells = shapeOf(element);
      for (let y = 1; y <= 7; y++) {
        for (let x = 2; x <= 8; x++) {
          const dot = document.createElement('i');
          if (x === 5 && y === 4) dot.className = 'at';
          else if (cells.some((c) => c.x === x && c.y === y)) dot.className = 'on';
          shape.append(dot);
        }
      }
      card.append(face, buddy, skill, effect, shape);
      card.addEventListener('click', () => choose(element));
      return card;
    }),
  );
}
buildCards();
readyEl.addEventListener('click', ready);

let pickKey = '';
function renderPick(state: State | null) {
  const picking = state?.phase === 'pick';
  pickEl.hidden = !picking;
  document.body.classList.toggle('picking', picking);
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
      item.classList.toggle('ready', p.ready);
      item.style.setProperty('--c', colors[i % colors.length] as string);
      const face = document.createElement('span');
      face.className = 'face';
      face.innerHTML = faceSvg(i === me && chosen ? chosen : p.element);
      const name = document.createElement('span');
      name.textContent = seats[i]?.name ?? `Ghế ${i + 1}`;
      item.append(face, name);
      return item;
    }),
  );
}

let rosterKey = '';
let hudKey = '';
function buildRoster() {
  rosterEl.replaceChildren(
    ...seats.map((seat, i) => {
      const item = document.createElement('li');
      item.className = `seat${i === me ? ' me' : ''}`;
      item.style.setProperty('--c', colors[i % colors.length] as string);
      const face = document.createElement('span');
      face.className = 'face';
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = seat.name;
      const hp = document.createElement('span');
      hp.className = 'hp';
      hp.append(document.createElement('i'));
      item.append(face, name, hp);
      return item;
    }),
  );
  rosterKey = '';
}

const clockText = (ticks: number) => {
  const seconds = Math.max(0, Math.ceil(ticks / TICK_RATE));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

let skillFace = '';
function updateHud(pic: Picture | null, serverTick: number, now: number) {
  const state = timeline.latest?.state ?? still;
  renderPick(state ?? null);
  let banner = '';
  let quiet = false;
  let clock = clockText(MATCH_TICKS);
  let low = false;
  let toast = '';
  const players = pic?.players ?? [];
  if (outro) {
    banner = outro;
    const last = timeline.latest;
    if (last?.state.phase === 'fight') clock = clockText(endOf(last.state) - last.tick);
  } else if (!pic || status === 'loading') {
    banner = 'Đang chờ mọi người';
    quiet = true;
  } else if (state?.phase === 'pick') {
    const left = Math.max(0, Math.ceil((PICK_TICKS - serverTick) / TICK_RATE));
    pickClockEl.textContent = `${left}`;
  } else if (state && pic.tick < fightAt(state)) {
    const count = Math.max(1, Math.ceil((fightAt(state) - pic.tick) / TICK_RATE));
    banner = String(count);
    if (count !== lastCount && count <= 3) {
      lastCount = count;
      sounds.play('count');
    }
  } else if (state) {
    const left = endOf(state) - pic.tick;
    clock = clockText(left);
    low = left <= 20 * TICK_RATE;
    if (now < goUntil) banner = 'Bắt đầu!';
    if (state.rings < MAX_RINGS) {
      const falls = ringAt(state, state.rings) - serverTick;
      if (falls <= SHRINK_WARN && falls > 0) toast = 'Đá ong sắp rơi!';
    }
  }

  const mine = players[me];
  if (mine) {
    const look = LOOKS[mine.element];
    if (skillFace !== mine.element) {
      skillFace = mine.element;
      $('skill-face').innerHTML = faceSvg(mine.element);
      $('skill-name').textContent = look.skill;
      skillEl.setAttribute('aria-label', look.skill);
      skillEl.style.setProperty('--glow', look.glow);
    }
    skillEl.style.setProperty('--cool', String(Math.max(0, mine.skillCd) / SKILL_COOLDOWN));
    dashEl.style.setProperty('--cool', String(Math.max(0, mine.dashCd) / DASH_COOLDOWN));
    skillEl.classList.toggle('boosted', mine.boost > 0);
  }

  const key = `${players.map((p) => `${p.hp}${p.element}${p.out === null ? '' : 'x'}`).join()}|${clock}|${banner}|${low}|${quiet}|${toast}`;
  if (key === hudKey) return;
  hudKey = key;
  clockEl.textContent = clock;
  clockEl.classList.toggle('low', low);
  toastEl.textContent = toast;
  toastEl.classList.toggle('shown', toast !== '');
  if (bannerEl.textContent !== banner) {
    bannerEl.textContent = banner;
    bannerEl.classList.remove('shown');
    if (banner) {
      void bannerEl.offsetWidth;
      bannerEl.classList.add('shown');
    }
  }
  bannerEl.classList.toggle('quiet', quiet);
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
      face.innerHTML = faceSvg(player.element);
    }
    const bar = item.querySelector('.hp i') as HTMLElement;
    bar.style.width = `${(Math.max(0, player.hp) / MAX_HP) * 100}%`;
  });
}

const stillFrame = (state: State): Frame => {
  const snap = { tick: 0, state };
  return { tick: 0, from: snap, to: snap, alpha: 0 };
};

let before = performance.now();
function loop(now: number) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, Math.max(0, (now - before) / 1000));
  before = now;
  const frame = timeline.frame(now) ?? (still ? stillFrame(still) : null);
  if (!frame) {
    view.idle();
    updateHud(null, 0, now);
    return;
  }
  const pic = picture(frame);
  const serverTick = timeline.serverTick(now) ?? frame.tick;
  const playing = status === 'playing' && timeline.latest !== null && me >= 0;
  const mine = playing ? predictor.position(now, dt) : null;
  const ghosts = playing ? predictor.ghosts(now, pic.bombs) : [];
  view.draw({ picture: pic, me, mine, held: controls.held(), ghosts, serverTick, now, dt });
  updateHud(pic, serverTick, now);
}

/** `?splash`: a staged fight for the Hub's art. */
function stage() {
  document.body.classList.add('splash');
  view.splash = true;
  const state = newArena(4, false, () => 0.5);
  state.phase = 'fight';
  state.rows = [
    '...c.c.....',
    '.#c#.#c#.#.',
    '.c...c..c..',
    '.#.#c#.#c#.',
    'c...c...c.c',
    '.#c#.#.#.#.',
    '..c..c.c...',
    '.#.#c#.#c#.',
    '.....c.c...',
  ];
  const place = (
    seat: number,
    x: number,
    y: number,
    element: Element,
    more: Partial<Player> = {},
  ) => Object.assign(state.players[seat] as Player, { x, y, element, ...more });
  place(0, 2.5, 2.5, 'fire', { facing: 'right', boost: 40 });
  place(1, 8.5, 6.5, 'water', { facing: 'left' });
  place(2, 6.5, 0.5, 'lightning', { facing: 'down', stunned: 10 });
  place(3, 3.5, 6.5, 'ice', { facing: 'up', frozen: 10 });
  const bomb = (
    x: number,
    y: number,
    owner: number,
    kind: 'fire' | 'plain' | 'water',
    fuse: number,
  ) => {
    const b = bombFor(state.players[owner] as Player, { x, y }, state.nextId++);
    state.bombs.push({ ...b, kind, fuse, range: kind === 'fire' ? 3 : 2 });
  };
  bomb(4, 2, 0, 'fire', 30);
  bomb(10, 6, 1, 'water', 8);
  state.blasts.push({
    id: state.nextId++,
    owner: 1,
    kind: 'plain',
    cells: blastCells(state.rows, {
      ...bombFor(state.players[1] as Player, { x: 6, y: 4 }),
      kind: 'plain',
    }),
    x: 6,
    y: 4,
    damage: 35,
    left: 10,
  });
  state.items.push({ id: 90, kind: 'heal', x: 0, y: 4 }, { id: 91, kind: 'speed', x: 10, y: 2 });
  const w = Math.round(window.innerWidth * 0.66);
  canvas.style.width = `${w}px`;
  canvas.style.left = 'auto';
  canvas.style.right = '0';
  view.resize(w, window.innerHeight);
  const snap = { tick: 200, state };
  let n = 0;
  const draw = () => {
    const pic = picture({ tick: 200, from: snap, to: snap, alpha: 0 });
    view.draw({
      picture: pic,
      me: -1,
      mine: null,
      held: 'none',
      ghosts: [],
      serverTick: 200,
      now: 1800 + n * 16,
      dt: 0.016,
    });
    if (++n < 30) requestAnimationFrame(draw);
    else document.body.setAttribute('data-ready', '');
  };
  requestAnimationFrame(draw);
}

function layout() {
  view.inset = innerHeight < 500 ? 22 : 34;
  view.resize(canvas.clientWidth, canvas.clientHeight);
}

if (new URLSearchParams(location.search).has('splash')) stage();
else {
  new ResizeObserver(layout).observe(canvas);
  layout();
  requestAnimationFrame(loop);
  bridge.ready();
}
