/** The two pages over the field: the drum of upgrades and the golden turtle. */
import { NODES, type NodeId, PERKS, QUARTERS } from '../server/game/content.js';
import type { Input, State } from '../server/game/model.js';
import { clawsFor, firstNight, nodeCost, nodeOpen, perkCost } from '../server/game/power.js';
import { CLAWS } from '../server/game/tuning.js';
import { Drum, nodeFace, QUARTER_IDS } from './drum.js';
import { amount } from './format.js';
import { glyph, PERK_GLYPH } from './icons.js';
import { el, Live } from './live.js';
import { Sheet } from './sheet.js';
import { Shell } from './shell.js';
import { rankWords } from './words.js';

export type Door = 'drum' | 'shell';

export class Pages {
  door: Door | null = null;
  private readonly live = new Live();
  private readonly drum: Drum;
  private readonly shell: Shell;
  private readonly wares: Record<Door, Sheet>;
  private readonly parts: Record<Door, HTMLElement>;
  private sure = false;

  constructor(
    private readonly page: HTMLElement,
    private readonly state: () => State,
    private readonly act: (input: Input) => void,
    shut: () => void,
    tap: () => void,
  ) {
    const buyNode = () => this.act({ act: 'buy', id: this.drum.picked });
    const buyPerk = () => this.act({ act: 'perk', id: this.shell.picked });
    this.drum = new Drum(state, (_, again) => {
      if (again) buyNode();
      else tap();
      this.update();
    });
    this.shell = new Shell(state, (_, again) => {
      if (again) buyPerk();
      else tap();
      this.update();
    });
    for (const id of QUARTER_IDS) this.drum.addTab(id, QUARTERS[id]);
    this.wares = {
      drum: new Sheet(
        () => (this.on() ? this.nodeWare(this.drum.picked) : null),
        () => this.drum.picked,
        buyNode,
      ),
      shell: new Sheet(
        () => (this.on() ? this.perkWare() : null),
        () => this.shell.picked,
        buyPerk,
      ),
    };
    const head = (title: string, coin: 'dong' | 'mong') => {
      const purse = el('b', { class: `sum ${coin}` });
      this.live.text(purse, () =>
        this.on() ? amount(coin === 'dong' ? state().cash : state().claws) : '',
      );
      return el('header', {}, el('h2', {}, title), purse);
    };
    this.parts = {
      drum: el(
        'div',
        { class: 'sheet drums' },
        head('Trống đồng', 'dong'),
        this.drum.node,
        el('div', { class: 'side' }, this.wares.drum.node),
      ),
      shell: el(
        'div',
        { class: 'sheet shells' },
        head('Rùa vàng', 'mong'),
        this.shell.node,
        el('div', { class: 'side' }, this.wares.shell.node, this.rebirth()),
      ),
    };
    const close = el('button', { class: 'shut', label: 'Đóng', onclick: shut }, '×');
    page.replaceChildren(this.parts.drum, this.parts.shell, close);
    page.addEventListener('pointerdown', (e) => e.target === page && shut());
  }

  /** Whether a run is on screen yet. */
  private on(): boolean {
    return Boolean(this.state());
  }

  private nodeWare(id: NodeId) {
    const state = this.state();
    const node = NODES[id];
    const rank = state.ups[id];
    const top = rank >= node.max;
    const missing = node.needs.filter((need) => !state.ups[need]);
    const price = nodeCost(state, id);
    return {
      ...{ icon: nodeFace(id), name: node.name, says: node.says },
      now: node.by || node.room ? rankWords(id, rank) : '',
      next: (node.by || node.room) && !top ? rankWords(id, rank + 1) : '',
      needs: nodeOpen(state, id)
        ? ''
        : `Cần ${missing.map((need) => NODES[need].name).join(' và ')}`,
      price: top ? '' : amount(price),
      ...{
        coin: 'dong' as const,
        payable: state.cash >= price,
        verb: node.by || rank ? 'Đúc' : 'Mở',
      },
    };
  }

  private perkWare() {
    const state = this.state();
    const id = this.shell.picked;
    const { name, says, max } = PERKS[id];
    const rank = state.perks[id];
    const price = perkCost(state, id);
    return {
      ...{ icon: glyph(PERK_GLYPH[id]), name, says },
      now: max === 1 ? '' : `Bậc ${rank}`,
      next: max === 1 || rank >= max ? '' : `Bậc ${rank + 1}`,
      ...{ needs: '', price: rank >= max ? '' : amount(price), coin: 'mong' as const },
      ...{ payable: state.claws >= price, verb: 'Xin rùa' },
    };
  }

  /** Starting over: what it gives, and a second thought. */
  private rebirth(): HTMLElement {
    const box = el('div', { class: 'again' });
    this.live.part(
      box,
      () => (this.on() ? `${this.state().held}|${this.state().best}|${this.sure}` : ''),
      () => {
        if (!this.on()) return [];
        const state = this.state();
        const claws = clawsFor(state.held);
        if (!claws)
          return [
            el('h3', {}, 'Xây lại thành'),
            el('p', {}, `Rùa vàng cho móng khi giữ được đêm ${CLAWS.from}`),
          ];
        const ask = el(
          'button',
          {
            class: `rebirth ${this.sure ? 'sure' : ''}`,
            onclick: () => {
              if (this.sure) this.act({ act: 'rebirth' });
              this.sure = !this.sure;
              this.update();
            },
          },
          el('span', {}, this.sure ? 'Chắc chưa? Bấm lần nữa' : 'Xây lại thành'),
          el('b', {}, `+${amount(claws)}`),
        );
        return [
          el('h3', {}, 'Xây lại thành'),
          el(
            'p',
            {},
            `Về đêm ${Math.min(firstNight(state), state.best + 1)}, bỏ đồng, nâng cấp và công trình. Móng và mai rùa giữ mãi.`,
          ),
          ask,
        ];
      },
    );
    return box;
  }

  open(door: Door | null) {
    this.door = door;
    this.sure = false;
    this.page.hidden = door === null;
    this.parts.drum.hidden = door !== 'drum';
    this.parts.shell.hidden = door !== 'shell';
    this.fit();
    if (door) this.update();
  }

  /** Shows the trade that a thing belongs to. */
  pick(id: NodeId) {
    this.drum.picked = id;
    this.drum.show(NODES[id].quarter);
  }

  fit() {
    this.drum.node.classList.toggle('part', Math.min(innerWidth, innerHeight) < 600);
    this.drum.show(this.drum.quarter);
  }

  update() {
    if (!this.door) return;
    this.live.run();
    this.wares[this.door].update();
    if (this.door === 'drum') this.drum.update();
    else this.shell.update();
  }
}
