import type { Ranking } from '@xomdao/shared/client';
import { useEffect, useState } from 'react';
import { hub, useHub } from '../../net/hub.js';

/**
 * A board, of everyone or of your friends and you. One already seen shows at once and is asked again
 * behind it; `ranking` is `null` until the first answer.
 */
export function useRanking(board: string, friends: boolean) {
  const connection = useHub((s) => s.connection);
  const friendCount = useHub((s) => s.friends.filter((f) => f.state === 'friend').length);
  const [seen, setSeen] = useState<Record<string, Ranking>>({});
  const [failed, setFailed] = useState<{ key: string; message: string } | null>(null);
  const key = `${board} ${friends}`;

  // biome-ignore lint/correctness/useExhaustiveDependencies: `connection` and `friendCount` only say when to ask again
  useEffect(() => {
    let live = true;
    hub
      .request('ranking:get', { board, friends })
      .then((reply) => {
        if (!live) return;
        setSeen((now) => ({ ...now, [key]: reply }));
        setFailed(null);
      })
      .catch((err: unknown) => {
        if (!live) return;
        setFailed({ key, message: err instanceof Error ? err.message : 'Máy chủ gặp lỗi' });
      });
    return () => {
      live = false;
    };
  }, [board, friends, key, connection, friendCount]);

  const ranking = seen[key] ?? null;
  return { ranking, error: !ranking && failed?.key === key ? failed.message : '', friendCount };
}
