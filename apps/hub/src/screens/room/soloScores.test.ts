// @vitest-environment jsdom
import type { Ranking, RankingEntry } from '@xomdao/shared/client';
import { describe, expect, it } from 'vitest';
import { boardRows } from './Scoreboard.js';
import { soloVerdict } from './soloScores.js';

const entry = (id: string, rank: number) => ({ id, name: id, rank, value: 100 - rank });
const board = (ids: string[], me: ReturnType<typeof entry> | null) =>
  ({
    board: 'ban-trung',
    entries: ids.map((id, i) => entry(id, i + 1)),
    me,
  }) as unknown as Ranking;
const ids = (rows: RankingEntry[]) => rows.map((row) => row.id);

describe('solo scores', () => {
  it('calls only a higher score a record', () => {
    expect(soloVerdict({ score: 10, before: 0 })).toBe('record');
    expect(soloVerdict({ score: 10, before: 10 })).toBe('done');
    expect(soloVerdict({ score: 0, before: 0 })).toBe('done');
  });

  it('shows the top of the board, and you in its last row when you are below', () => {
    expect(ids(boardRows(board(['a', 'b', 'c', 'd'], null), 3))).toEqual(['a', 'b', 'c']);
    expect(ids(boardRows(board(['a', 'b', 'c', 'd'], entry('b', 2)), 3))).toEqual(['a', 'b', 'c']);
    expect(ids(boardRows(board(['a', 'b', 'c', 'd'], entry('z', 9)), 3))).toEqual(['a', 'b', 'z']);
  });
});
