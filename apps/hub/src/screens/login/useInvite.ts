import type { RoomPreview } from '@xomdao/shared/client';
import { useEffect, useState } from 'react';
import { hub } from '../../net/hub.js';
import { HubError } from '../../net/store.js';

/** How long after a failed look at the Room the next one comes: the server may be waking. */
const RETRY_MS = 3000;

/** `asking` the server; a Room to show; `gone`; or `unknown`: it answered but could not tell. */
export type Invite = RoomPreview | 'asking' | 'gone' | 'unknown';

/** What the link to Room `code` invites to, asked again until the server answers. */
export function useInvite(code: string): Invite {
  const [invite, setInvite] = useState<Invite>('asking');
  useEffect(() => {
    let live = true;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const ask = () =>
      hub.roomPreview(code).then(
        (room) => live && setInvite(room ?? 'gone'),
        (err: unknown) => {
          if (!live) return;
          if (err instanceof HubError && err.offline) retry = setTimeout(ask, RETRY_MS);
          else setInvite('unknown');
        },
      );
    setInvite('asking');
    void ask();
    return () => {
      live = false;
      clearTimeout(retry);
    };
  }, [code]);
  return invite;
}
