/** The five pages of the panel. */
import {
  COMBOS,
  FILL_IDS,
  FILLINGS,
  type FillId,
  GIFTS,
  HEARTS,
  PERK_IDS,
  PERKS,
  PLACES,
  REGULAR_IDS,
  REGULARS,
  STORY_AT,
  UPGRADE_IDS,
  UPGRADES,
} from '../server/game/content.js';
import type { State } from '../server/game/model.js';
import { ripe } from '../server/game/player.js';
import { marksFor } from '../server/game/rules.js';
import { COMBO_MASKS, fillsOf, has, size } from '../server/game/sandwich.js';
import {
  affordable,
  crewCost,
  doubled,
  fillCost,
  levelCost,
  lineCost,
  onePrice,
  openCost,
  perk,
  perkCost,
  shopIncome,
  slots,
  up,
  upgradeCost,
} from '../server/game/shops.js';
import { FRANCHISE, SHOP } from '../server/game/tuning.js';
import { breadUrl, type Desk, faceUrl, type Tab } from './desk.js';
import { foodUrl } from './foods.js';
import { money, number, times } from './format.js';
import { type IconId, tagIcon } from './icons.js';
import { el, img, type Live, pic } from './live.js';
import { CREW_NAMES, fancies, LINE_NAMES, nameOf, TAG_NAMES } from './words.js';

type Child = Node | string | null;

export interface Page {
  title: string;
  icon: IconId;
  /** Whether the player has got far enough to see it. */
  shown(state: State): boolean;
  /** Something waits for the player there. */
  calls?(state: State): boolean;
  /** The page is built anew when this changes. */
  key(state: State, desk: Desk): string;
  build(live: Live, desk: Desk): Child[];
}

/** A button with a price on it. */
function priced(
  live: Live,
  desk: Desk,
  cost: () => number,
  onclick: () => void,
  extra?: () => boolean,
) {
  const node = el(
    'button',
    { class: 'price', onclick },
    live.text(el('b'), () => money(cost())),
  );
  return live.able(node, () => desk.state().cash >= cost() && (extra?.() ?? true));
}

const row = (head: Child, name: Child | string, sub: Child | string, act: Child, more = '') =>
  el(
    'div',
    { class: `row ${more}` },
    head,
    el(
      'div',
      { class: 'what' },
      typeof name === 'string' ? el('b', {}, name) : name,
      typeof sub === 'string' ? el('small', {}, sub) : sub,
    ),
    act,
  );

const dots = (n: number, most: number) =>
  el(
    'span',
    { class: 'dots', label: `${n}/${most}` },
    ...Array.from({ length: most }, (_, i) => el('i', { class: i < n ? 'on' : '' })),
  );

const quay: Page = {
  title: 'Tiệm',
  icon: 'quay',
  shown: () => true,
  key(state, desk) {
    const shop = state.shops[desk.place()];
    return [
      desk.place(),
      shop?.crew,
      shop?.line,
      shop?.menu,
      desk.many(),
      doubled(shop?.level ?? 0),
      UPGRADE_IDS.map((id) => up(state, id)),
      state.shops.length,
      (state.counts.ban ?? 0) > 5,
    ].join('/');
  },
  build(live, desk) {
    const s = desk.state;
    const place = desk.place();
    const shop = () => s().shops[place];
    const now = shop();
    if (!now) return [];
    const mark = SHOP.marks[doubled(now.level)];
    const before = SHOP.marks[doubled(now.level) - 1] ?? 0;
    // One press opens as many as the choice says, or as the money allows.
    const many = () =>
      desk.many() > 100
        ? Math.max(1, affordable(s(), place, SHOP.most))
        : Math.min(desk.many(), SHOP.most - (shop()?.level ?? 0));
    const list: Child[] = [];
    list.push(
      el(
        'button',
        { class: 'menu', onclick: () => desk.open('kep') },
        img(breadUrl(now.menu), 'bread'),
        el(
          'span',
          {},
          el('b', {}, nameOf(now.menu)),
          live.text(el('small'), () => `${money(onePrice(s(), place, shop()?.menu ?? 0))} một ổ`),
        ),
        el('em', {}, 'Đổi nhân'),
      ),
    );
    if (now.level < SHOP.most)
      list.push(
        el(
          'div',
          { class: 'counter' },
          el(
            'div',
            { class: 'count' },
            live.text(el('b'), () => `${shop()?.level ?? 0} quầy`),
            mark
              ? el(
                  'span',
                  { class: 'mark' },
                  el(
                    'i',
                    { class: 'bar' },
                    live.fill(el('i'), () => ((shop()?.level ?? 0) - before) / (mark - before)),
                  ),
                  el('small', {}, `${mark} quầy: gấp đôi`),
                )
              : null,
          ),
          el(
            'div',
            { class: 'buy' },
            el(
              'div',
              { class: 'many' },
              ...[1, 10, 1000].map((n) =>
                el(
                  'button',
                  { class: desk.many() === n ? 'on' : '', onclick: () => desk.setMany(n) },
                  n > 100 ? 'Hết' : `×${n}`,
                ),
              ),
            ),
            live.able(
              el(
                'button',
                {
                  class: 'price wide',
                  onclick: () => desk.act({ act: 'level', place, count: many() }),
                },
                live.text(el('span'), () => `Thêm ${many()} quầy`),
                live.text(el('b'), () => money(levelCost(s(), place, many()))),
              ),
              () => s().cash >= levelCost(s(), place, many()),
            ),
          ),
        ),
      );
    if (now.crew < 3)
      list.push(
        row(
          pic('tho', 'badge'),
          `Thuê ${CREW_NAMES[now.crew]?.toLowerCase()}`,
          dots(now.crew, 3),
          priced(
            live,
            desk,
            () => crewCost(s(), place),
            () => desk.act({ act: 'crew', place }),
          ),
        ),
      );
    const line = SHOP.lines[now.line];
    if (now.crew >= 3 && line)
      list.push(
        row(
          pic('may', 'badge'),
          LINE_NAMES[now.line] ?? '',
          live.text(el('small'), () =>
            (shop()?.level ?? 0) >= line.at ? 'Làm nhanh gấp đôi' : `Cần ${line.at} quầy`,
          ),
          priced(
            live,
            desk,
            () => lineCost(s(), place),
            () => desk.act({ act: 'line', place }),
            () => (shop()?.level ?? 0) >= line.at,
          ),
        ),
      );
    if ((s().counts.ban ?? 0) > 5) {
      const tools = UPGRADE_IDS.filter(
        (id) =>
          up(s(), id) < UPGRADES[id].max &&
          (upgradeCost(s(), id) < s().run * 12 + 800 || up(s(), id) > 0),
      );
      if (tools.length) list.push(el('h3', {}, 'Đồ nghề'));
      for (const id of tools)
        list.push(
          row(
            null,
            UPGRADES[id].name,
            el('small', {}, UPGRADES[id].text, up(s(), id) ? ` · đã có ${up(s(), id)}` : ''),
            priced(
              live,
              desk,
              () => upgradeCost(s(), id),
              () => desk.act({ act: 'upgrade', id }),
            ),
          ),
        );
    }
    return list;
  },
};

const tags = (id: FillId) =>
  el('span', { class: 'tags' }, ...FILLINGS[id].tags.map((tag) => pic(tagIcon(tag))));

const kep: Page = {
  title: 'Kẹp bánh',
  icon: 'kep',
  shown: () => true,
  key: (state, desk) =>
    [
      desk.book(),
      state.fills,
      state.book.length,
      JSON.stringify(state.hints),
      slots(state),
      desk.book() ? '' : desk.draft().join(),
    ].join('/'),
  build(live, desk) {
    const s = desk.state;
    const head = el(
      'div',
      { class: 'switch' },
      el('button', { class: desk.book() ? '' : 'on', onclick: () => desk.setBook(false) }, 'Nhân'),
      el(
        'button',
        { class: desk.book() ? 'on book' : 'book', onclick: () => desk.setBook(true) },
        `Sổ món ${s().book.length}/${COMBOS.length}`,
      ),
    );
    return [head, ...(desk.book() ? bookPage(desk) : fillPage(live, desk))];
  },
};

function fillPage(live: Live, desk: Desk): Child[] {
  const s = desk.state;
  const draft = desk.draft();
  const mine = FILL_IDS.filter((id) => has(s().fills, id));
  const next = FILL_IDS.filter((id) => !has(s().fills, id)).slice(0, 3);
  return [
    el(
      'p',
      { class: 'room' },
      el('b', {}, `${draft.length}/${slots(s())}`),
      ' nhân',
      draft.length
        ? el('button', { class: 'clear', onclick: () => desk.setDraft([]) }, pic('don'), 'Dọn')
        : null,
    ),
    el(
      'div',
      { class: 'fills' },
      ...mine.map((id) =>
        el(
          'button',
          { class: draft.includes(id) ? 'fill on' : 'fill', onclick: () => desk.toggle(id) },
          img(foodUrl(id)),
          el('span', {}, FILLINGS[id].name),
          tags(id),
        ),
      ),
      ...next.map((id, i) =>
        i === 0
          ? live.able(
              el(
                'button',
                { class: 'fill new', onclick: () => desk.act({ act: 'fill', id }) },
                img(foodUrl(id)),
                el('span', {}, FILLINGS[id].name),
                live.text(el('b'), () => money(fillCost(s(), id))),
              ),
              () => s().cash >= fillCost(s(), id),
            )
          : el(
              'div',
              { class: 'fill far' },
              img(foodUrl(id)),
              el('span', {}, FILLINGS[id].name),
              el('b', {}, money(fillCost(s(), id))),
            ),
      ),
    ),
  ];
}

function bookPage(desk: Desk): Child[] {
  const state = desk.state();
  const all = COMBOS.map((combo, i) => ({ combo, i, need: COMBO_MASKS[i] as number }));
  const found = all.filter(({ i }) => state.book.includes(i));
  const open = all
    .filter(({ i }) => !state.book.includes(i))
    .map((it) => ({ ...it, lacks: size(it.need & ~state.fills) }))
    .filter(
      ({ i, lacks }) =>
        lacks === 0 || (lacks === 1 && size(COMBO_MASKS[i] as number) > 2) || state.hints[i],
    )
    .sort((a, b) => a.lacks - b.lacks || a.i - b.i);
  const later = COMBOS.length - found.length - open.length;
  return [
    ...open.map(({ combo, i, need }) => {
      const told = state.hints[i] ?? 0;
      return el(
        'div',
        { class: 'dish' },
        el('p', {}, combo.riddle),
        el(
          'div',
          { class: 'needs' },
          ...fillsOf(told).map((id) => img(foodUrl(id), '', FILLINGS[id].name)),
          ...Array.from({ length: size(need & ~told) }, () => el('i', { class: 'what' }, '?')),
        ),
      );
    }),
    later ? el('p', { class: 'later' }, `Còn ${later} món cần nhân mới`) : null,
    ...found
      .sort((a, b) => b.combo.times - a.combo.times)
      .map(({ combo, need }) =>
        el(
          'button',
          {
            class: 'dish found',
            onclick: () => {
              if (!(need & ~state.fills) && size(need) <= slots(state))
                desk.setDraft([...combo.needs]);
              desk.setBook(false);
            },
          },
          el('span', { class: 'top' }, el('b', {}, combo.name), el('em', {}, times(combo.times))),
          el(
            'div',
            { class: 'needs' },
            ...combo.needs.map((id) =>
              img(foodUrl(id), has(state.fills, id) ? '' : 'lack', FILLINGS[id].name),
            ),
          ),
          el('small', {}, combo.tale),
        ),
      ),
  ];
}

const chuoi: Page = {
  title: 'Chuỗi tiệm',
  icon: 'chuoi',
  shown: (state) => (state.counts.tiem ?? 1) > 1 || state.run > 3000,
  calls: (state) => state.shops.length < PLACES.length && state.cash >= openCost(state),
  key: (state, desk) => [state.shops.map((shop) => shop.menu), desk.place()].join('/'),
  build(live, desk) {
    const s = desk.state;
    const n = s().shops.length;
    const next = PLACES[n];
    const list: Child[] = [];
    if (next)
      list.push(
        el(
          'div',
          { class: 'next' },
          el('b', {}, next.name),
          el('small', {}, next.hello),
          chips(n),
          live.able(
            el(
              'button',
              { class: 'price wide', onclick: () => desk.act({ act: 'open' }) },
              el('span', {}, 'Mở tiệm'),
              live.text(el('b'), () => money(openCost(s()))),
            ),
            () => s().cash >= openCost(s()),
          ),
        ),
      );
    for (let place = n - 1; place >= 0; place--) {
      const shop = s().shops[place];
      const at = PLACES[place];
      if (!shop || !at) continue;
      list.push(
        el(
          'button',
          { class: place === desk.place() ? 'shop on' : 'shop', onclick: () => desk.visit(place) },
          img(breadUrl(shop.menu), 'bread'),
          el(
            'span',
            { class: 'what' },
            el('b', {}, at.name),
            live.text(el('small'), () => `${s().shops[place]?.level} quầy`),
            chips(place),
          ),
          live.text(el('em'), () =>
            shopIncome(s(), place) ? `+${money(shopIncome(s(), place))}/s` : 'thiếu thợ',
          ),
        ),
      );
    }
    const far = PLACES.length - n - 1;
    if (far > 0) list.push(el('p', { class: 'later' }, `Còn ${far} nơi nữa`));
    return list;
  },
};

const chips = (place: number) =>
  el(
    'span',
    { class: 'chips' },
    ...fancies(place).map((f) =>
      el(
        'span',
        { class: `chip ${f.good ? 'love' : 'hate'}` },
        f.text,
        ...f.tags.flatMap((tag) => [pic(tagIcon(tag)), TAG_NAMES[tag]]),
      ),
    ),
  );

const khach: Page = {
  title: 'Khách quen',
  icon: 'khach',
  shown: (state) => Object.keys(state.hearts).length > 0,
  key: (state) => JSON.stringify(state.hearts),
  build(_live, desk) {
    const state = desk.state();
    const met = REGULAR_IDS.filter((id) => state.hearts[id] !== undefined);
    return [
      ...met.map((id) => {
        const who = REGULARS[id];
        const hearts = state.hearts[id] ?? 0;
        const told = STORY_AT.filter((n) => hearts >= n).length;
        const gift = GIFTS[who.gift];
        const share = hearts * gift.each * 100;
        const about = gift.text.startsWith('giảm ')
          ? `Giảm ${number(Math.round(share))}% ${gift.text.slice(5)}`
          : `+${number(Math.round(share))}% ${gift.text}`;
        return el(
          'div',
          { class: 'friend' },
          img(faceUrl(id, hearts >= 6 ? 'glad' : 'calm'), 'face'),
          el(
            'div',
            { class: 'what' },
            el('b', {}, who.name),
            el(
              'span',
              { class: 'hearts', label: `${hearts} tim` },
              ...Array.from({ length: HEARTS }, (_, i) => pic('khach', i < hearts ? 'on' : '')),
            ),
            hearts ? el('small', { class: 'gift' }, about) : null,
            ...who.story.slice(0, told).map((line) => el('p', {}, line)),
          ),
        );
      }),
      met.length < REGULAR_IDS.length
        ? el('p', { class: 'later' }, `Còn ${REGULAR_IDS.length - met.length} người chưa ghé`)
        : null,
    ];
  },
};

const AUTOS = { tu: 'tu', bep: 'bep' } as const;

const dau: Page = {
  title: 'Nhượng quyền',
  icon: 'dau',
  shown: (state) => state.allMarks > 0 || marksFor(state) > 0,
  calls: (state) =>
    ripe(state) ||
    PERK_IDS.some((id) => perk(state, id) < PERKS[id].max && state.marks >= perkCost(state, id)),
  key: (state) =>
    [
      state.marks,
      JSON.stringify(state.perks),
      JSON.stringify(state.auto),
      marksFor(state) > 0,
    ].join('/'),
  build(live, desk) {
    const s = desk.state;
    let sure = false;
    const sell: HTMLButtonElement = el('button', {
      class: 'price wide',
      onclick: () => {
        if (!marksFor(s())) return;
        if (sure) desk.act({ act: 'franchise' });
        else {
          sure = true;
          sell.classList.add('sure');
          word.textContent = 'Chạm lần nữa để bán';
        }
      },
    });
    const word = el('span', {}, 'Bán thương hiệu');
    sell.append(
      word,
      live.text(el('b'), () => `+${number(marksFor(s()))} dấu`),
    );
    live.able(sell, () => marksFor(s()) > 0);
    return [
      el(
        'div',
        { class: 'stamps' },
        pic('dau'),
        el('b', {}, number(s().marks)),
        el(
          'small',
          {},
          s().allMarks
            ? `dấu son · giá bán ${times(1 + FRANCHISE.each * s().allMarks)}`
            : 'dấu son',
        ),
      ),
      el(
        'p',
        { class: 'deal' },
        'Trở lại với một chiếc xe ở đầu hẻm. Giữ sổ món, khách quen, dấu son.',
      ),
      sell,
      el('h3', {}, 'Bí quyết nhà'),
      ...PERK_IDS.map((id) => {
        const it = PERKS[id];
        const have = perk(s(), id);
        const name = el('b', {}, it.name);
        const sub = el('small', {}, it.text, it.max > 1 && have ? ` · ${have}/${it.max}` : '');
        if (have >= it.max) {
          if (!(id in AUTOS)) return row(null, name, sub, pic('xong', 'full'), 'had');
          const auto = AUTOS[id as keyof typeof AUTOS];
          const on = s().auto[auto];
          return row(
            null,
            name,
            sub,
            el(
              'button',
              {
                class: on ? 'toggle on' : 'toggle',
                onclick: () => desk.act({ act: 'auto', id: auto, on: !on }),
              },
              on ? 'Bật' : 'Tắt',
            ),
            'had',
          );
        }
        const cost = perkCost(s(), id);
        return row(
          null,
          name,
          sub,
          live.able(
            el(
              'button',
              { class: 'price mark', onclick: () => desk.act({ act: 'perk', id }) },
              pic('dau'),
              el('b', {}, number(cost)),
            ),
            () => s().marks >= cost,
          ),
        );
      }),
    ];
  },
};

export const PAGES: Record<Tab, Page> = { quay, kep, chuoi, khach, dau };
