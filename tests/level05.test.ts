// Level 5 · Time series: the same reference values as quant-trading-math/tests/test_level05.py, plus values computed with the Python package.
import { describe, expect, it } from 'bun:test';
import {
  acf, adfStatistic, adfTest, annualizeVol, autocorrelation, deannualizeVol, garchForecast, garchLongRunVariance, garchNextVariance, garchVariancePath,
  halfLife, halfLifeFromSeries, hedgeRatio, logReturns, meanReversionSpeed, simpleReturns, spread,
} from '../src/qtmath/level05_time_series';

const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);

describe('5.1 log returns', () => {
  it('turns 1% a day into about 15.9% a year', () => { expect(annualizeVol(0.01)).toBeCloseTo(0.15874507866, 10); expect(deannualizeVol(annualizeVol(0.02))).toBeCloseTo(0.02, 12); expect(deannualizeVol(0.3)).toBeCloseTo(0.01889822365, 10); });
  it('adds up to the log of the whole move, and simple returns do not', () => {
    const p = [100, 110, 99, 105];
    expect(sum(logReturns(p))).toBeCloseTo(Math.log(105 / 100), 12);
    expect(logReturns(p)[1]).toBeCloseTo(-0.10536051565, 10);
    expect(simpleReturns(p)[2]).toBeCloseTo(0.0606060606, 9);
    expect(Math.abs(sum(simpleReturns(p)) - 0.05)).toBeGreaterThan(0.005);
  });
  it('cancels on a round trip', () => { expect(sum(logReturns([100, 110, 100]))).toBeCloseTo(0, 12); expect(logReturns([100, 101])[0]).toBeCloseTo(0.00995033, 8); });
});

describe('5.2 autocorrelation', () => {
  it('is negative for a zig-zag and positive for a trend', () => { expect(autocorrelation([1, -1, 1, -1, 1, -1], 1)).toBeCloseTo(-0.8333333333, 9); expect(autocorrelation(Array.from({ length: 50 }, (_, i) => i), 1)).toBeCloseTo(0.94, 10); });
  it('matches qtmath.acf', () => {
    const a = acf([0.5, -0.2, 0.9, 1.4, 0.3, -0.8, -1.1, 0.2, 0.7, 1.2, -0.4, 0.1], 4);
    [1, 0.263960260363, -0.404248030147, -0.582219938335, -0.089585474478].forEach((v, k) => expect(a[k]).toBeCloseTo(v, 10));
  });
  it('is 1 at lag 0', () => expect(autocorrelation([1, 2, 3], 0)).toBe(1));
});

describe('5.3 stationarity (ADF)', () => {
  const y = [0.0, 0.4, -0.3, 0.2, 0.9, 0.1, -0.6, -0.2, 0.5, 0.3, -0.4, 0.0, 0.6, -0.1, -0.5, 0.2, 0.8, 0.1, -0.3, 0.4, -0.2, 0.5, 0.0, -0.6, 0.3];
  const walk = [0.3, 0.8, 0.6, 1.4, 1.5, 1.9, 1.3, 2.2, 2.4, 3.1, 3.0, 3.5, 3.8, 3.4, 4.0, 4.2, 5.0, 4.7, 4.8, 5.3];
  it('matches qtmath.adf_statistic with and without lags', () => { expect(adfStatistic(y, 0)).toBeCloseTo(-5.222107252427, 8); expect(adfStatistic(y, 1)).toBeCloseTo(-8.065421804104, 8); });
  it('calls a noisy series stationary and a drifting one not', () => { expect(adfTest(y).stationary5pct).toBe(true); expect(adfStatistic(walk, 0)).toBeCloseTo(-0.721823271045, 8); expect(adfTest(walk).stationary5pct).toBe(false); });
});

describe('5.4 cointegration and half-life', () => {
  it('gives a 13.9-day half-life for lambda = -0.05', () => expect(halfLife(-0.05)).toBeCloseTo(13.862943611199, 10));
  it('matches qtmath.hedge_ratio and spread', () => {
    const [beta, c] = hedgeRatio([4.60, 4.63, 4.61, 4.66, 4.70, 4.68, 4.73, 4.71], [3.00, 3.02, 3.01, 3.05, 3.07, 3.06, 3.09, 3.08]);
    expect(beta).toBeCloseTo(1.4213836478, 8); expect(c).toBeCloseTo(0.3333333333, 7);
    const A = [100, 102, 101, 105, 107, 104, 108], B = [50, 50.5, 50.2, 52, 53, 51.5, 53.2];
    expect(spread(A, B, 1)[1]).toBeCloseTo(0.702999477003, 10); expect(spread(A, B)[0]).toBeCloseTo(0.154827765775, 9);
  });
  it('recovers the pull from a decaying gap, and reports no half-life for a drift', () => {
    const s = [1.0, 0.8, 0.7, 0.5, 0.45, 0.3, 0.28, 0.2, 0.1, 0.12, 0.05];
    expect(meanReversionSpeed(s)).toBeCloseTo(-0.173103406982, 10); expect(halfLifeFromSeries(s)).toBeCloseTo(4.004237655666, 9);
    expect(halfLifeFromSeries(Array.from({ length: 100 }, (_, i) => i + 1))).toBe(Infinity);
  });
});

describe('5.5 GARCH(1,1)', () => {
  it('has long-run variance omega / (1 - alpha - beta)', () => { expect(garchLongRunVariance(0.1, 0.1, 0.8)).toBeCloseTo(1, 12); expect(garchLongRunVariance(0.00001, 0.08, 0.9)).toBeCloseTo(0.0005, 12); });
  it('raises tomorrow\'s variance after a shock', () => {
    expect(garchNextVariance(0.1, 0.1, 0.8, 3, 1)).toBeCloseTo(1.8, 12); expect(garchNextVariance(0.1, 0.1, 0.8, 0, 1)).toBeCloseTo(0.9, 12);
    expect(garchNextVariance(0.00001, 0.08, 0.9, 0.03, 0.0005)).toBeCloseTo(0.000532, 12);
  });
  it('matches qtmath.garch_variance_path and garch_forecast', () => {
    garchVariancePath([0, 0, 0], 0.1, 0.1, 0.8, 1).forEach((v, i) => expect(v).toBeCloseTo([1, 0.9, 0.82][i], 12));
    garchVariancePath([0.01, -0.02, 0.015, 0.03], 0.00001, 0.08, 0.9).forEach((v, i) => expect(v).toBeCloseTo([0.0003296875, 0.00031471875, 0.000325246875, 0.0003207221875][i], 12));
    garchForecast(0.1, 0.1, 0.8, 5, 4).forEach((v, i) => expect(v).toBeCloseTo([5, 4.6, 4.24, 3.916][i], 12));
    expect(garchForecast(0.1, 0.1, 0.8, 5, 200)[199]).toBeCloseTo(1, 6);
  });
});
