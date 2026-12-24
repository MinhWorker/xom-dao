/** Turns a finger, a mouse or keys into one of the eight ways to dig. */

/** A straight way takes this much of the circle on either side (rad); slants take what is left. */
const STRAIGHT = (32 * Math.PI) / 180;

/** The way (1 to 8, clockwise from up) that points along `dx, dy`. */
export function wayTo(dx: number, dy: number): number {
  const turn = Math.atan2(dx, -dy);
  const quarter = Math.round(turn / (Math.PI / 2));
  const off = turn - quarter * (Math.PI / 2);
  const eighth = Math.abs(off) <= STRAIGHT ? quarter * 2 : quarter * 2 + Math.sign(off);
  return (((eighth % 8) + 8) % 8) + 1;
}

const KEYS: Record<string, readonly [number, number]> = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
};

export class Keys {
  private readonly held = new Set<string>();

  /** The way after a key went down or up; `null` when that changes nothing. */
  press(code: string, down: boolean): number | null {
    if (!KEYS[code]) return null;
    if (down) this.held.add(code);
    else this.held.delete(code);
    let [dx, dy] = [0, 0];
    for (const key of this.held) {
      dx += KEYS[key]?.[0] ?? 0;
      dy += KEYS[key]?.[1] ?? 0;
    }
    return dx || dy ? wayTo(dx, dy) : null;
  }

  clear() {
    this.held.clear();
  }
}

/** A drag anywhere: the way it goes, from a middle that trails behind the finger. */
export class Drag {
  private x = 0;
  private y = 0;

  start(x: number, y: number) {
    this.x = x;
    this.y = y;
  }

  move(x: number, y: number): number | null {
    const [dx, dy] = [x - this.x, y - this.y];
    const far = Math.hypot(dx, dy);
    if (far < 16) return null;
    const pull = Math.max(0, far - 34) / far;
    this.x += dx * pull;
    this.y += dy * pull;
    return wayTo(dx, dy);
  }
}
