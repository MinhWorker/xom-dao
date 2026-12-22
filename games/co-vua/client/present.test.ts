import { describe, expect, it } from 'vitest';
import { checkers, continues, lost } from './present.js';

/** A board from the piece placement of a FEN. */
const board = (placement: string) =>
  placement.replaceAll('/', '').replace(/\d/g, (n) => '.'.repeat(Number(n)));
const sq = (name: string) => (8 - Number(name[1])) * 8 + name.charCodeAt(0) - 97;

describe('lost', () => {
  it('is empty at the start', () => {
    const start = board('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR');
    expect(lost(start, true)).toEqual([]);
    expect(lost(start, false)).toEqual([]);
  });

  it('lists what is missing, best first', () => {
    const now = board('r1b1kbnr/ppp2ppp/8/8/8/8/PPPPPPPP/RNBQKBNR');
    expect(lost(now, false)).toEqual(['q', 'n', 'p', 'p']);
    expect(lost(now, true)).toEqual([]);
  });

  it('does not count a promoted pawn as taken', () => {
    const now = board('4k3/8/8/8/8/8/PPPPPP2/QNBQKBNR');
    expect(lost(now, true)).toEqual(['R', 'P']);
  });
});

describe('checkers', () => {
  it('finds each kind of attacker', () => {
    for (const [placement, king, from] of [
      ['4k3/8/8/8/8/8/8/4R1K1', 'e8', 'e1'],
      ['4k3/8/8/1B6/8/8/8/6K1', 'e8', 'b5'],
      ['4k3/8/8/8/4Q3/8/8/6K1', 'e8', 'e4'],
      ['4k3/8/3N4/8/8/8/8/6K1', 'e8', 'd6'],
      ['4k3/3P4/8/8/8/8/8/6K1', 'e8', 'd7'],
      ['4k3/8/8/8/8/8/5p2/6K1', 'g1', 'f2'],
    ] as const)
      expect(checkers(board(placement), sq(king))).toEqual([sq(from)]);
  });

  it('stops at a piece in between and does not wrap round the edge', () => {
    expect(checkers(board('4k3/4p3/8/8/8/8/8/4R1K1'), sq('e8'))).toEqual([]);
    expect(checkers(board('8/7R/k7/8/8/8/8/6K1'), sq('a6'))).toEqual([]);
    expect(checkers(board('8/8/k7/7P/8/8/8/6K1'), sq('a6'))).toEqual([]);
  });

  it('finds both pieces of a double check', () => {
    const found = checkers(board('4k3/8/3N4/8/8/8/8/4R1K1'), sq('e8'));
    expect(found.sort((a, b) => a - b)).toEqual([sq('d6'), sq('e1')]);
  });
});

describe('continues', () => {
  const played = (sans: string[], players: [string, string] = ['a', 'b']) => ({ players, sans });

  it('takes the same moves, and later ones, as the same Match', () => {
    expect(continues(played(['e4', 'e5']), played(['e4', 'e5']))).toBe(true);
    expect(continues(played(['e4']), played(['e4', 'e5']))).toBe(true);
  });

  it('knows a new Match by its moves or its sides', () => {
    expect(continues(played(['e4', 'e5']), played([]))).toBe(false);
    expect(continues(played(['e4']), played(['d4', 'd5']))).toBe(false);
    expect(continues(played(['e4']), played(['e4'], ['b', 'a']))).toBe(false);
  });
});
