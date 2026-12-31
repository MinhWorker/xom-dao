/**
 * The tutorial's spotlight: the screen goes dark but for the spot to touch, with a short note beside it.
 * The Game decides which step it is and calls `show` with it, as often as it likes (every frame is fine);
 * the same `id` again only refreshes the text.
 *
 *   const light = createSpotlight({ onSkip: () => { ... } });
 *   light.show({ id: 'roll', text: 'Chạm để đổ xúc xắc', at: '#roll' });
 *   light.show({ id: 'goal', text: 'Về đích trước là thắng', at: () => boardBox(), next: 'Tiếp', onNext });
 *   light.show(null);
 *
 * It sits in a shadow root, in the page's own font. A Game's look goes in by CSS variables on `:root`:
 * `--light-paper`, `--light-ink`, `--light-ring`, `--light-button`, `--light-button-ink`, `--light-font`,
 * `--light-button-font`, `--light-scale` (a number).
 */
import { hubCorner } from './corner.js';

export interface LightBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type LightSide = 'right' | 'left' | 'below' | 'above';

/** Something on the page: a selector, or a box in CSS px of the window for what a canvas shows. */
export type LightSpot = string | LightBox;

export interface LightStep {
  id: string;
  /** One or two short sentences. */
  text: string;
  /**
   * What is lit, one spot or several, measured every frame. While none of it is on the page the
   * spotlight hides and blocks nothing. Without `at` the note stands in the middle of a dark screen.
   */
  at?: LightSpot | readonly LightSpot[] | (() => LightSpot | readonly LightSpot[] | null);
  /** A step to read: this button, or a touch anywhere, goes on. Without it only the lit spot can be touched. */
  next?: string;
  onNext?: () => void;
  /** Nothing goes dark and nothing is blocked: a line to read while playing. The spot has a ring still, but for `hand: false`. */
  open?: boolean;
  /** Where the note goes if there is room. */
  side?: LightSide;
  /** `false`: without the pointing hand. `'drag'`: it goes from the first spot to the last. */
  hand?: false | 'drag';
}

export interface Spotlight {
  show(step: LightStep | null): void;
  /** The step on screen. */
  readonly id: string | null;
  /** Takes it off the page for good. */
  remove(): void;
}

export interface SpotlightOptions {
  /** Shows a way out of the tutorial on every step. */
  onSkip?: () => void;
  skip?: string;
  /** Address of a picture of who is speaking. */
  face?: string;
}

const EDGE = 10;
const GAP = 16;
/** How far the light reaches past the spot. */
const PAD = 6;
/** A step to read stays at least this long, so that a double tap doesn't skip it (ms). */
const LEAST = 350;

const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));
const meet = (a: LightBox, b: LightBox) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** The box around all of them. */
function around(spots: readonly LightBox[]): LightBox {
  const x = Math.min(...spots.map((s) => s.x));
  const y = Math.min(...spots.map((s) => s.y));
  return {
    x,
    y,
    w: Math.max(...spots.map((s) => s.x + s.w)) - x,
    h: Math.max(...spots.map((s) => s.y + s.h)) - y,
  };
}

/** Spots that overlap become one, so that no ring crosses another. */
export function joinSpots(spots: readonly LightBox[]): LightBox[] {
  const joined: LightBox[] = [];
  for (const spot of spots) {
    let box = spot;
    for (let i = joined.findIndex((s) => meet(s, box) > 0); i >= 0; ) {
      box = around([...joined.splice(i, 1), box]);
      i = joined.findIndex((s) => meet(s, box) > 0);
    }
    joined.push(box);
  }
  return joined;
}

/** What is light on the dark screen around `spots`. */
const litOf = (spots: readonly LightBox[]) =>
  joinSpots(
    spots.map(({ x, y, w, h }) => ({ x: x - PAD, y: y - PAD, w: w + PAD * 2, h: h + PAD * 2 })),
  );

/** Where a note of `size` goes: beside the spots, in the window and clear of the Hub's corner. */
export function placeNote(
  spots: readonly LightBox[],
  size: { w: number; h: number },
  view: { w: number; h: number },
  corner: { width: number; height: number },
  side?: LightSide,
): { x: number; y: number } {
  const hub = { x: view.w - corner.width, y: 0, w: corner.width, h: corner.height };
  const inside = (x: number, y: number) => {
    const at = {
      x: clamp(x, EDGE, Math.max(EDGE, view.w - size.w - EDGE)),
      y: clamp(y, EDGE, Math.max(EDGE, view.h - size.h - EDGE)),
    };
    if (meet({ ...at, ...size }, hub) > 0) at.y = Math.min(hub.h + EDGE, view.h - size.h - EDGE);
    return at;
  };
  if (!spots.length) return inside((view.w - size.w) / 2, (view.h - size.h) / 2);
  const order: LightSide[] =
    view.h > view.w ? ['below', 'above', 'right', 'left'] : ['right', 'left', 'below', 'above'];
  if (side) order.unshift(side);
  const beside = (spot: LightBox, way: LightSide) => {
    const midX = spot.x + spot.w / 2 - size.w / 2;
    const midY = spot.y + spot.h / 2 - size.h / 2;
    switch (way) {
      case 'right':
        return inside(spot.x + spot.w + GAP, midY);
      case 'left':
        return inside(spot.x - size.w - GAP, midY);
      case 'below':
        return inside(midX, spot.y + spot.h + GAP);
      case 'above':
        return inside(midX, spot.y - size.h - GAP);
    }
  };
  const cover = (at: { x: number; y: number }) =>
    [...spots, hub].reduce((sum, box) => sum + meet({ ...at, ...size }, box), 0);
  const places = [around(spots), ...spots].flatMap((spot) => order.map((way) => beside(spot, way)));
  return places.reduce((best, at) => (cover(at) < cover(best) ? at : best));
}

const STYLE = `
:host { position: fixed; inset: 0; z-index: 1000; pointer-events: none; font-family: var(--light-font, inherit);
  letter-spacing: normal; text-align: left; text-transform: none; user-select: none; -webkit-user-select: none; }
* { box-sizing: border-box; margin: 0; }
.dark { position: absolute; inset: 0; width: 100%; height: 100%; }
.ring { position: absolute; left: 0; top: 0; border-radius: 12px;
  box-shadow: 0 0 0 3px var(--light-ring, #ffd25e); }
.ring::after { content: ""; position: absolute; inset: 0; border-radius: inherit;
  box-shadow: 0 0 0 3px var(--light-ring, #ffd25e); animation: ring 1.1s ease-out infinite; }
.note { position: absolute; left: 0; top: 0; display: flex; align-items: center; gap: 10px; pointer-events: auto;
  max-width: min(calc(330px * var(--light-scale, 1)), calc(100vw - 20px)); padding: 10px 14px;
  color: var(--light-ink, #2b1a24); background: var(--light-paper, #fff4dc); border-radius: 12px;
  box-shadow: 0 5px 0 rgb(8 5 14 / 0.45); font-size: calc(16px * var(--light-scale, 1)); font-weight: 500;
  line-height: 1.3; animation: come 0.18s ease-out; }
.open .note { pointer-events: none; padding: 6px 12px; }
.face { flex: none; width: calc(46px * var(--light-scale, 1)); height: calc(54px * var(--light-scale, 1)); object-fit: contain; }
.open .face { display: none; }
.text { text-wrap: pretty; }
.row { display: flex; align-items: center; justify-content: flex-end; gap: 6px; margin-top: 6px; }
.open .row { margin: 0; }
.open .body { display: flex; align-items: center; gap: 8px; }
button { font: inherit; font-family: var(--light-button-font, inherit); font-weight: 700; border: 0; cursor: pointer;
  border-radius: 8px; pointer-events: auto; touch-action: manipulation; }
.skip { margin-right: auto; white-space: nowrap; padding: 8px 8px 8px 0; color: inherit; opacity: 0.62; background: none;
  font-size: calc(14px * var(--light-scale, 1)); }
.open .skip { padding: 4px 0 4px 4px; }
.next { white-space: nowrap; min-height: 38px; padding: 0 18px; color: var(--light-button-ink, #34130a); background: var(--light-button, #ffb13d); }
button:focus-visible { outline: 3px solid var(--light-ring, #ffd25e); outline-offset: 2px; }
.hand { position: absolute; left: 0; top: 0; width: 44px; height: 54px; }
.drag svg { animation: none !important; }
.hand svg { display: block; width: 100%; height: 100%; overflow: visible; animation: tap 0.9s ease-in-out infinite; }
[hidden] { display: none; }
@keyframes ring { to { opacity: 0; box-shadow: 0 0 0 14px var(--light-ring, #ffd25e); } }
@keyframes come { from { opacity: 0; } }
@keyframes tap { 0%, 100% { transform: translate(7px, 11px); } 45%, 60% { transform: none; } }
@media (prefers-reduced-motion: reduce) { .ring::after, .hand svg { animation: none; } }
`;

const HAND = `<svg viewBox="0 0 44 54"><path d="M11 5.500a4.500 4.500 0 0 1 9 0V22c1-2.500 7-2.500 7.500.5 1.500-2 6.500-1.500 7 1.500 2-1.500 6-.500 6 3v11c0 8-5 14-13 14h-4c-5 0-8-2-10.500-6L4 33c-2-3.500 2-6.500 5-3.500l2 2z" fill="#fff" stroke="#22131f" stroke-width="3" stroke-linejoin="round"/></svg>`;

export function createSpotlight(options: SpotlightOptions = {}): Spotlight {
  const host = document.createElement('div');
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${STYLE}</style><div class="all"><svg class="dark" aria-hidden="true"><mask id="m"><rect width="100%" height="100%" fill="#fff"/><g class="holes"></g></mask><rect width="100%" height="100%" fill="rgb(8 5 14 / 0.74)" mask="url(#m)"/></svg><div class="rings"></div><div class="hand">${HAND}</div>
<div class="note" role="status"><img class="face" alt="" hidden><div class="body"><p class="text"></p>
<div class="row"><button class="skip" type="button"></button><button class="next" type="button"></button></div></div></div></div>`;
  const find = <T extends HTMLElement>(name: string) => root.querySelector(`.${name}`) as T;
  const [all, rings, hand, note, text] = ['all', 'rings', 'hand', 'note', 'text'].map((n) =>
    find(n),
  ) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement];
  const dark = root.querySelector('.dark') as SVGElement;
  const holes = root.querySelector('.holes') as SVGElement;
  const next = find<HTMLButtonElement>('next');
  const skip = find<HTMLButtonElement>('skip');
  const face = find<HTMLImageElement>('face');
  if (options.face) {
    face.src = options.face;
    face.hidden = false;
  }
  skip.textContent = options.skip ?? 'Bỏ qua';
  skip.hidden = !options.onSkip;

  let step: LightStep | null = null;
  let since = 0;
  let frame = 0;
  let drawn = '';

  /** What is lit now; null when the step waits for something that is not there. */
  const spotsOf = (): LightBox[] | null => {
    if (!step?.at) return [];
    const at = typeof step.at === 'function' ? step.at() : step.at;
    if (!at) return null;
    const all = Array.isArray(at) ? (at as readonly LightSpot[]) : [at as LightSpot];
    const boxes = all.flatMap((it) => {
      if (typeof it !== 'string') return [it];
      const box = document.querySelector(it)?.getBoundingClientRect();
      return box?.width ? [{ x: box.x, y: box.y, w: box.width, h: box.height }] : [];
    });
    return boxes.length ? boxes : null;
  };

  /** Draws the holes again when they have moved. */
  function light(lit: readonly LightBox[], open: boolean, ringed: boolean) {
    const boxes = lit.map(({ x, y, w, h }) => [x, y, w, h].map(Math.round)).join(';');
    const now = `${open} ${ringed} ${boxes}`;
    if (now === drawn) return;
    drawn = now;
    dark.style.display = open ? 'none' : '';
    holes.innerHTML = lit
      .map(({ x, y, w, h }) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12"/>`)
      .join('');
    rings.replaceChildren(
      ...(ringed ? lit : []).map(({ x, y, w, h }) => {
        const ring = document.createElement('div');
        ring.className = 'ring';
        ring.style.cssText = `transform:translate(${x}px,${y}px);width:${w}px;height:${h}px`;
        return ring;
      }),
    );
  }

  function lay() {
    if (!step) return;
    const spots = spotsOf();
    all.hidden = spots === null;
    if (!spots) return;
    const open = step.open === true;
    const lit = litOf(spots);
    light(lit, open, !open || step.hand !== false);
    const first = spots[0];
    const last = spots.at(-1);
    const drag = step.hand === 'drag';
    hand.hidden = !first || step.hand === false || (!drag && (open || step.next !== undefined));
    hand.classList.toggle('drag', drag);
    if (first && last) {
      const [x0, y0, x1, y1] = [first, last].flatMap((b) => [b.x + b.w / 2, b.y + b.h * 0.55]) as [
        number,
        number,
        number,
        number,
      ];
      const beat = ((performance.now() - since) % 1700) / 1700;
      const t = drag ? clamp((beat - 0.15) / 0.6, 0, 1) : 0;
      const way = t * t * (3 - 2 * t);
      hand.style.transform = `translate(${x0 + (x1 - x0) * way - 12}px, ${y0 + (y1 - y0) * way}px)`;
    }
    const at = placeNote(
      lit,
      { w: note.offsetWidth, h: note.offsetHeight },
      { w: innerWidth, h: innerHeight },
      hubCorner(),
      step.side,
    );
    note.style.left = `${at.x}px`;
    note.style.top = `${at.y}px`;
  }

  function loop() {
    lay();
    frame = requestAnimationFrame(loop);
  }

  const go = () => {
    if (performance.now() - since >= LEAST) step?.onNext?.();
  };

  /** Lets a touch through only to what is lit and to the note. */
  function guard(e: Event) {
    if (!step || step.open || e.composedPath().includes(host)) return;
    const spots = spotsOf();
    if (!spots) return;
    if (step.next === undefined) {
      const { clientX: x, clientY: y, detail, type } = e as MouseEvent;
      // A click made by a key or by code has no place of its own.
      const box =
        type === 'click' && detail === 0 ? (e.target as Element).getBoundingClientRect?.() : null;
      const [px, py] = box ? [box.x + box.width / 2, box.y + box.height / 2] : [x, y];
      const inside = (s: LightBox) => px >= s.x && px <= s.x + s.w && py >= s.y && py <= s.y + s.h;
      if (litOf(spots).some(inside)) return;
    } else if (e.type === 'click') go();
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  const KINDS = ['pointerdown', 'mousedown', 'click', 'dblclick', 'contextmenu'] as const;
  for (const kind of KINDS) window.addEventListener(kind, guard, true);
  next.addEventListener('click', go);
  skip.addEventListener('click', () => options.onSkip?.());

  return {
    show(to) {
      if (!to) {
        if (!step) return;
        step = null;
        cancelAnimationFrame(frame);
        host.remove();
        return;
      }
      const other = step?.id !== to.id;
      const fresh = !step;
      step = to;
      if (text.textContent !== to.text) text.textContent = to.text;
      if (!other) return;
      since = performance.now();
      all.classList.toggle('open', to.open === true);
      next.hidden = to.next === undefined;
      next.textContent = to.next ?? '';
      note.style.animation = 'none';
      void note.offsetWidth;
      note.style.animation = '';
      if (fresh) {
        document.body.append(host);
        cancelAnimationFrame(frame);
        loop();
      } else lay();
      if (to.next !== undefined) next.focus({ preventScroll: true });
    },
    get id() {
      return step?.id ?? null;
    },
    remove() {
      this.show(null);
      for (const kind of KINDS) window.removeEventListener(kind, guard, true);
    },
  };
}
