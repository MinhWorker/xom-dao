import type { Ranking, RankingEntry } from '@xomdao/shared/client';
import { avatarSrc } from '../harbour/portrait.js';
import styles from './Scoreboard.module.css';

/** The rows to show: the first `limit`, the last of them giving way to yours when you are below. */
export function boardRows({ entries, me }: Ranking, limit: number): RankingEntry[] {
  const top = entries.slice(0, limit);
  if (!me || top.some((e) => e.id === me.id)) return top;
  return [...top.slice(0, limit - 1), me];
}

/** The best scores of a solo Game, or of one day's challenge. */
export function Scoreboard({
  board,
  limit,
  title = 'Bảng điểm',
}: {
  board: Ranking | null;
  limit: number;
  title?: string;
}) {
  const rows = board ? boardRows(board, limit) : [];
  return (
    <section className={styles.board} aria-label={title}>
      <h2 className={styles.title}>{title}</h2>
      {board && rows.length === 0 && <p className={styles.empty}>Chưa ai có điểm.</p>}
      <ol className={styles.rows}>
        {rows.map((entry) => (
          <li key={entry.id} className={entry.id === board?.me?.id ? styles.me : undefined}>
            <span className={styles.rank} data-first={entry.rank === 1 || undefined}>
              {entry.rank}
            </span>
            <img src={avatarSrc(entry.avatar)} alt="" draggable={false} />
            <span className={styles.name}>{entry.name}</span>
            <span className={styles.value}>{entry.value.toLocaleString('vi-VN')}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
