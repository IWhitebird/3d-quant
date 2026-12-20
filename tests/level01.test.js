// Level 1 · Probability: the same reference values as quant-trading-math/tests/test_level01.py.
import { describe, expect, it } from 'bun:test';
import {
  bayesPosterior, bayesRule, couponCollectorExpectation, expectedFixedPoints, expectedPortfolioPnl, expectedSum, expectedTrialsUntilSuccess,
  geometricPmf, normalCoverage, poissonCdf, poissonPmf, totalExpectation, variance, varianceOfSum,
} from '../src/qtmath/level01_probability.js';
import { uniform } from '../src/math.js';

describe("1.1 Bayes' rule", () => {
  it('gives 50% for a 99% test on a 1% illness', () => { expect(bayesPosterior(0.01, 0.99, 0.01)).toBeCloseTo(0.5, 12); expect(bayesRule(0.99, 0.01, 0.99 * 0.01 + 0.01 * 0.99)).toBeCloseTo(0.5, 12); });
  it('updates the odds of a regime change from 10% to 31%', () => expect(bayesPosterior(0.1, 0.8, 0.2)).toBeCloseTo(0.08 / 0.26, 12));
  it('stays at zero from a zero prior', () => expect(bayesPosterior(0, 0.9, 0.1)).toBe(0));
});

describe('1.2 linearity of expectation', () => {
  it('expects exactly one card in its own spot, for any deck', () => { for (const n of [1, 5, 52, 1000]) expect(expectedFixedPoints(n)).toBeCloseTo(1, 12); });
  it('agrees with a simulation of shuffles', () => {
    const u = uniform(0), n = 10, runs = 20000; let hits = 0;
    for (let r = 0; r < runs; r++) {
      const d = Array.from({ length: n }, (_, i) => i);
      for (let i = n - 1; i > 0; i--) { const j = Math.floor(u() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
      for (let i = 0; i < n; i++) if (d[i] === i) hits++;
    }
    expect(Math.abs(hits / runs - 1)).toBeLessThan(0.05);
  });
  it('adds up a sum and a book', () => { expect(expectedSum([1, 2, 3])).toBe(6); expect(expectedPortfolioPnl([1, 2], [100, 50])).toBe(200); });
});

describe('1.3 variance', () => {
  it('is 35/12 = 2.92 for a fair die', () => { expect(variance([1, 2, 3, 4, 5, 6])).toBeCloseTo(35 / 12, 12); expect(variance([1, 2, 3, 4, 5, 6]).toFixed(2)).toBe('2.92'); });
  it('handles weights and a constant', () => { expect(variance([5, 5, 5])).toBe(0); expect(variance([0, 1], [0.5, 0.5])).toBeCloseTo(0.25, 12); });
  it('adds covariance twice in the variance of a sum', () => { expect(varianceOfSum(0.04, 0.04, 0.02)).toBeCloseTo(0.12, 12); expect(varianceOfSum(0.04, 0.04, -0.04)).toBeCloseTo(0, 12); });
});

describe('1.4 total expectation', () => {
  it('needs six rolls on average to see a six', () => {
    const E = expectedTrialsUntilSuccess(1 / 6);
    expect(E).toBeCloseTo(6, 10); expect(totalExpectation([1 / 6, 5 / 6], [1, 1 + E])).toBeCloseTo(E, 10);
  });
  it('weights a payoff by its regime', () => expect(totalExpectation([0.7, 0.3], [10, -20])).toBeCloseTo(1, 12));
});

describe('1.5 key distributions', () => {
  it('needs 14.7 rolls to see all six faces', () => { expect(couponCollectorExpectation(6)).toBeCloseTo(14.7, 10); expect(couponCollectorExpectation(1)).toBe(1); });
  it('has a geometric mean of 1/p', () => {
    expect(geometricPmf(1, 0.5)).toBe(0.5);
    let m = 0; for (let k = 1; k < 400; k++) m += k * geometricPmf(k, 1 / 6);
    expect(m).toBeCloseTo(6, 5);
  });
  it('matches the Poisson formula', () => {
    expect(poissonPmf(0, 2)).toBeCloseTo(Math.exp(-2), 12); expect(poissonPmf(2, 3)).toBeCloseTo(9 * Math.exp(-3) / 2, 12);
    let s = 0; for (let k = 0; k < 200; k++) s += poissonPmf(k, 4);
    expect(s).toBeCloseTo(1, 10); expect(poissonCdf(2, 3)).toBeCloseTo(Math.exp(-3) * (1 + 3 + 4.5), 12);
  });
  it('covers 68%, 95% and 99.7% within 1, 2 and 3 standard deviations', () => {
    expect(normalCoverage(1).toFixed(2)).toBe('0.68'); expect(normalCoverage(2).toFixed(2)).toBe('0.95'); expect(normalCoverage(3).toFixed(3)).toBe('0.997'); expect(normalCoverage(0)).toBe(0);
  });
});
