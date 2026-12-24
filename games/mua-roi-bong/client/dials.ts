/** The wheels at the edge of the table that turn the chosen thing: one drags, taps or rolls them. */
import type { Dial } from '../server/game/model.js';
import { el, icon } from './dom.js';

const NAMES: Record<Dial, string> = { roll: 'Xoay', turn: 'Lật', size: 'Gần đèn' };
/** Pixels of the rim that pass for one step. */
const STEP: Record<Dial, number> = { roll: 15, turn: 15, size: 26 };
const NOTCH = 15;

export interface Dials {
  root: HTMLElement;
  /** Shows only these wheels. */
  offer(dials: readonly Dial[]): void;
  /** Turns a wheel's picture by some steps. */
  spin(dial: Dial, steps: number): void;
}

export function makeDials(
  root: HTMLElement,
  /** Turns the chosen thing by whole steps; returns whether it could. `end`: the finger let go. */
  { by, end }: { by(dial: Dial, steps: number): boolean; end(): void },
): Dials {
  const at: Record<Dial, number> = { roll: 0, turn: 0, size: 0 };
  const rims = {} as Record<Dial, HTMLElement>;
  const wheels = (['roll', 'turn', 'size'] as const).map((dial) => {
    const rim = el('span', { class: 'rim' });
    const wheel = el(
      'div',
      { class: `dial ${dial}`, label: NAMES[dial] },
      el('span', { class: 'name' }, icon(dial), NAMES[dial]),
      rim,
    );
    wheel.tabIndex = 0;
    wheel.setAttribute('role', 'slider');
    rims[dial] = rim;
    let from: { x: number; done: number; moved: boolean } | null = null;
    wheel.addEventListener('pointerdown', (event) => {
      if (event.button) return;
      from = { x: event.clientX, done: 0, moved: false };
      wheel.setPointerCapture(event.pointerId);
      wheel.classList.add('held');
    });
    wheel.addEventListener('pointermove', (event) => {
      if (!from) return;
      const steps = Math.round((event.clientX - from.x) / STEP[dial]);
      if (Math.abs(event.clientX - from.x) > 6) from.moved = true;
      while (from.done !== steps) {
        const way = Math.sign(steps - from.done);
        by(dial, way);
        from.done += way;
      }
    });
    const stop = (event: PointerEvent) => {
      if (!from) return;
      if (!from.moved && event.type === 'pointerup') {
        const box = wheel.getBoundingClientRect();
        by(dial, event.clientX < box.left + box.width / 2 ? -1 : 1);
      }
      from = null;
      wheel.classList.remove('held');
      end();
    };
    wheel.addEventListener('pointerup', stop);
    wheel.addEventListener('pointercancel', stop);
    wheel.addEventListener('keydown', (event) => {
      const way = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key];
      if (!way) return;
      event.preventDefault();
      event.stopPropagation();
      by(dial, way);
      end();
    });
    return wheel;
  });
  root.replaceChildren(...wheels);
  return {
    root,
    offer(dials) {
      wheels.forEach((wheel, i) => {
        wheel.hidden = !dials.includes((['roll', 'turn', 'size'] as const)[i] as Dial);
      });
    },
    spin(dial, steps) {
      at[dial] += steps;
      rims[dial].style.setProperty('--at', `${at[dial] * NOTCH}px`);
    },
  };
}
