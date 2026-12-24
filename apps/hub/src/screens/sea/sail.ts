import type { HubGame } from '../../games.js';
import { hub } from '../../net/hub.js';
import { type NavigateOptions, navigate } from '../../router.js';

/** Makes a Room of a Game and goes to it; rejects with a message to show. */
export async function sail({ manifest, version }: HubGame, options?: NavigateOptions, hash = '') {
  const { roomCode } = await hub.request('room:create', { gameId: manifest.id, version });
  navigate(`/room/${roomCode}${hash}`, options);
}

export const sailError = (err: unknown) => (err instanceof Error ? err.message : 'Máy chủ gặp lỗi');
