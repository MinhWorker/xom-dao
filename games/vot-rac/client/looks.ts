/** The colours of each bay's water, bed and dirt, and how large what lives there is drawn. */
import { BAYS } from '../server/game/content.js';
import type { Tone } from './gl.js';
import { rgb } from './paint.js';

export interface Colours {
  sand: Tone;
  deep: Tone;
  weed: Tone;
  water: Tone;
  muck: Tone;
  /** Of the bay on the chart. */
  mark: string;
}

const tone = (hex: string): Tone => rgb(hex).map((v) => v / 255) as unknown as Tone;
const look = (sand: string, deep: string, weed: string, water: string, muck: string): Colours => ({
  ...{ sand: tone(sand), deep: tone(deep), weed: tone(weed), water: tone(water) },
  ...{ muck: tone(muck), mark: water },
});

const LOOKS: readonly Colours[] = [
  look('#f2dfae', '#3fb9b4', '#3f9a5c', '#38c6c4', '#66683f'),
  look('#d9c48e', '#4f9f7c', '#5f9a3c', '#58b89a', '#6b5c36'),
  look('#f7ead0', '#2f9fd0', '#d8668a', '#35bfe0', '#5c6a52'),
  look('#cfc3a4', '#2f6f8f', '#7a6ab8', '#3f9cb8', '#3b3c36'),
  look('#dccfa6', '#1f6f9c', '#2f8f8a', '#2f98c4', '#545a48'),
  look('#e6d9b8', '#1b5fa8', '#c072c8', '#2a86d0', '#5f5a48'),
  look('#cfd8c8', '#174f94', '#4f8fc0', '#2474c4', '#4f5a52'),
  look('#e2d2bc', '#2a4f8a', '#a86ab0', '#3a78c0', '#5a4f4a'),
];
export const coloursOf = (bay: number): Colours =>
  LOOKS[bay < BAYS.length ? bay : BAYS.length + ((bay - BAYS.length) % 2)] as Colours;

/** How much larger than in the first bay finds, corals and the like are: the boats grow too. */
const SCALE = [1, 1.2, 1.55, 2.1, 2.9, 3.8];
export const scaleOf = (bay: number): number => SCALE[Math.min(bay, SCALE.length - 1)] ?? 1;
