import { describe, expect, it } from 'vitest';
import { hasMoreBelow, nearestPage, pageLabel } from './pager.js';

describe('nearestPage', () => {
  it('rounds the scroll position to a page and stays in range', () => {
    expect(nearestPage(0, 400, 5)).toBe(0);
    expect(nearestPage(190, 400, 5)).toBe(0);
    expect(nearestPage(210, 400, 5)).toBe(1);
    expect(nearestPage(1600, 400, 5)).toBe(4);
    expect(nearestPage(9000, 400, 5)).toBe(4);
    expect(nearestPage(-400, 400, 5)).toBe(1);
  });

  it('is page 0 before the scroller has a size', () => {
    expect(nearestPage(300, 0, 5)).toBe(0);
    expect(nearestPage(300, 400, 0)).toBe(0);
  });
});

describe('hasMoreBelow', () => {
  it('is true until the scroller reaches its end, give or take a few pixels', () => {
    const at = (scrollTop: number) => ({ scrollTop, clientHeight: 100, scrollHeight: 180 });
    expect(hasMoreBelow(at(0))).toBe(true);
    expect(hasMoreBelow(at(78.5))).toBe(false);
    expect(hasMoreBelow({ scrollTop: 0, clientHeight: 100, scrollHeight: 100 })).toBe(false);
  });
});

describe('pageLabel', () => {
  it('counts from one', () => {
    expect(pageLabel(1, 6)).toBe('2 trên 6');
  });
});
