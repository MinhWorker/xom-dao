import type { GameManifest, Island } from '@xomdao/sdk';
import { describe, expect, it } from 'vitest';
import type { HubGame } from '../../games.js';
import type { HubIsland } from '../../islands.js';
import { boardGroups, boardMeasure } from './boards.js';

const game = (id: string, name: string, island: Island, maxPlayers = 2) =>
  ({
    manifest: { id, name, island, minPlayers: 1, maxPlayers } as GameManifest,
  }) as HubGame;
const island = (id: Island) => ({ id, name: id }) as HubIsland;

describe('boards of the Bảng vàng', () => {
  it('groups Games by Island in the Islands’ order, by name, without empty Islands', () => {
    const groups = boardGroups(
      [island('co'), island('xuc-xac'), island('bai')],
      [
        game('tien-len', 'Tiến Lên', 'bai'),
        game('co-vua', 'Cờ Vua', 'co'),
        game('co-dam', 'Cờ Đam', 'co'),
      ],
    );
    expect(groups.map((g) => [g.island.id, g.games.map((x) => x.manifest.id)])).toEqual([
      ['co', ['co-dam', 'co-vua']],
      ['bai', ['tien-len']],
    ]);
  });

  it('says what a board counts', () => {
    expect(boardMeasure('core')).toBe('Kinh nghiệm');
    expect(boardMeasure('caro', game('caro', 'Caro', 'co'))).toBe('Số ván thắng');
    expect(boardMeasure('vot-rac', game('vot-rac', 'Vớt Rác', 'nao-nhiet', 1))).toBe(
      'Điểm cao nhất',
    );
  });
});
