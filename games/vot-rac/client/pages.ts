/** The three pages between two trips: the boatyard, the chart of the bays, and the book of what came back or up. */

import { bayOf } from '../server/game/bays.js';
import {
  BAYS,
  CREATURES,
  FINDS,
  FINDS_EACH,
  HULLS,
  LETTERS,
  PERK_SAYS,
  RETURNS,
  UPGRADE_IDS,
  UPGRADES,
  type UpgradeId,
} from '../server/game/content.js';
import {
  burnOf,
  cleanOf,
  costOf,
  crewHold,
  crewSpeed,
  guestsOf,
  holdOf,
  hullOf,
  priceOf,
  pullOf,
  reachOf,
  speedOf,
  swirlSeconds,
  tankOf,
  topOf,
} from '../server/game/economy.js';
import type { Input, State } from '../server/game/model.js';
import { OPENS } from '../server/game/tuning.js';
import { decimal, money, percent, weight } from './format.js';
import {
  bottlePicture,
  creaturePicture,
  doorPicture,
  findPicture,
  hullPicture,
  upgradePicture,
} from './icons.js';
import { el, Live, pic } from './live.js';
import { coloursOf } from './looks.js';

export type Door = 'shop' | 'chart' | 'book';

/** What an upgrade gives now; `calm` is the state without a whirl or a friend, which would blur it. */
const GIVES: Record<UpgradeId, (s: State) => string> = {
  tank: (s) => `${decimal(tankOf(s))} lít`,
  thrift: (s) => `${decimal(burnOf(s), 2)} lít/giây`,
  reach: (s) => `${decimal(reachOf(s) * 2)} m`,
  pull: (s) => `${weight(pullOf(s))}/giây`,
  hold: (s) => weight(holdOf(s)),
  speed: (s) => `${decimal(speedOf(s))} m/giây`,
  price: (s) => `×${decimal(priceOf(s), 2)}`,
  swirl: (s) => `${decimal(swirlSeconds(s))} giây`,
  fleet: (s) => `${s.ups.fleet} thúng`,
  crew: (s) => `${weight(crewHold(s))}, ${decimal(crewSpeed(s))} m/giây`,
};
const give = (s: State, id: UpgradeId, more = 0) =>
  GIVES[id]({ ...s, swirl: 0, friend: 0, ups: { ...s.ups, [id]: s.ups[id] + more } });

const DOORS: readonly (readonly [Door, string])[] = [
  ['shop', 'Nâng cấp'],
  ['chart', 'Hải đồ'],
  ['book', 'Sổ biển'],
];

/** While a buying button is held down it buys again this often (ms). */
const AGAIN_MS = 130;

export class Pages {
  door: Door | null = null;
  private live = new Live();

  constructor(
    private readonly root: HTMLElement,
    private readonly state: () => State,
    private readonly act: (input: Input) => void,
    private readonly read: (letter: number) => void,
    private readonly turn: (door: Door) => void,
    /** Is there a page to turn to, and something new on it? */
    private readonly marks: (door: Door) => { shown: boolean; fresh: boolean },
  ) {}

  open(door: Door | null) {
    this.door = door;
    this.root.hidden = door === null;
    this.root.dataset.door = door ?? '';
    document.body.classList.toggle('paged', door !== null);
    if (door) this.build();
  }

  update() {
    if (this.door) this.live.run();
  }

  build() {
    this.live = new Live();
    const { live, state } = this;
    const body = el('div', { class: 'body' });
    const build = { shop: this.shop, chart: this.chart, book: this.book }[this.door ?? 'shop'];
    build.call(this, live, body);
    this.root.replaceChildren(
      el(
        'header',
        {},
        el(
          'nav',
          {},
          ...DOORS.map(([door, name]) => {
            const tab = el(
              'button',
              { class: `tab ${door}`, onclick: () => this.turn(door) },
              pic(doorPicture(door)),
              el('span', {}, name),
            );
            if (door === this.door) tab.setAttribute('aria-current', 'page');
            live.flag(tab, 'away', () => !this.marks(door).shown);
            return live.flag(tab, 'fresh', () => this.marks(door).fresh);
          }),
        ),
        live.text(el('b', { class: 'cash' }), () => money(state().cash)),
      ),
      body,
    );
  }

  /** A button that buys at the press, and goes on while it is held. */
  private buyer(input: Input, more: string, price: () => number, live: Live): HTMLElement {
    const button = el('button', { class: `price ${more}` });
    live.text(button, () => money(price()));
    live.able(button, () => this.state().cash >= price());
    let timer = 0;
    const stop = () => window.clearTimeout(timer);
    const again = () => {
      if (this.state().cash < price() || !button.isConnected) return;
      this.act(input);
      timer = window.setTimeout(again, AGAIN_MS);
    };
    button.addEventListener('pointerdown', (event) => {
      if (event.button) return;
      this.act(input);
      stop();
      if (input.act === 'buy') timer = window.setTimeout(again, 420);
    });
    for (const end of ['pointerup', 'pointerleave', 'pointercancel'])
      button.addEventListener(end, stop);
    button.addEventListener('keydown', (event) => {
      if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) this.act(input);
    });
    return button;
  }

  private shop(live: Live, body: HTMLElement) {
    const { state } = this;
    const yard = el('section', { class: 'yard' });
    live.part(
      yard,
      () => String(state().hull),
      (inner) => {
        const { hull } = state();
        const next = HULLS[hull + 1];
        if (!next)
          return [
            el('div', { class: 'slip' }, pic(hullPicture(hull), hull < 2 ? 'round' : 'boat')),
            el(
              'div',
              { class: 'words' },
              el('b', {}, hullOf(state()).name),
              el('span', {}, 'Con tàu lớn nhất xóm'),
            ),
          ];
        return [
          el('div', { class: 'slip' }, pic(hullPicture(hull + 1), hull + 1 < 2 ? 'round' : 'boat')),
          el('div', { class: 'words' }, el('b', {}, next.name), el('span', {}, next.says)),
          this.buyer({ act: 'hull' }, 'big', () => next.cost, inner),
        ];
      },
    );
    const list = el('ul', { class: 'gear' });
    for (const id of UPGRADE_IDS) {
      const { name, says } = UPGRADES[id];
      const top = () => topOf(state(), id);
      const row = el(
        'li',
        {},
        pic(upgradePicture(id)),
        el(
          'div',
          { class: 'words' },
          el('b', {}, name),
          live.part(
            el('span', { class: 'give' }),
            () => `${give(state(), id)}|${state().ups[id] >= top()}`,
            () => {
              const s = state();
              if (id === 'fleet' && s.ups.fleet === 0) return [says];
              return s.ups[id] >= top()
                ? [give(s, id)]
                : [give(s, id), el('i', {}, '→'), el('em', {}, give(s, id, 1))];
            },
          ),
          live.part(
            el('span', { class: 'pips' }),
            () => `${state().ups[id]}/${top()}`,
            () => {
              const most = top();
              if (most > 40) return [`Bậc ${state().ups[id]}`];
              // Only the levels that this boat brought: the rest are full.
              const each = UPGRADES[id].perHull ?? most;
              const from = UPGRADES[id].max ? 0 : most - each;
              return Array.from({ length: each }, (_, i) =>
                el('i', { class: from + i < state().ups[id] ? 'on' : '' }),
              );
            },
          ),
        ),
        live.part(
          el('div', { class: 'buy' }),
          () => String(state().ups[id] >= top()),
          (inner) =>
            state().ups[id] >= top()
              ? [
                  el(
                    'span',
                    { class: 'done' },
                    UPGRADES[id].max || state().hull === HULLS.length - 1
                      ? 'Hết bậc'
                      : 'Chờ tàu mới',
                  ),
                ]
              : [this.buyer({ act: 'buy', id }, '', () => costOf(state(), id), inner)],
        ),
      );
      list.append(row);
    }
    body.append(yard, list);
  }

  private chart(live: Live, body: HTMLElement) {
    const { state } = this;
    const list = el('ol', { class: 'chart' });
    live.part(
      list,
      () =>
        `${state().reached}:${state().bay}:${state().seas.map(({ back, done }) => `${back}${done}`)}`,
      (inner) => {
        const s = state();
        const shown = Math.max(BAYS.length, s.reached + 1);
        return Array.from({ length: shown }, (_, bay) => {
          const { name, says } = bayOf(bay);
          const open = bay <= s.reached;
          const here = bay === s.bay;
          const dish = el('div', { class: 'dish' });
          dish.style.setProperty('--sea', coloursOf(bay).mark);
          inner.watch(
            () => Math.round(cleanOf(state(), bay) * 200) / 2,
            (share) => dish.style.setProperty('--clean', `${share}%`),
          );
          dish.append(inner.text(el('b', {}), () => (open ? percent(cleanOf(state(), bay)) : '')));
          return el(
            'li',
            { class: `${open ? '' : 'shut'} ${here ? 'here' : ''}` },
            dish,
            el(
              'div',
              { class: 'words' },
              el('b', {}, name),
              el('span', {}, open ? says : `Dọn ${percent(OPENS)} ${bayOf(bay - 1).name}`),
              open &&
                inner.text(el('span', { class: 'guests' }), () => {
                  const guests = guestsOf(state(), bay);
                  return guests >= 0.1 ? `Khách ghé ${money(guests * 60)}/phút` : '';
                }),
            ),
            open &&
              (here
                ? el('span', { class: 'done' }, 'Đang ở đây')
                : el(
                    'button',
                    { class: 'go', onclick: () => this.act({ act: 'sail', bay }) },
                    'Ra đó',
                  )),
          );
        });
      },
    );
    body.append(list);
  }

  private book(live: Live, body: HTMLElement) {
    const { state } = this;
    live.part(
      body,
      () =>
        `${state().reached}:${state().seas.map(({ back, finds, letter }) => `${back}.${finds}.${letter}`)}`,
      () => {
        const s = state();
        const seen = Math.min(BAYS.length, s.reached + 1);
        const letters = LETTERS.map((_, i) =>
          s.seas[i]?.letter
            ? el(
                'button',
                { class: 'letter', onclick: () => this.read(i) },
                pic(bottlePicture()),
                `Lá thứ ${i + 1}`,
              )
            : el('span', { class: 'letter none' }, pic(bottlePicture()), `Lá thứ ${i + 1}`),
        );
        const some = s.seas.some(({ letter }) => letter);
        return [
          el('p', { class: 'total' }, 'Đã vớt ', el('b', {}, weight(s.kg))),
          some && el('div', { class: 'letters' }, ...letters),
          ...Array.from({ length: seen }, (_, bay) => {
            const sea = s.seas[bay];
            return el(
              'section',
              { class: 'shelf' },
              el('h3', {}, BAYS[bay]?.name ?? ''),
              el(
                'div',
                { class: 'lives' },
                ...RETURNS.map((share, i) => {
                  const id = bay * 4 + i;
                  const creature = CREATURES[id];
                  const here = i < (sea?.back ?? 0);
                  return el(
                    'article',
                    { class: here ? 'life' : 'life none' },
                    pic(creaturePicture(id)),
                    el('b', {}, here ? (creature?.name ?? '') : `Nước sạch ${percent(share)}`),
                    here && el('span', {}, creature?.says),
                    here &&
                      creature &&
                      el('em', {}, `${PERK_SAYS[creature.perk]} ${Math.round(creature.by * 100)}%`),
                  );
                }),
              ),
              el(
                'div',
                { class: 'odds' },
                ...Array.from({ length: FINDS_EACH }, (_, i) => {
                  const id = bay * FINDS_EACH + i;
                  const got = ((sea?.finds ?? 0) >> i) & 1;
                  return el(
                    'article',
                    { class: got ? 'odd' : 'odd none' },
                    pic(findPicture(id)),
                    got ? el('b', {}, FINDS[id]?.name) : el('b', {}, 'Còn dưới đáy'),
                    got ? el('span', {}, FINDS[id]?.story) : null,
                  );
                }),
              ),
            );
          }),
        ];
      },
    );
  }
}
