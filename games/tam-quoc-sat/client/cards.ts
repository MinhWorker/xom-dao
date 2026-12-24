/** Cards and pictures as elements of the page, and their flights over the table. */
import { faceOf, isRed, KINDS, type Kind, RANKS, SUITS } from '../server/game/cards.js';
import type { Point } from './fx.js';
import { cellOf } from './marks.js';
import { cardName, shortName } from './present.js';

const place = (i: number, columns: number, rows: number) =>
  `${(100 * (i % columns)) / (columns - 1)}% ${(100 * Math.floor(i / columns)) / (rows - 1)}%`;

/** A card's face, or its back for −1; `as` tells what it is played as when that is something else. */
export function cardEl(card: number, as?: Kind | null): HTMLElement {
  const el = document.createElement('span');
  el.className = 'card';
  if (card < 0) {
    el.classList.add('back');
    el.style.backgroundPosition = place(24, 5, 5);
    return el;
  }
  const { kind, suit, rank } = faceOf(card);
  el.dataset.card = String(card);
  el.classList.toggle('red', isRed(card));
  el.title = cardName(card);
  el.style.backgroundPosition = place(cellOf(kind), 5, 5);
  const corner = document.createElement('b');
  corner.innerHTML = `${RANKS[rank - 1]}<i>${SUITS[suit]}</i>`;
  const name = document.createElement('span');
  name.textContent = shortName(kind);
  name.classList.toggle('long', shortName(kind).length > 9);
  el.append(corner, name);
  if (as && as !== kind) {
    const tag = document.createElement('em');
    tag.textContent = `Làm ${shortName(as)}`;
    el.append(tag);
  }
  return el;
}

/** Only the picture of a kind, for small places. */
export function pictureEl(kind: Kind): HTMLElement {
  const el = document.createElement('i');
  el.className = 'picture';
  el.title = KINDS[kind].name;
  el.style.backgroundPosition = place(cellOf(kind), 6, 4);
  return el;
}

interface Flight {
  ms?: number;
  after?: number;
  /** Sizes against a card in the hand. */
  from?: number;
  to?: number;
  spin?: number;
  as?: Kind | null;
  /** It turns from its back to its face on the way. */
  flip?: boolean;
  fade?: boolean;
}

/** Cards on their way, and those that lie in the middle after they were played. */
export class Flights {
  middle: Point = { x: 0, y: 0 };
  /** The width of a card in the hand (px). */
  card = 74;
  constructor(
    private readonly air: HTMLElement,
    private readonly played: HTMLElement,
  ) {}

  fly(card: number, a: Point, z: Point, f: Flight = {}): Promise<void> {
    if (document.hidden) return Promise.resolve();
    const { ms = 320, after = 0, from = 0.8, to = 0.8, spin = 0, flip = false } = f;
    const el = cardEl(card, f.as);
    if (flip) el.append(Object.assign(cardEl(-1), { className: 'card back cover' }));
    this.air.append(el);
    const at = (p: Point, scale: number, turn: number, y = 0) =>
      `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) scale(${scale}) rotate(${turn}deg) rotateY(${y}deg)`;
    const half = { x: (a.x + z.x) / 2, y: (a.y + z.y) / 2 - 18 };
    const animation = el.animate(
      [
        { transform: at(a, from, spin), opacity: 1, easing: 'ease-out' },
        {
          transform: at(half, (from + to) / 2 + 0.12, spin / 2, flip ? 90 : 0),
          opacity: 1,
          easing: 'ease-in-out',
        },
        { transform: at(z, to, 0), opacity: f.fade ? 0 : 1 },
      ],
      { duration: ms, delay: after, fill: 'both' },
    );
    if (flip) window.setTimeout(() => el.querySelector('.cover')?.remove(), after + ms / 2);
    return animation.finished.then(
      () => el.remove(),
      () => el.remove(),
    );
  }

  /** Lays a card in the middle beside the others; the oldest make room. */
  lay(card: number, as?: Kind | null) {
    const el = cardEl(card, as);
    el.style.setProperty('--tilt', `${(((card * 37) % 11) - 5) * 1.1}deg`);
    this.played.append(el);
    while (this.played.children.length > 5) this.played.firstElementChild?.remove();
  }
  clear() {
    this.played.replaceChildren();
  }

  /** A judged card turns over in front of its reader, with a word on it. */
  judge(card: number, a: Point, z: Point, good: boolean, text: string, ms: number) {
    const el = cardEl(card);
    el.classList.add('judged', good ? 'good' : 'bad');
    const cover = Object.assign(cardEl(-1), { className: 'card back cover' });
    const label = document.createElement('strong');
    label.textContent = text;
    el.append(cover);
    this.air.append(el);
    const at = (p: Point, scale: number, y = 0) =>
      `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) scale(${scale}) rotateY(${y}deg)`;
    el.animate(
      [
        { transform: at(a, 0.7), offset: 0, easing: 'ease-out' },
        { transform: at(z, 1.25), offset: 0.26, easing: 'ease-in' },
        { transform: at(z, 1.32, 90), offset: 0.36 },
        { transform: at(z, 1.32, 0), offset: 0.46, easing: 'ease-out' },
        { transform: at(z, 1.25), offset: 0.9, opacity: 1 },
        { transform: at(z, 0.9), offset: 1, opacity: 0 },
      ],
      { duration: ms, fill: 'both' },
    );
    window.setTimeout(() => cover.remove(), ms * 0.36);
    window.setTimeout(() => el.append(label), ms * 0.48);
    window.setTimeout(() => el.remove(), ms);
  }

  stop() {
    this.air.replaceChildren();
    this.clear();
  }
}
