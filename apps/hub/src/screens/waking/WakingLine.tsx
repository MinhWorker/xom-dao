import { OPENING } from './lines.js';
import styles from './WakingLine.module.css';

/** One line of the wait for the server. A screen reader hears only that the server is being woken, once. */
export function WakingLine({ line }: { line: string }) {
  return (
    <>
      <span className={styles.spoken}>{OPENING[0]}</span>
      <span key={line} className={styles.line} aria-hidden="true">
        {line}
      </span>
    </>
  );
}
