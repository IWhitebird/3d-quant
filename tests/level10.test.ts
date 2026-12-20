// Level 10 · Research and machine learning: the same reference values as quant-trading-math/tests/test_level10.py.
import { describe, expect, it } from 'bun:test';
import { rng } from '../src/math';
import {
  classificationMetrics, deflatedSharpeRatio, expectedDuration, expectedMaxSharpe, f1Score, hmmFilter, lagSignal, precision,
  probabilisticSharpeRatio, recall, stationaryDistribution, strategyReturns, survivorshipBias, walkForwardSplits,
} from '../src/qtmath/level10_research_ml';

const list = (a: ArrayLike<number>) => Array.from(a), near = (got: ArrayLike<number>, want: number[], digits = 10) => want.forEach((w, i) => expect(got[i]).toBeCloseTo(w, digits));

describe('10.1 backtest biases', () => {
  it('shifts a signal so it is traded only after it is known', () => {
    expect(list(lagSignal([1, -1, 1]))).toEqual([0, 1, -1]);
    expect(list(lagSignal([1, 2], 5))).toEqual([0, 0]);
    expect(list(lagSignal([1, 2], 0))).toEqual([1, 2]);
  });
  it('matches qtmath.strategy_returns', () => {
    near(strategyReturns([1, 1, 0], [0.01, 0.02, -0.01], 0.001), [0, 0.019, -0.01]);
    near(strategyReturns([1, -1, 1, -1], [0.01, 0.02, -0.01, 0.03], 0.002, 0), [0.008, -0.024, -0.014, -0.034]);
  });
  it('shows a fake edge with look-ahead and none once traded a bar later', () => {
    const g = rng(1), r = Float64Array.from({ length: 5000 }, () => 0.01 * g()), sig = r.map(Math.sign), avg = (a: ArrayLike<number>) => Array.from(a).reduce((x, y) => x + y, 0) / a.length;
    expect(avg(strategyReturns(sig, r, 0, 0))).toBeGreaterThan(0.007); // about 0.8% a bar, all of it fake
    expect(Math.abs(avg(strategyReturns(sig, r, 0, 1)))).toBeLessThan(0.0007);
  });
  it('loses the edge of a fast-flipping strategy to costs', () => {
    const r = new Array(10).fill(0.001), sig = [1, -1, 1, -1, 1, -1, 1, -1, 1, -1], sum = (a: ArrayLike<number>) => Array.from(a).reduce((x, y) => x + y, 0);
    expect(sum(strategyReturns(sig, r, 0.002))).toBeLessThan(sum(strategyReturns(sig, r, 0)) - 0.01);
  });
  it('measures survivorship bias', () => {
    expect(survivorshipBias([0.10, 0.06, -0.50, -0.30], [true, true, false, false])).toBeCloseTo(0.24, 12);
    expect(survivorshipBias([0.1, 0.1], [true, true])).toBeCloseTo(0, 12);
  });
});

describe('10.2 walk-forward validation', () => {
  it('always trains before it tests', () => {
    const splits = walkForwardSplits(100, 40, 10);
    expect(splits.length).toBe(6);
    for (const [tr, te] of splits) { expect(Math.max(...tr)).toBeLessThan(Math.min(...te)); expect(tr.length).toBe(40); expect(te.length).toBe(10); }
  });
  it('uses every test point once', () => {
    const tests = walkForwardSplits(30, 10, 5).flatMap(s => s[1]);
    expect(new Set(tests).size).toBe(tests.length); expect(Math.min(...tests)).toBe(10);
  });
  it('matches the worked example with a purge', () => expect(walkForwardSplits(10, 5, 2, 1)).toEqual([[[0, 1, 2, 3], [5, 6]], [[2, 3, 4, 5], [7, 8]]]));
  it('purges and expands', () => {
    const [tr, te] = walkForwardSplits(20, 10, 5, 3)[0];
    expect(Math.max(...tr)).toBe(6); expect(Math.min(...te)).toBe(10);
    expect(walkForwardSplits(8, 3, 2, 0, true)).toEqual([[[0, 1, 2], [3, 4]], [[0, 1, 2, 3, 4], [5, 6]]]);
    expect(walkForwardSplits(5, 5, 1)).toEqual([]);
  });
});

describe('10.3 deflated Sharpe', () => {
  it('gives the sheet number: best of 50 with spread 0.5 must beat 1.14', () => {
    expect(expectedMaxSharpe(50, 0.5)).toBeCloseTo(1.1381515467, 6);
    expect(expectedMaxSharpe(100, 0.5)).toBeCloseTo(1.2653014466, 6);
    expect(expectedMaxSharpe(2, 0.5)).toBeCloseTo(0.2598776721, 6);
    expect(expectedMaxSharpe(1000, 0.25)).toBeCloseTo(0.8137803784, 6);
  });
  it('is zero for a single try or no spread', () => { expect(expectedMaxSharpe(1, 0.5)).toBe(0); expect(expectedMaxSharpe(50, 0)).toBe(0); });
  it('matches the probabilistic and deflated Sharpe ratios', () => {
    expect(probabilisticSharpeRatio(0.1, 0, 100)).toBeCloseTo(0.8395254172, 6);
    expect(probabilisticSharpeRatio(0, 0, 100)).toBeCloseTo(0.5, 6);
    expect(probabilisticSharpeRatio(0.1, 0.05, 250, -0.5, 5)).toBeCloseTo(0.7782604956, 6);
    expect(deflatedSharpeRatio(0.3, 100, 0.1, 250)).toBeCloseTo(0.7656428785, 6);
    expect(deflatedSharpeRatio(0.3, 2, 0.1, 250)).toBeCloseTo(0.9999355538, 6);
    expect(deflatedSharpeRatio(1 / Math.sqrt(252), 50, 0.5 / Math.sqrt(252), 1008)).toBeCloseTo(0.3913153414, 5);
  });
});

describe('10.4 precision, recall, F1', () => {
  it('matches the worked example', () => { expect(precision(8, 2)).toBeCloseTo(0.8, 12); expect(recall(8, 8)).toBeCloseTo(0.5, 12); expect(f1Score(8, 2, 8)).toBeCloseTo(0.6153846154, 9); });
  it('is 99% accurate and useless when it always says no', () => {
    const y = Array.from({ length: 1000 }, (_, i) => i < 10 ? 1 : 0), m = classificationMetrics(y, new Array(1000).fill(0));
    expect(m.accuracy).toBeCloseTo(0.99, 12); expect(m.recall).toBe(0); expect(m.f1).toBe(0);
  });
  it('handles the empty cases', () => { expect(precision(0, 0)).toBe(0); expect(recall(0, 0)).toBe(0); expect(f1Score(0, 5, 5)).toBe(0); });
});

describe('10.5 regime models', () => {
  const P2 = [[0.9, 0.1], [0.2, 0.8]];
  it('finds the long-run shares and the expected stays', () => {
    near(stationaryDistribution(P2), [2 / 3, 1 / 3]); near(expectedDuration(P2), [10, 5]);
    near(stationaryDistribution([[0.5, 0.3, 0.2], [0.1, 0.8, 0.1], [0.2, 0.2, 0.6]]), [0.2068965517, 0.5517241379, 0.2413793103], 9);
    expect(expectedDuration([[1, 0], [0.5, 0.5]])[0]).toBe(Infinity);
  });
  it('matches qtmath.hmm_filter', () => {
    const p = hmmFilter([0.01, -0.05], [[0.9, 0.1], [0.1, 0.9]], [0.01, -0.04], [0.01, 0.03]);
    near(p[0], [0.923260947796, 0.076739052204], 9); near(p[1], [2.5097e-7, 0.99999974903], 9);
    const q = hmmFilter([0.004, -0.02, 0.03, -0.001], [[0.95, 0.05], [0.1, 0.9]], [0, 0], [0.01, 0.03]);
    near(q.map(row => row[1]), [0.151787669886, 0.300726863188, 0.889013183645, 0.581246495072], 9);
  });
  it('never lets future data change a past belief', () => {
    const g = rng(3), x = Array.from({ length: 100 }, (_, i) => i < 50 ? 0.01 + 0.01 * g() : -0.04 + 0.03 * g()), args: [number[][], number[], number[]] = [[[0.95, 0.05], [0.05, 0.95]], [0.01, -0.04], [0.01, 0.03]];
    const full = hmmFilter(x, ...args), part = hmmFilter(x.slice(0, 60), ...args);
    for (let t = 0; t < 60; t++) near(full[t], part[t], 12);
    expect(full[99][1]).toBeGreaterThan(0.9); expect(full[10][0]).toBeGreaterThan(0.9);
  });
});
