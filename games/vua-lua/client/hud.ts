/**
 * What lies over the scene: the purse, the weather, the waiting customers' faces, the goal and the
 * few buttons, each from when the farm first needs it (`parts.ts`). The goods are in `goods.ts`,
 * lists on the pages (`panels.ts`), upgrades on the tree (`tree-page.ts`).
 */
import {
  CROP_IDS,
  CROPS,
  type CropId,
  CUSTOMERS,
  FEASTS,
  GOALS,
  ITEMS,
  type Item,
  NODE_IDS,
  type NodeId,
  type StationId,
} from '../server/game/content.js';
import { seasonPace } from '../server/game/farm.js';
import { fameFor, seasonOf } from '../server/game/house.js';
import type { Input, Order, State } from '../server/game/model.js';
import { goalDone } from '../server/game/rules.js';
import { enough, slotsOf } from '../server/game/trade.js';
import { rankOf, standingOf } from '../server/game/tree.js';
import { SEASON_DAYS } from '../server/game/tuning.js';
import { haltOf } from '../server/game/works.js';
import { clock, money, number } from './format.js';
import { CROP_ICON, type IconId } from './icons.js';
import type { Ledger } from './ledger.js';
import { el, Live, pic } from './live.js';
import { type Page, type Part, pagesOf, partsOf } from './parts.js';

export const PAGES: readonly { id: Page; name: string; icon: IconId }[] = [
  { id: 'don', name: 'Đơn hàng', icon: 'ui:dich' },
  { id: 'ruong', name: 'Ruộng', icon: 'ui:ruong' },
  { id: 'xuong', name: 'Xưởng', icon: 'ui:xuong' },
  { id: 'cho', name: 'Chợ', icon: 'ui:cho' },
  { id: 'cay', name: 'Cây nghề', icon: 'ui:cay' },
  { id: 'nha', name: 'Nhà', icon: 'ui:nha' },
];
/** The two halves of the farm the scene turns between. */
export type Side = 'ruong' | 'lang';

export interface Desk {
  state(): State;
  act(input: Input): void;
  /** Opens what a good comes from or goes to. */
  find(item: Item): void;
  open(page: Page): void;
  /** Shows the weather's card. */
  sky(): void;
  /** Shows a good's card. */
  good(item: Item): void;
  /** Shows a customer's order beside their face. */
  guest(order: number): void;
  /** Opens the tree of trades, at one of its nodes. */
  tree(node?: NodeId): void;
  /** Opens a workshop's page. */
  station(id: StationId): void;
}

const byId = (id: string) => document.getElementById(id) as HTMLElement;

export const senderOf = (order: Order): { name: string; icon: IconId } =>
  typeof order.from === 'number'
    ? { name: FEASTS[order.from]?.name ?? '', icon: `le:${order.from}` }
    : { name: CUSTOMERS[order.from].name, icon: `khach:${order.from}` };

/** `numbers` runs with every frame in which money or fame is counted. */
export function buildTop(live: Live, numbers: Live, desk: Desk, ledger: Ledger) {
  const s = desk.state;
  const share = () => {
    const { level } = s();
    const [from, to] = [fameFor(level), fameFor(level + 1)];
    return Math.max(0, Math.min(1, (ledger.tally.shown('tieng') - from) / (to - from)));
  };
  const seal = el('button', {
    class: 'seal',
    label: 'Danh tiếng',
    onclick: () => desk.open('nha'),
  });
  seal.dataset.part = 'fame';
  seal.append(live.text(el('b'), () => String(s().level)));
  numbers.watch(
    () => Math.round(share() * 100),
    (n) => {
      seal.style.setProperty('--share', `${n}%`);
      seal.title = `Danh tiếng ${number(s().fame)} / ${number(fameFor(s().level + 1))}`;
    },
  );
  const purse = el(
    'div',
    { class: 'purse' },
    pic('ui:tien'),
    numbers.text(el('b', { class: 'cash' }), () => money(ledger.tally.shown('tien'))),
  );
  purse.dataset.part = 'purse';
  const sky = live.part(
    el('button', { class: 'disk sky', label: 'Thời tiết', onclick: () => desk.sky() }),
    () => s().weather,
    () => [pic(`troi:${s().weather}`)],
  );
  live.watch(
    () => Math.round((((s().day % SEASON_DAYS) + s().clock / 20) / SEASON_DAYS) * 50) * 2,
    (n) => sky.style.setProperty('--share', `${n}%`),
  );
  sky.dataset.part = 'sky';
  byId('top').replaceChildren(seal, purse, sky);
}

/** One face for each order: how long it waits, and whether all of it is there. */
export function buildGuests(live: Live, desk: Desk) {
  const s = desk.state;
  live.part(
    byId('guests'),
    () =>
      s()
        .orders.map((o) => o.id)
        .join(),
    (inner) =>
      s().orders.map((order) => {
        const sender = senderOf(order);
        const now = () => s().orders.find((o) => o.id === order.id) ?? order;
        const face = el(
          'button',
          {
            class: `guest${seenGuests.has(order.id) ? '' : ' fresh'}`,
            label: sender.name,
            title: sender.name,
            onclick: () => desk.guest(order.id),
          },
          pic(sender.icon),
        );
        face.dataset.order = String(order.id);
        seenGuests.add(order.id);
        inner.watch(
          () => Math.round((now().left / now().wait) * 40) * 2.5,
          (n) => face.style.setProperty('--share', `${n}%`),
        );
        inner.flag(face, 'late', () => now().left < 25);
        return inner.flag(face, 'ready', () => enough(s(), order));
      }),
  );
}
const seenGuests = new Set<number>();

/** The orders in full, for their page. */
export function orderCards(live: Live, desk: Desk) {
  const s = desk.state;
  return live.part(
    el('div', { class: 'orders' }),
    () =>
      `${s()
        .orders.map((o) => o.id)
        .join()}|${slotsOf(s())}`,
    (inner) => {
      const state = s();
      const cards = state.orders.map((order) => orderCard(inner, desk, order));
      const open = state.orders.filter((o) => typeof o.from !== 'number').length;
      for (let i = open; i < slotsOf(state); i++)
        cards.push(el('div', { class: 'order empty' }, el('span', {}, 'Chờ khách…')));
      return cards;
    },
  );
}

/**
 * One order: who waits, for what, and the button that hands it over. On a card of its own the cross
 * closes the card with `shut`, and turning the customer away is said in words.
 */
export function orderCard(live: Live, desk: Desk, order: Order, shut?: () => void) {
  const s = desk.state;
  const sender = senderOf(order);
  const feast = typeof order.from === 'number';
  const goods = Object.entries(order.wants) as [Item, number][];
  const now = () => s().orders.find((o) => o.id === order.id) ?? order;
  const card = el('article', { class: `order${feast ? ' feast' : ''}` });
  const timer = el('i');
  const refuse = () => desk.act({ act: 'refuse', order: order.id });
  live.fill(timer, () => now().left / now().wait);
  live.flag(card, 'late', () => now().left < 25);
  live.flag(card, 'ready', () => enough(s(), order));
  card.append(
    el(
      'header',
      {},
      pic(sender.icon, 'face'),
      el('span', { class: 'who' }, sender.name),
      live.text(el('time'), () => clock(now().left)),
      (shut || !feast) &&
        el(
          'button',
          {
            class: 'x',
            label: shut ? 'Đóng' : `Từ chối ${sender.name}`,
            onclick: shut ?? refuse,
          },
          '×',
        ),
    ),
    el('span', { class: 'timer' }, timer),
    el(
      'div',
      { class: 'wants' },
      ...goods.map(([item, n]) => {
        const chip = el(
          'button',
          { class: 'want', title: ITEMS[item].name, onclick: () => desk.find(item) },
          pic(item),
          live.text(el('b'), () => `${number(Math.min(n, s().store[item]))}/${number(n)}`),
        );
        return live.flag(chip, 'has', () => s().store[item] >= n);
      }),
    ),
    live.able(
      el(
        'button',
        { class: 'deliver', onclick: () => desk.act({ act: 'deliver', order: order.id }) },
        el('span', {}, 'Giao'),
        el('b', {}, money(order.cash)),
        el('small', {}, pic('ui:tieng'), String(order.fame)),
      ),
      () => enough(s(), order),
    ),
  );
  if (shut && !feast)
    card.append(el('button', { class: 'away', onclick: refuse }, 'Từ chối đơn này'));
  return card;
}

/** How long a new goal is spelled out before it folds into its picture (ms). */
const GOAL_MS = 9000;

/** The goal: spelled out when it is new, then only its picture; a tap spells it out or takes the gift. */
export function buildGoal(live: Live, desk: Desk) {
  const s = desk.state;
  const box = byId('goal');
  let fold = 0;
  const unfold = () => {
    box.classList.add('open');
    window.clearTimeout(fold);
    fold = window.setTimeout(() => box.classList.remove('open'), GOAL_MS);
  };
  box.onclick = () => {
    if (goalDone(s())) desk.act({ act: 'goal' });
    else if (box.classList.contains('open')) box.classList.remove('open');
    else unfold();
  };
  live.part(
    box,
    () => String(s().goal),
    (inner) => {
      const goal = GOALS[s().goal];
      box.hidden = !goal;
      if (!goal) return [];
      unfold();
      const have = () => Math.min(goal.need, s().counts[goal.count] ?? 0);
      const disk = el('span', { class: 'disk' }, pic('ui:dich'));
      inner.watch(
        () => Math.round((have() / goal.need) * 100),
        (n) => disk.style.setProperty('--share', `${n}%`),
      );
      return [
        disk,
        el(
          'span',
          { class: 'what' },
          goal.text,
          goal.need > 1 && inner.text(el('em'), () => ` ${number(have())}/${number(goal.need)}`),
          el('b', { class: 'gift' }, `+${money(goal.cash)}`),
        ),
      ];
    },
  );
  live.flag(box, 'ready', () => goalDone(s()));
}

/** What waits for the player on each page. */
const waitsOn = (s: State): Record<Page, boolean> => ({
  don: s.orders.some((o) => enough(s, o)),
  cay: NODE_IDS.some((id) => rankOf(s, id) === 0 && standingOf(s, id) === 'ready'),
  ruong: false,
  xuong: Object.keys(s.works).some((id) => haltOf(s, id as keyof State['works']) === 'crew'),
  cho: false,
  nha: false,
});

export interface Dock {
  side(): Side;
  turn(): void;
  seed(): CropId;
  sow(crop: CropId): void;
}

/** The buttons in the corner: the seed in hand, the way to the other half, the tree and the book of pages. */
export function buildDock(live: Live, desk: Desk, dock: Dock) {
  const s = desk.state;
  const seeds = byId('seeds');
  const button = (name: () => string, icon: () => IconId, onclick: () => void) => {
    const disk = live.part(el('span', { class: 'disk' }), icon, () => [pic(icon())]);
    return el('button', { class: 'go', onclick }, disk, live.text(el('span'), name));
  };
  const seed = button(
    () => CROPS[dock.seed()].name,
    () => CROP_ICON[dock.seed()],
    () => {
      seeds.hidden = !seeds.hidden;
    },
  );
  live.watch(
    () => dock.side() !== 'ruong' || s().level < CROPS.dau.level,
    (away) => {
      seed.hidden = away;
      if (away) seeds.hidden = true;
    },
  );
  live.part(
    seeds,
    () => `${s().level}:${seasonOf(s())}`,
    (inner) =>
      CROP_IDS.filter((c) => CROPS[c].level <= s().level).map((c) => {
        const pace = seasonPace(s(), c);
        const pick = el(
          'button',
          {
            class: `go${pace >= 1.15 ? ' suits' : pace <= 0.75 ? ' poor' : ''}`,
            onclick: () => {
              dock.sow(c);
              seeds.hidden = true;
            },
          },
          el('span', { class: 'disk' }, pic(CROP_ICON[c])),
          el('span', {}, CROPS[c].name),
        );
        return inner.flag(pick, 'on', () => dock.seed() === c);
      }),
  );
  const turn = button(
    () => (dock.side() === 'ruong' ? 'Vào làng' : 'Ra ruộng'),
    () => (dock.side() === 'ruong' ? 'ui:nha' : 'ui:ruong'),
    () => dock.turn(),
  );
  turn.dataset.part = 'village';
  const tree = button(
    () => 'Cây nghề',
    () => 'ui:cay',
    () => desk.tree(),
  );
  tree.dataset.part = 'tree';
  live.flag(tree, 'waits', () => waitsOn(s()).cay);
  const book = button(
    () => 'Sổ nhà',
    () => 'ui:so',
    () => {
      const waits = waitsOn(s());
      const pages = pagesOf(s()).filter((id) => id !== 'cay');
      const next = pages.find((id) => waits[id]) ?? pages[0];
      if (next) desk.open(next);
    },
  );
  book.dataset.part = 'book';
  live.flag(book, 'waits', () => waitsOn(s()).xuong);
  byId('dock').replaceChildren(seed, turn, tree, book);
}

/** How long a part that has just come draws the eye (ms). */
const FRESH_MS = 2600;

/**
 * Shows each part of the screen once the farm has come to need it. Parts that come while the player
 * looks on make an entrance; those a farm starts with are simply there.
 */
export function buildParts(live: Live, desk: Desk, came: () => void) {
  let had: Set<Part> | null = null;
  live.watch(
    () => [...partsOf(desk.state())].join(),
    () => {
      const parts = partsOf(desk.state());
      for (const node of document.querySelectorAll<HTMLElement>('[data-part]')) {
        const part = node.dataset.part as Part;
        const on = parts.has(part);
        node.classList.toggle('unmet', !on);
        if (!on || !had || had.has(part)) continue;
        node.classList.add('fresh-part');
        window.setTimeout(() => node.classList.remove('fresh-part'), FRESH_MS);
      }
      had = parts;
      came();
    },
  );
}

/** The marks down the side of the book. */
export function pageTabs(live: Live, desk: Desk, current: () => Page | null) {
  return el(
    'nav',
    { class: 'tabs' },
    ...PAGES.filter(({ id }) => pagesOf(desk.state()).includes(id)).map(({ id, name, icon }) => {
      const tab = el(
        'button',
        { class: 'tab', onclick: () => desk.open(id) },
        pic(icon),
        el('span', {}, name),
      );
      live.flag(tab, 'on', () => current() === id);
      return live.flag(tab, 'waits', () => current() !== id && waitsOn(desk.state())[id]);
    }),
  );
}

const said = new Map<string, number>();
/** A line that shows for a moment; the same one is not said twice at once. Tells whether it was said. */
export function toast(text: string, icon?: IconId, loud = false): boolean {
  const now = performance.now();
  if (now - (said.get(text) ?? -9999) < 1600) return false;
  said.set(text, now);
  const box = byId('toasts');
  const line = el('p', { class: loud ? 'toast loud' : 'toast' }, icon && pic(icon), text);
  box.append(line);
  while (box.children.length > 3) box.firstElementChild?.remove();
  window.setTimeout(() => line.remove(), loud ? 3600 : 2200);
  return true;
}
