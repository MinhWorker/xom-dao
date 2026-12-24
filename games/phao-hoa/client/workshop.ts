/** The workshop: the bench where upgrades grow out of the mortar, the book of mixes and the secrets. */
import {
  KINDS,
  MIXES,
  PLACES,
  RELICS,
  type RelicId,
  ROOT,
  UPGRADE_IDS,
  UPGRADES,
  type UpgradeId,
} from '../server/game/content.js';
import { NIGHTS, type State } from '../server/game/model.js';
import {
  canBuy,
  costOf,
  dragonComes,
  goalOf,
  hasDrones,
  isOpen,
  level,
  TROPHY,
} from '../server/game/tuning.js';
import { css, fireOf } from './atlas.js';
import { el, money } from './dom.js';
import { icon } from './icons.js';
import { type Box, beside } from './layout.js';

export interface Hands {
  buy(id: UpgradeId): void;
  pick(id: RelicId): void;
  night(): void;
}

/** What each part of the bench is printed in. */
const INK: Record<UpgradeId, string> = {
  phao: '#a3271f',
  day: '#a3271f',
  xau: '#a3271f',
  kep: '#a3271f',
  thuong: '#a86a08',
  'vo-tay': '#a86a08',
  vang: '#a86a08',
  dau: '#7a3f12',
  moi: '#7a3f12',
  'moi-to': '#7a3f12',
  xa: '#1d5a63',
  tia: '#1d5a63',
  to: '#1d5a63',
  say: '#1d5a63',
  lieu: '#5a3277',
  thang: '#5a3277',
  lach: '#5a3277',
  dai: '#5a3277',
  phoi: '#5a3277',
  kheo: '#5a3277',
  me: '#5a3277',
  'ky-luc': '#a86a08',
  muoi: '#a86a08',
  doi: '#7a3f12',
  ngoi: '#7a3f12',
  doan: '#1c4f9c',
  pin: '#1c4f9c',
  rai: '#1c4f9c',
  tiep: '#1c4f9c',
  quay: '#a86a08',
  hinh: '#a86a08',
  giap: '#a3271f',
  bung: '#a3271f',
  luoi: '#a3271f',
  san: '#a3271f',
};

export const nightName = (night: number) =>
  night === NIGHTS ? 'Giao thừa' : `${23 + night} tháng Chạp`;
export const placeName = (place: number) => PLACES[place % PLACES.length]?.name ?? '';

/** The box around all of `nodes`, in the window. */
function around(nodes: Iterable<Element>): Box {
  const rects = [...nodes].map((node) => node.getBoundingClientRect());
  const x = Math.min(...rects.map((r) => r.left));
  const y = Math.min(...rects.map((r) => r.top));
  return {
    x,
    y,
    w: Math.max(...rects.map((r) => r.right)) - x,
    h: Math.max(...rects.map((r) => r.bottom)) - y,
  };
}

const price = (state: State, id: UpgradeId) =>
  UPGRADES[id].drone ? String(costOf(state, id)) : money(costOf(state, id));

export class Workshop {
  /** The label whose card is up. */
  private chosen: UpgradeId | null = null;
  /** The label whose card was up when the workshop was last drawn. */
  private shown: UpgradeId | null = null;
  private state: State | null = null;
  private book = false;
  /** The drones' bench is out, not the mortar's. */
  private drones = false;

  constructor(
    private readonly root: HTMLElement,
    private readonly hands: Hands,
  ) {
    root.addEventListener('click', ({ target }) => {
      if (this.chosen && !(target as Element).closest('button, .card')) this.choose(null);
    });
  }

  get open() {
    return !this.root.hidden;
  }

  close() {
    this.root.hidden = true;
    this.book = false;
    this.chosen = this.shown = null;
  }

  /** Shows the workshop as `state` has it; `fresh` when a night has just ended. */
  show(state: State, fresh = false) {
    this.state = state;
    if (fresh || this.book) this.chosen = this.shown = null;
    this.root.replaceChildren(
      ...(state.phase === 'pick'
        ? [this.report(state), this.secrets(state)]
        : this.book
          ? [this.pages(state)]
          : [this.head(state), this.bench(state), this.side(state), ...this.cards(state)]),
    );
    this.root.dataset.page = state.phase === 'pick' ? 'pick' : this.book ? 'book' : 'bench';
    this.root.hidden = false;
    this.root.classList.toggle('fresh', fresh);
    this.settle();
    for (const card of this.root.querySelectorAll('.card.away')) {
      if (card.getAnimations().length) card.addEventListener('animationend', () => card.remove());
      else card.remove();
    }
  }

  /** Puts each card beside its label, wherever the window has it now. */
  settle() {
    const cards = this.root.querySelectorAll<HTMLElement>('.card');
    if (!cards.length) return;
    const inside = this.root.querySelectorAll('.bench, .side');
    const room = around(inside);
    const labels = [...this.root.querySelectorAll<HTMLElement>('.label')];
    for (const card of cards) {
      const own = labels.find(({ dataset }) => dataset.id === card.dataset.id);
      if (!own) continue;
      const others = labels.filter((label) => label !== own).map((label) => around(label.children));
      const spot = beside(
        around(own.children),
        { w: card.offsetWidth, h: card.offsetHeight },
        room,
        others,
        [around(this.root.querySelectorAll('.go, .tabs'))],
      );
      card.dataset.side = spot.side;
      card.style.left = `${spot.x}px`;
      card.style.top = `${spot.y}px`;
      card.style.setProperty('--tail', `${spot.tail}px`);
    }
  }

  /** Shakes the card: there is not enough money for it. */
  refuse() {
    const card = this.root.querySelector('.card:not(.away)');
    card?.classList.remove('pop', 'no');
    card?.getBoundingClientRect();
    card?.classList.add('no');
  }

  private choose(id: UpgradeId | null) {
    this.chosen = id;
    if (this.state) this.show(this.state);
  }

  private head(state: State) {
    const { last } = state;
    return el(
      'header',
      { class: 'head' },
      el('b', { class: 'cash' }, money(state.cash)),
      hasDrones(state) &&
        el('b', { class: 'parts', label: 'Linh kiện' }, icon('drone'), String(state.parts)),
      last &&
        el(
          'p',
          { class: 'last' },
          el('span', {}, el('b', {}, String(last.booms)), ' quả nổ'),
          last.chain > 1 && el('span', {}, 'chuỗi ', el('b', {}, String(last.chain))),
          last.swept && !last.eve && el('span', {}, 'sạch trời'),
          last.dragon?.beaten === true && el('span', {}, 'hạ rồng'),
          el('span', { class: 'plus' }, `+${money(last.cash)}`),
          last.parts > 0 && el('span', { class: 'plus' }, `+${last.parts} linh kiện`),
        ),
      el(
        'button',
        {
          class: 'book',
          label: 'Sổ phối pháo',
          onclick: () => {
            this.book = true;
            this.show(state);
          },
        },
        icon('book'),
        el('span', {}, `${state.found.length}/${MIXES.length}`),
      ),
    );
  }

  private bench(state: State) {
    const bench = el('div', { class: 'bench' });
    const at = ([x, y]: readonly [number, number]) => ({ x, y });
    const cords = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    cords.classList.add('cords');
    bench.append(cords);
    const put = (node: HTMLElement, spot: readonly [number, number]) => {
      node.style.setProperty('--c', String(spot[0]));
      node.style.setProperty('--r', String(spot[1]));
      bench.append(node);
    };
    // The bench lies on its side in a tall window, so both ways are drawn and one is shown.
    const cord = (a: readonly [number, number], b: readonly [number, number], on: boolean) => {
      for (const tall of [false, true]) {
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        const [p, q] = [at(a), at(b)];
        const place = (u: number, of: number) => `${((u + 0.5) / of) * 100}%`;
        line.setAttribute('x1', tall ? place(p.y, 5) : place(p.x, 8));
        line.setAttribute('y1', tall ? place(p.x, 8) : place(p.y, 5));
        line.setAttribute('x2', tall ? place(q.y, 5) : place(q.x, 8));
        line.setAttribute('y2', tall ? place(q.x, 8) : place(q.y, 5));
        line.setAttribute('class', `${tall ? 'tall' : 'wide'}${on ? ' on' : ''}`);
        cords.append(line);
      }
    };
    put(el('div', { class: 'mortar' }, icon(this.drones ? 'drone' : 'dau')), ROOT);
    for (const id of UPGRADE_IDS) {
      const { needs, at: spot, max, name, drone } = UPGRADES[id];
      if (!!drone !== this.drones) continue;
      const open = isOpen(state, id);
      // Only what hangs from something open is seen at all.
      if (!open && !(needs && isOpen(state, needs))) continue;
      const l = level(state, id);
      cord(needs ? UPGRADES[needs].at : ROOT, spot, open && l > 0);
      const node = el(
        'button',
        {
          class: `label${open ? '' : ' shut'}${l >= max ? ' full' : ''}${canBuy(state, id) ? ' can' : ''}${id === this.chosen ? ' chosen' : ''}`,
          label: open ? `${name}, bậc ${l}` : 'Chưa mở',
          onclick: () => {
            if (!open) this.choose(null);
            else if (this.chosen !== id) this.choose(id);
            else if (l >= max) this.choose(null);
            else this.hands.buy(id);
          },
        },
        el('span', { class: 'disc' }, icon(open ? id : 'lock')),
        open && el('small', {}, l >= max ? 'Tối đa' : price(state, id)),
      );
      node.style.setProperty('--print', INK[id]);
      node.style.setProperty('--full', String(l / max));
      node.dataset.id = id;
      put(node, spot);
    }
    return bench;
  }

  /** The card of the chosen label, and the one it takes over from on its way out. */
  private cards(state: State) {
    const { chosen, shown } = this;
    this.shown = chosen;
    if (chosen === shown) return chosen ? [this.card(state, chosen)] : [];
    return [
      ...(shown ? [this.card(state, shown, 'away')] : []),
      ...(chosen ? [this.card(state, chosen, 'pop')] : []),
    ];
  }

  private card(state: State, id: UpgradeId, motion = '') {
    const { name, gives, max } = UPGRADES[id];
    const l = level(state, id);
    const card = el(
      'div',
      { class: `card ${motion}` },
      el('h2', {}, name),
      el('p', { class: 'now' }, l ? gives(l) : 'Chưa có'),
      l < max && el('p', { class: 'next' }, gives(l + 1)),
      this.buyButton(state, id),
    );
    card.dataset.id = id;
    return card;
  }

  private side(state: State) {
    const eve = state.night === NIGHTS;
    const dragon = dragonComes(state);
    return el(
      'aside',
      { class: 'side' },
      hasDrones(state) && this.tabs(state),
      el(
        'button',
        {
          class: `go${eve ? ' final' : ''}${dragon ? ' hunted' : ''}`,
          onclick: () => this.hands.night(),
        },
        dragon && icon('san'),
        el('b', {}, eve ? 'Giao thừa' : dragon ? 'Đêm có rồng' : 'Đêm nay'),
        el(
          'small',
          {},
          eve
            ? `${placeName(state.place)}, cần ${goalOf(state.place)} quả`
            : `${nightName(state.night)}, ${placeName(state.place)}`,
        ),
        this.calendar(state),
      ),
    );
  }

  /** One tab for each bench; a dot where something can be bought. */
  private tabs(state: State) {
    const tab = (drones: boolean, name: string, picture: 'dau' | 'drone') => {
      const can = UPGRADE_IDS.some((id) => !!UPGRADES[id].drone === drones && canBuy(state, id));
      const button = el(
        'button',
        {
          class: `${this.drones === drones ? 'on' : ''}${can ? ' can' : ''}`,
          onclick: () => {
            if (this.drones === drones) return;
            this.drones = drones;
            this.chosen = this.shown = null;
            this.show(state);
          },
        },
        icon(picture),
        name,
      );
      button.setAttribute('aria-pressed', String(this.drones === drones));
      return button;
    };
    return el('div', { class: 'tabs' }, tab(false, 'Lò pháo', 'dau'), tab(true, 'Drone', 'drone'));
  }

  private buyButton(state: State, id: UpgradeId) {
    if (level(state, id) >= UPGRADES[id].max) return el('p', { class: 'done' }, 'Tối đa');
    const button = el(
      'button',
      { class: 'buy', onclick: () => this.hands.buy(id) },
      el('span', {}, level(state, id) ? 'Nâng' : 'Mua'),
      el('b', {}, UPGRADES[id].drone ? icon('drone') : null, price(state, id)),
    );
    button.disabled = !canBuy(state, id);
    return button;
  }

  /** The nights until Giao thừa. */
  private calendar(state: State) {
    const row = el('span', { class: 'nights' });
    for (let i = 0; i <= NIGHTS; i++)
      row.append(
        el('i', {
          class: `${i < state.night ? 'past' : i === state.night ? 'tonight' : ''}${dragonComes(state, i) ? ' hunt' : ''}`,
        }),
      );
    return row;
  }

  private report({ last, place }: State) {
    return el(
      'header',
      { class: 'met' },
      el('h1', {}, 'Chúc mừng năm mới'),
      el('p', {}, `${last?.booms ?? 0} quả nổ, +${money(last?.cash ?? 0)}`),
      el('p', { class: 'where' }, `Sang năm bắn ở ${placeName(place)}`),
    );
  }

  private secrets(state: State) {
    return el(
      'div',
      { class: 'offer' },
      ...state.offer.map((id) =>
        el(
          'button',
          { class: 'secret', onclick: () => this.hands.pick(id) },
          icon(id),
          el('b', {}, RELICS[id].name),
          el('span', {}, RELICS[id].text),
        ),
      ),
    );
  }

  private pages(state: State) {
    const back = () => {
      this.book = false;
      this.show(state);
    };
    return el(
      'div',
      { class: 'pages' },
      el(
        'header',
        {},
        el('h1', {}, 'Sổ phối pháo'),
        el('button', { class: 'shutbook', label: 'Đóng sổ', onclick: back }, icon('close')),
      ),
      el(
        'div',
        { class: 'mixes' },
        ...MIXES.map(({ of, name }, i) => {
          const known = state.found.includes(i);
          const [a, b] = of.map((k) => {
            const kind = KINDS[k];
            const had = k === 0 || level(state, (kind?.id ?? '') as UpgradeId) > 0;
            const chip = el(
              'i',
              { class: had ? 'chip' : 'chip unknown' },
              had && icon(kind?.id as 'cuc'),
            );
            chip.style.setProperty('--hue', css(fireOf(k)));
            return chip;
          }) as [HTMLElement, HTMLElement];
          return el(
            'div',
            { class: known ? 'mix known' : 'mix' },
            el('span', { class: 'pair' }, a, b),
            el('b', {}, known ? name : '?'),
          );
        }),
      ),
      state.relics.length > 0 && el('h2', {}, 'Bí quyết'),
      state.relics.length > 0 &&
        el(
          'div',
          { class: 'relics' },
          ...state.relics.map((id) =>
            el(
              'div',
              { class: 'relic' },
              icon(id),
              el('b', {}, RELICS[id].name),
              el('span', {}, RELICS[id].text),
            ),
          ),
        ),
      el(
        'p',
        { class: 'sums' },
        `Chuỗi dài nhất ${state.best}. Tất cả ${state.booms.toLocaleString('vi-VN')} quả đã nổ.${
          state.slain
            ? ` Hạ ${state.slain} rồng drone, tiền +${Math.round(state.slain * TROPHY * 100)}% mãi mãi.`
            : ''
        }`,
      ),
    );
  }
}
