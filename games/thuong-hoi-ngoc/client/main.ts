/**
 * Thương Hội Ngọc's client: a page of HTML and SVG. Each push brings the new view and the deed that
 * led to it; the page shows the view at once and `play` flies what moved over it, one push after
 * another. On their turn the player picks gems from the bank, or taps a jewel to buy it or put it
 * aside; what is over ten gems is marked in their own shop before the move is sent.
 */
import {
  BRIDGE_RESET,
  BRIDGE_UNAVAILABLE,
  BridgeError,
  type BridgeSeat,
  type BridgeSettings,
  createGameBridge,
  createGuide,
  hubCorner,
} from '@xomdao/bridge';
import {
  cardName,
  cardOf,
  GEM_NAMES,
  GEMS,
  type Gems,
  GOLD,
  guestOf,
  KINDS,
  TIER_NAMES,
} from '../server/game/cards.js';
import { MOST_GEMS, MOST_HELD, type Shop, type View } from '../server/game/model.js';
import {
  lacks,
  type Move,
  noGems,
  ownedOf,
  priceOf,
  problem,
  stuck,
  sum,
  withGold,
} from '../server/game/rules.js';
import { gemSvg, installArt, jewelSvg, pip } from './art.js';
import type { Demo } from './demo.js';
import { type Layout, layoutOf } from './layout.js';
import {
  dealt,
  deedText,
  guestText,
  standings,
  tapBack,
  tapPile,
  tooMany,
  total,
} from './present.js';
import { Sounds } from './sound.js';

const TOAST_MS = 2200;
const END_MS = 6000;
const PLACES = ['Nhất', 'Nhì', 'Ba', 'Tư'];

interface MatchPush {
  matchId: string;
  status: 'loading' | 'playing' | 'over';
  view?: View;
}

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const panelsEl = byId('panels');
const marketEl = byId('market');
const bankEl = byId('bank');
const guestsEl = byId('guests');
const mineEl = byId('mine');
const heldEl = byId('held');
const actEl = byId('act');
const statusEl = byId('status');
const buttonsEl = byId('buttons');
const sheetEl = byId('sheet');
const resultEl = byId('result');
const airEl = byId('air');
const bannerEl = byId('banner');
const toastEl = byId('toast');

const sounds = new Sounds();
let me = '';
let mySeat = -1;
let seats: BridgeSeat[] = [];
let matchId: string | null = null;
let status: MatchPush['status'] = 'loading';
let shown: View | null = null;
let busy = false;
/** The turn the player has just played, until the server's view of what came of it is shown. */
let sent = -1;
let low = false;
/** Gems picked from the bank, the jewel looked at, and the one about to be put aside. */
let picked: Gems = noGems();
let looking = -1;
let holding = -1;
/** The player's own gems that will go back. */
let back: Gems = noGems();
let deadline = 0;
let ticked = -1;
let doneFor: string | null = null;
let doneTimer = 0;
let offline: Demo | null = null;
/** Goes up with each `init`, so what was being played before it stops. */
let era = 0;
const queue: MatchPush[] = [];

const nameOf = (seat: number) =>
  seat === mySeat ? 'Bạn' : (seats[seat]?.name ?? `Ghế ${seat + 1}`);
const safe = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const myShop = () => shown?.shops[mySeat] ?? null;
const myTurn = () =>
  !!shown &&
  status === 'playing' &&
  shown.phase === 'play' &&
  shown.turn === mySeat &&
  sent !== shown.step;

/** Writes `html` into `el` unless it is there already. */
const written = new WeakMap<Element, string>();
function write(el: Element, html: string) {
  if (written.get(el) === html) return false;
  written.set(el, html);
  el.innerHTML = html;
  return true;
}

// ------------------------------------------------------------------------------------- The Hub

const applySettings = (settings: BridgeSettings) => {
  sounds.apply(settings);
  low = settings.graphics === 'low';
  document.body.classList.toggle('low', low);
};

const receive = (push: MatchPush) => {
  if (push.view && push.view.step !== (queue.at(-1)?.view ?? shown)?.step)
    deadline = performance.now() + push.view.seconds * 1000;
  queue.push(push);
  void pump();
};

const bridge = createGameBridge({
  onInit(init) {
    applySettings(init.settings);
    era++;
    me = init.player.id;
    seats = init.room.seats;
    mySeat = seats.findIndex((s) => s.id === me);
    matchId = null;
    queue.length = 0;
    sent = -1;
    airEl.replaceChildren();
    clearTimeout(doneTimer);
    resultEl.hidden = true;
    shown = (init.match as View | null) ?? null;
    status = shown ? (shown.phase === 'over' ? 'over' : 'playing') : 'loading';
    if (shown) deadline = performance.now() + shown.seconds * 1000;
    clearChoice();
    place();
    if (shown?.phase === 'over') showResult(shown);
    document.body.setAttribute('data-ready', '');
  },
  onMessage(event, data) {
    if (event === 'match:state') receive(data as MatchPush);
  },
  onSettings: applySettings,
  onVisibility(hidden) {
    sounds.setHidden(hidden);
  },
});

async function pump() {
  if (busy) return;
  busy = true;
  try {
    while (queue.length) {
      const push = queue.shift() as MatchPush;
      const v = push.view;
      const now = era;
      const fresh = push.matchId !== matchId;
      status = push.status;
      if (v) {
        const before = fresh ? null : shown;
        matchId = push.matchId;
        if (fresh) {
          resultEl.hidden = true;
          clearTimeout(doneTimer);
        }
        const mine = v.turn === mySeat && v.phase === 'play';
        if (fresh) sent = -1;
        if (before && before.step !== v.step) {
          if (before.turn === mySeat) clearChoice();
          await play(before, v);
        } else {
          shown = v;
          if (fresh) {
            clearChoice();
            place();
            opening();
          }
        }
        if (now !== era) continue;
        if (mine && (fresh || before?.step !== v.step)) sounds.play('turn', { gain: 0.7 });
        refresh();
        if (v.last && before && !before.last && v.phase === 'play') banner('Vòng cuối!', 1500);
        if (v.phase === 'over' && resultEl.hidden) {
          await wait(500);
          if (now === era) showResult(v);
        }
      }
      if (push.status === 'over') finish(push);
      refresh();
    }
  } finally {
    busy = false;
    refresh();
  }
}

const wait = (ms: number) =>
  document.hidden
    ? Promise.resolve()
    : new Promise<void>((done) => window.setTimeout(done, queue.length > 1 ? ms * 0.3 : ms));

function finish(push: MatchPush) {
  if (doneFor === push.matchId) return;
  doneFor = push.matchId;
  clearTimeout(doneTimer);
  doneTimer = window.setTimeout(() => bridge.done(), END_MS);
}

async function send(move: Move) {
  if (!shown || !myTurn()) return;
  const wrong = problem(shown, move);
  if (wrong) {
    toast(wrong);
    return;
  }
  sent = shown.step;
  looking = -1;
  refresh();
  try {
    if (offline) await offline.send(move.event, move.payload);
    else await bridge.send(move.event, move.payload);
  } catch (error) {
    const said = error instanceof BridgeError ? error.message : String((error as Error).message);
    if (said !== BRIDGE_RESET && said !== BRIDGE_UNAVAILABLE) toast(said);
    sent = -1;
    refresh();
  }
}

// ------------------------------------------------------------------------------------- The page

let layout: Layout | null = null;

const setBox = (el: HTMLElement, b: { x: number; y: number; w: number; h: number }) => {
  el.style.cssText = `left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px`;
  el.hidden = b.w <= 0;
};

/** The seats shown as panels, in turn order after the player. */
const others = (v: View) =>
  v.shops.map((_, i) => (Math.max(mySeat, 0) + i) % v.shops.length).filter((s) => s !== mySeat);

/** Lays the page out for the window and draws everything. */
function place() {
  if (!shown) return;
  const v = shown;
  const l = layoutOf(
    window.innerWidth,
    window.innerHeight,
    others(v).length,
    hubCorner(),
    mySeat < 0,
  );
  layout = l;
  const root = document.documentElement.style;
  root.setProperty('--u', `${l.unit}px`);
  root.setProperty('--card-w', `${l.market.card.w}px`);
  root.setProperty('--card-h', `${l.market.card.h}px`);
  root.setProperty('--c', `${Math.min(l.market.card.h, l.market.card.w * 1.05) / 100}px`);
  root.setProperty('--deck', `${l.market.deck}px`);
  root.setProperty('--gap', `${l.market.gap}px`);
  document.body.classList.toggle('tall', l.tall);
  document.body.classList.toggle('watching', mySeat < 0);
  setBox(marketEl, l.market);
  setBox(bankEl, l.bank);
  setBox(guestsEl, l.guests);
  setBox(mineEl, l.mine);
  setBox(heldEl, l.held);
  setBox(actEl, l.act);
  const all = others(v);
  while (panelsEl.children.length > all.length) panelsEl.lastChild?.remove();
  while (panelsEl.children.length < all.length) {
    const el = document.createElement('div');
    el.className = 'panel';
    panelsEl.append(el);
  }
  for (const [i, s] of all.entries()) {
    const el = panelsEl.children[i] as HTMLElement;
    el.dataset.seat = String(s);
    const box = l.panels[i];
    if (!box) continue;
    setBox(el, box);
    // Four shops above each other leave each less room than its content takes.
    el.style.setProperty('--u', `${Math.min(l.unit, box.h / 93)}px`);
  }
  refresh();
}

function avatar(seat: number) {
  const s = seats[seat];
  const picture = s?.bot ? 'bot' : s?.avatar;
  const initial = safe((s?.name[0] ?? '?').toUpperCase());
  const img = picture
    ? `<img src="/avatars/${encodeURIComponent(picture)}.webp" alt="" onerror="this.remove()">`
    : '';
  return `<span class="avatar">${initial}${img}</span>`;
}

const costHtml = (cost: Gems, look: (g: number) => string = () => '') =>
  GEMS.filter((g) => cost[g])
    .map((g) => pip(g, cost[g] as number, look(g)))
    .join('');

function cardHtml(id: number, shop: Shop | null) {
  const card = cardOf(id);
  const lack = shop ? lacks(shop, card) : null;
  const points = card.points ? `<b class="points">${card.points}</b>` : '';
  return `${points}<span class="bonus">${gemSvg(card.gem)}</span><span class="art">${jewelSvg(card.kind, card.gem)}</span><span class="cost">${costHtml(card.cost, (g) => (lack && !lack[g] ? 'has' : ''))}</span>`;
}

const cardLabel = (id: number) => {
  const card = cardOf(id);
  const cost = GEMS.filter((g) => card.cost[g]).map((g) => `${card.cost[g]} ${GEM_NAMES[g]}`);
  return `${cardName(card)}, ${card.points} điểm, giá ${cost.join(', ')}`;
};

/** Draws all that `shown` and the player's choice say. */
function refresh() {
  const v = shown;
  document.body.classList.toggle('ready', !!v);
  if (!v || !layout) return;
  const shop = myShop();
  drawMarket(v, shop);
  drawBank(v);
  drawGuests(v, shop);
  for (const el of panelsEl.children) drawPanel(el as HTMLElement, v);
  if (shop) {
    drawMine(v, shop);
    drawHeld(shop);
  }
  drawAct(v, shop);
  drawSheet(v, shop);
}

function drawMarket(v: View, shop: Shop | null) {
  if (!marketEl.children.length)
    marketEl.innerHTML = [2, 1, 0]
      .map(
        (tier) =>
          `<div class="row" data-tier="${tier}"><div class="deck t${tier}"></div>${'<button type="button" class="card"></button>'.repeat(4)}</div>`,
      )
      .join('');
  for (const rowEl of marketEl.children as HTMLCollectionOf<HTMLElement>) {
    const tier = Number(rowEl.dataset.tier);
    const deck = rowEl.children[0] as HTMLElement;
    write(deck, `<i>${'<s></s>'.repeat(tier + 1)}</i><b>${v.decks[tier]}</b>`);
    deck.title = TIER_NAMES[tier] as string;
    deck.classList.toggle('empty', !v.decks[tier]);
    for (const [i, id] of (v.market[tier] ?? []).entries()) {
      const el = rowEl.children[i + 1] as HTMLButtonElement;
      drawCard(el, id, shop);
    }
  }
}

function drawCard(el: HTMLButtonElement, id: number | null, shop: Shop | null) {
  el.disabled = id === null;
  if (id === null) {
    el.className = 'card none';
    el.dataset.card = '';
    write(el, '');
    return;
  }
  const card = cardOf(id);
  const can = !!shop && !priceOf(shop, card).short;
  el.className = `card g${card.gem} t${card.tier}${can ? ' can' : ''}${looking === id ? ' on' : ''}`;
  el.dataset.card = String(id);
  el.setAttribute('aria-label', cardLabel(id));
  write(el, cardHtml(id, can ? null : shop));
}

function drawBank(v: View) {
  if (!bankEl.children.length)
    bankEl.innerHTML = [0, 1, 2, 3, 4, 5]
      .map((g) => `<button type="button" class="pile" data-gem="${g}"></button>`)
      .join('');
  const can = myTurn() && holding < 0;
  for (const [g, el] of [...bankEl.children].entries()) {
    const n = (v.bank[g] ?? 0) - (picked[g] ?? 0);
    const took = picked[g] ?? 0;
    write(
      el,
      `<span class="stack">${gemSvg(g)}</span><b>${n}</b>${took ? `<em>+${took}</em>` : ''}`,
    );
    el.className = `pile g${g}${took ? ' on' : ''}${n + took ? '' : ' empty'}${can && g !== GOLD ? ' live' : ''}`;
    el.setAttribute('aria-label', `${GEM_NAMES[g] ?? 'Vàng'}: còn ${n}`);
  }
}

function drawGuests(v: View, shop: Shop | null) {
  const owned = shop && ownedOf(shop);
  write(
    guestsEl,
    v.guests
      .map((id) => {
        const { name, points, gems, tier } = guestOf(id);
        const needs = gems
          ? GEMS.filter((g) => gems[g])
              .map((g) => {
                const has = (owned?.[g] ?? 0) >= (gems[g] ?? 0) ? 'has' : '';
                return `<i class="need g${g} ${has}">${gemSvg(g)}${gems[g]}</i>`;
              })
              .join('')
          : tier
            ? `<i class="need tier">${tier.count} ${TIER_NAMES[tier.tier]?.toLowerCase()}</i>`
            : '';
        return `<div class="guest" data-guest="${id}"><span>${name}</span><b>${points}</b><p>${needs}</p></div>`;
      })
      .join(''),
  );
}

const gemsHtml = (shop: Shop) => {
  const owned = ownedOf(shop);
  return `${GEMS.map(
    (g) =>
      `<span class="col g${g}" data-gem="${g}"><i class="own ${owned[g] ? '' : 'zero'}">${owned[g]}</i><i class="hand ${shop.gems[g] ? '' : 'zero'}">${pip(g, shop.gems[g] ?? 0)}</i></span>`,
  ).join(
    '',
  )}<span class="col g5" data-gem="5"><i class="hand ${shop.gems[GOLD] ? '' : 'zero'}">${pip(GOLD, shop.gems[GOLD] ?? 0)}</i></span>`;
};

function drawPanel(el: HTMLElement, v: View) {
  const seat = Number(el.dataset.seat);
  const shop = v.shops[seat];
  if (!shop) return;
  const turn = v.phase === 'play' && v.turn === seat;
  const doing = turn
    ? 'Đang chọn…'
    : v.deed?.seat === seat
      ? deedText(v.deed)
      : (deeds[seat] ?? '');
  const held = shop.held
    .map((id) => {
      const card = cardOf(id);
      return `<i class="mini g${card.gem}" data-look="${id}">${jewelSvg(card.kind, card.gem)}</i>`;
    })
    .join('');
  write(
    el,
    `<header>${avatar(seat)}<span class="who"><b>${safe(nameOf(seat))}</b><small>${doing}</small></span><strong>${shop.points}</strong></header><div class="gems">${gemsHtml(shop)}</div><footer>${held}</footer>`,
  );
  el.classList.toggle('turn', turn);
}

/** What each seat did last. */
const deeds: Record<number, string> = {};

function drawMine(v: View, shop: Shop) {
  const owned = ownedOf(shop);
  const giving = needBack() > 0;
  const col = (g: number) => {
    const gone = back[g] ?? 0;
    const more = (picked[g] ?? 0) + (holding >= 0 && g === GOLD && (v.bank[GOLD] ?? 0) > 0 ? 1 : 0);
    const n = (shop.gems[g] ?? 0) + more - gone;
    return `<button type="button" class="col g${g}${gone ? ' giving' : ''}" data-gem="${g}" aria-label="${GEM_NAMES[g] ?? 'Vàng'}: ${n} viên">${
      g === GOLD ? '' : `<i class="own ${owned[g] ? '' : 'zero'}">${owned[g]}</i>`
    }<i class="hand ${n ? '' : 'zero'}">${pip(g, n)}</i>${gone ? `<em>−${gone}</em>` : ''}</button>`;
  };
  write(
    mineEl,
    `<div class="me"><strong>${shop.points}</strong><small>${sum(shop.gems)}/${MOST_GEMS} ngọc</small></div>${[...GEMS, GOLD].map(col).join('')}`,
  );
  mineEl.classList.toggle('turn', v.phase === 'play' && v.turn === mySeat);
  mineEl.classList.toggle('give', giving);
}

function drawHeld(shop: Shop) {
  while (heldEl.children.length < MOST_HELD) {
    const el = document.createElement('button');
    el.type = 'button';
    heldEl.append(el);
  }
  for (const [i, el] of [...heldEl.children].entries())
    drawCard(el as HTMLButtonElement, shop.held[i] ?? null, shop);
}

/** The gems the player would have after the move being put together. */
function wouldHave(): Gems {
  const shop = myShop();
  if (!shop || !shown) return noGems();
  return holding >= 0 ? withGold(shown, shop.gems) : total(shop.gems, picked);
}
/** How many gems still have to be marked to go back. */
const needBack = () => (holding >= 0 || sum(picked) ? tooMany(wouldHave()) : 0);

const button = (act: string, label: string, look = '', off = false) =>
  `<button type="button" data-act="${act}" class="${look}"${off ? ' disabled' : ''}>${label}</button>`;

function drawAct(v: View, shop: Shop | null) {
  const turn = v.phase === 'play' ? v.turn : -1;
  const mine = myTurn() && !!shop;
  let text = '';
  let html = '';
  if (v.phase === 'over') text = 'Hết ván';
  else if (!shop || turn !== mySeat) text = `Lượt của ${nameOf(turn)}`;
  else {
    const over = needBack();
    const left = over - sum(back);
    if (over && left > 0) text = `Trả lại ${left} viên`;
    else if (holding >= 0) text = `Giữ ${KINDS[cardOf(holding).kind]?.name.toLowerCase()}`;
    else text = 'Lượt của bạn';
    if (mine && stuck(v)) html = button('pass', 'Bỏ lượt', 'main');
    else if (mine && holding >= 0)
      html = button('clear', '✕', 'x') + button('hold', 'Giữ chỗ', 'main', left > 0);
    else if (sum(picked))
      html =
        button('clear', '✕', 'x') +
        button('take', `Lấy ${sum(picked)} viên`, 'main', !mine || left > 0);
  }
  if (v.last && v.phase === 'play') text = `Vòng cuối · ${text}`;
  write(statusEl, `<span>${safe(text)}</span>${v.phase === 'play' ? '<b id="clock"></b>' : ''}`);
  write(buttonsEl, html);
  actEl.classList.toggle('turn', mine);
  tickClock();
}

/** The jewel looked at, large, with what can be done with it. */
function drawSheet(v: View, shop: Shop | null) {
  const there =
    looking >= 0 && [...v.market.flat(), ...v.shops.flatMap((s) => s.held)].includes(looking);
  if (!there) looking = -1;
  sheetEl.hidden = !there;
  if (!there) return;
  const card = cardOf(looking);
  const mine = !!shop?.held.includes(looking);
  const sale = v.market.flat().includes(looking);
  const { pay, short } = shop ? priceOf(shop, card) : { pay: noGems(), short: 1 };
  const lack = shop ? lacks(shop, card) : noGems();
  let left = shop?.gems[GOLD] ?? 0;
  const missing = GEMS.map((g) => {
    const covered = Math.min(left, lack[g] ?? 0);
    left -= covered;
    return (lack[g] ?? 0) - covered;
  });
  const paying = [...GEMS, GOLD].filter((g) => pay[g]);
  const line = !shop
    ? ''
    : short
      ? `<p class="line">Còn thiếu ${GEMS.filter((g) => missing[g])
          .map((g) => pip(g, missing[g] as number))
          .join('')}</p>`
      : `<p class="line">Trả ${paying.length ? paying.map((g) => pip(g, pay[g] as number)).join('') : 'không mất viên nào'}</p>`;
  const can = myTurn();
  const buttons =
    shop && (sale || mine)
      ? `${sale ? button('aside', `Giữ chỗ${v.bank[GOLD] ? pip(GOLD, '+1') : ''}`, '', !can || shop.held.length >= MOST_HELD) : ''}${button('buy', 'Mua', 'main', !can || short > 0)}`
      : '';
  write(
    sheetEl,
    `<div class="big card g${card.gem} t${card.tier}">${cardHtml(looking, null)}</div><div class="info"><h2>${cardName(card)}</h2>${line}<div class="do">${buttons}</div></div><button type="button" data-act="close" class="close" aria-label="Đóng">✕</button>`,
  );
}

function clearChoice() {
  picked = noGems();
  back = noGems();
  holding = -1;
}

let toastTimer = 0;
function toast(text: string) {
  toastEl.textContent = text;
  toastEl.classList.add('shown');
  sounds.play('refused', { gain: 0.6 });
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('shown'), TOAST_MS);
}

let bannerTimer = 0;
function banner(html: string, ms: number) {
  bannerEl.innerHTML = html;
  bannerEl.classList.remove('shown');
  void bannerEl.offsetWidth;
  bannerEl.classList.add('shown');
  clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => bannerEl.classList.remove('shown'), ms);
}

function tickClock() {
  const clock = document.getElementById('clock');
  if (!clock || !shown || shown.phase !== 'play') return;
  const left = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
  if (clock.textContent !== String(left)) clock.textContent = String(left);
  clock.classList.toggle('late', left <= 10);
  if (left <= 5 && left > 0 && left !== ticked && shown.turn === mySeat) sounds.play('tick');
  ticked = left;
}
window.setInterval(tickClock, 250);

// ------------------------------------------------------------------------------- What happens, shown

interface Spot {
  x: number;
  y: number;
  w: number;
}
const spotOf = (el: Element | null): Spot => {
  const r = el?.getBoundingClientRect();
  return r
    ? { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width }
    : { x: window.innerWidth / 2, y: window.innerHeight / 2, w: 40 };
};
const pile = (g: number) => spotOf(bankEl.children[g]?.querySelector('.gem') ?? null);
const shopEl = (seat: number) =>
  seat === mySeat ? mineEl : panelsEl.querySelector(`[data-seat="${seat}"]`);
const purse = (seat: number, g: number) =>
  spotOf(shopEl(seat)?.querySelector(`[data-gem="${g}"] .gem`) ?? shopEl(seat) ?? null);
const cardEl = (id: number) => document.querySelector<HTMLElement>(`#table [data-card="${id}"]`);
const panOf = (seat: number) =>
  Math.min(0.7, Math.max(-0.7, (spotOf(shopEl(seat)).x / window.innerWidth) * 2 - 1));

/** Flies a picture from one spot to another. */
function fly(
  html: string,
  from: Spot,
  to: Spot,
  { ms = 420, after = 0, look = '', width = 0 } = {},
) {
  if (document.hidden) return Promise.resolve();
  const el = document.createElement('div');
  el.className = `flight ${look}`;
  el.innerHTML = html;
  const w = width || from.w;
  el.style.width = `${w}px`;
  if (look.includes('card'))
    el.style.height = `${(w * (layout?.market.card.h ?? 1)) / (layout?.market.card.w ?? 1)}px`;
  airEl.append(el);
  const lift = Math.min(60, Math.hypot(to.x - from.x, to.y - from.y) * 0.16);
  const pose = (x: number, y: number, k: number) =>
    `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${k})`;
  const end = Math.max(0.2, to.w / w);
  const flight = el.animate(
    [
      { transform: pose(from.x, from.y, from.w / w), opacity: 1 },
      {
        transform: pose(
          (from.x + to.x) / 2,
          (from.y + to.y) / 2 - lift,
          Math.max(from.w / w, end) * 1.12,
        ),
        opacity: 1,
        offset: 0.5,
      },
      { transform: pose(to.x, to.y, end), opacity: 1 },
    ],
    { duration: ms, delay: after, easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'both' },
  );
  return flight.finished.catch(() => {}).then(() => el.remove());
}

const pop = (el: Element | null | undefined, k = 1.25) =>
  el?.animate?.(
    [{ transform: 'scale(1)' }, { transform: `scale(${k})` }, { transform: 'scale(1)' }],
    {
      duration: 280,
      easing: 'ease-out',
    },
  );

/** Sparks around a spot. */
function sparkle(at: Spot, gem: number, count = 14) {
  if (low || document.hidden) return;
  for (let i = 0; i < count; i++) {
    const el = document.createElement('i');
    el.className = `spark g${i % 3 ? gem : GOLD}`;
    airEl.append(el);
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    const far = at.w * (0.6 + Math.random() * 0.6);
    const [x, y] = [at.x + Math.cos(a) * far, at.y + Math.sin(a) * far];
    el.animate(
      [
        { transform: `translate(${at.x}px, ${at.y}px) scale(0.2) rotate(0deg)`, opacity: 1 },
        { transform: `translate(${x}px, ${y}px) scale(1) rotate(90deg)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${x}px, ${y + 14}px) scale(0) rotate(160deg)`, opacity: 0 },
      ],
      { duration: 620 + Math.random() * 260, easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'both' },
    ).onfinish = () => el.remove();
  }
}

/** Flies gems one after another, with their clinks. */
function flyGems(gems: Gems, from: (g: number) => Spot, to: (g: number) => Spot, seat: number) {
  const each = gems.flatMap((n, g) => Array.from({ length: n }, () => g));
  return Promise.all(
    each.map((g, i) => {
      const after = i * 80;
      window.setTimeout(
        () => {
          if (g === GOLD) sounds.play('gold', { pan: panOf(seat), gain: 0.7 });
          else sounds.play('gem', { pan: panOf(seat), rate: 0.9 + g * 0.07, gain: 0.6 });
        },
        document.hidden ? 0 : after + 340,
      );
      return fly(gemSvg(g), from(g), to(g), { after, width: 34 * (layout?.unit ?? 1) });
    }),
  );
}

/** Jewels off their decks onto their stalls. */
function deal(ids: number[]) {
  for (const [i, id] of ids.entries()) {
    const el = cardEl(id);
    const deck = el?.parentElement?.querySelector('.deck');
    if (!el || !deck || document.hidden) continue;
    const dx = spotOf(deck).x - spotOf(el).x;
    el.animate(
      [
        { transform: `translateX(${dx}px) scale(0.5) rotateY(90deg)`, opacity: 0 },
        {
          transform: `translateX(${dx * 0.5}px) scale(0.9) rotateY(60deg)`,
          opacity: 1,
          offset: 0.4,
        },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 420, delay: i * 45, easing: 'ease-out', fill: 'backwards' },
    );
    window.setTimeout(
      () => sounds.play('deal', { gain: 0.45, rate: 0.95 + (i % 4) * 0.04 }),
      i * 45,
    );
  }
}

const opening = () => {
  if (shown && shown.step === 0) deal(shown.market.flat().filter((id) => id !== null));
};

/** Shows `b`, flying what the deed moved on the way from `a`. */
async function play(a: View, b: View) {
  const { deed } = b;
  if (!deed || b.step !== a.step + 1) {
    shown = b;
    refresh();
    return;
  }
  const { seat } = deed;
  deeds[seat] = deedText(deed);
  const now = era;
  const news = dealt(a, b);
  if (deed.late && seat === mySeat) toast('Hết giờ, máy chọn giúp');
  if (deed.did === 'take') {
    const from = [0, 1, 2, 3, 4, 5].map(pile);
    shown = b;
    refresh();
    const there = flyGems(
      deed.gems,
      (g) => from[g] as Spot,
      (g) => purse(seat, g),
      seat,
    );
    if (sum(deed.back))
      void flyGems(
        deed.back,
        (g) => purse(seat, g),
        (g) => from[g] as Spot,
        seat,
      );
    await there;
  } else if (deed.did === 'hold') {
    const card = cardOf(deed.card);
    const from = spotOf(cardEl(deed.card));
    const html = cardHtml(deed.card, null);
    shown = b;
    refresh();
    const to =
      seat === mySeat
        ? spotOf(cardEl(deed.card))
        : spotOf(shopEl(seat)?.querySelector(`[data-look="${deed.card}"]`) ?? null);
    sounds.play('hold', { pan: panOf(seat) });
    deal(news);
    if (deed.gold) void flyGems([0, 0, 0, 0, 0, 1], pile, (g) => purse(seat, g), seat);
    if (sum(deed.back)) void flyGems(deed.back, (g) => purse(seat, g), pile, seat);
    await fly(html, from, to, { ms: 520, look: `card g${card.gem} t${card.tier}` });
  } else if (deed.did === 'buy') {
    const card = cardOf(deed.card);
    const from = spotOf(
      cardEl(deed.card) ?? shopEl(seat)?.querySelector(`[data-look="${deed.card}"]`) ?? null,
    );
    const html = cardHtml(deed.card, null);
    const cameFrom = deed.guests.map((id) =>
      spotOf(guestsEl.querySelector(`[data-guest="${id}"]`)),
    );
    sounds.play('buy', { pan: panOf(seat) });
    void flyGems(deed.paid, (g) => purse(seat, g), pile, seat);
    shown = b;
    refresh();
    deal(news);
    const wide = layout?.market.card.w ?? from.w;
    sparkle({ ...from, w: wide }, card.gem);
    const own = shopEl(seat)?.querySelector(`[data-gem="${card.gem}"] .own`) ?? null;
    await fly(html, from, spotOf(own), {
      ms: 760,
      look: `card g${card.gem} t${card.tier}`,
      width: wide,
    });
    if (now !== era) return;
    pop(shopEl(seat)?.querySelector(`[data-gem="${card.gem}"] .own`), 1.6);
    if (card.points || deed.guests.length) pop(shopEl(seat)?.querySelector('strong'), 1.5);
    sounds.play('card', { pan: panOf(seat), gain: 0.7 });
    if (deed.guests.length) {
      sounds.play('guest');
      const points = sum(deed.guests.map((id) => guestOf(id).points));
      banner(`${guestText(deed.guests)} <b>+${points}</b>`, 2000);
      for (const spot of cameFrom) sparkle(spot, GOLD, 18);
      await wait(900);
    }
  } else {
    shown = b;
    refresh();
    await wait(400);
  }
}

function showResult(v: View) {
  const rows = standings(v.shops);
  const best = rows[0]?.seat ?? 0;
  const mine = rows.find((r) => r.seat === mySeat);
  const won = mine?.place === 1;
  const title = won ? 'Tiệm ngọc số một!' : `${safe(nameOf(best))} thắng`;
  resultEl.innerHTML = `<div class="board"><h1 class="${won ? 'won' : ''}">${title}</h1><ol>${rows
    .map(
      ({ seat, shop, place }) =>
        `<li class="${seat === mySeat ? 'you' : ''}"><em>${PLACES[place - 1]}</em>${avatar(seat)}<b>${safe(nameOf(seat))}</b><span>${shop.cards.length} món${shop.guests.length ? ` · ${shop.guests.length} khách quý` : ''}</span><strong>${shop.points}</strong></li>`,
    )
    .join('')}</ol></div>`;
  resultEl.hidden = false;
  looking = -1;
  if (mySeat >= 0) sounds.play(won ? 'win' : 'lose');
  if (won) sparkle({ x: window.innerWidth / 2, y: window.innerHeight * 0.3, w: 220 }, GOLD, 26);
}

// ------------------------------------------------------------------------------------- The player

bankEl.addEventListener('click', (event) => {
  const el = (event.target as Element).closest<HTMLElement>('.pile');
  if (!el || !shown || mySeat < 0) return;
  if (!myTurn()) {
    if (shown.phase === 'play') toast('Chưa tới lượt bạn');
    return;
  }
  const g = Number(el.dataset.gem);
  if (g === GOLD) {
    toast('Giữ chỗ một món để lấy vàng');
    return;
  }
  holding = -1;
  back = noGems();
  const next = tapPile(shown.bank, picked, g);
  if (next.every((n, i) => n === picked[i]))
    toast(shown.bank[g] ? 'Tối đa 3 viên' : 'Hết ngọc này');
  else sounds.play('gem', { rate: 1.1 + g * 0.07, gain: 0.45 });
  picked = next;
  refresh();
});

mineEl.addEventListener('click', (event) => {
  const el = (event.target as Element).closest<HTMLElement>('.col');
  if (!el || !myTurn() || !needBack()) return;
  back = tapBack(wouldHave(), back, Number(el.dataset.gem));
  sounds.play('back', { gain: 0.5 });
  refresh();
});

/** Opens a jewel, or closes it when it is open. */
function look(id: number) {
  looking = looking === id ? -1 : id;
  sounds.play('select', { gain: 0.6 });
  refresh();
}

document.addEventListener('click', (event) => {
  const target = event.target as Element;
  const act = target.closest<HTMLElement>('[data-act]')?.dataset.act;
  if (act) {
    const card = looking;
    if (act === 'take') void send({ event: 'take', payload: { gems: picked, back } });
    else if (act === 'hold') void send({ event: 'hold', payload: { card: holding, back } });
    else if (act === 'pass') void send({ event: 'pass', payload: {} });
    else if (act === 'buy') void send({ event: 'buy', payload: { card } });
    else if (act === 'aside') {
      clearChoice();
      holding = card;
      looking = -1;
      if (needBack()) refresh();
      else void send({ event: 'hold', payload: { card, back } });
    } else {
      if (act === 'clear') clearChoice();
      looking = -1;
      refresh();
    }
    return;
  }
  const id =
    target.closest<HTMLElement>('#table .card')?.dataset.card ??
    target.closest<HTMLElement>('[data-look]')?.dataset.look;
  if (id) look(Number(id));
  else if (looking >= 0 && !target.closest('#sheet')) {
    looking = -1;
    refresh();
  }
});

window.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || looking < 0) return;
  looking = -1;
  refresh();
});

// ------------------------------------------------------------------------------------- The start

installArt();
const query = new URLSearchParams(location.search);
window.addEventListener('resize', place);
if (query.has('splash')) {
  const { splash } = await import('./splash.js');
  await splash();
} else if (query.has('demo')) {
  const { demo } = await import('./demo.js');
  document.body.classList.toggle('low', query.has('low'));
  low = query.has('low');
  offline = demo(query, receive);
  seats = offline.seats;
  me = seats[0]?.id ?? '';
  mySeat = query.has('watch') ? -1 : 0;
} else bridge.ready();

const choosing = () => myTurn() && !busy && looking < 0 && holding < 0;
createGuide({
  id: 'thuong-hoi-ngoc',
  steps: [
    {
      text: 'Chạm 3 viên ngọc khác màu trong kho.',
      at: '#bank',
      when: choosing,
      done: () => sum(picked) >= 3,
    },
    {
      text: 'Bấm để lấy ngọc về.',
      at: '#buttons .main',
      when: () => choosing() && sum(picked) > 0,
      change: () => sent,
    },
    {
      text: 'Đủ ngọc thì mua trang sức. Món viền sáng là mua được ngay.',
      at: '#market',
      when: choosing,
      next: 'Tiếp',
      change: () => looking,
    },
    {
      text: 'Mỗi món đã mua làm các món sau rẻ hơn. Đủ điểm trước là thắng.',
      at: '#mine',
      when: choosing,
    },
  ],
});
