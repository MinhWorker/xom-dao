/**
 * Rigid bodies in two dimensions, y up, in metres and seconds: circles and convex polygons that stack, slide,
 * roll and fall asleep. Only exact arithmetic (`@xomdao/solo`'s `sin`), so every copy of a run agrees; all that
 * must outlive a step (bodies and the impulses that hold a stack up) is plain JSON in `World`.
 */
import { cos, sin } from '@xomdao/solo';

export interface Shape {
  /** Corners of a convex polygon around its centre of mass, counter-clockwise; none for a circle. */
  corners: readonly (readonly [number, number])[];
  /** The radius of a circle, or how far the corners reach. */
  radius: number;
  mass: number;
  inertia: number;
  friction: number;
  /** How much of its speed a hit gives back. */
  bounce: number;
  /** How quickly it stops turning by itself (a second). */
  drag: number;
}

export interface Body {
  id: number;
  kind: string;
  x: number;
  y: number;
  a: number;
  vx: number;
  vy: number;
  w: number;
  hp: number;
  /** Steps it has been slow for; at `SLEEPY` its whole pile may sleep. */
  slow: number;
  asleep: boolean;
}

export interface World {
  bodies: Body[];
  /** Touching pairs, flat: two ids, the number of points, then for each point its key and impulses. */
  touch: number[];
}

/** A piece of ground that never moves: a convex polygon. A `hidden` edge lies against the next piece. */
export interface Ground {
  corners: readonly (readonly [number, number])[];
  hidden: readonly boolean[];
}

/** What a step reports of each pair that pushed: `ground` when `b` is -1. */
export interface Push {
  a: number;
  b: number;
  force: number;
  x: number;
  y: number;
}

const GRAVITY = 10;
const ITERATIONS = 10;
/** Contacts hold this far before they touch, and may sink in this far. */
const MARGIN = 0.02;
const SLOP = 0.008;
const SLEEPY = 50;
const SLOW = 0.12;
const SLOW_TURN = 0.12;
const GROUND_FRICTION = 0.75;

export const POLYGON = (w: number, h: number): [number, number][] => [
  [-w / 2, -h / 2],
  [w / 2, -h / 2],
  [w / 2, h / 2],
  [-w / 2, h / 2],
];

/** The area and the inertia for one unit of mass of a polygon around its own centre. */
export function measure(corners: readonly (readonly [number, number])[]): {
  area: number;
  turn: number;
} {
  let area = 0;
  let turn = 0;
  corners.forEach(([x0, y0], i) => {
    const [x1, y1] = corners[(i + 1) % corners.length] as [number, number];
    const cross = x0 * y1 - x1 * y0;
    area += cross / 2;
    turn += (cross * (x0 * x0 + x0 * x1 + x1 * x1 + y0 * y0 + y0 * y1 + y1 * y1)) / 12;
  });
  return { area, turn: turn / area };
}

/** A body or a piece of ground as one step sees it. */
interface Solid {
  id: number;
  body: Body | null;
  shape: Shape | null;
  /** Corners and the normals of the edges after them, where they are now. */
  xs: number[];
  ys: number[];
  nx: number[];
  ny: number[];
  hidden: readonly boolean[] | null;
  x: number;
  y: number;
  radius: number;
  invMass: number;
  invTurn: number;
  vx: number;
  vy: number;
  w: number;
  /** The speed that only pushes overlapping things apart. */
  px: number;
  py: number;
  pw: number;
  friction: number;
  bounce: number;
  left: number;
  right: number;
  low: number;
  high: number;
  /** The pile it belongs to, for falling asleep together. */
  pile: number;
}

interface Point {
  key: number;
  x: number;
  y: number;
  gap: number;
  push: number;
  slide: number;
  nudge: number;
  /** Set up once a step. */
  rax: number;
  ray: number;
  rbx: number;
  rby: number;
  massN: number;
  massT: number;
  bias: number;
  target: number;
}

interface Contact {
  a: Solid;
  b: Solid;
  nx: number;
  ny: number;
  points: Point[];
  friction: number;
}

const point = (key: number, x: number, y: number, gap: number): Point => ({
  key,
  x,
  y,
  gap,
  push: 0,
  slide: 0,
  nudge: 0,
  rax: 0,
  ray: 0,
  rbx: 0,
  rby: 0,
  massN: 0,
  massT: 0,
  bias: 0,
  target: 0,
});

function solidOf(body: Body, shape: Shape): Solid {
  const solid: Solid = {
    id: body.id,
    body,
    shape,
    xs: [],
    ys: [],
    nx: [],
    ny: [],
    hidden: null,
    x: body.x,
    y: body.y,
    radius: shape.radius,
    invMass: 1 / shape.mass,
    invTurn: 1 / shape.inertia,
    vx: body.vx,
    vy: body.vy,
    w: body.w,
    px: 0,
    py: 0,
    pw: 0,
    friction: shape.friction,
    bounce: shape.bounce,
    left: body.x - shape.radius,
    right: body.x + shape.radius,
    low: body.y - shape.radius,
    high: body.y + shape.radius,
    pile: -1,
  };
  if (shape.corners.length) place(solid, shape.corners, body.x, body.y, cos(body.a), sin(body.a));
  return solid;
}

const grounds = new WeakMap<readonly Ground[], Solid[]>();

function groundSolids(ground: readonly Ground[]): Solid[] {
  const known = grounds.get(ground);
  if (known) return known;
  const made = ground.map(({ corners, hidden }): Solid => {
    const solid: Solid = {
      id: -1,
      body: null,
      shape: null,
      xs: [],
      ys: [],
      nx: [],
      ny: [],
      hidden,
      x: 0,
      y: 0,
      radius: 0,
      invMass: 0,
      invTurn: 0,
      vx: 0,
      vy: 0,
      w: 0,
      px: 0,
      py: 0,
      pw: 0,
      friction: GROUND_FRICTION,
      bounce: 0,
      left: 0,
      right: 0,
      low: 0,
      high: 0,
      pile: -1,
    };
    place(solid, corners, 0, 0, 1, 0);
    return solid;
  });
  // Each its own number, so that a body on two of them keeps both contacts apart.
  made.forEach((solid, i) => {
    solid.id = -1 - i;
  });
  grounds.set(ground, made);
  return made;
}

function place(
  solid: Solid,
  corners: readonly (readonly [number, number])[],
  x: number,
  y: number,
  c: number,
  s: number,
) {
  const n = corners.length;
  let [left, right, low, high] = [1e9, -1e9, 1e9, -1e9];
  for (let i = 0; i < n; i++) {
    const [cx, cy] = corners[i] as [number, number];
    const px = x + c * cx - s * cy;
    const py = y + s * cx + c * cy;
    solid.xs.push(px);
    solid.ys.push(py);
    left = Math.min(left, px);
    right = Math.max(right, px);
    low = Math.min(low, py);
    high = Math.max(high, py);
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const ex = (solid.xs[j] as number) - (solid.xs[i] as number);
    const ey = (solid.ys[j] as number) - (solid.ys[i] as number);
    const long = Math.sqrt(ex * ex + ey * ey);
    solid.nx.push(ey / long);
    solid.ny.push(-ex / long);
  }
  solid.left = left;
  solid.right = right;
  solid.low = low;
  solid.high = high;
}

const apart = (a: Solid, b: Solid) =>
  a.left > b.right + MARGIN ||
  b.left > a.right + MARGIN ||
  a.low > b.high + MARGIN ||
  b.low > a.high + MARGIN;

function circles(a: Solid, b: Solid): Contact | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const far = Math.sqrt(dx * dx + dy * dy);
  const gap = far - a.radius - b.radius;
  if (gap > MARGIN) return null;
  const nx = far > 1e-9 ? dx / far : 0;
  const ny = far > 1e-9 ? dy / far : 1;
  const reach = a.radius + gap / 2;
  return contact(a, b, nx, ny, [point(0, a.x + nx * reach, a.y + ny * reach, gap)]);
}

/** A polygon `a` and a circle `b`. */
function polygonCircle(a: Solid, b: Solid): Contact | null {
  const n = a.xs.length;
  let best = -1e9;
  let edge = -1;
  for (let i = 0; i < n; i++) {
    const s =
      (a.nx[i] as number) * (b.x - (a.xs[i] as number)) +
      (a.ny[i] as number) * (b.y - (a.ys[i] as number));
    if (s > b.radius + MARGIN) return null;
    // An edge against more ground is no way out, unless the circle is far inside.
    if (a.hidden?.[i]) continue;
    if (s > best) {
      best = s;
      edge = i;
    }
  }
  if (edge < 0) return null;
  const j = (edge + 1) % n;
  const [x0, y0, x1, y1] = [a.xs[edge], a.ys[edge], a.xs[j], a.ys[j]] as [
    number,
    number,
    number,
    number,
  ];
  let nx = a.nx[edge] as number;
  let ny = a.ny[edge] as number;
  let gap = best - b.radius;
  if (best > 1e-9) {
    const u = (b.x - x0) * (x1 - x0) + (b.y - y0) * (y1 - y0);
    const v = (b.x - x1) * (x0 - x1) + (b.y - y1) * (y0 - y1);
    if (u <= 0 || v <= 0) {
      const [cx, cy] = u <= 0 ? [x0, y0] : [x1, y1];
      const dx = b.x - cx;
      const dy = b.y - cy;
      const far = Math.sqrt(dx * dx + dy * dy);
      gap = far - b.radius;
      if (gap > MARGIN) return null;
      if (far > 1e-9) {
        nx = dx / far;
        ny = dy / far;
      }
    }
  }
  const reach = b.radius + gap / 2;
  return contact(a, b, nx, ny, [point(0, b.x - nx * reach, b.y - ny * reach, gap)]);
}

/** The edge of `a` that `b` is furthest out of, and by how much. */
function widest(a: Solid, b: Solid): [gap: number, edge: number] {
  let best = -1e9;
  let edge = -1;
  for (let i = 0; i < a.xs.length; i++) {
    const [nx, ny, x, y] = [a.nx[i], a.ny[i], a.xs[i], a.ys[i]] as [number, number, number, number];
    let least = 1e9;
    for (let k = 0; k < b.xs.length; k++) {
      const s = nx * ((b.xs[k] as number) - x) + ny * ((b.ys[k] as number) - y);
      if (s < least) least = s;
    }
    if (a.hidden?.[i] && least <= MARGIN) continue;
    if (least > best) {
      best = least;
      edge = i;
    }
  }
  return [best, edge];
}

function polygons(a: Solid, b: Solid): Contact | null {
  const [gapA, edgeA] = widest(a, b);
  if (gapA > MARGIN || edgeA < 0) return null;
  const [gapB, edgeB] = widest(b, a);
  if (gapB > MARGIN || edgeB < 0) return null;
  const flip = gapB > gapA + 0.002;
  const [ref, inc, edge] = flip ? [b, a, edgeB] : [a, b, edgeA];
  const nx = ref.nx[edge] as number;
  const ny = ref.ny[edge] as number;
  // The edge of the other one that faces this one most.
  let face = 0;
  let least = 1e9;
  for (let i = 0; i < inc.nx.length; i++) {
    const d = nx * (inc.nx[i] as number) + ny * (inc.ny[i] as number);
    if (d < least) {
      least = d;
      face = i;
    }
  }
  const j = (face + 1) % inc.xs.length;
  let ends: [x: number, y: number, key: number][] = [
    [inc.xs[face] as number, inc.ys[face] as number, face],
    [inc.xs[j] as number, inc.ys[j] as number, j],
  ];
  const k = (edge + 1) % ref.xs.length;
  const [x0, y0, x1, y1] = [ref.xs[edge], ref.ys[edge], ref.xs[k], ref.ys[k]] as [
    number,
    number,
    number,
    number,
  ];
  const long = Math.sqrt((x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0));
  const tx = (x1 - x0) / long;
  const ty = (y1 - y0) / long;
  ends = clip(ends, -tx, -ty, -(tx * x0 + ty * y0), 8);
  ends = clip(ends, tx, ty, tx * x1 + ty * y1, 16);
  const points: Point[] = [];
  for (const [x, y, key] of ends) {
    const gap = nx * (x - x0) + ny * (y - y0);
    if (gap > MARGIN) continue;
    points.push(
      point(key + edge * 64 + (flip ? 1024 : 0), x - (nx * gap) / 2, y - (ny * gap) / 2, gap),
    );
  }
  if (!points.length) return null;
  return contact(a, b, flip ? -nx : nx, flip ? -ny : ny, points);
}

function clip(
  ends: [number, number, number][],
  nx: number,
  ny: number,
  offset: number,
  tag: number,
): [number, number, number][] {
  const [p, q] = ends;
  if (!p || !q) return ends;
  const dp = nx * p[0] + ny * p[1] - offset;
  const dq = nx * q[0] + ny * q[1] - offset;
  const out: [number, number, number][] = [];
  if (dp <= 0) out.push(p);
  if (dq <= 0) out.push(q);
  if (dp * dq < 0) {
    const t = dp / (dp - dq);
    out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1]), (dp > 0 ? p[2] : q[2]) + tag]);
  }
  return out;
}

const contact = (a: Solid, b: Solid, nx: number, ny: number, points: Point[]): Contact => ({
  a,
  b,
  nx,
  ny,
  points,
  friction: Math.sqrt(a.friction * b.friction),
});

function collide(a: Solid, b: Solid): Contact | null {
  if (apart(a, b)) return null;
  const roundA = !a.xs.length;
  const roundB = !b.xs.length;
  if (roundA && roundB) return circles(a, b);
  if (roundB) return polygonCircle(a, b);
  if (roundA) return polygonCircle(b, a);
  return polygons(a, b);
}

/** Wakes the bodies that touch `id`: what held them up may be gone. */
export function wakeAround(world: World, id: number) {
  const near = new Set<number>();
  eachTouch(world.touch, (a, b) => {
    if (a === id) near.add(b);
    if (b === id) near.add(a);
  });
  for (const body of world.bodies) if (near.has(body.id)) wake(body);
}

export function wake(body: Body) {
  body.asleep = false;
  body.slow = 0;
}

function eachTouch(touch: readonly number[], see: (a: number, b: number, at: number) => void) {
  for (let i = 0; i < touch.length; i += 3 + (touch[i + 2] as number) * 3)
    see(touch[i] as number, touch[i + 1] as number, i);
}

const pairKey = (a: number, b: number) => (a + 512) * 65536 + (b + 512);
/** Impulses are kept to this many digits: enough to hold a stack, and short to send. */
const short = (x: number) => Math.round(x * 1e5) / 1e5;

/** One step of `h` seconds. Returns every pair that pushed, for the harm it did. */
export function advance(
  world: World,
  ground: readonly Ground[],
  shapeOf: (kind: string) => Shape,
  h: number,
): Push[] {
  const { bodies } = world;
  if (bodies.every((b) => b.asleep)) return [];
  const solids = bodies.map((b) => solidOf(b, shapeOf(b.kind)));
  const land = groundSolids(ground);
  const old = new Map<number, number>();
  eachTouch(world.touch, (a, b, at) => old.set(pairKey(a, b), at));

  for (const solid of solids) {
    const { body, shape } = solid;
    if (!body || !shape || body.asleep) continue;
    solid.vy -= GRAVITY * h;
    solid.w /= 1 + h * shape.drag;
  }

  const contacts: Contact[] = [];
  /** Pairs asleep on each other: nothing to work out, but their impulses are kept. */
  const resting: number[] = [];
  const lead = solids.map((_, i) => i);
  const root = (i: number): number => {
    let r = i;
    while (lead[r] !== r) r = lead[r] as number;
    lead[i] = r;
    return r;
  };
  solids.forEach((solid, i) => {
    solid.pile = i;
  });
  const meet = (a: Solid, b: Solid) => {
    const found = collide(a, b);
    if (!found) return;
    const at = old.get(pairKey(found.a.id, found.b.id));
    if (at !== undefined) {
      const n = world.touch[at + 2] as number;
      for (const p of found.points)
        for (let k = 0; k < n; k++)
          if (world.touch[at + 3 + k * 3] === p.key) {
            p.push = world.touch[at + 4 + k * 3] as number;
            p.slide = world.touch[at + 5 + k * 3] as number;
          }
    }
    contacts.push(found);
    if (a.body && b.body) lead[root(a.pile)] = root(b.pile);
  };
  for (let i = 0; i < solids.length; i++) {
    const a = solids[i] as Solid;
    const sleeping = a.body?.asleep;
    for (const g of land) {
      if (!sleeping) meet(g, a);
      else keep(g.id, a.id);
    }
    for (let j = i + 1; j < solids.length; j++) {
      const b = solids[j] as Solid;
      if (sleeping && b.body?.asleep) {
        if (keep(a.id, b.id) || keep(b.id, a.id)) lead[root(i)] = root(j);
      } else meet(a, b);
    }
  }
  function keep(a: number, b: number): boolean {
    const at = old.get(pairKey(a, b));
    if (at === undefined) return false;
    const end = at + 3 + (world.touch[at + 2] as number) * 3;
    for (let k = at; k < end; k++) resting.push(world.touch[k] as number);
    return true;
  }

  // Whoever is touched by something awake wakes, and so does its whole pile.
  const lively = new Set<number>();
  solids.forEach((s, i) => {
    if (!s.body?.asleep) lively.add(root(i));
  });
  solids.forEach((s, i) => {
    if (s.body?.asleep && lively.has(root(i))) wake(s.body);
  });

  for (const c of contacts) prepare(c, h);
  for (const c of contacts)
    for (const p of c.points)
      push(c, p, c.nx * p.push - c.ny * p.slide, c.ny * p.push + c.nx * p.slide);
  for (let i = 0; i < ITERATIONS; i++) for (const c of contacts) solve(c);

  for (const { body, vx, vy, w, px, py, pw } of solids) {
    if (!body || body.asleep) continue;
    body.vx = vx;
    body.vy = vy;
    body.w = w;
    body.x += (vx + px) * h;
    body.y += (vy + py) * h;
    body.a += (w + pw) * h;
    const calm = vx * vx + vy * vy < SLOW * SLOW && w * w < SLOW_TURN * SLOW_TURN;
    body.slow = calm ? body.slow + 1 : 0;
  }
  const restless = new Set<number>();
  solids.forEach(({ body }, i) => {
    if (body && !body.asleep && body.slow < SLEEPY) restless.add(root(i));
  });
  solids.forEach(({ body }, i) => {
    if (!body || body.asleep || restless.has(root(i))) return;
    body.asleep = true;
    body.vx = 0;
    body.vy = 0;
    body.w = 0;
  });

  const touch = resting;
  const pushes: Push[] = [];
  for (const { a, b, points } of contacts) {
    touch.push(a.id, b.id, points.length);
    let force = 0;
    for (const p of points) {
      touch.push(p.key, short(p.push), short(p.slide));
      force += p.push;
    }
    const [p] = points;
    if (force > 0 && p) {
      // Ground comes first in its pairs; whoever reads this wants the body.
      if (a.body) pushes.push({ a: a.id, b: b.body ? b.id : -1, force, x: p.x, y: p.y });
      else pushes.push({ a: b.id, b: -1, force, x: p.x, y: p.y });
    }
  }
  world.touch = touch;
  return pushes;
}

function prepare(c: Contact, h: number) {
  const { a, b, nx, ny } = c;
  for (const p of c.points) {
    p.rax = p.x - a.x;
    p.ray = p.y - a.y;
    p.rbx = p.x - b.x;
    p.rby = p.y - b.y;
    const an = p.rax * ny - p.ray * nx;
    const bn = p.rbx * ny - p.rby * nx;
    const at = p.rax * nx + p.ray * ny;
    const bt = p.rbx * nx + p.rby * ny;
    const mass = a.invMass + b.invMass;
    p.massN = 1 / (mass + a.invTurn * an * an + b.invTurn * bn * bn);
    p.massT = 1 / (mass + a.invTurn * at * at + b.invTurn * bt * bt);
    const vx = b.vx - b.w * p.rby - a.vx + a.w * p.ray;
    const vy = b.vy + b.w * p.rbx - a.vy - a.w * p.rax;
    const vn = vx * nx + vy * ny;
    p.target = vn < -1.2 ? -vn * Math.max(a.bounce, b.bounce) : p.gap > 0 ? -p.gap / h : 0;
    p.bias = (0.2 / h) * Math.max(0, -p.gap - SLOP);
  }
}

function push(c: Contact, p: Point, x: number, y: number) {
  const { a, b } = c;
  a.vx -= x * a.invMass;
  a.vy -= y * a.invMass;
  a.w -= a.invTurn * (p.rax * y - p.ray * x);
  b.vx += x * b.invMass;
  b.vy += y * b.invMass;
  b.w += b.invTurn * (p.rbx * y - p.rby * x);
}

function solve(c: Contact) {
  const { a, b, nx, ny, friction } = c;
  for (const p of c.points) {
    const vx = b.vx - b.w * p.rby - a.vx + a.w * p.ray;
    const vy = b.vy + b.w * p.rbx - a.vy - a.w * p.rax;
    // Friction first: what holds things apart matters more, so it has the last word.
    const most = friction * p.push;
    const slide = Math.max(-most, Math.min(most, p.slide - (vy * nx - vx * ny) * p.massT));
    const dt = slide - p.slide;
    p.slide = slide;
    push(c, p, -ny * dt, nx * dt);
  }
  for (const p of c.points) {
    const vx = b.vx - b.w * p.rby - a.vx + a.w * p.ray;
    const vy = b.vy + b.w * p.rbx - a.vy - a.w * p.rax;
    const held = Math.max(0, p.push + (p.target - vx * nx - vy * ny) * p.massN);
    const dn = held - p.push;
    p.push = held;
    push(c, p, nx * dn, ny * dn);

    const px = b.px - b.pw * p.rby - a.px + a.pw * p.ray;
    const py = b.py + b.pw * p.rbx - a.py - a.pw * p.rax;
    const nudge = Math.max(0, p.nudge + (p.bias - px * nx - py * ny) * p.massN);
    const d = nudge - p.nudge;
    p.nudge = nudge;
    a.px -= nx * d * a.invMass;
    a.py -= ny * d * a.invMass;
    a.pw -= a.invTurn * (p.rax * ny - p.ray * nx) * d;
    b.px += nx * d * b.invMass;
    b.py += ny * d * b.invMass;
    b.pw += b.invTurn * (p.rbx * ny - p.rby * nx) * d;
  }
}
