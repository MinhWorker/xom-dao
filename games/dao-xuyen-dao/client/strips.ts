/**
 * The ground, a picture for each row, painted again only when something in or next to the row
 * changes. A cell is `cell` device pixels, a whole number, so rows and columns meet without seams.
 */
import { K } from '../server/game/content.js';
import { layerAt } from '../server/game/economy.js';
import { WIDTH } from '../server/game/tuning.js';
import { INK, type Sky, STRATA, strataOf } from './looks.js';
import {
  alpha,
  blend,
  box,
  type Ctx,
  canvas,
  dice,
  fill,
  hash,
  lump,
  oval,
  placed,
  poly,
  stroke,
} from './paint.js';
import { thing } from './things.js';
import { isOpen, SIDE } from './world.js';

/** The ground's print repeats after this many cells. */
const TILE = 4;
const ROUND = 0.3;
const FILLET = 0.24;
const EDGE = 0.075;

type Print = (
  ctx: Ctx,
  look: { base: string; light: string; dark: string },
  roll: () => number,
) => void;

/** Draws a shape at every place where it shows in a tile that repeats. */
function wrapped(ctx: Ctx, x: number, y: number, draw: () => void) {
  for (const dx of [-TILE, 0, TILE])
    for (const dy of [-TILE, 0, TILE]) {
      if (x + dx < -1 || x + dx > TILE + 1 || y + dy < -1 || y + dy > TILE + 1) continue;
      placed(ctx, x + dx, y + dy, 0, 1, draw);
    }
}

function scatter(
  ctx: Ctx,
  n: number,
  roll: () => number,
  draw: (roll: () => number) => () => void,
) {
  for (let i = 0; i < n; i++) {
    const x = roll() * TILE;
    const y = roll() * TILE;
    const one = draw(roll);
    wrapped(ctx, x, y, one);
  }
}

const dash = (ctx: Ctx, length: number, turn: number, colour: string, width: number) => () => {
  poly(
    ctx,
    [
      [(-length / 2) * Math.cos(turn), (-length / 2) * Math.sin(turn)],
      [(length / 2) * Math.cos(turn), (length / 2) * Math.sin(turn)],
    ],
    false,
  );
  stroke(ctx, colour, width);
};

/** The marks a geologist's plate gives each kind of ground. */
const PRINTS: readonly Print[] = [
  (ctx, { light, dark }, roll) => {
    scatter(ctx, 16, roll, (r) => {
      const [rx, ry, tone] = [0.16 + r() * 0.22, 0.08 + r() * 0.1, r()];
      return () => {
        oval(ctx, 0, 0, rx, ry);
        fill(ctx, tone < 0.5 ? alpha(dark, 0.55) : alpha(light, 0.5));
      };
    });
    scatter(ctx, 26, roll, (r) => dash(ctx, 0.1 + r() * 0.12, (r() - 0.5) * 0.7, dark, 0.045));
    scatter(ctx, 12, roll, (r) => {
      const size = 0.04 + r() * 0.05;
      return () => {
        oval(ctx, 0, 0, size * 1.3, size);
        fill(ctx, light);
      };
    });
  },
  (ctx, { light, dark }, roll) => {
    for (let row = 0; row < TILE * 2; row++) {
      ctx.beginPath();
      for (let x = -0.2; x <= TILE + 0.2; x += 0.1)
        ctx.lineTo(x, row / 2 + 0.25 + Math.sin(((x + row * 0.7) * Math.PI * 2) / 2) * 0.06);
      stroke(ctx, alpha(row % 2 ? light : dark, 0.6), 0.05);
    }
    scatter(ctx, 90, roll, (r) => {
      const [size, tone] = [0.018 + r() * 0.022, r()];
      return () => {
        oval(ctx, 0, 0, size);
        fill(ctx, tone < 0.6 ? dark : light);
      };
    });
  },
  (ctx, { light, dark }, roll) => {
    for (let row = 0; row < TILE * 2; row++) {
      const y = row / 2;
      for (let i = 0; i < TILE; i++) {
        const x = i + (row % 2) * 0.5;
        const tone = roll();
        wrapped(ctx, x, y, () => {
          box(ctx, 0.04, 0.04, 0.92, 0.42, 0.04);
          fill(
            ctx,
            tone < 0.35 ? alpha(light, 0.6) : tone < 0.6 ? alpha(dark, 0.25) : alpha(light, 0.2),
          );
        });
      }
    }
    scatter(ctx, 10, roll, (r) => dash(ctx, 0.16 + r() * 0.2, r() * 3, alpha(dark, 0.8), 0.035));
  },
  (ctx, { light, dark }, roll) => {
    for (let row = 0; row < TILE * 3; row++)
      for (let x = roll() * 0.5; x < TILE; ) {
        const long = 0.25 + roll() * 0.55;
        const tone = roll();
        wrapped(
          ctx,
          x + long / 2,
          row / 3 + 0.16,
          dash(ctx, long, 0, tone < 0.7 ? dark : light, tone < 0.7 ? 0.09 : 0.035),
        );
        x += long + 0.16 + roll() * 0.2;
      }
  },
  (ctx, { light, dark }, roll) => {
    scatter(ctx, 12, roll, (r) => {
      const [turn, size, seed] = [r() * 6, 0.1 + r() * 0.14, Math.floor(r() * 99)];
      return () =>
        placed(ctx, 0, 0, turn, 1, () => {
          lump(ctx, size, 4, seed, 0.25);
          fill(ctx, light);
          poly(
            ctx,
            [
              [-size * 0.7, 0],
              [size * 0.7, 0],
            ],
            false,
          );
          stroke(ctx, dark, 0.03);
        });
    });
    scatter(ctx, 30, roll, (r) => dash(ctx, 0.08 + r() * 0.2, 0, alpha(dark, 0.85), 0.05));
  },
  (ctx, { light, dark }, roll) => {
    scatter(ctx, 26, roll, (r) => {
      const [turn, size, tone] = [r() * 6, 0.18 + r() * 0.3, r()];
      return () =>
        placed(ctx, 0, 0, turn, 1, () => {
          poly(ctx, [
            [-size, size * 0.5],
            [size * 0.8, size * 0.35],
            [0, -size * 0.7],
          ]);
          fill(ctx, tone < 0.5 ? alpha(dark, 0.5) : alpha(light, 0.32));
        });
    });
  },
  (ctx, { light, dark }, roll) => {
    scatter(ctx, 13, roll, (r) => {
      const [size, seed] = [0.22 + r() * 0.2, Math.floor(r() * 99)];
      return () => {
        lump(ctx, size, 6, seed, 0.2);
        fill(ctx, alpha(dark, 0.7));
      };
    });
    scatter(ctx, 9, roll, (r) => {
      const [a, b, c] = [r() - 0.5, r() - 0.5, r() * 6];
      return () =>
        placed(ctx, 0, 0, c, 1, () => {
          poly(
            ctx,
            [
              [-0.35, a * 0.3],
              [-0.08, b * 0.3],
              [0.1, -a * 0.4],
              [0.36, b * 0.2],
            ],
            false,
          );
          stroke(ctx, light, 0.09);
          stroke(ctx, '#ff8a2b', 0.035);
        });
    });
  },
  (ctx, { light, dark }, roll) => {
    for (let row = 0; row < TILE * 2; row++) {
      ctx.beginPath();
      for (let x = -0.2; x <= TILE + 0.2; x += 0.1)
        ctx.lineTo(x, row / 2 + 0.25 + Math.sin(((x + row * 0.9) * Math.PI * 2) / 2) * 0.13);
      stroke(ctx, row % 2 ? light : dark, 0.1);
    }
    scatter(ctx, 10, roll, (r) => {
      const size = 0.03 + r() * 0.05;
      return () => {
        oval(ctx, 0, 0, size);
        fill(ctx, '#ffe27a');
      };
    });
  },
];

interface Strip {
  row: number;
  key: string;
  el: HTMLCanvasElement;
  ctx: Ctx;
}

export class Strips {
  private front: HTMLCanvasElement[] = [];
  private back: HTMLCanvasElement[] = [];
  private strips = new Map<number, Strip>();
  private spare: Strip[] = [];
  private cell = 0;
  /** Columns painted on either side of the world. */
  side = 0;

  resize(cell: number, side: number) {
    if (cell === this.cell && side === this.side) return;
    this.cell = cell;
    this.side = side;
    this.strips.clear();
    this.spare = [];
    this.front = STRATA.map((look, i) => this.tile(look.base, look, i));
    this.back = STRATA.map((look, i) =>
      this.tile(
        look.back,
        { base: look.back, light: blend(look.back, look.base, 0.25), dark: look.backDark },
        i,
      ),
    );
  }

  private tile(base: string, look: { base: string; light: string; dark: string }, i: number) {
    const [el, ctx] = canvas(this.cell * TILE, this.cell * TILE);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, el.width, el.height);
    ctx.scale(this.cell, this.cell);
    PRINTS[i]?.(ctx, look, dice(i * 101 + 7));
    return el;
  }

  /** Forgets every row: the island's grass has another colour. */
  clear() {
    for (const strip of this.strips.values()) strip.key = '';
  }

  /** The picture of a row, whose first column is `-side`. `kind` tells what is where. */
  row(row: number, kind: (x: number, row: number) => number, sky: Sky): HTMLCanvasElement {
    let key = '';
    for (let y = row - 1; y <= row + 1; y++)
      for (let x = 0; x < WIDTH; x++) key += String.fromCharCode(48 + kind(x, y));
    let strip = this.strips.get(row);
    if (strip?.key === key) return strip.el;
    if (!strip) {
      strip = this.spare.pop();
      if (!strip) {
        const [el, ctx] = canvas(this.cell * (WIDTH + this.side * 2), this.cell);
        strip = { row, key, el, ctx };
      }
      this.strips.set(row, strip);
    }
    strip.key = key;
    strip.row = row;
    this.paint(strip.ctx, row, kind, sky);
    return strip.el;
  }

  /** Keeps only the rows from `first` to `last`. */
  keep(first: number, last: number) {
    for (const [row, strip] of this.strips)
      if (row < first || row > last) {
        this.strips.delete(row);
        this.spare.push(strip);
      }
  }

  private paint(ctx: Ctx, row: number, kind: (x: number, row: number) => number, sky: Sky) {
    const { cell, side } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const layer = layerAt(row);
    const look = strataOf(layer);
    const put = (tiles: HTMLCanvasElement[], which: number, x: number) => {
      const tile = tiles[which];
      if (!tile) return;
      const sx = (((x % TILE) + TILE) % TILE) * cell;
      const sy = (((row % TILE) + TILE) % TILE) * cell;
      ctx.drawImage(tile, sx, sy, cell, cell, (x + side) * cell, 0, cell, cell);
    };
    for (let x = -side; x < WIDTH + side; x++) {
      const what = kind(x, row);
      const left = (x + side) * cell;
      if (what === SIDE) {
        put(this.front, layer, x);
        continue;
      }
      if (isOpen(what)) {
        put(this.back, layer, x);
        ctx.save();
        ctx.translate(left, 0);
        ctx.scale(cell, cell);
        this.hollow(ctx, x, row, what, kind, look);
        ctx.restore();
        continue;
      }
      const open = SIDES.map(([dx, dy]) => isOpen(kind(x + dx, row + dy)));
      const bare = open.some(Boolean);
      if (bare) put(this.back, layer, x);
      ctx.save();
      ctx.translate(left, 0);
      ctx.scale(cell, cell);
      if (bare) {
        rounded(ctx, open);
        ctx.clip();
      }
      ctx.save();
      ctx.scale(1 / cell, 1 / cell);
      ctx.translate(-left, 0);
      put(this.front, what === K.sand ? 1 : layer, x);
      ctx.restore();
      this.ground(ctx, what, x, row, look, layer, kind);
      if (open[0]) {
        const inset = (dx: number, side: number) =>
          open[side] || isOpen(kind(x + dx, row - 1)) ? 0 : FILLET;
        const [l, r] = [inset(-1, 3), inset(1, 1)];
        ctx.fillStyle = alpha(look.light, 0.75);
        ctx.fillRect(l, 0, 1 - l - r, 0.16);
      }
      if (open[2]) {
        ctx.fillStyle = alpha(INK, 0.28);
        ctx.fillRect(0, 0.82, 1, 0.2);
      }
      placed(ctx, 0.5, 0.5, 0, 0.98, () => thing(ctx, what, layer, x * 31 + row * 17));
      ctx.restore();
      if (!bare) continue;
      ctx.save();
      ctx.translate(left, 0);
      ctx.scale(cell, cell);
      outline(ctx, open, (dx, dy) => isOpen(kind(x + dx, row + dy)));
      if (row === 0 && open[0]) grass(ctx, x, sky);
      ctx.restore();
    }
    this.edges(ctx, row, sky);
  }

  /** What tells one solid ground from another. */
  private ground(
    ctx: Ctx,
    what: number,
    x: number,
    row: number,
    look: { base: string; light: string; dark: string },
    layer: number,
    kind: (x: number, row: number) => number,
  ) {
    if (what === K.sand && layer !== 1) {
      ctx.beginPath();
      for (const [dx, dy] of SIDES) {
        const beside = kind(x + dx, row + dy);
        if (beside === K.sand || isOpen(beside)) continue;
        const [mx, my] = [0.5 + dx * 0.5, 0.5 + dy * 0.5];
        ctx.moveTo(mx - dy * 0.5, my - dx * 0.5);
        ctx.lineTo(mx + dy * 0.5, my + dx * 0.5);
      }
      stroke(ctx, alpha(INK, 0.55), 0.09);
    }
    if (what === K.brick) {
      ctx.fillStyle = '#e8a070';
      ctx.fillRect(0, 0, 1, 1);
      for (let i = 0; i < 3; i++)
        for (let j = -1; j < 2; j++) {
          const bx = j * 0.6 + (i % 2) * 0.3 + (x % 2) * 0.1;
          box(ctx, bx + 0.02, i / 3 + 0.02, 0.55, 0.29, 0.03);
          fill(ctx, hash(x * 3 + j, row * 3 + i) < 0.5 ? '#b5452f' : '#cf5c3c', 0.035, '#6a2323');
        }
    } else if (what === K.seam || what === K.weak) {
      const next = strataOf(layer + 1);
      ctx.fillStyle = blend('#6d6673', look.dark, 0.35);
      ctx.fillRect(0, 0, 1, 1);
      ctx.fillStyle = blend('#8f8896', look.light, 0.3);
      ctx.fillRect(0, 0.12, 1, 0.22);
      ctx.fillStyle = blend('#4d4656', next.dark, 0.3);
      ctx.fillRect(0, 0.62, 1, 0.38);
      for (let i = 0; i < 2; i++) {
        const cx = hash(x, row, i) * 0.8;
        poly(
          ctx,
          [
            [cx, 0.12],
            [cx + 0.12, 0.34],
            [cx + 0.05, 0.62],
          ],
          false,
        );
        stroke(ctx, alpha(INK, 0.5), 0.035);
      }
      if (what === K.weak) {
        poly(
          ctx,
          [
            [0.5, 0],
            [0.38, 0.3],
            [0.62, 0.5],
            [0.42, 0.72],
            [0.55, 1],
          ],
          false,
        );
        stroke(ctx, INK, 0.17);
        stroke(ctx, look.light, 0.07);
        poly(
          ctx,
          [
            [0.38, 0.3],
            [0.12, 0.44],
          ],
          false,
        );
        stroke(ctx, INK, 0.08);
        poly(
          ctx,
          [
            [0.62, 0.5],
            [0.9, 0.38],
          ],
          false,
        );
        stroke(ctx, INK, 0.08);
      }
    } else if (what === K.cyan || what === K.pink || what === K.lime) {
      // Crystals of a colour that touch go together: a shared bed shows it.
      const bed = what === K.cyan ? '#1f7f9a' : what === K.pink ? '#8f3f86' : '#6f8f3a';
      ctx.fillStyle = alpha(bed, 0.75);
      const [l, r, u, d] = [
        kind(x - 1, row) === what,
        kind(x + 1, row) === what,
        kind(x, row - 1) === what,
        kind(x, row + 1) === what,
      ];
      ctx.fillRect(
        l ? 0 : 0.08,
        u ? 0 : 0.08,
        1 - (l ? 0 : 0.08) - (r ? 0 : 0.08),
        1 - (u ? 0 : 0.08) - (d ? 0 : 0.08),
      );
    }
  }

  /** The tunnel's wall, with the shade and the soft corners of the ground around it. */
  private hollow(
    ctx: Ctx,
    x: number,
    row: number,
    what: number,
    kind: (x: number, row: number) => number,
    look: { base: string; dark: string },
  ) {
    const solid = (dx: number, dy: number) => !isOpen(kind(x + dx, row + dy));
    if (what === K.lava) {
      const top = !solid(0, -1) && kind(x, row - 1) !== K.lava;
      ctx.fillStyle = '#ff6a1c';
      ctx.fillRect(0, top ? 0.14 : 0, 1, 1);
      for (let i = 0; i < 3; i++) {
        oval(ctx, hash(x, row, i) * 0.9, 0.3 + hash(x, row, i + 9) * 0.6, 0.2, 0.08);
        fill(ctx, i % 2 ? '#ffb02e' : '#e8431a');
      }
      if (top) {
        ctx.beginPath();
        for (let i = 0; i <= 10; i++)
          ctx.lineTo(i / 10, 0.16 + Math.sin((i / 10) * Math.PI * 4) * 0.035);
        stroke(ctx, '#ffe27a', 0.09);
      }
    } else if (solid(0, -1) && row > 0) {
      const shade = ctx.createLinearGradient(0, 0, 0, 0.5);
      shade.addColorStop(0, alpha(INK, 0.5));
      shade.addColorStop(1, alpha(INK, 0));
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, 1, 0.5);
    }
    for (const [sx, sy] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      if (!solid(sx, 0) || !solid(0, sy)) continue;
      ctx.save();
      ctx.translate(sx < 0 ? 0 : 1, sy < 0 ? 0 : 1);
      ctx.scale(-sx, -sy);
      ctx.beginPath();
      ctx.moveTo(-0.01, -0.01);
      ctx.lineTo(FILLET, -0.01);
      ctx.quadraticCurveTo(0, 0, -0.01, FILLET);
      ctx.closePath();
      fill(ctx, sy < 0 ? look.dark : look.base);
      ctx.beginPath();
      ctx.moveTo(FILLET, 0);
      ctx.quadraticCurveTo(0, 0, 0, FILLET);
      stroke(ctx, INK, EDGE);
      ctx.restore();
    }
  }

  /** The hard sides of the island, and near the surface the sea around it. */
  private edges(ctx: Ctx, row: number, sky: Sky) {
    const { cell, side } = this;
    ctx.save();
    ctx.scale(cell, cell);
    ctx.translate(side, 0);
    for (const s of [-1, 1]) {
      ctx.save();
      if (s > 0) {
        ctx.translate(WIDTH, 0);
        ctx.scale(-1, 1);
      }
      ctx.fillStyle = alpha(INK, 0.3);
      ctx.fillRect(-side, 0, side, 1);
      ctx.beginPath();
      for (let i = 0; i <= 8; i++)
        ctx.lineTo(-0.05 + Math.sin((row + i / 8) * Math.PI * 2) * 0.035 - 0.03, i / 8);
      stroke(ctx, INK, 0.12);
      if (row < SEA_FLOOR) {
        const [from, to] = [shore(row), shore(row + 1)];
        poly(ctx, [
          [from, -0.02],
          [to, 1.02],
          [-side - 1, 1.02],
          [-side - 1, -0.02],
        ]);
        const water = ctx.createLinearGradient(0, 0, 0, 1);
        water.addColorStop(0, blend(sky.sea, sky.seaDark, row / SEA_FLOOR));
        water.addColorStop(1, blend(sky.sea, sky.seaDark, (row + 1) / SEA_FLOOR));
        ctx.fillStyle = water;
        ctx.fill();
        poly(
          ctx,
          [
            [from, -0.02],
            [to, 1.02],
          ],
          false,
        );
        stroke(ctx, INK, 0.1);
        if (row === SEA_FLOOR - 1) {
          poly(
            ctx,
            [
              [to, 0.97],
              [-side - 1, 0.97],
            ],
            false,
          );
          stroke(ctx, INK, 0.1);
        }
      }
      if (row === 0) {
        ctx.fillStyle = sky.grass;
        ctx.fillRect(shore(0), 0, -shore(0), 0.2);
        poly(
          ctx,
          [
            [shore(0), 0.03],
            [0, 0.03],
          ],
          false,
        );
        stroke(ctx, INK, EDGE);
      }
      ctx.restore();
    }
    ctx.restore();
  }
}

const SEA_FLOOR = 8;
/** Where the land ends on the left at a row, mirrored on the right. */
export const shore = (row: number) => -2.6 - row * 0.7 - Math.sin(row * 1.7) * 0.35;

/** Up, right, down, left. */
const SIDES = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;
/** The corners after each side, going round clockwise. */
const CORNERS = [
  [1, 0],
  [1, 1],
  [0, 1],
  [0, 0],
] as const;

function rounded(ctx: Ctx, open: boolean[]) {
  const round = CORNERS.map((_, i) => (open[i] && open[(i + 1) % 4] ? ROUND : 0));
  // `roundRect` takes top left first; the corner after `up` is the top right one.
  box(ctx, 0, 0, 1, 1);
  ctx.beginPath();
  ctx.roundRect(-0.004, -0.004, 1.008, 1.008, [
    round[3] ?? 0,
    round[0] ?? 0,
    round[1] ?? 0,
    round[2] ?? 0,
  ]);
}

/** The ink line where the ground ends, short of the corners that the hollow next to it fills. */
function outline(ctx: Ctx, open: boolean[], isOpenAt: (dx: number, dy: number) => boolean) {
  const inset = EDGE / 2;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    if (!open[i]) continue;
    const [sx, sy] = SIDES[i] ?? [0, 0];
    // The way along the side, clockwise.
    const [ax, ay] = [-sy, sx];
    const end = (forward: number) => {
      const next = (i + (forward > 0 ? 1 : 3)) % 4;
      if (open[next]) return ROUND;
      const diagonal = isOpenAt(sx + ax * forward, sy + ay * forward);
      return diagonal ? 0 : FILLET;
    };
    const [mx, my] = [0.5 + sx * (0.5 - inset), 0.5 + sy * (0.5 - inset)];
    const from = 0.5 - end(-1);
    const to = 0.5 - end(1);
    ctx.moveTo(mx - ax * from, my - ay * from);
    ctx.lineTo(mx + ax * to, my + ay * to);
    if (open[(i + 1) % 4]) {
      const [nx, ny] = SIDES[(i + 1) % 4] ?? [0, 0];
      ctx.quadraticCurveTo(
        0.5 + (sx + nx) * (0.5 - inset),
        0.5 + (sy + ny) * (0.5 - inset),
        0.5 + nx * (0.5 - inset) + sx * (0.5 - ROUND),
        0.5 + ny * (0.5 - inset) + sy * (0.5 - ROUND),
      );
    }
  }
  stroke(ctx, INK, EDGE);
}

function grass(ctx: Ctx, x: number, sky: Sky) {
  ctx.fillStyle = sky.grass;
  ctx.fillRect(0, 0.02, 1, 0.16);
  for (let i = 0; i < 5; i++) {
    const gx = (i + 0.5) / 5;
    const long = 0.12 + hash(x, i, 21) * 0.16;
    poly(ctx, [
      [gx - 0.11, 0.14],
      [gx + 0.11, 0.14],
      [gx, 0.14 + long],
    ]);
    fill(ctx, i % 2 ? sky.grass : sky.grassDark);
  }
  poly(
    ctx,
    [
      [0, 0.03],
      [1, 0.03],
    ],
    false,
  );
  stroke(ctx, INK, EDGE);
}
