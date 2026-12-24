import { DAILY_GAMES } from '@xomdao/shared/client';
import { useEffect, useRef, useState } from 'react';
import { gameById } from '../../games.js';
import { Button } from '../../kit/index.js';
import { useHub } from '../../net/hub.js';
import { navigate } from '../../router.js';
import screen from '../Screen.module.css';
import { sail, sailError } from '../sea/sail.js';
import { DAILY_HASH } from './daily.js';

/** A shared result's link: opens a Room of the Game on its challenge of the day. */
export function DailyLink({ gameId }: { gameId: string }) {
  const online = useHub((s) => s.phase === 'online');
  const room = useHub((s) => s.room);
  const [error, setError] = useState('');
  const tried = useRef(false);

  useEffect(() => {
    if (!online || tried.current) return;
    tried.current = true;
    const game = gameById(gameId);
    if (!game || !DAILY_GAMES.has(gameId)) navigate('/', { replace: true });
    else if (room?.gameId === gameId) {
      navigate(`/room/${room.code}${DAILY_HASH}`, { replace: true });
    } else sail(game, { replace: true }, DAILY_HASH).catch((err) => setError(sailError(err)));
  }, [online, room, gameId]);

  return (
    <main className={screen.center}>
      {error ? (
        <>
          <p className={screen.error}>{error}</p>
          <Button sound="close" onClick={() => navigate('/', { replace: true })}>
            Về Bến
          </Button>
        </>
      ) : (
        <p className={screen.dim}>Đang mở thử thách…</p>
      )}
    </main>
  );
}
