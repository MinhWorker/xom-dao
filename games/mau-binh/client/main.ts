/**
 * Mậu Binh's client. The player's 13 cards lie in three rows; a tap picks a card and a tap on
 * another swaps them. "Tự xếp" arranges them as the computer would, "Xong" hands them in (twice
 * for binh lủng) and "Xếp lại" takes them back. At the reveal the camera pulls back and each
 * chi is turned over for everyone in turn, then the round's points.
 */
import {
  BRIDGE_RESET,
  BRIDGE_UNAVAILABLE,
  BridgeError,
  type BridgeSeat,
  type BridgeSettings,
  createGameBridge,
} from '@xomdao/bridge';
import { bestRows } from '../server/game/arrange.js';
import { type Card, foulOf, handName, type Rows } from '../server/game/cards.js';
import { LAST_CALL_MS, REVEAL, type View } from '../server/game/model.js';
import { sideOf, specialInfo } from '../server/game/scoring.js';
import { rowOfSlot, slotOf, TableView } from './scene.js';
import { Sounds } from './sound.js';

const TOAST_MS = 2200;
const END_MS = 3800;
const CONFIRM_MS = 3000;

interface MatchPush {
  matchId: string;
  status: 'loading' | 'playing' | 'over';
  view?: View;
  result?: { seats: { player: string; place: number }[] };
}

const canvas = document.getElementById('view') as HTMLCanvasElement;
const platesEl = document.getElementById('plates') as HTMLElement;
const rowsEl = document.getElementById('rows') as HTMLElement;
const tagsEl = document.getElementById('tags') as HTMLElement;
const warnEl = document.getElementById('warn') as HTMLElement;
const statusEl = document.getElementById('status') as HTMLElement;
const clockEl = document.getElementById('clock') as HTMLElement;
const actionsEl = document.getElementById('actions') as HTMLElement;
const autoBtn = document.getElementById('auto') as HTMLButtonElement;
const doneBtn = document.getElementById('done') as HTMLButtonElement;
const undoBtn = document.getElementById('undo') as HTMLButtonElement;
const bannerEl = document.getElementById('banner') as HTMLElement;
const toastEl = document.getElementById('toast') as HTMLElement;
const table = new TableView(canvas);
const sounds = new Sounds();

let me = '';
let mySeat = -1;
let seats: BridgeSeat[] = [];
let matchId: string | null = null;
let status: MatchPush['status'] = 'loading';
let doneFor: string | null = null;
let doneTimer = 0;
let busy = false;
let sending = false;
let shown: View | null = null;
/** The player's arrangement on screen: chi 1, chi 2, chi 3. */
let rows: Card[][] = [[], [], []];
let selected: number | null = null;
let armed = 0;
let phaseStart = performance.now();
let lastCalled = false;
/** The phase of the latest push, which starts the clock as it arrives, whatever is on screen. */
let arrived: { phase: View['phase']; round: number } | null = null;
/** During the reveal: how far it has got (chi turned over so far, totals shown). */
let revealed = { chi: -1, totals: false };
/** A chi is being turned over: its hand names wait until it has. */
let flipping = false;
const queue: MatchPush[] = [];

const applySettings = (settings: BridgeSettings) => {
  sounds.apply(settings);
  table.setGraphics(settings.graphics === 'low');
};

const bridge = createGameBridge({
  onInit(init) {
    applySettings(init.settings);
    me = init.player.id;
    seats = init.room.seats;
    matchId = null;
    queue.length = 0;
    clearTimeout(doneTimer);
    bannerEl.classList.remove('shown');
    const v = (init.match as View | null) ?? null;
    status = v ? (v.phase === 'over' ? 'over' : 'playing') : 'loading';
    if (v) setup(v);
    refresh();
  },
  onMessage(event, data) {
    if (event !== 'match:state') return;
    const push = data as MatchPush;
    const v = push.view;
    if (v && (arrived?.phase !== v.phase || arrived.round !== v.round)) {
      phaseStart = performance.now();
      lastCalled = false;
    }
    arrived = v ? { phase: v.phase, round: v.round } : null;
    queue.push(push);
    void pump();
  },
  onSettings: applySettings,
  onVisibility(paused) {
    sounds.setHidden(paused);
    table.pause(paused);
    document.documentElement.classList.toggle('paused', paused);
  },
});

const nameOf = (seat: number) => seats[seat]?.name ?? `Ghế ${seat + 1}`;
const lastResult = (v: View) => v.results[v.results.length - 1];

/** The dealt hand split 5–5–3, strongest cards in chi 1. */
const startRows = (hand: Card[]): Card[][] => {
  const sorted = [...hand].sort((a, b) => b - a);
  return [sorted.slice(0, 5), sorted.slice(5, 10), sorted.slice(10)];
};

/** Draws a view at once, with no animation. */
function setup(v: View) {
  mySeat = seats.findIndex((s) => s.id === me);
  shown = v;
  phaseStart = performance.now();
  lastCalled = false;
  arrived = { phase: v.phase, round: v.round };
  selected = null;
  table.setSeats(v.points.length, mySeat);
  rows = v.mine ? v.mine.map((r) => [...r]) : v.hand.length ? startRows(v.hand) : [[], [], []];
  const result = v.phase === 'show' || v.phase === 'over' ? lastResult(v) : undefined;
  if (result && mySeat >= 0) rows = (result.rows[mySeat] ?? rows).map((r) => [...r]);
  if (mySeat >= 0) table.setMine(rows);
  for (let s = 0; s < v.points.length; s++)
    if (s !== mySeat) table.setOther(s, result ? (result.rows[s] ?? null) : null);
  revealed = result ? { chi: 2, totals: true } : { chi: -1, totals: false };
  table.setOthersVisible(!!result || mySeat < 0 || v.phase === 'deal');
  void table.setMode(result || mySeat < 0 ? 'table' : 'mine');
}

/** Plays queued pushes one after another. */
async function pump() {
  if (busy) return;
  busy = true;
  refresh();
  try {
    while (queue.length) {
      const push = queue.shift() as MatchPush;
      const fresh = push.matchId !== matchId;
      matchId = push.matchId;
      status = push.status;
      const v = push.view;
      if (fresh) {
        clearTimeout(doneTimer);
        bannerEl.classList.remove('shown');
        if (v) {
          setup(v);
          if (v.phase === 'deal') await dealt(v);
        }
      } else if (v && shown) {
        await play(shown, v);
      }
      if (push.status === 'over') finish(push);
      refresh();
    }
  } finally {
    busy = false;
    refresh();
  }
}

/** A new round: the cards fly out. */
async function dealt(v: View) {
  shown = v;
  revealed = { chi: -1, totals: false };
  selected = null;
  rows = v.hand.length ? startRows(v.hand) : [[], [], []];
  table.clear();
  refresh();
  await table.setMode(mySeat >= 0 ? 'mine' : 'table');
  banner(`Vòng ${v.round}/${v.rounds}`, '', 1300);
  table.setOthersVisible(true);
  await table.deal(v.points.length, mySeat >= 0 ? rows : [], () => sounds.play('deal'));
  table.setOthersVisible(mySeat < 0);
}

/** Plays the change from `a` to `b`. */
async function play(a: View, b: View) {
  if (b.phase === 'deal' && b.round !== a.round) {
    await dealt(b);
    return;
  }
  for (const [s, ready] of b.ready.entries())
    if (ready && !a.ready[s] && s !== mySeat && b.phase === 'arrange') sounds.play('submit');
  if (b.phase === 'show' && a.phase !== 'show') {
    shown = b;
    await reveal(b);
  }
  shown = b;
  if (b.phase === 'over' && a.phase !== 'over') end(b);
}

/** The reveal: chi 1, 2, 3 turned over for everyone, the cut-ins, then the totals. */
async function reveal(v: View) {
  const result = lastResult(v);
  if (!result) return;
  selected = null;
  table.setSelected(null);
  if (mySeat >= 0) {
    rows = (result.rows[mySeat] ?? rows).map((r) => [...r]);
    table.setMine(rows);
  }
  for (let s = 0; s < v.points.length; s++) if (s !== mySeat) table.setOther(s, null);
  table.setOthersVisible(true);
  revealed = { chi: -1, totals: false };
  refresh();
  sounds.play('reveal');
  banner('Lật bài!', '', REVEAL.introMs);
  await table.setMode('table');
  await table.wait(REVEAL.introMs - 700);
  if (result.specials.some(Boolean)) {
    const lines = result.specials
      .map((k, s) => (k ? `${s === mySeat ? 'Bạn' : nameOf(s)}: ${specialInfo(k)?.name}` : ''))
      .filter(Boolean);
    sounds.play('special');
    banner('Tới trắng!', lines.join(' · '), REVEAL.specialMs);
    await table.wait(REVEAL.specialMs);
  }
  for (let chi = 0; chi < 3; chi++) {
    revealed = { chi, totals: false };
    flipping = true;
    refresh();
    table.setRowGlow(chi);
    sounds.play('flip');
    await Promise.all(
      v.points.map((_, s) =>
        s === mySeat ? Promise.resolve() : table.flipRow(s, chi, result.rows[s]?.[chi] ?? []),
      ),
    );
    flipping = false;
    refresh();
    await table.wait(REVEAL.chiMs - 400);
  }
  table.setRowGlow(-1);
  const scoops = result.duels.filter(
    (d) => d.scoop !== 0 && (mySeat < 0 || d.a === mySeat || d.b === mySeat),
  );
  if (result.duels.some((d) => d.scoop !== 0)) {
    if (scoops.length) {
      const mine = scoops.map((d) => sideOf(d, mySeat));
      const won = mine.filter((d) => d.scoop > 0).length;
      sounds.play('scoop');
      banner(
        'Sập 3 chi!',
        mySeat < 0 ? '' : won ? `Bạn sập ${won} người` : 'Bạn bị sập',
        REVEAL.scoopMs,
      );
    }
    await table.wait(REVEAL.scoopMs);
  }
  revealed = { chi: 2, totals: true };
  refresh();
  const mine = result.points[mySeat] ?? 0;
  if (mySeat >= 0) sounds.play(mine > 0 ? 'win' : mine < 0 ? 'lose' : 'reveal');
  for (const [s, p] of result.points.entries()) float(s, p);
  await table.wait(REVEAL.totalMs);
}

/** The Match is over: places by points. */
function end(v: View) {
  const best = Math.max(...v.points);
  const top = v.points.map((p, s) => (p === best ? s : -1)).filter((s) => s >= 0);
  if (mySeat >= 0) {
    const won = top.includes(mySeat);
    const place = 1 + v.points.filter((p) => p > (v.points[mySeat] ?? 0)).length;
    banner(won ? 'Thắng!' : `Hạng ${place}`, `${fmt(v.points[mySeat] ?? 0)} điểm`, END_MS);
    sounds.play(won ? 'win' : 'lose');
  } else banner(`${top.map(nameOf).join(', ')} thắng`, `${fmt(best)} điểm`, END_MS);
}

/** Tells the Hub once the end has shown, once per Match. */
function finish(push: MatchPush) {
  if (doneFor === push.matchId) return;
  doneFor = push.matchId;
  clearTimeout(doneTimer);
  doneTimer = window.setTimeout(() => bridge.done(), END_MS);
}

const fmt = (n: number) => (n > 0 ? `+${n}` : String(n));

const plates: HTMLElement[] = [];

/** Fills the seat plates: name, points, whether they are done and how they did against you. */
function updatePlates(v: View) {
  while (plates.length < v.points.length) {
    const el = document.createElement('section');
    el.className = 'plate';
    el.innerHTML =
      '<span class="avatar"><span class="initial"></span><img alt="" draggable="false" hidden /></span><span class="info"><span class="name"></span><span class="points"></span></span><span class="foot"><span class="tag"></span><span class="versus"></span></span><span class="delta"></span>';
    const img = el.querySelector('img') as HTMLImageElement;
    img.addEventListener('load', () => {
      img.hidden = false;
    });
    img.addEventListener('error', () => {
      img.hidden = true;
    });
    platesEl.append(el);
    plates.push(el);
  }
  const result = v.phase === 'show' || v.phase === 'over' ? lastResult(v) : undefined;
  for (const [i, el] of plates.entries()) el.hidden = i >= v.points.length;
  for (let s = 0; s < v.points.length; s++) {
    const el = plates[s] as HTMLElement;
    const seat = seats[s];
    el.classList.toggle('me', s === mySeat);
    (el.querySelector('.name') as HTMLElement).textContent = seat?.name ?? `Ghế ${s + 1}`;
    const counted = !result || revealed.totals;
    const points = counted ? (v.points[s] ?? 0) : (v.points[s] ?? 0) - (result?.points[s] ?? 0);
    (el.querySelector('.points') as HTMLElement).textContent = `${fmt(points)} điểm`;
    const tag = el.querySelector('.tag') as HTMLElement;
    const versus = el.querySelector('.versus') as HTMLElement;
    versus.textContent = '';
    versus.className = 'versus';
    if (!result) {
      tag.textContent = v.phase === 'arrange' ? (v.ready[s] ? 'Xong' : 'Đang xếp') : '';
      tag.className = `tag ${v.ready[s] ? 'ready' : ''}`;
    } else {
      const foul = result.fouls[s] && !result.specials[s];
      const special = result.specials[s];
      tag.textContent = special ? (specialInfo(special)?.name ?? '') : foul ? 'Binh lủng' : '';
      tag.className = `tag ${special ? 'special' : foul ? 'foul' : ''}`;
      if (s !== mySeat && mySeat >= 0 && revealed.chi >= 0) {
        const d = result.duels.find(
          (x) => (x.a === s && x.b === mySeat) || (x.b === s && x.a === mySeat),
        );
        if (d) {
          const side = sideOf(d, mySeat);
          const shownPoints =
            d.kind === 'chi' && !revealed.totals
              ? side.chi.slice(0, revealed.chi + 1).reduce((x, y) => x + y, 0)
              : side.points;
          versus.textContent = `Bạn ${fmt(shownPoints)}`;
          versus.className = `versus ${shownPoints > 0 ? 'up' : shownPoints < 0 ? 'down' : ''}`;
        }
      }
    }
    tag.hidden = !tag.textContent;
    el.classList.toggle('waiting', v.phase === 'arrange' && !v.ready[s]);
    (el.querySelector('.initial') as HTMLElement).textContent = (
      seat?.name[0] ?? '?'
    ).toUpperCase();
    const img = el.querySelector('img') as HTMLImageElement;
    const picture = seat?.bot ? 'bot' : seat?.avatar;
    const src = picture ? `/avatars/${encodeURIComponent(picture)}.webp` : '';
    if (img.dataset.src !== src) {
      img.dataset.src = src;
      img.hidden = true;
      img.classList.toggle('bot', picture === 'bot');
      if (src) img.src = src;
      else img.removeAttribute('src');
    }
  }
  layoutPlates(v);
}

/** A result floating up over a seat's plate. */
function float(seat: number, delta: number) {
  const el = plates[seat]?.querySelector('.delta') as HTMLElement | undefined;
  if (!el) return;
  el.textContent = fmt(delta);
  el.className = `delta ${delta > 0 ? 'up' : delta < 0 ? 'down' : ''}`;
  void el.offsetWidth;
  el.classList.add('shown');
}

/** Puts each opponent's plate beside their cards in the table view, or along the edges while
 * the player arranges. */
function layoutPlates(v: View) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const top = 46;
  const arranging = mySeat >= 0 && (v.phase === 'deal' || v.phase === 'arrange');
  const others = v.points.map((_, s) => s).filter((s) => s !== mySeat);
  for (const [s, el] of plates.entries()) {
    if (el.hidden || s === mySeat) {
      el.style.left = '';
      el.style.top = '';
      continue;
    }
    const pw = el.offsetWidth;
    const ph = el.offsetHeight;
    let x: number;
    let y: number;
    if (arranging) {
      const k = others.indexOf(s);
      x = 8;
      y = top + k * (ph + 6);
    } else {
      const box = table.seatBox(s);
      const mid = { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
      if (mid.y < h * 0.3) {
        x = box.left - pw - 10;
        y = mid.y - ph / 2;
      } else if (mid.x < w / 2) {
        x = box.left - pw - 10;
        y = mid.y - ph / 2;
        if (x < 8) {
          x = 8;
          y = box.top - ph - 8 < top ? box.bottom + 8 : box.top - ph - 8;
        }
      } else {
        x = box.right + 10;
        y = mid.y - ph / 2;
        if (x + pw > w - 8) {
          x = w - pw - 8;
          y = box.top - ph - 8 < top ? box.bottom + 8 : box.top - ph - 8;
        }
      }
    }
    x = Math.min(w - pw - 8, Math.max(8, x));
    y = Math.min(h - ph - 8, Math.max(top, y));
    if (x + pw > w - 56 && y < 56) y = 56;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
  }
}

/** The labels beside the player's rows: each chi's name, red when the rows are binh lủng. */
function updateRows(v: View | null) {
  const arranging =
    !!v && mySeat >= 0 && (v.phase === 'arrange' || v.phase === 'deal') && rows[0]?.length;
  rowsEl.hidden = !arranging;
  if (!arranging) return;
  const foul = foulOf(rows as Rows);
  const labels = rowsEl.querySelectorAll<HTMLElement>('.row');
  for (const [i, el] of labels.entries()) {
    const r = table.rowScreen(i);
    (el.querySelector('b') as HTMLElement).textContent = handName(rows[i] ?? []);
    const bad =
      (foul === 'Chi 2 mạnh hơn chi 1' && (i === 0 || i === 1)) ||
      (foul === 'Chi 3 mạnh hơn chi 2' && (i === 1 || i === 2));
    el.classList.toggle('bad', bad);
    el.style.top = `${r.left.y}px`;
    el.style.right = `${window.innerWidth - r.left.x + 12}px`;
  }
  warnEl.textContent = foul ? `Binh lủng: ${foul.toLowerCase()}` : '';
  warnEl.hidden = !foul;
}

/** Hand names over each seat's chi as it is turned over. */
function updateTags(v: View | null) {
  tagsEl.replaceChildren();
  const result = v && (v.phase === 'show' || v.phase === 'over') ? lastResult(v) : undefined;
  if (!v || !result || revealed.chi < 0 || revealed.totals || flipping) return;
  const chi = revealed.chi;
  for (let s = 0; s < v.points.length; s++) {
    const cards = result.rows[s]?.[chi];
    if (!cards) continue;
    const box = table.seatBox(s);
    const right = (box.left + box.right) / 2 > window.innerWidth / 2;
    const top = (box.top + box.bottom) / 2 < window.innerHeight * 0.3;
    const side = s === mySeat || (right && !top) ? 'left' : 'right';
    const p = table.chiScreen(s, chi, side);
    const tag = document.createElement('span');
    tag.className = `chi ${side}${s === mySeat ? ' mine' : ''}`;
    tag.textContent = handName(cards);
    tag.style.left = `${p.x}px`;
    tag.style.top = `${p.y}px`;
    tagsEl.append(tag);
  }
}

const iSubmitted = () => !!shown?.ready[mySeat];

/** The status line, the buttons and the labels. */
function refresh() {
  const v = shown;
  if (v) updatePlates(v);
  updateRows(v);
  updateTags(v);
  const live = status === 'playing' && !!v && mySeat >= 0 && v.phase === 'arrange';
  const free = live && !sending && !busy;
  actionsEl.hidden = !live;
  autoBtn.hidden = doneBtn.hidden = iSubmitted();
  undoBtn.hidden = !iSubmitted();
  autoBtn.disabled = doneBtn.disabled = undoBtn.disabled = !free;
  if (!armed) {
    doneBtn.textContent = 'Xong';
    doneBtn.classList.remove('confirm');
  }
  document.body.classList.toggle('submitted', live && iSubmitted());
  if (!v) {
    statusEl.textContent = '';
    return;
  }
  const part =
    v.phase === 'deal'
      ? 'Chia bài'
      : v.phase === 'arrange'
        ? iSubmitted()
          ? 'Chờ mọi người xếp xong'
          : 'Xếp bài'
        : v.phase === 'show'
          ? 'Lật bài'
          : 'Kết thúc';
  statusEl.textContent = `Vòng ${v.round}/${v.rounds} · ${part}`;
}

/** Counts down the time to arrange; hands in what is on screen just before it runs out. */
function tick() {
  const v = shown;
  const limit = v?.phase === 'arrange' ? v.seconds * 1000 : 0;
  if (!limit || status !== 'playing') clockEl.hidden = true;
  else {
    const leftMs = limit - (performance.now() - phaseStart);
    const left = Math.max(0, Math.ceil(leftMs / 1000));
    clockEl.hidden = false;
    if (clockEl.textContent !== String(left)) {
      clockEl.textContent = String(left);
      clockEl.classList.toggle('urgent', left <= 10);
      if (left <= 5 && left > 0 && !iSubmitted() && mySeat >= 0) sounds.play('tick');
    }
    if (leftMs <= LAST_CALL_MS && !lastCalled && mySeat >= 0 && !iSubmitted() && !sending) {
      lastCalled = true;
      void submit();
    }
  }
  window.setTimeout(tick, 250);
}

let toastTimer = 0;
function say(message: string) {
  toastEl.textContent = message;
  toastEl.classList.add('shown');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('shown'), TOAST_MS);
}

let bannerTimer = 0;
function banner(title: string, detail = '', ms = 1400) {
  bannerEl.replaceChildren(title);
  if (detail) {
    const small = document.createElement('small');
    small.textContent = detail;
    bannerEl.append(small);
  }
  bannerEl.classList.add('shown');
  clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => bannerEl.classList.remove('shown'), ms);
}

/** Sends an event; a refusal shows, unless the Hub explains it itself. */
function send(event: string, payload: object) {
  sending = true;
  refresh();
  return bridge
    .send(event, payload)
    .catch((error: unknown) => {
      const code = error instanceof BridgeError ? error.code : '';
      if (code && code !== BRIDGE_RESET && code !== BRIDGE_UNAVAILABLE) say(code);
    })
    .finally(() => {
      sending = false;
      refresh();
    });
}

function submit() {
  selected = null;
  table.setSelected(null);
  sounds.play('submit');
  return send('submit', { rows });
}

canvas.addEventListener('pointerdown', (event) => {
  if (shown?.phase !== 'arrange' || mySeat < 0 || iSubmitted() || status !== 'playing') return;
  const slot = table.slotAt(event.clientX, event.clientY);
  if (slot === null) {
    if (selected !== null) {
      selected = null;
      table.setSelected(null);
    }
    return;
  }
  if (selected === null) {
    selected = slot;
    table.setSelected(slot);
    sounds.play('pick');
    return;
  }
  if (selected === slot) {
    selected = null;
    table.setSelected(null);
    return;
  }
  const a = selected;
  selected = null;
  const flat = rows.flat();
  [flat[a], flat[slot]] = [flat[slot] as Card, flat[a] as Card];
  rows = [flat.slice(0, 5), flat.slice(5, 10), flat.slice(10)];
  sounds.play('swap');
  void table.swap(a, slot);
  clearArm();
  refresh();
});

function clearArm() {
  clearTimeout(armed);
  armed = 0;
}

autoBtn.addEventListener('click', () => {
  if (!shown?.hand.length) return;
  const best = bestRows(shown.hand);
  rows = best.map((r) => [...r].sort((x, y) => y - x));
  selected = null;
  table.setSelected(null);
  table.setMine(rows);
  sounds.play('swap');
  clearArm();
  refresh();
});

doneBtn.addEventListener('click', () => {
  if (foulOf(rows as Rows) && !armed) {
    doneBtn.textContent = 'Vẫn nộp?';
    doneBtn.classList.add('confirm');
    armed = window.setTimeout(() => {
      armed = 0;
      refresh();
    }, CONFIRM_MS);
    return;
  }
  clearArm();
  void submit();
});

undoBtn.addEventListener('click', () => void send('cancel', {}));

table.onView = () => {
  if (shown) layoutPlates(shown);
  updateRows(shown);
  updateTags(shown);
};

function layout() {
  table.resize(window.innerWidth, window.innerHeight);
  refresh();
}

/** `?splash`: a staged reveal, for the Hub's art. */
function stage() {
  document.body.classList.add('splash');
  table.splash = true;
  const w = Math.round(window.innerWidth * 0.66);
  canvas.style.width = `${w}px`;
  canvas.style.left = 'auto';
  canvas.style.right = '0';
  table.resize(w, window.innerHeight);
  table.setSeats(4, 0);
  const c = (rank: number, suit: number) => rank * 4 + suit;
  table.setMine([
    [c(8, 3), c(9, 3), c(10, 3), c(11, 3), c(12, 3)],
    [c(5, 0), c(5, 1), c(5, 2), c(2, 0), c(2, 3)],
    [c(12, 0), c(12, 1), c(3, 2)],
  ]);
  table.setOther(1, [
    [c(1, 0), c(1, 1), c(7, 2), c(7, 3), c(0, 1)],
    [c(9, 0), c(10, 1), c(6, 2), c(4, 3), c(3, 0)],
    [c(11, 0), c(11, 2), c(0, 3)],
  ]);
  table.setOther(2, null);
  table.setOther(3, [
    [c(4, 2), c(5, 3), c(6, 0), c(7, 1), c(8, 2)],
    [c(10, 0), c(10, 2), c(2, 1), c(1, 2), c(0, 0)],
    [c(9, 1), c(6, 1), c(3, 3)],
  ]);
  window.setTimeout(() => {
    table.draw();
    document.body.setAttribute('data-ready', '');
  }, 800);
}

if (new URLSearchParams(location.search).has('splash')) stage();
else {
  window.addEventListener('resize', layout);
  layout();
  tick();
  bridge.ready();
}

/** Where things are on screen, for the web smoke test. */
(window as unknown as { mauBinh: object }).mauBinh = {
  slotScreen: (row: number, i: number) => {
    const r = table.rowScreen(row);
    const count = row === 2 ? 3 : 5;
    return {
      x: r.left.x + ((r.right.x - r.left.x) * (i + 0.5)) / count,
      y: r.left.y,
    };
  },
  slotOf,
  rowOfSlot,
};
