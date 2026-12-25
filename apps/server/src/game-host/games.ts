import type { GameManifest } from '@xomdao/sdk';
import { DAILY_GAMES, serverGames } from '@xomdao/shared';
import type { HostedGame } from './game-host.types.js';

export const GAME_SERVERS = Symbol('GAME_SERVERS');
export const GAME_MANIFESTS = Symbol('GAME_MANIFESTS');

/**
 * Games whose Matches people without a seat may watch: their `view` holds no secret for a `null`
 * viewer, and their client draws a Match its player has no seat in. The list is here and not in
 * the manifests because a manifest is part of the Game's version, which closes the Game until the
 * Hub is deployed too.
 */
const SPECTATOR_GAMES: ReadonlySet<string> = new Set([
  'caro',
  'co-dam',
  'co-tuong',
  'co-vay',
  'co-vua',
  'o-an-quan',
  'rao-lang',
  'thuong-hoi-ngoc',
]);

export const gameServersProvider = {
  provide: GAME_SERVERS,
  useValue: serverGames.map(
    (server): HostedGame => ({
      ...server,
      spectators: SPECTATOR_GAMES.has(server.manifest.id),
      daily: DAILY_GAMES.has(server.manifest.id),
    }),
  ),
};
export const manifestsProvider = {
  provide: GAME_MANIFESTS,
  useValue: serverGames.map(({ manifest }) => manifest) as GameManifest[],
};
