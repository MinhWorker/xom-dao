import { useEffect, useSyncExternalStore } from 'react';
import { useHub } from '../../net/hub.js';
import { NEWS } from '../../news/index.js';
import { localDay, opensItself } from '../../news/news.js';
import { newsMemory } from '../../settings/news.js';
import { homeward } from '../homeward/homeward.js';

/** How long the Bến is in sight before the news comes up over it. */
const BEAT_MS = 500;

/** The news comes up by itself at most once while the page is open. */
let done = false;

/** As `RotateNotice` decides that a phone is held upright. */
const upright =
  typeof matchMedia === 'function'
    ? matchMedia('(orientation: portrait) and (pointer: coarse) and (max-width: 600px)')
    : undefined;

function watchUpright(listener: () => void) {
  upright?.addEventListener('change', listener);
  return () => upright?.removeEventListener('change', listener);
}

/**
 * Opens the news over the Bến once a page load, when nothing else wants the player: no Room, invite,
 * reason for a closed Room, loading screen or other dialog. `shown` is whether it is open already.
 */
export function useNewsItself(shown: boolean, open: () => void) {
  const free = useHub((s) => s.phase === 'online' && !s.room && !s.invite && !s.closed);
  const arrived = useSyncExternalStore(homeward.subscribe, homeward.snapshot) === null;
  const held = !useSyncExternalStore(watchUpright, () => upright?.matches ?? false);

  useEffect(() => {
    if (shown) done = true;
    if (done || !free || !arrived || !held) return;
    const timer = setTimeout(() => {
      if (document.querySelector('dialog[open]')) return;
      done = true;
      if (opensItself(NEWS, newsMemory.getState(), localDay())) open();
    }, BEAT_MS);
    return () => clearTimeout(timer);
  }, [shown, free, arrived, held, open]);
}
