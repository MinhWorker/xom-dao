// @vitest-environment jsdom
import { seededRng } from '@xomdao/sdk';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LINES, OPENING, wakingLines } from './lines.js';
import { useWakingLine } from './useWakingLine.js';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('wakingLines', () => {
  it('opens with the same lines, then tells every other one before any comes back', () => {
    const next = wakingLines(seededRng(1));
    expect(OPENING.map(() => next(0))).toEqual([...OPENING]);
    const all = LINES.map((line) => line.text).sort();
    const long = 60 * 60_000;
    const first = LINES.map(() => next(long));
    const second = LINES.map(() => next(long));
    expect([...first].sort()).toEqual(all);
    expect([...second].sort()).toEqual(all);
    expect(second[0]).not.toBe(first.at(-1));
  });

  it('keeps the lines about a long wait for a long wait', () => {
    const next = wakingLines(seededRng(2));
    const early = new Set(LINES.filter((line) => line.from === 0).map((line) => line.text));
    for (const _ of OPENING) next(0);
    for (let i = 0; i < 30; i++) expect(early).toContain(next(10_000));
  });
});

describe('useWakingLine', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('says nothing at first, changes lines while the wait goes on and stops with it', () => {
    const host = document.createElement('div');
    const root = createRoot(host);
    const Probe = ({ waiting }: { waiting: boolean }) => useWakingLine(waiting);
    act(() => root.render(<Probe waiting />));
    act(() => void vi.advanceTimersByTime(2000));
    expect(host.textContent).toBe('');
    act(() => void vi.advanceTimersByTime(1000));
    expect(host.textContent).toBe(OPENING[0]);
    act(() => void vi.advanceTimersByTime(5000));
    expect(host.textContent).toBe(OPENING[1]);
    act(() => root.render(<Probe waiting={false} />));
    expect(host.textContent).toBe('');
    act(() => root.unmount());
  });
});
