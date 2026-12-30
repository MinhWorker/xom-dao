/** Where the camera stands, for any window: the city at the left of a wide one and at the foot of a tall one. */
import { H, W } from '../server/game/model.js';

export interface Room {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface View {
  /** The field runs up the window instead of across. */
  tall: boolean;
  fov: number;
  /** Where the camera is and looks, on the ground's own axes: x away from the city, z along its wall. */
  at: readonly [number, number, number];
  to: readonly [number, number, number];
  /** Shifts the picture, in shares of the window, so that the field fills the room left for it. */
  shift: { x: number; y: number };
}

const FOV = 24;
const PITCH = { wide: 0.98, tall: 1.02 };
/** What must be in sight: the bow at one end, where the foes come from at the other. */
export const SEEN = { from: -0.6, to: W - 0.3, side: 0.2 } as const;

type Spot = readonly [number, number, number];

/** A point of the world on a window one high, seen from `far` away. */
function project(spot: Spot, tall: boolean, far: number) {
  const pitch = tall ? PITCH.tall : PITCH.wide;
  const middle = [(SEEN.from + SEEN.to) / 2, H / 2] as const;
  // Right and away on screen, from x and z.
  const right = tall ? spot[2] - middle[1] : spot[0] - middle[0];
  const away = tall ? spot[0] - middle[0] : middle[1] - spot[2];
  const depth = far + away * Math.cos(pitch) - spot[1] * Math.sin(pitch);
  const up = away * Math.sin(pitch) + spot[1] * Math.cos(pitch);
  const k = 1 / (2 * Math.tan((FOV * Math.PI) / 360) * depth);
  return { x: right * k, y: -up * k };
}

function bounds(tall: boolean, far: number): Room {
  const box = { left: 9, right: -9, top: 9, bottom: -9 };
  for (const x of [SEEN.from, SEEN.to])
    for (const z of [-SEEN.side, H + SEEN.side])
      for (const y of [0, 1]) {
        const spot = project([x, y, z], tall, far);
        box.left = Math.min(box.left, spot.x);
        box.right = Math.max(box.right, spot.x);
        box.top = Math.min(box.top, spot.y);
        box.bottom = Math.max(box.bottom, spot.y);
      }
  return box;
}

/** `room` is what the pages and buttons leave free, in px. */
export function viewFor(width: number, height: number, room: Room): View {
  const tall = height > width * 1.05;
  const w = (room.right - room.left) / height;
  const h = (room.bottom - room.top) / height;
  let near = 10;
  let far = 400;
  for (let i = 0; i < 40; i++) {
    const middle = (near + far) / 2;
    const box = bounds(tall, middle);
    if (box.right - box.left > w || box.bottom - box.top > h) near = middle;
    else far = middle;
  }
  const box = bounds(tall, far);
  const pitch = tall ? PITCH.tall : PITCH.wide;
  const cx = (SEEN.from + SEEN.to) / 2;
  const cz = H / 2;
  const back = far * Math.cos(pitch);
  return {
    tall,
    fov: FOV,
    at: tall ? [cx - back, far * Math.sin(pitch), cz] : [cx, far * Math.sin(pitch), cz + back],
    to: [cx, 0, cz],
    shift: {
      x:
        ((room.left + room.right) / 2 - width / 2) / width -
        ((box.left + box.right) / 2) * (height / width),
      y: ((room.top + room.bottom) / 2 - height / 2) / height - (box.top + box.bottom) / 2,
    },
  };
}

/** Where the picture of a point is in the window, as `viewFor` has it (the scene asks Three.js instead). */
export function onWindow(view: View, spot: Spot, width: number, height: number) {
  const [ax, ay, az] = view.at;
  const [tx, , tz] = view.to;
  const far = Math.sqrt((ax - tx) ** 2 + ay ** 2 + (az - tz) ** 2);
  const p = project(spot, view.tall, far);
  return {
    x: width / 2 + p.x * height + view.shift.x * width,
    y: height / 2 + p.y * height + view.shift.y * height,
  };
}

/** What the HUD leaves of a window. */
export function roomFor(width: number, height: number): Room {
  if (height > width * 1.05)
    return { left: 4, right: width - 4, top: 118, bottom: height - (height < 700 ? 128 : 150) };
  const low = height < 520;
  return {
    left: 6,
    right: width - 6,
    top: low ? 50 : 84,
    bottom: height - (low ? 64 : 104),
  };
}
