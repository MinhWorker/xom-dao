/** The wheel: the mouse leads the boat, a finger drags a stick, or the arrow keys. */
import { FULL } from '../server/game/model.js';

/** How far a finger drags for a push in full (px). */
const STICK = 54;
const KEYS: Record<string, readonly [number, number]> = {
  ...{ ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] },
  ...{ ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] },
};
/** A push is sent at most this often (ms). */
const SEND_MS = 66;

export class Helm {
  private mouse: { x: number; y: number } | null = null;
  private finger: { id: number; x: number; y: number; dx: number; dy: number } | null = null;
  private readonly keys = new Set<string>();
  private sent = [0, 0];
  private sentAt = 0;
  /** Has the player steered yet? */
  used = false;

  constructor(
    canvas: HTMLElement,
    private readonly stick: HTMLElement,
    private readonly go: (x: number, y: number) => void,
  ) {
    canvas.addEventListener('pointermove', (e) => {
      // The browser also tells of a mouse at rest, whenever what lies under it changes.
      const still = !this.mouse && !e.movementX && !e.movementY;
      if (e.pointerType === 'mouse') this.mouse = still ? null : { x: e.clientX, y: e.clientY };
      else if (this.finger?.id === e.pointerId) this.drag(e.clientX, e.clientY);
    });
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' || this.finger) return;
      canvas.setPointerCapture(e.pointerId);
      this.finger = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
      this.show();
    });
    for (const end of ['pointerup', 'pointercancel'] as const)
      canvas.addEventListener(end, (e) => {
        if (this.finger?.id !== e.pointerId) return;
        this.finger = null;
        this.show();
      });
    canvas.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse') this.mouse = null;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => {
      if (!KEYS[e.code]) return;
      this.keys.add(e.code);
      this.mouse = null;
      e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.let());
  }

  /** Lets go of everything. */
  let() {
    this.keys.clear();
    this.mouse = null;
    this.finger = null;
    this.show();
  }

  /** The stick follows a finger that goes past its end. */
  private drag(x: number, y: number) {
    const { finger } = this;
    if (!finger) return;
    const far = Math.hypot(x - finger.x, y - finger.y);
    if (far > STICK * 1.5) {
      const k = 1 - (STICK * 1.5) / far;
      finger.x += (x - finger.x) * k;
      finger.y += (y - finger.y) * k;
    }
    finger.dx = (x - finger.x) / STICK;
    finger.dy = (y - finger.y) / STICK;
    this.show();
  }

  private show() {
    const { finger, stick } = this;
    stick.classList.toggle('on', finger !== null);
    if (!finger) return;
    const k = 1 / Math.max(1, Math.hypot(finger.dx, finger.dy));
    stick.style.transform = `translate(${finger.x}px, ${finger.y}px)`;
    stick.style.setProperty('--x', `${finger.dx * k * STICK * 0.62}px`);
    stick.style.setProperty('--y', `${finger.dy * k * STICK * 0.62}px`);
  }

  private wish(boat: { x: number; y: number }, size: number): readonly [number, number] {
    let x = 0;
    let y = 0;
    for (const key of this.keys) {
      x += KEYS[key]?.[0] ?? 0;
      y += KEYS[key]?.[1] ?? 0;
    }
    if (this.keys.size) return [x, y];
    if (this.finger)
      return Math.hypot(this.finger.dx, this.finger.dy) < 0.14
        ? [0, 0]
        : [this.finger.dx, this.finger.dy];
    if (!this.mouse) return [0, 0];
    const [dx, dy] = [this.mouse.x - boat.x, this.mouse.y - boat.y];
    const far = Math.hypot(dx, dy);
    if (far < size * 0.5) return [0, 0];
    const push = Math.min(1, (far - size * 0.4) / 90) / far;
    return [dx * push, dy * push];
  }

  /** Every frame: where the boat is in the window and how large (px). */
  steer(boat: { x: number; y: number }, size: number, held: boolean) {
    const [x, y] = held ? [0, 0] : this.wish(boat, size);
    const k = FULL / Math.max(1, Math.hypot(x, y));
    const [px, py] = [Math.round(x * k), Math.round(y * k)];
    if (px === this.sent[0] && py === this.sent[1]) return;
    const now = performance.now();
    if (now - this.sentAt < SEND_MS && (px || py)) return;
    this.sent = [px, py];
    this.sentAt = now;
    this.used ||= px !== 0 || py !== 0;
    this.go(px, py);
  }

  /** The run was replaced: nothing is sent yet. */
  reset() {
    this.sent = [0, 0];
  }
}
