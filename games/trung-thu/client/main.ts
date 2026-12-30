/**
 * Câu Cá Trung Thu's client: draws the server's snapshots of the pond and sends casts and pulls.
 * A tap on the water casts there; when a fish bites, a tap anywhere (or the button, or Space)
 * strikes.
 */
import {
  type BridgeSeat,
  type BridgeSettings,
  boxAround,
  createGameBridge,
  createGuide,
} from '@xomdao/bridge';
import {
  COUNTDOWN_TICKS,
  FISH_KINDS,
  type Input,
  KINDS,
  type Kind,
  type Line,
  type State,
  TICK_RATE,
} from '../server/game/model.js';
import { landing } from '../server/game/pond.js';
import { hookedKind, type LineEvent, LineShow, lineAt, localTime, phaseStart } from './present.js';
import { OPENING_MS, PondView, SEAT_COLORS } from './scene.js';
import { Sounds } from './sound.js';
import { type Frame, fishAt, Timeline } from './sync.js';

/** How long the final banner shows before the Hub is told the Match has played out. */
const OUTRO_MS = 4200;
/** How long the last catch is left to be seen before the banner. */
const LAST_CATCH_MS = 700;
const GO_MS = 800;
/** Seconds at the end of the Match that are counted aloud. */
const LAST_SECONDS = 10;
/** A tap this long before the line is in (ms) still casts as soon as it is. */
const EARLY_TAP_MS = 700;
/** Gap between the soft sounds of a fish nibbling at the player's float (ms). */
const NIBBLE_MS = 660;

interface MatchPush {
  matchId: string;
  status: 'loading' | 'playing' | 'over';
  view?: State;
  tick?: number;
  ack?: number;
  result?: { seats: { player: string; place: number }[] };
}

const byId = (id: string) => document.getElementById(id) as HTMLElement;
const canvas = byId('view') as HTMLCanvasElement;
const rosterEl = byId('roster');
const clockEl = byId('clock');
const bannerEl = byId('banner');
const bagEl = byId('bag');
const hintEl = byId('hint');
const pullBtn = byId('pull') as HTMLButtonElement;
const alertEl = byId('alert');
const labelsEl = byId('labels');
const tagsEl = byId('tags');
SEAT_COLORS.forEach((color, seat) => {
  document.documentElement.style.setProperty(`--seat-${seat}`, color);
});

const view = new PondView(canvas);
const timeline = new Timeline();
const sounds = new Sounds();

let myId = '';
let me = -1;
let seats: BridgeSeat[] = [];
let matchId: string | null = null;
let status: MatchPush['status'] = 'loading';
/** The state `init` carried, drawn until the first snapshot arrives. */
let still: State | null = null;
let shows: LineShow[] = [];
let seq = 0;
let acked = -1;
let goUntil = 0;
let doneFor: string | null = null;
let doneTimer = 0;
let outro = '';
let winners: number[] = [];
/** When the banner of the end is due; `Infinity` while playing. */
let outroAt = Number.POSITIVE_INFINITY;
let cheered = false;
/** When the pond came on screen for this Match, for the camera's way in. */
let openedAt = 0;
let casts = 0;
/** A cast tapped while the line was still coming in. */
let early: { x: number; z: number; at: number } | null = null;
let nibbledAt = 0;

const bridge = createGameBridge({
  onInit(init) {
    myId = init.player.id;
    seats = init.room.seats;
    me = seats.findIndex((s) => s.id === myId);
    matchId = null;
    status = 'loading';
    clearMatch();
    applySettings(init.settings);
    still = (init.match as State | null) ?? null;
    if (still) seat(still);
    buildRoster();
  },
  onMessage(event, data) {
    if (event === 'match:state') receive(data as MatchPush);
  },
  onSettings: applySettings,
  onVisibility(hidden) {
    sounds.setHidden(hidden);
    document.documentElement.classList.toggle('paused', hidden);
  },
});

function applySettings(settings: BridgeSettings) {
  sounds.apply(settings);
  view.setGraphics(settings.graphics === 'low');
}

function clearMatch() {
  timeline.clear();
  view.reset();
  shows = [];
  still = null;
  acked = -1;
  outro = '';
  winners = [];
  outroAt = Number.POSITIVE_INFINITY;
  cheered = false;
  casts = 0;
  early = null;
  openedAt = 0;
  labelsEl.replaceChildren();
  clearTimeout(doneTimer);
  doneFor = null;
}

/** Puts everyone on their jetties with what they have caught so far. */
function seat(state: State) {
  view.setSeats(state.lines.length);
  view.fillBaskets(state.lines.map((l) => l.bag));
  shows = state.lines.map((l) => new LineShow(l.seat));
}

function receive(push: MatchPush) {
  const now = performance.now();
  if (push.matchId !== matchId) {
    matchId = push.matchId;
    clearMatch();
  }
  status = push.status;
  if (push.ack !== undefined) {
    seq = Math.max(seq, push.ack + 1);
    acked = Math.max(acked, push.ack);
  }
  if (push.view && push.tick !== undefined && push.tick > (timeline.latest?.tick ?? -1)) {
    const first = !timeline.latest;
    timeline.push(push.tick, push.view, now);
    if (first) {
      seat(push.view);
      buildRoster();
      openedAt = push.tick < COUNTDOWN_TICKS ? now : now - OPENING_MS;
    }
  }
  if (push.status === 'over') finish(push);
}

/** Shows and sounds what has just happened on a line. */
function witness(event: LineEvent, now: number) {
  const { kind, seat, what } = event;
  const mine = seat === me;
  const pan = view.panOf(event.x) * 0.6;
  const rate = 0.95 + Math.random() * 0.1;
  const gain = mine ? 1 : 0.22;
  view.happen(event, me, now);
  if (kind === 'cast') sounds.play('cast', { pan, rate, gain });
  else if (kind === 'land') sounds.play('plop', { pan, rate, gain });
  else if (kind === 'bite') {
    if (mine) sounds.play('bite', { pan });
  } else if (kind === 'pull') sounds.play('reel', { pan, rate, gain });
  else if (kind === 'strike') {
    sounds.play('strike', { pan, rate, gain });
    sounds.play('splash', { pan, rate: what === 'fry' ? 1.25 : what === 'gold' ? 0.86 : 1, gain });
    if (mine) sounds.play('reel', { pan, gain: 0.7, delay: 120 });
  } else if (kind === 'miss') {
    sounds.play('miss', { pan, gain });
    if (mine) label(seat, null, view.screen(event.x, 0.8, event.z));
  } else if (what) {
    label(seat, what, view.basketSpot(seat));
    if (what === 'gold') sounds.play('gold', { pan, gain: mine ? 1 : 0.5 });
    else sounds.play(what === 'sandal' ? 'miss' : 'catch', { pan, gain });
  }
}

let fishPictures: string[] = [];
/** The picture of a kind of fish; made once, when first needed. */
function fishPicture(kind: Kind): HTMLImageElement | null {
  const i = (FISH_KINDS as readonly string[]).indexOf(kind);
  if (i < 0) return null;
  if (!fishPictures.length) fishPictures = view.fishPictures(96).map((c) => c.toDataURL());
  const img = new Image();
  img.src = fishPictures[i] as string;
  img.alt = '';
  return img;
}

/** What a seat has just caught (or, with null, lost), rising from `at`. */
function label(seat: number, what: Kind | null, at: { x: number; y: number }) {
  const el = document.createElement('span');
  const dull = what === null || what === 'sandal';
  el.className = `label${seat === me ? ' mine' : ''}${dull ? ' dull' : ''}${what === 'gold' ? ' gold' : ''}`;
  el.style.setProperty('--c', `var(--seat-${seat % SEAT_COLORS.length})`);
  const picture = what && fishPicture(what);
  if (picture) el.append(picture);
  const points = what ? KINDS[what].points : 0;
  if (points) {
    const b = document.createElement('b');
    b.textContent = `+${points}`;
    el.append(b);
  }
  if (seat === me || dull) el.append(what ? KINDS[what].name : 'Sổng mất!');
  const half = seat === me ? 90 : 40;
  el.style.left = `${Math.max(half, Math.min(innerWidth - half, at.x))}px`;
  el.style.top = `${at.y}px`;
  labelsEl.append(el);
  window.setTimeout(() => el.remove(), 1700);
}

/** Shows the player's place, then tells the Hub the end of the Match has played out. */
function finish(push: MatchPush) {
  if (doneFor === push.matchId) return;
  doneFor = push.matchId;
  const places = push.result?.seats ?? [];
  const place = places.find((s) => s.player === myId)?.place;
  const first = places.filter((s) => s.place === 1).map((s) => s.player);
  const draw = first.length === places.length && places.length > 1;
  if (place === undefined || places.length === 1) outro = 'Hết giờ';
  else if (draw) outro = 'Hoà';
  else outro = place === 1 ? 'Thắng!' : `Hạng ${place}`;
  winners = draw ? [] : first.map((id) => seats.findIndex((s) => s.id === id));
  outroAt = performance.now() + LAST_CATCH_MS;
  clearTimeout(doneTimer);
  doneTimer = window.setTimeout(() => bridge.done(), OUTRO_MS);
}

function send(input: Input) {
  bridge.send('input', { seq: seq++, input }).catch(() => {});
}

const myLine = (): Line | null => (me >= 0 ? (timeline.latest?.state.lines[me] ?? null) : null);
const playing = () => status === 'playing' && me >= 0 && timeline.latest !== null;
const open = (now = performance.now()) => {
  const latest = timeline.latest;
  if (!latest || !playing()) return false;
  const tick = Math.max(latest.tick, timeline.serverTick(now) ?? 0);
  return tick >= COUNTDOWN_TICKS && tick < COUNTDOWN_TICKS + latest.state.length;
};

/** Strikes a bite, or brings the line in; shown at once, before the server answers. */
function pull() {
  const show = shows[me];
  const latest = timeline.latest;
  const line = myLine();
  if (!playing() || !show || !latest || !line) return;
  const { phase } = show.shown;
  if (phase !== 'bite' && phase !== 'wait' && phase !== 'fly') return;
  if (phase !== 'bite' && line.phase === 'idle') return;
  show.pull(phase === 'bite' ? hookedKind(line, latest.state) : null, seq, performance.now());
  send({ act: 'pull' });
}

function castTo(x: number, z: number) {
  casts++;
  early = null;
  shows[me]?.cast(x, z, seq, performance.now());
  send({ act: 'cast', x, z });
  view.aim(null);
}

const spotAt = (event: PointerEvent) => {
  const at = view.waterAt(event.clientX, event.clientY);
  return at && landing(me, timeline.latest?.state.lines.length ?? 1, at.x, at.z);
};

canvas.addEventListener('pointerdown', (event) => {
  const shown = shows[me]?.shown;
  if (!shown || !playing()) return;
  if (shown.phase === 'bite') {
    pull();
    return;
  }
  if (!open()) return;
  const at = spotAt(event);
  if (!at) return;
  if (shown.phase === 'idle' && myLine()?.phase === 'idle') castTo(at.x, at.z);
  else if (shown.phase === 'idle' || shown.phase === 'reel')
    early = { ...at, at: performance.now() };
});

canvas.addEventListener('pointermove', (event) => {
  if (event.pointerType !== 'mouse') return;
  const phase = shows[me]?.shown.phase;
  view.aim((phase === 'idle' || phase === 'reel') && open() ? spotAt(event) : null);
});
canvas.addEventListener('pointerleave', () => view.aim(null));

pullBtn.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  pull();
});
addEventListener('keydown', (event) => {
  if (event.repeat || (event.code !== 'Space' && event.code !== 'Enter')) return;
  event.preventDefault();
  pull();
});

/** Name tags on the jetties. */
function updateTags(count: number) {
  while (tagsEl.children.length < count) tagsEl.append(document.createElement('span'));
  [...tagsEl.children].forEach((el, i) => {
    const tag = el as HTMLElement;
    const p = i < count ? view.nameSpot(i) : null;
    tag.hidden = !p;
    if (!p) return;
    const name = `tag${i === me ? ' me' : ''}`;
    if (tag.className !== name) {
      tag.className = name;
      tag.style.setProperty('--c', `var(--seat-${i % SEAT_COLORS.length})`);
    }
    const text = i === me ? 'Bạn' : (seats[i]?.name ?? `Ghế ${i + 1}`);
    if (tag.textContent !== text) tag.textContent = text;
    tag.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, 0)`;
  });
}

let faces: HTMLCanvasElement[] = [];
function buildRoster() {
  const count = timeline.latest?.state.lines.length ?? still?.lines.length ?? seats.length;
  if (faces.length < count) faces = view.portraits(count, 96);
  rosterEl.replaceChildren(
    ...Array.from({ length: count }, (_, i) => {
      const item = document.createElement('li');
      item.className = `seat${i === me ? ' me' : ''}`;
      item.style.setProperty('--c', `var(--seat-${i % SEAT_COLORS.length})`);
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = seats[i]?.name ?? `Ghế ${i + 1}`;
      const points = document.createElement('b');
      points.className = 'points';
      points.textContent = '0';
      item.append(faces[i] as HTMLCanvasElement, name, points);
      return item;
    }),
  );
  hudKey = '';
}

const clockText = (ticks: number) => {
  const seconds = Math.max(0, Math.ceil(ticks / TICK_RATE));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

/** Starts an element's `shown` animation over. */
function replay(el: Element) {
  el.classList.remove('shown');
  void (el as HTMLElement).offsetWidth;
  el.classList.add('shown');
}

let saidCount = 0;
/** The countdown and the last seconds, each said once. */
function announce(tick: number, length: number, now: number) {
  const toGo = Math.ceil((COUNTDOWN_TICKS - tick) / TICK_RATE);
  const left = Math.ceil((length - (tick - COUNTDOWN_TICKS)) / TICK_RATE);
  const count = toGo > 0 ? toGo : left <= LAST_SECONDS && left > 0 ? -left : 0;
  if (count === saidCount) return;
  if (saidCount > 0 && count <= 0) {
    goUntil = now + GO_MS;
    sounds.play('go');
  } else if (count > 0) sounds.play('count');
  else if (count < 0 && outroAt > now) sounds.play('tick');
  saidCount = count;
}

let hudKey = '';
function updateHud(state: State | null, tick: number, now: number) {
  let banner = '';
  let quiet = false;
  let count = false;
  let clock = state ? clockText(state.length) : '';
  let low = false;
  const ended = now >= outroAt;
  if (outro) {
    banner = ended ? outro : '';
    clock = '0:00';
  } else if (!state || status === 'loading') {
    banner = 'Đang chờ mọi người';
    quiet = true;
  } else {
    announce(tick, state.length, now);
    if (tick < COUNTDOWN_TICKS) {
      banner = String(Math.max(1, Math.ceil((COUNTDOWN_TICKS - tick) / TICK_RATE)));
      count = true;
    } else {
      const left = state.length - (tick - COUNTDOWN_TICKS);
      clock = clockText(left);
      low = left <= 15 * TICK_RATE;
      if (now < goUntil) banner = 'Thả câu!';
    }
  }
  const phase = playing() && !outro ? shows[me]?.shown.phase : undefined;
  const points = state?.lines.map((l) => l.points).join() ?? '';
  const hint = phase === 'idle' && casts === 0 && open(now) && now >= goUntil;
  const key = `${clock}|${banner}|${low}|${phase}|${points}|${hint}`;
  if (key === hudKey) return;
  hudKey = key;
  if (clockEl.textContent !== clock) {
    clockEl.textContent = clock;
    if (low) replay(clockEl);
  }
  clockEl.classList.toggle('low', low);
  clockEl.hidden = !clock;
  bannerEl.classList.toggle('quiet', quiet);
  bannerEl.classList.toggle('count', count);
  bannerEl.classList.toggle('won', ended && winners.includes(me));
  document.body.classList.toggle('ended', ended);
  if (bannerEl.textContent !== banner) {
    bannerEl.textContent = banner;
    if (banner) replay(bannerEl);
    else bannerEl.classList.remove('shown');
    showBag(ended ? (state?.lines[me] ?? null) : null);
  }
  hintEl.hidden = !hint;
  pullBtn.hidden = !phase || phase === 'idle' || phase === 'reel';
  pullBtn.textContent = phase === 'bite' ? 'Giật!' : 'Thu dây';
  pullBtn.classList.toggle('bite', phase === 'bite');
  if (state) {
    const best = Math.max(...state.lines.map((l) => l.points));
    [...rosterEl.children].forEach((item, i) => {
      const line = state.lines[i];
      const el = item.querySelector('.points');
      if (!line || !el) return;
      const text = String(line.points);
      if (el.textContent !== text) {
        el.textContent = text;
        if (line.points) replay(el);
      }
      item.classList.toggle('lead', line.points > 0 && line.points === best);
    });
  }
}

/** What the player has caught of each kind, under the final banner. */
function showBag(line: Line | null) {
  const kinds = line ? FISH_KINDS.filter((kind) => line.bag[kind] > 0) : [];
  bagEl.replaceChildren(
    ...kinds.map((kind) => {
      const item = document.createElement('li');
      const picture = fishPicture(kind);
      if (picture) item.append(picture);
      item.append(`×${line?.bag[kind]}`);
      return item;
    }),
  );
}

/** The "!" over the player's float while a fish is on. */
function updateAlert() {
  const shown = shows[me]?.shown;
  const biting = playing() && shown?.phase === 'bite';
  alertEl.hidden = !biting;
  if (!biting || !shown) return;
  const p = view.screen(shown.x, 0.95, shown.z);
  alertEl.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
}

/** Moves every line's show on, and shows and sounds what happened. */
function updateLines(frame: Frame, now: number) {
  const { latest } = timeline;
  const serverTick = timeline.serverTick(now) ?? frame.tick;
  shows.forEach((show, i) => {
    // The player's own line goes by the newest snapshot, so a bite shows as early as it can.
    const own = i === me && latest !== null;
    const at = own
      ? { line: latest.state.lines[i], start: 0 }
      : (lineAt(frame, i) ?? { line: undefined, start: 0 });
    if (!at.line) return;
    if (own) at.start = phaseStart(at.line, latest.tick, latest.state);
    const began = localTime(at.start, own ? serverTick : frame.tick, now);
    show.update(at.line, began, now, own ? acked : -1);
    for (const event of show.take()) witness(event, now);
  });
}

/** The state `init` carried, as a frame of its own. */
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
  const latest = timeline.latest;
  const opened = openedAt ? now - openedAt : 0;
  if (!frame) {
    view.draw({ fish: [], lines: [], me, canCast: false, now, dt, opened });
    updateHud(null, 0, now);
    return;
  }
  updateLines(frame, now);
  if (early && myLine()?.phase === 'idle' && shows[me]?.shown.phase === 'idle') {
    if (open(now) && now - early.at < EARLY_TAP_MS) castTo(early.x, early.z);
    else early = null;
  }
  const fish = fishAt(frame);
  const mine = shows[me]?.shown;
  if (now >= outroAt && !cheered) {
    cheered = true;
    view.celebrate(winners, now);
    for (const show of shows) show.packUp(now);
    if (me >= 0) sounds.play(!winners.length || winners.includes(me) ? 'win' : 'lose');
  }
  if (mine?.phase === 'wait' && now - nibbledAt > NIBBLE_MS) {
    if (fish.some((f) => f.of === me && f.mode === 'nibble')) {
      nibbledAt = now;
      sounds.play('nibble', { pan: view.panOf(mine.x) * 0.6 });
    }
  }
  view.draw({
    fish,
    lines: shows.map((s) => s.shown),
    me,
    canCast: mine?.phase === 'idle' && open(now),
    now,
    dt,
    opened,
  });
  const serverTick = timeline.serverTick(now) ?? frame.tick;
  updateHud(latest?.state ?? frame.to.state, serverTick, now);
  updateAlert();
  updateTags(shows.length);
}

function layout() {
  view.resize(canvas.clientWidth, canvas.clientHeight);
}

const params = new URLSearchParams(location.search);
if (params.has('splash')) void showSplash();
else {
  new ResizeObserver(layout).observe(canvas);
  layout();
  requestAnimationFrame(loop);
  if (params.has('demo')) void playDemo();
  else bridge.ready();
}

/** `?demo[=seed]&seconds=<n>`: four computers fish here, with no server. */
async function playDemo() {
  const { DemoMatch, DEMO_NAMES } = await import('./demo.js');
  const match = new DemoMatch(Number(params.get('demo')) || 7, Number(params.get('seconds')) || 90);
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
  const { splashScene } = await import('./demo.js');
  document.body.classList.add('splash');
  view.setSeats(3);
  view.resize(innerWidth, innerHeight);
  const { fish, lines, events } = splashScene();
  view.stage({ fish, lines, me: -1, canCast: false }, events);
  document.body.setAttribute('data-ready', '');
}

/** For the screenshot scripts: where a point of the pond is on screen, and the player's line. */
(window as unknown as { trungThu: object }).trungThu = {
  screen: (x: number, z: number) => view.screen(x, 0, z),
  line: () => shows[me]?.shown,
};

const myPhase = () => (playing() && !outro ? shows[me]?.shown.phase : undefined);
/** Where the player's float is in the window. */
const floatBox = () => {
  const at = shows[me]?.shown;
  return at ? boxAround(view.screen(at.x, 0, at.z), 90) : null;
};
createGuide({
  id: 'trung-thu',
  steps: [
    {
      text: 'Chạm mặt nước, gần chỗ cá bơi, để thả câu.',
      open: true,
      when: () => myPhase() === 'idle' && open(),
      done: () => casts > 0,
    },
    {
      text: 'Chờ cá cắn. Kéo sớm là cá chạy mất.',
      at: floatBox,
      open: true,
      when: () => myPhase() === 'wait',
      done: () => myPhase() === 'bite',
    },
    {
      text: 'Cá cắn rồi, bấm Giật!',
      at: '#pull',
      open: true,
      when: () => myPhase() === 'bite',
      done: () => casts > 0 && myPhase() === 'reel',
    },
  ],
});
