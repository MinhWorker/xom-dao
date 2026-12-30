import { expect, it } from 'vitest';
import { RAWS, RECIPES } from '../server/game/content.js';
import { BASES, FIRES } from '../server/game/model.js';
import { isUsed } from '../server/game/rules.js';
import { BASE_LORE, FIRE_LORE, LORE } from './lore.js';

it('knows each thing with a drawer, and nothing else', () => {
  const shelf = [...RAWS, ...RECIPES.filter((r) => isUsed(r.id))].map(({ id }) => id);
  expect(Object.keys(LORE).sort()).toEqual(shelf.sort());
  expect(Object.keys(BASE_LORE).sort()).toEqual([...BASES].sort());
  expect(FIRE_LORE).toHaveLength(FIRES);
});

it('says it in a line or two', () => {
  for (const { taste, text } of [
    ...Object.values(LORE),
    ...Object.values(BASE_LORE),
    ...FIRE_LORE,
  ]) {
    expect(taste.length, taste).toBeLessThanOrEqual(18);
    expect(text.length, text).toBeLessThanOrEqual(76);
  }
});
