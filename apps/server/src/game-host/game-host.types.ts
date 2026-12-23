import type { AnyGameServer, MatchResult, OpenedSave, RoomSeat } from '@xomdao/sdk';
import type { MatchTimer, RoomOptions } from '@xomdao/shared';

export interface MatchStart {
  matchId: string;
  roomCode: string;
  gameId: string;
  lastResult: MatchResult | null;
  players: RoomSeat[];
  options: RoomOptions;
  /** The run a solo Match goes on with. */
  save?: OpenedSave | null;
}

export type MatchStatus = 'loading' | 'playing' | 'over';
/** `saved`: a solo Match its player can go on with. */
export type MatchOutcome = 'settled' | 'aborted' | 'saved';

export interface MatchState {
  matchId: string;
  roomCode: string;
  gameId: string;
  status: MatchStatus;
  outcome?: MatchOutcome;
  disconnectedPlayerIds: string[];
  /** The seats whose Game has loaded this Match (bots from the start). */
  readyPlayerIds: string[];
  timer: MatchTimer | null;
  /** A Realtime Match's last snapshot: the tick it is from. */
  tick?: number;
  result?: MatchResult;
}

/** A Game server with the hash of the code it was built from (`scripts/game-version.mjs`). */
export type HostedGame = AnyGameServer & { version: string };
