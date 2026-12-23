/** The pages of the book: orders, fields, workshops, market, purchases and the family. */
import {
  CROP_IDS,
  CROPS,
  type CropId,
  CUSTOMER_IDS,
  CUSTOMERS,
  IN_SEASON,
  ITEMS,
  type Item,
  PERK_IDS,
  PERKS,
  RECIPES,
  type Recipe,
  STATION_IDS,
  STATIONS,
  type StationId,
  UPGRADE_IDS,
  UPGRADES,
} from '../server/game/content.js';
import { canFeed, jobOf, seasonPace, yieldOf } from '../server/game/farm.js';
import { cap, seasonOf, up, worth } from '../server/game/house.js';
import { DUTIES, type Duty, type Input, type State } from '../server/game/model.js';
import { goldFor, landCost, perkCost, upgradeCost } from '../server/game/rules.js';
import { loyalty, quote } from '../server/game/trade.js';
import { CREW, FIELD, HEIR, ORDERS, WORKS } from '../server/game/tuning.js';
import {
  buildCost,
  HALTS,
  haltOf,
  hireCost,
  mainOf,
  paceOf,
  recipesOf,
  sizeOf,
  tierOf,
  timeOf,
} from '../server/game/works.js';
import { money, number } from './format.js';
import { type Desk, orderCards } from './hud.js';
import { CROP_ICON, type IconId } from './icons.js';
import { el, type Live, pic } from './live.js';
import { opensAt } from './words.js';

/** What the player has picked: it outlives a panel being closed. */
export interface Picks {
  seed: CropId;
  plot: number | null;
  station: StationId | null;
  item: Item | null;
  branch: 'ruong' | 'xuong' | 'ban';
  heir: boolean;
}

type Build = (live: Live, desk: Desk, picks: Picks) => HTMLElement[];

/** A button with a price on it. */
export function buy(
  live: Live,
  desk: Desk,
  text: string,
  cost: () => number,
  input: Input,
  icon?: IconId,
) {
  const button = el(
    'button',
    { class: 'buy', onclick: () => desk.act(input) },
    icon && pic(icon),
    el('span', {}, text),
    live.text(el('b'), () => money(cost())),
  );
  return live.able(button, () => desk.state().cash >= cost());
}

const row = (name: string, ...more: (HTMLElement | false | null)[]) =>
  el('div', { class: 'row' }, el('span', { class: 'cap' }, name), ...more);

const DUTY: Record<Duty, { name: string; icon: IconId }> = {
  cay: { name: 'Cày', icon: 'ui:cuoc' },
  gieo: { name: 'Gieo', icon: 'ui:gieo' },
  tuoi: { name: 'Tưới', icon: 'ui:nuoc' },
  sau: { name: 'Bắt sâu', icon: 'ui:sau' },
  gat: { name: 'Gặt', icon: 'do:liem' },
  bon: { name: 'Bón rơm', icon: 'ui:bon' },
};

const JOB_NAMES = {
  cay: 'Cần cày',
  gieo: 'Chờ gieo',
  tuoi: 'Cần nước',
  sau: 'Có sâu',
  gat: 'Chín rồi',
};

/** One column of a page. */
const column = (...parts: (HTMLElement | false)[]) => el('div', { class: 'column' }, ...parts);

const orders: Build = (live, desk) => [orderCards(live, desk)];

const fields: Build = (live, desk, picks) => {
  const s = desk.state;
  const known = CROP_IDS.filter((c) => CROPS[c].level <= s().level);
  const next = CROP_IDS.find((c) => CROPS[c].level > s().level);
  const seeds = el('div', { class: 'seeds' });
  for (const id of known) {
    const crop = CROPS[id];
    const pace = seasonPace(s(), id);
    const card = el(
      'button',
      {
        class: 'seed',
        onclick: () => {
          picks.seed = id;
          if (picks.plot !== null) desk.act({ act: 'plan', plot: picks.plot, crop: id });
        },
      },
      pic(CROP_ICON[id]),
      el('b', {}, crop.name),
      el(
        'small',
        {},
        `${Math.round(crop.grow / pace)} giây · ${crop.seed ? money(crop.seed) : 'giống sẵn'}`,
      ),
      pace >= 1.15 && el('em', { class: 'good' }, 'Hợp mùa'),
      pace <= 0.75 && el('em', { class: 'bad' }, 'Trái mùa'),
      id === 'dau' && pace < 1.15 && pace > 0.75 && el('em', { class: 'good' }, 'Bổ đất'),
    );
    seeds.append(live.flag(card, 'on', () => picks.seed === id));
  }
  if (next)
    seeds.append(
      el(
        'div',
        { class: 'seed locked' },
        pic(CROP_ICON[next]),
        el('b', {}, CROPS[next].name),
        el('small', {}, `Cấp ${CROPS[next].level}`),
      ),
    );
  const all = el(
    'button',
    { class: 'plain', onclick: () => desk.act({ act: 'plan', plot: null, crop: picks.seed }) },
    live.text(el('span'), () => `Gieo ${CROPS[picks.seed].name.toLowerCase()} cả ruộng`),
  );
  const feedAll = live.able(
    el(
      'button',
      {
        class: 'plain',
        onclick: () => {
          for (const [i, plot] of s().plots.entries())
            if (plot.soil < 70) desk.act({ act: 'feed', plot: i });
        },
      },
      pic('ui:bon'),
      el('span', {}, 'Bón thửa bạc màu'),
    ),
    () => s().plots.some((p) => p.soil < 70 && canFeed(s(), p)),
  );
  const about = live.part(
    el('div', { class: 'about' }),
    () => String(picks.plot),
    (inner) => {
      const at = picks.plot;
      if (at === null || !s().plots[at]) return [];
      const plot = () => s().plots[at] ?? (s().plots[0] as State['plots'][number]);
      const gauge = (name: string, color: string, read: () => number) => {
        const fill = el('i', { class: color });
        inner.fill(fill, () => read() / 100);
        return el(
          'div',
          { class: 'gauge' },
          el('span', {}, name),
          el('span', { class: 'track' }, fill),
          inner.text(el('b'), () => `${Math.round(read())}%`),
        );
      };
      return [
        el(
          'div',
          { class: 'head' },
          inner.text(el('b'), () => {
            const p = plot();
            const job = jobOf(p);
            const name =
              p.stage === 'grow' || p.stage === 'ripe'
                ? p.crop
                  ? CROPS[p.crop].name
                  : ''
                : `Thửa ${at + 1}`;
            return job ? `${name} · ${JOB_NAMES[job]}` : `${name} · ${Math.floor(p.grown * 100)}%`;
          }),
          inner.text(el('span'), () => {
            const p = plot();
            return p.stage === 'grow' || p.stage === 'ripe'
              ? `Được chừng ${number(Math.round(yieldOf(s(), p)))}`
              : '';
          }),
        ),
        gauge('Nước', 'blue', () => plot().water),
        gauge('Màu mỡ', 'brown', () => plot().soil),
        inner.able(
          el(
            'button',
            { class: 'plain', onclick: () => desk.act({ act: 'feed', plot: at }) },
            pic('rom'),
            el('span', {}, `Bón ${FIELD.straw} rơm`),
          ),
          () => canFeed(s(), plot()),
        ),
      ];
    },
  );
  const crew = live.part(
    el('div', { class: 'crew' }),
    () => `${s().level > 1}:${s().crew > 0}`,
    (inner) => {
      if (s().level < 2) return [];
      return [
        inner.text(el('h3'), () =>
          s().crew
            ? `Người làm: ${s().hands.length} ngoài ruộng, ${s().crew - s().hands.length} ở xưởng`
            : 'Người làm',
        ),
        s().crew > 0 &&
          el(
            'div',
            { class: 'duties' },
            ...DUTIES.map((duty) =>
              inner.flag(
                el(
                  'button',
                  {
                    class: 'duty',
                    onclick: () => desk.act({ act: 'duty', duty, on: !s().duties[duty] }),
                  },
                  pic(DUTY[duty].icon),
                  el('span', {}, DUTY[duty].name),
                ),
                'on',
                () => s().duties[duty],
              ),
            ),
          ),
        s().crew < CREW.top &&
          buy(inner, desk, 'Thuê thêm người', () => hireCost(s()), { act: 'hire' }, 'ui:nguoi'),
      ];
    },
  );
  const land = live.part(
    el('div'),
    () => String(s().plots.length),
    (inner) =>
      s().plots.length < FIELD.plots
        ? [
            buy(
              inner,
              desk,
              `Mua thửa thứ ${s().plots.length + 1}`,
              () => landCost(s()),
              { act: 'land' },
              'ui:dat',
            ),
          ]
        : [],
  );
  return [column(seeds, el('div', { class: 'pair' }, all, feedAll), land), column(about, crew)];
};

const goods = (bag: Recipe['takes']) =>
  (Object.entries(bag) as [Item, number][]).map(([item, n]) =>
    el('span', { class: 'part', title: ITEMS[item].name }, pic(item), el('b', {}, String(n))),
  );

export const statusOf = (state: State, id: StationId) => {
  const halt = haltOf(state, id);
  if (halt) return HALTS[halt];
  return RECIPES[
    (state.works[id]?.done ?? -1) >= 0
      ? (state.works[id]?.batch ?? 'xoi')
      : (state.works[id]?.recipe ?? 'xoi')
  ].name;
};

const workshops: Build = (live, desk, picks) => {
  const s = desk.state;
  const id = picks.station;
  if (id) return workshop(live, desk, picks, id);
  const list = el('div', { class: 'list' });
  for (const station of STATION_IDS) {
    const { name, level } = STATIONS[station];
    if (!s().works[station]) {
      if (level > s().level + 2) continue;
      list.append(
        level > s().level
          ? el(
              'div',
              { class: 'line locked' },
              pic(`xuong:${station}`),
              el('b', {}, name),
              el('small', {}, `Cấp ${level}`),
            )
          : el(
              'div',
              { class: 'line new' },
              pic(`xuong:${station}`),
              el('b', {}, name),
              buy(live, desk, 'Dựng', () => buildCost(s(), station), { act: 'build', station }),
            ),
      );
      continue;
    }
    const bar = el('i');
    live.fill(bar, () => {
      const works = s().works[station];
      return works && works.done >= 0 ? works.done / timeOf(works.batch, works.size) : 0;
    });
    const line = el(
      'button',
      {
        class: 'line',
        onclick: () => {
          picks.station = station;
        },
      },
      pic(`xuong:${station}`),
      el(
        'span',
        { class: 'names' },
        live.text(el('b'), () => `${name} ${s().works[station]?.level ?? 1}`),
        live.text(el('small'), () => statusOf(s(), station)),
      ),
      !STATIONS[station].alone &&
        live.text(el('span', { class: 'heads' }), () =>
          '●'.repeat(s().works[station]?.crew ?? 0).padEnd(WORKS.crew, '○'),
        ),
      el('span', { class: 'track' }, bar),
    );
    live.flag(line, 'idle', () => haltOf(s(), station) !== null);
    list.append(line);
  }
  return [list];
};

function workshop(live: Live, desk: Desk, picks: Picks, id: StationId): HTMLElement[] {
  const s = desk.state;
  const { name, tiers, alone, level: opens } = STATIONS[id];
  const back = el(
    'button',
    {
      class: 'back',
      onclick: () => {
        picks.station = null;
      },
    },
    '‹ Các xưởng',
  );
  const works = s().works[id];
  if (!works) {
    return [
      back,
      el(
        'div',
        { class: 'big' },
        pic(`xuong:${id}`),
        el(
          'div',
          {},
          el('h2', {}, name),
          el(
            'small',
            {},
            `Làm được ${
              recipesOf(s(), id)
                .map((r) => ITEMS[mainOf(r)].name.toLowerCase())
                .join(', ') || 'món mới'
            }`,
          ),
        ),
      ),
      s().level >= opens
        ? buy(live, desk, 'Dựng', () => buildCost(s(), id), { act: 'build', station: id })
        : el('p', { class: 'cap' }, `Mở ở cấp ${opens}`),
    ];
  }
  const now = () => s().works[id] ?? works;
  const bar = el('i');
  live.fill(bar, () => (now().done >= 0 ? now().done / timeOf(now().batch, now().size) : 0));
  const head = el(
    'div',
    { class: 'big' },
    pic(`xuong:${id}`),
    el(
      'div',
      {},
      live.text(el('h2'), () => `${tiers[tierOf(now().level)]} · cấp ${now().level}`),
      live.flag(
        live.text(el('small'), () => statusOf(s(), id)),
        'warn',
        () => haltOf(s(), id) !== null,
      ),
      el('span', { class: 'track' }, bar),
    ),
    live.flag(
      el(
        'button',
        {
          class: 'switch',
          label: 'Bật hoặc tắt xưởng',
          onclick: () => desk.act({ act: 'switch', station: id, on: !now().on }),
        },
        el('i'),
      ),
      'on',
      () => now().on,
    ),
  );
  const recipes = el(
    'div',
    { class: 'recipes' },
    ...recipesOf(s(), id).map((r) => {
      const recipe: Recipe = RECIPES[r];
      const card = el(
        'button',
        { class: 'recipe', onclick: () => desk.act({ act: 'recipe', station: id, recipe: r }) },
        el('span', { class: 'title' }, recipe.name),
        el(
          'span',
          { class: 'parts' },
          ...goods(recipe.takes),
          recipe.cost > 0 &&
            el('span', { class: 'part' }, pic('ui:tien'), el('b', {}, money(recipe.cost))),
          el('i', { class: 'arrow' }, '→'),
          ...goods(recipe.makes),
        ),
      );
      return live.flag(card, 'on', () => now().recipe === r);
    }),
  );
  const crew =
    !alone &&
    row(
      'Người làm',
      el(
        'span',
        { class: 'steps' },
        live.able(
          el(
            'button',
            { label: 'Bớt người', onclick: () => desk.act({ act: 'post', station: id, by: -1 }) },
            '−',
          ),
          () => now().crew > 0,
        ),
        live.text(el('b'), () => `${now().crew}/${WORKS.crew}`),
        live.able(
          el(
            'button',
            { label: 'Thêm người', onclick: () => desk.act({ act: 'post', station: id, by: 1 }) },
            '+',
          ),
          () => now().crew < WORKS.crew && s().hands.length > 0,
        ),
      ),
      live.text(el('small'), () => `${s().hands.length} người đang ngoài ruộng`),
    );
  const speed = row(
    'Mỗi mẻ',
    live.text(el('b'), () => {
      const pace = paceOf(s(), id);
      return pace > 0
        ? `${(timeOf(now().recipe, sizeOf(now().level)) / pace).toFixed(1).replace('.', ',')} giây`
        : 'đang chờ';
    }),
    live.text(el('small'), () =>
      sizeOf(now().level) > 1 ? `mẻ to gấp ${sizeOf(now().level)}` : '',
    ),
  );
  const third = () => Math.round(cap(s()) / 4);
  const stops = row(
    'Dừng khi có',
    el(
      'span',
      { class: 'chips' },
      ...[1, 2, 0].map((k) =>
        live.flag(
          live.text(
            el('button', {
              onclick: () => desk.act({ act: 'stop', station: id, at: k * third() }),
            }),
            () => (k ? number(k * third()) : 'đầy kho'),
          ),
          'on',
          () => now().stop === k * third(),
        ),
      ),
    ),
  );
  const raise = live.part(
    el('div'),
    () => String(now().level),
    (inner) => {
      const { level } = now();
      if (level >= WORKS.top) return [];
      const bigger = tierOf(level + 1) > tierOf(level);
      return [
        buy(
          inner,
          desk,
          bigger
            ? `Lên ${tiers[tierOf(level + 1)]?.toLowerCase()}, mẻ to gấp đôi`
            : 'Nâng cấp, nhanh hơn 34%',
          () => buildCost(s(), id),
          { act: 'raise', station: id },
          'ui:len',
        ),
      ];
    },
  );
  const poke =
    id !== 'san-phoi' &&
    el(
      'button',
      { class: 'poke', onclick: () => desk.act({ act: 'poke', station: id }) },
      pic('do:tay'),
      el('span', {}, 'Tự tay làm'),
    );
  return [column(back, head, crew, speed, stops, poke, raise), column(recipes)];
}

const market: Build = (live, desk, picks) => {
  const s = desk.state;
  const known = [...s().known].sort((a, b) => ITEMS[b].price - ITEMS[a].price);
  if (!known.length) return [el('p', { class: 'cap' }, 'Kho còn trống.')];
  picks.item ??= known.find((item) => s().store[item] > 0) ?? known[0] ?? null;
  const shelf = el('div', { class: 'shelf' });
  for (const item of known) {
    const level = el('i');
    live.fill(level, () => s().store[item] / cap(s()));
    const card = el(
      'button',
      {
        class: 'good',
        title: ITEMS[item].name,
        onclick: () => {
          picks.item = item;
        },
      },
      pic(item),
      live.text(el('b'), () => number(s().store[item])),
      live.text(el('small'), () => money(worth(s(), item) * s().market[item])),
      el('span', { class: 'track' }, level),
    );
    live.flag(card, 'on', () => picks.item === item);
    live.flag(card, 'none', () => s().store[item] === 0);
    live.flag(card, 'full', () => s().store[item] >= cap(s()));
    live.flag(
      card,
      'hot',
      () => s().hot === item || (IN_SEASON[seasonOf(s())]?.includes(item) ?? false),
    );
    live.flag(card, 'low', () => s().market[item] < 0.6);
    live.flag(card, 'auto', () => s().keep[item] !== undefined);
    shelf.append(card);
  }
  const sale = live.part(
    el('div', { class: 'sale' }),
    () => `${picks.item}:${up(s(), 'co-hang')}`,
    (inner) => {
      const item = picks.item;
      if (!item) return [];
      const have = () => s().store[item];
      const lot = (text: string, n: () => number) =>
        inner.able(
          el(
            'button',
            {
              class: 'sell',
              onclick: () => n() > 0 && desk.act({ act: 'sell', item, count: n() }),
            },
            el('span', {}, text),
            inner.text(el('b'), () => money(quote(s(), item, Math.max(0, n())).cash)),
          ),
          () => n() > 0,
        );
      const price = el('i');
      inner.fill(price, () => s().market[item]);
      const season = IN_SEASON[seasonOf(s())]?.includes(item);
      return [
        el(
          'div',
          { class: 'head' },
          pic(item),
          el('b', {}, ITEMS[item].name),
          inner.text(el('span'), () =>
            s().hot === item ? 'Đang sốt hàng' : season ? 'Đúng mùa' : '',
          ),
        ),
        el(
          'div',
          { class: 'gauge' },
          el('span', {}, 'Giá chợ'),
          el('span', { class: 'track' }, price),
          inner.text(el('b'), () => `${Math.round(s().market[item] * 100)}%`),
        ),
        el(
          'div',
          { class: 'lots' },
          lot('10', () => Math.min(10, have())),
          lot('Một nửa', () => Math.floor(have() / 2)),
          lot('Hết', () => have()),
        ),
        up(s(), 'co-hang') > 0 &&
          row(
            'Tự bán, giữ lại',
            el(
              'span',
              { class: 'chips' },
              ...([null, 0, 1, 2] as const).map((k) => {
                const keep = () => (k === null ? null : Math.round((cap(s()) * k) / 4));
                return inner.flag(
                  inner.text(
                    el('button', { onclick: () => desk.act({ act: 'keep', item, count: keep() }) }),
                    () => (k === null ? 'tắt' : number(keep() ?? 0)),
                  ),
                  'on',
                  () => (s().keep[item] ?? null) === keep(),
                );
              }),
            ),
          ),
      ];
    },
  );
  return [
    column(
      sale,
      live.text(el('p', { class: 'cap' }), () => `Kho chứa được ${number(cap(s()))} mỗi loại`),
    ),
    column(shelf),
  ];
};

const BRANCHES = [
  ['ruong', 'Ruộng'],
  ['xuong', 'Xưởng'],
  ['ban', 'Buôn bán'],
] as const;

const purchases: Build = (live, desk, picks) => {
  const s = desk.state;
  const pages = el(
    'div',
    { class: 'pages' },
    ...BRANCHES.map(([id, name]) =>
      live.flag(
        el(
          'button',
          {
            onclick: () => {
              picks.branch = id;
            },
          },
          name,
        ),
        'on',
        () => picks.branch === id,
      ),
    ),
  );
  const list = el('div', { class: 'list' });
  const of = UPGRADE_IDS.filter(
    (id) => UPGRADES[id].branch === picks.branch && UPGRADES[id].level <= s().level + 2,
  );
  const done = (id: (typeof of)[number]) => up(s(), id) >= UPGRADES[id].max;
  for (const id of [...of].sort((a, b) => Number(done(a)) - Number(done(b)))) {
    const { name, text, max, level } = UPGRADES[id];
    const have = up(s(), id);
    const locked = level > s().level;
    list.append(
      el(
        'div',
        { class: `upgrade${locked ? ' locked' : ''}${done(id) ? ' done' : ''}` },
        pic(`do:${id}`),
        el(
          'div',
          { class: 'names' },
          el('b', {}, name, max > 1 && el('span', { class: 'pips' }, `${have}/${max}`)),
          el('small', {}, text),
        ),
        locked
          ? el('small', { class: 'when' }, `Cấp ${level}`)
          : done(id)
            ? el('small', { class: 'when' }, 'Đủ rồi')
            : buy(live, desk, '', () => upgradeCost(s(), id), { act: 'upgrade', id }),
      ),
    );
  }
  return [pages, list];
};

const family: Build = (live, desk, picks) => {
  const s = desk.state;
  const { level, born } = s();
  const gold = () => goldFor(s());
  const soon = opensAt(level + 1);
  const parts: HTMLElement[] = [
    el(
      'div',
      { class: 'big' },
      pic('ui:nha'),
      el(
        'div',
        {},
        el('h2', {}, `Đời thứ ${born}`),
        live.text(el('small'), () => `Danh tiếng cả nhà: ${number(s().allFame)}`),
      ),
    ),
  ];
  if (soon.length)
    parts.push(
      el('h3', {}, `Cấp ${level + 1} sẽ mở`),
      el('div', { class: 'soon' }, ...soon.map((n) => el('span', {}, pic(n.icon), n.text))),
    );
  if (level >= HEIR.level - 2 || born > 1) {
    const heirs = el('div', { class: 'heirs' });
    if (level >= HEIR.level) {
      heirs.append(
        live.part(
          el('div'),
          () => String(picks.heir),
          (inner) =>
            picks.heir
              ? [
                  el(
                    'p',
                    {},
                    'Con cháu làm lại từ ba thửa ruộng. Ruộng, xưởng, tiền và kho hiện có sẽ để lại hết, chỉ giữ hạt vàng và bí quyết.',
                  ),
                  el(
                    'div',
                    { class: 'pair' },
                    el(
                      'button',
                      {
                        class: 'plain',
                        onclick: () => {
                          picks.heir = false;
                        },
                      },
                      'Để sau',
                    ),
                    el(
                      'button',
                      {
                        class: 'buy',
                        onclick: () => {
                          picks.heir = false;
                          desk.act({ act: 'heir' });
                        },
                      },
                      pic('ui:vang'),
                      inner.text(el('span'), () => `Truyền, lấy ${gold()} hạt vàng`),
                    ),
                  ),
                ]
              : [
                  el(
                    'button',
                    {
                      class: 'buy',
                      onclick: () => {
                        picks.heir = true;
                      },
                    },
                    pic('ui:vang'),
                    el('span', {}, 'Truyền ruộng cho đời sau'),
                    inner.text(el('b'), () => `+${gold()}`),
                  ),
                ],
        ),
      );
    } else
      heirs.append(
        el(
          'p',
          { class: 'cap' },
          `Từ cấp ${HEIR.level}, bạn truyền ruộng cho đời sau được để lấy hạt vàng.`,
        ),
      );
    parts.push(heirs);
  }
  if (born > 1 || s().gold > 0) {
    parts.push(live.text(el('h3'), () => `Bí quyết gia truyền · ${s().gold} hạt vàng`));
    const list = el('div', { class: 'list' });
    for (const id of PERK_IDS) {
      const { name, text, max } = PERKS[id];
      const have = s().perks[id] ?? 0;
      list.append(
        el(
          'div',
          { class: `upgrade${have >= max ? ' done' : ''}` },
          pic('ui:vang'),
          el(
            'div',
            { class: 'names' },
            el('b', {}, name, el('span', { class: 'pips' }, `${have}/${max}`)),
            el('small', {}, text),
          ),
          have >= max
            ? el('small', { class: 'when' }, 'Đủ rồi')
            : live.able(
                el(
                  'button',
                  { class: 'buy', onclick: () => desk.act({ act: 'perk', id }) },
                  el('b', {}, `${perkCost(s(), id)} hạt`),
                ),
                () => s().gold >= perkCost(s(), id),
              ),
        ),
      );
    }
    parts.push(list);
  }
  const met = CUSTOMER_IDS.filter((id) => CUSTOMERS[id].level <= level);
  const guests = column(
    el('h3', {}, 'Khách quen'),
    el(
      'div',
      { class: 'list' },
      ...met.map((id) => {
        const hearts = loyalty(s(), id);
        const fill = el('i');
        live.fill(fill, () => loyalty(s(), id) / ORDERS.loyalTop);
        return el(
          'div',
          { class: 'line' },
          pic(`khach:${id}`, 'face'),
          el(
            'span',
            { class: 'names' },
            el('b', {}, CUSTOMERS[id].name),
            el(
              'small',
              {},
              `${s().loyal[id] ?? 0} đơn · trả cao hơn chợ ${Math.round((CUSTOMERS[id].pays + hearts * ORDERS.loyal - 1) * 100)}%`,
            ),
          ),
          el('span', { class: 'track' }, fill),
        );
      }),
    ),
  );
  return [column(...parts), guests];
};

export const PANELS = {
  don: { title: 'Đơn hàng', build: orders, key: () => '' },
  ruong: {
    title: 'Ruộng',
    build: fields,
    key: (s: State) => `${s.level}:${seasonOf(s)}:${up(s, 'ret')}`,
  },
  xuong: {
    title: 'Xưởng',
    build: workshops,
    key: (s: State, p: Picks) => `${p.station}:${Object.keys(s.works)}:${s.level}`,
  },
  cho: { title: 'Chợ', build: market, key: (s: State) => String(s.known.length) },
  sam: {
    title: 'Sắm sửa',
    build: purchases,
    key: (s: State, p: Picks) => `${p.branch}:${s.level}:${JSON.stringify(s.ups)}`,
  },
  nha: {
    title: 'Nhà',
    build: family,
    key: (s: State) =>
      `${s.level}:${s.born}:${JSON.stringify(s.perks)}:${JSON.stringify(s.loyal)}:${s.gold > 0}`,
  },
} as const;
