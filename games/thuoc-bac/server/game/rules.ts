import { ASH, RAWS, type Raw, RECIPES, type Recipe } from './content.js';
import {
  type Event,
  HINT_COST,
  type Input,
  KEEP_TRIED,
  LEAST,
  POINTS,
  type Pot,
  type State,
  type Verdict,
} from './model.js';

const recipes = new Map(RECIPES.map((r) => [r.id, r]));
const raws = new Map(RAWS.map((r) => [r.id, r]));
const used = new Set(RECIPES.flatMap((r) => r.items));

export const recipeOf = (id: string): Recipe | undefined => recipes.get(id);
export const nameOf = (id: string): string => (raws.get(id) ?? recipes.get(id))?.name ?? '';

/** Whether some recipe takes it, so that it gets a place on the shelf. */
export const isUsed = (id: string): boolean => used.has(id);

export const newRun = (): State => ({ found: [], hints: {}, tried: [], brews: 0 });

export const won = (state: State): boolean => state.found.length >= RECIPES.length;

export const pointsOf = (state: State, id: string): number =>
  Math.max(LEAST, POINTS - HINT_COST * (state.hints[id] ?? 0));

export const total = (state: State): number =>
  state.found.reduce((sum, id) => sum + pointsOf(state, id), 0);

export const rawsAt = (found: number): Raw[] => RAWS.filter((r) => r.at <= found);

/** The ingredients at hand: what the shelf holds and the finished goods that go into others. */
export const hasItem = (state: State, id: string): boolean => {
  const raw = raws.get(id);
  return raw ? raw.at <= state.found.length : used.has(id) && state.found.includes(id);
};

/** Not found yet, but everything it takes is at hand. */
export const isNear = (state: State, recipe: Recipe): boolean =>
  !state.found.includes(recipe.id) && recipe.items.every((id) => hasItem(state, id));

/** What a hint tells: the base, then the fire and time, then each ingredient. */
export const hintsOf = (recipe: Recipe): number =>
  recipe.id === ASH ? 2 : 2 + recipe.items.length;

const holds = (all: readonly string[], some: readonly string[]) =>
  some.every((id) => all.includes(id));

export function judge(state: State, pot: Pot): Verdict {
  const { base, fire, time, items } = pot;
  const done = (id: string): Verdict => ({
    kind: state.found.includes(id) ? 'known' : 'new',
    id,
  });
  const ash = recipes.get(ASH);
  if (ash && base === ash.base && fire === ash.fire && time === ash.time) return done(ASH);

  const same = RECIPES.filter(
    (r) => r.id !== ASH && r.items.length === items.length && holds(items, r.items),
  );
  const hit = same.find((r) => r.base === base && r.fire === fire && r.time === time);
  if (hit) return done(hit.id);

  const near = RECIPES.filter((r) => r.id !== ASH && isNear(state, r));
  const off = (r: Recipe) =>
    (r.base === base ? 0 : 100) + Math.abs(r.fire - fire) * 10 + Math.abs(r.time - time);
  const [closest] = same.filter((r) => near.includes(r)).sort((a, b) => off(a) - off(b));
  if (closest) {
    if (closest.base !== base) return { kind: 'base' };
    if (closest.fire !== fire) return { kind: 'fire', much: fire > closest.fire };
    return { kind: 'time', much: time > closest.time };
  }
  if (near.some((r) => r.items.length === items.length + 1 && holds(r.items, items)))
    return { kind: 'less' };
  if (near.some((r) => r.items.length === items.length - 1 && holds(items, r.items)))
    return { kind: 'more' };
  return { kind: 'none' };
}

const keyOf = ({ base, fire, time, items }: Pot) => [base, fire, time, ...[...items].sort()].join();

function act(state: State, input: Input, emit: (event: Event) => void) {
  if (won(state)) return;
  if (input.act === 'hint') {
    const recipe = recipes.get(input.id);
    if (!recipe || !isNear(state, recipe)) return;
    const given = state.hints[recipe.id] ?? 0;
    if (given >= hintsOf(recipe)) return;
    state.hints[recipe.id] = given + 1;
    emit({ kind: 'hint', id: recipe.id });
    return;
  }
  const { base, fire, time, items } = input;
  if (new Set(items).size !== items.length || !items.every((id) => hasItem(state, id))) return;
  const pot: Pot = { base, fire, time, items: [...items] };
  const verdict = judge(state, pot);
  const before = state.found.length;
  state.brews++;
  const key = keyOf(pot);
  state.tried = [{ pot, verdict }, ...state.tried.filter((t) => keyOf(t.pot) !== key)].slice(
    0,
    KEEP_TRIED,
  );
  if (verdict.kind === 'new') state.found.push(verdict.id);
  const after = state.found.length;
  emit({
    kind: 'brew',
    pot,
    verdict,
    points: verdict.kind === 'new' ? pointsOf(state, verdict.id) : 0,
    raws: RAWS.filter((r) => r.at > before && r.at <= after).map((r) => r.id),
  });
}

export function step(state: State, inputs: readonly Input[], emit: (event: Event) => void) {
  for (const input of inputs) act(state, input, emit);
}
