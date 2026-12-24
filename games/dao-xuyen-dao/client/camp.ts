/** The camp's pages: what to buy, the rigs, and what has been found. */
import {
  ARTIFACT_IDS,
  ARTIFACTS,
  BEASTS,
  K,
  LAYERS,
  RELICS,
  RELICS_EACH,
  TOOL_EVERY,
  TOOLS,
  TROPHIES,
  toolOf,
  UPGRADE_IDS,
  UPGRADES,
  type UpgradeId,
} from '../server/game/content.js';
import {
  artifact,
  bombPower,
  bombRadius,
  cost,
  critChance,
  income,
  lampOf,
  offered,
  power,
  priceShare,
  rigCost,
  rigYield,
  stars,
  starsOf,
  streakPay,
  streakTop,
  swing,
} from '../server/game/economy.js';
import type { Input, State } from '../server/game/model.js';
import { BEAST, MOLE, RELIC, RIG } from '../server/game/tuning.js';
import { coins, decimal } from './format.js';
import {
  beastPicture,
  type IconId,
  icon,
  molePicture,
  thingPicture,
  toolPicture,
} from './icons.js';
import { el, Live } from './live.js';
import { STRATA } from './looks.js';

export type Page = 'tools' | 'rigs' | 'finds';
const PAGES: readonly { id: Page; name: string }[] = [
  { id: 'tools', name: 'Đồ nghề' },
  { id: 'rigs', name: 'Giàn khoan' },
  { id: 'finds', name: 'Sưu tập' },
];

const image = (src: string) => {
  const img = el('img', { class: 'pic' });
  img.src = src;
  img.alt = '';
  return img;
};
export const pic = (id: IconId) => el('i', { class: 'pic', html: icon(id) });

/** What an upgrade gives at the state's level, in a few words. */
const GIVES: Record<UpgradeId, (s: State) => string> = {
  tool: (s) => `Sức ${coins(power(s) * 10)}`,
  pace: (s) => `${decimal(60 / Math.max(2, Math.round(swing(s))))} nhát/giây`,
  lamp: (s) => `${decimal(lampOf(s) / 60)} giây`,
  streak: (s) => `Tới ×${decimal(streakPay(streakTop(s)))}`,
  price: (s) => `Bán ×${decimal(priceShare(s))}`,
  bomb: (s) => `${s.ups.bomb} quả`,
  blast: (s) => `Sức ${coins(bombPower(s) * 10)}, rộng ${decimal(bombRadius(s))}`,
  luck: (s) => `${decimal(critChance(s) * 100)}% ×5`,
  mole: (s) => `${s.ups.mole} con`,
  claw: (s) => `Sức ${coins(power(s) * 10 * (MOLE.share + MOLE.more * s.ups.claw))}`,
};

export class Camp {
  page: Page = 'tools';
  private live = new Live();
  /** The purse as it is shown: it counts up to what is in it. */
  private shown = 0;
  private body = new Live();
  private bodyKey = '';
  private readonly main: HTMLElement;

  constructor(
    root: HTMLElement,
    private readonly state: () => State,
    private readonly act: (input: Input) => void,
  ) {
    const s = state;
    const purse = el('b', { class: 'purse-sum' });
    this.live.text(purse, () => coins(this.shown));
    const flow = el('span', { class: 'purse-flow' });
    this.live.text(flow, () => (income(s()) ? `+${coins(income(s()))}/giây` : ''));
    const tabs = el('nav', { class: 'tabs' });
    for (const { id, name } of PAGES) {
      const tab = el('button', { class: 'tab', onclick: () => this.open(id) }, name);
      this.live.flag(tab, 'on', () => this.page === id);
      this.live.watch(
        () => id === 'rigs' && s().reached < 1,
        (hidden) => {
          tab.hidden = hidden;
        },
      );
      tabs.append(tab);
    }
    this.main = el('div', { class: 'sheet-body' });
    root.append(
      el('header', { class: 'purse' }, el('i', { class: 'coin' }), purse, flow),
      tabs,
      this.main,
    );
  }

  open(page: Page) {
    this.page = page;
    this.main.scrollTop = 0;
    this.update();
  }

  update(dt = 0) {
    const s = this.state();
    const gap = s.cash - this.shown;
    this.shown = gap < 1 + s.cash * 0.002 ? s.cash : this.shown + gap * Math.min(1, dt * 4);
    if (this.page === 'rigs' && s.reached < 1) this.page = 'tools';
    const key = [this.page, s.islands, s.reached, s.relics.length, ...s.slain].join();
    if (key !== this.bodyKey) {
      this.bodyKey = key;
      this.body = new Live();
      this.main.replaceChildren(...this[this.page]());
    }
    this.live.run();
    this.body.run();
  }

  private price(cost: () => number, done: () => boolean) {
    const s = this.state;
    const tag = el('span', { class: 'price' });
    this.body.text(tag, () => (done() ? 'Hết cỡ' : coins(cost())));
    this.body.flag(tag, 'can', () => !done() && s().cash >= cost());
    this.body.flag(tag, 'done', done);
    return tag;
  }

  private tools(): Node[] {
    const s = this.state;
    const { body } = this;
    return UPGRADE_IDS.filter((id) => offered(s(), id)).map((id) => {
      const up = UPGRADES[id];
      const full = () => s().ups[id] >= up.max;
      const art = el('i', { class: 'art' });
      body.watch(
        () => (id === 'tool' ? toolOf(s().ups.tool) : 0),
        (tier) =>
          art.replaceChildren(
            id === 'tool'
              ? image(toolPicture(tier))
              : id === 'mole'
                ? image(molePicture())
                : pic(id),
          ),
      );
      const name = el('b');
      body.text(name, () => (id === 'tool' ? (TOOLS[toolOf(s().ups.tool)]?.name ?? '') : up.name));
      const now = body.text(el('span'), () => GIVES[id](s()));
      const next = body.text(el('span', { class: 'next' }), () =>
        full() ? '' : GIVES[id]({ ...s(), ups: { ...s().ups, [id]: s().ups[id] + 1 } }),
      );
      const row = el(
        'button',
        { class: `up up-${id}`, onclick: () => this.act({ act: 'buy', id }) },
        art,
        el('span', { class: 'what' }, name, el('small', {}, now, next)),
        this.price(() => cost(s(), id), full),
      );
      if (id === 'tool') {
        // The four steps to the next tool.
        const steps = el('i', { class: 'steps' });
        for (let i = 0; i < TOOL_EVERY; i++) {
          const step = el('i');
          body.flag(step, 'on', () => s().ups.tool % TOOL_EVERY > i);
          steps.append(step);
        }
        body.watch(
          () => toolOf(s().ups.tool) >= TOOLS.length - 1,
          (last) => {
            steps.hidden = last;
          },
        );
        row.append(steps);
      }
      body.able(row, () => !full() && s().cash >= cost(s(), id));
      return row;
    });
  }

  private rigs(): Node[] {
    const s = this.state;
    const { body } = this;
    return LAYERS.slice(0, 7).flatMap((layer, i) => {
      if (i >= s().reached) return [];
      const level = () => s().rigs[i] ?? 0;
      const full = () => level() >= RIG.max;
      const art = el('i', { class: 'art ground' }, image(thingPicture(K.oreA, i)));
      art.style.setProperty('--ground', STRATA[i]?.base ?? '');
      const row = el(
        'button',
        { class: 'up', onclick: () => this.act({ act: 'rig', layer: i }) },
        art,
        el(
          'span',
          { class: 'what' },
          el('b', {}, layer.name),
          el(
            'small',
            {},
            body.text(el('span'), () =>
              level() ? `+${coins(rigYield(s(), i, level()))}/giây` : 'Chưa dựng',
            ),
            body.text(el('span', { class: 'next' }), () =>
              full() ? '' : `+${coins(rigYield(s(), i, level() + 1))}/giây`,
            ),
          ),
        ),
        this.price(() => rigCost(i, level()), full),
        body.text(el('em', { class: 'level' }), () => (level() ? `Cấp ${level()}` : '')),
      );
      body.able(row, () => !full() && s().cash >= rigCost(i, level()));
      return row;
    });
  }

  private finds(): Node[] {
    const s = this.state();
    const nodes: Node[] = [];
    const held = ARTIFACT_IDS.filter((id) => artifact(s, id));
    if (held.length)
      nodes.push(
        el('h3', {}, 'Cổ vật từ lõi'),
        ...held.map((id) => {
          const level = artifact(s, id);
          return el(
            'div',
            { class: 'gift' },
            el('i', { class: 'art' }, pic(`artifact:${id}`)),
            el(
              'span',
              { class: 'what' },
              el('b', {}, `${ARTIFACTS[id].name}${level > 1 ? ` ${'I'.repeat(level)}` : ''}`),
              el('small', {}, ARTIFACTS[id].says[level - 1] ?? ''),
            ),
          );
        }),
      );
    nodes.push(
      el(
        'h3',
        {},
        `Đồ cổ ${s.relics.length}/${RELICS.length}`,
        el(
          'small',
          {},
          s.relics.length ? `Bán giá +${Math.round(RELIC.bonus * s.relics.length * 100)}%` : '',
        ),
      ),
    );
    const known = s.islands > 0 ? LAYERS.length : s.reached + 1;
    const relics: Node[] = [];
    LAYERS.slice(0, 7).forEach((layer, i) => {
      if (i >= known) return;
      const shelf = el('div', { class: 'shelf' }, el('em', {}, layer.name));
      shelf.style.setProperty('--ground', STRATA[i]?.mark ?? '');
      for (let j = 0; j < RELICS_EACH; j++) {
        const id = i * RELICS_EACH + j;
        const found = s.relics.includes(id);
        shelf.append(
          el(
            'figure',
            { class: found ? 'found' : 'missing' },
            pic(`relic:${id}`),
            el('figcaption', {}, found ? (RELICS[id] ?? '') : ''),
          ),
        );
      }
      relics.push(shelf);
    });
    const zoo = BEASTS.flatMap(({ name }, i) => {
      if (i >= known) return [];
      const slain = s.slain[i] ?? 0;
      const won = starsOf(slain);
      const next = TROPHIES[won];
      return el(
        'figure',
        { class: slain ? 'found' : 'missing' },
        image(beastPicture(i)),
        el('figcaption', {}, slain ? name : ''),
        el(
          'span',
          { class: 'stars' },
          ...TROPHIES.map((_, star) => el('i', { class: star < won ? 'won' : '' })),
        ),
        el('small', {}, slain ? (next ? `${slain}/${next}` : String(slain)) : ''),
      );
    });
    nodes.push(
      ...relics,
      el(
        'h3',
        {},
        'Sinh vật đã diệt',
        el('small', {}, stars(s) ? `Bán giá +${Math.round(BEAST.star * stars(s) * 100)}%` : ''),
      ),
      el('div', { class: 'zoo' }, ...zoo),
    );
    return nodes;
  }
}
