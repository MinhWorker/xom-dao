/** Fits the sky of the rules into the window. */
export interface Layout {
  w: number;
  h: number;
  /** Pixels a unit, and where the sky's corner is. */
  scale: number;
  x: number;
  y: number;
  /** Where the land and the water meet. */
  shore: number;
  sky: { w: number; h: number };
}

export const isTall = (w: number, h: number) => h > w;

export function fitSky(w: number, h: number, sky: { w: number; h: number }): Layout {
  const tall = isTall(w, h);
  const top = tall ? Math.min(110, h * 0.13) : 6;
  const shore = Math.round(h - Math.min(170, Math.max(54, h * (tall ? 0.14 : 0.17))));
  const side = tall ? 2 : 10;
  const scale = Math.min((w - side * 2) / sky.w, (shore - top) / sky.h);
  return {
    w,
    h,
    scale,
    x: (w - sky.w * scale) / 2,
    y: top + (shore - top - sky.h * scale) / 2,
    shore,
    sky,
  };
}

export const toScreen = (l: Layout, x: number, y: number) => ({
  x: l.x + x * l.scale,
  y: l.y + y * l.scale,
});
export const toSky = (l: Layout, x: number, y: number) => ({
  x: Math.round((x - l.x) / l.scale),
  y: Math.round((y - l.y) / l.scale),
});
