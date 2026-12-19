// The shared numeric core. The page must show the same numbers as the tested Python in quant-trading-math;
// the level-by-level ports are checked in tests/levelNN.test.js.
import { describe, expect, it } from 'bun:test';
import { blackScholes, kellyFraction, kellyGrowth, normCdf, normInv, rng, solve, uniform } from '../src/math.js';

describe('normCdf', () => {
  it('matches the standard normal table', () => {
    expect(normCdf(0)).toBeCloseTo(0.5, 6);
    expect(normCdf(1.96)).toBeCloseTo(0.975, 4);
    expect(normCdf(-1.645)).toBeCloseTo(0.05, 4);
  });
});

describe('blackScholes', () => {
  const o = blackScholes(100, 100, 0.05, 0.2, 1);
  it('prices the classic at-the-money call at 10.45', () => expect(o.price).toBeCloseTo(10.4506, 3));
  it('gives the matching Greeks', () => {
    expect(o.delta).toBeCloseTo(0.6368, 3);
    expect(o.gamma).toBeCloseTo(0.01876, 4);
    expect(o.vega).toBeCloseTo(37.524, 2);
    expect(o.theta).toBeCloseTo(-6.414, 2);
  });
  it('approaches the bare payoff near expiry', () => expect(blackScholes(120, 100, 0.05, 0.2, 0.001).price).toBeCloseTo(20.005, 2));
});

describe('kelly', () => {
  it('bets 10% at even odds with a 55% edge', () => expect(kellyFraction(0.55, 1)).toBeCloseTo(0.1, 10));
  it('grows fastest at the Kelly fraction', () => {
    const best = kellyGrowth(0.55, 1, 0.1);
    expect(best).toBeGreaterThan(kellyGrowth(0.55, 1, 0.05));
    expect(best).toBeGreaterThan(kellyGrowth(0.55, 1, 0.15));
  });
  it('loses money at 2.5x Kelly despite the edge', () => expect(kellyGrowth(0.55, 1, 0.25)).toBeLessThan(0));
  it('keeps about three quarters of the growth at half Kelly', () => expect(kellyGrowth(0.55, 1, 0.05) / kellyGrowth(0.55, 1, 0.1)).toBeCloseTo(0.75, 2));
});

describe('rng', () => {
  it('is reproducible for a given seed', () => {
    const a = rng(42), b = rng(42);
    for (let i = 0; i < 5; i++) expect(a()).toBe(b());
  });
  it('produces roughly standard normal samples', () => {
    const r = rng(7), n = 20000; let sum = 0, sq = 0;
    for (let i = 0; i < n; i++) { const x = r(); sum += x; sq += x * x; }
    expect(sum / n).toBeCloseTo(0, 1);
    expect(sq / n).toBeCloseTo(1, 1);
  });
});

describe('normInv', () => {
  it('inverts the normal table', () => {
    expect(normInv(0.5)).toBeCloseTo(0, 9);
    expect(normInv(0.95)).toBeCloseTo(1.6448536, 6);
    expect(normInv(0.975)).toBeCloseTo(1.959964, 6);
    expect(normInv(0.001)).toBeCloseTo(-3.0902323, 6);
  });
});

describe('uniform and solve', () => {
  it('draws reproducible numbers in [0, 1)', () => { const a = uniform(3), b = uniform(3); for (let i = 0; i < 200; i++) { const x = a(); expect(x).toBe(b()); expect(x >= 0 && x < 1).toBe(true); } });
  it('solves a small linear system', () => { const x = solve([[2, 1], [1, 3]], [3, 5]); expect(x[0]).toBeCloseTo(0.8, 12); expect(x[1]).toBeCloseTo(1.4, 12); });
});
