import { IconArrowLeft, IconBook2, IconEye, IconMenu2 } from '@tabler/icons-react';
import { isSolo } from '@xomdao/sdk';
import { DAILY_GAMES } from '@xomdao/shared/client';
import { useEffect, useRef, useState } from 'react';
import { FullscreenToggle } from '../../display/FullscreenToggle.js';
import {
  canFullscreen,
  displayEnv,
  enterFullscreen,
  exitFullscreen,
  useFullscreen,
} from '../../display/fullscreen.js';
import { gameById } from '../../games.js';
import { Button, Dialog, Menu, Tabs, toast } from '../../kit/index.js';
import { toasts } from '../../kit/toasts.js';
import { hub, useHub } from '../../net/hub.js';
import { ROOM_LOST } from '../../net/store.js';
import { navigate, router } from '../../router.js';
import { SoundToggle } from '../../sound/SoundToggle.js';
import { InviteSheet } from '../friends/InviteSheet.js';
import { homeward } from '../homeward/homeward.js';
import { ago } from '../profile/format.js';
import { RulesPager } from '../rules/RulesPager.js';
import screen from '../Screen.module.css';
import { focusPosition } from '../sea/summary.js';
import { SettingsOverlay } from '../settings/SettingsOverlay.js';
import { copyResult, DAILY_HASH, dayLabel, useDaily } from './daily.js';
import { EmoteBubbles } from './EmoteBubbles.js';
import { EmotePicker } from './EmotePicker.js';
import { GameFrame } from './GameFrame.js';
import { type Table, tableNotices } from './notices.js';
import { Peek } from './Peek.js';
import { type Befriend, BefriendButton, PlayerSlot, Portrait } from './PlayerSlot.js';
import { Results } from './Results.js';
import styles from './Room.module.css';
import { MyPreferences, RoomOptions } from './RoomOptions.js';
import { Scoreboard } from './Scoreboard.js';
import { useSave, useSoloScores } from './soloScores.js';

/** How long the Hub waits for the Game's `done` before showing the results anyway. */
const DONE_FALLBACK_MS = 15000;

export function Room({ code }: { code: string }) {
  const phase = useHub((s) => s.phase);
  const user = useHub((s) => s.user);
  const room = useHub((s) => s.room);
  const match = useHub((s) => s.match);
  const notice = useHub((s) => s.result);
  const closed = useHub((s) => s.closed);
  const friends = useHub((s) => s.friends);
  const [joinError, setJoinError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [frameOpen, setFrameOpen] = useState(false);
  const [doneFor, setDoneFor] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [peeking, setPeeking] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const fullscreen = useFullscreen();
  const [menuOpen, setMenuOpen] = useState(false);
  const [emotesOpen, setEmotesOpen] = useState(false);

  const here = room?.code === code ? room : null;
  const game = here ? gameById(here.gameId) : undefined;
  const solo = !!game && isSolo(game.manifest);
  const scores = useSoloScores(solo ? game.manifest.id : null);
  const freeSave = useSave(solo ? game.manifest.id : null);
  const [tab, setTab] = useState(location.hash === DAILY_HASH ? 'daily' : null);
  /** The day of the challenge on screen; between Matches the challenge is today's. */
  const matchDay = frameOpen ? match?.day : undefined;
  const hasDaily = !!game && DAILY_GAMES.has(game.manifest.id);
  const challenge = useDaily(hasDaily ? game.manifest.id : null, matchDay);
  const loadingDaily = hasDaily && challenge === undefined;
  const daily = !!challenge && (tab ? tab === 'daily' : match?.day !== undefined);
  const save = daily ? challenge.save : freeSave;
  const playing = here?.status === 'playing';
  /** The viewer has a seat; otherwise they watch. */
  const seatedHere = !!here?.seats.some((s) => s?.id === user?.id);
  /** The viewer has no seat and may see the Match: only Games with `spectators` send them a view. */
  const watching =
    playing && !seatedHere && match?.matchId === here.matchId && match.view !== undefined;

  useEffect(() => {
    if (!frameOpen) void exitFullscreen();
  }, [frameOpen]);
  useEffect(() => () => void exitFullscreen(), []);

  /** The corner's buttons, whose place the Game is told. */
  const tools = useRef<HTMLDivElement>(null);

  const triedJoin = useRef(false);
  useEffect(() => {
    if (here) triedJoin.current = true;
    if (phase !== 'online' || here || triedJoin.current) return;
    triedJoin.current = true;
    hub.request('room:join', { roomCode: code }).catch((err: Error) => setJoinError(err.message));
  }, [phase, here, code]);

  /** The solo Game of this Room: should the server lose the Room (a restart), another one opens. */
  const soloGame = useRef<typeof game>(undefined);
  if (solo) soloGame.current = game;
  useEffect(() => {
    if (!closed) return;
    const lost = soloGame.current;
    if (!lost || closed !== ROOM_LOST) return navigate('/', { replace: true, force: true });
    hub
      .request('room:create', { gameId: lost.manifest.id, version: lost.version })
      .then(({ roomCode }) =>
        navigate(`/room/${roomCode}${location.hash}`, { replace: true, force: true }),
      )
      .catch((err: Error) => setJoinError(err.message));
  }, [closed]);

  useEffect(() => {
    if (playing && seatedHere) setFrameOpen(true);
  }, [playing, seatedHere]);
  const toldWatching = useRef(false);
  useEffect(() => {
    if (!watching) return;
    setFrameOpen(true);
    if (!toldWatching.current) toast('Bạn đang xem ván này');
    toldWatching.current = true;
  }, [watching]);

  useEffect(() => {
    if (!playing || !seatedHere) {
      setLeaving(false);
      return;
    }
    const unblock = router?.block(() => setLeaving(true));
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', onUnload);
    return () => {
      unblock?.();
      removeEventListener('beforeunload', onUnload);
    };
  }, [playing, seatedHere]);

  const roster = useRef({ matchId: '', names: new Map<string, string>() });
  if (match && roster.current.matchId !== match.matchId) {
    roster.current = { matchId: match.matchId, names: new Map() };
  }
  for (const seat of here?.seats ?? []) if (seat) roster.current.names.set(seat.id, seat.name);

  const table = useRef<Table | null>(null);
  /** The toast on screen about each of the others: a newer notice replaces it. */
  const toasted = useRef(new Map<string, number>());
  useEffect(() => {
    if (!here || !user || !frameOpen) {
      table.current = null;
      return;
    }
    const now: Table = {
      seats: here.seats,
      playing: here.status === 'playing',
      matchId: match?.matchId ?? null,
      disconnected: match?.disconnectedPlayerIds ?? [],
    };
    const before = table.current;
    table.current = now;
    if (!before) return;
    for (const { player, message, tone } of tableNotices(before, now, user.id)) {
      const shown = toasted.current.get(player);
      if (shown !== undefined) toasts.dismiss(shown);
      toasted.current.set(player, toast(message, tone));
    }
  }, [here, user, match, frameOpen]);

  const over = match?.status === 'over' ? match : null;
  const [fallback, setFallback] = useState<string | null>(null);
  useEffect(() => {
    if (!over) return;
    const timer = setTimeout(() => setFallback(over.matchId), DONE_FALLBACK_MS);
    return () => clearTimeout(timer);
  }, [over]);
  const showResults =
    frameOpen && over !== null && (doneFor === over.matchId || fallback === over.matchId);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Máy chủ gặp lỗi');
    } finally {
      setBusy(false);
    }
  }

  const leave = () =>
    run(async () => {
      if (frameOpen) return homeward.run(() => hub.leaveRoom());
      await hub.leaveRoom();
      navigate('/', { force: true });
    });

  /** Starts a Match; a solo Game goes on from its save unless `fresh`, or plays its challenge. */
  const start = ({ fresh = false, daily = false } = {}) => {
    void enterFullscreen();
    return run(() =>
      hub.request('match:start', {
        version: game?.version ?? '',
        ...(fresh && { fresh }),
        ...(daily && { daily }),
      }),
    );
  };

  if (joinError) {
    return (
      <main className={screen.center}>
        <p className={screen.error}>{joinError}</p>
        <Button sound="close" onClick={() => navigate('/', { replace: true })}>
          Về Bến
        </Button>
      </main>
    );
  }
  if (!here || !user) {
    return (
      <main className={screen.center}>
        <p className={screen.dim}>Đang vào phòng {code}…</p>
      </main>
    );
  }

  const name = game?.manifest.name ?? here.gameId;
  const isHost = here.hostId === user.id;
  const seated = here.seats.filter(Boolean).length;
  const me = here.seats.find((s) => s?.id === user.id);
  const canBot = isHost && game?.manifest.bots === true;
  const minPlayers = game?.manifest.minPlayers ?? 1;
  const watchers = here.watchers ?? [];
  /** The viewer is seated with someone else to talk to: the emotes take fullscreen's place in the corner, which goes to the menu. */
  const company = seatedHere && here.seats.some((s) => s && !s.bot && s.id !== user.id);
  const befriendOf = (id: string): Befriend => {
    const friend = friends.find((f) => f.id === id);
    if (!friend || friend.state === 'incoming') return 'add';
    return friend.state === 'outgoing' ? 'sent' : null;
  };
  const befriend = (userId: string) => void run(() => hub.request('friends:add', { userId }));
  const sit = (seat: number | null) => void run(() => hub.request('room:sit', { seat }));

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${location.origin}/room/${here.code}`);
      toast('Đã chép liên kết phòng', 'success');
    } catch {
      toast(`Mã phòng ${here.code}`);
    }
  };

  const copyDaily = () => {
    const score = challenge?.score ?? scores.last?.score;
    if (game && challenge && score !== undefined) {
      void copyResult(challenge, score, game.manifest);
    }
  };

  return (
    <main className={styles.room}>
      {game && (
        <div className={styles.backdrop} aria-hidden="true">
          <img
            src={game.art.lobby}
            alt=""
            style={{ objectPosition: focusPosition(game.manifest) }}
          />
        </div>
      )}

      <header className={styles.top}>
        <Button
          variant="ghost"
          sound="close"
          className={styles.back}
          onClick={() => void leave()}
          disabled={busy}
        >
          <IconArrowLeft stroke={2} aria-hidden />
          Rời phòng
        </Button>
        {!solo && (
          <h1 className={styles.code}>
            <span className={styles.codeLabel}>Phòng /</span> {here.code}
          </h1>
        )}
        <span className={styles.game}>{name}</span>
        {game && game.rules.length > 0 && (
          <Button variant="ghost" className={styles.rules} onClick={() => setRulesOpen(true)}>
            <IconBook2 stroke={2} aria-hidden />
            Luật chơi
          </Button>
        )}
        <SoundToggle />
      </header>

      {solo ? (
        challenge ? (
          <div className={styles.boards}>
            <Tabs
              label="Cách chơi"
              value={daily ? 'daily' : 'free'}
              onChange={setTab}
              tabs={[
                {
                  id: 'free',
                  label: 'Chơi thường',
                  content: <Scoreboard board={scores.board} limit={8} />,
                },
                {
                  id: 'daily',
                  label: 'Thử thách hôm nay',
                  content: (
                    <Scoreboard
                      board={challenge.ranking}
                      limit={8}
                      title={`Bảng điểm ${dayLabel(challenge.day)}`}
                    />
                  ),
                },
              ]}
            />
          </div>
        ) : (
          <Scoreboard board={scores.board} limit={8} />
        )
      ) : (
        <>
          <ol className={styles.slots} aria-label="Người chơi">
            {here.seats.map((seat, i) => (
              <PlayerSlot
                // biome-ignore lint/suspicious/noArrayIndexKey: seats are positions
                key={i}
                member={seat}
                isHost={seat?.id === here.hostId}
                isMe={seat?.id === user.id}
                canRemove={isHost}
                canAddBot={canBot}
                busy={busy}
                canSit={!playing}
                befriend={seat ? befriendOf(seat.id) : null}
                onSit={() => sit(i)}
                onBefriend={() => seat && befriend(seat.id)}
                onInvite={() => setInviteOpen(true)}
                onAddBot={() => void run(() => hub.request('room:add-bot', {}))}
                onRemove={() => void run(() => hub.request('room:remove-bot', { seat: i }))}
              />
            ))}
          </ol>

          <section className={styles.watchers} aria-label="Khách xem">
            <h2 className={styles.watchersTitle}>
              <IconEye stroke={2} aria-hidden />
              <span className={styles.watchersWord}>Khách xem ·</span> {watchers.length}
            </h2>
            {watchers.length > 0 && (
              <ul className={styles.watcherList}>
                {watchers.map((w) => (
                  <li key={w.id} className={w.id === user.id ? styles.watcherMe : undefined}>
                    <Portrait member={w} className={styles.watcherPicture} />
                    <span className={styles.watcherName}>{w.name}</span>
                    {w.id !== user.id && (
                      <BefriendButton
                        befriend={befriendOf(w.id)}
                        name={w.name}
                        busy={busy}
                        onBefriend={() => befriend(w.id)}
                      />
                    )}
                  </li>
                ))}
              </ul>
            )}
            {me && !playing && (
              <Button
                variant="ghost"
                className={styles.stand}
                disabled={busy}
                onClick={() => sit(null)}
              >
                Đứng xem
              </Button>
            )}
          </section>
        </>
      )}

      <aside className={styles.side}>
        {error && (
          <p className={screen.error} role="alert">
            {error}
          </p>
        )}
        {game && (
          <RoomOptions
            manifest={game.manifest}
            picks={here.options}
            editable={isHost && !busy}
            onChange={(options) => void run(() => hub.request('room:options', { options }))}
          />
        )}
        {game && <MyPreferences manifest={game.manifest} />}
        {watching ? (
          <Button
            variant="primary"
            forward
            sound="enter"
            className={styles.start}
            onClick={() => {
              void enterFullscreen();
              setFrameOpen(true);
            }}
          >
            Xem ván
          </Button>
        ) : !me && !isHost ? (
          <p className={styles.watching}>
            {playing
              ? 'Ván đang chơi. Hết ván, chọn một ghế trống để vào chơi.'
              : 'Bạn đang xem. Chọn một ghế trống để vào chơi.'}
          </p>
        ) : daily && challenge.score !== null ? (
          <>
            <div className={styles.saved}>
              <p>
                <strong>{challenge.score.toLocaleString('vi-VN')} điểm</strong>
                <span>Đã chơi hôm nay</span>
              </p>
            </div>
            <Button variant="primary" className={styles.start} onClick={() => copyDaily()}>
              Chép kết quả
            </Button>
          </>
        ) : isHost ? (
          <>
            {save && (
              <div className={styles.saved}>
                <p>
                  <strong>{save.score.toLocaleString('vi-VN')} điểm</strong>
                  <span>Đã lưu · {ago(save.savedAt, Date.now())}</span>
                </p>
                {!daily && (
                  <Button disabled={busy} onClick={() => setRestarting(true)}>
                    Chơi mới
                  </Button>
                )}
              </div>
            )}
            <Button
              variant="primary"
              forward
              sound="enter"
              className={styles.start}
              disabled={
                busy ||
                !game ||
                seated < minPlayers ||
                (solo && (save === undefined || loadingDaily))
              }
              onClick={() => void start({ daily })}
            >
              {save ? 'Chơi tiếp' : 'Bắt đầu'}
              {!solo && (
                <span className={styles.count}>
                  {seated}/{here.seats.length}
                </span>
              )}
            </Button>
          </>
        ) : (
          <Button
            variant="primary"
            className={styles.start}
            disabled={busy}
            onClick={() => {
              if (!me?.ready) void enterFullscreen();
              void run(() => hub.request('room:ready', { ready: !me?.ready }));
            }}
          >
            {me?.ready ? 'Huỷ sẵn sàng' : 'Sẵn sàng'}
          </Button>
        )}
      </aside>

      {frameOpen && game && (
        <div className={styles.play} data-peek={(showResults && peeking) || undefined}>
          <GameFrame
            gameId={game.manifest.id}
            gameName={name}
            emblem={game.emblem}
            {...(solo && match?.day === undefined && { best: scores.best })}
            buttons={tools}
            covered={menuOpen || emotesOpen || settingsOpen || rulesOpen || leaving}
            onDone={setDoneFor}
          />
          {!solo && <EmoteBubbles me={user.id} />}
          <div className={styles.corner}>
            {showResults && <Peek onPeek={setPeeking} />}
            <div ref={tools} className={styles.tools} data-hud>
              {company ? <EmotePicker onOpenChange={setEmotesOpen} /> : <FullscreenToggle />}
              <SoundToggle />
              <Menu
                label="Menu ván"
                onOpenChange={setMenuOpen}
                trigger={<IconMenu2 stroke={2} aria-hidden />}
                items={[
                  ...(game.rules.length > 0
                    ? [{ label: 'Luật chơi', onSelect: () => setRulesOpen(true) }]
                    : []),
                  { label: 'Cài đặt', onSelect: () => setSettingsOpen(true) },
                  ...(company && (fullscreen || canFullscreen(displayEnv()))
                    ? [
                        {
                          label: fullscreen ? 'Thu nhỏ màn hình' : 'Toàn màn hình',
                          onSelect: () => void (fullscreen ? exitFullscreen() : enterFullscreen()),
                        },
                      ]
                    : []),
                  {
                    label: playing && seatedHere ? 'Rời ván' : 'Về phòng chờ',
                    danger: playing && seatedHere,
                    onSelect: () =>
                      playing && seatedHere ? setLeaving(true) : setFrameOpen(false),
                  },
                ]}
              />
            </div>
          </div>
          {showResults && (
            <Results
              room={here}
              names={roster.current.names}
              result={
                over?.outcome === 'settled'
                  ? (over.result?.seats ?? (notice?.matchId === over.matchId ? notice.seats : null))
                  : null
              }
              solo={
                solo && scores.last
                  ? {
                      ...scores.last,
                      board: matchDay ? (challenge?.ranking ?? null) : scores.board,
                    }
                  : null
              }
              daily={
                matchDay
                  ? { title: `Bảng điểm ${dayLabel(matchDay)}`, onCopy: () => copyDaily() }
                  : null
              }
              saved={over?.outcome === 'saved'}
              me={user.id}
              busy={busy}
              canReplay={!!game && seated >= minPlayers}
              onReplay={() => void start({ daily: matchDay !== undefined })}
              onBack={() => setFrameOpen(false)}
            />
          )}
        </div>
      )}

      <InviteSheet
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        roomCode={here.code}
        onCopyLink={() => void copyLink()}
      />

      {rulesOpen && game && <RulesPager game={game} onClose={() => setRulesOpen(false)} />}
      <SettingsOverlay
        open={settingsOpen}
        game={game?.manifest}
        onClose={() => setSettingsOpen(false)}
      />

      <Dialog
        open={leaving}
        onClose={() => setLeaving(false)}
        look="band"
        kicker="Xác nhận"
        title="Rời ván?"
        actions={
          <>
            <Button onClick={() => setLeaving(false)}>Ở lại</Button>
            <Button
              variant="primary"
              onClick={() => {
                setLeaving(false);
                void leave();
              }}
            >
              Rời
            </Button>
          </>
        }
      >
        <p>{solo ? 'Lượt này được lưu lại để chơi tiếp.' : 'Bạn sẽ bị tính hạng chót.'}</p>
      </Dialog>

      <Dialog
        open={restarting}
        onClose={() => setRestarting(false)}
        look="band"
        kicker="Xác nhận"
        title="Chơi mới?"
        actions={
          <>
            <Button onClick={() => setRestarting(false)}>Thôi</Button>
            <Button
              variant="primary"
              onClick={() => {
                setRestarting(false);
                void start({ fresh: true });
              }}
            >
              Chơi mới
            </Button>
          </>
        }
      >
        <p>Lượt đang lưu sẽ bị xoá.</p>
      </Dialog>
    </main>
  );
}
