import { BACKGROUNDS, pickArt } from '../../harbour-art/arts.js';
import { SignalIcon } from '../../kit/index.js';
import { useWaking } from '../../net/useWaking.js';
import { useHarbourLook } from '../../settings/harbour.js';
import styles from './Connecting.module.css';

/** Covers the screen with the player's Bến backdrop while the first connection is made. */
export function Connecting() {
  const background = pickArt(BACKGROUNDS, useHarbourLook().background);
  const waking = useWaking(true);

  return (
    <main className={styles.wrap}>
      <img
        className={styles.scene}
        src={background.src}
        style={{ objectPosition: background.position }}
        alt=""
        draggable={false}
      />
      <p className={`${styles.status} glass cut-br`} role="status">
        <SignalIcon size={28} />
        {waking ? 'Đang gọi server dậy…' : 'Đang kết nối…'}
      </p>
    </main>
  );
}
