import { SignalIcon } from '../../kit/index.js';
import { useWakingLine } from '../waking/useWakingLine.js';
import { WakingLine } from '../waking/WakingLine.js';
import styles from './Login.module.css';

/** Says that the server is being woken once `waiting` has gone on for a while. */
export function WakingNote({ waiting }: { waiting: boolean }) {
  const line = useWakingLine(waiting);
  return (
    <p className={styles.waking} role="status">
      {line && (
        <>
          <SignalIcon size={24} />
          <WakingLine line={line} />
        </>
      )}
    </p>
  );
}
