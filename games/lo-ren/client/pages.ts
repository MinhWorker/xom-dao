/** Everything beside the canvas: the order, the bench with its shelf, the tools, the road and the notebook. */
import {
  ALLOYS,
  BATH,
  BEASTS,
  type Beast,
  CHARMS,
  coinsAt,
  FREE,
  GRIPS,
  HEROES,
  KIND,
  LANDS,
  landOf,
  levelAt,
  METALS,
  PER_LAND,
  ROWS,
  SIGN,
  scalesAt,
  TOOLS,
} from '../server/game/content.js';
import {
  alloysIn,
  fromOf,
  metalOf,
  nameOf,
  priceOf,
  statsOf,
  steady,
} from '../server/game/craft.js';
import {
  BATHS,
  type Bath,
  FINE,
  type Input,
  type Mix,
  STEPS,
  type State,
  type Stats,
  WISHED,
  WON,
} from '../server/game/model.js';
import {
  canForge,
  chance,
  costOf,
  meets,
  needsOf,
  reached,
  slotsOf,
  stockOf,
} from '../server/game/rules.js';
import { beast as beastArt } from './beasts.js';
import { el, pic } from './dom.js';
import { portrait } from './folk.js';
import { dataUrl } from './pictures.js';
import { drawWeapon, reach } from './steel.js';
import { ware } from './wares.js';
import {
  CHANCES,
  ELEMENT_NAMES,
  FAULTS,
  markWord,
  mid,
  STEP_NAMES,
  traitsOf,
  weaponName,
  wishSays,
  wishText,
} from './words.js';

export const picture = (svg: string, className = 'pic') => {
  const img = document.createElement('img');
  img.src = dataUrl(svg);
  img.alt = '';
  img.className = className;
  img.draggable = false;
  return img;
};
const wares = new Map<string, string>();
const wareUrl = (id: string) => {
  const known = wares.get(id) ?? ware(id);
  wares.set(id, known);
  return known;
};
export const icon = (id: string, className = 'pic') => picture(wareUrl(id), className);

/** A seal of a level: won, as wished, fine work. */
const SEALS = [
  {
    bit: WON,
    name: 'Thắng trận',
    art: 'M5 19L15 9M13 7l4 4M4 16l4 4M19 19L9 9M11 7L7 11M20 16l-4 4',
  },
  {
    bit: WISHED,
    name: 'Đúng ý khách',
    art: 'M12 20C4 14 4 6 8.500 6C11 6 12 8 12 9C12 8 13 6 15.500 6C20 6 20 14 12 20z',
  },
  {
    bit: FINE,
    name: 'Tay nghề',
    art: 'M12 4l2.400 5.200l5.600 .6l-4.200 3.800l1.200 5.600l-5 -2.900l-5 2.900l1.200 -5.600l-4.200 -3.800l5.600 -.6z',
  },
] as const;
const seal = (bit: number, on: boolean) => {
  const it = SEALS.find((s) => s.bit === bit);
  return pic(
    `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11"/><path d="${it?.art}"/></svg>`,
    on ? 'seal on' : 'seal',
  );
};
export const seals = (bits: number) =>
  el('span', { class: 'seals' }, ...SEALS.map((s) => seal(s.bit, (bits & s.bit) > 0)));

const sum = (id: 'xu' | 'vay', n: number | string, more = '') =>
  el('span', { class: `sum ${more}` }, icon(id), el('b', {}, String(n)));

const traits = (beast: Beast) =>
  el(
    'span',
    { class: 'traits' },
    ...traitsOf(beast).map((t) => el('span', { class: `trait ${t.tone}` }, t.text)),
  );

export type Page = 'bench' | 'tools' | 'road' | 'book';
type Shelf = 'metal' | 'grip' | 'charm' | 'bath';
const SHELVES: Record<Shelf, string> = {
  metal: 'Kim loại',
  grip: 'Cán',
  charm: 'Hệ',
  bath: 'Nước tôi',
};

export interface Say {
  act(input: Input): void;
  sound(name: 'tap' | 'put' | 'back' | 'page' | 'no'): void;
  open(page: Page | null): void;
  /** Starts the lesson over. */
  teach(): void;
}

export class Pages {
  open: Page | null = null;
  /** What is being put together. */
  readonly mix: Mix = { metals: [], grip: 'tre', charm: null, bath: 'nuoc' };
  private shelf: Shelf = 'metal';
  private looked: string | null = null;
  /** The bench starts empty, not from the last mix. */
  bare = false;

  constructor(
    private readonly home: HTMLElement,
    private readonly page: HTMLElement,
    private readonly purse: HTMLElement,
    private readonly say: Say,
  ) {}

  /** Draws what is open again. */
  draw(state: State) {
    this.drawPurse(state);
    this.home.hidden = this.open !== null;
    this.page.hidden = this.open === null;
    const scroll = this.page.querySelector('.scroll')?.scrollTop ?? 0;
    this.page.dataset.page = this.open ?? '';
    if (this.open === null) this.home.replaceChildren(...this.order(state));
    else if (this.open === 'bench') this.page.replaceChildren(...this.bench(state));
    else if (this.open === 'tools') this.page.replaceChildren(...this.tools(state));
    else if (this.open === 'road') this.page.replaceChildren(...this.road(state));
    else this.page.replaceChildren(...this.book(state));
    const list = this.page.querySelector('.scroll');
    if (list) list.scrollTop = scroll;
  }

  drawPurse(state: State) {
    this.purse.replaceChildren(sum('xu', state.coins), sum('vay', state.scales));
  }

  hide() {
    this.home.hidden = true;
    this.page.hidden = true;
  }

  private head(title: string) {
    return el(
      'header',
      { class: 'head' },
      el('button', {
        class: 'iron back',
        label: 'Về lò',
        html: '<svg viewBox="0 0 24 24"><path d="M15 4L7 12l8 8"/></svg>',
        onclick: () => this.say.open(null),
      }),
      el('h1', {}, title),
    );
  }

  // -------------------------------------------------------------- the order

  private order(state: State) {
    const { level } = state;
    const row = levelAt(level);
    const hero = HEROES[row.hero];
    const beast: Beast = BEASTS[row.beast];
    const kind = KIND[hero.kind];
    const old = state.seals[level] ?? 0;
    const pay = Math.round(
      coinsAt(level) * (1 + SIGN * (state.tools.hieu ?? 0)) * (old ? 0.35 : 1),
    );
    const nav = (page: Page, art: string, name: string, dot = false) =>
      el(
        'button',
        {
          class: dot ? 'iron nav dot' : 'iron nav',
          data: { page },
          onclick: () => this.say.open(page),
        },
        icon(art),
        el('span', {}, name),
      );
    const canBuy = TOOLS.some(
      (t) => (costOf(state, t.id) ?? Number.POSITIVE_INFINITY) <= state.scales,
    );
    return [
      el(
        'p',
        { class: 'bubble' },
        el('b', {}, hero.name),
        `Rèn cho tôi ${kind.name.toLowerCase()} đi đánh ${mid(beast.name)}, ${wishSays(row.wish)}!`,
      ),
      el(
        'nav',
        { class: 'navs' },
        nav('road', 'hieu', 'Đường ải'),
        nav('tools', 'de', 'Nâng lò', canBuy),
        nav('book', 'bua-vang', 'Sổ hợp kim'),
        el(
          'button',
          { class: 'iron nav ask', label: 'Học lại cách rèn', onclick: this.say.teach },
          '?',
        ),
      ),
      el(
        'article',
        { class: 'ticket' },
        el(
          'header',
          {},
          el('span', {}, `Ải ${level + 1}`),
          el(
            'span',
            {},
            level < ROWS.length ? (LANDS[landOf(level)] as string) : 'Cửa Quỷ, tầng sâu',
          ),
        ),
        el(
          'div',
          { class: 'foe' },
          picture(beastArt(row.beast), 'foe-pic'),
          el(
            'div',
            {},
            el('h2', {}, beast.name),
            el(
              'span',
              { class: 'force' },
              `Máu ${row.health}`,
              el('i', {}),
              `Đòn ${Math.round(row.hit)}`,
            ),
            traits(beast),
          ),
        ),
        el(
          'p',
          { class: 'wish' },
          seal(WISHED, (old & WISHED) > 0),
          el('span', {}, 'Khách dặn: ', el('b', {}, wishText(row.wish))),
        ),
        el(
          'p',
          { class: 'gains' },
          sum('xu', pay),
          sum('vay', `${scalesAt(level)}/ấn`),
          ...(old
            ? []
            : row.loot.map(([id, n]) =>
                el('span', { class: 'sum' }, icon(id), el('b', {}, `×${n}`)),
              )),
          old > 0 && seals(old),
        ),
        el(
          'button',
          { class: 'hot go', data: { go: 'bench' }, onclick: () => this.say.open('bench') },
          `Rèn ${kind.name.toLowerCase()}`,
        ),
      ),
    ];
  }

  // -------------------------------------------------------------- the bench

  /** Empties the bench for the lesson, which has the player fill it. */
  clear() {
    Object.assign(this.mix, { metals: [], grip: 'tre', charm: null, bath: 'nuoc' });
    this.shelf = 'metal';
    this.looked = null;
  }

  /** Brings the mix back to what the stock and the pot allow. */
  settle(state: State) {
    const { mix } = this;
    const before = state.before;
    if (!mix.metals.length && before && !this.bare) Object.assign(mix, structuredClone(before));
    mix.metals = mix.metals.slice(0, slotsOf(state));
    const have = (id: string) => mix.metals.filter((m) => m === id).length <= stockOf(state, id);
    for (let i = mix.metals.length - 1; i >= 0; i--)
      if (!have(mix.metals[i] as string)) mix.metals.splice(i, 1);
    if (stockOf(state, mix.grip) < 1) mix.grip = 'tre';
    if (mix.charm && stockOf(state, mix.charm) < 1) mix.charm = null;
    if (BATH[mix.bath].from > reached(state)) mix.bath = 'nuoc';
  }

  private free(state: State, id: string) {
    return stockOf(state, id) - (needsOf(this.mix).get(id) ?? 0);
  }

  private put(state: State, id: string) {
    const { mix } = this;
    this.looked = id;
    const none = () => {
      this.say.sound('no');
      this.draw(state);
    };
    if (this.shelf === 'bath') mix.bath = id as Bath;
    else if (this.shelf === 'grip') {
      if (mix.grip !== id && this.free(state, id) < 1) return none();
      mix.grip = id;
    } else if (this.shelf === 'charm') {
      if (mix.charm === id) mix.charm = null;
      else if (this.free(state, id) < 1) return none();
      else mix.charm = id;
    } else {
      if (mix.metals.length >= slotsOf(state) || this.free(state, id) < 1) return none();
      mix.metals.push(id);
    }
    this.say.sound('put');
    this.draw(state);
  }

  private tile(state: State, id: string) {
    const metal = metalOf(id);
    const left = this.free(state, id);
    const { mix } = this;
    const isBath = this.shelf === 'bath';
    const chosen = isBath
      ? mix.bath === id
      : mix.grip === id || mix.charm === id || mix.metals.includes(id);
    const bars =
      metal &&
      el(
        'span',
        { class: 'bars' },
        ...(['sharp', 'tough', 'weight'] as const).map((k) => {
          const bar = el('i', { class: k });
          bar.style.height = `${Math.min(100, (metal[k] / 20) * 100)}%`;
          return bar;
        }),
      );
    const price = priceOf(id);
    const buys = !isBath && !FREE.has(id) && fromOf(id) <= reached(state);
    return el(
      'div',
      {
        class: `tile${chosen ? ' chosen' : ''}${!isBath && left < 1 ? ' out' : ''}`,
        data: { ware: id },
      },
      el(
        'button',
        {
          class: 'put',
          label: isBath ? BATH[id as Bath].name : nameOf(id),
          onclick: () => this.put(state, id),
        },
        icon(id),
        bars,
        !isBath &&
          el('span', { class: 'count' }, left === Number.POSITIVE_INFINITY ? '∞' : String(left)),
        el('span', { class: 'name' }, isBath ? BATH[id as Bath].name : nameOf(id)),
      ),
      buys &&
        el(
          'button',
          {
            class: 'buy',
            label: `Mua ${nameOf(id)}, ${price} xu`,
            disabled: state.coins < price,
            onclick: () => {
              this.looked = id;
              this.say.act({ act: 'buy', id });
            },
          },
          '+',
          icon('xu'),
          String(price),
        ),
    );
  }

  /** What the thing touched last does. */
  private about(): (Node | string)[] {
    const id = this.looked;
    if (!id) return [];
    const plus = (n: number) => (n > 0 ? `+${n}` : String(n));
    const metal = METALS.find((m) => m.id === id);
    const value = (kind: keyof typeof STAT, text: string) =>
      el('span', { class: `stat-word ${kind}` }, `${STAT[kind]} ${text}`);
    if (metal)
      return [
        el('b', {}, metal.name),
        value('sharp', String(metal.sharp)),
        value('tough', String(metal.tough)),
        value('weight', String(metal.weight)),
        ...(metal.element ? [value('power', ELEMENT_NAMES[metal.element])] : []),
      ];
    const grip = GRIPS.find((g) => g.id === id);
    if (grip)
      return [
        el('b', {}, grip.name),
        ...(grip.sharp ? [value('sharp', plus(grip.sharp))] : []),
        ...(grip.tough ? [value('tough', plus(grip.tough))] : []),
        ...(grip.weight ? [value('weight', plus(grip.weight))] : []),
        ...(grip.power ? [value('power', plus(grip.power))] : []),
      ];
    const charm = CHARMS.find((c) => c.id === id);
    if (charm)
      return [
        el('b', {}, charm.name),
        value('power', `${ELEMENT_NAMES[charm.element]} ${charm.power}`),
      ];
    const bath = BATHS.find((b) => b === id);
    if (!bath) return [];
    const it = BATH[bath];
    const share = (n: number) => `${n > 0 ? '+' : ''}${Math.round(n * 100)}%`;
    return [
      el('b', {}, it.name),
      ...(it.sharp ? [value('sharp', share(it.sharp))] : []),
      ...(it.tough ? [value('tough', share(it.tough))] : []),
      ...(it.power ? [value('power', share(it.power))] : []),
    ];
  }

  private bench(state: State) {
    const { mix, shelf } = this;
    const row = levelAt(state.level);
    const { kind } = HEROES[row.hero];
    const beast: Beast = BEASTS[row.beast];
    const open = (id: string) => fromOf(id) <= reached(state) || (state.stock[id] ?? 0) > 0;
    const list: Record<Shelf, string[]> = {
      metal: METALS.map((m) => m.id).filter(open),
      grip: GRIPS.map((g) => g.id).filter(open),
      charm: CHARMS.map((c) => c.id).filter(open),
      bath: BATHS.filter((b) => BATH[b].from <= reached(state)),
    };
    const full = mix.metals.length >= 3;
    const stats = full ? statsOf(kind, mix, steady(0.85)) : null;
    const odds = full ? chance(state.level, mix) : 0;
    const found = alloysIn(mix.metals);
    const slot = (id: string | null, name: string, out?: () => void) =>
      id
        ? el(
            'button',
            {
              class: 'slot full',
              label: `${out ? 'Bỏ ' : ''}${name}`,
              onclick: () => {
                if (!out) return;
                out();
                this.say.sound('back');
                this.draw(state);
              },
            },
            icon(id),
          )
        : el('span', { class: 'slot' });
    const turn = (to: Shelf) => () => {
      this.shelf = to;
      this.say.sound('tap');
      const at = this.page.querySelector('.scroll');
      if (at) at.scrollTop = 0;
      this.draw(state);
    };
    return [
      this.head(`Rèn ${KIND[kind].name.toLowerCase()}`),
      el(
        'section',
        { class: 'shelf' },
        el(
          'div',
          { class: 'tabs' },
          ...(Object.keys(SHELVES) as Shelf[])
            .filter((s) => list[s].length > 0)
            .map((s) => {
              const tab = el(
                'button',
                { class: 'tab', data: { shelf: s }, onclick: turn(s) },
                SHELVES[s],
              );
              tab.setAttribute('aria-pressed', String(s === shelf));
              return tab;
            }),
        ),
        el('div', { class: 'tiles scroll' }, ...list[shelf].map((id) => this.tile(state, id))),
        el('p', { class: 'about' }, ...this.about()),
      ),
      el(
        'section',
        { class: 'mixing' },
        el(
          'div',
          { class: 'against' },
          picture(beastArt(row.beast), 'foe-mini'),
          el('div', {}, el('b', {}, beast.name), traits(beast)),
        ),
        el(
          'div',
          { class: 'slots' },
          ...Array.from({ length: slotsOf(state) }, (_, i) => {
            const id = mix.metals[i] ?? null;
            return slot(id, id ? nameOf(id) : '', () => mix.metals.splice(i, 1));
          }),
          el('i', { class: 'plus' }, '+'),
          slot(mix.grip, nameOf(mix.grip)),
          slot(mix.charm, mix.charm ? nameOf(mix.charm) : '', () => {
            mix.charm = null;
          }),
          slot(mix.bath, BATH[mix.bath].name),
        ),
        el(
          'p',
          { class: 'alloys' },
          ...(found.length
            ? found.map((a) =>
                state.alloys.includes(a.id)
                  ? el('span', { class: 'alloy' }, a.name)
                  : el('span', { class: 'alloy new' }, 'Hợp kim lạ!'),
              )
            : [
                el(
                  'span',
                  { class: 'alloy none' },
                  full ? 'Chưa thành hợp kim' : `Chọn ${3 - mix.metals.length} kim loại nữa`,
                ),
              ]),
        ),
        statTable(stats, beast.hide),
        el(
          'div',
          { class: 'verdict' },
          el(
            'span',
            { class: 'odds', data: { odds: full ? String(odds) : '' } },
            full ? (CHANCES[odds] as string) : '',
          ),
          el(
            'span',
            { class: stats && meets(row.wish, mix, stats) ? 'met yes' : 'met' },
            seal(WISHED, stats !== null && meets(row.wish, mix, stats)),
            wishText(row.wish),
          ),
        ),
        el(
          'button',
          {
            class: 'hot go',
            data: { go: 'forge' },
            disabled: !canForge(state, mix),
            onclick: () => this.say.act({ act: 'forge', mix: structuredClone(mix) }),
          },
          'Nhóm lò',
        ),
      ),
    ];
  }

  // -------------------------------------------------------------- the tools, the road, the notebook

  private tools(state: State) {
    return [
      this.head('Nâng lò'),
      el(
        'div',
        { class: 'cards scroll' },
        ...TOOLS.map((tool) => {
          const at = state.tools[tool.id] ?? 0;
          const cost = costOf(state, tool.id);
          return el(
            'article',
            { class: 'tool' },
            icon(tool.id),
            el(
              'div',
              {},
              el('h2', {}, tool.name),
              el('p', {}, tool.does),
              el(
                'span',
                { class: 'pips' },
                ...tool.costs.map((_, i) => el('i', { class: i < at ? 'on' : '' })),
              ),
            ),
            cost === null
              ? el('span', { class: 'top' }, 'Hết cỡ')
              : el(
                  'button',
                  {
                    class: 'hot price',
                    data: { tool: tool.id },
                    label: `Nâng ${tool.name}, ${cost} vảy`,
                    disabled: state.scales < cost,
                    onclick: () => this.say.act({ act: 'tool', id: tool.id }),
                  },
                  icon('vay'),
                  String(cost),
                ),
          );
        }),
      ),
    ];
  }

  private road(state: State) {
    const open = reached(state);
    const last = Math.max(ROWS.length, open + 1);
    const spot = (n: number) => {
      const row = levelAt(n);
      const shut = n > open;
      return el(
        'button',
        {
          class: `spot${n === state.level ? ' here' : ''}${n % PER_LAND === PER_LAND - 1 ? ' boss' : ''}`,
          label: `Ải ${n + 1}, ${BEASTS[row.beast].name}`,
          disabled: shut,
          data: { level: String(n) },
          onclick: () => {
            this.say.act({ act: 'level', n });
            this.say.open(null);
          },
        },
        el('b', {}, String(n + 1)),
        picture(beastArt(row.beast), shut ? 'foe-spot shut' : 'foe-spot'),
        seals(state.seals[n] ?? 0),
      );
    };
    const lands = [...LANDS, 'Tầng sâu'].map((name, i) => {
      const from = i * PER_LAND;
      const to = i < LANDS.length ? from + PER_LAND : last;
      if (to <= from) return null;
      return el(
        'section',
        { class: `land land-${i}` },
        el('h2', {}, name),
        el(
          'div',
          { class: 'spots' },
          ...Array.from({ length: to - from }, (_, k) => spot(from + k)),
        ),
      );
    });
    return [this.head('Đường ải'), el('div', { class: 'lands scroll' }, ...lands)];
  }

  private book(state: State) {
    const row = levelAt(state.level);
    const near = (of: readonly string[]) =>
      of.every((id) => fromOf(id) <= reached(state) || (state.stock[id] ?? 0) > 0);
    return [
      this.head(`Sổ hợp kim ${state.alloys.length}/${ALLOYS.length}`),
      el(
        'div',
        { class: 'notes scroll' },
        ...ALLOYS.map((a) => {
          const known = state.alloys.includes(a.id);
          const asked = row.wish.is === 'alloy' && row.wish.id === a.id;
          if (!known && !near(a.of) && !asked)
            return el('article', { class: 'note shut' }, el('h2', {}, '?'));
          const plus = (n: number) => (n > 0 ? `+${n}` : String(n));
          return el(
            'article',
            { class: known ? 'note' : 'note dark' },
            el('h2', {}, a.name, asked && el('span', { class: 'asked' }, 'Khách cần')),
            known ? el('div', { class: 'of' }, ...a.of.map((id) => icon(id))) : el('p', {}, a.clue),
            known &&
              el(
                'p',
                { class: 'about' },
                el('span', { class: 'stat-word sharp' }, `Sắc ${plus(a.sharp)}`),
                el('span', { class: 'stat-word tough' }, `Bền ${plus(a.tough)}`),
                a.weight !== 0 &&
                  el('span', { class: 'stat-word weight' }, `Nặng ${plus(a.weight)}`),
                a.element &&
                  el(
                    'span',
                    { class: 'stat-word power' },
                    `${ELEMENT_NAMES[a.element]} ${plus(a.power ?? 0)}`,
                  ),
              ),
          );
        }),
      ),
    ];
  }
}

const STAT = { sharp: 'Sắc', tough: 'Bền', weight: 'Nặng', power: 'Hệ' } as const;

/** The four numbers of a weapon; a notch shows how heavy the hide wants it. */
function statTable(stats: Stats | null, hide: number) {
  const row = (
    kind: keyof typeof STAT,
    n: number | null,
    most: number,
    text?: string,
    notch = 0,
  ) => {
    const fill = el('i', { class: `fill ${kind}` });
    fill.style.width = `${Math.min(100, ((n ?? 0) / most) * 100)}%`;
    const mark = notch > 0 ? el('i', { class: 'notch' }) : null;
    if (mark) mark.style.left = `${Math.min(99, (notch / most) * 100)}%`;
    return el(
      'div',
      { class: 'stat' },
      el('span', {}, STAT[kind]),
      el('span', { class: 'track' }, fill, mark),
      el('b', {}, text ?? (n === null ? '' : String(n))),
    );
  };
  const power = stats?.element
    ? `${ELEMENT_NAMES[stats.element]} ${stats.power}`
    : stats
      ? 'Không'
      : '';
  const most = Math.max(20, ...(stats ? [stats.sharp, stats.tough, stats.power] : [])) * 1.1;
  return el(
    'div',
    { class: 'stats' },
    row('sharp', stats?.sharp ?? null, most),
    row('tough', stats?.tough ?? null, most),
    row('weight', stats?.weight ?? null, 28, undefined, hide),
    row('power', stats?.power ?? null, most, power),
  );
}

/** A finished weapon drawn lying across `w` × `h` px. */
export function weaponPicture(
  weapon: Pick<NonNullable<State['weapon']>, 'kind' | 'mix' | 'outline'>,
  w: number,
  h: number,
  element: Stats['element'],
) {
  const canvas = document.createElement('canvas');
  const scale = Math.min(3, devicePixelRatio || 1);
  canvas.width = w * scale;
  canvas.height = h * scale;
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  canvas.className = 'weapon';
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const { ahead, back, side } = reach(weapon.kind);
  const size = Math.min((w * 0.92) / (ahead + back), (h * 0.8) / (side * 1.6));
  ctx.scale(scale, scale);
  ctx.translate(
    w / 2 - ((ahead - back) / 2) * size,
    h / 2 - (weapon.kind === 'riu' ? side * 0.22 * size : 0),
  );
  drawWeapon(ctx, weapon, size, element);
  return canvas;
}

/** The finished weapon, before it is handed over. */
export function madeCard(state: State, fresh: readonly string[], give: () => void) {
  const { weapon } = state;
  if (!weapon) return el('div');
  const row = levelAt(state.level);
  const beast: Beast = BEASTS[row.beast];
  return el(
    'div',
    { class: 'card made' },
    el(
      'div',
      { class: 'show' },
      weaponPicture(
        weapon,
        Math.min(430, innerWidth * 0.8),
        Math.min(120, innerHeight * 0.26),
        weapon.stats.element,
      ),
    ),
    el('h2', {}, weaponName(weapon.kind, weapon.mix, weapon.stats.element)),
    el(
      'p',
      { class: 'grade' },
      `${markWord(weapon.quality)} · ${Math.round(weapon.quality * 100)}%`,
    ),
    fresh.length > 0 &&
      el(
        'p',
        { class: 'fresh' },
        `Tìm ra hợp kim: ${fresh.map((id) => mid(ALLOYS.find((a) => a.id === id)?.name ?? '')).join(', ')}`,
      ),
    el(
      'div',
      { class: 'sides' },
      el(
        'ul',
        { class: 'marks' },
        ...STEPS.map((step, i) =>
          el(
            'li',
            {},
            el('span', {}, STEP_NAMES[step]),
            el('b', {}, `${Math.round((weapon.marks[i] ?? 0) * 100)}`),
          ),
        ),
      ),
      statTable(weapon.stats, beast.hide),
    ),
    el(
      'button',
      { class: 'hot go', data: { go: 'fight' }, onclick: give },
      `Trao cho ${HEROES[row.hero].name}`,
    ),
  );
}

/** How the fight ended and what it brought. */
export function resultCard(state: State, home: (again: boolean) => void) {
  const { spoils, fight: it } = state;
  if (!spoils || !it) return el('div');
  const row = levelAt(spoils.level);
  const hero = HEROES[row.hero];
  const loot = spoils.loot.map(([id, n]) =>
    el('span', { class: 'sum' }, icon(id), el('b', {}, `×${n}`)),
  );
  return el(
    'div',
    { class: it.won ? 'card result won' : 'card result lost' },
    el('div', { class: 'who' }, picture(it.won ? portrait(hero.id) : beastArt(row.beast), 'face')),
    el('h2', {}, it.won ? `Qua ải ${spoils.level + 1}!` : `${hero.name} thua rồi`),
    it.won
      ? el(
          'div',
          { class: 'earned' },
          ...SEALS.map((s) =>
            el(
              'span',
              { class: spoils.fresh & s.bit ? 'new' : '' },
              seal(s.bit, (spoils.seals & s.bit) > 0),
              s.name,
            ),
          ),
        )
      : el('p', { class: 'why' }, it.fault ? FAULTS[it.fault] : ''),
    (it.won || loot.length > 0) &&
      el(
        'p',
        { class: 'gains' },
        !it.won && 'Nhặt lại được:',
        spoils.coins > 0 && sum('xu', `+${spoils.coins}`),
        spoils.scales > 0 && sum('vay', `+${spoils.scales}`),
        ...loot,
      ),
    el(
      'div',
      { class: 'row' },
      el(
        'button',
        { class: it.won ? 'hot' : 'iron', data: { go: 'home' }, onclick: () => home(false) },
        it.won ? 'Đơn tiếp theo' : 'Về lò',
      ),
      !it.won &&
        el(
          'button',
          { class: 'hot', data: { go: 'again' }, onclick: () => home(true) },
          'Rèn cây khác',
        ),
    ),
  );
}
