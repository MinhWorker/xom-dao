import { useEffect, useState } from 'react';
import { LINES } from './lines.js';

/** How long the server may take before it is assumed to be waking from a cold start. */
const COLD_START_MS = 2500;
/** How long each line stays. */
const LINE_MS = 8000;

/** What to tell a player whose wait (`waiting`) is so long that the server must be waking up; `null` before that. */
export function useWakingLine(waiting: boolean): string | null {
  const [line, setLine] = useState<string | null>(null);
  useEffect(() => {
    if (!waiting) return;
    let shown = 0;
    const show = () => {
      setLine(LINES[shown++ % LINES.length] ?? null);
      timer = setTimeout(show, LINE_MS);
    };
    let timer = setTimeout(show, COLD_START_MS);
    return () => {
      clearTimeout(timer);
      setLine(null);
    };
  }, [waiting]);
  return line;
}
