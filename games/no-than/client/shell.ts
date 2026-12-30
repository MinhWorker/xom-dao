/** The golden turtle's back: thirteen scutes, each a gift bought with claws. */
import { PERK_IDS, PERKS, type PerkId } from '../server/game/content.js';
import type { State } from '../server/game/model.js';
import { perkCost } from '../server/game/power.js';
import { engraved, PERK_GLYPH } from './icons.js';
import { el } from './live.js';

type Spot = readonly [number, number];
const RIDGE = [-228, -140, -48, 44, 134, 214] as const;
const MIDDLE = RIDGE.slice(0, 5).map((y, i) => (y + (RIDGE[i + 1] as number)) / 2);
const edge = (y: number, wide = 208, high = 262) =>
  wide * Math.sqrt(Math.max(0, 1 - (y / high) ** 2));

const SPINE: readonly PerkId[] = ['truoc', 'nhac', 'tim', 'mat', 'nho'];
const LEFT: readonly PerkId[] = ['kim', 'vay', 'cong', 'duoi'];
const RIGHT: readonly PerkId[] = ['mong', 'bung', 'chan', 'gan'];

function scutes(): Map<PerkId, { corners: Spot[]; at: Spot }> {
  const all = new Map<PerkId, { corners: Spot[]; at: Spot }>();
  SPINE.forEach((id, i) => {
    const [a, b, m] = [RIDGE[i], RIDGE[i + 1], MIDDLE[i]] as [number, number, number];
    all.set(id, {
      corners: [
        [-50, a],
        [50, a],
        [80, m],
        [50, b],
        [-50, b],
        [-80, m],
      ],
      at: [0, m],
    });
  });
  for (const [side, ids] of [
    [-1, LEFT],
    [1, RIGHT],
  ] as const)
    ids.forEach((id, i) => {
      const [m, n, b] = [MIDDLE[i], MIDDLE[i + 1], RIDGE[i + 1]] as [number, number, number];
      const rim: Spot[] = [0, 0.33, 0.67, 1].map((k) => {
        const y = n + (m - n) * k;
        return [edge(y) * side, y];
      });
      all.set(id, {
        corners: [[80 * side, m], [50 * side, b], [80 * side, n], ...rim],
        at: [(edge(b) * 0.52 + 36) * side, b],
      });
    });
  return all;
}

const path = (corners: readonly Spot[], at: Spot, k: number) =>
  `M${corners.map(([x, y]) => `${(at[0] + (x - at[0]) * k).toFixed(1)} ${(at[1] + (y - at[1]) * k).toFixed(1)}`).join('L')}z`;

export class Shell {
  readonly node = el('div', { class: 'shell' });
  private readonly parts = new Map<PerkId, SVGGElement>();
  picked: PerkId = 'tim';
  private seen = '';

  constructor(
    private readonly state: () => State,
    pick: (id: PerkId, again: boolean) => void,
  ) {
    let rim = '';
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + 0.13;
      rim += `M${(Math.cos(a) * 211).toFixed(1)} ${(Math.sin(a) * 265).toFixed(1)}L${(Math.cos(a) * 240).toFixed(1)} ${(Math.sin(a) * 294).toFixed(1)}`;
    }
    const legs = [
      [-196, -196, -42],
      [196, -196, 42],
      [-192, 206, 42],
      [192, 206, -42],
    ]
      .map(
        ([x, y, a]) =>
          `<g transform="translate(${x} ${y}) rotate(${a})"><ellipse rx="44" ry="68" class="skin"/>${[
            -22, 0, 22,
          ]
            .map(
              (c) =>
                `<path class="claw" d="M${c - 8} ${(y as number) < 0 ? -56 : 56}l8 ${(y as number) < 0 ? -26 : 26} 8 ${(y as number) < 0 ? 26 : -26}z"/>`,
            )
            .join('')}</g>`,
      )
      .join('');
    this.node.innerHTML = `<svg viewBox="-290 -400 580 730"><defs>
      <radialGradient id="shell-gold" cx=".5" cy=".38" r=".72"><stop offset="0" stop-color="#ffd768"/><stop offset=".55" stop-color="#d8912c"/><stop offset="1" stop-color="#8a4c1c"/></radialGradient></defs>
      ${legs}<path class="skin" d="M-20 292 0 326 20 292z"/>
      <path class="skin" d="M-46-270c-6-40-14-62-10-86 5-26 28-38 56-38s51 12 56 38c4 24-4 46-10 86z"/>
      <circle cx="-34" cy="-352" r="9" class="eye"/><circle cx="34" cy="-352" r="9" class="eye"/><path class="line" d="M-8-384v5M8-384v5M-30-318c18 10 42 10 60 0"/>
      <ellipse rx="243" ry="297" class="rim"/><path class="line" d="${rim}"/><ellipse rx="211" ry="265" class="bed"/>
      ${[...scutes()]
        .map(
          ([
            id,
            { corners, at },
          ]) => `<g class="scute" data-id="${id}" role="button" tabindex="0" aria-label="${PERKS[id].name}">
          <path class="plate" d="${path(corners, at, 0.95)}"/><path class="grain" d="${path(corners, at, 0.78)}"/>
          ${engraved(PERK_GLYPH[id], at[0], at[1] - 8, 42)}<text x="${at[0].toFixed(1)}" y="${at[1] + 34}"></text></g>`,
        )
        .join('')}</svg>`;
    for (const part of this.node.querySelectorAll<SVGGElement>('.scute')) {
      const id = part.dataset.id as PerkId;
      this.parts.set(id, part);
      const choose = () => {
        const again = this.picked === id;
        this.picked = id;
        pick(id, again);
      };
      part.addEventListener('click', choose);
      part.addEventListener('keydown', (e) => e.key === 'Enter' && choose());
    }
  }

  update() {
    const state = this.state();
    const key = `${PERK_IDS.map((id) => state.perks[id]).join()}|${state.claws}|${this.picked}`;
    if (key === this.seen) return;
    this.seen = key;
    for (const [id, part] of this.parts) {
      const rank = state.perks[id];
      const top = rank >= PERKS[id].max;
      part.classList.toggle('has', rank > 0);
      part.classList.toggle('top', top);
      part.classList.toggle('can', !top && state.claws >= perkCost(state, id));
      part.classList.toggle('on', id === this.picked);
      const text = part.querySelector('text');
      if (text) text.textContent = rank ? (PERKS[id].max === 1 ? '✓' : `${rank}`) : '';
    }
  }
}
