import { describe, expect, it, vi } from 'vitest';
import { LEVELS } from '../server/game/levels.js';
import { TIPS, WORDS } from './words.js';

vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) });

describe('the pictures', () => {
  it('each have a name, a riddle and a line of their own', () => {
    expect(Object.keys(WORDS).sort()).toEqual(LEVELS.map(({ id }) => id).sort());
    for (const key of ['name', 'riddle', 'line'] as const) {
      expect(new Set(Object.values(WORDS).map((it) => it[key])).size).toBe(LEVELS.length);
    }
  });

  it('do not give their name away in the riddle', () => {
    for (const { name, riddle } of Object.values(WORDS)) {
      expect(riddle.toLowerCase()).not.toContain(name.toLowerCase());
    }
  });

  it('each come alive', async () => {
    const { ACTS } = await import('./acts.js');
    expect(Object.keys(ACTS).sort()).toEqual(LEVELS.map(({ id }) => id).sort());
  });

  it('have tips only for levels there are', () => {
    for (const id of Object.keys(TIPS)) expect(WORDS[id]).toBeDefined();
  });
});
