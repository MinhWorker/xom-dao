/**
 * Tam Quốc Sát's client. Each push brings a view and what happened since the last one (`log`); the
 * happenings are played one after another over the last view (`apply`), each with its overlay
 * (`moves.ts`, `scenes.ts`), and then the player may answer.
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
import { faceOf, infoOf, type Kind } from '../server/game/cards.js';
import { type GeneralId, generalOf, skillOf } from '../server/game/generals.js';
import {
  type Blow,
  type Logged,
  PACE,
  paceOf,
  ROLE_NAMES,
  type Role,
  SEATS,
  type View,
} from '../server/game/model.js';
import { gearOf } from '../server/game/rules.js';
import { cardEl, Flights } from './cards.js';
import type { Demo } from './demo.js';
import { Fx, type Point } from './fx.js';
import { type Box, centre, type Layout, layoutOf, spread } from './layout.js';
import * as moves from './moves.js';
import {
  aimNow,
  allies,
  apply,
  asked,
  type Choice,
  formsNow,
  fresh,
  helpless,
  lengthOf,
  moveOf,
  nothing,
  promptOf,
  ready,
  shortName,
  tapCard,
  tapTarget,
  toolsOf,
  usable,
} from './present.js';
import * as scenes from './scenes.js';
import { fill, Seats, setBox } from './seats.js';
import { aboutSheet, askSheet, button, pickSheet, resultSheet } from './sheets.js';
import { type Sound, Sounds } from './sound.js';
import { Stage } from './stage.js';

const TOAST_MS = 2200;
const END_MS = 6500;
/** Tricks that a player may let go by for everyone at once. */
const SWEEPING: readonly Kind[] = ['nam-man', 'van-tien', 'dao-vien', 'ngu-coc'];
const MISSIONS: Record<Role, string> = {
  chua: 'Diệt hết kẻ địch',
  phan: 'Hạ Chủ công',
  noi: 'Sống sót cuối cùng',
  do: 'Hạ Phe Xanh',
  xanh: 'Hạ Phe Đỏ',
};

interface MatchPush {
  matchId: string;
  status: 'loading' | 'playing' | 'over';
  view?: View;
}

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const tableEl = byId('table');
const handEl = byId('hand');
const promptEl = byId('prompt');
const actionsEl = byId('actions');
const infoEl = byId('info');
const openEl = byId('open');
const playedEl = byId('played');
const pickEl = byId('pick');
const askEl = byId('ask');
const aboutEl = byId('about');
const resultEl = byId('result');
const wordsEl = byId('words');
const dangerEl = byId('danger');
const toastEl = byId('toast');

const stage = new Stage(byId<HTMLCanvasElement>('stage'), SEATS);
const fx = new Fx(byId<HTMLCanvasElement>('over'));
const flights = new Flights(byId('air'), playedEl);
const sounds = new Sounds();
const seatsView = new Seats(byId('seats'), SEATS, tapSeat);

let me = '';
let mySeat = -1;
let seats: BridgeSeat[] = [];
let matchId: string | null = null;
let status: MatchPush['status'] = 'loading';
let doneFor: string | null = null;
let doneTimer = 0;
let busy = false;
let sending = false;
/** What the screen shows, and the latest view the server sent. */
let shown: View | null = null;
let latest: View | null = null;
let seen = 0;
let choice: Choice = nothing();
/** The question `choice` belongs to. */
let choosing = -1;
let about = -1;
let ended = false;
let hurry = true;
let withScenes = true;
/** When the time to answer the latest question is up, and how long it was (ms). */
let deadline = 0;
let total = 0;
let clocked = '';
let passTimer = 0;
let offline: Demo | null = null;
/** Goes up with each `init`, so what was being played before it stops. */
let era = 0;
const queue: MatchPush[] = [];
let layout: Layout = layoutOf(window.innerWidth, window.innerHeight);

const sideOf = (seat: number) => (seat - Math.max(0, mySeat) + SEATS) % SEATS;
const nameOf = (seat: number) =>
  seat === mySeat ? 'Bạn' : (seats[seat]?.name ?? `Ghế ${seat + 1}`);
const boxOf = (seat: number) => layout.panels[sideOf(seat)] as Box;
const deckSpot = (): Point => ({
  x: layout.info.x + 14 * layout.unit,
  y: layout.info.y + 18 * layout.unit,
});
const middle = () => centre(layout.middle);

const play = (sound: Sound, seat = -1, gain = 1) =>
  sounds.play(sound, { gain, pan: seat < 0 ? 0 : ([0, 0.6, 0, -0.6][sideOf(seat)] ?? 0) });

function word(text: string, at: Point, look = '', ms = 900) {
  if (document.hidden) return;
  const el = document.createElement('b');
  el.className = look;
  el.append(
    ...text
      .split('\n')
      .map((line) => Object.assign(document.createElement('span'), { textContent: line })),
  );
  el.style.left = `${at.x}px`;
  el.style.top = `${at.y}px`;
  el.style.setProperty('--ms', `${ms}ms`);
  wordsEl.append(el);
  const half = el.offsetWidth / 2 + 6;
  el.style.left = `${Math.max(half, Math.min(window.innerWidth - half, at.x))}px`;
  window.setTimeout(() => el.remove(), ms);
}

const board: moves.Board = {
  fx,
  stage,
  get unit() {
    return layout.unit;
  },
  box: boxOf,
  get middle() {
    return middle();
  },
  general: (seat) => shown?.fighters[seat]?.general ?? null,
  weapon: (seat) => {
    const f = shown?.fighters[seat];
    return f ? gearOf(f, 'weapon') : null;
  },
  word,
  sound: play,
};
fx.onShake = (x, y, turn) => {
  tableEl.style.transform =
    x || y ? `translate(${x}px, ${y}px) rotate(${turn}rad) scale(1.01)` : '';
};
stage.onMove = (seat, x, y, turn) => {
  if (shown?.phase !== 'pick') seatsView.move(seat, x, y, turn);
};

// ------------------------------------------------------------------------------------ The Hub's word

const receive = (push: MatchPush) => {
  if (push.view) startClock(push.view);
  latest = push.view ?? latest;
  sending = false;
  queue.push(push);
  void pump();
};

/** The clock runs from when everything that led to the question has been shown. */
function startClock(v: View) {
  const key = `${v.phase} ${v.asks}`;
  if (key === clocked) return;
  clocked = key;
  const known = Math.max(seen, latest?.log.at(-1)?.id ?? 0);
  total =
    v.phase === 'pick'
      ? (v.seconds + 8) * 1000
      : (v.ask?.kind === 'turn' ? v.seconds : Math.ceil(v.seconds * 0.6)) * 1000;
  deadline = performance.now() + (v.phase === 'pick' ? 0 : lengthOf(fresh(v, known))) + total;
}

const applySettings = (settings: BridgeSettings) => {
  sounds.apply(settings);
  fx.low = settings.graphics === 'low';
  stage.setLow(fx.low);
  document.body.classList.toggle('low', fx.low);
  hurry = settings.preferences?.hurry !== false;
  withScenes = settings.preferences?.scenes !== false;
  refresh();
};

const bridge = createGameBridge({
  onInit(init) {
    era++;
    me = init.player.id;
    seats = init.room.seats;
    matchId = null;
    queue.length = 0;
    sending = false;
    clocked = '';
    clearTimeout(doneTimer);
    applySettings(init.settings);
    const v = (init.match as View | null) ?? null;
    status = v ? (v.phase === 'over' ? 'over' : 'playing') : 'loading';
    if (v) {
      startClock(v);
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
    stage.pause(paused);
    fx.pause(paused);
  },
});

/** Shows a view at once, with no animation. */
function setup(v: View) {
  mySeat = seats.findIndex((s) => s.id === me);
  shown = latest = v;
  seen = v.log.at(-1)?.id ?? 0;
  about = -1;
  choosing = -1;
  fx.clear();
  flights.stop();
  wordsEl.replaceChildren();
  ended = false;
  arrange();
  if (v.phase === 'over') finale(v);
}

/** The table as it was before the first card was dealt. */
const blank = (v: View): View => ({
  ...v,
  phase: 'play',
  ask: null,
  table: [],
  open: [],
  pile: [],
  deck: v.deck + v.fighters.reduce((n, f) => n + f.hand.length, 0),
  winners: [],
  fighters: v.fighters.map((f) => ({
    ...f,
    hp: f.max,
    hand: [],
    fates: [],
    dead: false,
    gear: { weapon: null, armor: null, far: null, near: null },
  })),
});

async function pump() {
  if (busy) return;
  busy = true;
  try {
    while (queue.length) {
      const push = queue.shift() as MatchPush;
      const v = push.view;
      const now = era;
      status = push.status;
      if (v) {
        const first = push.matchId !== matchId;
        matchId = push.matchId;
        const begins = v.phase !== 'pick' && v.log[0]?.e === 'begin' && v.log[0].id > seen;
        if (first) {
          clearTimeout(doneTimer);
          seen = 0;
          setup(v.phase === 'pick' || v.turns > 1 ? v : blank(v));
          if (v.phase !== 'pick' && v.turns <= 1) seen = 0;
        } else if (begins) {
          shown = blank(v);
          arrange();
        }
        if (fresh(v, seen)[0]?.e === 'begin') {
          const cast = v.fighters.flatMap((f) => f.general ?? []);
          await Promise.all([fx.painter, stage.painter].map((p) => p.loaded(cast, 2500)));
          if (now !== era) continue;
        }
        for (const h of fresh(v, seen)) {
          seen = h.id;
          await show(h);
          if (now !== era) break;
        }
        if (now !== era) continue;
        shown = v;
        if (!v.open.length) flightsRest(v);
        if (v.phase === 'over' && !ended) finale(v);
      }
      if (push.status === 'over') finish(push);
      refresh();
    }
  } finally {
    busy = false;
    refresh();
  }
}

/** Nothing is being settled any more: the middle is cleared on one's own turn. */
function flightsRest(v: View) {
  if (v.ask?.kind === 'turn' && v.log.at(-1)?.e === 'draw') flights.clear();
}

const wait = (ms: number) => {
  const hasty = queue.length > 1 ? 0.3 : 1;
  return document.hidden
    ? Promise.resolve()
    : new Promise<void>((done) => window.setTimeout(done, ms * hasty));
};

function finish(push: MatchPush) {
  if (doneFor === push.matchId) return;
  doneFor = push.matchId;
  clearTimeout(doneTimer);
  doneTimer = window.setTimeout(() => bridge.done(), END_MS);
}

// ------------------------------------------------------------------------------- What happens, shown

/** Where a card lies now, to fly from there. */
function spotOf(seat: number, card: number): Point {
  const mine = seat === mySeat ? handEl.querySelector(`[data-card="${card}"]`) : null;
  if (!mine) return centre(boxOf(seat));
  const r = mine.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
}

/** Plays one thing and waits as long as the server does. */
async function show(h: Logged) {
  const v = shown;
  if (!v) return;
  const ms = paceOf(h);
  const from = 'cards' in h && 'seat' in h ? h.cards.map((c) => spotOf(h.seat, c)) : [];
  const next = () => {
    shown = apply(v, h, mySeat);
    refresh();
  };
  const id = 'seat' in h ? board.general(h.seat) : null;
  switch (h.e) {
    case 'begin':
      scenes.opening(
        board,
        v.fighters.map((f) => f.general as GeneralId),
        v.fighters.map((f, s) => `${nameOf(s)}${f.role ? ` · ${ROLE_NAMES[f.role]}` : ''}`),
        ms,
      );
      break;
    case 'turn':
      flights.clear();
      next();
      moves.begins(board, h.seat);
      if (h.seat === mySeat) {
        word('Lượt của bạn', middle(), 'yours', 1000);
        play('turn');
      }
      break;
    case 'draw':
      next();
      for (const [i] of h.cards.entries()) {
        if (h.seat !== mySeat)
          void flights.fly(-1, deckSpot(), centre(boxOf(h.seat)), {
            after: i * 80,
            from: 0.4,
            to: 0.45,
            fade: true,
          });
        window.setTimeout(() => play('deal', h.seat, 0.7), i * 80);
      }
      break;
    case 'use': {
      const as = h.as;
      next();
      throwDown(h.cards, from, as);
      if (scenes.isGrand(as)) {
        const others = v.fighters.flatMap((f, s) => (f.dead || s === h.seat ? [] : [s]));
        if (as === 'nam-man') scenes.stampede(board, h.seat, ms);
        else if (as === 'van-tien') scenes.arrowRain(board, others, ms);
        else if (as === 'dao-vien') scenes.garden(board, ms);
        else scenes.harvest(board, ms);
      } else if (as === 'quyet-dau') {
        const foe = board.general(h.targets[0] ?? -1);
        if (id && foe) scenes.duel(board, id, foe, ms);
      } else if (as === 'sat') moves.strike(board, h.seat, h.targets, h.cards);
      else moves.trick(board, h.seat, as, h.targets);
      break;
    }
    case 'answer':
      next();
      throwDown(h.cards, from, h.as);
      if (h.as === 'sat') moves.parry(board, h.seat, h.to);
      else if (h.as === 'vo-giai') moves.seal(board, h.seat, h.to);
      else if (h.as === 'dao') moves.trick(board, h.seat, 'dao', []);
      else play('play', h.seat);
      break;
    case 'skill':
      next();
      if (h.first && withScenes && id) scenes.unleash(board, id, h.skill, ms);
      else {
        moves.invoke(board, h.seat, skillOf(h.skill).name, h.targets);
        return wait(PACE.skill);
      }
      break;
    case 'judge': {
      const c = middle();
      const p = centre(boxOf(h.seat));
      const z = { x: c.x + (p.x - c.x) * 0.3, y: c.y + (p.y - c.y) * 0.18 };
      const a = h.for === 'phan-gian' ? centre(boxOf(v.turn)) : deckSpot();
      flights.judge(h.card, a, z, h.good, verdictOf(h.for, h.good), ms);
      play('judge', h.seat);
      window.setTimeout(() => {
        play(h.good ? 'good' : 'bad', h.seat);
        moves.wave(board, z, h.good ? moves.JADE : moves.RED, 90 * layout.unit, 480);
        if (h.for === 'thiem-dien') scenes.skyLight(board);
      }, ms * 0.48);
      await wait(ms);
      next();
      return;
    }
    case 'evade':
      if (h.by === 'thiem') moves.dodge(board, h.seat, h.from);
      else moves.ward(board, h.seat, h.by);
      break;
    case 'foiled':
      next();
      moves.fizzle(board, h.seat, h.as);
      break;
    case 'hurt':
      next();
      moves.wound(board, h.seat, h.from, h.n, h.by);
      break;
    case 'heal':
      next();
      moves.heal(board, h.seat, h.n);
      break;
    case 'dying':
      scenes.heartbeat(board, h.seat);
      break;
    case 'die':
      if (id) scenes.fall(board, h.seat, id, ROLE_NAMES[h.role], nameOf(h.seat), ms);
      window.setTimeout(next, 500);
      break;
    case 'toss':
      next();
      for (const [i, card] of h.cards.entries())
        void flights
          .fly(card, from[i] ?? centre(boxOf(h.seat)), middle(), {
            after: i * 40,
            from: 0.7,
            to: 0.7,
            spin: 40,
          })
          .then(() => flights.lay(card));
      if (h.by !== h.seat) moves.chop(board, h.seat);
      else play('play', h.seat, 0.6);
      break;
    case 'pass': {
      next();
      if (h.from !== h.seat && h.from !== v.turn) moves.lasso(board, h.seat, h.from);
      const a = h.from === h.seat ? middle() : centre(boxOf(h.from));
      for (const [i, card] of h.cards.entries())
        void flights.fly(card, a, centre(boxOf(h.seat)), {
          after: i * 70,
          ms: 400,
          from: 0.75,
          to: 0.5,
          fade: true,
        });
      play('deal', h.seat);
      break;
    }
    case 'equip':
      next();
      moves.equip(board, h.seat, h.card);
      break;
    case 'fate':
      next();
      moves.omen(board, h.seat, h.card);
      break;
    case 'open':
      flights.clear();
      next();
      play('deal');
      break;
    case 'pick':
      void flights.fly(h.card, middle(), centre(boxOf(h.seat)), { from: 0.9, to: 0.5, fade: true });
      next();
      play('deal', h.seat);
      break;
    case 'skip':
      next();
      moves.sleep(board, h.seat);
      break;
    case 'end':
      break;
  }
  await wait(ms);
}

/** Played cards fly to the middle and stay there. */
function throwDown(cards: readonly number[], from: readonly Point[], as: Kind) {
  for (const [i, card] of cards.entries())
    void flights
      .fly(card, from[i] ?? middle(), middle(), { after: i * 50, ms: 260, from: 0.95, as })
      .then(() => flights.lay(card, as));
}

const verdictOf = (by: Blow, good: boolean) => {
  const words: Partial<Record<Blow, [string, string]>> = {
    'lac-bat': ['Tỉnh dậy', 'Mất lượt'],
    'thiem-dien': ['Sét đi qua', 'Sét đánh!'],
    'bat-quai': ['Né được', 'Không né'],
    'cuong-liet': ['Phản đòn', 'Không ứng'],
    'phan-gian': ['Đoán đúng', 'Đoán sai'],
  };
  return words[by]?.[good ? 0 : 1] ?? '';
};

/** The Match is over: the winners over the whole window. */
function finale(v: View) {
  ended = true;
  shown = v;
  flights.stop();
  const winners = v.winners.flatMap((s) => v.fighters[s]?.general ?? []);
  scenes.triumph(board, winners, mySeat < 0 || v.winners.includes(mySeat));
  resultEl.replaceChildren(...resultSheet(v, mySeat, nameOf));
  resultEl.classList.toggle('lost', mySeat >= 0 && !v.winners.includes(mySeat));
}

// -------------------------------------------------------------------------------- What the player does

const canAct = () =>
  !!shown && !busy && !sending && mySeat >= 0 && status === 'playing' && latest === shown;
const question = () => (canAct() && shown ? asked(shown, mySeat) : null);

/** Sends a move; a refusal shows, unless the Hub explains it itself. */
async function send(event: string, payload: object) {
  if (sending) return;
  const now = era;
  sending = true;
  about = -1;
  clearTimeout(passTimer);
  refresh();
  try {
    await (offline ? offline.send(event, payload) : bridge.send(event, payload));
  } catch (error) {
    const code = error instanceof BridgeError ? error.code : String((error as Error).message);
    if (code === BRIDGE_RESET || now !== era) return;
    if (code && code !== BRIDGE_UNAVAILABLE) say(code);
    sending = false;
    choosing = -1;
    refresh();
  }
}

/** Sends what is chosen, if it is complete. */
function commit() {
  const move = shown && question() ? moveOf(shown, mySeat, choice) : null;
  if (!move) return;
  play('select');
  void send(move.event, move.payload);
}

function tapHand(card: number) {
  const v = shown;
  if (!v) return;
  const ask = question();
  if (!ask || !usable(v, mySeat, choice).has(card)) return;
  // A second tap on a card that needs nobody plays it.
  if (
    ask.kind === 'turn' &&
    !choice.tool &&
    choice.cards.includes(card) &&
    moveOf(v, mySeat, choice)
  )
    return commit();
  choice = tapCard(v, mySeat, choice, card);
  play('select');
  refresh();
}

function tapSeat(seat: number) {
  const v = shown;
  if (!v || v.phase === 'pick') return;
  const { list, max } = question() ? aimNow(v, mySeat, choice) : { list: [] as number[], max: 0 };
  if (list.includes(seat)) {
    choice = tapTarget(v, mySeat, choice, seat);
    if (max === 1 && choice.targets.length === 1) return commit();
    play('select');
  } else about = about === seat ? -1 : seat;
  refresh();
}

interface Action {
  label: string;
  look: string;
  off?: boolean;
  run: () => void;
}

function actions(v: View): Action[] {
  const ask = question();
  if (!ask) return [];
  const move = moveOf(v, mySeat, choice);
  const no = (label = 'Bỏ qua'): Action => ({
    label,
    look: 'quiet',
    run: () => void send('answer', {}),
  });
  const yes = (label: string): Action => ({ label, look: 'main', off: !move, run: commit });
  switch (ask.kind) {
    case 'turn': {
      const out: Action[] = toolsOf(v, mySeat).map((tool) => ({
        label: tool === 'xa-mau' ? 'Xà Mâu' : skillOf(tool).name,
        look: `skill ${choice.tool === tool ? 'on' : ''}`,
        run: () => {
          choice = choice.tool === tool ? nothing() : { ...nothing(), tool };
          play('select');
          refresh();
        },
      }));
      const forms = formsNow(v, mySeat, choice);
      if (forms.length > 1)
        for (const as of forms)
          out.push({
            label: shortName(as),
            look: `form ${choice.as === as ? 'on' : ''}`,
            run: () => {
              choice = { ...choice, as, targets: [] };
              play('select');
              refresh();
            },
          });
      const { max, min } = aimNow(v, mySeat, choice);
      const held = choice.cards.length > 0 || !!choice.tool;
      if (held && (max !== 1 || min === 0)) out.push(yes(choice.tool ? 'Tung chiêu' : 'Dùng'));
      if (held)
        out.push({
          label: 'Thôi',
          look: 'quiet',
          run: () => {
            choice = nothing();
            refresh();
          },
        });
      else out.push({ label: 'Hết lượt', look: 'quiet end', run: () => void send('end', {}) });
      return out;
    }
    case 'discard':
      return [yes(`Bỏ ${ask.n} lá`)];
    case 'need':
      return helpless(v, mySeat)
        ? [no('Chịu đòn')]
        : [no('Chịu đòn'), yes(`Ra ${infoOf(ask.need).name}`)];
    case 'chase':
      return [no(), yes('Đuổi theo')];
    case 'shield': {
      const all: Action = {
        label: 'Bỏ qua cả lá',
        look: 'quiet',
        run: () => void send('answer', { all: true }),
      };
      return [
        ...(SWEEPING.includes(ask.as) ? [all] : []),
        no(),
        yes(ask.negated ? 'Phá lại' : 'Chặn'),
      ];
    }
    case 'save':
      return [no(), yes('Cứu')];
    case 'revenge':
      return [
        no(),
        { label: 'Cương Liệt', look: 'main', run: () => void send('answer', { yes: true }) },
      ];
    default:
      return [];
  }
}

// ------------------------------------------------------------------------------------ The whole screen

function arrange() {
  layout = layoutOf(window.innerWidth, window.innerHeight);
  const root = document.documentElement.style;
  root.setProperty('--u', String(layout.unit));
  root.setProperty('--card', `${layout.card.w}px`);
  document.body.classList.toggle('tall', layout.tall);
  flights.card = layout.card.w;
  seatsView.arrange(layout, sideOf);
  setBox(handEl, layout.hand);
  setBox(actionsEl, layout.actions);
  setBox(promptEl, layout.prompt);
  setBox(infoEl, layout.info);
  setBox(playedEl, layout.middle);
  setBox(openEl, layout.middle);
  refresh();
}

function refresh() {
  const v = shown;
  if (!v) return;
  const ask = question();
  if (ask && choosing !== v.asks) {
    choosing = v.asks;
    choice = ready(v, mySeat);
    passLater(v);
  }
  if (!ask && !sending) choice = nothing();
  const picking = v.phase === 'pick';
  document.body.classList.toggle('picking', picking);
  tableEl.classList.toggle('mine', ask?.kind === 'turn');
  paintPick(v);
  if (!picking)
    for (const [seat, f] of v.fighters.entries()) {
      stage.put(seat, boxOf(seat));
      stage.set(seat, f.general, {
        dying: f.hp <= 0 && !f.dead,
        dead: f.dead,
        turn: v.turn === seat,
      });
    }
  const aimed = ask ? aimNow(v, mySeat, choice) : { list: [], max: 0 };
  const waited = busy || picking ? [] : (v.ask?.seats ?? []);
  seatsView.paint(v, {
    nameOf,
    targets: aimed.max ? aimed.list : [],
    picked: choice.targets,
    asked: waited,
    friend: (seat) => seat !== mySeat && allies(v, seat, mySeat),
  });
  const running = status === 'playing' ? Math.max(0, deadline - performance.now()) : 0;
  const key = `${waited.join()} ${v.asks} ${running > 0}`;
  if (key !== clockKey) {
    clockKey = key;
    seatsView.clock(running > 0 ? waited : [], running, Math.max(total, running));
  }
  paintHand(v);
  paintInfo(v);
  paintOpen(v);
  paintActions(v);
  paintSheets(v);
  const dying = v.fighters.findIndex((f) => f.hp <= 0 && !f.dead && f.general);
  dangerEl.classList.toggle('on', dying >= 0 && v.phase === 'play');
}
let clockKey = '';

/** A question that can only be let go by answers itself, after a moment that gives nothing away. */
function passLater(v: View) {
  clearTimeout(passTimer);
  if (!hurry || !helpless(v, mySeat)) return;
  passTimer = window.setTimeout(
    () => {
      if (question() && shown === v) void send('answer', {});
    },
    900 + Math.random() * 900,
  );
}

function paintPick(v: View) {
  const f = v.fighters[mySeat];
  pickEl.hidden = v.phase !== 'pick';
  if (pickEl.hidden) return fill(pickEl, '', () => []);
  const offer = f?.general ? [f.general] : (f?.offer ?? []);
  const key = `${offer.join()} ${f?.general} ${layout.tall}`;
  if (pickEl.dataset.key !== key) {
    fill(pickEl, key, () =>
      pickSheet(offer, f?.role ? ROLE_NAMES[f.role] : '', (id) => {
        if (sending || f?.general) return;
        play('scene', -1, 0.6);
        void send('choose', { general: id });
      }),
    );
    pickEl.classList.toggle('chosen', !!f?.general);
    if (f?.general) (pickEl.querySelector('header b') as HTMLElement).textContent = 'Chờ mọi người';
    const clock = document.createElement('i');
    clock.className = 'time';
    pickEl.firstElementChild?.append(clock);
    const left = Math.max(1, deadline - performance.now());
    clock.animate([{ transform: `scaleX(${left / total})` }, { transform: 'scaleX(0)' }], {
      duration: left,
      fill: 'forwards',
    });
  }
  for (let i = 0; i < SEATS; i++) {
    const slot = pickEl.querySelectorAll('.window')[i];
    const r = slot?.getBoundingClientRect();
    if (r) stage.put(i, { x: r.x, y: r.y, w: r.width, h: r.height });
    stage.set(i, slot ? (offer[i] ?? null) : null, { turn: true });
  }
}

const handCards = new Map<number, HTMLElement>();
function paintHand(v: View) {
  const f = v.fighters[mySeat];
  const cards = v.phase === 'pick' || !f || f.dead ? [] : f.hand.filter((c) => c >= 0);
  handEl.hidden = !cards.length;
  for (const [card, el] of handCards)
    if (!cards.includes(card)) {
      el.remove();
      handCards.delete(card);
    }
  const can = question() && v ? usable(v, mySeat, choice) : new Set<number>();
  const live = !!question();
  const { x, step } = spread(cards.length, layout.hand, layout.card.w);
  for (const [i, card] of cards.entries()) {
    let el = handCards.get(card);
    const place = { x: x + i * step - layout.hand.x, y: 0 };
    if (!el) {
      el = cardEl(card);
      el.addEventListener('click', () => tapHand(card));
      handCards.set(card, el);
      handEl.append(el);
      const d = deckSpot();
      if (!document.hidden && busy)
        el.animate(
          [
            {
              transform: `translate(${d.x - layout.hand.x}px, ${d.y - layout.hand.y}px) scale(0.4) rotateY(180deg)`,
            },
            {},
          ],
          {
            duration: 420,
            easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)',
            delay: (i % 4) * 80,
            fill: 'backwards',
          },
        );
    }
    const up = choice.cards.includes(card);
    const held = choice.tool ? null : choice.as;
    el.style.zIndex = String(i);
    el.style.transform = `translate(${place.x}px, ${up ? -14 * layout.unit : 0}px)`;
    el.classList.toggle('up', up);
    el.classList.toggle('off', live && !can.has(card) && !up);
    el.classList.toggle('can', live && can.has(card));
    const tag = up && held && held !== faceOf(card).kind ? `Làm ${shortName(held)}` : '';
    let em = el.querySelector('em');
    if (tag && !em) {
      em = document.createElement('em');
      el.append(em);
    }
    if (em) em.textContent = tag;
    if (em && !tag) em.remove();
  }
}

function paintInfo(v: View) {
  infoEl.hidden = v.phase === 'pick';
  byId('deck').textContent = String(v.deck);
  const role = v.fighters[mySeat]?.role;
  byId('mission').textContent = role ? MISSIONS[role] : '';
  infoEl.dataset.role = role ?? '';
}

/** Ngũ Cốc's cards, face up in the middle for everyone. */
function paintOpen(v: View) {
  const mine = question()?.kind === 'harvest';
  openEl.hidden = !v.open.length;
  openEl.classList.toggle('mine', mine);
  fill(openEl, v.open.join(), () =>
    v.open.map((card) => {
      const el = cardEl(card);
      el.addEventListener('click', () => {
        if (question()?.kind === 'harvest') void send('answer', { card });
      });
      return el;
    }),
  );
}

function paintActions(v: View) {
  const list = actions(v);
  const key = list.map((a) => `${a.label}/${a.look}/${a.off}`).join() + v.asks;
  fill(actionsEl, key, () => list.map((a) => button(a.label, a.look, a.run, a.off)));
  const text = busy || v.phase !== 'play' ? '' : promptOf(v, mySeat, choice, nameOf);
  promptEl.textContent = text;
  promptEl.classList.toggle('mine', !!question());
}

function paintSheets(v: View) {
  const ask = question();
  const nodes = ask && shown ? `${ask.kind} ${v.asks}` : '';
  if (askEl.dataset.key !== nodes) {
    const made = ask ? askSheet(v, mySeat, ask, nameOf, (e, p) => void send(e, p)) : null;
    fill(askEl, nodes, () => made ?? []);
    askEl.hidden = !made;
  }
  const open = about >= 0 && v.phase === 'play' && askEl.hidden;
  aboutEl.hidden = !open;
  fill(aboutEl, open ? `${about} ${JSON.stringify(v.fighters[about]?.gear)}` : '', () =>
    open ? aboutSheet(v, about, nameOf(about), closeAbout) : [],
  );
  resultEl.hidden = !ended;
}
const closeAbout = () => {
  about = -1;
  refresh();
};
aboutEl.addEventListener('click', (event) => {
  if (event.target === aboutEl) closeAbout();
});

let lastTick = 0;
/** The last five seconds of one's own time are heard. */
window.setInterval(() => {
  const left = Math.ceil((deadline - performance.now()) / 1000);
  if (question() && left > 0 && left <= 5 && left !== lastTick) play('tick');
  lastTick = left;
}, 200);

let toastTimer = 0;
function say(message: string) {
  toastEl.textContent = message;
  toastEl.classList.add('shown');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('shown'), TOAST_MS);
}

const query = new URLSearchParams(location.search);
if (query.has('splash')) {
  const { splash } = await import('./splash.js');
  void splash(fx.painter);
} else {
  window.addEventListener('resize', arrange);
  arrange();
  if (query.has('demo')) {
    fx.low = query.has('low');
    stage.setLow(fx.low);
    document.body.classList.toggle('low', fx.low);
    const { demo } = await import('./demo.js');
    offline = demo(query, receive);
    seats = offline.seats;
    me = seats[0]?.id ?? '';
  } else bridge.ready();
}

/** For browser tests: what is on screen, and the overlays on their own. */
(window as unknown as { tamQuocSat: object }).tamQuocSat = {
  view: () => shown,
  asked: question,
  board,
  moves,
  scenes,
  general: (id: GeneralId) => generalOf(id).name,
};

const myPlay = () => question()?.kind === 'turn';
createGuide({
  id: 'tam-quoc-sat',
  steps: [
    {
      text: 'Chọn một võ tướng.',
      at: '#pick .offer',
      when: () => shown?.phase === 'pick',
      done: () => !!shown?.fighters[mySeat]?.general,
    },
    {
      text: 'Đây là mục tiêu của bạn trong ván này.',
      at: '#mission',
      when: myPlay,
    },
    {
      text: 'Tới lượt bạn. Chạm một lá đang sáng để dùng.',
      at: '#hand .card.can',
      when: () => myPlay() && !choice.cards.length && about < 0,
      change: () => choice.cards.length || sending,
    },
    {
      text: 'Chạm người muốn đánh.',
      at: '.seat.target',
      when: myPlay,
      done: () => sending || !choice.cards.length,
    },
    {
      text: 'Hết bài muốn đánh thì bấm Hết lượt.',
      at: '#actions .end',
      when: myPlay,
      next: 'Đã hiểu',
      change: () => sending,
    },
    {
      text: 'Có người đánh bạn. Ra lá đỡ đòn, không thì mất máu.',
      at: ['#actions', '#hand'],
      when: () => question()?.kind === 'need',
      change: () => sending,
    },
  ],
});
