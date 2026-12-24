/** The colours: an old geologist's plate, printed in flat inks, one set for each layer. */
import type { IslandId } from '../server/game/content.js';

export const INK = '#1d1420';
export const PAPER = '#f4ead2';

export interface Strata {
  /** The ground, its light and dark marks, and the tunnel's wall behind. */
  base: string;
  light: string;
  dark: string;
  back: string;
  backDark: string;
  /** What the lamp does not reach, and how dark that is. */
  gloom: string;
  deep: number;
  /** Its colour on the depth column and in the titles. */
  mark: string;
}

export const STRATA: readonly Strata[] = [
  {
    base: '#a9663c',
    light: '#c98a55',
    dark: '#84482a',
    back: '#5a3024',
    backDark: '#46231d',
    gloom: '#1f0f14',
    deep: 0.72,
    mark: '#b9713f',
  },
  {
    base: '#e8b95c',
    light: '#f7d989',
    dark: '#c98f3a',
    back: '#8a5a30',
    backDark: '#714626',
    gloom: '#2a1610',
    deep: 0.72,
    mark: '#e8b95c',
  },
  {
    base: '#a9c0ae',
    light: '#cfdcc6',
    dark: '#7b9a8c',
    back: '#46635f',
    backDark: '#365050',
    gloom: '#0c1c20',
    deep: 0.76,
    mark: '#9dbba9',
  },
  {
    base: '#544f63',
    light: '#736d85',
    dark: '#3b3749',
    back: '#292635',
    backDark: '#1f1c2a',
    gloom: '#08070d',
    deep: 0.8,
    mark: '#544f63',
  },
  {
    base: '#c65a40',
    light: '#e58560',
    dark: '#9a3d30',
    back: '#5f2329',
    backDark: '#4a1a22',
    gloom: '#1a070d',
    deep: 0.77,
    mark: '#c65a40',
  },
  {
    base: '#4457a8',
    light: '#6c83d2',
    dark: '#2f3c80',
    back: '#232a5e',
    backDark: '#1b204a',
    gloom: '#070819',
    deep: 0.76,
    mark: '#4457a8',
  },
  {
    base: '#6a2f3c',
    light: '#8f4448',
    dark: '#4a1f2c',
    back: '#3a1420',
    backDark: '#2a0e18',
    gloom: '#120308',
    deep: 0.74,
    mark: '#e5562b',
  },
  {
    base: '#d9542b',
    light: '#ff9a3d',
    dark: '#a8351f',
    back: '#7c1f1c',
    backDark: '#651718',
    gloom: '#2a0508',
    deep: 0.5,
    mark: '#ffc53d',
  },
];
export const strataOf = (layer: number): Strata => STRATA[layer] ?? (STRATA[0] as Strata);

export interface Sky {
  top: string;
  low: string;
  sun: string;
  sea: string;
  seaDark: string;
  grass: string;
  grassDark: string;
  leaf: string;
  leafDark: string;
}

export const SKIES: Record<IslandId, Sky> = {
  dua: {
    top: '#3db5c4',
    low: '#f8e6ae',
    sun: '#fff6d8',
    sea: '#1f8fa3',
    seaDark: '#125c78',
    grass: '#7fb84a',
    grassDark: '#4f8a3a',
    leaf: '#4f9a45',
    leafDark: '#2f6b3c',
  },
  tuyet: {
    top: '#7c9fd0',
    low: '#f3dfe6',
    sun: '#ffffff',
    sea: '#4a7fae',
    seaDark: '#2c5486',
    grass: '#f2f6fa',
    grassDark: '#b9cde0',
    leaf: '#6f9f98',
    leafDark: '#3f6d70',
  },
  phao: {
    top: '#3a2f6b',
    low: '#f0786a',
    sun: '#ffd9a0',
    sea: '#3f3f86',
    seaDark: '#272a60',
    grass: '#c98a4a',
    grassDark: '#8f5534',
    leaf: '#b8573f',
    leafDark: '#7a3240',
  },
  cat: {
    top: '#e8964e',
    low: '#fbe3a4',
    sun: '#fff3cf',
    sea: '#3d9c94',
    seaDark: '#256a70',
    grass: '#f1cf80',
    grassDark: '#c99a4c',
    leaf: '#7f9a4c',
    leafDark: '#55703b',
  },
  hoa: {
    top: '#6fbfe0',
    low: '#fbd5e0',
    sun: '#fffbe6',
    sea: '#2f94b5',
    seaDark: '#1c6388',
    grass: '#8fcf5f',
    grassDark: '#569a48',
    leaf: '#ee86a6',
    leafDark: '#b9507c',
  },
  cuop: {
    top: '#22485f',
    low: '#a9c6a4',
    sun: '#f4f1cf',
    sea: '#1c5a66',
    seaDark: '#113b4a',
    grass: '#6f8f55',
    grassDark: '#46653f',
    leaf: '#3f7350',
    leafDark: '#274c3c',
  },
};
