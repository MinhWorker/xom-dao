export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Layout {
  tall: boolean;
  /** One px of the 400 × 390 stage the scene is drawn for. */
  u: number;
  stage: Box;
  cabinet: Box;
  /** The cabinet's tabs, clear of the Hub's corner. */
  tabs: Box;
  /** What is said of the thing last touched, over the drawers. */
  note: Box;
  /**
   * How wide a drawer is, and how many stand beside each other: in a row where the cabinet scrolls up
   * and down, on top of each other where it scrolls sideways, as it does under a `tall` window's stage.
   */
  lanes: number;
  tile: number;
  book: Box;
  talk: Box;
  bases: Box;
  pot: Box;
  slots: Box;
  fan: Box;
  fires: Box;
  cook: Box;
}

/** The drawers of the cabinet, the px around and between them, the narrowest one, and a drawer's height to its width. */
const DRAWERS = 26;
const AROUND = 32;
const GAP = 6;
const NARROWEST = 60;
/** The least of a `tall` cabinet's drawers. */
const LOWEST = 56;
export const DRAWER_SHAPE = 1.12;

const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

/** Places everything in a `w` × `h` window whose top right `hub` belongs to the Hub. */
export function layout(w: number, h: number, hub: { width: number; height: number }): Layout {
  const tall = h > w;
  const cw = tall ? w : clamp(w * 0.44, 290, 720);
  const ch = tall ? Math.round(clamp(h - (w / 380) * 386 - 14, h * 0.42, h * 0.48)) : h;
  const stage: Box = tall ? { x: 0, y: 0, w, h: h - ch } : { x: 0, y: 0, w: w - cw, h };
  const cabinet: Box = { x: w - cw, y: h - ch, w: cw, h: ch };
  const u = Math.min(stage.w / 380, (stage.h - (tall ? 14 : 0)) / 386, 2.1);
  const box = (x: number, y: number, bw: number, bh: number): Box => ({
    x,
    y,
    w: bw * u,
    h: bh * u,
  });
  const right = stage.w - 8 * u;
  const floor = stage.h - 8 * u;
  // The middle between the jugs and the fire.
  const cx = (64 * u + right - 96 * u) / 2;
  const top = Math.max(tall ? hub.height : 0, 48 * u) + 6 * u;
  const tabTop = tall ? 0 : 6;
  const tabsH = tall ? 44 : Math.max(44, hub.height - 6);
  const noteH = Math.round(cw < 350 ? 84 : clamp(cw * 0.178, 66, 100));
  const wide = (cols: number) => (cw - AROUND - GAP * (cols - 1)) / cols;
  const room = ch - tabTop - tabsH - noteH - AROUND;
  let lanes: number;
  let tile: number;
  if (tall) {
    lanes = Math.max(1, Math.floor((room + GAP) / (LOWEST * DRAWER_SHAPE + GAP)));
    tile = Math.min(112, ((room + GAP) / lanes - GAP) / DRAWER_SHAPE);
  } else {
    lanes = 3;
    while (
      wide(lanes + 1) >= NARROWEST &&
      Math.ceil(DRAWERS / lanes) * (wide(lanes) * DRAWER_SHAPE + GAP) > room
    )
      lanes++;
    tile = wide(lanes);
  }
  return {
    tall,
    u,
    stage,
    cabinet,
    tabs: {
      x: cabinet.x + 10,
      y: cabinet.y + tabTop,
      w: cabinet.w - 20 - (tall ? 0 : hub.width),
      h: tabsH,
    },
    note: {
      x: cabinet.x + 8,
      y: cabinet.y + tabTop + tabsH + (tall ? 0 : 6),
      w: cabinet.w - 16,
      h: noteH,
    },
    lanes,
    tile,
    book: box(8 * u, 6 * u, 132, 42),
    talk: { x: 6 * u, y: top, w: stage.w - 14 * u, h: 64 * u },
    bases: box(6 * u, floor - 254 * u, 56, 254),
    pot: box(cx - 88 * u, floor - 200 * u, 176, 200),
    slots: box(cx - 107 * u, floor - 254 * u, 214, 50),
    fan: box(cx + 50 * u, floor - 62 * u, 54, 62),
    fires: box(right - 92 * u, floor - 254 * u, 94, 188),
    cook: box(right - 94 * u, floor - 58 * u, 94, 58),
  };
}
