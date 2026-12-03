/** What the client shows for each element: the buddy, the skill and the colours. */
import type { BlastKind, Element, ItemKind } from '../server/game/model.js';

export interface ElementLook {
  buddy: string;
  name: string;
  skill: string;
  effect: string;
  /** The buddy's fur, the skill's glow. */
  color: string;
  glow: string;
}

export const LOOKS: Record<Element, ElementLook> = {
  fire: {
    buddy: 'Cáo Lửa',
    name: 'Hỏa',
    skill: 'Thiêu Đốt',
    effect: 'Bom +1 ô tầm nổ, +15 sát thương',
    color: '#e8743b',
    glow: '#ff5a1f',
  },
  water: {
    buddy: 'Hải Cẩu Nước',
    name: 'Thủy',
    skill: 'Thủy Vực',
    effect: 'Bom nổ ba hàng theo hướng nhìn, làm chậm',
    color: '#4a90d9',
    glow: '#3fb4ff',
  },
  lightning: {
    buddy: 'Thỏ Sét',
    name: 'Lôi',
    skill: 'Lôi Kích',
    effect: 'Bom nổ một đường dài, gây choáng, sét lan',
    color: '#f2c832',
    glow: '#fff07a',
  },
  ice: {
    buddy: 'Cánh Cụt Băng',
    name: 'Băng',
    skill: 'Băng Bộc',
    effect: 'Đóng băng đối thủ và bom quanh mình',
    color: '#7fd6e8',
    glow: '#c8f4ff',
  },
  wind: {
    buddy: 'Mèo Gió',
    name: 'Phong',
    skill: 'Cuồng Phong',
    effect: 'Thổi bom, đẩy và gây sát thương phía trước',
    color: '#6cc46a',
    glow: '#c9f7a8',
  },
};

/** Explosion colours by kind: outer flame, inner core. */
export const BLAST_COLORS: Record<BlastKind, [string, string]> = {
  plain: ['#ff8a2a', '#fff0b8'],
  fire: ['#ff3d1f', '#ffd27a'],
  water: ['#2f8ff0', '#d8f2ff'],
  lightning: ['#ffe23d', '#ffffff'],
  wind: ['#5fd07a', '#f0fff0'],
  frost: ['#9fe6ff', '#ffffff'],
  gust: ['#e6fff0', '#ffffff'],
};

export const ITEM_LOOKS: Record<ItemKind, { name: string; color: string }> = {
  heal: { name: 'Hồi máu', color: '#ff5d7a' },
  range: { name: 'Tầm nổ', color: '#ff9a2e' },
  bomb: { name: 'Thêm bom', color: '#3a3f55' },
  speed: { name: 'Tốc độ', color: '#ffd23d' },
};

/** One colour per seat; in teams, warm for one side and cool for the other. */
export const SEAT_COLORS = ['#e0553d', '#4a8fe0', '#e8c04a', '#9b6be0'] as const;
export const TEAM_COLORS = ['#e0553d', '#3f7fe0', '#ff9a5c', '#5cc6ff'] as const;

/** Small SVG faces for the pick, drawn in the buddy's colour. */
export function faceSvg(element: Element): string {
  const c = LOOKS[element].color;
  const eyes =
    '<circle cx="38" cy="52" r="4.5" fill="#1d1f2a"/><circle cx="62" cy="52" r="4.5" fill="#1d1f2a"/>';
  const head = (fill: string) => `<circle cx="50" cy="56" r="28" fill="${fill}"/>`;
  const parts: Record<Element, string> = {
    fire: `<path d="M24 46 L30 14 L46 34 Z M76 46 L70 14 L54 34 Z" fill="${c}"/>${head(c)}<path d="M30 64 Q50 92 70 64 Q50 74 30 64Z" fill="#fff3e4"/>${eyes}<circle cx="50" cy="66" r="4" fill="#1d1f2a"/>`,
    water: `${head(c)}<ellipse cx="50" cy="68" rx="15" ry="10" fill="#d9ecff"/>${eyes}<circle cx="50" cy="63" r="4" fill="#1d1f2a"/><path d="M34 70 h-12 M34 74 h-11 M66 70 h12 M66 74 h11" stroke="#1d1f2a" stroke-width="1.6"/>`,
    lightning: `<rect x="31" y="4" width="11" height="38" rx="5.5" fill="${c}"/><rect x="58" y="4" width="11" height="38" rx="5.5" fill="${c}"/><rect x="34" y="10" width="5" height="26" rx="2.5" fill="#ffd6e0"/><rect x="61" y="10" width="5" height="26" rx="2.5" fill="#ffd6e0"/>${head(c)}${eyes}<path d="M46 64 L50 68 L54 64" stroke="#1d1f2a" stroke-width="2" fill="none"/>`,
    ice: `${head('#2a3042')}<ellipse cx="50" cy="64" rx="19" ry="17" fill="#f5fbff"/>${eyes}<path d="M44 62 L56 62 L50 70 Z" fill="#ff9d2e"/>`,
    wind: `<path d="M26 44 L28 16 L46 32 Z M74 44 L72 16 L54 32 Z" fill="${c}"/>${head(c)}${eyes}<path d="M47 63 L53 63 L50 67 Z" fill="#ff8fa3"/><path d="M33 64 h-12 M33 68 h-11 M67 64 h12 M67 68 h11" stroke="#1d1f2a" stroke-width="1.6"/>`,
  };
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${parts[element]}</svg>`;
}
