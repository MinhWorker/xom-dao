import { describe, expect, it } from 'vitest';
import { Position, START } from '../server/game/xiangqi.js';
import { checkers, crosses, lost } from './present.js';

/** A board from the pieces of a FEN. */
const board = (placement: string) =>
  placement.replaceAll('/', '').replace(/\d/g, (n) => '.'.repeat(Number(n)));
const at = (name: string) => (9 - Number(name[1])) * 9 + name.charCodeAt(0) - 97;

describe('lost', () => {
  it('is empty at the start', () => {
    expect(lost(START, true)).toEqual([]);
    expect(lost(START, false)).toEqual([]);
  });

  it('lists what is missing, best first', () => {
    const now = START.replace('p', '.').replace('r', '.').replace('c', '.');
    expect(lost(now, false)).toEqual(['r', 'c', 'p']);
    expect(lost(now, true)).toEqual([]);
  });
});

describe('checkers', () => {
  it('finds each kind of attacker', () => {
    for (const [placement, king, from] of [
      ['4k4/9/9/9/9/9/9/4R4/9/3K5', 'e9', 'e2'],
      ['4k4/9/4p4/9/9/9/9/4C4/9/3K5', 'e9', 'e2'],
      ['4k4/9/3N5/9/9/9/9/9/9/3K5', 'e9', 'd7'],
      ['4k4/2N6/9/9/9/9/9/9/9/3K5', 'e9', 'c8'],
      ['4k4/4P4/9/9/9/9/9/9/9/3K5', 'e9', 'e8'],
      ['3Pk4/9/9/9/9/9/9/9/9/3K5', 'e9', 'd9'],
      ['4k4/9/9/9/9/9/9/9/3p5/3K5', 'd0', 'd1'],
    ] as const) {
      const now = board(placement);
      expect(checkers(now, at(king))).toEqual([at(from)]);
      expect(Position.from(now, king === 'd0' ? 'r' : 'b').inCheck()).toBe(true);
    }
  });

  it('minds what is in between: no screen, two screens, a hobbled horse', () => {
    for (const placement of [
      '4k4/4p4/9/9/9/9/9/4R4/9/3K5',
      '4k4/9/9/9/9/9/9/4C4/9/3K5',
      '4k4/4p4/4p4/9/9/9/9/4C4/9/3K5',
      '4k4/3p5/3N5/9/9/9/9/9/9/3K5',
      '4k4/9/4P4/9/9/9/9/9/9/3K5',
    ]) {
      const now = board(placement);
      expect(checkers(now, at('e9'))).toEqual([]);
      expect(Position.from(now, 'b').inCheck()).toBe(false);
    }
  });
});

describe('crosses', () => {
  it('is a soldier going over the river, either way', () => {
    expect(crosses('P', at('c4'), at('c5'))).toBe(true);
    expect(crosses('p', at('c5'), at('c4'))).toBe(true);
    expect(crosses('P', at('c5'), at('c6'))).toBe(false);
    expect(crosses('R', at('c4'), at('c5'))).toBe(false);
  });
});
