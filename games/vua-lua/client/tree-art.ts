/** The tree of trades drawn as a banyan: where each node hangs, its boughs, leaves and roots. Pure. */
import { type Bough, NODE_IDS, type NodeId, TREE } from '../server/game/content.js';
import { INK } from './icons.js';
import { scatter } from './iso.js';

/** In px at zoom 1; the trunk stands at x = 0 and the ground is at `GROUND`. */
export const SPOTS: Record<NodeId, readonly [number, number]> = {
  liem: [-235, -190],
  thua: [-330, -50],
  nguoi: [-480, -30],
  tay: [-630, -55],
  trau: [-385, -185],
  cay: [-535, -180],
  gat: [-685, -205],
  bom: [-405, -325],
  de: [-555, -330],
  giong: [-255, -345],
  phan: [-320, -480],
  ret: [-465, -480],
  'san-phoi': [0, -275],
  kho: [-125, -385],
  'nha-xay': [25, -420],
  say: [-125, -525],
  bep: [10, -570],
  kheo: [-125, -670],
  'bep-trau': [10, -725],
  'lo-ruou': [145, -690],
  'coi-bot': [155, -530],
  'lo-banh': [295, -600],
  'chuong-vit': [165, -375],
  'nha-nam': [310, -450],
  so: [235, -185],
  bien: [385, -285],
  sap: [530, -345],
  'co-hang': [680, -370],
  xe: [415, -135],
  'giao-hang': [570, -175],
  'dai-bao': [294, -12],
  drone: [455, -485],
  'drone-canh': [620, -500],
  'drone-sau': [445, -650],
  'drone-gieo': [590, -645],
  'drone-gat': [735, -665],
  'drone-cay': [690, -805],
  'drone-cham': [540, -800],
  dat: [-290, 205],
  ruong: [-440, 265],
  nghe: [-105, 245],
  con: [-226, 370],
  thom: [105, 245],
  khach: [226, 370],
  von: [290, 205],
  nha: [440, 265],
};
export const GROUND = 62;
/** All of the tree, with room for names; the roots are below `GROUND`. */
export const TREE_BOX = { left: -770, right: 830, top: -890, bottom: 445 };

/** Where each bough leaves the trunk. */
const FORKS: Record<Bough, readonly [number, number]> = {
  ruong: [-20, -70],
  xuong: [0, -100],
  ban: [20, -70],
  drone: [24, -100],
  goc: [0, 50],
};
/** How many steps a node is from the trunk. */
export function depthOf(id: NodeId): number {
  const { needs } = TREE[id];
  return needs ? depthOf(needs[0]) + 1 : 0;
}
const THICK = [26, 17, 12, 9, 7];

/** The line a branch grows along, from its parent to its node. */
export function branchPath(id: NodeId): string {
  const { needs, bough } = TREE[id];
  const [x1, y1] = needs ? SPOTS[needs[0]] : FORKS[bough];
  const [x2, y2] = SPOTS[id];
  // The drones' bough climbs between the workshops' and the stall's.
  if (id === 'drone') return `M${x1} ${y1}C110 -290 330 -290 ${x2} ${y2}`;
  const [dx, dy] = [x2 - x1, y2 - y1];
  if (bough === 'goc')
    return `M${x1} ${y1}C${x1 + dx * 0.2} ${y1 + dy * 0.75} ${x1 + dx * 0.55} ${y1 + dy * 0.6} ${x2} ${y2}`;
  // A branch leaves sideways and turns up to its end; one that goes straight up only sways.
  const sway = Math.abs(dx) < 60 ? 16 : 0;
  return `M${x1} ${y1}C${x1 + dx * 0.45 - sway} ${y1 + dy * (sway ? 0.35 : 0.1)} ${x1 + dx * 0.75 + sway} ${y1 + dy * 0.55} ${x2} ${y2}`;
}

const LEAF =
  'M-26 8Q-38 4 -32 -8Q-34 -22 -18 -22Q-10 -34 4 -28Q20 -34 26 -18Q40 -12 32 2Q28 14 14 9Q0 18 -10 10Q-20 15 -26 8Z';
const VEINS = 'M-16 -8Q-8 -14 0 -8M4 -16Q12 -20 18 -12M-2 4Q6 0 14 3';
const blob = (x: number, y: number, s: number, fill: string) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><path class="leaf" d="${LEAF}" fill="${fill}" stroke-width="${2.4 / s}"/><path d="${VEINS}" fill="none" stroke-width="${1.4 / s}" opacity=".55"/></g>`;

/** The leaves around one node; roots have grains of gold there. */
function crown(id: NodeId, seed: number): string {
  const r = scatter(seed + 9);
  const root = TREE[id].bough === 'goc';
  let out = '';
  if (root) {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + r();
      const [x, y] = [Math.cos(a) * (48 + r() * 12), Math.sin(a) * (44 + r() * 12)];
      out += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="4" ry="7" fill="#e9bb45" stroke-width="1.6" transform="rotate(${Math.round(a * 57)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
    }
    return out;
  }
  const fills = ['#5f8a3a', '#6f9a46', '#8fb35a', '#7da24a'];
  for (const [i, [x, y, s]] of (
    [
      [-38, -6, 1.05],
      [40, -10, 1.05],
      [-14, -36, 1.15],
      [22, -34, 1.05],
      [2, 16, 1.3],
    ] as const
  ).entries())
    out += blob(x + (r() - 0.5) * 10, y + (r() - 0.5) * 8, s, fills[(i + seed) % 4] as string);
  return out;
}

const hill = (y: number, high: number, wide: number, fill: string, shift: number) => {
  let d = `M-2600 ${GROUND + 20}V${y}`;
  for (let x = -2600 + shift; x < 2600; x += wide)
    d += `C${x + wide * 0.25} ${y - high} ${x + wide * 0.6} ${y - high} ${x + wide} ${y}`;
  return `<path d="${d}V${GROUND + 20}Z" fill="${fill}"/>`;
};

function earth(): string {
  const r = scatter(41);
  let stones = '';
  for (let i = 0; i < 46; i++) {
    const [x, y] = [(r() - 0.5) * 2300, GROUND + 46 + r() * 560];
    const w = 9 + r() * 20;
    stones += `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${w.toFixed(0)}" ry="${(w * 0.6).toFixed(0)}" fill="${i % 3 ? '#6b4526' : '#93683d'}" stroke-width="1.6"/>`;
  }
  let grass = '';
  for (let x = -1500; x < 1500; x += 17 + r() * 20)
    grass += `M${(x - 5).toFixed(0)} ${GROUND - 4}L${x.toFixed(0)} ${GROUND + 5}L${(x + 1).toFixed(0)} ${GROUND - 9}M${(x + 7).toFixed(0)} ${GROUND - 4}L${x.toFixed(0)} ${GROUND + 5}`;
  return (
    `<path d="M-2600 ${GROUND + 16}H2600V1600H-2600Z" fill="#7d5532"/>${stones}` +
    `<path d="M-2600 ${GROUND}H2600V${GROUND + 22}Q2300 ${GROUND + 34} 2000 ${GROUND + 22}T1400 ${GROUND + 22}T800 ${GROUND + 24}T200 ${GROUND + 22}T-400 ${GROUND + 24}T-1000 ${GROUND + 22}T-1600 ${GROUND + 24}T-2600 ${GROUND + 22}Z" fill="#a5bf6a"/>` +
    `<path d="${grass}" fill="none" stroke="#5f8a3c" stroke-width="2"/>`
  );
}

const TRUNK =
  'M-96 78Q-60 50 -52 10Q-44 -40 -62 -92Q-46 -112 -34 -98Q-24 -128 0 -142Q26 -128 34 -98Q48 -112 62 -92Q42 -40 54 12Q62 52 100 78Q58 70 40 84Q20 72 0 88Q-22 72 -42 84Q-60 70 -96 78Z';
const BARK =
  'M-34 62Q-24 10 -36 -60M-12 74Q-4 10 -10 -96M14 72Q18 0 10 -98M36 62Q28 14 38 -56M-24 -10Q-16 -4 -20 10M22 -34Q30 -26 24 -12';

/** Everything behind the nodes. Each branch and crown has `data-node`, and shows by its class. */
export function treeSvg(): string {
  const { left, right, top, bottom } = TREE_BOX;
  const branch = (id: NodeId) => {
    const d = branchPath(id);
    const w = THICK[depthOf(id)] ?? 7;
    const line = (kind: string, width: number) =>
      `<path class="${kind}" d="${d}" pathLength="1" stroke-width="${width}"/>`;
    return `<g class="branch" data-node="${id}">${line('twig-ink', w * 0.45 + 4)}${line('twig', w * 0.45)}${line('bough-ink', w + 5)}${line('bough', w)}${line('bough-light', w * 0.22)}</g>`;
  };
  // Thin branches first, so that the thick ones cover where they fork.
  const ids = [...NODE_IDS].sort((a, b) => depthOf(b) - depthOf(a));
  const crowns = NODE_IDS.map((id, i) => {
    const [x, y] = SPOTS[id];
    return `<g transform="translate(${x} ${y})"><g class="crown" data-node="${id}">${crown(id, i)}</g></g>`;
  });
  return (
    `<svg class="tree-art" style="left:${left}px;top:${top}px" xmlns="http://www.w3.org/2000/svg" viewBox="${left} ${top} ${right - left} ${bottom - top}" width="${right - left}" height="${bottom - top}" aria-hidden="true"><g stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">` +
    hill(10, 120, 520, '#d3d9ae', 0) +
    hill(34, 74, 380, '#b9c88e', -150) +
    earth() +
    ids.map(branch).join('') +
    `<path d="${TRUNK}" fill="#8a5a35" stroke-width="3"/><path d="${BARK}" fill="none" stroke="#5c3a20" stroke-width="2.6"/>` +
    crowns.join('') +
    '</g></svg>'
  );
}
