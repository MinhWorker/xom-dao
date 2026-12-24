import { IconChevronLeft, IconChevronRight, IconTrophy } from '@tabler/icons-react';
import { CORE_BOARD, levelOf, type RankingEntry } from '@xomdao/shared/client';
import { useEffect, useRef, useState } from 'react';
import { GAMES, gameById } from '../../games.js';
import { BACKGROUNDS, pickArt } from '../../harbour-art/arts.js';
import { ISLANDS } from '../../islands.js';
import { Button, Choice, Emblem, Icon } from '../../kit/index.js';
import { rovingKeyDown } from '../../kit/roving.js';
import { useHub } from '../../net/hub.js';
import { navigate } from '../../router.js';
import { useHarbourLook } from '../../settings/harbour.js';
import { playSound } from '../../sound/index.js';
import { FriendsSheet } from '../friends/FriendsSheet.js';
import { avatarSrc, frameSrc } from '../harbour/portrait.js';
import { boardLabel } from '../profile/format.js';
import { focusPosition } from '../sea/summary.js';
import { boardGroups, boardMeasure } from './boards.js';
import styles from './Rankings.module.css';
import { useRanking } from './useRanking.js';

const GROUPS = boardGroups(ISLANDS, GAMES);

const SCOPES = [
  { value: 'all', label: 'Mọi người' },
  { value: 'friends', label: 'Bạn bè' },
];

/** The board shown last, so coming back from a profile shows it again. */
const last = { board: CORE_BOARD, friends: false };

/** Someone's place. Yours and your friends' open their profile. */
function Row({ entry, board, mine }: { entry: RankingEntry; board: string; mine: boolean }) {
  const friend = useHub((s) => s.friends.some((f) => f.id === entry.id && f.state === 'friend'));
  const body = (
    <>
      <span className={styles.rank}>{entry.rank}</span>
      <span className={styles.portrait} aria-hidden="true">
        <img src={avatarSrc(entry.avatar)} alt="" draggable={false} />
        <img src={frameSrc(entry.frame)} alt="" draggable={false} />
      </span>
      <span className={styles.name}>{entry.name}</span>
      {board === CORE_BOARD && (
        <span className={styles.level}>Cấp {levelOf(entry.value).level}</span>
      )}
      <span className={styles.value}>{entry.value.toLocaleString('vi-VN')}</span>
      <span className={styles.open} aria-hidden="true">
        {(mine || friend) && <Icon icon={IconChevronRight} size={20} />}
      </span>
    </>
  );
  const shared = { className: styles.row, 'data-rank': entry.rank, 'data-me': mine || undefined };
  if (!mine && !friend) return <div {...shared}>{body}</div>;
  return (
    <button
      type="button"
      {...shared}
      onClick={() => {
        playSound('click');
        navigate(mine ? '/profile' : `/profile/${encodeURIComponent(entry.id)}`);
      }}
    >
      {body}
    </button>
  );
}

/**
 * `/rankings`: the Bảng vàng. The boards down the left (everyone's experience, then each Game's by
 * Island) and the chosen one's top players, of the whole Xóm or of your friends. Your own row stays
 * under the list when you are below it. Escape goes back to the Bến.
 */
export function Rankings() {
  const meId = useHub((s) => s.user?.id);
  const [board, setBoard] = useState(last.board);
  const [friends, setFriends] = useState(last.friends);
  const [neighbours, setNeighbours] = useState(false);
  const { ranking, error, friendCount } = useRanking(board, friends);
  const look = useHarbourLook();
  const rail = useRef<HTMLElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const game = gameById(board);
  const backdrop = game
    ? { src: game.art.lobby, position: focusPosition(game.manifest) }
    : pickArt(BACKGROUNDS, look.background);
  const below =
    ranking?.me && !ranking.entries.some((e) => e.id === ranking.me?.id) ? ranking.me : null;

  useEffect(() => {
    rail.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: another board starts from its top
  useEffect(() => {
    list.current?.scrollTo({ top: 0, behavior: 'instant' });
  }, [board, friends]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) navigate('/');
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  const pick = (id: string) => {
    if (id === board) return;
    playSound('flip');
    last.board = id;
    setBoard(id);
  };
  const boardButton = (id: string) => ({
    type: 'button' as const,
    className: styles.board,
    'aria-current': id === board || undefined,
    tabIndex: id === board ? 0 : -1,
    onClick: () => pick(id),
  });

  return (
    <main className={styles.rankings}>
      <div className={styles.backdrop} aria-hidden="true">
        <img
          key={backdrop.src}
          src={backdrop.src}
          style={{ objectPosition: backdrop.position }}
          alt=""
          decoding="async"
        />
      </div>

      <header className={styles.top}>
        <button
          type="button"
          className={styles.back}
          aria-label="Về Bến"
          onClick={() => {
            playSound('close');
            navigate('/');
          }}
        >
          <Icon icon={IconChevronLeft} />
        </button>
        <h1 className={styles.title}>
          <span className={styles.kicker}>Bến</span>
          Bảng vàng
        </h1>
        <div className={styles.scope}>
          <Choice
            label="Xếp hạng trong"
            hideLabel
            options={SCOPES}
            value={friends ? 'friends' : 'all'}
            onChange={(value) => {
              last.friends = value === 'friends';
              setFriends(last.friends);
            }}
          />
        </div>
      </header>

      <nav
        ref={rail}
        className={styles.boards}
        aria-label="Bảng"
        onKeyDown={(e) => rovingKeyDown(e, 'button')}
      >
        <button {...boardButton(CORE_BOARD)}>
          <span className={styles.boardIcon}>
            <Icon icon={IconTrophy} />
          </span>
          <span className={styles.boardName}>{boardLabel(CORE_BOARD)}</span>
        </button>
        {GROUPS.map(({ island, games }) => (
          <section key={island.id} aria-label={`Đảo ${island.name}`}>
            <h2 className={styles.group}>{island.name}</h2>
            {games.map(({ manifest, emblem }) => (
              <button key={manifest.id} {...boardButton(manifest.id)}>
                <span className={styles.boardIcon}>
                  <Emblem markup={emblem} />
                </span>
                <span className={styles.boardName}>{manifest.name}</span>
              </button>
            ))}
          </section>
        ))}
      </nav>

      <section className={styles.sheet} aria-labelledby="ranking-board">
        <header className={styles.head}>
          <h2 id="ranking-board">{boardLabel(board, game?.manifest.name)}</h2>
          <span className={styles.measure}>{boardMeasure(board, game)}</span>
        </header>
        {ranking && ranking.entries.length > 0 && (
          <ol ref={list} className={styles.rows} key={`${board} ${friends}`}>
            {ranking.entries.map((entry) => (
              <li key={entry.id}>
                <Row entry={entry} board={board} mine={entry.id === meId} />
              </li>
            ))}
          </ol>
        )}
        {ranking?.entries.length === 0 && (
          <div className={styles.empty}>
            <Icon icon={IconTrophy} size={48} />
            <p>{friends ? 'Chưa có bạn bè nào lên bảng.' : 'Chưa ai lên bảng.'}</p>
          </div>
        )}
        {!ranking && (
          <p className={styles.note} role={error ? 'alert' : undefined}>
            {error || 'Đang tải…'}
          </p>
        )}
        {below && (
          <div className={styles.below}>
            <Row entry={below} board={board} mine />
          </div>
        )}
        {friends && friendCount === 0 && (
          <Button className={styles.add} onClick={() => setNeighbours(true)}>
            Thêm bạn
          </Button>
        )}
      </section>
      <FriendsSheet open={neighbours} onClose={() => setNeighbours(false)} />
    </main>
  );
}
