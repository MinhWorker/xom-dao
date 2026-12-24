import {
  type BridgeCorner,
  type BridgeInit,
  bridgeInit,
  createGameHost,
  type GameHost,
  windowPort,
} from '@xomdao/bridge';
import { isSolo } from '@xomdao/sdk';
import { type RefObject, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { gameById } from '../../games.js';
import { Button } from '../../kit/index.js';
import { hub, useHub } from '../../net/hub.js';
import { HubError } from '../../net/store.js';
import { graphics, useGraphics } from '../../settings/graphics.js';
import { preferences } from '../../settings/preferences.js';
import { recentGames } from '../../settings/recent.js';
import { sounds, useSoundState } from '../../sound/index.js';
import { homeward } from '../homeward/homeward.js';
import { loadingSeats, MatchLoading } from './MatchLoading.js';
import styles from './Room.module.css';

const LOADING_EXIT_MS = 260;

/** The Game follows the Hub's volume, mute, music and effects levels, its graphics level and the player's preferences for it. */
const settings = () => {
  const { volume, muted, music, effects } = sounds.getState();
  const game = gameById(hub.getState().room?.gameId ?? '');
  return {
    volume,
    muted,
    music,
    effects,
    graphics: graphics.getState().level,
    ...(game && { preferences: preferences.of(game.manifest) }),
  };
};

/**
 * What the buttons cover of the Game from its top right corner, in the Game's own px: the HUD
 * scale zooms the Hub around the iframe, not inside it.
 */
function cornerOf(buttons: HTMLElement, frame: HTMLIFrameElement): BridgeCorner | undefined {
  const from = buttons.getBoundingClientRect();
  const over = frame.getBoundingClientRect();
  const inside = frame.contentWindow?.innerWidth;
  if (!inside || !over.width || !from.width) return undefined;
  const scale = inside / over.width;
  return {
    width: Math.max(0, Math.ceil((over.right - from.left) * scale)),
    height: Math.max(0, Math.ceil((from.bottom - over.top) * scale)),
  };
}

/** The last `view` of each Match the Game was shown, as the Match ended without one. */
const lastViews = new Map<string, unknown>();

/**
 * What `init` tells the Game, from the store as it is now. A Match that is over keeps its last
 * view, so the Game redraws how it ended.
 */
function currentInit(best: number | undefined, corner?: BridgeCorner): BridgeInit | null {
  const { user, room, match } = hub.getState();
  if (!user || !room) return null;
  const view = match && (match.view ?? lastViews.get(match.matchId));
  return bridgeInit({
    user,
    room,
    match: match && (view === undefined ? match : { ...match, view }),
    settings: { ...settings(), ...(corner && { corner }) },
    ...(best !== undefined && { best }),
  });
}

/** Forwards a Game's `send` as `match:move`; the server's refusal goes back to the Game. */
async function forward(event: string, data: unknown) {
  const match = hub.getState().match;
  if (!match) return { ok: false as const, error: 'Ván không còn nữa' };
  try {
    await hub.request('match:move', { matchId: match.matchId, event, payload: data });
    return { ok: true as const };
  } catch (err) {
    if (!(err instanceof HubError) || err.offline) throw err;
    return { ok: false as const, error: err.message };
  }
}

/** Tells the server a player's Game is loaded for the current Match, once per Match; it waits for no watcher. */
function reportReady(reported: { current: string | null }) {
  const { match: current, room, user } = hub.getState();
  if (!room?.seats.some((seat) => seat?.id === user?.id)) return;
  if (!current || current.status === 'over' || reported.current === current.matchId) return;
  reported.current = current.matchId;
  hub.request('match:ready', { matchId: current.matchId }).catch(() => {
    reported.current = null;
  });
}

export interface GameFrameProps {
  gameId: string;
  gameName: string;
  /** The Game's `hub/emblem.svg`, shown while the Match loads. */
  emblem: string;
  /** The player's best score so far, in a solo Game. */
  best?: number;
  /** The Hub's buttons over the Game's top right, which the Game keeps clear of. */
  buttons: RefObject<HTMLElement | null>;
  /** A menu, dialog or page of the Hub is open over the Game: a solo Game stands still meanwhile. */
  covered: boolean;
  /** The Game's end-of-match animation is over for this Match. */
  onDone(matchId: string): void;
}

/**
 * The Game's iframe and the Hub's side of its Bridge. It answers each `ready` with `init`,
 * reports `match:ready` once per Match, passes every `match:state` on as a `message`, and sends
 * a fresh `init` after a reconnect or when the next Match starts in the same iframe.
 */
export function GameFrame({
  gameId,
  gameName,
  emblem,
  best,
  buttons,
  covered,
  onDone,
}: GameFrameProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const host = useRef<GameHost | null>(null);
  const reported = useRef<string | null>(null);
  const initedFor = useRef('');
  const [ready, setReady] = useState(false);
  const [progress, setProgress] = useState(0);
  const [refused, setRefused] = useState(false);
  /** `covered`, and until what covered the Game has closed. */
  const [held, setHeld] = useState(false);
  const heldRef = useRef(held);
  heldRef.current = held;
  const match = useHub((s) => s.match);
  const connection = useHub((s) => s.connection);
  const room = useHub((s) => s.room);
  const meId = useHub((s) => s.user?.id ?? '');
  const soundState = useSoundState();
  const { level: graphicsLevel, hudScale, margin, frame: shape } = useGraphics();
  const saved = useSyncExternalStore(preferences.subscribe, preferences.getState);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const bestRef = useRef(best);
  bestRef.current = best;

  const initKey = () => {
    const { match: m, connection: c } = hub.getState();
    return `${m?.matchId ?? ''}:${c}`;
  };
  const corner = () =>
    buttons.current && frame.current ? cornerOf(buttons.current, frame.current) : undefined;
  const sendInit = (game: GameHost) => {
    const init = currentInit(bestRef.current, corner());
    if (!init) return;
    initedFor.current = initKey();
    game.init(init);
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: the Bridge lives as long as the iframe
  useEffect(() => {
    const target = frame.current?.contentWindow;
    if (!target) return;
    const game = createGameHost({
      port: windowPort(target),
      send: forward,
      onReady() {
        setReady(true);
        sendInit(game);
        if (heldRef.current) game.menu(true);
        reportReady(reported);
      },
      onProgress: setProgress,
      onDone() {
        const current = hub.getState().match;
        if (current) onDoneRef.current(current.matchId);
      },
      onMismatch: () => setRefused(true),
    });
    host.current = game;
    const onVisibility = () => game.visibility(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      game.close();
      host.current = null;
    };
  }, []);

  const matchId = match?.matchId;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new Match or connection needs a new init
  useEffect(() => {
    if (!ready || !host.current || initedFor.current === initKey()) return;
    sendInit(host.current);
    reportReady(reported);
  }, [ready, matchId, connection]);

  useEffect(() => {
    if (matchId) recentGames.add(gameId);
  }, [matchId, gameId]);

  const sendSettings = () => {
    const covered = corner();
    host.current?.settings({ ...settings(), ...(covered && { corner: covered }) });
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: the rest only say when to resend
  useEffect(() => {
    if (ready) sendSettings();
  }, [ready, soundState, graphicsLevel, hudScale, margin, shape, saved]);

  // The buttons come and go (fullscreen) and the screen turns.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `sendSettings` reads what it sends anew
  useEffect(() => {
    if (!ready || !buttons.current || !frame.current) return;
    const watch = new ResizeObserver(sendSettings);
    watch.observe(buttons.current);
    watch.observe(frame.current);
    return () => watch.disconnect();
  }, [ready]);

  useEffect(() => {
    if (match?.view !== undefined) {
      lastViews.clear();
      lastViews.set(match.matchId, match.view);
    }
    if (ready && match) host.current?.message('match:state', match);
  }, [ready, match]);

  useEffect(() => {
    if (ready) host.current?.menu(held);
  }, [ready, held]);

  // Keys go to the Game only while its iframe has the focus, and a closing dialog gives the focus back
  // to the menu's button: the Game takes it once nothing is open.
  useEffect(() => {
    if (covered) {
      frame.current?.blur();
      setHeld(true);
      return;
    }
    if (!held) return;
    let next = 0;
    const release = () => {
      if (document.querySelector('dialog:modal') || homeward.snapshot()) {
        next = requestAnimationFrame(release);
        return;
      }
      setHeld(false);
      if (hub.getState().match?.status !== 'over') frame.current?.focus({ preventScroll: true });
    };
    release();
    return () => cancelAnimationFrame(next);
  }, [covered, held]);

  const loading = refused || !ready || match?.status === 'loading';
  const [loadingShown, setLoadingShown] = useState(loading);
  useEffect(() => {
    if (loading) {
      setLoadingShown(true);
      return;
    }
    const timer = setTimeout(() => setLoadingShown(false), LOADING_EXIT_MS);
    return () => clearTimeout(timer);
  }, [loading]);

  const game = gameById(gameId);
  const solo = !!game && isSolo(game.manifest);
  const seats = loadingSeats(
    room?.seats ?? [],
    meId,
    ready ? 1 : progress,
    match?.readyPlayerIds ?? [],
    match?.disconnectedPlayerIds ?? [],
  );

  return (
    <div className={styles.stage}>
      <iframe
        ref={frame}
        className={styles.frame}
        data-held={(held && solo) || undefined}
        src={`/games/${gameId}/`}
        title={gameName}
        allow="autoplay; fullscreen"
      />
      {loadingShown && (
        <MatchLoading
          gameName={gameName}
          emblem={emblem}
          seats={seats}
          meId={meId}
          leaving={!loading}
        >
          {refused ? (
            <>
              <p>Cần bản Hub mới</p>
              <Button variant="primary" onClick={() => location.reload()}>
                Tải lại
              </Button>
            </>
          ) : null}
        </MatchLoading>
      )}
    </div>
  );
}
