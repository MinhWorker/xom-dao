import { cos, random, randomInt, sin } from '@xomdao/solo';
import { KINDS, MIXES, mixOf, type Part, RELIC_IDS, UPGRADES, type UpgradeId } from './content.js';
import { bite, glide, jointAt, STUNNED, spit, strike, summon } from './dragon.js';
import { flyDrones, kindle, launchDrone } from './drones.js';
import { rays, touches } from './fire.js';
import {
  type Event,
  FINE,
  type Fire,
  type Input,
  type Joint,
  NIGHTS,
  type Shell,
  type State,
  TICK_RATE,
} from './model.js';
import { fillSky, hang, MARGIN, sprout } from './sky.js';
import {
  BEATEN,
  breakAfter,
  canBuy,
  clap,
  costOf,
  DRONE_BACK,
  dragonComes,
  EVE_PAY,
  EVE_SECONDS,
  FUSE,
  GOLD,
  goalOf,
  hitRadius,
  LIGHT_BACK,
  LINGER,
  level,
  MIX_PAY,
  MOST,
  partsEach,
  payRate,
  ROUND,
  SWEPT,
  shellCount,
  skySize,
  WET_PAY,
} from './tuning.js';

const TAU = 6.283185307179586;
type Emit = (event: Event) => void;

export function newRun(seed: number): State {
  const state: State = {
    rng: seed | 0,
    phase: 'ready',
    year: 1,
    night: 0,
    place: 0,
    cash: 0,
    parts: 0,
    slain: 0,
    booms: 0,
    best: 0,
    ups: {},
    relics: [],
    found: [],
    offer: [],
    last: null,
    tall: false,
    form: 0,
    shells: [],
    drones: [],
    dragon: null,
    burning: 0,
    flights: [],
    nextId: 1,
    lights: 0,
    chain: 0,
    top: 0,
    count: 0,
    earned: 0,
    scrap: 0,
    fight: null,
    quiet: 0,
    clock: 0,
  };
  openNight(state, false);
  return state;
}

/** A run saved before there were drones, as one of today. */
export function modernize(
  old: Omit<State, 'parts' | 'slain' | 'drones' | 'dragon' | 'scrap' | 'fight'>,
) {
  const last = old.last && { ...old.last, parts: 0, dragon: null };
  return { ...old, last, parts: 0, slain: 0, drones: [], dragon: null, scrap: 0, fight: null };
}

export const isEve = (state: State) => state.night === NIGHTS;
/** The most extra lights at once. */
export const mostLights = (state: State) => level(state, 'moi') + (isEve(state) ? 3 : 0);

function openNight(state: State, tall: boolean) {
  Object.assign(state, {
    phase: 'ready',
    tall,
    burning: 0,
    flights: [],
    chain: 0,
    top: 0,
    count: 0,
    earned: 0,
    scrap: 0,
    fight: null,
    quiet: 0,
    lights: mostLights(state),
    clock: isEve(state)
      ? (EVE_SECONDS + (state.relics.includes('dem-dai') ? 10 : 0)) * TICK_RATE
      : 0,
  } satisfies Partial<State>);
  fillSky(state);
  state.drones = [];
  for (let i = 0; i < level(state, 'doan'); i++) state.drones.push(launchDrone(state));
  state.dragon = dragonComes(state) ? summon(state) : null;
}

export function step(state: State, inputs: readonly Input[], emit: Emit) {
  for (const input of inputs) take(state, input, emit);
  if (state.phase !== 'ready' && state.phase !== 'fire') return;
  drift(state);
  prowl(state, emit);
  const drops = flyDrones(state);
  if (state.phase === 'ready') return;
  fly(state, emit);
  if (state.burning > 0) state.burning--;
  for (const { x, y, by } of drops) {
    const size = 1 + level(state, 'rai') * 0.15;
    emit({ kind: 'carry', x: x / FINE, y: y / FINE });
    spread(state, { n: 6, far: 84, life: 0.7 }, x / FINE, y / FINE, by, size, emit);
  }
  fuses(state, emit);
  maul(state, emit);
  if (isEve(state) && state.clock > 0) eve(state, emit);
  hush(state, emit);
}

function take(state: State, input: Input, emit: Emit) {
  switch (input.act) {
    case 'night':
      // Turning the phone before the shot hangs the same night anew in the window's shape.
      if (state.phase === 'shop' || (state.phase === 'ready' && state.tall !== input.tall)) {
        openNight(state, input.tall);
        emit({ kind: 'night' });
      }
      return;
    case 'fire':
      shoot(state, input.x, input.y, emit);
      return;
    case 'buy':
      if (state.phase !== 'shop' || !canBuy(state, input.id)) {
        emit({ kind: 'no' });
        return;
      }
      if (UPGRADES[input.id].drone) state.parts -= costOf(state, input.id);
      else state.cash -= costOf(state, input.id);
      state.ups[input.id] = level(state, input.id) + 1;
      emit({ kind: 'bought', id: input.id });
      return;
    case 'pick':
      if (state.phase !== 'pick' || !state.offer.includes(input.id)) return;
      state.relics.push(input.id);
      state.offer = [];
      state.phase = 'shop';
      emit({ kind: 'picked', id: input.id });
      return;
    case 'end':
      if (state.phase === 'fire' && state.quiet > 0 && !(isEve(state) && state.clock > 0))
        close(state, emit);
  }
}

function shoot(state: State, px: number, py: number, emit: Emit) {
  const main = state.phase === 'ready';
  if (!main) {
    if (state.phase !== 'fire' || state.lights <= 0) return;
    if (isEve(state) && state.clock <= 0) return;
    state.lights--;
  }
  const { w, h } = skySize(state.place, state.tall);
  const x = Math.max(0, Math.min(w, px));
  const y = Math.max(0, Math.min(h, py));
  const ticks = main ? 12 + Math.round(((h - y) / h) * 10) : 5;
  state.phase = 'fire';
  state.quiet = 0;
  const send = (tx: number, ty: number) => {
    state.flights.push({ x: tx, y: ty, t: ticks, of: ticks, main });
    emit({ kind: 'shot', x: tx, y: ty, main, ticks });
  };
  send(x, y);
  if (main) {
    // The other corners of the sky, as in a mirror.
    const corners = [
      [w - x, y],
      [x, h - y],
      [w - x, h - y],
    ] as const;
    for (const [cx, cy] of corners.slice(0, level(state, 'doi'))) send(cx, cy);
  } else if (state.relics.includes('lua-ba')) {
    send(Math.max(0, x - 130), y);
    send(Math.min(w, x + 130), y);
  }
}

/** Shells float slowly and turn back at the edges. */
function drift(state: State) {
  const { w, h } = skySize(state.place, state.tall);
  const [left, right] = [MARGIN * FINE, (w - MARGIN) * FINE];
  const [top, bottom] = [MARGIN * FINE, (h - MARGIN) * FINE];
  const pull = state.relics.includes('gio');
  for (const s of state.shells) {
    if (pull && !s.next && state.phase === 'ready') {
      // As far as a fifth of the sky from the middle.
      const dx = (w * FINE) / 2 - s.x;
      const dy = (h * FINE) / 2 - s.y;
      if (Math.abs(dx) > w * FINE * 0.2) s.x += dx > 0 ? 8 : -8;
      if (Math.abs(dy) > h * FINE * 0.2) s.y += dy > 0 ? 4 : -4;
    }
    s.x += s.vx;
    s.y += s.vy;
    if ((s.x < left && s.vx < 0) || (s.x > right && s.vx > 0)) s.vx = -s.vx;
    if ((s.y < top && s.vy < 0) || (s.y > bottom && s.vy > 0)) s.vy = -s.vy;
    if (s.safe > 0) s.safe--;
  }
}

/** Shots arrive and burst. */
function fly(state: State, emit: Emit) {
  if (!state.flights.length) return;
  const here = state.flights.filter((f) => --f.t <= 0);
  state.flights = state.flights.filter((f) => f.t > 0);
  for (const { x, y, main } of here) {
    const size = main ? 1 + level(state, 'dau') * 0.15 : 0.62 * (1 + level(state, 'moi-to') * 0.25);
    const parts: Part[] = [
      { far: 72 * size, life: 0.35 },
      {
        n: main ? 12 + level(state, 'dau') : 7 + level(state, 'moi-to'),
        far: 165 * size,
        life: 0.9,
      },
    ];
    for (const part of parts) spread(state, part, x, y, -1, 1, emit);
  }
}

/** Sends one part of a burst flying. */
function spread(state: State, part: Part, x: number, y: number, k: number, by: number, emit: Emit) {
  const base = {
    x: Math.round(x),
    y: Math.round(y),
    life: Math.round(part.life * TICK_RATE),
    arc: part.arc ?? 0,
    far: Math.round(part.far * by),
    fall: part.fall ?? 0,
    pop: part.pop ? Math.round(part.pop * (1 + (by - 1) / 2)) : 0,
    k,
  };
  const send = (n: number, dx: number, dy: number) => {
    const fire: Fire = { ...base, n, dx: Math.round(dx * 1024), dy: Math.round(dy * 1024) };
    reachOut(state, fire);
    emit({ kind: 'spark', fire });
  };
  if (part.aim) {
    const extra = Math.floor(level(state, 'tia') / 2);
    const seen = state.shells.filter((s) => {
      if (s.fuse || s.safe) return false;
      const dx = s.x / FINE - x;
      const dy = s.y / FINE - y;
      const d = dx * dx + dy * dy;
      return d > 1600 && d < base.far * base.far * 0.9;
    });
    for (let i = 0; i < part.aim + extra; i++) {
      const mark = seen.length ? seen.splice(randomInt(state, seen.length), 1)[0] : undefined;
      if (mark) {
        const dx = mark.x / FINE - x;
        const dy = mark.y / FINE - y;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        send(1, dx / d, dy / d);
      } else {
        const a = random(state) * TAU;
        send(1, cos(a), sin(a));
      }
    }
  } else if (part.n) {
    if (part.arc) send(part.n + (k >= 0 ? level(state, 'tia') : 0), 0, -1);
    else {
      const a = random(state) * TAU;
      send(part.n + (k >= 0 ? level(state, 'tia') : 0), cos(a), sin(a));
    }
  } else send(0, 1, 0);
}

/** Works out which shells a fire will light, and when. */
function reachOut(state: State, fire: Fire) {
  state.burning = Math.max(state.burning, fire.life);
  const near = hitRadius(state);
  const paths = rays(fire);
  for (const s of state.shells) {
    if (s.safe || (s.wet === 1 && s.fuse)) continue;
    // Nothing to gain from a spark that comes later than the one on its way.
    const until = s.fuse ? s.fuse - FUSE - 1 : fire.life;
    if (until < 1) continue;
    const mark = { x: s.x / FINE, y: s.y / FINE, vx: s.vx / FINE, vy: s.vy / FINE };
    const t = touches(fire, paths, mark, near, until);
    if (!t) continue;
    s.fuse = t + (s.wet === 1 ? 0 : FUSE + randomInt(state, FUSE + 1));
    s.by = fire.k;
  }
  if (state.dragon) strike(state.dragon, fire, paths);
  kindle(state, fire, paths);
}

/** The dragon flies on, feeds and blows water. */
function prowl(state: State, emit: Emit) {
  const { dragon } = state;
  if (!dragon) return;
  glide(state, dragon);
  const [x, y] = jointAt(dragon, 0);
  const prey = bite(state, dragon);
  if (prey) emit({ kind: 'ate', x, y, k: prey.k });
  if (spit(state, dragon))
    emit({ kind: 'spit', x, y, dx: dragon.hx, dy: dragon.hy, size: dragon.size });
}

/** Hits reach the dragon: they set off what it has swallowed and knock drones out of it. */
function maul(state: State, emit: Emit) {
  const { dragon } = state;
  if (!dragon) return;
  if (dragon.falls) {
    fall(state, emit);
    return;
  }
  const lost = new Set<Joint>();
  const blasts: [Joint, number, number][] = [];
  dragon.body.forEach((joint, i) => {
    if (!joint.fuse || --joint.fuse > 0) return;
    const [x, y] = jointAt(dragon, i);
    joint.safe = STUNNED;
    emit({ kind: 'hit', x, y });
    if (i === 0) {
      // Its head only gets dizzy.
      dragon.chew += 12;
      return;
    }
    joint.hp -= 1 + level(state, 'giap');
    if (joint.ate >= 0) {
      joint.hp -= 2;
      blasts.push([{ ...joint }, x, y]);
      joint.ate = -1;
    }
    if (joint.hp > 0) return;
    lost.add(joint);
    dragon.down++;
    state.scrap += partsEach(state);
    emit({ kind: 'down', x, y, parts: state.scrap });
  });
  if (lost.size) dragon.body = dragon.body.filter((joint) => !lost.has(joint));
  for (const [joint, x, y] of blasts) belly(state, joint, x, y, emit);
  if (dragon.down < dragon.need) return;
  dragon.falls = true;
  dragon.chew = 0;
  const [x, y] = jointAt(dragon, 0);
  emit({ kind: 'beaten', x, y });
}

/** A swallowed shell goes off where the joint that has it is. */
function belly(state: State, { ate, gold, by }: Joint, x: number, y: number, emit: Emit) {
  const shell: Shell = {
    ...{ id: 0, k: ate, x: x * FINE, y: y * FINE, vx: 0, vy: 0, fuse: 0, by },
    ...{ wet: 0, gold, safe: 0, next: 0, twice: false },
  };
  burst(state, shell, emit, 3 + level(state, 'bung'));
}

/** What is left of a beaten dragon goes off from the tail to the head, and then pays. */
function fall(state: State, emit: Emit) {
  const { dragon } = state;
  if (!dragon || --dragon.chew > 0) return;
  dragon.chew = 4;
  const i = dragon.body.length - 1;
  const [x, y] = jointAt(dragon, i);
  const joint = dragon.body.pop() as Joint;
  state.scrap += partsEach(state);
  belly(state, { ...joint, ate: joint.ate < 0 ? 0 : joint.ate, by: -1 }, x, y, emit);
  emit({ kind: 'down', x, y, parts: state.scrap });
  if (dragon.body.length) return;
  for (const part of [
    { far: 260, life: 0.6 },
    { n: 24, far: 420, fall: 120, life: 1.7 },
  ])
    spread(state, part, x, y, -1, 1, emit);
  const cash = Math.round(state.earned * BEATEN);
  state.earned += cash;
  if (state.relics.includes('ngoc')) state.scrap *= 2;
  state.slain++;
  state.fight = { down: dragon.need, need: dragon.need, beaten: true };
  state.dragon = null;
  emit({ kind: 'slain', parts: Math.round(state.scrap), cash });
}

/** Lit shells burst when their fuse is up. */
function fuses(state: State, emit: Emit) {
  const due = state.shells.filter((s) => s.fuse > 0 && --s.fuse === 0);
  if (!due.length) return;
  // Their own fire must not light them again.
  for (const s of due) s.safe = Math.max(s.safe, 1);
  const gone = new Set<number>();
  for (const s of due) {
    if (s.wet === 1) {
      s.wet = 2;
      s.safe = 4;
      emit({ kind: 'dried', x: s.x / FINE, y: s.y / FINE });
      continue;
    }
    burst(state, s, emit);
    if (s.twice) {
      s.twice = false;
      s.fuse = 14;
      s.safe = 15;
    } else gone.add(s.id);
  }
  state.shells = state.shells.filter((s) => !gone.has(s.id));
}

function burst(state: State, shell: Shell, emit: Emit, belly = 0) {
  const kind = KINDS[shell.k] as (typeof KINDS)[number];
  const x = shell.x / FINE;
  const y = shell.y / FINE;
  const has = (id: State['relics'][number]) => state.relics.includes(id);
  const mix = level(state, 'phoi') && shell.by >= 0 ? mixOf(shell.k, shell.by) : -1;
  if (mix >= 0 && !state.found.includes(mix)) {
    state.found.push(mix);
    emit({ kind: 'found', mix });
  }
  state.chain++;
  state.count++;
  state.booms++;
  state.top = Math.max(state.top, state.chain);

  let cash = kind.value * payRate(state) * clap(state);
  cash *= 1 + Math.max(0, level(state, kind.id as UpgradeId) - 1) * 0.4;
  if (mix >= 0) cash *= MIX_PAY + level(state, 'kheo') * 0.25;
  if (shell.gold) cash *= GOLD + level(state, 'muoi') * 5;
  if (belly) cash *= belly;
  if (shell.wet) cash *= WET_PAY;
  if (has('mo-hang') && state.count <= 5) cash *= 20;
  if (isEve(state)) cash *= EVE_PAY;
  cash = Math.max(1, Math.round(cash));
  state.earned += cash;
  emit({
    kind: 'burst',
    ...{ x, y, k: shell.k, mix, gold: shell.gold },
    ...{ chain: state.chain, cash, belly: belly > 0 },
  });

  const size = 1 + level(state, 'xa') * 0.05;
  for (const part of MIXES[mix]?.parts ?? kind.parts)
    spread(state, part, x, y, shell.k, size, emit);
  const brood = mix >= 0 ? MIXES[mix]?.brood : kind.brood;
  if (brood) sprout(state, x, y, brood);
  if (shell.k === 0 && has('cuc-kep'))
    spread(state, { n: 8, far: 135, life: 1.1 }, x, y, 0, size, emit);
  if (has('tan-lua'))
    spread(state, { n: 2, far: 40, fall: 240, life: 1.4 }, x, y, shell.k, 1, emit);

  if (shell.next > 0) {
    const next = state.shells.find((s) => s.id === shell.next);
    if (next && (!next.fuse || next.fuse > FUSE)) {
      next.fuse = FUSE;
      next.by = shell.k;
    }
  }
  if (state.chain % ROUND === 0)
    for (let i = 0; i < level(state, 'tiep') && state.shells.length < MOST; i++) {
      const hung = hang(state, 'rai', []);
      hung.safe = 14;
      emit({ kind: 'hung', x: hung.x / FINE, y: hung.y / FINE });
    }
  if (has('hoi') && state.chain % 40 === 0) {
    state.lights++;
    emit({ kind: 'light' });
  }
  if (has('vong') && state.chain % 20 === 0) {
    const { w, h } = skySize(state.place, state.tall);
    const [ex, ey] = [w * (0.1 + random(state) * 0.8), h * (0.1 + random(state) * 0.8)];
    for (const part of KINDS[4]?.parts ?? []) spread(state, part, ex, ey, 4, size, emit);
  }
}

/** Giao thừa: new shells keep rising until midnight, when all that is left goes off. */
function eve(state: State, emit: Emit) {
  state.clock--;
  const most = shellCount(state);
  if (state.clock % LIGHT_BACK === 0 && state.lights < mostLights(state)) {
    state.lights++;
    emit({ kind: 'light' });
  }
  if (state.clock % DRONE_BACK === 0 && state.drones.length < level(state, 'doan'))
    state.drones.push(launchDrone(state));
  // The sky fills again in about six seconds.
  let rise = most / (6 * TICK_RATE);
  while (rise > 0 && state.shells.length < most) {
    if (random(state) < rise) hang(state, 'rai', []).safe = 14;
    rise -= 1;
  }
  if (state.clock > 0) return;
  emit({ kind: 'midnight', met: state.count >= goalOf(state.place) });
  // Whether the goal was met is settled now: the last salute only pays.
  state.last = report(state, state.count >= goalOf(state.place));
  for (const s of state.shells) {
    s.safe = 0;
    if (s.wet) s.wet = 2;
    if (!s.fuse) s.fuse = 1 + randomInt(state, TICK_RATE * 2);
  }
}

const report = (state: State, met: boolean): State['last'] => ({
  eve: isEve(state),
  booms: state.count,
  cash: state.earned,
  chain: state.top,
  swept: state.shells.length === 0 && !state.dragon,
  met,
  parts: Math.round(state.scrap),
  dragon: state.dragon
    ? { down: state.dragon.down, need: state.dragon.need, beaten: false }
    : state.fight,
});

/** Watches for the fire to go out: first the chain breaks, then the night ends. */
function hush(state: State, emit: Emit) {
  const { dragon, drones, flights, shells } = state;
  if (
    state.burning > 0 ||
    flights.length ||
    shells.some((s) => s.fuse > 0) ||
    drones.some((d) => d.fuse > 0 || d.left > 0) ||
    dragon?.falls ||
    dragon?.body.some((joint) => joint.fuse > 0)
  ) {
    state.quiet = 0;
    return;
  }
  state.quiet++;
  const pause = breakAfter(state);
  if (isEve(state) && state.clock > 0) {
    if (state.quiet === pause) snap(state, emit);
    return;
  }
  const left = state.lights > 0 && (shells.length > 0 || dragon !== null) && !isEve(state);
  if (state.quiet >= pause && !left) close(state, emit);
  else if (state.quiet === pause) snap(state, emit);
  else if (state.quiet >= LINGER) close(state, emit);
}

function snap(state: State, emit: Emit) {
  if (state.chain > 0) emit({ kind: 'broke', chain: state.chain });
  state.chain = 0;
}

/** Counts the night's money and opens the workshop. */
function close(state: State, emit: Emit) {
  const eveNight = isEve(state);
  const met = eveNight && state.last?.met === true;
  const last = report(state, met);
  if (last && eveNight) last.booms = state.last?.booms ?? 0;
  if (last?.swept && !eveNight) {
    state.earned += Math.round(state.earned * (SWEPT + level(state, 'hinh') * 0.25));
    last.cash = state.earned;
    emit({ kind: 'swept' });
  }
  state.last = last;
  state.cash += state.earned;
  state.parts += last?.parts ?? 0;
  state.best = Math.max(state.best, state.top);
  Object.assign(state, {
    ...{ shells: [], drones: [], dragon: null, burning: 0, flights: [] },
    ...{ phase: 'shop', chain: 0, clock: 0 },
  });
  if (eveNight) {
    state.night = 0;
    state.year++;
    if (met) {
      state.place++;
      const left = RELIC_IDS.filter((id) => !state.relics.includes(id));
      while (left.length && state.offer.length < 3)
        state.offer.push(...left.splice(randomInt(state, left.length), 1));
      if (state.offer.length) state.phase = 'pick';
    }
  } else state.night++;
  emit({ kind: 'over' });
}
