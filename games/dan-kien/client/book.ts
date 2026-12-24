/** The nest's book: its rooms, the places of the house, the foods carried home, and moving house. */
import {
  FOODS,
  PERK_IDS,
  PERKS,
  ROOM_IDS,
  ROOMS,
  type RoomId,
  WHOLES,
  ZONES,
} from '../server/game/content.js';
import type { Input, State } from '../server/game/model.js';
import {
  costOf,
  doorAt,
  jellyFor,
  level,
  perk,
  perkCost,
  rallyLasts,
  soldiersAt,
  speedAt,
  strengthAt,
  taste,
  workersAt,
} from '../server/game/nest.js';
import { HOUSE, TRAILS } from '../server/game/tuning.js';
import { el, number, pic, some, write } from './dom.js';
import { paintFloor } from './floors.js';
import type { IconId } from './icons.js';
import { layoutOf } from './layout.js';
import { drawFood, drawRoom } from './rooms.js';

export type Page = 'to' | 'nha' | 'so' | 'doi';

const TABS: readonly { id: Page; name: string; icon: IconId }[] = [
  { id: 'to', name: 'Tổ kiến', icon: 'to' },
  { id: 'nha', name: 'Trong nhà', icon: 'nha' },
  { id: 'so', name: 'Sổ mồi', icon: 'so' },
  { id: 'doi', name: 'Dời tổ', icon: 'vuong' },
];

/** Held down, a button buys again after this long, then this often (ms). */
const HOLD = { first: 420, next: 110 };

const DOTS = 2;

const EFFECT: Record<RoomId, (state: State, rank: number) => string> = {
  tho: (s, n) => `${number(Math.floor(workersAt(n) * (1 + 0.3 * perk(s, 'dong'))))} kiến thợ`,
  linh: (s, n) => `${number(Math.floor(soldiersAt(n) * (1 + 0.3 * perk(s, 'dong'))))} kiến lính`,
  ham: (_, n) => `Khỏe ×${some(strengthAt(n))}`,
  chan: (_, n) => `Nhanh ×${some(speedAt(n))}`,
  cua: (_, n) => `Ra tổ ×${some(doorAt(n) / doorAt(0))}`,
  mui: (_, n) => `${TRAILS.start + n} đường mùi`,
  chua: (_, n) => (n ? `Gọi đàn ${rallyLasts(n)} giây` : 'Gọi cả đàn chạy'),
  trinhsat: (_, n) => (n ? `Tự dò ${n} đường` : 'Tự dò mồi'),
};

export class Book {
  page: Page | null = null;
  private key = '';
  private checks: (() => void)[] = [];
  private sure = false;
  private readonly foods = new Map<string, HTMLCanvasElement>();
  private readonly floors: HTMLCanvasElement[] = [];
  private hold = 0;

  constructor(
    private readonly root: HTMLElement,
    private readonly deps: { state(): State | null; act(input: Input): void; close(): void },
  ) {
    const stop = () => window.clearTimeout(this.hold);
    for (const name of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(name, stop);
  }

  turn(page: Page | null) {
    this.page = page;
    this.key = '';
    this.sure = false;
    window.clearTimeout(this.hold);
    this.root.hidden = page === null;
    this.refresh();
  }

  /** Rebuilds the page if what it lists has changed, else writes what is new. */
  refresh() {
    const state = this.deps.state();
    if (!state || !this.page) return;
    const key = {
      to: () => `${JSON.stringify(state.rooms)}${state.open}${JSON.stringify(state.perks)}`,
      nha: () => `${state.zone}${state.open}${state.won}`,
      so: () => `${JSON.stringify(state.book)}${JSON.stringify(state.perks)}`,
      doi: () => `${state.jelly}${state.house}${jellyFor(state)}${this.sure}${state.open}`,
    }[this.page]();
    const now = `${this.page}:${key}`;
    if (now !== this.key) {
      const same = this.key.startsWith(this.page);
      const top = same ? (this.root.querySelector('.leaf')?.scrollTop ?? 0) : 0;
      this.key = now;
      this.build(state);
      const leaf = this.root.querySelector('.leaf');
      if (leaf) leaf.scrollTop = top;
    }
    for (const check of this.checks) check();
  }

  private build(state: State) {
    this.checks = [];
    const purse = el('b');
    this.checks.push(() => write(purse, number(this.deps.state()?.food ?? 0)));
    const leaf = {
      to: () => this.rooms(state),
      nha: () => this.places(state),
      so: () => this.foodsPage(state),
      doi: () => this.moving(state),
    }[this.page as Page]();
    leaf.classList.add('leaf');
    this.root.replaceChildren(
      el(
        'header',
        {},
        el(
          'nav',
          {},
          ...TABS.map(({ id, name, icon }) =>
            el(
              'button',
              { class: id === this.page ? 'on' : '', onclick: () => this.turn(id) },
              pic(icon),
              el('span', {}, name),
            ),
          ),
        ),
        el('span', { class: 'purse' }, pic('moi'), purse),
        el(
          'button',
          { class: 'shut', label: 'Đóng', onclick: () => this.deps.close() },
          pic('xoa'),
        ),
      ),
      leaf,
    );
  }

  /** A button that buys, and goes on buying while it is held. */
  private price(
    cost: () => number,
    purse: () => number,
    icon: IconId,
    input: Input,
    label: string,
  ) {
    const text = el('b');
    const button = el('button', { class: 'price', label }, pic(icon), text);
    const buy = (first: boolean) => {
      this.deps.act(input);
      this.hold = window.setTimeout(
        () => {
          // The page may have been built anew under the finger.
          if (purse() >= cost()) buy(false);
        },
        first ? HOLD.first : HOLD.next,
      );
    };
    button.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      window.clearTimeout(this.hold);
      buy(true);
    });
    button.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') this.deps.act(input);
    });
    this.checks.push(() => {
      write(text, number(cost()));
      const poor = purse() < cost();
      button.classList.toggle('poor', poor);
      button.style.setProperty('--full', String(Math.min(1, purse() / cost())));
    });
    return button;
  }

  private rooms(state: State) {
    const s = () => this.deps.state() ?? state;
    return el(
      'div',
      { class: 'rooms' },
      ...ROOM_IDS.map((id) => {
        const { name, max, zone } = ROOMS[id];
        const rank = level(state, id);
        const locked = state.open <= zone;
        return el(
          'section',
          { class: `room${locked ? ' locked' : ''}` },
          drawRoom(id, rank, locked, DOTS),
          el('h3', {}, name, rank > 0 && el('small', {}, String(rank))),
          locked
            ? el('p', {}, pic('khoa'), `Mở ở ${ZONES[zone]?.name}`)
            : el(
                'p',
                {},
                EFFECT[id](state, rank),
                rank < max &&
                  /\d/.test(EFFECT[id](state, rank)) &&
                  el('em', {}, EFFECT[id](state, rank + 1).match(/\d\S*/)?.[0] ?? ''),
              ),
          !locked &&
            (rank < max
              ? this.price(
                  () => costOf(s(), id),
                  () => s().food,
                  'moi',
                  { act: 'dig', room: id },
                  `Đào ${name}`,
                )
              : el('span', { class: 'full' }, 'Đã đủ lớn')),
        );
      }),
    );
  }

  private places(state: State) {
    return el(
      'div',
      { class: 'places' },
      ...ZONES.map((zone, i) => {
        const closed = i >= state.open;
        const won = state.won[i] ?? 0;
        const all = [...zone.trophies, ...(zone.last ? [zone.last] : [])];
        this.floors[i] ??= paintFloor(i, layoutOf(270, 144), DOTS);
        return el(
          'button',
          {
            class: `place${i === state.zone ? ' now' : ''}${closed ? ' closed' : ''}`,
            onclick: () => {
              if (closed) return;
              if (i !== state.zone) this.deps.act({ act: 'go', zone: i });
              this.deps.close();
            },
          },
          this.floors[i] ?? null,
          closed && el('span', { class: 'bolt' }, pic('khoa')),
          el('h3', {}, zone.name),
          el(
            'span',
            { class: 'goals' },
            ...all.map(({ kind }, k) => {
              const done = Boolean(won & (1 << (k < zone.trophies.length ? k : 7)));
              const food = drawFood(kind, 44, done, DOTS);
              food.classList.toggle('done', done);
              return food;
            }),
          ),
        );
      }),
    );
  }

  private foodsPage(state: State) {
    const known = WHOLES.filter((kind) => state.book[kind]).length;
    const better = Math.round((taste(state) - 1) * 100);
    return el(
      'div',
      { class: 'foods' },
      el(
        'p',
        { class: 'sum' },
        el('b', {}, `${known}/${WHOLES.length}`),
        ' món đã khiêng về',
        el('em', {}, `Mồi bổ thêm ${better}%`),
      ),
      ...WHOLES.map((kind) => {
        const count = state.book[kind] ?? 0;
        const id = `${kind}${count > 0}`;
        const art = this.foods.get(id) ?? drawFood(kind, 104, count > 0, DOTS);
        this.foods.set(id, art);
        return el(
          'figure',
          { class: count ? '' : 'dark' },
          art,
          el('figcaption', {}, count ? FOODS[kind].name : '???'),
          count > 0 && el('b', {}, `×${number(count)}`),
        );
      }),
    );
  }

  private moving(state: State) {
    const jelly = jellyFor(state);
    const s = () => this.deps.state() ?? state;
    return el(
      'div',
      { class: 'moving' },
      el(
        'section',
        { class: 'leave' },
        drawRoom('chua', Math.max(1, level(state, 'chua')), false, DOTS),
        el(
          'div',
          {},
          el('h3', {}, `Nhà thứ ${state.house}`),
          jelly
            ? el(
                'p',
                {},
                'Bỏ lại tổ cũ, sang nhà mới nhiều mồi hơn, mang theo ',
                el('b', { class: 'gain' }, pic('sua'), `+${jelly}`),
                ' sữa chúa.',
              )
            : el('p', {}, `Mở ${ZONES[HOUSE.open - 1]?.name} thì kiến chúa mới chịu dời tổ.`),
          jelly > 0 &&
            el(
              'button',
              {
                class: `move${this.sure ? ' sure' : ''}`,
                onclick: () => {
                  if (!this.sure) {
                    this.sure = true;
                    this.refresh();
                    return;
                  }
                  this.deps.act({ act: 'move' });
                  this.sure = false;
                },
              },
              this.sure ? 'Chắc chắn dời' : 'Dời tổ',
            ),
        ),
        el('span', { class: 'jelly' }, pic('sua'), el('b', {}, number(state.jelly))),
      ),
      ...PERK_IDS.map((id) => {
        const { name, says, max } = PERKS[id];
        const rank = perk(state, id);
        return el(
          'section',
          { class: `perk${rank ? ' had' : ''}` },
          el('h3', {}, name, el('small', {}, `${rank}/${max}`)),
          el('p', {}, says),
          rank < max
            ? this.price(
                () => perkCost(s(), id),
                () => s().jelly,
                'sua',
                { act: 'perk', perk: id },
                name,
              )
            : el('span', { class: 'full' }, 'Đủ cấp'),
        );
      }),
    );
  }
}
