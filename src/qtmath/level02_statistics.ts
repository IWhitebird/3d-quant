// Level 2 · Statistics. JavaScript ports of qtmath/level02_statistics.py: same names in camelCase, same numbers.
import { mean, normCdf, solve, stdev } from '../math';

// 2.1 Standard error
export const standardError = (sigma: number, n: number) => sigma / Math.sqrt(n); // SE = sigma / sqrt(n)
export const sampleStandardError = (x: ArrayLike<number>) => stdev(x) / Math.sqrt(x.length);
export const requiredSampleSize = (sigma: number, targetSe: number) => (sigma / targetSe) ** 2; // observations needed for a given SE

// 2.2 t-stat of a Sharpe (Sharpe and periods in the same units: annual with years, monthly with months)
export const sharpeTStat = (sharpe: number, periods: number) => sharpe * Math.sqrt(periods);
export function sharpePValue(sharpe: number, periods: number, twoSided = true) { // normal approximation
  const t = sharpeTStat(sharpe, periods);
  return twoSided ? Math.min(1, 2 * normCdf(-Math.abs(t))) : normCdf(-t);
}
export const periodsForTStat = (sharpe: number, tTarget = 2) => (tTarget / sharpe) ** 2;

// 2.3 OLS regression
export function olsBeta(X: (number | number[])[], y: ArrayLike<number>, addIntercept = false) { // beta = (X'X)^-1 X'y; X is a list of rows (or of numbers for one variable)
  const rows = X.map(r => { const v = typeof r === 'number' ? [r] : [...r]; return addIntercept ? [1, ...v] : v; }), k = rows[0].length;
  const A = Array.from({ length: k }, () => new Array(k).fill(0)), b = new Array(k).fill(0);
  rows.forEach((r, i) => { for (let p = 0; p < k; p++) { b[p] += r[p] * y[i]; for (let q = 0; q < k; q++) A[p][q] += r[p] * r[q]; } });
  return solve(A, b);
}
export function olsBetaOneVariable(x: ArrayLike<number>, y: ArrayLike<number>) { // beta = Cov(x, y) / Var(x)
  const mx = mean(x), my = mean(y); let sxy = 0, sxx = 0;
  for (let i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; }
  return sxy / sxx;
}
export function olsFit(x: ArrayLike<number>, y: ArrayLike<number>) { // y = alpha + beta x
  const beta = olsBetaOneVariable(x, y), alpha = mean(y) - beta * mean(x);
  return { alpha, beta, r2: rSquared(y, Array.from(x, v => alpha + beta * v)) };
}

// 2.4 Correlation and R²
export function correlation(x: ArrayLike<number>, y: ArrayLike<number>) {
  const mx = mean(x), my = mean(y); let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
  return sxy / Math.sqrt(sxx * syy);
}
export function rSquared(y: ArrayLike<number>, yPred: ArrayLike<number>) { // 1 - SS_res / SS_tot
  const my = mean(y); let res = 0, tot = 0;
  for (let i = 0; i < y.length; i++) { res += (y[i] - yPred[i]) ** 2; tot += (y[i] - my) ** 2; }
  return 1 - res / tot;
}

// 2.5 Multiple testing
export const probAtLeastOneFalseWin = (nTests: number, alpha = 0.05) => 1 - (1 - alpha) ** nTests; // P(at least one false win)
export const bonferroniAlpha = (alpha: number, nTests: number) => alpha / nTests; // per-test bar that keeps the whole family near alpha
export const testsForFalseWinProb = (targetProb: number, alpha = 0.05) => Math.log(1 - targetProb) / Math.log(1 - alpha);
export const expectedFalseWins = (nTests: number, alpha = 0.05) => nTests * alpha;
