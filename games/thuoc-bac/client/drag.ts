/** Picking things up and dropping them elsewhere, by finger or mouse. A plain tap stays a click. */
import { pic } from './dom.js';

export interface Held {
  id: string;
  /** Its picture, and how wide it is in the hand (px). */
  html: string;
  size: number;
}

export interface DragActions {
  /** What a press on `target` would pick up, if anything. */
  what(target: HTMLElement): Held | null;
  /** The way the list scrolls under a finger: a pull that way is not a drag. */
  scrolls?(): 'x' | 'y' | null;
  start(held: Held, from: HTMLElement): void;
  move(at: { x: number; y: number }): void;
  /** Where it was let go; `from` is what it was picked up from. True if it was taken. */
  drop(held: Held, box: DOMRect, at: { x: number; y: number }, from: HTMLElement): boolean;
  end(): void;
}

/** How far a press moves before it is a drag (px), and how long it rests before it is one anyway (ms). */
const SLOP = 7;
const REST = 340;

let swallow = 0;
window.addEventListener(
  'click',
  (e) => {
    if (performance.now() > swallow) return;
    swallow = 0;
    e.stopPropagation();
    e.preventDefault();
  },
  true,
);

/** Whether something is in the hand. */
export const holding = () => !!document.querySelector('.held-thing');

export function dragFrom(root: HTMLElement, actions: DragActions) {
  let press: { id: number; x: number; y: number; from: HTMLElement; held: Held } | null = null;
  let ghost: HTMLElement | null = null;
  let timer = 0;

  function carry(x: number, y: number) {
    if (!ghost || !press) return;
    ghost.style.translate = `${x - press.held.size / 2}px ${y - press.held.size * 0.62}px`;
    actions.move({ x, y });
  }

  function lift(x: number, y: number) {
    if (!press || ghost) return;
    clearTimeout(timer);
    ghost = pic(press.held.html, 'held-thing');
    ghost.style.width = `${press.held.size}px`;
    document.body.append(ghost);
    press.from.classList.add('gone');
    actions.start(press.held, press.from);
    carry(x, y);
  }

  function finish(at: { x: number; y: number } | null) {
    clearTimeout(timer);
    const [was, thing] = [press, ghost];
    press = ghost = null;
    if (!was || !thing) return;
    swallow = performance.now() + 90;
    const back = () => {
      thing.remove();
      was.from.classList.remove('gone');
    };
    const box = thing.getBoundingClientRect();
    const taken = !!at && actions.drop(was.held, box, at, was.from);
    actions.end();
    if (taken) return back();
    thing.classList.remove('held-thing');
    thing.classList.add('flying');
    const home = was.from.getBoundingClientRect();
    const [dx, dy] = [
      home.x + home.width / 2 - box.x - box.width / 2,
      home.y + home.height / 2 - box.y - box.height / 2,
    ];
    thing.animate([{}, { transform: `translate(${dx}px, ${dy}px) scale(0.7)` }], {
      duration: 200,
      easing: 'ease-out',
    }).onfinish = back;
  }

  root.addEventListener('pointerdown', (e) => {
    if (e.button || !e.isPrimary || !(e.target instanceof Element)) return;
    finish(null);
    const from = e.target.closest<HTMLElement>('button');
    const held = from && root.contains(from) && actions.what(from);
    if (!held) return;
    const { clientX: x, clientY: y } = e;
    press = { id: e.pointerId, x, y, from, held };
    timer = window.setTimeout(() => lift(x, y), REST);
  });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerId !== press?.id) return;
    const [x, y] = [e.clientX, e.clientY];
    if (!ghost) {
      const [dx, dy] = [Math.abs(x - press.x), Math.abs(y - press.y)];
      if (Math.hypot(dx, dy) < SLOP) return;
      const way = e.pointerType === 'mouse' ? null : actions.scrolls?.();
      if ((way === 'x' && dx > dy) || (way === 'y' && dy > dx)) {
        clearTimeout(timer);
        return;
      }
      lift(x, y);
    }
    carry(x, y);
  });
  window.addEventListener('pointerup', (e) => {
    if (e.pointerId === press?.id) finish({ x: e.clientX, y: e.clientY });
  });
  window.addEventListener('pointercancel', (e) => {
    if (e.pointerId === press?.id) finish(null);
  });
  window.addEventListener('blur', () => finish(null));
  // A thing in the hand keeps the list under it from scrolling.
  root.addEventListener(
    'touchmove',
    (e) => {
      if (ghost && e.cancelable) e.preventDefault();
    },
    { passive: false },
  );
  root.addEventListener('contextmenu', (e) => e.preventDefault());
}
