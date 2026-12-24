import { isSolo } from '@xomdao/sdk';
import { CORE_BOARD } from '@xomdao/shared/client';
import type { HubGame } from '../../games.js';
import type { HubIsland } from '../../islands.js';

/** One Island's boards: its Games, by name. */
export interface BoardGroup {
  island: HubIsland;
  games: HubGame[];
}

/** Every Game's board under its Island, in the order of the Sea chart; Islands with no Game are left out. */
export function boardGroups(islands: HubIsland[], games: HubGame[]): BoardGroup[] {
  return islands
    .map((island) => ({
      island,
      games: games
        .filter((g) => g.manifest.island === island.id)
        .sort((a, b) => a.manifest.name.localeCompare(b.manifest.name, 'vi')),
    }))
    .filter((group) => group.games.length > 0);
}

/** What the numbers of a board are. */
export function boardMeasure(board: string, game?: HubGame): string {
  if (board === CORE_BOARD) return 'Kinh nghiệm';
  return game && isSolo(game.manifest) ? 'Điểm cao nhất' : 'Số ván thắng';
}
