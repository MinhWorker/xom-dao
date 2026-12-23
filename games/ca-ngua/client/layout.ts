/**
 * Where everything sits on the 15 × 15 cross-shaped board, in grid cells (x right, y down,
 * 0–14). Red's corner is the top-left; each next colour is the last turned a quarter clockwise.
 */
import { PerspectiveCamera, Vector3 } from 'three';
import { GATE, HOME, STABLE, TRACK } from '../server/game/model.js';
import { DRUM_R } from './throw.js';

export const GRID = 15;

export interface Cell {
  x: number;
  y: number;
}

/** A quarter turn clockwise about the board's centre. */
export const turnCell = ({ x, y }: Cell, quarters: number): Cell => {
  let c = { x, y };
  for (let i = 0; i < ((quarters % 4) + 4) % 4; i++) c = { x: GRID - 1 - c.y, y: c.x };
  return c;
};

/** The shared track, from red's start square clockwise. */
export const LOOP: Cell[] = (() => {
  const red: Cell[] = [];
  for (let x = 0; x <= 5; x++) red.push({ x, y: 6 });
  for (let y = 5; y >= 0; y--) red.push({ x: 6, y });
  red.push({ x: 7, y: 0 });
  const loop: Cell[] = [];
  for (let q = 0; q < 4; q++) for (const c of red) loop.push(turnCell(c, q));
  return loop;
})();

/** Red's stable slots (the top-left yard), one per horse. */
const STABLE_SLOTS: Cell[] = [
  { x: 1.55, y: 1.55 },
  { x: 3.45, y: 1.55 },
  { x: 1.55, y: 3.45 },
  { x: 3.45, y: 3.45 },
];

/** The middle of a colour's yard. */
export const yardCentre = (color: number) => turnCell({ x: 2.5, y: 2.5 }, color);

/** The cell (or stable slot) of a horse of `color` at `position`. */
export function cellOf(color: number, position: number, horse: number): Cell {
  if (position === STABLE) return turnCell(STABLE_SLOTS[horse] as Cell, color);
  if (position > GATE) return turnCell({ x: position - GATE, y: 7 }, color);
  return LOOP[(color * 13 + position) % TRACK] as Cell;
}

/** The home column of `color`, squares 1–6. */
export const homeCells = (color: number) =>
  Array.from({ length: HOME }, (_, i) => turnCell({ x: i + 1, y: 7 }, color));

/** A colour's start square on the track. */
export const startCell = (color: number) => LOOP[color * 13] as Cell;

/** The board's top face above the table, half its width with the frame, and the drum's height. */
export const TOP = 0.5;
export const FRAME = GRID / 2 + 0.8;
export const DRUM_TOP = 0.7;

/** Quarter turns that bring `viewer`'s yard to the near left. */
export const turnsFor = (viewer: number) => (3 - viewer + 4) % 4;

/** A cell in the world (x right, z towards the viewer), for a board turned for `viewer`. */
export function spotOf(cell: Cell, viewer: number) {
  const c = turnCell(cell, turnsFor(viewer));
  return { x: c.x + 0.5 - GRID / 2, z: c.y + 0.5 - GRID / 2 };
}

/** The room a player's plaque takes in a corner, and the edge left free round everything (px). */
export const PLATE = { w: 150, h: 56 };
export const EDGE = 10;
/** The Hub's button in the top right corner. */
export const HUB = 56;
/** The room under the drum for the button that rolls. */
const BUTTON = 26;

export interface Lens {
  tall: boolean;
  /** The middle of the drum's face. */
  drum: { x: number; z: number };
  pitch: number;
  fov: number;
  distance: number;
  /** How far the picture is moved from the window's middle (px, down positive). */
  shift: { x: number; y: number };
}

/** The camera of a lens, for a window of `w` × `h`, before its shift. */
export function cameraOf(lens: Lens, w: number, h: number, camera = new PerspectiveCamera()) {
  camera.fov = lens.fov;
  camera.aspect = w / h;
  camera.near = lens.distance * 0.3;
  camera.far = lens.distance * 3;
  camera.position.set(0, Math.sin(lens.pitch), Math.cos(lens.pitch)).multiplyScalar(lens.distance);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  return camera;
}

/** Points that must stay in a part of the window: left, top, right and bottom. */
interface Bound {
  at: Vector3;
  box: readonly [number, number, number, number];
}

function boundsOf(tall: boolean, drum: Lens['drum'], w: number, h: number): Bound[] {
  const out: Bound[] = [];
  const row = PLATE.h + EDGE + 4;
  const side = PLATE.w + EDGE;
  const board = tall ? ([4, row, w - 4, h - row] as const) : ([side, 4, w - EDGE, h - 6] as const);
  for (const x of [-FRAME, FRAME])
    for (const z of [-FRAME, FRAME]) out.push({ at: new Vector3(x, TOP, z), box: board });
  for (const x of [-FRAME, FRAME])
    out.push({ at: new Vector3(x * 0.8, TOP + 1.05, 0.5 - GRID / 2), box: board });
  const dish = tall
    ? ([4, row, w - 4, h - Math.max(BUTTON, w < 480 ? BUTTON : row)] as const)
    : ([side, HUB, w - EDGE, h - BUTTON - 4] as const);
  for (const [dx, dz] of [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ] as const)
    out.push({
      at: new Vector3(drum.x + dx * (DRUM_R + 0.2), DRUM_TOP, drum.z + dz * (DRUM_R + 0.2)),
      box: dish,
    });
  return out;
}

/** Where the drum stands and the closest view of it all that leaves the plaques free. */
export function lensFor(w: number, h: number): Lens {
  const tall = h > w * 1.05;
  const off = FRAME + DRUM_R + 0.55;
  const lens: Lens = {
    tall,
    drum: tall ? { x: 0, z: off + 0.1 } : { x: off + 0.35, z: 0.9 },
    pitch: ((tall ? 62 : 55) * Math.PI) / 180,
    fov: tall ? 34 : 27,
    distance: 0,
    shift: { x: 0, y: 0 },
  };
  const camera = new PerspectiveCamera();
  const bounds = boundsOf(tall, lens.drum, w, h);
  const p = new Vector3();
  /** The room left to move the picture in at this distance: negative when it does not fit. */
  const roomAt = (distance: number) => {
    cameraOf({ ...lens, distance }, w, h, camera);
    const [x, y] = [
      [-Infinity, Infinity],
      [-Infinity, Infinity],
    ] as [[number, number], [number, number]];
    for (const { at, box } of bounds) {
      p.copy(at).project(camera);
      const [px, py] = [((p.x + 1) / 2) * w, ((1 - p.y) / 2) * h];
      x[0] = Math.max(x[0], box[0] - px);
      x[1] = Math.min(x[1], box[2] - px);
      y[0] = Math.max(y[0], box[1] - py);
      y[1] = Math.min(y[1], box[3] - py);
    }
    return { x, y, ok: x[0] <= x[1] && y[0] <= y[1] };
  };
  let [near, far] = [12, 400];
  for (let i = 0; i < 40; i++) {
    const middle = (near + far) / 2;
    if (roomAt(middle).ok) far = middle;
    else near = middle;
  }
  const { x, y } = roomAt(far);
  return { ...lens, distance: far, shift: { x: (x[0] + x[1]) / 2, y: (y[0] + y[1]) / 2 } };
}

const SPLASH_AT = { x: 3.4, z: 0.4 };

/** The key art's: close over the right arm, with `SPLASH_AT` where the Hub keeps its art in sight. */
export function splashLens(w: number, h: number): Lens {
  const lens = { ...lensFor(w, h), pitch: 0.62, distance: 19, shift: { x: 0, y: 0 } };
  const at = screenOf(new Vector3(SPLASH_AT.x, 0, SPLASH_AT.z), lens, w, h);
  return { ...lens, shift: { x: w * 0.68 - at.x, y: h * 0.56 - at.y } };
}

/** A point of the world on the screen (px). */
export function screenOf(at: Vector3, lens: Lens, w: number, h: number) {
  const p = at.clone().project(cameraOf(lens, w, h));
  return { x: ((p.x + 1) / 2) * w + lens.shift.x, y: ((1 - p.y) / 2) * h + lens.shift.y };
}
