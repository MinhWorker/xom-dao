import { IconX } from '@tabler/icons-react';
import { type RefObject, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { gameById, type HubGame } from '../../games.js';
import { HUB_EMBLEM } from '../../islands.js';
import { Button, Emblem, Icon, Toggle } from '../../kit/index.js';
import { useModal } from '../../kit/modal.js';
import { rovingKeyDown } from '../../kit/roving.js';
import { NEWS } from '../../news/index.js';
import {
  dateLabel,
  firstEntry,
  isUnread,
  localDay,
  type NewsBlock,
  type NewsEntry,
} from '../../news/news.js';
import { newsMemory, useNewsMemory } from '../../settings/news.js';
import { playSound } from '../../sound/index.js';
import { sail, sailError } from '../sea/sail.js';
import { Gallery } from './Gallery.js';
import styles from './NewsPanel.module.css';

const gameOf = ({ gameId }: NewsEntry) => (gameId ? gameById(gameId) : undefined);

/** The Game's art, or the Hub's Emblem for news of no Game. */
function Thumb({ entry }: { entry: NewsEntry }) {
  const game = gameOf(entry);
  return (
    <span className={styles.thumb} aria-hidden="true">
      {game ? (
        <img src={game.art.thumb} alt="" decoding="async" draggable={false} />
      ) : (
        <Emblem markup={HUB_EMBLEM} size={36} />
      )}
    </span>
  );
}

function Block({ block, onPick }: { block: NewsBlock; onPick(id: string): void }) {
  if (block.kind === 'text') return <p>{block.text}</p>;
  if (block.kind === 'points') {
    return (
      <ul className={styles.points}>
        {block.items.map(({ head, text }) => (
          <li key={head}>
            <strong>{head}:</strong> {text}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul className={styles.links}>
      {NEWS.filter(({ id }) => block.ids.includes(id)).map((entry) => (
        <li key={entry.id}>
          <button
            type="button"
            className={styles.link}
            onClick={() => {
              playSound('click');
              onPick(entry.id);
            }}
          >
            <Emblem markup={gameOf(entry)?.emblem ?? HUB_EMBLEM} size={32} />
            {gameOf(entry)?.manifest.name ?? entry.title}
          </button>
        </li>
      ))}
    </ul>
  );
}

function Play({ game, onError }: { game: HubGame; onError(message: string): void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="primary"
      className={styles.play}
      disabled={busy}
      onClick={() => {
        setBusy(true);
        onError('');
        sail(game).catch((err) => {
          onError(sailError(err));
          setBusy(false);
        });
      }}
    >
      Chơi ngay
    </Button>
  );
}

function News({ titleId, onClose }: { titleId: string; onClose(): void }) {
  const base = useId();
  const memory = useNewsMemory();
  const [selected, setSelected] = useState(() => firstEntry(NEWS, memory)?.id);
  const [error, setError] = useState('');
  const list = useRef<HTMLDivElement>(null);
  const today = localDay();
  const entry = NEWS.find(({ id }) => id === selected);
  const game = entry && gameOf(entry);

  useEffect(() => newsMemory.meet(NEWS.map(({ id }) => id)), []);
  useEffect(() => {
    if (selected) newsMemory.read(selected);
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  const pick = (id: string) => {
    setSelected(id);
    setError('');
  };

  return (
    <div className={styles.frame}>
      <div className={styles.side}>
        <h2 id={titleId} className={styles.title}>
          <span className={styles.kicker}>Đình</span>
          Sự kiện
        </h2>
        <div
          ref={list}
          role="tablist"
          aria-orientation="vertical"
          aria-labelledby={titleId}
          className={styles.list}
          onKeyDown={(e) => rovingKeyDown(e, '[role="tab"]')}
        >
          {NEWS.map((item) => {
            const on = item.id === selected;
            const unread = !on && isUnread(item, memory);
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`${base}-tab-${item.id}`}
                aria-selected={on}
                aria-controls={`${base}-page`}
                tabIndex={on ? 0 : -1}
                className={styles.card}
                onClick={() => {
                  if (!on) playSound('click');
                  pick(item.id);
                }}
              >
                <Thumb entry={item} />
                <span className={styles.cardText}>
                  <span className={styles.kind}>{item.kind}</span>
                  <span className={styles.cardTitle}>{item.title}</span>
                </span>
                {unread && <span className={styles.dot} role="img" aria-label="Chưa đọc" />}
              </button>
            );
          })}
        </div>
        <div className={styles.quiet}>
          <Toggle
            label="Hôm nay không hiện lại"
            checked={memory.quietDay === today}
            onChange={(on) => newsMemory.hush(on ? today : null)}
          />
        </div>
      </div>

      {entry && (
        <div
          role="tabpanel"
          id={`${base}-page`}
          aria-labelledby={`${base}-tab-${entry.id}`}
          className={styles.page}
        >
          <header className={styles.head}>
            <div className={styles.name}>
              <span className={styles.facts}>
                <span className={styles.kind}>{entry.kind}</span>
                <time dateTime={entry.date}>{dateLabel(entry.date)}</time>
              </span>
              <h3>{entry.title}</h3>
            </div>
            {game && <Play key={entry.id} game={game} onError={setError} />}
          </header>
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <div className={styles.scroll} key={entry.id}>
            <div className={styles.flow}>
              <Gallery pictures={entry.pictures} label={entry.title} />
              <div className={styles.text}>
                {entry.body.map((block, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: blocks are static positions
                  <Block key={i} block={block} onPick={pick} />
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
      <button type="button" className={styles.close} aria-label="Đóng" onClick={onClose}>
        <Icon icon={IconX} size={28} />
      </button>
    </div>
  );
}

export interface NewsPanelProps {
  open: boolean;
  /** Escape, the backdrop or the close button: the panel asks to close. */
  onClose(): void;
  /** The Đình: the panel grows out of it and gives it the focus back. */
  from: RefObject<HTMLElement | null>;
}

/** The news as a big modal `<dialog>`: a card for each entry on the left, the chosen one's page on the right. */
export function NewsPanel({ open, onClose, from }: NewsPanelProps) {
  const modal = useModal(open, onClose);
  const titleId = useId();
  const [leaving, setLeaving] = useState(false);
  const { ref } = modal;

  useLayoutEffect(() => {
    if (!open) return;
    setLeaving(true);
    const spot = from.current?.getBoundingClientRect();
    if (!spot) return;
    const share = (at: number, whole: number) => `${Math.round((at / whole) * 100)}%`;
    ref.current?.style.setProperty(
      'transform-origin',
      `${share(spot.x + spot.width / 2, innerWidth)} ${share(spot.y + spot.height / 2, innerHeight)}`,
    );
  }, [open, from, ref]);

  useEffect(() => {
    if (!open) return;
    ref.current
      ?.querySelector<HTMLElement>('[aria-selected="true"]')
      ?.focus({ preventScroll: true });
  }, [open, ref]);

  const dismiss = () => {
    playSound('close');
    onClose();
  };

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: a tap on the backdrop is a pointer shortcut; Escape and the close button are the keyboard routes
    <dialog
      {...modal}
      className={`${styles.panel} glass cut-br`}
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
      onClose={(e) => {
        modal.onClose(e);
        setLeaving(false);
        from.current?.focus({ preventScroll: true });
      }}
    >
      {(open || leaving) && <News titleId={titleId} onClose={dismiss} />}
    </dialog>
  );
}
