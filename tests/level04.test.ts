// Level 4 · Calculus and optimization: the same reference values as quant-trading-math/tests/test_level04.py.
import { describe, expect, it } from 'bun:test';
import {
  equalityConstrainedQuadratic, gdConverges, gradientDescent, jensenGap, lagrangeMaxProduct, maxStableLearningRate, meanVarianceWeights,
  meanVarianceWeightsBudget, optionPnlTaylor, roundTripReturn, sqrtTaylor, taylorApprox, volatilityDragGrowth,
} from '../src/qtmath/level04_calculus_optimization';

describe('4.1 Taylor expansion', () => {
  it('estimates the square root of 101 as about 10.05', () => {
    expect(sqrtTaylor(101, 10)).toBeCloseTo(10.049875, 9);
    expect(Math.abs(sqrtTaylor(101, 10) - Math.sqrt(101))).toBeLessThan(1e-5);
  });
  it('adds up the delta, gamma and theta parts of an option P&L', () => {
    expect(optionPnlTaylor(0.5, 0.1, -0.02, 2, 1)).toBeCloseTo(1.18, 12);
    expect(optionPnlTaylor(0.5, 0.1, -0.02, 0, 0)).toBe(0);
  });
  it('is exact for a quadratic', () => { expect(taylorApprox(1, 2, 2, 0)).toBe(1); expect(taylorApprox(1, 2, 2, 1)).toBe(4); });
});

describe('4.2 gradient descent', () => {
  const grad = (t: ArrayLike<number>) => [2 * t[0]]; // L = theta^2, curvature 2
  it('converges with a small step', () => expect(Math.abs(gradientDescent(grad, [1], 0.1, 200)[0])).toBeLessThan(1e-6));
  it('matches qtmath step by step', () => { expect(gradientDescent(grad, [1], 0.1, 3)[0]).toBeCloseTo(0.512, 12); expect(gradientDescent(grad, [1], 1.5, 5)[0]).toBeCloseTo(-32, 9); });
  it('diverges when the step is too big', () => {
    expect(Math.abs(gradientDescent(grad, [1], 1.5, 50)[0])).toBeGreaterThan(1e6);
    expect(gdConverges(1.5, 2)).toBe(false); expect(gdConverges(0.5, 2)).toBe(true); expect(maxStableLearningRate(2)).toBe(1);
  });
});

describe('4.3 Lagrange multipliers', () => {
  it('maximises x*y with x + y = 10 at 5, 5 and 25', () => expect(lagrangeMaxProduct(10)).toEqual([5, 5, 25]));
  it('solves an equality-constrained quadratic through the KKT system', () => {
    const [x, lam] = equalityConstrainedQuadratic([[2, 0], [0, 2]], [0, 0], [[1, 1]], [10]); // min x^2 + y^2 with x + y = 10
    expect(x[0]).toBeCloseTo(5, 12); expect(x[1]).toBeCloseTo(5, 12); expect(lam[0]).toBeCloseTo(-10, 12);
    const [y, mu] = equalityConstrainedQuadratic([[2, 0.5], [0.5, 1]], [1, 2], [[1, 1]], [1]);
    expect(y[0]).toBeCloseTo(-0.25, 12); expect(y[1]).toBeCloseTo(1.25, 12); expect(mu[0]).toBeCloseTo(0.875, 12);
  });
});

describe('4.4 mean-variance weights', () => {
  it('grows with expected return and shrinks with risk', () => {
    const w = meanVarianceWeights([0.1, 0.1], [[0.04, 0], [0, 0.16]], 2);
    expect(w[0]).toBeCloseTo(1.25, 12); expect(w[1]).toBeCloseTo(0.3125, 12);
    expect(meanVarianceWeights([0.1], [[0.04]], 2)[0]).toBeCloseTo(1.25, 12);
  });
  it('amplifies a tiny change in the forecast when two assets are near-twins', () => {
    const cov = [[0.04, 0.0396], [0.0396, 0.04]], a = meanVarianceWeights([0.1, 0.1], cov), b = meanVarianceWeights([0.1, 0.101], cov);
    expect(a[0]).toBeCloseTo(1.25628141, 6); expect(b[0]).toBeCloseTo(0.01256281, 6); expect(b[1]).toBeCloseTo(2.51256281, 6);
  });
  it('sums to one with the budget constraint', () => {
    const w = meanVarianceWeightsBudget([0.08, 0.05, 0.03], [[0.04, 0, 0], [0, 0.02, 0], [0, 0, 0.01]], 3);
    expect(w[0] + w[1] + w[2]).toBeCloseTo(1, 12);
    expect(w[0]).toBeCloseTo(0.45238095, 7); expect(w[1]).toBeCloseTo(0.4047619, 7); expect(w[2]).toBeCloseTo(0.14285714, 7);
  });
});

describe('4.5 convexity and Jensen', () => {
  it('turns a 10% mean and 20% volatility into about 8% growth', () => { expect(volatilityDragGrowth(0.1, 0.2)).toBeCloseTo(0.08, 12); expect(volatilityDragGrowth(0.1, 0)).toBeCloseTo(0.1, 12); });
  it('leaves you down 25% after +50% then -50%', () => { expect(roundTripReturn(0.5, -0.5)).toBeCloseTo(-0.25, 12); expect(roundTripReturn(0.5, -0.3)).toBeCloseTo(0.05, 12); });
  it('has a gap that is positive for a convex curve, negative for a concave one and zero for a line', () => {
    expect(jensenGap(v => v * v, [1, 3])).toBeCloseTo(1, 12);
    expect(jensenGap(Math.log1p, [0.5, -0.3])).toBeCloseTo(-0.0709150977, 9);
    expect(jensenGap(v => 2 * v, [0.3, -1.2, 2.5, 0.1])).toBeCloseTo(0, 12);
  });
});
