import type { DailyInfo } from '@xomdao/shared/client';
import { useEffect, useState } from 'react';
import { toast } from '../../kit/index.js';
import { hub, useHub } from '../../net/hub.js';

/** Opens a Room on the challenge of the day: `/room/<code>#daily`. */
export const DAILY_HASH = '#daily';

/** "2026-12-05" as "5/12". */
export const dayLabel = (day: string) => day.split('-').slice(1).map(Number).reverse().join('/');

/** A finished run of a day's challenge, to paste in a chat; its link opens that Game's challenge. */
export function shareText(
  { day, score, rank }: { day: string; score: number; rank?: number },
  { id, name }: { id: string; name: string },
  origin: string,
) {
  return [
    `Thử thách ${name} ${dayLabel(day)}`,
    `🎯 ${score.toLocaleString('vi-VN')} điểm${rank ? ` · hạng ${rank}` : ''}`,
    `${origin}/daily/${id}`,
  ].join('\n');
}

export async function copyResult(
  { day, ranking }: DailyInfo,
  score: number,
  game: { id: string; name: string },
) {
  try {
    const text = shareText({ day, score, rank: ranking.me?.rank }, game, location.origin);
    await navigator.clipboard.writeText(text);
    toast('Đã chép kết quả', 'success');
  } catch {
    toast('Không chép được kết quả', 'danger');
  }
}

/**
 * A Game's challenge of `day` (today by default), asked again after each Match. `undefined` until it
 * is known, `null` where the server has none.
 */
export function useDaily(gameId: string | null, day?: string): DailyInfo | null | undefined {
  const connection = useHub((s) => s.connection);
  const playing = useHub((s) => s.match !== null && s.match.status !== 'over');
  const recorded = useHub((s) => s.result?.matchId);
  const [info, setInfo] = useState<DailyInfo | null | undefined>(undefined);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `connection` and `recorded` only say when to ask again
  useEffect(() => {
    if (!gameId || playing) return;
    let live = true;
    hub
      .request('daily:get', { gameId, ...(day && { day }) })
      .then((reply) => live && setInfo(reply))
      .catch(() => live && setInfo(null));
    return () => {
      live = false;
    };
  }, [gameId, day, playing, connection, recorded]);
  return info;
}
