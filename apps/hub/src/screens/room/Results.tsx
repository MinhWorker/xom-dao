import type { MatchResultNotice, Ranking, RoomState } from '@xomdao/shared/client';
import { useEffect, useRef } from 'react';
import { Button, Chip, CutPanel } from '../../kit/index.js';
import { playSound } from '../../sound/index.js';
import styles from './Results.module.css';
import { Scoreboard } from './Scoreboard.js';
import { type SoloScore, soloVerdict } from './soloScores.js';

type Places = MatchResultNotice['seats'];

export type Outcome = 'win' | 'lose' | 'draw';

const VERDICT: Record<Outcome, string> = { win: 'Thắng', lose: 'Thua', draw: 'Hoà' };

/** Every seat shares first place. */
const isDraw = (seats: Places) => seats.length > 1 && seats.every((s) => s.place === 1);

/** How the Match went for `me`; `null` when they had no seat in it. */
export function outcomeFor(seats: Places, me: string): Outcome | null {
  const mine = seats.find((s) => s.player === me);
  if (!mine) return null;
  if (isDraw(seats)) return 'draw';
  return mine.place === 1 ? 'win' : 'lose';
}

export interface ResultsProps {
  room: RoomState;
  /** Everyone who sat in the Match, by id: those who left are no longer in `room`. */
  names: ReadonlyMap<string, string>;
  /** Each seat's place; `null` for an aborted Match. */
  result: Places | null;
  /** The score of a solo Match, shown instead of places. */
  solo?: (SoloScore & { board: Ranking | null }) | null;
  /** The solo Match was a run of this day's challenge, which is played once. */
  daily?: { title: string; onCopy(): void } | null;
  /** The solo Match is saved to go on with, not over. */
  saved?: boolean;
  me: string;
  busy: boolean;
  /** Enough people are seated to play again. */
  canReplay: boolean;
  onReplay(): void;
  onBack(): void;
}

/** The end of a Match, over the Game: how it went, each seat's place, then play again or go back. */
export function Results({
  room,
  names,
  result,
  solo = null,
  daily = null,
  saved = false,
  me,
  busy,
  canReplay,
  onReplay,
  onBack,
}: ResultsProps) {
  const seated = new Map(room.seats.flatMap((s) => (s ? [[s.id, s.name] as const] : [])));
  const seats = [...(result ?? [])].sort((a, b) => a.place - b.place);
  const host = room.hostId === me;
  const outcome = result ? outcomeFor(seats, me) : null;
  const draw = isDraw(seats);
  const record = solo && !daily && soloVerdict(solo) === 'record';
  const played = useRef(false);

  useEffect(() => {
    if (played.current || !outcome || outcome === 'draw') return;
    played.current = true;
    if (!solo || record) playSound(outcome);
  }, [outcome, solo, record]);

  return (
    <div className={styles.overlay} data-hud>
      <CutPanel
        label={result ? 'Kết quả' : saved ? 'Đã lưu' : 'Ván đã huỷ'}
        className={styles.panel}
      >
        {solo && (
          <>
            <h2 className={styles.verdict} data-outcome={record ? 'win' : undefined}>
              {solo.score.toLocaleString('vi-VN')} điểm
            </h2>
            {!daily && (record || solo.before > 0) && (
              <p className={styles.empty}>
                {record ? 'Kỷ lục mới!' : `Kỷ lục ${solo.before.toLocaleString('vi-VN')}`}
              </p>
            )}
            <Scoreboard board={solo.board} limit={3} title={daily?.title} />
          </>
        )}
        {outcome && !solo && (
          <h2 className={styles.verdict} data-outcome={outcome}>
            {VERDICT[outcome]}
          </h2>
        )}
        {solo || saved ? null : result ? (
          <ol className={styles.places}>
            {seats.map((seat) => (
              <li
                key={seat.player}
                className={seat.player === me ? styles.me : undefined}
                data-first={seat.place === 1 || undefined}
              >
                <span className={styles.place}>{seat.place}</span>
                <span className={styles.name}>
                  {seated.get(seat.player) ?? names.get(seat.player) ?? 'Người chơi'}
                </span>
                {!seated.has(seat.player) && <Chip>Đã rời</Chip>}
                {seat.score !== undefined && <Chip>{seat.score.toLocaleString('vi-VN')} điểm</Chip>}
                {seat.place === 1 && (
                  <Chip tone={draw ? undefined : 'accent'}>{draw ? 'Hoà' : 'Thắng'}</Chip>
                )}
              </li>
            ))}
          </ol>
        ) : (
          <p className={styles.empty}>Ván không có kết quả.</p>
        )}
        <div className={styles.actions}>
          <Button onClick={onBack}>Về phòng chờ</Button>
          {daily && !saved ? (
            solo && (
              <Button variant="primary" onClick={daily.onCopy}>
                Chép kết quả
              </Button>
            )
          ) : host ? (
            <Button variant="primary" onClick={onReplay} disabled={busy || !canReplay}>
              {saved ? 'Chơi tiếp' : 'Chơi lại'}
            </Button>
          ) : (
            <span className={styles.wait}>Chờ chủ phòng</span>
          )}
        </div>
      </CutPanel>
    </div>
  );
}
