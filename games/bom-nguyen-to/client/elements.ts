/** What the client shows for each element: the buddy, the skill and the colours. */
import { type BlastKind, type Element, HEAL, type ItemKind } from '../server/game/model.js';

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
    color: '#f07c35',
    glow: '#ff5a1f',
  },
  water: {
    buddy: 'Hải Cẩu Nước',
    name: 'Thủy',
    skill: 'Thủy Vực',
    effect: 'Bom nổ ba hàng theo hướng nhìn, làm chậm',
    color: '#5a9be0',
    glow: '#3fb4ff',
  },
  lightning: {
    buddy: 'Thỏ Sét',
    name: 'Lôi',
    skill: 'Lôi Kích',
    effect: 'Bom nổ một đường dài, gây choáng, sét lan',
    color: '#f7cf45',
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
    color: '#78cf74',
    glow: '#c9f7a8',
  },
};

/** Explosion colours by kind: outer flame, inner core. */
export const BLAST_COLORS: Record<BlastKind, [string, string]> = {
  plain: ['#ff8a2a', '#fff0b8'],
  fire: ['#ff3d1f', '#ffd27a'],
  water: ['#2f8ff0', '#d8f2ff'],
  lightning: ['#ffd21a', '#ffffff'],
  wind: ['#5fd07a', '#f0fff0'],
  frost: ['#9fe6ff', '#ffffff'],
  gust: ['#e6fff0', '#ffffff'],
};

/** A pickup's colour and what it says to whoever takes it. */
export const ITEM_LOOKS: Record<ItemKind, { gain: string; color: string }> = {
  heal: { gain: `+${HEAL} HP`, color: '#ff4f72' },
  range: { gain: '+1 tầm nổ', color: '#ff8d1f' },
  bomb: { gain: '+1 bom', color: '#5b6a92' },
  speed: { gain: 'Nhanh hơn', color: '#f2c200' },
};

/** One colour per seat; in teams, warm for one side and cool for the other. */
export const SEAT_COLORS = ['#f0483c', '#3f86f0', '#ffc21f', '#a45cf0'] as const;
export const TEAM_COLORS = ['#f0483c', '#3f7ff0', '#ff9a3c', '#4cc8ff'] as const;
