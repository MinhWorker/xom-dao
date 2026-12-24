/** What the pages and the picture share: the state, the choices on screen and ways to act. */
import type { FillId, RegularId } from '../server/game/content.js';
import type { Input, State } from '../server/game/model.js';
import { drawClosed } from './foods.js';
import { canvasOf } from './paint.js';
import { drawPortrait, type Mood, REGULAR_LOOKS } from './people.js';

export const TABS = ['quay', 'kep', 'chuoi', 'khach', 'dau'] as const;
export type Tab = (typeof TABS)[number];

export interface Desk {
  state(): State;
  act(input: Input): void;
  /** The place on screen. */
  place(): number;
  visit(place: number): void;
  tab(): Tab;
  open(tab: Tab): void;
  /** How many counters one press opens. */
  many(): number;
  setMany(n: number): void;
  /** Whether the recipe book is up in place of the fillings. */
  book(): boolean;
  setBook(on: boolean): void;
  /** What lies on the board, in the order it was put there. */
  draft(): readonly FillId[];
  toggle(id: FillId): void;
  setDraft(fills: readonly FillId[]): void;
  /** The board is for the regular who waits, not for a shop. */
  serving(): boolean;
  serve(on: boolean): void;
}

const faces = new Map<string, string>();
const BACKS: Record<RegularId, string> = {
  'ba-tu': '#c9a8dc',
  'be-na': '#ffd0a8',
  'chu-ba': '#a8c8e8',
  ship: '#b8e8cc',
  han: '#ffcfa8',
  dieu: '#d8cfb8',
  kevin: '#a8dce0',
  'ong-sau': '#f0b8a8',
  vu: '#d8b8c8',
  muop: '#f0dca0',
};

/** A regular's portrait for the page. */
export function faceUrl(who: RegularId, mood: Mood = 'calm'): string {
  const key = `${who}/${mood}`;
  let url = faces.get(key);
  if (!url) {
    const [canvas, ctx] = canvasOf(144, 144);
    ctx.translate(72, 72);
    drawPortrait(ctx, REGULAR_LOOKS[who], 70, BACKS[who], mood);
    url = canvas.toDataURL();
    faces.set(key, url);
  }
  return url;
}

const breads = new Map<number, string>();
/** A closed sandwich for the page. */
export function breadUrl(mask: number): string {
  let url = breads.get(mask);
  if (!url) {
    const [canvas, ctx] = canvasOf(200, 100);
    ctx.translate(100, 52);
    ctx.scale(2.9, 2.9);
    drawClosed(ctx, mask);
    url = canvas.toDataURL();
    if (breads.size > 200) breads.clear();
    breads.set(mask, url);
  }
  return url;
}
