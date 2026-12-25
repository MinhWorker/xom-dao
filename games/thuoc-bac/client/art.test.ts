import { expect, it } from 'vitest';
import { RAWS, RECIPES } from '../server/game/content.js';
import { drawn, icon } from './art.js';

it('has a picture of everything', () => {
  for (const { id } of [...RAWS, ...RECIPES]) {
    expect(drawn(id), id).toBe(true);
    expect(icon(id)).not.toMatch(/NaN|undefined/);
  }
});
