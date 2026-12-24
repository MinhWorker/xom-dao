/** Where the camera looks, and where arrows stand at the edge of the window. */
import { hubCorner } from '@xomdao/bridge';

export interface Camera {
  /** The place of the map in the middle of the window. */
  x: number;
  y: number;
  /** CSS px for a unit of the map, and the window's size. */
  scale: number;
  w: number;
  h: number;
}

/** So that `sight` units fit across the window's shorter way, a little more on a long one. */
export const scaleFor = (w: number, h: number, sight: number): number =>
  Math.sqrt(Math.min(w, h) * Math.sqrt(w * h)) / (sight * 1.12);

/** Follows the boat, a little ahead of it. */
export function cameraFor(
  camera: Camera,
  x: number,
  y: number,
  { vx, vy }: { vx: number; vy: number },
  sight: number,
  dt: number,
): Camera {
  const { w, h } = camera;
  const ease = 1 - Math.exp(-dt * 5);
  return {
    ...{ w, h, scale: scaleFor(w, h, sight) },
    x: camera.x + (x + vx * 0.34 - camera.x) * ease,
    y: camera.y + (y + vy * 0.3 - camera.y) * ease,
  };
}

const EDGE = 44;
/** Where an arrow to a point outside the window stands, out of the Hub's corner; null if the point is in it. */
export function edgePoint(
  { w, h }: Pick<Camera, 'w' | 'h'>,
  x: number,
  y: number,
  corner = hubCorner(),
): { x: number; y: number; angle: number } | null {
  if (x > 0 && x < w && y > 0 && y < h) return null;
  const [cx, cy] = [w / 2, h / 2];
  const [dx, dy] = [x - cx, y - cy];
  const top = 108;
  const k = Math.min(
    dx ? (w / 2 - EDGE) / Math.abs(dx) : 9,
    dy ? (h / 2 - (dy < 0 ? top : EDGE)) / Math.abs(dy) : 9,
  );
  const spot = { x: cx + dx * k, y: cy + dy * k };
  if (spot.x > w - corner.width - EDGE / 2) spot.y = Math.max(spot.y, corner.height + EDGE / 2);
  return { ...spot, angle: Math.atan2(dy, dx) };
}
