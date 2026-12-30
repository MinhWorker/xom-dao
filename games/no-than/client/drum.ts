/**
 * The tree of upgrades as the face of a Đông Sơn drum: a quarter for each trade, the first upgrades next to its sun.
 * A small window shows one quarter, which the drum turns up.
 */
import { NODE_IDS, NODES, type NodeId, type Quarter } from '../server/game/content.js';
import type { State } from '../server/game/model.js';
import { nodeCost, nodeOpen } from '../server/game/power.js';
import { engraved, GLYPHS, glyph, NODE_GLYPH } from './icons.js';
import { el, pic } from './live.js';
import { armPicture, buildPicture } from './pictures.js';

export const QUARTER_IDS: readonly Quarter[] = ['chinh', 'phu', 'dat', 'thanh'];
const FACES: Record<Quarter, number> = { chinh: -135, phu: -45, dat: 45, thanh: 135 };
const RINGS = [142, 226, 310, 391, 463] as const;

/** Ring, and degrees from the middle of its quarter. */
const SPOTS: Record<NodeId, readonly [number, number]> = {
  ...{ ren: [0, 0], nhanh: [1, -29], hiem: [1, 0], da: [1, 29] },
  ...{ chum: [2, -36], xuyen: [2, -15], tang: [2, 12], lua: [2, 34] },
  ...{ than: [3, -26], dam: [3, 18], set: [3, 37], manh: [4, -26], lan: [4, 36] },
  ...{ choi: [0, 0], coi: [1, -24], tho: [1, 24] },
  ...{ be: [2, -34], chieng: [2, -12], gap: [2, 13], xa: [2, 34], voi: [3, -23] },
  ...{ luy: [0, 0], nen: [1, -35], re: [1, -12], hao: [1, 12], chong: [1, 35] },
  ...{ go: [2, -35], sau: [2, 0], dau: [2, 20], sat: [2, 39] },
  ...{ thanh: [0, -23], thu: [0, 23], va: [1, -35], gai: [1, -12], kho: [1, 12], vet: [1, 35] },
};
/** Where birds fly over what is empty: ring, degrees, of a quarter. */
const BIRDS: readonly [Quarter, number, number][] = [
  ['phu', 3, 6],
  ['phu', 3, 28],
  ['phu', 4, -32],
  ['phu', 4, -12],
  ['phu', 4, 9],
  ['phu', 4, 30],
  ['dat', 3, -30],
  ['dat', 3, -6],
  ['dat', 3, 18],
  ['dat', 4, -34],
  ['dat', 4, -13],
  ['dat', 4, 8],
  ['dat', 4, 29],
  ['thanh', 2, -30],
  ['thanh', 2, 0],
  ['thanh', 2, 30],
  ['thanh', 3, -34],
  ['thanh', 3, -11],
  ['thanh', 3, 12],
  ['thanh', 3, 35],
  ['thanh', 4, -30],
  ['thanh', 4, -10],
  ['thanh', 4, 11],
  ['thanh', 4, 32],
];
const BIRD =
  'M-34 3 -13-2C-8-9 0-8 4-5L22-25 18-4 34-2 19 4 30 15 9 8C2 11-8 9-13 2zM-12-4-20-15-6-7';

const polar = (r: number, degrees: number): [number, number] => {
  const a = (degrees * Math.PI) / 180;
  return [Math.cos(a) * r, Math.sin(a) * r];
};
const placeOf = (id: NodeId): [number, number] => {
  const [ring, off] = SPOTS[id];
  return polar(RINGS[ring] as number, FACES[NODES[id].quarter] + off);
};

const round = (r: number, more: string) => `<circle r="${r}" ${more}/>`;
function teeth(r: number, high: number, n: number, more: string): string {
  let d = '';
  for (let i = 0; i < n; i++) {
    const [a, b, c] = [
      polar(r, (i / n) * 360),
      polar(r + high, ((i + 0.5) / n) * 360),
      polar(r, ((i + 1) / n) * 360),
    ];
    d += `M${a.map(Math.round)}L${b.map(Math.round)}L${c.map(Math.round)}z`;
  }
  return `<path d="${d}" ${more}/>`;
}
function rings(r: number, n: number): string {
  let out = '';
  for (let i = 0; i < n; i++) {
    const [x, y] = polar(r, (i / n) * 360);
    out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5.5"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.4"/>`;
  }
  return `<g class="cut">${out}</g>`;
}
function star(): string {
  let d = '';
  for (let i = 0; i < 28; i++)
    d += `${i ? 'L' : 'M'}${polar(i % 2 ? 22 : 84, i * (360 / 28) - 90).map((v) => v.toFixed(1))}`;
  return `<path class="sun" d="${d}z"/>`;
}

const PICTURED: Partial<Record<NodeId, () => string>> = {
  ...{ da: () => armPicture('da'), lua: () => armPicture('lua'), set: () => armPicture('set') },
  ...{ choi: () => buildPicture('choi'), coi: () => buildPicture('coi') },
  ...{ be: () => buildPicture('be'), chieng: () => buildPicture('chieng') },
  ...{ voi: () => buildPicture('voi'), luy: () => buildPicture('luy') },
  ...{ hao: () => buildPicture('hao'), chong: () => buildPicture('chong') },
  ...{ dau: () => buildPicture('dau'), go: () => buildPicture('go') },
};
export function nodeFace(id: NodeId): HTMLElement {
  const picture = PICTURED[id];
  return picture ? pic(picture()) : glyph(NODE_GLYPH[id] ?? 'ren');
}

function link(from: NodeId, to: NodeId): string {
  const [ax, ay] = placeOf(from);
  const [bx, by] = placeOf(to);
  return `<path class="link" data-from="${from}" data-to="${to}" d="M${ax.toFixed(1)} ${ay.toFixed(1)}L${bx.toFixed(1)} ${by.toFixed(1)}"/>`;
}

function nodeDrawing(id: NodeId): string {
  const [x, y] = placeOf(id);
  const picture = PICTURED[id];
  const r = picture ? 37 : 32;
  const face = picture
    ? `<image href="${picture()}" x="-31" y="-31" width="62" height="62"/>`
    : engraved(NODE_GLYPH[id] ?? 'ren', 0, 0, 36);
  return `<g class="node" data-id="${id}" role="button" tabindex="0" aria-label="${NODES[id].name}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">
    <g class="up"><circle class="halo" r="${r + 9}"/><circle class="disc" r="${r}"/><circle class="edge" r="${r - 4}"/>${face}
    <g class="lv" transform="translate(0 ${r + 1})"><rect x="-19" y="-10" width="38" height="19" rx="9.5"/><text y="5"></text></g>
    <g class="lock" transform="translate(${r * 0.72} ${-r * 0.72})"><circle r="11"/><g transform="translate(-8 -8.500) scale(.66)" fill="none" stroke="currentColor" stroke-width="2.4">${GLYPHS.khoa}</g></g></g></g>`;
}

export class Drum {
  readonly node = el('div', { class: 'drum' });
  private readonly parts = new Map<NodeId, SVGGElement>();
  private readonly links: SVGPathElement[] = [];
  private readonly tabs = new Map<Quarter, HTMLElement>();
  private readonly svg: SVGSVGElement;
  private seen = '';
  quarter: Quarter = 'chinh';
  picked: NodeId = 'ren';

  constructor(
    private readonly state: () => State,
    private readonly pick: (id: NodeId, again: boolean) => void,
  ) {
    const birds = BIRDS.map(([quarter, ring, off]) => {
      const a = FACES[quarter] + off;
      const [x, y] = polar(RINGS[ring] as number, a);
      return `<path d="${BIRD}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a - 90})"/>`;
    }).join('');
    const spokes = [0, 90, 180, 270]
      .map((a) => {
        const [x, y] = polar(98, a);
        const [u, v] = polar(478, a);
        return `<path d="M${x.toFixed(1)} ${y.toFixed(1)}L${u.toFixed(1)} ${v.toFixed(1)}"/>`;
      })
      .join('');
    this.node.innerHTML = `<svg class="face" viewBox="-512 -512 1024 1024"><defs>
      <radialGradient id="drum-bronze"><stop offset="0" stop-color="#b97b32"/><stop offset=".4" stop-color="#80501f"/><stop offset=".8" stop-color="#5c3a1c"/><stop offset="1" stop-color="#3b2415"/></radialGradient></defs>
      <g class="turn">${round(508, 'fill="#23140d"')}${round(500, 'fill="url(#drum-bronze)"')}
      ${teeth(484, 15, 120, 'class="tooth"')}${teeth(101, 12, 40, 'class="tooth"')}
      <g class="cut">${[482, 428, 351, 268, 184, 118, 98].map((r) => round(r, '')).join('')}${spokes}</g>${rings(428, 96)}${rings(184, 44)}
      <g class="bird">${birds}</g>${star()}
      ${NODE_IDS.flatMap((id) => NODES[id].needs.map((need) => link(need, id))).join('')}
      ${NODE_IDS.map(nodeDrawing).join('')}</g></svg>`;
    this.svg = this.node.querySelector('svg') as SVGSVGElement;
    for (const part of this.node.querySelectorAll<SVGGElement>('.node')) {
      const id = part.dataset.id as NodeId;
      this.parts.set(id, part);
      const choose = () => {
        const again = this.picked === id;
        this.picked = id;
        this.show(NODES[id].quarter);
        this.pick(id, again);
      };
      part.addEventListener('click', choose);
      part.addEventListener('keydown', (e) => e.key === 'Enter' && choose());
    }
    this.links.push(...this.node.querySelectorAll<SVGPathElement>('.link'));
  }

  addTab(quarter: Quarter, name: string) {
    const tab = el('button', { class: `tab ${quarter}`, onclick: () => this.show(quarter) }, name);
    this.tabs.set(quarter, tab);
    this.node.append(tab);
  }

  show(quarter: Quarter) {
    this.quarter = quarter;
    for (const [id, tab] of this.tabs) tab.classList.toggle('on', id === quarter);
    this.fit();
  }

  /** The whole drum where there is room for it, else the quarter at hand. */
  fit() {
    const small = this.node.classList.contains('part');
    // As much of the drum below its quarter as the window is tall.
    const shape = (this.node.clientHeight - 38) / Math.max(1, this.node.clientWidth);
    const high = Math.max(432, Math.min(1024, 744 * shape));
    this.svg.setAttribute(
      'viewBox',
      small ? `-372 -512 744 ${Math.round(high)}` : '-512 -512 1024 1024',
    );
    this.svg.style.setProperty('--turn', small ? `${-90 - FACES[this.quarter]}deg` : '0deg');
  }

  update() {
    const state = this.state();
    const key =
      NODE_IDS.map(
        (id) => `${state.ups[id]}${state.cash >= nodeCost(state, id) ? 'y' : ''}`,
      ).join() + this.picked;
    if (key === this.seen) return;
    this.seen = key;
    for (const [id, part] of this.parts) {
      const rank = state.ups[id];
      const open = nodeOpen(state, id);
      const top = rank >= NODES[id].max;
      const set = (name: string, on: boolean) => part.classList.toggle(name, on);
      set('shut', !open);
      set('has', rank > 0);
      set('top', top);
      set('can', open && !top && state.cash >= nodeCost(state, id));
      set('on', id === this.picked);
      const text = part.querySelector('text');
      if (text) text.textContent = NODES[id].max === 1 ? '' : String(rank);
      set('bare', NODES[id].max === 1 || !rank);
    }
    for (const path of this.links) {
      const { from, to } = path.dataset as { from: NodeId; to: NodeId };
      path.classList.toggle('lit', state.ups[from] > 0);
      path.classList.toggle('done', state.ups[from] > 0 && state.ups[to] > 0);
    }
  }
}
