/** What a mix of metals makes of a weapon. */
import { ALLOYS, type Alloy, BATH, CHARMS, GRIPS, KIND, METALS } from './content.js';
import type { Element, Kind, Mix, Stats } from './model.js';

const metals = new Map(METALS.map((m) => [m.id, m]));
const grips = new Map(GRIPS.map((g) => [g.id, g]));
const charms = new Map(CHARMS.map((c) => [c.id, c]));
const alloys = new Map(ALLOYS.map((a) => [a.id, a]));

export const metalOf = (id: string) => metals.get(id);
export const gripOf = (id: string) => grips.get(id);
export const charmOf = (id: string) => charms.get(id);
export const alloyOf = (id: string) => alloys.get(id);

export const nameOf = (id: string): string =>
  (metals.get(id) ?? grips.get(id) ?? charms.get(id))?.name ?? '';
export const priceOf = (id: string): number =>
  (metals.get(id) ?? grips.get(id) ?? charms.get(id))?.price ?? 0;
export const fromOf = (id: string): number =>
  (metals.get(id) ?? grips.get(id) ?? charms.get(id))?.from ?? Number.MAX_SAFE_INTEGER;

const count = (all: readonly string[], id: string) => all.filter((it) => it === id).length;
const worth = (a: Alloy) => a.sharp + a.tough + (a.power ?? 0);

/** The alloys in a pot, best first; only two of them count. */
export function alloysIn(pot: readonly string[]): Alloy[] {
  return ALLOYS.filter((a) => a.of.every((id) => count(pot, id) >= count(a.of, id)))
    .sort((a, b) => worth(b) - worth(a))
    .slice(0, 2);
}

/** The heat a pot melts at. */
export function meltOf(pot: readonly string[]): number {
  return pot.reduce((sum, id) => sum + (metals.get(id)?.melt ?? 0), 0) / Math.max(1, pot.length);
}

/** The heat a weapon wants to go under water at: hard metals sooner. */
export const quenchAt = (pot: readonly string[]): number => 0.38 + meltOf(pot) * 0.45;

/** The numbers of a weapon made of `mix` with these marks (0 to 1) for melting, shaping, quenching and the edge. */
export function statsOf(kind: Kind, mix: Mix, marks: readonly number[]): Stats {
  const [melt = 0, shape = 0, quench = 0, edge = 0] = marks;
  const n = Math.max(1, mix.metals.length);
  let sharp = 0;
  let tough = 0;
  let weight = 0;
  const powers = new Map<Element, number>();
  const charge = (element: Element | undefined, power: number | undefined) => {
    if (element && power) powers.set(element, (powers.get(element) ?? 0) + power);
  };
  for (const id of mix.metals) {
    const m = metals.get(id);
    if (!m) continue;
    sharp += m.sharp / n;
    tough += m.tough / n;
    weight += m.weight / n;
    charge(m.element, (m.power ?? 0) / n);
  }
  for (const a of alloysIn(mix.metals)) {
    sharp += a.sharp;
    tough += a.tough;
    weight += a.weight;
    charge(a.element, a.power);
  }
  const make = KIND[kind];
  const grip = grips.get(mix.grip);
  const charm = mix.charm === null ? undefined : charms.get(mix.charm);
  const bath = BATH[mix.bath];
  charge(charm?.element, charm?.power);
  let element: Element | null = null;
  let power = 0;
  for (const [it, much] of powers) {
    if (much > power) {
      element = it;
      power = much;
    }
  }
  if (element) power += grip?.power ?? 0;
  sharp = sharp * make.sharp + (grip?.sharp ?? 0);
  tough = tough * make.tough + (grip?.tough ?? 0);
  weight = weight * make.weight + (grip?.weight ?? 0);
  return {
    sharp: Math.max(
      1,
      Math.round(sharp * (0.55 + 0.5 * edge) * (0.8 + 0.25 * shape) * (1 + bath.sharp)),
    ),
    tough: Math.max(
      1,
      Math.round(tough * (0.55 + 0.5 * melt) * (0.8 + 0.25 * quench) * (1 + bath.tough)),
    ),
    weight: Math.max(1, Math.round(weight)),
    element,
    power: Math.round(power * (0.6 + 0.45 * quench) * (1 + bath.power)),
    holy: powers.has('thieng'),
  };
}

export const qualityOf = (marks: readonly number[]): number =>
  marks.reduce((sum, m) => sum + m, 0) / Math.max(1, marks.length);

/** The mark of someone with a steady hand, for what the bench foretells. */
export const steady = (mark: number): number[] => [mark, mark, mark, mark];
