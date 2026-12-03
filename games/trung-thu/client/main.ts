/**
 * Câu Cá Trung Thu's client: draws the server's snapshots of the pond and sends casts and pulls.
 * A tap on the water casts there; when a fish bites, a tap anywhere (or the button, or Space)
 * strikes.
 */
import { type BridgeSeat, type BridgeSettings, createGameBridge } from '@xomdao/bridge';
import {
  COUNTDOWN_TICKS,
  type Input,
  KINDS,
  type Kind,
  type Line,
  type State,
  TICK_RATE,
} from '../server/game/model.js';
import { landing } from '../server/game/pond.js';
import { PondView, SEAT_COLORS } from './scene.js';
import { Sounds } from './sound.js';
import { type Frame, fishAt, Timeline } from './sync.js';

const OUTRO_MS = 2400;
const GO_MS = 800;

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
const hintEl = document.getElementById('hint') as HTMLElement;
const pullBtn = document.getElementById('pull') as HTMLButtonElement;
const alertEl = document.getElementById('alert') as HTMLElement;
const floatsEl = document.getElementById('floats') as HTMLElement;
const tagsEl = document.getElementById('tags') as HTMLElement;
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
let still: State | null = null;
let seq = 0;
let goUntil = 0;
let doneFor: string | null = null;
let doneTimer = 0;
let outro = '';
let casts = 0;
/** The lines as the last snapshot had them, to hear what changed. */
let lastLines: Line[] = [];

const applySettings = (settings: BridgeSettings) => sounds.apply(settings);

const bridge = createGameBridge({
  onInit(init) {
    applySettings(init.settings);
    myId = init.player.id;
    seats = init.room.seats;
    me = seats.findIndex((s) => s.id === myId);
    timeline.clear();
    matchId = null;
    status = 'loading';
    outro = '';
    casts = 0;
    lastLines = [];
    clearTimeout(doneTimer);
    doneFor = null;
    still = (init.match as State | null) ?? null;
    if (still) view.setSeats(still.lines.length);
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

function receive(push: MatchPush) {
  const now = performance.now();
  if (push.matchId !== matchId) {
    matchId = push.matchId;
    timeline.clear();
    outro = '';
    still = null;
    casts = 0;
    lastLines = [];
    clearTimeout(doneTimer);
    doneFor = null;
  }
  status = push.status;
  if (push.ack !== undefined) seq = Math.max(seq, push.ack + 1);
  if (push.view && push.tick !== undefined && push.tick > (timeline.latest?.tick ?? -1)) {
    const first = !timeline.latest;
    timeline.push(push.tick, push.view, now);
    view.setSeats(push.view.lines.length);
    if (first) buildRoster();
    if (push.tick >= COUNTDOWN_TICKS && (timeline.latest?.tick ?? 0) - COUNTDOWN_TICKS < 4)
      goUntil = now + GO_MS;
    hear(push.view, now);
  }
  if (push.status === 'over') finish(push);
}

/** Sounds and little labels for what changed since the last snapshot. */
function hear(state: State, now: number) {
  for (const line of state.lines) {
    const before = lastLines[line.seat];
    if (!before) continue;
    const mine = line.seat === me;
    if (before.phase === 'fly' && line.phase !== 'fly') {
      view.ripple(line.x, line.z, 0.7, now);
      if (mine) sounds.play('plop');
    }
    if (line.caughtAt !== before.caughtAt && line.catch) {
      const kind = line.catch;
      label(
        line.seat,
        `${KINDS[kind].points ? `+${KINDS[kind].points} ` : ''}${KINDS[kind].name}`,
        kind,
      );
      if (mine) sounds.play(kind === 'gold' ? 'gold' : kind === 'sandal' ? 'miss' : 'catch');
      else if (kind === 'gold') sounds.play('gold');
    }
    if (line.missAt !== before.missAt) {
      view.ripple(line.x, line.z, 1.4, now);
      if (mine) {
        label(line.seat, 'Sổng mất!', null);
        sounds.play('miss');
      }
    }
    if (mine && before.phase !== 'bite' && line.phase === 'bite') {
      view.ripple(line.x, line.z, 1.2, now, 600);
      sounds.play('bite');
    }
    if (mine && before.phase !== 'reel' && line.phase === 'reel' && line.catch) sounds.play('reel');
  }
  lastLines = state.lines.map((l) => ({ ...l }));
}

/** A label rising over a seat's jetty. */
function label(seat: number, text: string, kind: Kind | null) {
  const state = timeline.latest?.state;
  if (!state) return;
  const el = document.createElement('span');
  el.className = `float${seat === me ? ' mine' : ''}${kind === 'gold' ? ' gold' : ''}${kind === null || kind === 'sandal' ? ' dull' : ''}`;
  el.textContent = text;
  const line = state.lines[seat];
  const p = view.screen(line?.x ?? 0, 0.8, line?.z ?? 0);
  el.style.left = `${p.x}px`;
  el.style.top = `${p.y}px`;
  floatsEl.append(el);
  window.setTimeout(() => el.remove(), 1800);
}

function finish(push: MatchPush) {
  if (doneFor === push.matchId) return;
  doneFor = push.matchId;
  const places = push.result?.seats ?? [];
  const place = places.find((s) => s.player === myId)?.place;
  const winners = places.filter((s) => s.place === 1).length;
  if (place === undefined) outro = 'Hết giờ';
  else if (winners === places.length && places.length > 1) outro = 'Hoà';
  else outro = place === 1 ? 'Thắng!' : `Hạng ${place}`;
  if (place !== undefined) sounds.play(place === 1 ? 'win' : 'lose');
  clearTimeout(doneTimer);
  doneTimer = window.setTimeout(() => bridge.done(), OUTRO_MS);
}

function send(input: Input) {
  if (status !== 'playing' || me < 0) return;
  bridge.send('input', { seq: seq++, input }).catch(() => {});
}

const myLine = () => (me >= 0 ? (timeline.latest?.state.lines[me] ?? null) : null);
const open = () => {
  const latest = timeline.latest;
  if (!latest || status !== 'playing') return false;
  return latest.tick >= COUNTDOWN_TICKS && latest.tick < COUNTDOWN_TICKS + latest.state.length;
};

function pull() {
  const line = myLine();
  if (!line || (line.phase !== 'bite' && line.phase !== 'wait' && line.phase !== 'fly')) return;
  sounds.play(line.phase === 'bite' ? 'strike' : 'reel');
  send({ act: 'pull' });
}

canvas.addEventListener('pointerdown', (event) => {
  const line = myLine();
  if (!line) return;
  if (line.phase === 'bite') {
    pull();
    return;
  }
  if (line.phase !== 'idle' || !open()) return;
  const at = view.waterAt(event.clientX, event.clientY);
  if (!at) return;
  const state = timeline.latest?.state;
  const spot = landing(me, state?.lines.length ?? 1, at.x, at.z);
  casts++;
  sounds.play('cast');
  send({ act: 'cast', x: spot.x, z: spot.z });
});

canvas.addEventListener('pointermove', (event) => {
  if (event.pointerType !== 'mouse') return;
  const line = myLine();
  const at = line?.phase === 'idle' && open() ? view.waterAt(event.clientX, event.clientY) : null;
  const state = timeline.latest?.state;
  view.aim(at ? landing(me, state?.lines.length ?? 1, at.x, at.z) : null);
});

pullBtn.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  pull();
});
addEventListener('keydown', (event) => {
  if (event.code === 'Space' || event.code === 'Enter') {
    event.preventDefault();
    pull();
  }
});

/** Name tags over the anglers. */
function updateTags(count: number) {
  while (tagsEl.children.length < count) tagsEl.append(document.createElement('span'));
  [...tagsEl.children].forEach((el, i) => {
    const tag = el as HTMLElement;
    const p = i < count ? view.anglerScreen(i) : null;
    tag.hidden = !p;
    if (!p) return;
    tag.className = `tag${i === me ? ' me' : ''}`;
    tag.style.setProperty('--c', `var(--seat-${i % SEAT_COLORS.length})`);
    const text = i === me ? 'Bạn' : (seats[i]?.name ?? `Ghế ${i + 1}`);
    if (tag.textContent !== text) tag.textContent = text;
    tag.style.left = `${p.x}px`;
    tag.style.top = `${p.y}px`;
  });
}

function buildRoster() {
  const count = timeline.latest?.state.lines.length ?? still?.lines.length ?? seats.length;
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
      item.append(name, points);
      return item;
    }),
  );
  hudKey = '';
}

const clockText = (ticks: number) => {
  const seconds = Math.max(0, Math.ceil(ticks / TICK_RATE));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

let hudKey = '';
function updateHud(state: State | null, tick: number, now: number) {
  let banner = '';
  let quiet = false;
  let clock = state ? clockText(state.length) : '';
  let low = false;
  if (outro) {
    banner = outro;
    clock = '0:00';
  } else if (!state || status === 'loading') {
    banner = 'Đang chờ mọi người';
    quiet = true;
  } else if (tick < COUNTDOWN_TICKS) {
    banner = String(Math.max(1, Math.ceil((COUNTDOWN_TICKS - tick) / TICK_RATE)));
  } else {
    const left = state.length - (tick - COUNTDOWN_TICKS);
    clock = clockText(left);
    low = left <= 15 * TICK_RATE;
    if (now < goUntil) banner = 'Thả câu!';
  }
  const mine = myLine();
  const phase = status === 'playing' ? mine?.phase : undefined;
  const points = state?.lines.map((l) => l.points).join() ?? '';
  const hint = phase === 'idle' && open() && casts === 0;
  const key = `${clock}|${banner}|${low}|${quiet}|${phase}|${points}|${hint}`;
  if (key === hudKey) return;
  hudKey = key;
  clockEl.textContent = clock;
  clockEl.classList.toggle('low', low);
  clockEl.hidden = !clock;
  if (bannerEl.textContent !== banner) {
    bannerEl.textContent = banner;
    bannerEl.classList.remove('shown');
    if (banner) {
      void bannerEl.offsetWidth;
      bannerEl.classList.add('shown');
    }
  }
  bannerEl.classList.toggle('quiet', quiet);
  hintEl.hidden = !hint;
  pullBtn.hidden = !phase || phase === 'idle';
  pullBtn.disabled = phase === 'reel';
  pullBtn.textContent = phase === 'bite' ? 'Giật!' : 'Thu dây';
  pullBtn.classList.toggle('bite', phase === 'bite');
  if (state) {
    const best = Math.max(...state.lines.map((l) => l.points));
    [...rosterEl.children].forEach((item, i) => {
      const line = state.lines[i];
      if (!line) return;
      (item.querySelector('.points') as HTMLElement).textContent = String(line.points);
      item.classList.toggle('lead', line.points > 0 && line.points === best);
    });
  }
}

/** The "!" over my float while a fish is on. */
function updateAlert() {
  const line = myLine();
  if (status !== 'playing' || line?.phase !== 'bite') {
    alertEl.hidden = true;
    return;
  }
  const p = view.screen(line.x, 0.7, line.z);
  alertEl.hidden = false;
  alertEl.style.left = `${p.x}px`;
  alertEl.style.top = `${p.y}px`;
}

const still0 = (state: State): Frame => {
  const snap = { tick: 0, state };
  return { tick: 0, from: snap, to: snap, alpha: 0 };
};

let before = performance.now();
function loop(now: number) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, Math.max(0, (now - before) / 1000));
  before = now;
  const frame = timeline.frame(now) ?? (still ? still0(still) : null);
  const latest = timeline.latest;
  if (!frame) {
    view.draw({ fish: [], lines: [], me, canCast: false, now, dt });
    updateHud(null, 0, now);
    return;
  }
  // My own line goes by the newest snapshot, so a bite shows as early as it can.
  const lines = frame.to.state.lines.map((l, i) =>
    i === me && latest ? (latest.state.lines[i] ?? l) : l,
  );
  const mine = me >= 0 ? lines[me] : undefined;
  view.draw({
    fish: fishAt(frame),
    lines,
    me,
    canCast: mine?.phase === 'idle' && open(),
    now,
    dt,
  });
  const serverTick = timeline.serverTick(now) ?? frame.tick;
  updateHud(latest?.state ?? frame.to.state, Math.floor(serverTick), now);
  updateAlert();
  updateTags(lines.length);
}

/** `?splash`: a staged pond for the Hub's art. */
function stage() {
  document.body.classList.add('splash');
  view.splash = true;
  const w = Math.round(window.innerWidth * 0.66);
  canvas.style.width = `${w}px`;
  canvas.style.left = 'auto';
  canvas.style.right = '0';
  view.setSeats(3);
  view.resize(w, window.innerHeight);
  const fish = [
    { id: 1, kind: 'gold', x: -1.2, z: -1.3, dir: 0.4 },
    { id: 2, kind: 'carp', x: 3.4, z: -2.4, dir: 2.6 },
    { id: 3, kind: 'perch', x: -4.6, z: 0.8, dir: -0.6 },
    { id: 4, kind: 'fry', x: 1.6, z: 0.6, dir: 1.8 },
    { id: 5, kind: 'fry', x: 2.0, z: 1.1, dir: 2.0 },
    { id: 6, kind: 'carp', x: -2.8, z: -3.4, dir: -2.2 },
  ].map((f) => ({ ...f, tx: 0, tz: 0, mode: 'swim' as const, of: -1, t: 0 })) as State['fish'];
  const line = (seat: number, phase: Line['phase'], x: number, z: number): Line => ({
    seat,
    phase,
    x,
    z,
    t: 4,
    fish: -1,
    catch: null,
    caughtAt: -1,
    missAt: -1,
    points: 0,
    bag: { gold: 0, carp: 0, perch: 0, fry: 0, sandal: 0 },
  });
  const lines = [
    line(0, 'wait', -2.4, -0.6),
    line(1, 'bite', -0.9, -1.0),
    line(2, 'wait', 3.6, -1.6),
  ];
  view.ripple(-0.9, -1.0, 1.4, 0, 1e9);
  let n = 0;
  const draw = () => {
    view.draw({ fish, lines, me: -1, canCast: false, now: 1800, dt: 0.016 });
    if (++n < 30) requestAnimationFrame(draw);
    else document.body.setAttribute('data-ready', '');
  };
  requestAnimationFrame(draw);
}

function layout() {
  view.resize(canvas.clientWidth, canvas.clientHeight);
}

if (new URLSearchParams(location.search).has('splash')) stage();
else {
  new ResizeObserver(layout).observe(canvas);
  layout();
  requestAnimationFrame(loop);
  bridge.ready();
}

/** For the screenshot scripts: where a point of the pond is on screen. */
(window as unknown as { trungThu: object }).trungThu = {
  screen: (x: number, z: number) => view.screen(x, 0, z),
  line: () => myLine(),
};
