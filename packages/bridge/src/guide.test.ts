// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { boxAround, boxOver, createGuide, type Guide, gapOf, guideKey } from './guide.js';

const box = { x: 10, y: 10, w: 40, h: 40 };
const frames = (n = 2) => vi.advanceTimersByTime(17 * n);
const root = () =>
  [...document.body.children].map((node) => node.shadowRoot).find((it) => it) ?? null;
const text = () => root()?.querySelector('.text')?.textContent ?? null;
const press = (name: 'next' | 'skip') => {
  vi.advanceTimersByTime(400);
  root()?.querySelector<HTMLButtonElement>(`.${name}`)?.click();
  frames();
};

let guide: Guide | null = null;
const start = (options: Omit<Parameters<typeof createGuide>[0], 'id'>) => {
  guide = createGuide({ id: 'x', ...options });
  frames();
};

beforeEach(() => {
  vi.useFakeTimers();
  history.replaceState(null, '', '/');
  localStorage.clear();
});
afterEach(() => {
  guide?.stop();
  vi.useRealTimers();
});

describe('createGuide', () => {
  it('goes on when a step is done, and is seen once', () => {
    let taps = 0;
    const steps = [
      { text: 'one', at: () => box, done: () => taps > 0 },
      { text: 'two' },
      { text: 'three' },
    ];
    start({ steps });
    expect(text()).toBe('one');
    taps = 1;
    frames();
    expect(text()).toBe('two');
    expect(localStorage.getItem(guideKey('x'))).toBe('1');
    press('next');
    expect(text()).toBe('three');
    press('next');
    expect(text()).toBeNull();
    expect(localStorage.getItem(guideKey('x'))).toBe('done');
    start({ steps });
    expect(text()).toBeNull();
  });

  it('waits, unseen, for its moment and for what it points at', () => {
    let turn = false;
    let at: typeof box | null = null;
    start({ steps: [{ text: 'one', at: () => at, when: () => turn, done: () => false }] });
    expect(text()).toBeNull();
    turn = true;
    frames();
    expect(text()).toBeNull();
    at = box;
    frames();
    expect(text()).toBe('one');
    turn = false;
    frames();
    expect(text()).toBeNull();
  });

  it('takes `change` from when the step was first shown', () => {
    let count = 3;
    let turn = false;
    start({ steps: [{ text: 'one', when: () => turn, change: () => count }, { text: 'two' }] });
    count = 5;
    turn = true;
    frames();
    expect(text()).toBe('one');
    count = 6;
    frames();
    expect(text()).toBe('two');
  });

  it('holds the Game only while there is something to read', () => {
    const hold = vi.fn();
    let done = false;
    start({ hold, steps: [{ text: 'read' }, { text: 'do', done: () => done }] });
    expect(hold).toHaveBeenLastCalledWith(true);
    press('next');
    expect(text()).toBe('do');
    expect(hold).toHaveBeenLastCalledWith(false);
    done = true;
    frames();
    expect(text()).toBeNull();
  });

  it('can be skipped for good', () => {
    start({ steps: [{ text: 'one' }, { text: 'two' }] });
    press('skip');
    expect(text()).toBeNull();
    expect(localStorage.getItem(guideKey('x'))).toBe('done');
  });

  it('spares a player who is past it', () => {
    start({ known: () => true, steps: [{ text: 'one' }] });
    expect(text()).toBeNull();
    expect(localStorage.getItem(guideKey('x'))).toBe('done');
  });

  it('stays away from demos and the Harness unless asked for', () => {
    const steps = [{ text: 'one' }, { text: 'two' }];
    history.replaceState(null, '', '/?demo');
    start({ steps });
    expect(text()).toBeNull();
    history.replaceState(null, '', '/?demo&guide=1');
    start({ steps });
    expect(text()).toBe('two');
    press('next');
    expect(localStorage.getItem(guideKey('x'))).toBeNull();
  });
});

describe('boxes', () => {
  it('are made around points', () => {
    expect(boxAround({ x: 50, y: 40 }, 20, 10)).toEqual({ x: 40, y: 35, w: 20, h: 10 });
    const points = [
      { x: 0, y: 0 },
      { x: 30, y: 0 },
      { x: 0, y: 40 },
    ];
    expect(boxOver(points, 5)).toEqual({ x: -5, y: -5, w: 40, h: 50 });
    expect(gapOf(points)).toBe(30);
  });
});
