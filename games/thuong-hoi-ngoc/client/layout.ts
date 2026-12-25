/**
 * Where everything lies, for any window. A wide one has the others on the left, the stalls in the
 * middle, the bank and the guests on the right under the Hub's buttons, and the player's own shop
 * along the bottom; a tall one stacks them.
 */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Layout {
  tall: boolean;
  /** The scale of the texts and the furniture: 1 on a phone. */
  unit: number;
  /** One for each other player. */
  panels: Box[];
  guests: Box;
  bank: Box;
  market: Box & { deck: number; card: { w: number; h: number }; gap: number };
  mine: Box;
  held: Box;
  act: Box;
}

const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

export function layoutOf(
  w: number,
  h: number,
  others: number,
  corner = { width: 156, height: 52 },
  watching = false,
): Layout {
  return w > h * 1.05 ? wide(w, h, others, corner, watching) : tall(w, h, others, corner, watching);
}

type Corner = { width: number; height: number };

function wide(w: number, h: number, others: number, corner: Corner, watching: boolean): Layout {
  const unit = clamp(Math.min(h / 390, w / 800), 0.8, 2.6);
  const pad = 8 * unit;
  const gap = 6 * unit;
  const foot = (watching ? 40 : 78) * unit;
  const high = h - 2 * pad - foot - gap;
  const right = Math.max(corner.width, 150 * unit);
  const left = Math.min(172 * unit, w * 0.23);
  const room = w - 2 * pad - left - right - 2 * gap;
  const cardH = (high - 2 * gap) / 3;
  const deck = cardH * 0.4;
  const cardW = Math.min((room - deck - 4 * gap) / 4, cardH * 1.16);
  const used = deck + 4 * (cardW + gap);
  const panelH = Math.min((high - (others - 1) * gap) / others, 118 * unit);
  const top = Math.max(pad, corner.height);
  const side = pad + high - top;
  const bankH = side * 0.46;
  const footY = pad + high + gap;
  const heldW = 178 * unit;
  const mineW = Math.min(400 * unit, (w - 2 * pad) * 0.47);
  return {
    tall: false,
    unit,
    panels: Array.from({ length: others }, (_, i) => ({
      x: pad,
      y: pad + i * (panelH + gap),
      w: left,
      h: panelH,
    })),
    market: {
      x: pad + left + gap + (room - used) / 2,
      y: pad,
      w: used,
      h: high,
      deck,
      card: { w: cardW, h: cardH },
      gap,
    },
    bank: { x: w - pad - right, y: top, w: right, h: bankH },
    guests: { x: w - pad - right, y: top + bankH + gap, w: right, h: side - bankH - gap },
    mine: { x: pad, y: footY, w: watching ? 0 : mineW, h: foot },
    held: { x: pad + mineW + gap, y: footY, w: watching ? 0 : heldW, h: foot },
    act: watching
      ? { x: pad, y: footY, w: w - 2 * pad, h: foot }
      : {
          x: pad + mineW + heldW + 2 * gap,
          y: footY,
          w: w - 2 * pad - mineW - heldW - 2 * gap,
          h: foot,
        },
  };
}

function tall(w: number, h: number, others: number, corner: Corner, watching: boolean): Layout {
  const unit = clamp(Math.min(h / 844, w / 390), 0.74, 2.2);
  const pad = 8 * unit;
  const gap = 6 * unit;
  const across = w - 2 * pad;
  let y = Math.max(corner.height, pad);
  const row = (high: number) => {
    const box = { x: pad, y, w: across, h: high };
    y += high + gap;
    return box;
  };
  /** Four shops, for someone watching, take two rows. */
  const lines = others > 3 ? 2 : 1;
  const top = row(lines * 97 * unit + (lines - 1) * gap);
  const guests = row(64 * unit);
  const below = (watching ? 40 : 68 + 84 + 6) * unit + 64 * unit + gap;
  const room = h - pad - y - below - gap;
  const cardH = Math.min((room - 2 * gap) / 3, ((across - 4 * gap) / 4) * 1.3);
  const deck = Math.min(cardH * 0.32, 34 * unit);
  const cardW = Math.min((across - deck - 4 * gap) / 4, cardH * 1.16);
  const used = deck + 4 * (cardW + gap);
  const stalls = 3 * cardH + 2 * gap;
  const market = {
    x: pad + (across - used) / 2,
    y: y + Math.max(0, (room - stalls) / 2),
    w: used,
    h: stalls,
    deck,
    card: { w: cardW, h: cardH },
    gap,
  };
  y += room + gap;
  const bank = row(64 * unit);
  const mine = watching ? { x: pad, y, w: 0, h: 0 } : row(68 * unit);
  const heldW = watching ? 0 : 178 * unit;
  const last = row((watching ? 40 : 84) * unit);
  const each = Math.ceil(others / lines);
  const panelW = (across - (each - 1) * gap) / each;
  return {
    tall: true,
    unit,
    panels: Array.from({ length: others }, (_, i) => ({
      x: pad + (i % each) * (panelW + gap),
      y: top.y + Math.floor(i / each) * (97 * unit + gap),
      w: panelW,
      h: 97 * unit,
    })),
    guests,
    market,
    bank,
    mine,
    held: { ...last, w: heldW },
    act: watching ? last : { ...last, x: pad + heldW + gap, w: across - heldW - gap },
  };
}
