// Level 2 · Statistics: the same reference values as quant-trading-math/tests/test_level02.py.
import { describe, expect, it } from 'bun:test';
import {
  bonferroniAlpha, correlation, expectedFalseWins, olsBeta, olsBetaOneVariable, olsFit, periodsForTStat, probAtLeastOneFalseWin, rSquared,
  requiredSampleSize, sampleStandardError, sharpePValue, sharpeTStat, standardError, testsForFalseWinProb,
} from '../src/qtmath/level02_statistics.js';

describe('2.1 standard error', () => {
  it('needs 4x the data to halve the error', () => expect(standardError(1, 400)).toBeCloseTo(standardError(1, 100) / 2, 12));
  it('matches the reference values', () => { expect(standardError(0.02, 100)).toBeCloseTo(0.002, 12); expect(standardError(1, 4)).toBeCloseTo(0.5, 12); expect(standardError(1, 16)).toBeCloseTo(0.25, 12); });
  it('measures it on a sample with ddof = 1', () => expect(sampleStandardError([1, 2, 3, 4, 5])).toBeCloseTo(Math.sqrt(2.5 / 5), 12));
  it('finds the sample size for a target error', () => expect(requiredSampleSize(1, 0.05)).toBeCloseTo(400, 9));
});

describe('2.2 t-stat of a Sharpe', () => {
  it('gives the sheet number: monthly 0.2 over 36 months is t = 1.2', () => { expect(sharpeTStat(0.2, 36)).toBeCloseTo(1.2, 12); expect(sharpeTStat(0.2, 36)).toBeLessThan(1.96); });
  it('gives the interview number: annual 1 over 4 years is t = 2', () => expect(sharpeTStat(1, 4)).toBeCloseTo(2, 12));
  it('turns it into a p-value', () => { expect(sharpePValue(1, 4)).toBeCloseTo(0.0455, 4); expect(sharpePValue(1, 4, false)).toBeCloseTo(0.02275, 4); });
  it('finds the track record needed', () => { expect(periodsForTStat(1, 2)).toBeCloseTo(4, 12); expect(periodsForTStat(0.2, 2)).toBeCloseTo(100, 9); });
  it('matches qtmath on the numbers the scene quotes', () => {
    expect(sharpeTStat(0.69, 3)).toBeCloseTo(1.1951150572, 9); expect(sharpePValue(0.69, 3)).toBeCloseTo(0.2320420798, 6); expect(periodsForTStat(0.69, 2)).toBeCloseTo(8.4015963033, 9);
    expect(sharpePValue(0.5, 10)).toBeCloseTo(0.113846298, 6); expect(periodsForTStat(0.5, 2)).toBeCloseTo(16, 9); expect(sharpeTStat(2, 0.25)).toBeCloseTo(1, 12);
  });
});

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
  it('matches qtmath on noisy data, and R² from the fit is the correlation squared', () => {
    const x = [-2, -1, 0.5, 1, 2.2], y = x.map((v, i) => 0.6 * v + [0.3, -0.2, 0.1, -0.4, 0.2][i]);
    expect(correlation(x, y)).toBeCloseTo(0.956872939, 9); expect(olsFit(x, y).r2).toBeCloseTo(0.9156058215, 9); expect(olsFit(x, y).r2).toBeCloseTo(correlation(x, y) ** 2, 12);
  });
  it('gives R² of 1 for a perfect fit and 0 for the mean', () => { expect(rSquared([1, 2, 3], [1, 2, 3])).toBe(1); expect(rSquared([1, 2, 3], [2, 2, 2])).toBeCloseTo(0, 12); });
});

describe('2.5 multiple testing', () => {
  it('gives the sheet number: 20 tests at 5% is a 64% chance of a fake winner', () => { expect(probAtLeastOneFalseWin(20, 0.05)).toBeCloseTo(0.6415, 4); expect(probAtLeastOneFalseWin(20, 0.05).toFixed(2)).toBe('0.64'); });
  it('counts the fake winners to expect', () => { expect(expectedFalseWins(20, 0.05)).toBeCloseTo(1, 12); expect(expectedFalseWins(100, 0.05)).toBeCloseTo(5, 12); });
  it('handles the edges', () => { expect(probAtLeastOneFalseWin(0, 0.05)).toBe(0); expect(probAtLeastOneFalseWin(1, 0.05)).toBeCloseTo(0.05, 12); });
  it('is fixed by the Bonferroni bar', () => { expect(bonferroniAlpha(0.05, 20)).toBeCloseTo(0.0025, 12); expect(probAtLeastOneFalseWin(20, bonferroniAlpha(0.05, 20))).toBeLessThan(0.05); });
  it('reaches a coin flip after about 13.5 tests', () => expect(testsForFalseWinProb(0.5, 0.05)).toBeCloseTo(13.51, 2));
  it('matches qtmath on the numbers the scene quotes', () => { expect(probAtLeastOneFalseWin(400, 0.05)).toBeCloseTo(0.9999999988, 9); expect(probAtLeastOneFalseWin(20, 0.0025)).toBeCloseTo(0.0488301247, 9); expect(bonferroniAlpha(0.05, 400)).toBeCloseTo(0.000125, 12); });
});
