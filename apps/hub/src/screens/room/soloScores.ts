import type { Ranking, SaveInfo } from '@xomdao/shared/client';
import { useEffect, useRef, useState } from 'react';
import { hub, useHub } from '../../net/hub.js';

/** Your score in the solo Match on screen, once it is settled. */
export interface SoloScore {
  score: number;
  /** Your best before it; 0 for the first. */
  before: number;
}

/** What the end of a solo Match is called. */
export function soloVerdict({ score, before }: SoloScore): 'record' | 'done' {
  return score > before ? 'record' : 'done';
}

/** A solo Game's board and your best in it; asked again each time a run is recorded. */
export function useSoloScores(gameId: string | null) {
  const meId = useHub((s) => s.user?.id);
  const match = useHub((s) => s.match);
  const recorded = useHub((s) => s.result?.matchId);
  const connection = useHub((s) => s.connection);
  const [ranking, setRanking] = useState<Ranking | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `recorded` and `connection` only say when to ask again
  useEffect(() => {
    if (!gameId) return;
    let live = true;
    hub
      .request('ranking:get', { board: gameId })
      .then((reply) => live && setRanking(reply))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [gameId, recorded, connection]);

  const board = ranking?.board === gameId ? ranking : null;
  const daily = match?.day !== undefined;
  const mine = match?.result?.seats.find((s) => s.player === meId)?.score;
  const best = useRef({ matchId: '', before: 0, value: 0 });
  const now = best.current;
  if (match && match.matchId !== now.matchId) {
    now.matchId = match.matchId;
    now.before = now.value;
  }
  now.value = Math.max(now.value, board?.me?.value ?? 0);
  if (match?.status !== 'over') now.before = now.value;
  const last: SoloScore | null =
    match?.status === 'over' && mine !== undefined ? { score: mine, before: now.before } : null;
  // A run of the day's challenge is not one of these.
  if (last && !daily) now.value = Math.max(now.value, last.score);
  return { board, best: now.value, last };
}

/** Your saved run of a solo Game; asked again after each Match. `undefined` until it is known. */
export function useSave(gameId: string | null) {
  const connection = useHub((s) => s.connection);
  const playing = useHub((s) => s.match !== null && s.match.status !== 'over');
  const [save, setSave] = useState<SaveInfo | null | undefined>(undefined);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `connection` only says when to ask again
  useEffect(() => {
    if (!gameId || playing) return;
    let live = true;
    setSave(undefined);
    hub
      .request('save:get', { gameId })
      .then((reply) => live && setSave(reply.save))
      .catch(() => live && setSave(null));
    return () => {
      live = false;
    };
  }, [gameId, playing, connection]);
  return save;
}
