import { LEVELS, startOf } from './levels.js';
import {
  ALONE,
  DEFT,
  DONE,
  type Event,
  type Goal,
  GRID,
  type Input,
  type Level,
  type State,
} from './model.js';
import { type Mask, misfit, type Pose, shadowOf } from './shadow.js';

/** Levels open beyond the solved ones, so that one hard level holds nobody up. */
export const AHEAD = 3;
/** A thing let go this near to its place slips into it. */
const PULL = 0.5;
/** How much of a shadow may be off (`misfit`): of one thing in its place, and of the whole picture. */
const LOOSE = 0.03;
const CLOSE = 0.008;

export const levelAt = (n: number) => LEVELS[n] as Level;
export const solvedCount = (state: State) => state.lit.filter((b) => b & DONE).length;
export const isOpen = (state: State, n: number) =>
  n < LEVELS.length && (n < solvedCount(state) + AHEAD || (state.lit[n] ?? 0) > 0);
export const lanterns = (bits: number) => (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1);
export const allLanterns = (state: State) => state.lit.reduce((n, bits) => n + lanterns(bits), 0);

export function newRun(): State {
  const state: State = {
    lit: LEVELS.map(() => 0),
    level: 0,
    poses: [],
    slots: [],
    hand: -1,
    takes: 0,
    hinted: false,
    solved: false,
  };
  begin(state, 0);
  return state;
}

function begin(state: State, index: number) {
  const level = levelAt(index);
  state.level = index;
  state.poses = startOf(level, index);
  state.slots = level.goals.map(() => -1);
  state.hand = -1;
  state.takes = 0;
  state.hinted = false;
  state.solved = false;
}

const pictures = new Map<number, Mask>();
/** The picture a level asks for. */
export function pictureOf(index: number): Mask {
  let mask = pictures.get(index);
  if (!mask) {
    const { goals, lamps } = levelAt(index);
    mask = shadowOf(goals, lamps);
    pictures.set(index, mask);
  }
  return mask;
}

/** A thing's shadow is the one the goal needs, wherever on the wall it is. */
export function alike(goal: Goal, pose: Pose, lamps: readonly number[]): boolean {
  const { thing, pose: want } = goal;
  if (pose.roll === want.roll && pose.turn === want.turn && pose.size === want.size) return true;
  const here = shadowOf([{ thing, pose: { ...pose, x: 0, y: 0 } }], lamps);
  return misfit(here, shadowOf([{ thing, pose: { ...want, x: 0, y: 0 } }], lamps)) <= LOOSE;
}

/** The goal a thing held so would slip into, -1 for none. */
export function slotFor(state: State, item: number, pose: Pose): number {
  const { goals, lamps } = levelAt(state.level);
  const kind = goals[item]?.thing;
  return goals.findIndex(
    (goal, g) =>
      goal.thing === kind &&
      !state.slots.some((slot, i) => slot === g && i !== item) &&
      Math.abs(goal.pose.x - pose.x) < PULL &&
      Math.abs(goal.pose.y - pose.y) < PULL &&
      alike(goal, pose, lamps),
  );
}

/** Whether the shadows make the picture, whichever thing makes which part of it. */
function done(state: State): boolean {
  if (state.slots.every((slot) => slot >= 0)) return true;
  const { goals, lamps } = levelAt(state.level);
  const held = goals.map(({ thing }, i) => ({ thing, pose: state.poses[i] as Pose }));
  return misfit(shadowOf(held, lamps), pictureOf(state.level)) <= CLOSE;
}

/** The thing to put right next and the goal for it. */
export function nextHint(state: State): { item: number; goal: number } | null {
  const { goals } = levelAt(state.level);
  const item = state.slots.indexOf(-1);
  if (item < 0) return null;
  const goal = goals.findIndex(
    ({ thing }, g) => thing === goals[item]?.thing && !state.slots.includes(g),
  );
  return { item, goal };
}

function settle(state: State, emit: (event: Event) => void) {
  if (!done(state)) return;
  state.solved = true;
  const deft = state.takes <= levelAt(state.level).par;
  const earned = state.hinted ? DONE : DONE | ALONE | (deft ? DEFT : 0);
  const had = state.lit[state.level] ?? 0;
  state.lit[state.level] = had | earned;
  emit({ kind: 'solved', earned, fresh: earned & ~had });
}

export function step(state: State, inputs: readonly Input[], emit: (event: Event) => void) {
  for (const input of inputs) {
    if (input.act === 'open' || input.act === 'reset') {
      const level = input.act === 'open' ? input.level : state.level;
      if (!isOpen(state, level)) continue;
      begin(state, level);
      emit({ kind: 'open' });
      continue;
    }
    if (state.solved) continue;
    const { goals, dials } = levelAt(state.level);
    if (input.act === 'hint') {
      const hint = nextHint(state);
      if (!hint) continue;
      state.hinted = true;
      state.poses[hint.item] = { ...(goals[hint.goal] as Goal).pose };
      state.slots[hint.item] = hint.goal;
      emit({ kind: 'place', item: hint.item, fits: true, hint: true });
      settle(state, emit);
      continue;
    }
    const { item } = input;
    const old = state.poses[item];
    if (!old) continue;
    const pose: Pose = {
      x: input.x / GRID,
      y: input.y / GRID,
      roll: input.roll,
      turn: dials.includes('turn') ? input.turn : old.turn,
      size: dials.includes('size') ? input.size : old.size,
    };
    if (state.hand !== item) {
      state.hand = item;
      state.takes++;
    }
    const slot = slotFor(state, item, pose);
    if (slot >= 0) {
      const { x, y } = (goals[slot] as Goal).pose;
      pose.x = x;
      pose.y = y;
    }
    const fits = slot >= 0 && slot !== state.slots[item];
    state.poses[item] = pose;
    state.slots[item] = slot;
    emit({ kind: 'place', item, fits, hint: false });
    settle(state, emit);
  }
}
