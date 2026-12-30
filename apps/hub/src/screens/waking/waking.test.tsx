// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LINES } from './lines.js';
import { useWakingLine } from './useWakingLine.js';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('useWakingLine', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('says nothing at first, goes round the lines while the wait goes on and stops with it', () => {
    const host = document.createElement('div');
    const root = createRoot(host);
    const Probe = ({ waiting }: { waiting: boolean }) => useWakingLine(waiting);
    act(() => root.render(<Probe waiting />));
    act(() => void vi.advanceTimersByTime(2000));
    expect(host.textContent).toBe('');
    act(() => void vi.advanceTimersByTime(1000));
    for (const line of [...LINES, LINES[0]]) {
      expect(host.textContent).toBe(line);
      act(() => void vi.advanceTimersByTime(8000));
    }
    act(() => root.render(<Probe waiting={false} />));
    expect(host.textContent).toBe('');
    act(() => root.unmount());
  });
});
