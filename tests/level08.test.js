// Level 8 · Portfolio and risk: the same reference values as quant-trading-math/tests/test_level08.py.
import { describe, expect, it } from 'bun:test';
import { rng } from '../src/math.js';
import {
  alpha, annualizeSharpe, beta, capmExpectedReturn, famaFrenchExpectedExcess, kellyContinuous, maxDrawdown, olsFactorLoadings, parametricEs, parametricVar, sharpeRatio,
} from '../src/qtmath/level08_portfolio_risk.js';

describe('8.1 CAPM', () => {
  it('recovers a beta of 2 from a stock that moves twice as far', () => {
    const m = [0.01, -0.02, 0.03, 0.0, 0.015];
    expect(beta(m.map(v => 2 * v + 0.001), m)).toBeCloseTo(2, 12);
    expect(beta([0.02, 0.04, 0.06], [0.01, 0.02, 0.03])).toBeCloseTo(2, 12);
  });
  it('gives the market itself a beta of 1', () => { const m = [0.01, -0.02, 0.03]; expect(beta(m, m)).toBeCloseTo(1, 12); });
  it('prices fair pay and alpha', () => {
    expect(capmExpectedReturn(1.0, 0.03, 0.08)).toBeCloseTo(0.08, 12);
    expect(capmExpectedReturn(0.0, 0.03, 0.08)).toBeCloseTo(0.03, 12);
    expect(capmExpectedReturn(1.5, 0.03, 0.08)).toBeCloseTo(0.105, 12);
    expect(alpha(0.12, 1.5, 0.03, 0.08)).toBeCloseTo(0.015, 12);
  });
});

describe('8.2 Fama-French', () => {
  it('adds up the three factor payments', () => expect(famaFrenchExpectedExcess(0, 1, 0.5, 0.3, 0.06, 0.02, 0.03)).toBeCloseTo(0.079, 12));
  it('recovers the loadings it was built from', () => {
    const g = rng(0), f = Array.from({ length: 200 }, () => [g(), g(), g()]), y = f.map(r => 0.001 + 1.1 * r[0] + 0.4 * r[1] - 0.3 * r[2]);
    const c = olsFactorLoadings(y, f);
    [0.001, 1.1, 0.4, -0.3].forEach((v, i) => expect(c[i]).toBeCloseTo(v, 9));
  });
});

describe('8.3 Sharpe ratio', () => {
  it('turns a daily 0.1 into about 1.59 a year', () => expect(annualizeSharpe(0.1)).toBeCloseTo(1.5874508, 6));
  it('matches qtmath.sharpe_ratio', () => { expect(sharpeRatio([0.02, 0.0, 0.01, 0.03])).toBeCloseTo(1.161895, 6); expect(sharpeRatio([0.02, 0.0, 0.01, 0.03], 0.005)).toBeCloseTo(0.7745967, 6); });
});

describe('8.4 Kelly, continuous', () => {
  it('levers 2x on a 10% asset at 20% vol with 2% cash', () => expect(kellyContinuous(0.10, 0.02, 0.20)).toBeCloseTo(2, 12));
});

describe('8.5 VaR, ES and drawdown', () => {
  it('gives the sheet numbers for $1M at 2% daily vol', () => {
    expect(parametricVar(0.02, 1e6)).toBeCloseTo(32897.0725, 1); // "$32.9k"
    expect(parametricEs(0.02, 1e6)).toBeCloseTo(41254.2562, 1); // "$41.3k"
  });
  it('follows the confidence level', () => { expect(parametricVar(0.02, 1e6, 0.99)).toBeCloseTo(46526.9575, 1); expect(parametricEs(0.01, 5e5, 0.975)).toBeCloseTo(11689.014, 1); });
  it('always puts ES beyond VaR', () => expect(parametricEs(0.02, 1e6)).toBeGreaterThan(parametricVar(0.02, 1e6)));
  it('finds the largest peak-to-trough fall', () => { expect(maxDrawdown([100, 120, 90, 110, 80, 130])).toBeCloseTo(1 / 3, 12); expect(maxDrawdown([1, 2, 3])).toBe(0); });
});
