/** What is always on screen: the purse, the sky, the orders, the goal, the tabs and the messages. */
import {
  CUSTOMERS,
  FEASTS,
  GOALS,
  ITEMS,
  type Item,
  SEASONS,
  WEATHER,
} from '../server/game/content.js';
import { jobOf } from '../server/game/farm.js';
import { fameFor, seasonOf, up } from '../server/game/house.js';
import type { Input, Order, State } from '../server/game/model.js';
import { goalDone } from '../server/game/rules.js';
import { enough, slotsOf } from '../server/game/trade.js';
import { SEASON_DAYS } from '../server/game/tuning.js';
import { haltOf } from '../server/game/works.js';
import { clock, money, number } from './format.js';
import type { IconId } from './icons.js';
import { el, Live, pic } from './live.js';

export type Tab = 'ruong' | 'xuong' | 'cho' | 'sam' | 'nha';
export const TABS: readonly { id: Tab; name: string; icon: IconId }[] = [
  { id: 'ruong', name: 'Ruộng', icon: 'ui:ruong' },
  { id: 'xuong', name: 'Xưởng', icon: 'ui:xuong' },
  { id: 'cho', name: 'Chợ', icon: 'ui:cho' },
  { id: 'sam', name: 'Sắm sửa', icon: 'ui:sam' },
  { id: 'nha', name: 'Nhà', icon: 'ui:nha' },
];

export interface Desk {
  state(): State;
  act(input: Input): void;
  /** Opens what a good comes from or goes to. */
  find(item: Item): void;
  open(tab: Tab): void;
}

const byId = (id: string) => document.getElementById(id) as HTMLElement;

export const senderOf = (order: Order): { name: string; icon: IconId } =>
  typeof order.from === 'number'
    ? { name: FEASTS[order.from]?.name ?? '', icon: `le:${order.from}` }
    : { name: CUSTOMERS[order.from].name, icon: `khach:${order.from}` };

export function buildTop(live: Live, desk: Desk) {
  const s = desk.state;
  const share = () => {
    const { fame, level } = s();
    const [from, to] = [fameFor(level), fameFor(level + 1)];
    return (fame - from) / (to - from);
  };
  const seal = el('button', {
    class: 'seal',
    label: 'Danh tiếng',
    onclick: () => desk.open('nha'),
  });
  seal.append(live.text(el('b'), () => String(s().level)));
  live.watch(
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
    live.text(el('b', { class: 'cash' }), () => money(s().cash)),
    live.text(el('span', { class: 'rate' }), () =>
      s().income * 60 >= 1 ? `+${money(s().income * 60)}/phút` : '',
    ),
  );
  const sky = live.part(
    el('div', { class: 'sky' }),
    () => `${s().day}:${s().weather}:${s().ahead.join()}:${up(s(), 'dai-bao')}`,
    (inner) => {
      const state = s();
      const day = state.day % SEASON_DAYS;
      const run = el('i');
      inner.fill(run, () => (day + s().clock / 20) / SEASON_DAYS);
      return [
        el(
          'div',
          { class: 'season' },
          el('b', {}, SEASONS[seasonOf(state)]),
          el('span', { class: 'days' }, run),
        ),
        el(
          'div',
          { class: 'now', title: WEATHER[state.weather].name },
          pic(`troi:${state.weather}`),
          el('span', {}, WEATHER[state.weather].name),
        ),
        el(
          'div',
          { class: 'ahead', label: 'Dự báo' },
          ...state.ahead
            .slice(0, 1 + up(state, 'dai-bao'))
            .map((w) => el('span', { title: WEATHER[w].name }, pic(`troi:${w}`))),
        ),
      ];
    },
  );
  byId('top').replaceChildren(seal, purse, sky);
}

export function buildOrders(live: Live, desk: Desk) {
  const s = desk.state;
  const box = byId('orders');
  live.part(
    box,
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

const shownOrders = new Set<number>();

function orderCard(live: Live, desk: Desk, order: Order) {
  const s = desk.state;
  const sender = senderOf(order);
  const feast = typeof order.from === 'number';
  const goods = Object.entries(order.wants) as [Item, number][];
  const now = () => s().orders.find((o) => o.id === order.id) ?? order;
  const card = el('article', { class: `order${feast ? ' feast' : ''}` });
  if (!shownOrders.has(order.id)) card.classList.add('fresh');
  shownOrders.add(order.id);
  const timer = el('i');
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
      !feast &&
        el(
          'button',
          {
            class: 'x',
            label: `Từ chối ${sender.name}`,
            onclick: () => desk.act({ act: 'refuse', order: order.id }),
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
  return card;
}

export function buildGoal(live: Live, desk: Desk) {
  const s = desk.state;
  const box = byId('goal');
  box.onclick = () => goalDone(s()) && desk.act({ act: 'goal' });
  live.part(
    box,
    () => String(s().goal),
    (inner) => {
      const goal = GOALS[s().goal];
      box.hidden = !goal;
      if (!goal) return [];
      const have = () => Math.min(goal.need, s().counts[goal.count] ?? 0);
      return [
        pic('ui:dich'),
        el(
          'span',
          { class: 'what' },
          goal.text,
          goal.need > 1 && inner.text(el('em'), () => ` ${number(have())}/${number(goal.need)}`),
        ),
        el('b', { class: 'gift' }, `+${money(goal.cash)}`),
      ];
    },
  );
  live.flag(box, 'ready', () => goalDone(s()));
}

export function buildTabs(live: Live, desk: Desk, current: () => Tab | null) {
  const s = desk.state;
  /** How much waits for the player behind each tab. */
  const waits: Record<Tab, () => boolean> = {
    ruong: () => s().plots.filter((p) => jobOf(p)).length > s().hands.length,
    xuong: () =>
      Object.keys(s().works).some((id) => {
        const halt = haltOf(s(), id as keyof State['works']);
        return halt === 'crew';
      }),
    cho: () => false,
    sam: () => false,
    nha: () => s().gold > 0,
  };
  byId('tabs').replaceChildren(
    ...TABS.map(({ id, name, icon }) => {
      const tab = el(
        'button',
        { class: 'tab', onclick: () => desk.open(id) },
        pic(icon),
        el('span', {}, name),
      );
      live.flag(tab, 'on', () => current() === id);
      live.flag(tab, 'waits', () => current() !== id && waits[id]());
      return tab;
    }),
  );
}

const said = new Map<string, number>();
/** A line that shows for a moment; the same one is not said twice at once. */
export function toast(text: string, icon?: IconId, loud = false) {
  const now = performance.now();
  if (now - (said.get(text) ?? -9999) < 1600) return;
  said.set(text, now);
  const box = byId('toasts');
  const line = el('p', { class: loud ? 'toast loud' : 'toast' }, icon && pic(icon), text);
  box.append(line);
  while (box.children.length > 3) box.firstElementChild?.remove();
  window.setTimeout(() => line.remove(), loud ? 3600 : 2200);
}
