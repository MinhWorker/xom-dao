import { useHub } from '../../net/hub.js';
import { EMOTE_SHOW_MS } from '../../net/store.js';
import { useEmotesHidden } from '../../settings/emotes.js';
import { useGraphics } from '../../settings/graphics.js';
import { avatarSrc, frameSrc } from '../harbour/portrait.js';
import styles from './EmoteBubbles.module.css';
import { emoteBubbles } from './emotes.js';

/** The emotes sent in the last moments, over the Game: who, their picture and their words. Taps go through. */
export function EmoteBubbles({ me }: { me: string }) {
  const shown = useHub((s) => s.emotes);
  const seats = useHub((s) => s.room?.seats);
  const hidden = useEmotesHidden();
  const { level } = useGraphics();

  return (
    <ul className={styles.bubbles} aria-live="polite" aria-label="Biểu cảm vừa gửi">
      {emoteBubbles(shown, seats ?? [], me, hidden).map((b) => (
        <li
          key={b.key}
          className={`${styles.bubble} cut-br`}
          data-mine={b.mine || undefined}
          style={{ animationDuration: `${EMOTE_SHOW_MS}ms` }}
        >
          <span className={styles.portrait} aria-hidden="true">
            <img src={avatarSrc(b.avatar)} alt="" />
            <img src={frameSrc(b.frame)} alt="" />
          </span>
          <span className={styles.text}>
            <span className={styles.name}>{b.name}</span>
            <span className={styles.words}>{b.words}</span>
          </span>
          <picture>
            <source media="(prefers-reduced-motion: reduce)" srcSet={b.still} />
            <img
              className={styles.emote}
              src={level === 'low' ? b.still : b.src}
              alt=""
              width={50}
              height={50}
            />
          </picture>
        </li>
      ))}
    </ul>
  );
}
