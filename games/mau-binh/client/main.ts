/**
 * Mậu Binh's client: plays the Hub's pushes one after another on the Three.js mat. The player's
 * 13 cards lie large in three rows; a tap on one and then another swaps them, and so does
 * dragging one onto the other. "Tự xếp" arranges them as the computer would, "Xong" lays them
 * face down (twice for binh lủng) and "Xếp lại" takes them up again. At the reveal everyone's
 * chi are turned over one by one and weighed against the player's, then the round's points.
 */
import {
  BRIDGE_RESET,
  BRIDGE_UNAVAILABLE,
  BridgeError,
  type BridgeSeat,
  type BridgeSettings,
  createGameBridge,
  createGuide,
} from '@xomdao/bridge';
import { bestRows } from '../server/game/arrange.js';
import { type Card, foulOf, handName, type Rows } from '../server/game/cards.js';
import { LAST_CALL_MS, REVEAL, type RoundResult, type View } from '../server/game/model.js';
import { specialInfo, specialOf } from '../server/game/scoring.js';
import type { Demo } from './demo.js';
import { rowBox, spread } from './layout.js';
import { chiTags, extra, makers, placeOf, scooped, signed, strongest, versus } from './present.js';
import { TableView } from './scene.js';
import { Sounds } from './sound.js';

const TOAST_MS = 2200;
const END_MS = 3800;
const CONFIRM_MS = 3000;
/** A press that goes further than this (px) drags. */
const DRAG_PX = 7;
const PLACES = ['Nhất', 'Nhì', 'Ba', 'Tư'];
const CHI = [0, 1, 2];

interface MatchPush {
  matchId: string;
  status: 'loading' | 'playing' | 'over';
  view?: View;
}

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = byId<HTMLCanvasElement>('view');
const platesEl = byId('plates');
const rowsEl = byId('rows');
const tagsEl = byId('tags');
const handsEl = byId('hands');
const roundEl = byId('round');
const partEl = byId('part');
const clockEl = byId('clock');
const leftEl = byId('left');
const ringEl = document.getElementById('ring') as unknown as SVGCircleElement;
const actionsEl = byId('actions');
const noteEl = byId('note');
const autoBtn = byId<HTMLButtonElement>('auto');
const doneBtn = byId<HTMLButtonElement>('done');
const undoBtn = byId<HTMLButtonElement>('undo');
const bannerEl = byId('banner');
const toastEl = byId('toast');

// The cards are painted with this font, so it must be there first (or be given up on).
await Promise.race([
  Promise.all([
    document.fonts.load('900 20px "Be Vietnam Pro"', 'AK10'),
    document.fonts.load('900 20px "Be Vietnam Pro"', 'Ậ'),
  ]).catch(() => {}),
  new Promise((done) => window.setTimeout(done, 1500)),
]);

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
/** Cards are being dealt or turned over: the player can't act. */
let staging = false;
let sending = false;
let shown: View | null = null;
/** The points on the plates, which change once a round has been counted. */
let points: number[] = [];
/** The player's arrangement on screen: chi 1, chi 2, chi 3. */
let rows: Card[][] = [[], [], []];
/** The player has laid their cards down; it shows at the tap, before the server answers. */
let laid = false;
let special: string | null = null;
let selected = -1;
let armed = 0;
let phaseStart = performance.now();
let lastCalled = false;
/** The phase of the latest push, which starts the clock as it arrives, whatever is on screen. */
let arrived = '';
/** The reveal so far: how many chi are open, whether they are all weighed and counted. */
let revealed = { open: 0, weighed: 0, counted: false };
let offline: Demo | null = null;
/** Goes up with each `init`, so what was being played before it stops. */
let era = 0;
const queue: MatchPush[] = [];

const receive = (push: MatchPush) => {
  const v = push.view;
  const part = v ? `${push.matchId} ${v.round} ${v.phase}` : '';
  if (v && part !== arrived) {
    phaseStart = performance.now();
    lastCalled = false;
  }
  if (v) arrived = part;
  queue.push(push);
  void pump();
};

const applySettings = (settings: BridgeSettings) => {
  sounds.apply(settings);
  table.setGraphics(settings.graphics === 'low');
};

const bridge = createGameBridge({
  onInit(init) {
    applySettings(init.settings);
    era++;
    me = init.player.id;
    seats = init.room.seats;
    matchId = null;
    queue.length = 0;
    staging = sending = false;
    clearTimeout(doneTimer);
    bannerEl.classList.remove('shown');
    const v = (init.match as View | null) ?? null;
    status = v ? (v.phase === 'over' ? 'over' : 'playing') : 'loading';
    if (v) {
      phaseStart = performance.now();
      lastCalled = false;
      setup(v);
    }
    refresh();
  },
  onMessage(event, data) {
    if (event === 'match:state') receive(data as MatchPush);
  },
  onSettings: applySettings,
  onVisibility(paused) {
    sounds.setHidden(paused);
    table.pause(paused);
    document.documentElement.classList.toggle('paused', paused);
  },
});

/** Where a seat is heard from, left (-1) to right. */
const panOf = (seat: number) => {
  if (seat < 0 || !table.layout.seats[seat]) return 0;
  const { left, right } = table.box(seat);
  return ((left + right) / 2 / Math.max(1, window.innerWidth)) * 1.2 - 0.6;
};

let dealt = 0;
table.cue = (name, seat) => {
  const pan = panOf(seat);
  if (name === 'deal') sounds.play('deal', { pan, rate: 0.94 + (dealt++ % 5) * 0.035, gain: 0.6 });
  else if (name === 'flip')
    sounds.play('flip', {
      pan,
      rate: 0.95 + Math.random() * 0.14,
      gain: seat === mySeat ? 0.8 : 0.5,
    });
  else if (name === 'lay') sounds.play('lay', { pan, gain: seat === mySeat ? 0.9 : 0.55 });
  else if (name === 'land')
    sounds.play('pick', { pan, rate: 1.5 + Math.random() * 0.3, gain: 0.7 });
  else sounds.play(name, { gain: 0.7 });
};

const nameOf = (seat: number) =>
  seat === mySeat ? 'Bạn' : (seats[seat]?.name ?? `Ghế ${seat + 1}`);
const resultOf = (v: View | null) =>
  v && (v.phase === 'show' || v.phase === 'over') ? v.results[v.results.length - 1] : undefined;
const others = (v: View) => v.points.map((_, s) => s).filter((s) => s !== mySeat);

/** The dealt hand split 5–5–3, strongest cards in chi 1. */
const startRows = (hand: Card[]): Card[][] => {
  const sorted = [...hand].sort((a, b) => b - a);
  return [sorted.slice(0, 5), sorted.slice(5, 10), sorted.slice(10)];
};

/** Takes in what the player holds this round. */
function hold(v: View) {
  rows = v.mine ? v.mine.map((r) => [...r]) : v.hand.length ? startRows(v.hand) : [[], [], []];
  const kind = v.hand.length ? specialOf(v.hand) : null;
  special = kind ? (specialInfo(kind)?.name ?? null) : null;
  laid = !!v.mine;
  selected = -1;
  clearArm();
}

/** Draws a view at once, with no animation; with an `empty` mat, for cards about to be dealt. */
function setup(v: View, empty = false) {
  mySeat = seats.findIndex((s) => s.id === me);
  shown = v;
  points = [...v.points];
  hold(v);
  table.setSeats(v.points.length, mySeat);
  const result = resultOf(v);
  revealed = result
    ? { open: 3, weighed: 3, counted: true }
    : { open: 0, weighed: 0, counted: false };
  for (const s of empty ? [] : others(v)) {
    const down = !!result || ((laid || mySeat < 0) && !!v.ready[s]);
    table.put(s, down ? 'mat' : 'hand', result?.rows[s] ?? null, !!result);
  }
  if (mySeat >= 0 && !empty) {
    if (result) rows = (result.rows[mySeat] ?? rows).map((r) => [...r]);
    table.put(mySeat, laid || result ? 'mat' : 'spread', rows, !laid || !!result);
  }
  if (result) {
    for (const [s, chi] of result.rows.entries()) table.mark(s, new Set(chi.flatMap(makers)));
    for (const s of scooped(result, mySeat)) void table.topple(s);
  }
  markMine();
  for (const [s, hand] of hands.entries()) {
    hand.delta.classList.remove('shown');
    hand.stamp.hidden = !(result?.fouls[s] && !result.specials[s]);
  }
}

/** Plays queued pushes one after another. */
async function pump() {
  if (busy) return;
  busy = true;
  try {
    while (queue.length) {
      const push = queue.shift() as MatchPush;
      const v = push.view;
      const fresh = push.matchId !== matchId;
      // A Match still loading has no view: it is set up from the first push that has one.
      if (v) matchId = push.matchId;
      status = push.status;
      const now = era;
      if (fresh) {
        clearTimeout(doneTimer);
        bannerEl.classList.remove('shown');
        if (v) {
          setup(v, v.phase === 'deal');
          if (v.phase === 'deal') await deal(v);
        }
      } else if (v && shown) {
        await play(shown, v);
      }
      if (now !== era) continue;
      if (v) shown = v;
      staging = false;
      if (push.status === 'over') finish(push);
      refresh();
    }
  } finally {
    busy = false;
    staging = false;
    refresh();
  }
}

/** A new round: the last one's cards are swept up and new ones fly out. */
async function deal(v: View) {
  const now = era;
  staging = true;
  await table.gather();
  if (now !== era) return;
  shown = v;
  points = [...v.points];
  revealed = { open: 0, weighed: 0, counted: false };
  hold(v);
  for (const plate of plates) plate.points.className = 'points';
  for (const hand of hands) hand.stamp.hidden = true;
  refresh();
  banner(`Vòng ${v.round}/${v.rounds}`, '', 1100);
  await table.deal(mySeat >= 0 ? rows : null);
  if (now === era) markMine();
}

/** Plays the change from `a` to `b`. */
async function play(a: View, b: View) {
  if (b.phase === 'deal' && b.round !== a.round) {
    await deal(b);
    return;
  }
  shown = b;
  if (b.phase === 'arrange') {
    for (const s of others(b))
      if (b.ready[s] && !a.ready[s]) sounds.play('pick', { pan: panOf(s) });
    layOthers();
  }
  const now = era;
  if (b.phase === 'show' && a.phase !== 'show') await reveal(b);
  if (now === era && b.phase === 'over' && a.phase !== 'over') end(b);
}

/** Those who are done have their cards on the mat, once the player has room for them there. */
function layOthers() {
  const v = shown;
  if (v?.phase !== 'arrange') return;
  for (const [i, s] of others(v).entries())
    void table.lay(s, (laid || mySeat < 0) && !!v.ready[s], laid ? 160 + i * 70 : 0);
}

const wait = (ms: number) =>
  document.hidden || ms <= 0
    ? Promise.resolve()
    : new Promise<void>((done) => window.setTimeout(done, ms));

/** The reveal, in step with the time the server gives it (`REVEAL`): all cards face down, tới
 * trắng at once, then chi 1, 2, 3 for everyone, a sập 3 chi, and the totals. */
async function reveal(v: View) {
  const result = resultOf(v);
  if (!result) return;
  const now = era;
  let due = performance.now();
  /** Waits for the end of a part `ms` long, however long what it showed took. */
  const part = async (ms: number) => {
    due += ms;
    await wait(due - performance.now());
    return now === era;
  };
  const everyone = result.rows.map((_, s) => s);
  staging = true;
  laid = true;
  selected = -1;
  table.select(-1);
  if (mySeat >= 0) rows = (result.rows[mySeat] ?? rows).map((r) => [...r]);
  for (const s of everyone) {
    table.know(s, result.rows[s] as Rows);
    void table.lay(s, true, s === mySeat ? 0 : 60 + s * 40);
  }
  refresh();
  sounds.play('reveal');
  banner('Lật bài!', '', 720);
  if (!(await part(REVEAL.introMs))) return;

  const lucky = everyone.filter((s) => result.specials[s]);
  if (lucky.length) {
    for (const s of lucky) {
      void table.turn(s, CHI).then(() => {
        for (const row of CHI) table.sparkle(s, row, 1.4);
      });
      void table.weigh(s, CHI, 1, 1);
    }
    sounds.play('special');
    table.knock();
    const lines = lucky.map(
      (s) => `${nameOf(s)}: ${specialInfo(result.specials[s] ?? null)?.name}`,
    );
    banner('Tới trắng!', lines.join(' · '), REVEAL.specialMs - 200, 'won');
    refresh();
    if (!(await part(REVEAL.specialMs))) return;
  }

  for (const chi of CHI) {
    revealed = { ...revealed, open: chi + 1 };
    for (const s of everyone) {
      void table.forward(s, [chi]);
      void table.turn(s, [chi]);
    }
    await wait(due + 640 - performance.now());
    if (now !== era) return;
    weighChi(result, chi);
    if (chi === 2) stampFouls(result);
    await wait(due + REVEAL.chiMs - 280 - performance.now());
    if (now !== era) return;
    for (const s of everyone) void table.forward(s, []);
    if (!(await part(REVEAL.chiMs))) return;
  }

  if (result.duels.some((d) => d.scoop !== 0)) {
    const losers = scooped(result, mySeat);
    for (const s of losers) {
      void table.topple(s);
      void table.weigh(s, CHI, 0.55, 0);
    }
    if (losers.length) {
      sounds.play('scoop');
      table.knock(1.4);
      const mine = losers.includes(mySeat);
      const beaten = losers.filter((s) => s !== mySeat).map(nameOf);
      const lines = [mine ? 'Bạn bị sập' : '', beaten.length ? `${beaten.join(', ')} bị sập` : ''];
      banner(
        'Sập 3 chi!',
        lines.filter(Boolean).join(' · '),
        REVEAL.scoopMs - 150,
        mine ? 'lost' : 'won',
      );
    }
    if (!(await part(REVEAL.scoopMs))) return;
  }

  revealed = { open: 3, weighed: 3, counted: true };
  points = [...v.points];
  refresh();
  const mine = result.points[mySeat] ?? 0;
  if (mine) sounds.play(mine > 0 ? 'win' : 'lose', { gain: 0.7 });
  for (const [s, p] of result.points.entries()) {
    float(s, p);
    bump(s, p);
  }
  await part(REVEAL.totalMs);
}

/** One chi, open for everyone, is weighed: each against the player's, or the best of them for a
 * spectator. */
function weighChi(result: RoundResult, chi: number) {
  revealed = { ...revealed, weighed: chi + 1 };
  for (const [s, chis] of result.rows.entries())
    table.mark(s, new Set(chis.slice(0, chi + 1).flatMap(makers)));
  const best = strongest(result, chi);
  const tags = chiTags(result, chi, mySeat);
  const mine = tags[mySeat]?.points ?? null;
  for (const { seat, points: p } of tags) {
    if (seat === mySeat || result.specials[seat]) continue;
    if (p === null) {
      if (mySeat < 0) void table.weigh(seat, [chi], 1, best.includes(seat) ? 1 : 0);
      continue;
    }
    void table.weigh(seat, [chi], p > 0 ? 0.55 : 1, 0);
    if (p > 0) void table.flow(seat, mySeat, chi, p);
    else if (p < 0) void table.flow(mySeat, seat, chi, -p);
  }
  if (mine !== null && !result.specials[mySeat]) {
    void table.weigh(mySeat, [chi], mine < 0 ? 0.62 : 1, mine > 0 ? 1 : 0);
    if (mine > 0) {
      sounds.play('chi-win', { rate: 1 + chi * 0.122 });
      table.sparkle(mySeat, chi, Math.min(1.8, 0.6 + mine * 0.12));
    } else sounds.play(mine < 0 ? 'chi-lose' : 'pick', { rate: 1 - chi * 0.06 });
  } else if (mySeat < 0) {
    for (const s of best) table.sparkle(s, chi, 0.8);
    sounds.play('chi-win', { rate: 1 + chi * 0.122, gain: 0.6 });
  }
  refresh();
}

/** Stamps BINH LỦNG over the cards of whoever has it. */
function stampFouls(result: RoundResult) {
  let any = false;
  for (const [s, foul] of result.fouls.entries()) {
    const hand = hands[s];
    if (!hand || !foul || result.specials[s]) continue;
    any = true;
    hand.stamp.hidden = false;
    replay(hand.stamp, 'struck');
    void table.weigh(s, CHI, 0.5, 0);
  }
  if (!any) return;
  sounds.play('foul', {});
  table.knock(0.7);
}

/** The Match is over: places by points. */
function end(v: View) {
  const best = Math.max(...v.points);
  const top = v.points.flatMap((p, s) => (p === best ? [s] : []));
  const won = top.includes(mySeat);
  const detail = v.points
    .map((p, s) => ({ s, p }))
    .sort((a, b) => b.p - a.p)
    .map(({ s, p }) => `${nameOf(s)} ${signed(p)}`)
    .join(' · ');
  if (mySeat >= 0) {
    banner(won ? 'Thắng!' : `Hạng ${placeOf(v, mySeat)}`, detail, END_MS, won ? 'won' : 'lost');
    sounds.play(won ? 'win' : 'lose');
  } else banner(`${top.map(nameOf).join(', ')} thắng`, detail, END_MS, 'won');
  for (const s of v.points.keys()) void table.weigh(s, CHI, top.includes(s) ? 1 : 0.5, 0);
  if (won || mySeat < 0) void table.confetti();
}

/** Tells the Hub once the end has shown, once per Match. */
function finish(push: MatchPush) {
  if (doneFor === push.matchId) return;
  doneFor = push.matchId;
  clearTimeout(doneTimer);
  doneTimer = window.setTimeout(() => bridge.done(), END_MS);
}

// ------------------------------------------------------------------------------ Plates and labels

interface Plate {
  el: HTMLElement;
  img: HTMLImageElement;
  initial: HTMLElement;
  name: HTMLElement;
  points: HTMLElement;
  mark: HTMLElement;
  versus: HTMLElement;
}
const plates: Plate[] = [];
/** Over each seat's cards: what the round brought them, and the stamp of a binh lủng. */
const hands: { delta: HTMLElement; stamp: HTMLElement }[] = [];

function addSeat() {
  const el = document.createElement('section');
  el.className = 'plate';
  el.innerHTML =
    '<span class="avatar"><span class="initial"></span><span class="pic"><img alt="" draggable="false" hidden /></span><span class="mark" hidden></span></span><span class="info"><span class="name"></span><span class="points"></span></span><span class="versus" hidden></span>';
  const at = <T extends Element>(q: string) => el.querySelector(q) as T;
  const img = at<HTMLImageElement>('img');
  img.addEventListener('load', () => {
    img.hidden = false;
  });
  img.addEventListener('error', () => {
    img.hidden = true;
  });
  platesEl.append(el);
  plates.push({
    el,
    img,
    initial: at('.initial'),
    name: at('.name'),
    points: at('.points'),
    mark: at('.mark'),
    versus: at('.versus'),
  });
  const delta = document.createElement('span');
  delta.className = 'delta';
  delta.setAttribute('aria-hidden', 'true');
  const stamp = document.createElement('span');
  stamp.className = 'stamp';
  stamp.textContent = 'Binh lủng';
  stamp.hidden = true;
  handsEl.append(stamp, delta);
  hands.push({ delta, stamp });
}

/** Fills the seat plates: name, points, who is done and how the player did against them. */
function updatePlates(v: View) {
  while (plates.length < v.points.length) addSeat();
  const result = resultOf(v);
  for (const [s, plate] of plates.entries()) {
    const { el, img, initial, name, mark } = plate;
    el.hidden = s >= v.points.length;
    const hand = hands[s] as (typeof hands)[number];
    if (el.hidden) {
      hand.stamp.hidden = true;
      continue;
    }
    const seat = seats[s];
    el.classList.toggle('me', s === mySeat);
    name.textContent = seat?.name ?? `Ghế ${s + 1}`;
    plate.points.textContent = `${signed(points[s] ?? 0)} điểm`;
    const arranging = v.phase === 'arrange' && status === 'playing' && !staging;
    const ready = s === mySeat ? laid : !!v.ready[s];
    const over = v.phase === 'over';
    mark.textContent = over ? (PLACES[placeOf(v, s) - 1] ?? '') : '✓';
    mark.className = `mark ${over ? '' : 'ready'}`;
    mark.hidden = !over && !(arranging && ready);
    el.classList.toggle('waiting', arranging && !ready);
    const against =
      result && s !== mySeat ? versus(result, s, mySeat, revealed.weighed, revealed.counted) : null;
    plate.versus.hidden = against === null;
    if (against !== null) {
      plate.versus.textContent = `Bạn ${signed(against)}`;
      plate.versus.className = `versus ${against > 0 ? 'up' : against < 0 ? 'down' : ''}`;
    }
    initial.textContent = (seat?.name[0] ?? '?').toUpperCase();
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
}

/** Puts the plates and what lies over the cards where the window's layout has them. */
function place(v: View) {
  const { layout } = table;
  document.body.classList.toggle('tall', layout.tall);
  document.body.dataset.size = layout.size;
  platesEl.style.setProperty('--w', `${layout.plate.w}px`);
  platesEl.style.setProperty('--h', `${layout.plate.h}px`);
  const aside = mySeat >= 0 && !laid && (v.phase === 'deal' || v.phase === 'arrange');
  for (const [s, spot] of layout.seats.entries()) {
    const at = aside ? spot.aside : spot.plate;
    const plate = plates[s];
    if (plate) plate.el.style.transform = `translate(${at.x}px, ${at.y}px)`;
    const box = rowBox(layout.eye, spot.block);
    const hand = hands[s];
    if (!hand) continue;
    const x = (box.left + box.right) / 2;
    const y = box.top + (box.bottom - box.top) * 0.52;
    for (const el of [hand.delta, hand.stamp]) {
      el.style.left = `${x}px`;
      const over = el === hand.delta && !hand.stamp.hidden;
      el.style.top = `${over ? box.top + (y - box.top) * 0.3 : y}px`;
    }
  }
}

/** Restarts a one-shot CSS animation. */
function replay(el: HTMLElement, name: string) {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
}

/** What a seat won or lost in the round, springing up over its cards. */
function float(seat: number, delta: number) {
  const el = hands[seat]?.delta;
  if (!el) return;
  el.textContent = signed(delta);
  el.className = `delta ${delta > 0 ? 'up' : delta < 0 ? 'down' : ''} ${seat === mySeat ? 'mine' : ''}`;
  replay(el, 'shown');
}

/** A seat's points change. */
function bump(seat: number, delta: number) {
  const el = plates[seat]?.points;
  if (!el || !delta) return;
  el.className = `points ${delta > 0 ? 'up' : 'down'}`;
  replay(el, 'bump');
}

const arranging = () => {
  const v = shown;
  return !!v && mySeat >= 0 && v.phase === 'arrange' && !laid && !staging && status === 'playing';
};

/** Marks the cards that make something in the rows being arranged. */
function markMine() {
  if (mySeat >= 0 && !laid) table.mark(mySeat, new Set(rows.flatMap(makers)));
}

/** Says under each of the player's rows what it is, in red where the rows are binh lủng. */
function updateRows() {
  const show = arranging();
  rowsEl.hidden = !show;
  noteEl.hidden = true;
  if (!show) return;
  const foul = special ? null : foulOf(rows as Rows);
  const { eye, hand } = table.layout;
  for (const [i, el] of [...rowsEl.children].entries()) {
    const box = rowBox(eye, hand, i);
    const [, name, more] = el.children as unknown as [Element, Element, Element];
    const cards = rows[i] ?? [];
    const points = extra(i, cards);
    name.textContent = handName(cards);
    more.textContent = points ? signed(points) : '';
    const bad = !!foul && (foul.includes(`Chi ${i + 1}`) || foul.includes(`chi ${i + 1}`));
    el.classList.toggle('bad', bad);
    (el as HTMLElement).style.left = `${(box.left + box.right) / 2}px`;
    (el as HTMLElement).style.top = `${box.bottom}px`;
  }
  const text = special ? `Tới trắng: ${special}` : foul ? `Binh lủng: ${foul.toLowerCase()}` : '';
  noteEl.textContent = text;
  noteEl.hidden = !text;
  noteEl.classList.toggle('good', !!special);
}

/** What each open chi is and what it brought, beside its row; only the latest on a tall window,
 * which has no room beside the cards. */
function updateTags(v: View) {
  const result = resultOf(v);
  const { layout } = table;
  const wanted = new Map<string, () => HTMLElement>();
  if (result)
    for (let chi = 0; chi < revealed.weighed; chi++) {
      if (layout.tall && (chi < revealed.weighed - 1 || revealed.counted)) continue;
      for (const tag of chiTags(result, chi, mySeat))
        wanted.set(`${v.round} ${tag.seat} ${chi}`, () => {
          const el = document.createElement('span');
          const p = tag.points;
          el.className = `chi ${p === null ? '' : p > 0 ? 'up' : p < 0 ? 'down' : ''} ${tag.seat === mySeat ? 'mine' : ''}`;
          el.textContent = tag.name;
          if (p !== null) {
            const b = document.createElement('b');
            b.textContent = signed(p);
            el.append(b);
          }
          return el;
        });
    }
  for (const el of [...tagsEl.children] as HTMLElement[])
    if (!wanted.has(el.dataset.key ?? '')) el.remove();
  for (const [key, make] of wanted) {
    let el = [...tagsEl.children].find((e) => (e as HTMLElement).dataset.key === key) as
      | HTMLElement
      | undefined;
    if (!el) {
      el = make();
      el.dataset.key = key;
      tagsEl.append(el);
    }
    const [, seat, chi] = key.split(' ').map(Number) as [number, number, number];
    const spot = layout.seats[seat];
    if (!spot) continue;
    const box = rowBox(layout.eye, spot.block, chi);
    const inward = spot.side === 'right' || spot.side === 'far' ? 'left' : 'right';
    const side = layout.tall ? 'under' : inward;
    el.dataset.side = side;
    const front = chi ? rowBox(layout.eye, spot.block, chi - 1).top : box.bottom;
    el.style.left = `${side === 'under' ? (box.left + box.right) / 2 : inward === 'left' ? box.left - 12 : box.right + 12}px`;
    el.dataset.y = String(side === 'under' ? box.bottom : (box.top + front) / 2);
  }
  const all = [...tagsEl.children] as HTMLElement[];
  const boxes = all.map((el) => {
    const x = Number.parseFloat(el.style.left);
    const w = el.offsetWidth + 6;
    const left = el.dataset.side === 'left' ? x - w : el.dataset.side === 'right' ? x : x - w / 2;
    return { left, right: left + w, y: Number(el.dataset.y) };
  });
  const ys = spread(boxes, (all[0]?.offsetHeight ?? 0) + 2);
  for (const [i, el] of all.entries()) el.style.top = `${ys[i]}px`;
}

/** The status line, the plates, the buttons and the labels. */
function refresh() {
  const v = shown;
  if (!v) return;
  updatePlates(v);
  place(v);
  updateRows();
  updateTags(v);
  const live = status === 'playing' && mySeat >= 0 && v.phase === 'arrange' && !staging;
  actionsEl.hidden = !live;
  autoBtn.hidden = doneBtn.hidden = laid;
  undoBtn.hidden = !laid;
  autoBtn.disabled = doneBtn.disabled = undoBtn.disabled = sending;
  if (!armed) {
    doneBtn.textContent = 'Xong';
    doneBtn.classList.remove('confirm');
  }
  roundEl.textContent = `Vòng ${v.round}/${v.rounds}`;
  partEl.textContent =
    v.phase === 'deal'
      ? 'Chia bài'
      : v.phase === 'arrange'
        ? laid || mySeat < 0
          ? 'Chờ xếp bài'
          : 'Xếp bài'
        : v.phase === 'show'
          ? 'So chi'
          : 'Kết thúc';
}

/** Counts down the time to arrange; hands in what is on screen just before it runs out. */
function tick() {
  const v = shown;
  const limit = v?.phase === 'arrange' ? v.seconds * 1000 : 0;
  clockEl.hidden = !limit || status !== 'playing';
  if (!clockEl.hidden) {
    const ms = Math.max(0, limit - (performance.now() - phaseStart));
    const left = String(Math.ceil(ms / 1000));
    ringEl.style.strokeDashoffset = String(100 - Math.round((ms / limit) * 100));
    const mine = mySeat >= 0 && !laid;
    if (leftEl.textContent !== left) {
      leftEl.textContent = left;
      const urgent = ms <= 10_000 && mine;
      clockEl.classList.toggle('urgent', urgent);
      if (urgent && ms > 0) sounds.play('tick', { gain: ms <= 5000 ? 1 : 0.5 });
    }
    if (ms <= LAST_CALL_MS && !lastCalled && mine && !sending) {
      lastCalled = true;
      void submit();
    }
  }
  window.setTimeout(tick, 200);
}

let toastTimer = 0;
function say(message: string) {
  toastEl.textContent = message;
  toastEl.classList.add('shown');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('shown'), TOAST_MS);
}

let bannerTimer = 0;
function banner(title: string, detail: string, ms: number, look = '') {
  const small = document.createElement('small');
  small.textContent = detail;
  bannerEl.replaceChildren(title, ...(detail ? [small] : []));
  bannerEl.className = `banner shown ${look}`;
  clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => bannerEl.classList.remove('shown'), ms);
}

// ----------------------------------------------------------------------------- What the player does

/** Lays the player's cards down or takes them up, at once; a refusal takes it back and shows,
 * unless the Hub explains it itself. */
async function send(event: 'submit' | 'cancel', payload: object) {
  const v = shown;
  if (!v || sending) return;
  const down = event === 'submit';
  const now = era;
  drop();
  selected = -1;
  clearArm();
  laid = down;
  sending = true;
  void table.lay(mySeat, down);
  layOthers();
  if (!down) markMine();
  refresh();
  try {
    await (offline ? offline.send(event, payload) : bridge.send(event, payload));
  } catch (error) {
    const code = error instanceof BridgeError ? error.code : '';
    if (code === BRIDGE_RESET || now !== era) return;
    if (code && code !== BRIDGE_UNAVAILABLE) say(code);
    if (shown?.round === v.round && shown.phase === 'arrange') {
      laid = !down;
      void table.lay(mySeat, laid);
      layOthers();
      markMine();
    }
  } finally {
    if (now === era) {
      sending = false;
      refresh();
    }
  }
}

const submit = () => send('submit', { rows });

/** Two cards have changed places. */
function exchange(a: number, b: number) {
  const flat = rows.flat();
  [flat[a], flat[b]] = [flat[b] as Card, flat[a] as Card];
  rows = [flat.slice(0, 5), flat.slice(5, 10), flat.slice(10)];
  sounds.play('swap', { rate: 0.95 + Math.random() * 0.1 });
  clearArm();
  markMine();
  refresh();
}

let press: { slot: number; id: number; x: number; y: number; was: number; drags: boolean } | null =
  null;

canvas.addEventListener('pointerdown', (event) => {
  if (press || !arranging()) return;
  const slot = table.slotAt(event.clientX, event.clientY);
  if (slot < 0) {
    selected = -1;
    table.select(-1);
    return;
  }
  press = {
    slot,
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    was: selected,
    drags: false,
  };
  canvas.setPointerCapture(event.pointerId);
  if (selected < 0) {
    selected = slot;
    table.select(slot);
    sounds.play('pick');
  }
});

canvas.addEventListener('pointermove', (event) => {
  if (!press) {
    const slot =
      event.pointerType === 'mouse' && arranging()
        ? table.slotAt(event.clientX, event.clientY)
        : -1;
    canvas.className = slot >= 0 ? 'grab' : '';
    table.hover(slot);
    return;
  }
  if (event.pointerId !== press.id) return;
  if (!press.drags) {
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < DRAG_PX) return;
    press.drags = true;
    selected = -1;
    table.select(-1);
    table.hold(press.slot, press.x, press.y);
    canvas.className = 'grabbing';
  }
  const over = table.slotAt(event.clientX, event.clientY);
  table.drag(event.clientX, event.clientY, over === press.slot ? -1 : over);
});

/** Ends a press with nothing changed. */
function drop() {
  if (press?.drags) table.release();
  press = null;
  canvas.className = '';
}

canvas.addEventListener('pointerup', (event) => {
  if (!press || event.pointerId !== press.id) return;
  const { slot, was, drags } = press;
  if (drags) {
    const over = table.slotAt(event.clientX, event.clientY);
    press = null;
    canvas.className = 'grab';
    table.release(over);
    if (over >= 0 && over !== slot) exchange(slot, over);
    return;
  }
  press = null;
  if (was < 0) return;
  selected = -1;
  table.select(-1);
  if (was === slot) return;
  void table.swap(was, slot);
  exchange(was, slot);
});
canvas.addEventListener('pointercancel', drop);
canvas.addEventListener('pointerleave', () => {
  if (!press) table.hover(-1);
});

function clearArm() {
  clearTimeout(armed);
  armed = 0;
}

autoBtn.addEventListener('click', () => {
  if (!arranging() || !shown?.hand.length) return;
  rows = bestRows(shown.hand).map((r) => [...r].sort((x, y) => y - x));
  selected = -1;
  void table.arrange(rows);
  sounds.play('sweep', { gain: 0.8 });
  clearArm();
  markMine();
  refresh();
});

doneBtn.addEventListener('click', () => {
  if (!arranging()) return;
  if (!special && foulOf(rows as Rows) && !armed) {
    doneBtn.textContent = 'Vẫn nộp?';
    doneBtn.classList.add('confirm');
    armed = window.setTimeout(() => {
      armed = 0;
      refresh();
    }, CONFIRM_MS);
    return;
  }
  void submit();
});

undoBtn.addEventListener('click', () => {
  if (shown?.phase === 'arrange' && laid) void send('cancel', {});
});

function layout() {
  drop();
  selected = -1;
  table.select(-1);
  table.resize(window.innerWidth, window.innerHeight);
  refresh();
}

/** `?splash`: a staged reveal, for the Hub's art. */
function stage() {
  document.body.classList.add('splash');
  table.splash = true;
  table.setSeats(4, 0);
  const c = (rank: number, suit: number) => rank * 4 + suit;
  const all = [
    [
      [c(8, 3), c(9, 3), c(10, 3), c(11, 3), c(12, 3)],
      [c(5, 0), c(5, 1), c(5, 2), c(2, 0), c(2, 3)],
      [c(12, 0), c(12, 1), c(9, 2)],
    ],
    [
      [c(4, 2), c(5, 3), c(6, 0), c(7, 1), c(8, 2)],
      [c(10, 0), c(10, 2), c(2, 1), c(1, 2), c(0, 0)],
      [c(9, 1), c(6, 1), c(3, 3)],
    ],
    null,
    [
      [c(1, 0), c(1, 1), c(7, 2), c(7, 3), c(0, 1)],
      [c(9, 0), c(10, 1), c(6, 2), c(4, 3), c(3, 0)],
      [c(11, 0), c(11, 2), c(0, 3)],
    ],
  ];
  for (const [s, chis] of all.entries()) table.put(s, 'mat', chis, !!chis);
  table.resize(window.innerWidth, window.innerHeight);
  void table.weigh(0, [0], 1, 1);
  window.setTimeout(() => {
    table.draw();
    document.body.setAttribute('data-ready', '');
  }, 800);
}

const query = new URLSearchParams(location.search);
if (query.has('splash')) stage();
else {
  window.addEventListener('resize', layout);
  layout();
  tick();
  if (query.has('demo')) {
    const { demo } = await import('./demo.js');
    offline = demo(query, receive);
    seats = offline.seats;
    me = seats[0]?.id ?? '';
    table.setGraphics(query.has('low'));
  } else bridge.ready();
}

/** Where things are on screen, for browser tests. */
(window as unknown as { mauBinh: object }).mauBinh = {
  slotScreen: (row: number, i: number) => {
    const box = rowBox(table.layout.eye, table.layout.hand, row);
    const count = row === 2 ? 3 : 5;
    return {
      x: box.left + ((box.right - box.left) * (i + 0.5)) / count,
      y: (box.top + box.bottom) / 2,
    };
  },
};

/** The player's three rows in the window. */
const handBox = () => {
  const { left, right, top, bottom } = rowBox(table.layout.eye, table.layout.hand);
  return { x: left, y: top, w: right - left, h: bottom - top };
};
createGuide({
  id: 'mau-binh',
  steps: [
    {
      text: 'Xếp 13 lá thành ba chi. Chi dưới phải mạnh hơn chi trên.',
      at: handBox,
      when: arranging,
    },
    {
      text: 'Chạm lần lượt hai lá, hoặc kéo lá này lên lá kia, để đổi chỗ.',
      at: handBox,
      when: () => arranging() && !press,
      next: 'Tiếp',
      change: () => JSON.stringify(rows),
    },
    {
      text: 'Tự xếp sẽ xếp giúp bạn.',
      at: '#auto',
      when: arranging,
      next: 'Tiếp',
      change: () => JSON.stringify(rows),
    },
    { text: 'Xong thì nộp bài.', at: '#done', when: arranging, done: () => laid },
  ],
});
