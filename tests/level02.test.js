// Level 2 · Statistics: the same reference values as quant-trading-math/tests/test_level02.py.
import { describe, expect, it } from 'bun:test';
import { correlation, olsBeta, olsBetaOneVariable, olsFit, rSquared } from '../src/qtmath/level02_statistics.js';

describe('2.3 OLS regression', () => {
  it('finds the hedge ratio and the fit', () => {
    expect(olsBetaOneVariable([1, 2, 3, 4], [2, 4, 6, 8])).toBeCloseTo(2, 12);
    const f = olsFit([1, 2, 3, 4], [3, 5, 7, 9]);
    expect(f.alpha).toBeCloseTo(1, 10); expect(f.beta).toBeCloseTo(2, 10); expect(f.r2).toBeCloseTo(1, 10);
  });
  it('matches qtmath.ols_fit on noisy data', () => {
    const f = olsFit([1, 2, 3, 4, 5], [2.1, 3.9, 6.2, 7.8, 10.1]);
    expect(f.alpha).toBeCloseTo(0.05, 10); expect(f.beta).toBeCloseTo(1.99, 10); expect(f.r2).toBeCloseTo(0.9973053289, 9);
  });
  it('matches qtmath.ols_beta with two variables and an intercept', () => {
    const b = olsBeta([[1, 2], [2, 1], [3, 5], [4, 3], [5, 8]], [3, 4, 9, 8, 14], true);
    expect(b[0]).toBeCloseTo(0.16428571, 7); expect(b[1]).toBeCloseTo(1.325, 9); expect(b[2]).toBeCloseTo(0.91071429, 7);
  });
  it('agrees with the one-variable formula once the data is centred', () => {
    const x = [0.3, -1.2, 0.8, 2.1, -0.4, 1.5], y = [0.9, -1.5, 1.0, 3.3, -0.2, 2.4], mx = x.reduce((a, b) => a + b) / 6, my = y.reduce((a, b) => a + b) / 6;
    expect(olsBeta(x.map(v => v - mx), y.map(v => v - my))[0]).toBeCloseTo(olsBetaOneVariable(x, y), 12);
  });
});

describe('2.4 correlation and R²', () => {
  it('is zero for X and X² although they depend on each other', () => { const x = [-3, -2, -1, 0, 1, 2, 3]; expect(correlation(x, x.map(v => v * v))).toBeCloseTo(0, 12); });
  it('hits the extremes', () => { expect(correlation([1, 2, 3], [2, 4, 6])).toBeCloseTo(1, 12); expect(correlation([1, 2, 3], [6, 4, 2])).toBeCloseTo(-1, 12); });
  it('matches qtmath.correlation', () => expect(correlation([1, 2, 3, 4, 5], [2, 1, 4, 3, 5])).toBeCloseTo(0.8, 12));
  it('gives R² of 1 for a perfect fit and 0 for the mean', () => { expect(rSquared([1, 2, 3], [1, 2, 3])).toBe(1); expect(rSquared([1, 2, 3], [2, 2, 2])).toBeCloseTo(0, 12); });
});
