import { describe, expect, it } from 'vitest';
import { BATH, BEASTS, CHARMS, GRIPS, HEROES, METALS, TOOLS } from '../server/game/content.js';
import { CELLS, KINDS } from '../server/game/model.js';
import { BEAST_IDS, beast } from './beasts.js';
import { arm, body } from './folk.js';
import { aim, glow, knots, mainOf } from './steel.js';
import { ware } from './wares.js';
import { mid, weaponName } from './words.js';

describe('the art', () => {
  it('has a picture of every beast, customer and ware', () => {
    expect([...BEAST_IDS].sort()).toEqual(Object.keys(BEASTS).sort());
    for (const id of BEAST_IDS) expect(beast(id)).toContain('</svg>');
    for (const id of Object.keys(HEROES) as (keyof typeof HEROES)[]) {
      expect(body(id)).toContain('<svg');
      expect(arm(id)).toContain('<svg');
    }
    const wares = [...METALS, ...GRIPS, ...CHARMS, ...TOOLS].map((it) => it.id);
    for (const id of [...wares, ...Object.keys(BATH), 'xu', 'vay']) {
      expect(ware(id)).toContain('<svg');
      expect(ware(id)).not.toMatch(/NaN|undefined/);
    }
  });

  it('grows the metal toward the outline it should have', () => {
    for (const kind of KINDS) {
      const wide = (cells: number) =>
        knots(kind, Array(CELLS).fill(cells), 100).reduce((sum, k) => sum + k.down - k.up, 0);
      const right = aim(kind, 100).reduce((sum, k) => sum + k.down - k.up, 0);
      expect(Math.abs(wide(1) - right)).toBeLessThan(right * 0.02);
      expect(Math.abs(wide(0.4) - right)).toBeGreaterThan(right * 0.05);
    }
  });

  it('glows brighter the hotter it is', () => {
    const light = [0.1, 0.4, 0.7, 1].map((heat) => glow(heat).reduce((a, b) => a + b, 0));
    expect(light).toEqual([...light].sort((a, b) => a - b));
  });

  it('names a weapon after its best alloy', () => {
    const mix = { metals: ['sat', 'sat', 'than'], grip: 'tre', charm: null, bath: 'nuoc' } as const;
    expect(mainOf(mix.metals)).toBe('thep');
    expect(weaponName('kiem', { ...mix, metals: [...mix.metals] }, 'lua')).toBe('Kiếm thép Lửa');
    expect(mid('Voi Chín Ngà')).toBe('Voi Chín Ngà');
  });
});
