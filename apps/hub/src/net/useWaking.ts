import { useEffect, useState } from 'react';

/** How long the server may take before it is assumed to be waking from a cold start. */
const COLD_START_MS = 2500;

/** Whether what the player waits for (`waiting`) takes so long that the server must be waking up. */
export function useWaking(waiting: boolean): boolean {
  const [waking, setWaking] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setWaking(true), COLD_START_MS);
    return () => {
      clearTimeout(timer);
      setWaking(false);
    };
  }, [waiting]);
  return waking;
}
