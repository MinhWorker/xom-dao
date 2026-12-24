import type { Island } from '@xomdao/sdk';
import type { HubGame, SoonGame } from '../../games.js';

/** One card on the Sea chart. `game` is set when the Game can be played. */
export interface ChartCard {
  id: string;
  name: string;
  emblem: string;
  game?: HubGame;
  /** The screen's art while the card is focused. */
  splash: string;
  /** The art inside the card, if the Game has its own. */
  picture?: string;
}

/** How many Games "Chơi gần đây" shows at most. */
export const RECENT_SHOWN = 4;

/** The Games played last, latest first, without those this build does not ship. */
export function recentCards(ids: string[], games: HubGame[]): HubGame[] {
  return ids.flatMap((id) => games.find((g) => g.manifest.id === id) ?? []).slice(0, RECENT_SHOWN);
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'vi');

/** An Island's cards: its playable Games, then its Games to come (with the Island's art), each by name. */
export function islandCards(
  island: Island,
  games: HubGame[],
  soon: SoonGame[],
  islandArt: string,
): ChartCard[] {
  const made = games
    .filter((g) => g.manifest.island === island)
    .map((game) => ({
      id: game.manifest.id,
      name: game.manifest.name,
      emblem: game.emblem,
      game,
      splash: game.art.lobby,
      picture: game.art.card,
    }));
  const later = soon
    .filter((s) => s.manifest.island === island)
    .map(({ manifest, emblem }) => ({
      id: manifest.id,
      name: manifest.name,
      emblem,
      splash: islandArt,
    }));
  return [...made.sort(byName), ...later.sort(byName)];
}
