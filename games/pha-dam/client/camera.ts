/** Where the picture looks: which part of the world the window shows. */

/** A part of the world in metres, y up. */
export interface Frame {
  left: number;
  right: number;
  low: number;
  high: number;
}

export interface Camera {
  /** The middle of the window in the world, and px to a metre. */
  x: number;
  y: number;
  scale: number;
}

/** How much soil shows under the sling. */
export const SOIL = 1.9;

/** What must be in sight while aiming: the cat, the sling and the whole castle. */
export function wholeOf(
  bodies: readonly { x: number; y: number }[],
  shelves: readonly { x: number; w: number }[] = [],
): Frame {
  let right = 15;
  let high = 7;
  for (const b of bodies) {
    right = Math.max(right, b.x + 1.8);
    high = Math.max(high, b.y + 1.6);
  }
  for (const s of shelves) right = Math.max(right, s.x + s.w / 2 + 0.8);
  return { left: -3.6, right, low: -SOIL, high };
}

/** What a flight is watched in: the castle and the ground before it. */
export function castleOf(bodies: readonly { x: number; y: number }[]): Frame {
  if (!bodies.length) return { left: 8, right: 26, low: -SOIL * 0.7, high: 9 };
  const xs = bodies.map((b) => b.x);
  const high = Math.max(6, ...bodies.map((b) => b.y + 2.2));
  return { left: Math.min(...xs) - 4.5, right: Math.max(...xs) + 2.5, low: -SOIL * 0.7, high };
}

/** The camera that shows all of `frame`, its floor at the window's foot. */
export function framed(frame: Frame, width: number, height: number, most = 90): Camera {
  const wide = frame.right - frame.left;
  const tall = frame.high - frame.low;
  const scale = Math.min(width / wide, height / tall, most);
  return {
    x: (frame.left + frame.right) / 2,
    y: frame.low + height / scale / 2,
    scale,
  };
}

/** The camera moved as little as it takes to have a point in sight. */
export function reach(camera: Camera, x: number, y: number, width: number, height: number): Camera {
  const halfW = width / camera.scale / 2 - 1.4;
  const halfH = height / camera.scale / 2 - 1.4;
  return {
    scale: camera.scale,
    x: Math.max(x - halfW, Math.min(x + halfW, camera.x)),
    y: Math.max(y - halfH, camera.y),
  };
}

/** Goes over to `to`, as fast as it is far away. */
export function follow(from: Camera, to: Camera, dt: number, haste: number): Camera {
  const k = 1 - Math.exp(-dt * haste);
  const next = {
    x: from.x + (to.x - from.x) * k,
    y: from.y + (to.y - from.y) * k,
    scale: from.scale + (to.scale - from.scale) * k,
  };
  const near =
    Math.abs(next.x - to.x) * to.scale < 0.4 &&
    Math.abs(next.y - to.y) * to.scale < 0.4 &&
    Math.abs(next.scale - to.scale) < 0.02;
  return near ? { ...to } : next;
}

export const toScreen = (c: Camera, x: number, y: number, width: number, height: number) => ({
  x: width / 2 + (x - c.x) * c.scale,
  y: height / 2 - (y - c.y) * c.scale,
});
