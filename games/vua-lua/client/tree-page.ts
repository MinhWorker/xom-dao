/**
 * The tree of trades over the whole screen: dragged with a finger or the mouse, pinched or wheeled
 * nearer. A tap on a node pops up beside it what it gives now and next; another tap buys it.
 */
import { type Bough, NODE_IDS, type NodeId, TREE } from '../server/game/content.js';
import type { State } from '../server/game/model.js';
import {
  hasRoots,
  isOpen,
  isPerk,
  isStation,
  lacksOf,
  moveOf,
  priceOf,
  rankOf,
  type Standing,
  standingOf,
  topOf,
} from '../server/game/tree.js';
import { type Box, beside, boxOf, perch, shared } from './beside.js';
import { money } from './format.js';
import type { Desk } from './hud.js';
import type { Ledger } from './ledger.js';
import { el, Live, pic } from './live.js';
import type { Spot } from './places.js';
import { GROUND, SPOTS, TREE_BOX, treeSvg } from './tree-art.js';
import { lackText, nodeGives, nodeIcon, nodeName } from './words.js';

const ZOOM = { least: 0.34, most: 1.5 };
/** How far a node's picture, name and price reach from its spot (px at zoom 1). */
const AROUND = { side: 50, top: 42, bottom: 74 };
/** A press that moves further than this drags the tree and taps nothing (px). */
const SLIP = 7;
const PLAQUES: Record<Bough, { name: string; at: readonly [number, number] }> = {
  ruong: { name: 'Ruộng', at: [-128, -34] },
  xuong: { name: 'Xưởng', at: [0, -36] },
  ban: { name: 'Bán hàng', at: [134, -34] },
  drone: { name: 'Drone', at: [114, -216] },
  goc: { name: 'Gia truyền', at: [0, 150] },
};

interface Parts {
  button: HTMLButtonElement;
  rank: HTMLElement;
  price: HTMLElement;
  drawn: Element[];
  was: string;
}

export class TreePage {
  chosen: NodeId | null = null;
  private readonly nodes = new Map<NodeId, Parts>();
  private readonly sky = el('div', { class: 'tree-sky' });
  private readonly world = el('div', { class: 'tree-world' });
  private readonly about = el('aside', { class: 'tree-about perched' });
  private readonly whole = el(
    'button',
    { class: 'whole', label: 'Xem cả cây', onclick: () => this.showAll(true) },
    pic('ui:cay'),
  );
  private readonly till = el('span', { class: 'till' });
  private numbers = new Live();
  private aboutLive = new Live();
  private aboutIs = '';
  /** The node the card on show was put up for. */
  private aboutOf: NodeId | null = null;
  private camera = { x: 0, y: 0, scale: 1 };
  private readonly fingers = new Map<number, Spot>();
  private press: { at: Spot; slipped: boolean } | null = null;
  private glide = 0;

  constructor(
    private readonly box: HTMLElement,
    private readonly desk: Desk,
    private readonly ledger: Ledger,
    private readonly shut: () => void,
  ) {
    this.build();
    this.listen();
  }

  private build() {
    this.world.innerHTML = treeSvg();
    for (const [bough, { name, at }] of Object.entries(PLAQUES)) {
      const plaque = el('span', { class: 'plaque' }, name);
      plaque.dataset.bough = bough;
      place(plaque, at);
      this.world.append(plaque);
    }
    for (const id of NODE_IDS) {
      const rank = el('span', { class: 'rank' });
      const price = el('span', { class: 'price' });
      const button = el(
        'button',
        { class: 'node', label: nodeName(id), onclick: () => this.tapped(id) },
        el('span', { class: 'fruit' }, pic(nodeIcon(id))),
        rank,
        el('span', { class: 'name' }, nodeName(id)),
        price,
      );
      button.dataset.node = id;
      button.dataset.bough = TREE[id].bough;
      place(button, SPOTS[id]);
      this.world.append(button);
      const drawn = [...this.world.querySelectorAll(`.tree-art [data-node="${id}"]`)];
      this.nodes.set(id, { button, rank, price, drawn, was: '' });
    }
    this.sky.append(this.world);
    this.box.replaceChildren(
      el(
        'header',
        {},
        el('button', { class: 'shut', label: 'Đóng cây nghề', onclick: () => this.shut() }, '‹'),
        el('h2', {}, 'Cây nghề'),
        this.till,
      ),
      this.sky,
      this.whole,
      this.about,
    );
  }

  /** A new run: nothing is chosen and nothing grows on being shown. */
  reset() {
    this.chosen = null;
    this.aboutIs = '';
    this.aboutOf = null;
    for (const parts of this.nodes.values()) parts.was = '';
    this.numbers = new Live();
    this.till.replaceChildren(
      pic('ui:tien'),
      this.numbers.text(el('b'), () => money(this.ledger.tally.shown('tien'))),
      this.numbers.part(
        el('span', { class: 'grains' }),
        () => String(hasRoots(this.desk.state()) ? this.desk.state().gold : ''),
        () =>
          hasRoots(this.desk.state())
            ? [pic('ui:vang'), el('b', {}, String(this.desk.state().gold))]
            : [],
      ),
    );
    if (!this.box.hidden) this.refresh();
  }

  show(node: NodeId | null) {
    this.box.hidden = false;
    this.chosen = node;
    this.refresh();
    const state = this.desk.state();
    if (node) this.focus(node, 1, false);
    else if (innerWidth < 1000 || state.level < 4) {
      const next = this.cheapest(state);
      if (next && NODE_IDS.filter((id) => rankOf(state, id)).length > 4)
        this.focus(next, 0.86, false);
      else this.showAll(false);
    } else this.showAll(false);
  }

  hide() {
    this.box.hidden = true;
    this.chosen = null;
    this.fingers.clear();
    this.press = null;
  }

  /** The node a player with this purse would look for first. */
  private cheapest(state: State): NodeId | null {
    let best: NodeId | null = null;
    for (const id of NODE_IDS) {
      if (isPerk(id) || !['ready', 'dear'].includes(standingOf(state, id))) continue;
      if (!best || priceOf(state, id) < priceOf(state, best)) best = id;
    }
    return best;
  }

  /** Where a node or the till is in the window. */
  spot(what: NodeId | 'till'): Spot | null {
    if (this.box.hidden) return null;
    const node = what === 'till' ? this.till : this.nodes.get(what)?.button.firstElementChild;
    const box = node?.getBoundingClientRect();
    return box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null;
  }

  runNumbers() {
    if (!this.box.hidden) this.numbers.run();
  }

  refresh() {
    if (this.box.hidden) return;
    const state = this.desk.state();
    const roots = hasRoots(state);
    this.box.classList.toggle('rooted', roots);
    this.box.classList.toggle('grounded', standingOf(state, 'drone') === 'far');
    for (const [id, parts] of this.nodes) {
      const standing = standingOf(state, id);
      const rank = rankOf(state, id);
      const now = `${standing}:${rank}:${this.chosen === id}:${lacksOf(state, id).length}`;
      if (now === parts.was) continue;
      this.dress(state, id, parts, standing, rank);
      parts.was = now;
    }
    this.tell(state);
    this.numbers.run();
  }

  private dress(state: State, id: NodeId, parts: Parts, standing: Standing, rank: number) {
    const { button, drawn } = parts;
    const grew = parts.was !== '' && Number(parts.was.split(':')[1]) === 0 && rank > 0;
    button.className = `node ${standing}${rank ? ' owned' : ''}${this.chosen === id ? ' on' : ''}`;
    button.tabIndex = standing === 'far' ? -1 : 0;
    const top = topOf(state, id);
    parts.rank.replaceChildren(
      ...(rank === 0 || top === 1
        ? []
        : top <= 6
          ? Array.from({ length: top }, (_, i) => el('i', { class: i < rank ? 'pip got' : 'pip' }))
          : [el('b', {}, `${rank}/${top}`)]),
    );
    const lack = lacksOf(state, id).find((l) => 'level' in l);
    parts.price.textContent =
      standing === 'ready' || standing === 'dear'
        ? isPerk(id)
          ? `${priceOf(state, id)} hạt`
          : money(priceOf(state, id))
        : standing === 'next' && lack && 'level' in lack
          ? `Cấp nhà ${lack.level}`
          : '';
    for (const part of drawn) {
      part.classList.remove('full', 'ready', 'dear', 'next', 'far', 'owned', 'grew');
      part.classList.add(standing);
      if (rank) part.classList.add('owned');
      if (grew) part.classList.add('grew');
      if (part.classList.contains('crown'))
        (part as SVGElement).style.setProperty(
          '--lush',
          String(0.72 + 0.4 * Math.min(1, rank / Math.min(top, 6))),
        );
    }
  }

  /** The card of the chosen node. */
  private tell(state: State) {
    const id = this.chosen;
    this.box.classList.toggle('telling', id !== null);
    const now = id
      ? `${id}:${rankOf(state, id)}:${standingOf(state, id) === 'next'}:${lacksOf(state, id).length}:${state.level}`
      : '';
    if (now === this.aboutIs) {
      this.aboutLive.run();
      return;
    }
    this.aboutIs = now;
    this.aboutLive = new Live();
    const fresh = id !== this.aboutOf;
    this.aboutOf = id;
    if (!id) return;
    const rank = rankOf(state, id);
    const top = topOf(state, id);
    const lacks = lacksOf(state, id);
    const s = this.desk.state;
    const line = (name: string, text: string, kind: string) =>
      text && el('p', { class: kind }, el('small', {}, name), text);
    const purse = () => (isPerk(id) ? s().gold : s().cash);
    const lines: (HTMLElement | false | '')[] = [
      el(
        'div',
        { class: 'big' },
        pic(nodeIcon(id)),
        el(
          'div',
          {},
          el('h2', {}, nodeName(id)),
          el('small', {}, top > 1 ? `Cấp ${rank}/${top}` : rank ? 'Đã có' : 'Chưa có'),
        ),
        el('button', { class: 'x', label: 'Đóng', onclick: () => this.choose(null) }, '×'),
      ),
      line('Bây giờ', nodeGives(state, id, rank), 'now'),
      rank < top && line(rank ? 'Lên cấp' : 'Sẽ được', nodeGives(state, id, rank + 1), 'then'),
      lacks.length > 0 &&
        el(
          'div',
          { class: 'lacks' },
          el('small', {}, 'Cần trước'),
          ...lacks.map((lack) =>
            'node' in lack
              ? el(
                  'button',
                  { class: 'plain', onclick: () => this.choose(lack.node) },
                  pic(nodeIcon(lack.node)),
                  el('span', {}, lackText(lack)),
                )
              : el('span', { class: 'lack' }, pic('ui:tieng'), lackText(lack)),
          ),
        ),
      rank >= top
        ? el('p', { class: 'cap' }, 'Đã đủ cấp')
        : lacks.length === 0 &&
          this.aboutLive.able(
            el(
              'button',
              { class: 'buy', onclick: () => this.desk.act(moveOf(s(), id)) },
              el('span', {}, rank ? 'Nâng cấp' : isStation(id) ? 'Dựng' : 'Mở nhánh'),
              el('b', {}, isPerk(id) ? `${priceOf(state, id)} hạt` : money(priceOf(state, id))),
            ),
            () => purse() >= priceOf(s(), id),
          ),
      isStation(id) &&
        rank > 0 &&
        el(
          'button',
          { class: 'plain', onclick: () => this.desk.station(id) },
          pic('ui:nguoi'),
          el('span', {}, 'Món và người làm'),
        ),
    ];
    this.about.replaceChildren(...lines.filter((part) => part instanceof HTMLElement));
    this.settle();
    this.play(fresh ? 'pop' : 'grown');
  }

  private play(move: 'pop' | 'grown' | 'refused') {
    this.about.classList.remove('pop', 'grown', 'refused');
    void this.about.offsetWidth;
    this.about.classList.add(move);
  }

  /** Shakes the card: there is not enough to buy its node with. */
  refuse() {
    if (this.chosen) this.play('refused');
  }

  /** Puts the card beside its node, wherever the camera has it; it goes with a node out of sight. */
  settle() {
    const id = this.chosen;
    if (!id || this.box.hidden) return;
    const sky = boxOf(this.sky);
    const { x, y, scale } = this.camera;
    const around = (node: NodeId): Box => {
      const [nx, ny] = SPOTS[node];
      return {
        x: sky.x + x + (nx - AROUND.side) * scale,
        y: sky.y + y + (ny - AROUND.top) * scale,
        w: 2 * AROUND.side * scale,
        h: (AROUND.top + AROUND.bottom) * scale,
      };
    };
    const own = around(id);
    if (!shared(own, sky)) {
      this.chosen = null;
      this.refresh();
      return;
    }
    const state = this.desk.state();
    const others = NODE_IDS.filter((node) => node !== id && standingOf(state, node) !== 'far');
    perch(
      this.about,
      beside(
        own,
        { w: this.about.offsetWidth, h: this.about.offsetHeight },
        { x: sky.x + 6, y: sky.y + 6, w: sky.w - 12, h: sky.h - 12 },
        [...others.map(around), boxOf(this.whole)],
      ),
    );
  }

  /** A tap on a node tells about it, and a second one buys it. */
  private tapped(id: NodeId) {
    if (this.press?.slipped) return;
    const state = this.desk.state();
    if (this.chosen !== id) this.choose(id);
    else if (rankOf(state, id) < topOf(state, id) && isOpen(state, id))
      this.desk.act(moveOf(state, id));
    else this.choose(null);
  }

  private choose(id: NodeId | null) {
    if (this.press?.slipped) return;
    if (id && standingOf(this.desk.state(), id) === 'far') return;
    this.chosen = id;
    this.refresh();
    if (id) this.focus(id, this.camera.scale, true, true);
  }

  private free() {
    return { w: this.sky.clientWidth, h: this.sky.clientHeight };
  }

  /** Brings a node into the middle, or with `gently` only as far as it is out of sight. */
  private focus(id: NodeId, scale: number, smooth: boolean, gently = false) {
    const [x, y] = SPOTS[id];
    const { w, h } = this.free();
    const next = { x: w / 2 - x * scale, y: h / 2 - y * scale, scale };
    if (gently) {
      const edge = 80 * scale;
      const [nx, ny] = [this.camera.x + x * scale, this.camera.y + y * scale];
      next.x = this.camera.x + Math.max(edge - nx, 0) - Math.max(nx - (w - edge), 0);
      next.y = this.camera.y + Math.max(edge - ny, 0) - Math.max(ny - (h - edge * 1.1), 0);
    }
    this.move(next, smooth);
  }

  /** Fits all that is known of the tree into the window. */
  showAll(smooth: boolean) {
    const state = this.desk.state();
    const seen = NODE_IDS.filter((id) => standingOf(state, id) !== 'far').map((id) => SPOTS[id]);
    const xs = [...seen.map(([x]) => x), -170, 170];
    const ys = [...seen.map(([, y]) => y).filter((y) => y < GROUND), GROUND - 40];
    const [left, right] = [Math.min(...xs) - 90, Math.max(...xs) + 90];
    const [top, bottom] = [Math.min(...ys) - 82, Math.max(...ys) + 84];
    const { w, h } = this.free();
    const scale = Math.max(ZOOM.least, Math.min(1.15, w / (right - left), h / (bottom - top)));
    this.move(
      { x: w / 2 - ((left + right) / 2) * scale, y: h / 2 - ((top + bottom) / 2) * scale, scale },
      smooth,
    );
  }

  private move(to: typeof this.camera, smooth: boolean) {
    const { w, h } = this.free();
    const { scale } = to;
    // The tree cannot be dragged out of sight.
    const floor = hasRoots(this.desk.state()) ? TREE_BOX.bottom : GROUND + 70;
    const [mx, my] = [w * 0.5, h * 0.5];
    to.x = Math.max(mx - TREE_BOX.right * scale, Math.min(mx - TREE_BOX.left * scale, to.x));
    to.y = Math.max(my - floor * scale, Math.min(my - TREE_BOX.top * scale, to.y));
    this.camera = to;
    this.world.classList.toggle('glide', smooth);
    this.world.classList.toggle('afar', scale < 0.5);
    window.clearTimeout(this.glide);
    if (smooth) this.glide = window.setTimeout(() => this.world.classList.remove('glide'), 340);
    this.world.style.transform = `translate(${to.x.toFixed(1)}px, ${to.y.toFixed(1)}px) scale(${scale.toFixed(4)})`;
    this.settle();
  }

  private zoom(at: Spot, by: number) {
    const { x, y, scale } = this.camera;
    const next = Math.max(ZOOM.least, Math.min(ZOOM.most, scale * by));
    const k = next / scale;
    this.move({ x: at.x - (at.x - x) * k, y: at.y - (at.y - y) * k, scale: next }, false);
  }

  private listen() {
    const { sky } = this;
    const at = (e: PointerEvent | WheelEvent): Spot => {
      const box = sky.getBoundingClientRect();
      return { x: e.clientX - box.x, y: e.clientY - box.y };
    };
    sky.addEventListener('pointerdown', (e) => {
      if (!this.fingers.size) this.press = { at: at(e), slipped: false };
      this.fingers.set(e.pointerId, at(e));
    });
    sky.addEventListener('pointermove', (e) => {
      const before = this.fingers.get(e.pointerId);
      if (!before || !this.press) return;
      const now = at(e);
      const { press } = this;
      if (!press.slipped) {
        if (this.fingers.size < 2 && Math.hypot(now.x - press.at.x, now.y - press.at.y) < SLIP)
          return;
        press.slipped = true;
        sky.setPointerCapture(e.pointerId);
        this.world.classList.add('held');
      }
      const other = [...this.fingers].find(([id]) => id !== e.pointerId)?.[1];
      this.fingers.set(e.pointerId, now);
      if (other) {
        const gap = (p: Spot) => Math.max(20, Math.hypot(p.x - other.x, p.y - other.y));
        const mid = (p: Spot) => ({ x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 });
        const [from, to] = [mid(before), mid(now)];
        const { x, y, scale } = this.camera;
        this.camera = { x: x + to.x - from.x, y: y + to.y - from.y, scale };
        this.zoom(to, gap(now) / gap(before));
      } else {
        const { x, y, scale } = this.camera;
        this.move({ x: x + now.x - before.x, y: y + now.y - before.y, scale }, false);
      }
    });
    const lift = (e: PointerEvent) => {
      if (!this.fingers.delete(e.pointerId) || this.fingers.size) return;
      this.world.classList.remove('held');
      const { press } = this;
      if (press && !press.slipped && !(e.target as Element).closest?.('.node') && this.chosen)
        this.choose(null);
      // The click that ends a drag comes right after, and must still know that it was one.
      window.setTimeout(() => {
        if (this.press === press) this.press = null;
      });
    };
    sky.addEventListener('pointerup', lift);
    sky.addEventListener('pointercancel', lift);
    sky.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.zoom(at(e), Math.exp(-e.deltaY * 0.0014));
      },
      { passive: false },
    );
  }
}

const place = (node: HTMLElement, [x, y]: readonly [number, number]) => {
  node.style.left = `${x}px`;
  node.style.top = `${y}px`;
};
