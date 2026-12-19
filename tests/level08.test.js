// Level 8 · Portfolio and risk: the same reference values as quant-trading-math/tests/test_level08.py.
import { describe, expect, it } from 'bun:test';
import { maxDrawdown, parametricEs, parametricVar } from '../src/qtmath/level08_portfolio_risk.js';

describe('8.5 VaR, ES and drawdown', () => {
  it('gives the sheet numbers for $1M at 2% daily vol', () => {
    expect(parametricVar(0.02, 1e6)).toBeCloseTo(32897.0725, 1); // "$32.9k"
    expect(parametricEs(0.02, 1e6)).toBeCloseTo(41254.2562, 1); // "$41.3k"
  });
  it('follows the confidence level', () => { expect(parametricVar(0.02, 1e6, 0.99)).toBeCloseTo(46526.9575, 1); expect(parametricEs(0.01, 5e5, 0.975)).toBeCloseTo(11689.014, 1); });
  it('always puts ES beyond VaR', () => expect(parametricEs(0.02, 1e6)).toBeGreaterThan(parametricVar(0.02, 1e6)));
  it('finds the largest peak-to-trough fall', () => { expect(maxDrawdown([100, 120, 90, 110, 80, 130])).toBeCloseTo(1 / 3, 12); expect(maxDrawdown([1, 2, 3])).toBe(0); });
});
