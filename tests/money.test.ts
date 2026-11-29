import { describe, it, expect } from 'vitest';
import { toMinor, fromMinor, sumMinor, applyRate, formatMoney } from '../shared/money.js';

describe('money (integer minor units)', () => {
  it('converts major<->minor exactly', () => {
    expect(toMinor(1234.56)).toBe(123456);
    expect(fromMinor(123456)).toBe(1234.56);
    expect(toMinor(0.1 + 0.2)).toBe(30); // no float drift at the boundary
  });

  it('sums without drift', () => {
    expect(sumMinor([10, 20, 33])).toBe(63);
  });

  it('applies a rate with half-up rounding', () => {
    expect(applyRate(100000, 0.08)).toBe(8000);
    expect(applyRate(12345, 0.1)).toBe(1235); // 1234.5 -> 1235
  });

  it('formats signed amounts and never relies on colour alone', () => {
    expect(formatMoney(-5000, 'fr')).toContain('−');
    expect(formatMoney(5000, 'fr', { signed: true })).toContain('+');
    expect(formatMoney(100000, 'fr', { decimals: 0 })).not.toContain(',');
  });
});
