/** What lies over the picture: the till, the goal, the shop's name and the board's verdict. */
import { COMBOS, GOALS, PLACES, REGULARS } from '../server/game/content.js';
import { grants } from '../server/game/guests.js';
import { goalAt, goalDone, goalPays } from '../server/game/rules.js';
import { combosIn, good, maskOf } from '../server/game/sandwich.js';
import { income, onePrice } from '../server/game/shops.js';
import { type Desk, faceUrl } from './desk.js';
import { money, times } from './format.js';
import type { IconId } from './icons.js';
import { tagIcon } from './icons.js';
import { el, img, Live, pic } from './live.js';
import { fancies, TAG_NAMES, wishText } from './words.js';

const byId = (id: string) => document.getElementById(id) as HTMLElement;

export function buildHud(live: Live, desk: Desk) {
  const s = desk.state;
  byId('till').replaceChildren(
    live.text(el('b'), () => money(s().cash)),
    live.text(el('span'), () => (income(s()) > 0 ? `+${money(income(s()))}/giây` : '')),
  );
  const goal = byId('goal');
  live.watch(
    () => s().goal,
    (i) => {
      goal.hidden = i >= GOALS.length;
    },
  );
  live.part(
    goal,
    () => String(s().goal),
    (inner) => {
      const it = GOALS[s().goal];
      if (!it) return [];
      const bar = el(
        'i',
        { class: 'bar' },
        inner.fill(el('i'), () => goalAt(s()) / it.need),
      );
      return [
        pic('dich'),
        el('span', {}, it.text, it.need > 1 ? bar : null),
        inner.text(el('b'), () =>
          goalDone(s())
            ? `+${money(goalPays(s()))}`
            : it.need > 1
              ? `${goalAt(s())}/${it.need}`
              : '',
        ),
      ];
    },
  );
  live.flag(goal, 'done', () => goalDone(s()));
  goal.onclick = () => desk.act({ act: 'goal' });

  const where = byId('where');
  const step = (by: number, icon: IconId, label: string) =>
    live.flag(
      el(
        'button',
        { label, class: 'step', onclick: () => desk.visit(desk.place() + by) },
        pic(icon),
      ),
      'gone',
      () => !s().shops[desk.place() + by],
    );
  where.replaceChildren(
    step(-1, 'truoc', 'Tiệm trước'),
    live.text(el('b'), () => PLACES[desk.place()]?.name ?? ''),
    step(1, 'sau', 'Tiệm sau'),
  );
}

/** What the last taste said, until the board changes. */
export interface Verdict {
  menu: number;
  text: string;
  warm: boolean;
}

export function buildBench(live: Live, desk: Desk, verdict: () => Verdict | null) {
  const s = desk.state;
  const root = byId('bench');
  const mask = () => maskOf(desk.draft());
  const top = live.part(
    el('div', { class: 'order' }),
    () => (desk.serving() ? `g${s().guest?.id}` : `p${desk.place()}`),
    (inner) => {
      const { guest } = s();
      if (desk.serving() && guest) {
        const who = REGULARS[guest.who];
        return [
          img(faceUrl(guest.who), 'face', who.name),
          el(
            'div',
            {},
            el('b', {}, who.name),
            el(
              'div',
              { class: 'chips' },
              ...guest.wishes.map((wish) => {
                const { text, icon } = wishText(wish);
                const chip = el('span', { class: 'chip' }, icon ? pic(icon) : null, text);
                return inner.flag(chip, 'met', () => mask() > 0 && grants(s(), wish, mask()));
              }),
            ),
          ),
          el(
            'i',
            { class: 'clock' },
            inner.fill(el('i'), () => (s().guest?.left ?? 0) / guest.wait),
          ),
        ];
      }
      return [
        el(
          'div',
          {},
          el('b', {}, PLACES[desk.place()]?.name ?? ''),
          el(
            'div',
            { class: 'chips' },
            ...fancies(desk.place()).map((f) =>
              el(
                'span',
                { class: `chip ${f.good ? 'love' : 'hate'}` },
                f.text,
                ...f.tags.flatMap((tag) => [pic(tagIcon(tag)), TAG_NAMES[tag]]),
              ),
            ),
          ),
        ),
      ];
    },
  );
  const now = () => good(mask(), desk.place(), s().book);
  const names = live.part(
    el('div', { class: 'names' }),
    () => {
      const said = verdict();
      const inside = combosIn(mask()).filter((i) => s().book.includes(i));
      return `${mask()}/${inside}/${said?.menu === mask() ? said.text : ''}`;
    },
    () => {
      const said = verdict();
      const inside = combosIn(mask()).filter((i) => s().book.includes(i));
      if (inside.length)
        return inside.map((i) =>
          el(
            'span',
            { class: 'recipe' },
            COMBOS[i]?.name,
            el('b', {}, times(COMBOS[i]?.times ?? 1)),
          ),
        );
      if (said?.menu === mask())
        return [el('span', { class: said.warm ? 'said warm' : 'said' }, said.text)];
      return [];
    },
  );
  const worth = live.text(el('b', { class: 'good' }), () =>
    mask()
      ? `${money(onePrice(s(), desk.place(), mask()) * (now() / good(mask(), desk.place())))}`
      : '',
  );
  const against = live.text(el('small'), () => {
    const menu = s().shops[desk.place()]?.menu ?? 0;
    if (!mask() || desk.serving()) return '';
    if (menu === mask()) return 'đang bán';
    const share = now() / good(menu, desk.place());
    return share >= 1
      ? `hơn món đang bán ${times(share)}`
      : `bằng ${Math.round(share * 100)}% món đang bán`;
  });
  const main = live.part(
    el('div', { class: 'acts' }),
    () => (desk.serving() && s().guest ? `g${s().guest?.id}` : 'shop'),
    (inner) => {
      const { guest } = s();
      if (desk.serving() && guest)
        return [
          el('button', { class: 'quiet', onclick: () => desk.serve(false) }, 'Để sau'),
          inner.able(
            el(
              'button',
              {
                class: 'go',
                onclick: () => mask() && desk.act({ act: 'serve', guest: guest.id, menu: mask() }),
              },
              'Đưa bánh',
            ),
            () => mask() > 0,
          ),
        ];
      return [
        inner.able(
          el(
            'button',
            {
              class: 'quiet taste',
              onclick: () => mask() && desk.act({ act: 'taste', menu: mask() }),
            },
            'Nếm thử',
          ),
          () => mask() > 0,
        ),
        inner.able(
          el(
            'button',
            {
              class: 'go sell',
              onclick: () => mask() && desk.act({ act: 'menu', place: desk.place(), menu: mask() }),
            },
            'Bán món này',
          ),
          () => mask() > 0 && mask() !== s().shops[desk.place()]?.menu,
        ),
      ];
    },
  );
  root.replaceChildren(
    top,
    el('div', { class: 'verdict' }, names, el('div', { class: 'worth' }, worth, against), main),
  );
}

export function buildRush(live: Live, desk: Desk) {
  const node = byId('rush');
  live.watch(
    () => desk.state().rush?.kind ?? '',
    (kind) => {
      node.hidden = !kind;
    },
  );
  node.replaceChildren(
    live.text(el('b'), () =>
      desk.state().rush?.kind === 'tay' ? 'Tay nhanh như chớp ×8' : 'Giờ cao điểm ×5',
    ),
    el(
      'i',
      { class: 'bar' },
      live.fill(el('i'), () => (desk.state().rush?.left ?? 0) / 20),
    ),
  );
}

export function toast(text: string, icon?: IconId, big = false) {
  const list = byId('toasts');
  const node = el('div', { class: big ? 'toast big' : 'toast' }, icon ? pic(icon) : null, text);
  for (const old of list.children) if (old.textContent === node.textContent) old.remove();
  list.append(node);
  while (list.children.length > 3) list.firstChild?.remove();
  window.setTimeout(() => node.remove(), big ? 3600 : 2400);
}
