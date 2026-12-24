/** Hangs the night's shells in the sky. */
import { cos, pick, random, randomInt, sin } from '@xomdao/solo';
import { FORMATIONS, KINDS, type UpgradeId } from './content.js';
import { FINE, NIGHTS, type Shell, type State } from './model.js';
import { DRIFT, LINK, level, MOST, STRING, shellCount, skySize, wetShare } from './tuning.js';

const TAU = 6.283185307179586;
/** Shells keep this far from the edges, and from each other when there is room. */
export const MARGIN = 40;
const APART = 36;

type Point = [x: number, y: number];

/** A point of the unit square, by formation; `turn` holds what the whole night shares. */
function place(state: State, form: (typeof FORMATIONS)[number], turn: number[]): Point {
  const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0] = turn;
  const u = random(state);
  const near = () => (random(state) + random(state) - 1) * 0.13;
  switch (form) {
    case 'cum': {
      const at = pick(state, [
        [0.15 + a * 0.2, 0.2 + b * 0.6],
        [0.42 + c * 0.16, 0.2 + d * 0.6],
        [0.68 + e * 0.18, 0.2 + f * 0.6],
      ] as Point[]);
      return [at[0] + near() * 1.2, at[1] + near() * 2.2];
    }
    case 'vong': {
      const r = u < 0.68 ? 0.4 : 0.14;
      const at = random(state) * TAU;
      return [0.5 + cos(at) * r * 0.95 + near() * 0.4, 0.5 + sin(at) * r + near() * 0.6];
    }
    case 'xoan': {
      const at = u * TAU * 1.8 + a * TAU;
      const r = 0.06 + u * 0.4;
      return [0.5 + cos(at) * r * 1.05 + near() * 0.4, 0.5 + sin(at) * r + near() * 0.6];
    }
    case 'song': {
      const row = randomInt(state, 3);
      return [u, 0.22 + row * 0.28 + sin(u * TAU * 1.5 + a * TAU) * 0.13 + near() * 0.4];
    }
    case 'tim': {
      const at = u * TAU;
      const s = sin(at);
      const y = (13 * cos(at) - 5 * cos(2 * at) - 2 * cos(3 * at) - cos(4 * at)) / 34;
      const fill = random(state) < 0.3 ? random(state) : 1;
      return [0.5 + (s * s * s * fill) / 2.6 + near() * 0.3, 0.47 - y * fill * 0.95 + near() * 0.4];
    }
    default:
      return [u, random(state)];
  }
}

const OFTEN = [10, 6, 4, 4, 1.6, 1.1];

/** Which kinds the workshop makes, each as often as its weight. */
function pickKind(state: State) {
  const weights = KINDS.map(({ id }, k) => {
    if (k === 0) return OFTEN[0] ?? 0;
    const l = level(state, id as UpgradeId);
    return l ? (OFTEN[k] ?? 0) * (1 + l * 0.15) : 0;
  });
  let at = random(state) * weights.reduce((a, b) => a + b, 0);
  for (const [k, weight] of weights.entries()) {
    if (at < weight) return k;
    at -= weight;
  }
  return 0;
}

function newShell(state: State, x: number, y: number): Shell {
  const wet = random(state) < wetShare(state);
  const gold = random(state) < level(state, 'vang') * 0.02;
  return {
    id: state.nextId++,
    k: pickKind(state),
    x: Math.round(x * FINE),
    y: Math.round(y * FINE),
    vx: randomInt(state, DRIFT * 2 + 1) - DRIFT,
    vy: randomInt(state, DRIFT + 1) - Math.floor(DRIFT / 2),
    fuse: 0,
    by: -1,
    wet: wet ? 1 : 0,
    gold,
    safe: 0,
    next: 0,
    twice:
      random(state) < level(state, 'kep') * 0.06 || (gold && state.relics.includes('song-sinh')),
  };
}

/** One more shell somewhere with room. */
export function hang(state: State, form: (typeof FORMATIONS)[number], turn: number[]) {
  const { w, h } = skySize(state.place, state.tall);
  const [iw, ih] = [w - MARGIN * 2, h - MARGIN * 2];
  let best: Point = [w / 2, h / 2];
  let room = -1;
  for (let i = 0; i < 5 && room < APART * APART; i++) {
    let [u, v] = place(state, form, turn);
    if (state.tall && form !== 'tim') [u, v] = [v, u];
    const x = MARGIN + Math.max(0, Math.min(1, u)) * iw;
    const y = MARGIN + Math.max(0, Math.min(1, v)) * ih;
    let near = Number.MAX_SAFE_INTEGER;
    for (const s of state.shells) {
      const dx = s.x / FINE - x;
      const dy = s.y / FINE - y;
      near = Math.min(near, dx * dx + dy * dy);
    }
    if (near > room) {
      room = near;
      best = [x, y];
    }
  }
  const shell = newShell(state, ...best);
  state.shells.push(shell);
  return shell;
}

/** Small shells thrown out of one that bursts, soon to burst themselves. */
export function sprout(state: State, x: number, y: number, n: number) {
  const { w, h } = skySize(state.place, state.tall);
  const turn = random(state) * TAU;
  for (let i = 0; i < n && state.shells.length < MOST; i++) {
    const at = turn + (i / n) * TAU;
    const far = 70 + random(state) * 60;
    const inside = (v: number, size: number) => Math.max(MARGIN, Math.min(size - MARGIN, v));
    const shell = newShell(state, inside(x + cos(at) * far, w), inside(y + sin(at) * far, h));
    Object.assign(shell, {
      ...{ k: randomInt(state, 2), wet: 0, gold: false, twice: false },
      ...{ safe: 10, fuse: 14 + randomInt(state, 18) },
    });
    state.shells.push(shell);
  }
}

/** A string of shells tied fuse to fuse, sagging between its ends. */
function string(state: State, length: number) {
  const { w, h } = skySize(state.place, state.tall);
  const fits = Math.min(length, Math.floor((w - MARGIN * 2) / LINK));
  const x = MARGIN + random(state) * (w - MARGIN * 2 - (fits - 1) * LINK);
  const y = MARGIN + random(state) * (h - MARGIN * 2 - 60);
  const back = random(state) < 0.5;
  const k = pickKind(state);
  let before: Shell | null = null;
  for (let i = 0; i < fits; i++) {
    const at = fits > 1 ? (i / (fits - 1)) * 2 - 1 : 0;
    const shell = newShell(state, x + (back ? fits - 1 - i : i) * LINK, y + (1 - at * at) * 55);
    Object.assign(shell, { k, vx: 0, vy: 0, wet: 0 });
    if (before) before.next = shell.id;
    before = shell;
    state.shells.push(shell);
  }
}

export function fillSky(state: State) {
  state.shells = [];
  state.nextId = 1;
  // The very first shot has thick clusters to find; a heart is rare.
  const first = state.year === 1 && state.night === 0;
  state.form = first ? 1 : random(state) < 0.08 ? 5 : randomInt(state, 5);
  if (state.night >= NIGHTS) state.form = 0;
  const form = FORMATIONS[state.form] ?? 'rai';
  const turn = Array.from({ length: 6 }, () => random(state));
  const long = state.relics.includes('day-dai');
  const strings = level(state, 'xau') + (long ? 2 : 0);
  for (let i = 0; i < strings && state.shells.length < MOST; i++)
    string(state, long ? STRING * 2 : STRING);
  const n = Math.min(MOST, state.shells.length + shellCount(state));
  while (state.shells.length < n) hang(state, form, turn);
}
