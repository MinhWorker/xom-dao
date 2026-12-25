import { describe, expect, it } from 'vitest';
import { clockOf, moved, why } from './present.js';

describe('the page', () => {
  it('shows the time', () => {
    expect(clockOf(0)).toBe('0:00');
    expect(clockOf(30 * 75)).toBe('1:15');
    expect(clockOf(30 * 3661)).toBe('1:01:01');
  });

  it('says why a digit is certain', () => {
    expect(why(5, null)).toContain('chỉ còn vừa số 5');
    expect(why(5, 3)).toContain('hàng');
    expect(why(5, 12)).toContain('cột');
    expect(why(5, 26)).toContain('khối');
  });

  it('moves round the edges', () => {
    expect(moved(0, 'ArrowUp')).toBe(72);
    expect(moved(8, 'ArrowRight')).toBe(0);
    expect(moved(40, 'ArrowDown')).toBe(49);
    expect(moved(40, 'x')).toBeNull();
  });
});
