/** The player's controls: keys, the on-screen direction pad and the bomb, skill and dash buttons. */
import type { Dir } from '../server/game/model.js';

const KEYS: Record<string, Dir> = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
};
export type Act = 'bomb' | 'skill' | 'dash';
const ACT_KEYS: Record<string, Act> = {
  Space: 'bomb',
  Enter: 'bomb',
  KeyE: 'skill',
  KeyQ: 'skill',
  KeyK: 'skill',
  ShiftLeft: 'dash',
  ShiftRight: 'dash',
  KeyL: 'dash',
};

/** Fraction of the pad's half size inside which a touch holds no direction. */
const DEAD_ZONE = 0.22;

/**
 * The direction of a touch `dx`, `dy` away from the pad's centre, in units of the pad's half
 * size: the stronger axis wins, and near the centre there is none.
 */
export function directionOf(dx: number, dy: number): Dir {
  if (Math.hypot(dx, dy) < DEAD_ZONE) return 'none';
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

/** Directions held at once; the one pressed last wins, and letting go falls back to the one before. */
export class HeldDirections {
  private stack: Dir[] = [];

  get current(): Dir {
    return this.stack[this.stack.length - 1] ?? 'none';
  }

  press(dir: Dir) {
    if (dir === 'none') return;
    this.stack = [...this.stack.filter((d) => d !== dir), dir];
  }

  release(dir: Dir) {
    this.stack = this.stack.filter((d) => d !== dir);
  }

  clear() {
    this.stack = [];
  }
}

export interface Controls {
  /** What the player asks for; called when the held direction changes or an action is wanted. */
  onChange(move: Dir, act: Act | null): void;
}

/** Wires keys and the touch controls to `controls`; returns the held directions and a way to let go of all. */
export function attachControls(
  controls: Controls,
  pad: HTMLElement,
  buttons: Record<Act, HTMLElement>,
): { release(): void; held: () => Dir } {
  const keys = new HeldDirections();
  let touch: Dir = 'none';
  const held = (): Dir => (touch !== 'none' ? touch : keys.current);
  let sent: Dir = 'none';
  const update = (act: Act | null = null) => {
    const now = held();
    if (now === sent && !act) return;
    sent = now;
    controls.onChange(now, act);
  };

  addEventListener('keydown', (event) => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    const dir = KEYS[event.code];
    const act = ACT_KEYS[event.code];
    if (dir) {
      event.preventDefault();
      keys.press(dir);
      update();
    } else if (act) {
      event.preventDefault();
      update(act);
    }
  });
  addEventListener('keyup', (event) => {
    const dir = KEYS[event.code];
    if (!dir) return;
    keys.release(dir);
    update();
  });

  const keysOnPad = [...pad.querySelectorAll<HTMLElement>('[data-dir]')];
  const lit = (dir: Dir) => {
    for (const button of keysOnPad) button.classList.toggle('held', button.dataset.dir === dir);
  };
  const pointers = new Set<number>();
  const aim = (event: PointerEvent) => {
    const box = pad.getBoundingClientRect();
    touch = directionOf(
      (event.clientX - (box.left + box.width / 2)) / (box.width / 2),
      (event.clientY - (box.top + box.height / 2)) / (box.height / 2),
    );
    lit(touch);
    update();
  };
  pad.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    pad.setPointerCapture(event.pointerId);
    pointers.add(event.pointerId);
    aim(event);
  });
  pad.addEventListener('pointermove', (event) => {
    if (pointers.has(event.pointerId)) aim(event);
  });
  const lift = (event: PointerEvent) => {
    if (!pointers.delete(event.pointerId)) return;
    touch = 'none';
    lit('none');
    update();
  };
  pad.addEventListener('pointerup', lift);
  pad.addEventListener('pointercancel', lift);

  for (const [act, button] of Object.entries(buttons) as [Act, HTMLElement][]) {
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      button.classList.add('held');
      update(act);
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
      button.addEventListener(type, () => button.classList.remove('held'));
    }
  }

  return {
    held,
    release() {
      keys.clear();
      touch = 'none';
      pointers.clear();
      lit('none');
      update();
    },
  };
}
