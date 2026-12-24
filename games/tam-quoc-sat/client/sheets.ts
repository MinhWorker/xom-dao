/** The pages over the table: picking a general, what a general can do, and the questions that need more
 * than a card of the hand. */
import { faceOf, infoOf, KINDS, SUIT_NAMES, SUITS, type Suit } from '../server/game/cards.js';
import { type GeneralId, generalOf, REALMS, skillOf } from '../server/game/generals.js';
import { type Ask, ROLE_NAMES, type View } from '../server/game/model.js';
import { gearCards } from '../server/game/rules.js';
import { cardEl, pictureEl } from './cards.js';
import { faceUrl, REALM_COLORS } from './heroes.js';
import { verdict } from './present.js';

type Send = (event: string, payload: object) => void;

const h = (tag: string, className = '', ...children: (Node | string)[]) => {
  const el = document.createElement(tag);
  el.className = className;
  el.append(...children);
  return el;
};
export const button = (label: string, look: string, run: () => void, disabled = false) => {
  const el = h('button', look, label) as HTMLButtonElement;
  el.type = 'button';
  el.disabled = disabled;
  el.addEventListener('click', run);
  return el;
};
const lives = (n: number) => h('span', 'lives', ...Array.from({ length: n }, () => h('i', 'on')));
const skillsOf = (id: GeneralId) =>
  generalOf(id).skills.map((s) => {
    const { name, text } = skillOf(s);
    return h('p', '', h('b', '', name), ` ${text}`);
  });

/** The generals on offer; the stage paints each into its card's window. */
export function pickSheet(
  offer: readonly GeneralId[],
  role: string,
  choose: (id: GeneralId) => void,
) {
  const list = offer.map((id) => {
    const info = generalOf(id);
    const card = h(
      'button',
      'offer',
      h('span', 'window'),
      h(
        'span',
        'text',
        h('b', 'general', info.name),
        h('small', '', `${REALMS[info.realm]} · ${info.title}`),
        lives(info.hp),
        ...skillsOf(id),
      ),
    ) as HTMLButtonElement;
    card.type = 'button';
    card.style.setProperty('--realm', REALM_COLORS[info.realm]);
    card.addEventListener('click', () => choose(id));
    return card;
  });
  return [
    h('header', '', h('b', '', 'Chọn tướng'), h('span', '', role)),
    h('div', 'offers', ...list),
  ];
}

/** Who someone plays, with their skills and what they wear. */
export function aboutSheet(v: View, seat: number, name: string, close: () => void) {
  const f = v.fighters[seat];
  if (!f?.general) return [];
  const info = generalOf(f.general);
  const img = h('img') as HTMLImageElement;
  img.src = faceUrl(f.general);
  img.alt = info.name;
  const things = [...gearCards(f), ...f.fates].map((card) => {
    const { kind } = faceOf(card);
    return h(
      'p',
      'thing',
      pictureEl(kind),
      h('span', '', h('b', '', KINDS[kind].name), ` ${infoOf(kind).text}`),
    );
  });
  const page = h(
    'div',
    'page about',
    img,
    h(
      'div',
      'text',
      h('b', 'general', info.name),
      h('small', '', `${name}${f.role ? ` · ${ROLE_NAMES[f.role]}` : ''} · ${REALMS[info.realm]}`),
      ...skillsOf(f.general),
      ...things,
    ),
    button('Đóng', 'quiet close', close),
  );
  page.style.setProperty('--realm', REALM_COLORS[info.realm]);
  return [page];
}

/** A question that opens a page; null when the hand and the buttons are enough. */
export function askSheet(
  v: View,
  me: number,
  ask: Ask,
  nameOf: (seat: number) => string,
  send: Send,
): Node[] | null {
  const page = (title: string, ...children: Node[]) => [
    h('div', 'page', h('header', '', h('b', '', title)), ...children),
  ];
  const tap = (card: number, run: () => void) => {
    const el = button('', 'pick-card', run);
    el.append(cardEl(card));
    return el;
  };
  switch (ask.kind) {
    case 'take': {
      const f = v.fighters[ask.from];
      if (!f) return null;
      const take = (card: number) => () => send('answer', { card });
      const hand = f.hand.map(() => tap(-1, take(-1)));
      const open = [...gearCards(f), ...f.fates].map((c) => tap(c, take(c)));
      return page(
        `${ask.as === 'qua-ha' ? 'Phá' : 'Lấy'} một lá của ${nameOf(ask.from)}`,
        h('div', 'cards tight', ...hand),
        ...(open.length ? [h('div', 'cards', ...open)] : []),
      );
    }
    case 'pay': {
      const f = v.fighters[me];
      if (!f) return null;
      const picked = new Set<number>();
      const go = button('Bỏ 2 lá', 'main', () => send('answer', { cards: [...picked] }), true);
      const cards = [...f.hand, ...gearCards(f)].map((c) => {
        const el = tap(c, () => {
          if (!picked.delete(c) && picked.size < 2) picked.add(c);
          el.classList.toggle('up', picked.has(c));
          go.disabled = picked.size !== 2;
        });
        return el;
      });
      return page(
        `Cương Liệt của ${nameOf(ask.to)}`,
        h('div', 'cards', ...cards),
        h(
          'footer',
          '',
          button('Mất 1 máu', 'quiet', () => send('answer', {})),
          go,
        ),
      );
    }
    case 'suit':
      return page(
        `Phản Gián của ${nameOf(ask.from)}: đoán chất`,
        h(
          'div',
          'suits',
          ...SUITS.map((s, i) => {
            const el = button(s, i % 2 ? 'red' : '', () => send('answer', { suit: i as Suit }));
            el.append(h('small', '', SUIT_NAMES[i] ?? ''));
            return el;
          }),
        ),
      );
    case 'stars': {
      const top = [...ask.cards];
      const bottom: number[] = [];
      const up = h('div', 'cards');
      const down = h('div', 'cards');
      const paint = () => {
        const row = (from: number[], to: number[]) =>
          from.map((c) =>
            tap(c, () => {
              from.splice(from.indexOf(c), 1);
              to.push(c);
              paint();
            }),
          );
        up.replaceChildren(...row(top, bottom));
        down.replaceChildren(...row(bottom, top));
      };
      paint();
      return page(
        'Quan Tinh',
        h('div', 'shelf', h('small', '', 'Rút trước'), up),
        h('div', 'shelf', h('small', '', 'Xuống đáy'), down),
        h(
          'footer',
          '',
          button('Xong', 'main', () => send('answer', { top, bottom })),
        ),
      );
    }
    default:
      return null;
  }
}

/** How the Match ended, beside the winners' paintings. */
export function resultSheet(v: View, me: number, nameOf: (seat: number) => string) {
  const { title, side } = verdict(v, me);
  const rows = v.fighters.map((f, seat) => {
    if (!f.general) return h('p');
    const img = h('img') as HTMLImageElement;
    img.src = faceUrl(f.general);
    img.alt = '';
    const row = h(
      'p',
      `${v.winners.includes(seat) ? 'won' : ''} ${f.dead ? 'dead' : ''} ${seat === me ? 'me' : ''}`,
      img,
      h('span', '', h('b', '', nameOf(seat)), h('small', '', generalOf(f.general).name)),
      h('em', '', f.role ? ROLE_NAMES[f.role] : ''),
    );
    row.style.setProperty('--realm', REALM_COLORS[generalOf(f.general).realm]);
    return row;
  });
  return [h('b', 'title', title), h('span', 'side', side), h('div', 'rows', ...rows)];
}
