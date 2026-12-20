// Level 10 · Research and machine learning. JavaScript ports of qtmath/level10_research_ml.py: same names in camelCase, same numbers.
import { normCdf, normInv, normPdf, solve } from '../math';

export const EULER_GAMMA = 0.5772156649015329;

// 10.1 Backtest biases
export function lagSignal(signal: ArrayLike<number>, lag = 1) { // the signal at t becomes the position at t + lag; the first `lag` positions are 0
  const out = new Float64Array(signal.length);
  for (let i = lag; i < signal.length; i++) out[i] = signal[i - lag];
  return out;
}
export function strategyReturns(signal: ArrayLike<number>, assetReturns: ArrayLike<number>, cost = 0, lag = 1) { // position * asset return - cost * |trade|. lag = 0 is look-ahead.
  const pos = lagSignal(signal, lag), out = new Float64Array(pos.length);
  for (let i = 0; i < pos.length; i++) out[i] = pos[i] * assetReturns[i] - cost * Math.abs(pos[i] - (i ? pos[i - 1] : 0));
  return out;
}
export function survivorshipBias(returns: ArrayLike<number>, survived: ArrayLike<number | boolean>) { // average of the survivors minus the average of everything ever listed
  let all = 0, kept = 0, n = 0;
  for (let i = 0; i < returns.length; i++) { all += returns[i]; if (survived[i]) { kept += returns[i]; n++; } }
  return kept / n - all / returns.length;
}

// 10.2 Walk-forward validation
export function walkForwardSplits(n: number, trainSize: number, testSize: number, purge = 0, expanding = false) { // [[train indices, test indices], ...], rolling forward in time
  const out = [], range = (a: number, b: number) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i);
  for (let start = 0; start + trainSize + testSize <= n; start += testSize) {
    const end = start + trainSize; out.push([range(expanding ? 0 : start, end - purge), range(end, end + testSize)]);
  }
  return out;
}

// 10.3 Deflated Sharpe
export function expectedMaxSharpe(nTrials: number, srStd: number) { // SR0: the Sharpe the luckiest of N worthless tries is expected to show
  if (nTrials <= 1) return 0;
  return srStd * ((1 - EULER_GAMMA) * normInv(1 - 1 / nTrials) + EULER_GAMMA * normInv(1 - 1 / (nTrials * Math.E)));
}
export function probabilisticSharpeRatio(sr: number, srBenchmark: number, nObs: number, skew = 0, kurtosis = 3) { // chance the true per-period Sharpe is above the benchmark
  return normCdf((sr - srBenchmark) * Math.sqrt(nObs - 1) / Math.sqrt(1 - skew * sr + (kurtosis - 1) / 4 * sr * sr));
}
export const deflatedSharpeRatio = (sr: number, nTrials: number, srStd: number, nObs: number, skew = 0, kurtosis = 3) => probabilisticSharpeRatio(sr, expectedMaxSharpe(nTrials, srStd), nObs, skew, kurtosis);

// 10.4 Precision, recall, F1
export const precision = (tp: number, fp: number) => tp + fp > 0 ? tp / (tp + fp) : 0; // how often a "yes" is right
export const recall = (tp: number, fn: number) => tp + fn > 0 ? tp / (tp + fn) : 0; // how many real winners you catch
export function f1Score(tp: number, fp: number, fn: number) { const p = precision(tp, fp), r = recall(tp, fn); return p + r > 0 ? 2 * p * r / (p + r) : 0; }
export function classificationMetrics(yTrue: ArrayLike<number>, yPred: ArrayLike<number>) { // confusion counts and the scores, for 0/1 labels
  let tp = 0, fp = 0, fn = 0, tn = 0;
  for (let i = 0; i < yTrue.length; i++) { if (yTrue[i]) { if (yPred[i]) tp++; else fn++; } else if (yPred[i]) fp++; else tn++; }
  return { tp, fp, fn, tn, accuracy: (tp + tn) / yTrue.length, precision: precision(tp, fp), recall: recall(tp, fn), f1: f1Score(tp, fp, fn) };
}

// 10.5 Regime models (HMM)
export function stationaryDistribution(P: number[][]) { // long-run share of time in each state: pi P = pi, with the shares adding up to 1
  const k = P.length, A = Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_, j) => i === k - 1 ? 1 : P[j][i] - (i === j ? 1 : 0)));
  return solve(A, Array.from({ length: k }, (_, i) => i === k - 1 ? 1 : 0));
}
export const expectedDuration = (P: number[][]) => P.map((row, i) => row[i] < 1 ? 1 / (1 - row[i]) : Infinity); // periods a regime lasts once entered
export function hmmFilter(returns: ArrayLike<number>, P: number[][], means: ArrayLike<number>, stds: ArrayLike<number>, init?: number[]) { // P(state at t | returns up to t): one row per period, no look-ahead
  const k = P.length, out: number[][] = []; let prior = init || stationaryDistribution(P);
  for (let t = 0; t < returns.length; t++) {
    const post = prior.map((w, s) => w * normPdf((returns[t] - means[s]) / stds[s]) / stds[s]), sum = post.reduce((a, b) => a + b, 0);
    for (let s = 0; s < k; s++) post[s] = sum > 0 ? post[s] / sum : 1 / k;
    out.push(post); prior = P[0].map((_, j) => post.reduce((a, w, i) => a + w * P[i][j], 0));
  }
  return out;
}
