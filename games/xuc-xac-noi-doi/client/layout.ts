/**
 * Where everything goes in a window, in px: the other players' plates with their bowls under them,
 * the claim in the middle, and at the bottom the viewer's plate, dice and the panel they claim with.
 * Nothing may cover anything else, nor the Hub's corner.
 */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Spot {
  /** The middle of the dice's row, and of the bowl over them. */
  x: number;
  y: number;
  /** A die's width. */
  die: number;
  plate: Box;
  /** All the seat covers. */
  box: Box;
}

export interface TableLayout {
  /** How large everything is drawn: 1 on a phone. */
  scale: number;
  tall: boolean;
  /** The viewer's, then the others round the table to their left. */
  spots: Spot[];
  claim: Box;
  panel: Box;
}

/** A die in a row takes this many die widths. */
export const PITCH = 1.16;
/** A bowl's radius in die widths: five dice fit under it. */
export const BOWL = 1.78;
export const MOST_DICE = 5;

const BLOCK = { w: 126, h: 114 };
const PLATE = { w: 126, h: 40 };
const PANEL = { w: 304, h: 112 };
const CLAIM = { w: 280, h: 132 };
const SMALL_DIE = 21;
const DIE = 43;

export function layoutTable(
  w: number,
  h: number,
  corner: { width: number; height: number },
  seats: number,
): TableLayout {
  const tall = w / h < 1;
  const scale = tall
    ? Math.min(2, Math.max(0.82, Math.min(w / 400, h / 780)))
    : Math.min(2.4, Math.max(0.82, Math.min(w / 844, h / 390)));
  const edge = 10 * scale;
  const block = { w: BLOCK.w * scale, h: BLOCK.h * scale };
  const plate = { w: PLATE.w * scale, h: PLATE.h * scale };
  const panel = { w: Math.min(PANEL.w * scale, w - 2 * edge), h: PANEL.h * scale };

  const panelBox: Box = {
    x: tall ? (w - panel.w) / 2 : w - edge - panel.w,
    y: h - edge - panel.h,
    ...panel,
  };
  const mine = tall
    ? { bottom: panelBox.y - 14 * scale, right: w - edge }
    : { bottom: h - edge, right: panelBox.x - 12 * scale };
  const plateBox: Box = { x: edge, y: mine.bottom - plate.h, ...plate };
  const free = mine.right - (plateBox.x + plateBox.w + 12 * scale);
  const die = Math.min(DIE * scale, free / (MOST_DICE * PITCH));
  const own: Spot = {
    x: mine.right - free / 2,
    y: mine.bottom - (tall ? 30 : 46) * scale,
    die,
    plate: plateBox,
    box: { x: mine.right - free, y: mine.bottom - 78 * scale, w: free, h: 78 * scale },
  };
  const field = { top: 8 * scale, bottom: tall ? own.box.y - 8 * scale : panelBox.y - 8 * scale };

  const count = seats - 1;
  const middles: [number, number][] = [];
  const hub = { w: corner.width + 8 * scale, h: corner.height + 8 };
  const half = block.w / 2;
  if (tall) {
    const top = Math.max(field.top, hub.h) + block.h / 2;
    const second = top + block.h + 20 * scale;
    const [left, middle, right] = [edge + half, w / 2, w - edge - half];
    const places: [number, number][][] = [
      [[middle, top]],
      [
        [left, top],
        [right, top],
      ],
      [
        [left, top],
        [middle, top],
        [right, top],
      ],
      [
        [left, second],
        [left, top],
        [right, top],
        [right, second],
      ],
      [
        [left, second],
        [left, top],
        [middle, top],
        [right, top],
        [right, second],
      ],
    ];
    middles.push(...(places[count - 1] ?? []));
  } else {
    const top = field.top + block.h / 2;
    const far = Math.max(1, count > 2 ? count - 2 : count);
    const even = hub.w + half;
    const roomy = far === 1 || (w - 2 * even) / (far - 1) >= block.w + 10 * scale;
    const from = roomy ? even : edge + half;
    const to = w - even;
    const row = Array.from({ length: far }, (_, i): [number, number] => [
      far === 1 ? w / 2 : from + ((to - from) * i) / (far - 1),
      top,
    ]);
    const low = field.bottom - block.h / 2 - (h > 500 ? (field.bottom - field.top) * 0.16 : 0);
    if (count > 2) middles.push([edge + half, low], ...row, [w - edge - half, low]);
    else if (count === 2)
      middles.push([edge + half, (top + low) / 2 + 8], [w - edge - half, (top + low) / 2 + 8]);
    else middles.push(...row);
  }
  const spots = middles.map(([x, y]): Spot => {
    const box = { x: x - half, y: y - block.h / 2, ...block };
    return {
      x,
      y: box.y + plate.h + 44 * scale,
      die: SMALL_DIE * scale,
      plate: { x: box.x, y: box.y, ...plate },
      box,
    };
  });

  const above = Math.max(
    tall ? hub.h : field.top,
    ...spots
      .filter((s) => tall || Math.abs(s.x - w / 2) < (CLAIM.w * scale + block.w) / 2)
      .map((s) => s.box.y + s.box.h),
  );
  const claim: Box = {
    x: w / 2 - (CLAIM.w * scale) / 2,
    y: Math.max(above, (above + field.bottom - CLAIM.h * scale) / 2),
    w: CLAIM.w * scale,
    h: CLAIM.h * scale,
  };
  return { scale, tall, spots: [own, ...spots], claim, panel: panelBox };
}

/** Where die `i` of `n` lies in a row, in die widths from its middle. */
export const inRow = (i: number, n: number) => (i - (n - 1) / 2) * PITCH;

/** Where die `i` of `n` lies under the bowl, in die widths from its middle. */
export function inBowl(i: number, n: number) {
  if (n === 1) return { x: 0, z: 0 };
  const angle = (i / n) * Math.PI * 2 + 0.5;
  const r = n > 3 ? 1 : 0.72;
  return { x: Math.cos(angle) * r, z: Math.sin(angle) * r };
}
