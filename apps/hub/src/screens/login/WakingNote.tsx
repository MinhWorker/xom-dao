import { SignalIcon } from '../../kit/index.js';
import { useWaking } from '../../net/useWaking.js';
import styles from './Login.module.css';

/** Says that the server is being woken once `waiting` has gone on for a while. */
export function WakingNote({ waiting }: { waiting: boolean }) {
  const waking = useWaking(waiting);
  return (
    <p className={styles.waking} role="status">
      {waking && (
        <>
          <SignalIcon size={24} />
          Đang gọi server dậy…
        </>
      )}
    </p>
  );
}
