/** Where everything goes for a window's shape. Sides count from the player: 0 is theirs, 1 plays next
 * (right), 2 sits across, 3 plays before (left). */
import { type BridgeCorner, hubCorner } from '@xomdao/bridge';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Layout {
  tall: boolean;
  /** How large the furniture is; 1 on a phone lying down. */
  unit: number;
  /** Everyone's painting, by side. */
  panels: [Box, Box, Box, Box];
  /** Where a side's gear stands: a column beside the painting, or a row under it. */
  gear: { box: Box; row: boolean }[];
  /** Cards that were played lie in its middle. */
  middle: Box;
  hand: Box;
  card: { w: number; h: number };
  /** The line that says what is going on, over the buttons. */
  prompt: Box;
  actions: Box;
  /** The number of cards left, and whose turn it is. */
  info: Box;
}

const GAP = 8;

export function layoutOf(w: number, h: number, corner: BridgeCorner = hubCorner()): Layout {
  return h > w * 1.05 ? tall(w, h, corner) : wide(w, h, corner);
}

function wide(w: number, h: number, corner: BridgeCorner): Layout {
  const unit = Math.min(2.1, Math.max(0.78, Math.min(w / 844, h / 390)));
  const u = (n: number) => Math.round(n * unit);
  const gap = u(GAP);
  const gear = u(25);
  const card = { w: u(74), h: u(104) };
  const mine = { w: u(122), h: u(150) };
  const theirs = { w: u(112), h: u(134) };
  const me: Box = { x: gap, y: h - gap - mine.h, ...mine };
  const top = corner.height + u(6);
  // The side panels stand in the middle of what is left over the player's own.
  const room = h - gap * 2 - mine.h - top - theirs.h;
  const y = top + Math.max(0, Math.min(room * 0.45, u(90)));
  const right: Box = { x: w - gap - theirs.w, y, ...theirs };
  const left: Box = { x: gap, y, ...theirs };
  const across = { w: u(196), h: u(100) };
  const facing: Box = { x: Math.round((w - across.w) / 2), y: u(6), ...across };
  const column = (b: Box, x: number) => ({ box: { x, y: b.y, w: gear, h: b.h }, row: false });
  const handX = me.x + me.w + gear + gap * 2;
  const hand: Box = {
    x: handX,
    y: h - card.h - u(6),
    w: w - handX - gap,
    h: card.h,
  };
  const actions: Box = { x: handX, y: hand.y - u(56), w: hand.w, h: u(42) };
  const prompt: Box = {
    x: handX,
    y: actions.y - u(27),
    w: hand.w,
    h: u(24),
  };
  if (prompt.y < right.y + right.h) prompt.w = right.x - gear - u(8) - handX;
  const midX = left.x + left.w + gear + gap * 2;
  const midY = facing.y + facing.h + u(4);
  return {
    tall: false,
    unit,
    panels: [me, right, facing, left],
    gear: [
      column(me, me.x + me.w + u(4)),
      column(right, right.x - gear - u(4)),
      column(facing, facing.x + facing.w + u(4)),
      column(left, left.x + left.w + u(4)),
    ],
    middle: { x: midX, y: midY, w: w - midX * 2, h: Math.max(u(80), prompt.y - midY - u(4)) },
    hand,
    card,
    prompt,
    actions,
    info: { x: gap, y: u(6), w: theirs.w + gear, h: u(40) },
  };
}

function tall(w: number, h: number, corner: BridgeCorner): Layout {
  const unit = Math.min(2, Math.max(0.8, Math.min(w / 390, h / 740)));
  const u = (n: number) => Math.round(n * unit);
  const gap = u(GAP);
  const gear = u(26);
  const each = Math.min(u(150), Math.floor((w - gap * 4) / 3));
  const height = Math.round(each * 1.22);
  const side = Math.round((w - each * 3 - gap * 2) / 2);
  const y = corner.height + u(6);
  const at = (i: number): Box => ({ x: side + i * (each + gap), y, w: each, h: height });
  const card = { w: u(78), h: u(109) };
  const hand: Box = { x: gap, y: h - card.h - u(12), w: w - gap * 2, h: card.h };
  const mine = { w: u(124), h: u(152) };
  const me: Box = { x: gap, y: hand.y - u(20) - mine.h, ...mine };
  const beside = me.x + me.w + gear + gap * 2;
  const actions: Box = { x: beside, y: me.y + me.h - u(46), w: w - beside - gap, h: u(44) };
  const prompt: Box = { x: beside, y: me.y, w: w - beside - gap, h: actions.y - me.y - u(6) };
  const under = (b: Box) => ({ box: { x: b.x, y: b.y + b.h + u(4), w: b.w, h: gear }, row: true });
  const top = y + height + gear + u(12);
  const panels: [Box, Box, Box, Box] = [me, at(2), at(1), at(0)];
  return {
    tall: true,
    unit,
    panels,
    gear: [
      { box: { x: me.x + me.w + u(4), y: me.y, w: gear, h: me.h }, row: false },
      under(panels[1]),
      under(panels[2]),
      under(panels[3]),
    ],
    middle: { x: gap, y: top, w: w - gap * 2, h: me.y - top - u(8) },
    hand,
    card,
    prompt,
    actions,
    info: { x: gap, y: u(6), w: w - corner.width - gap * 2, h: corner.height - u(6) },
  };
}

/** Where `n` cards of the hand begin, and how far apart they are. */
export function spread(n: number, hand: Box, card: number) {
  const step = n > 1 ? Math.min(card + 5, (hand.w - card) / (n - 1)) : 0;
  const x = hand.x + Math.max(0, (hand.w - card - step * (n - 1)) / 2);
  return { x, step };
}

export const centre = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
