// Level 8 · Portfolio and risk. JavaScript ports of qtmath/level08_portfolio_risk.py: same names in camelCase, same numbers.
// (kelly_bet_fraction lives in src/math.js as kellyFraction, where the Kelly scene has always used it.)
import { mean, normInv, normPdf, solve, stdev } from '../math';

// 8.5 VaR, ES and drawdown
export const parametricVar = (sigma: number, value: number, confidence = 0.95) => normInv(confidence) * sigma * value; // normal VaR = z sigma V
export const parametricEs = (sigma: number, value: number, confidence = 0.95) => sigma * normPdf(normInv(confidence)) / (1 - confidence) * value; // average loss beyond VaR
export function maxDrawdown(equity: Iterable<number>) { // largest peak-to-trough fall, as a positive fraction
  let peak = -Infinity, worst = 0;
  for (const e of equity) { if (e > peak) peak = e; if ((peak - e) / peak > worst) worst = (peak - e) / peak; }
  return worst;
}

// 8.1 CAPM
export function beta(assetReturns: ArrayLike<number>, marketReturns: ArrayLike<number>) { // Cov(R_i, R_m) / Var(R_m)
  const ma = mean(assetReturns), mm = mean(marketReturns); let cov = 0, v = 0;
  for (let i = 0; i < marketReturns.length; i++) { cov += (assetReturns[i] - ma) * (marketReturns[i] - mm); v += (marketReturns[i] - mm) ** 2; }
  return cov / v;
}
export const capmExpectedReturn = (betaI: number, rf: number, marketReturn: number) => rf + betaI * (marketReturn - rf); // fair pay for carrying market risk
export const alpha = (realizedReturn: number, betaI: number, rf: number, marketReturn: number) => realizedReturn - capmExpectedReturn(betaI, rf, marketReturn); // what is left over

// 8.2 Fama-French 3-factor
export function olsFactorLoadings(excessReturns: ArrayLike<number>, factors: (number | number[])[]) { // fit R_i - rf = alpha + b MKT + s SMB + h HML; returns [alpha, b, s, h]
  const rows = factors.map(f => [1, ...(typeof f === 'number' ? [f] : f)]), k = rows[0].length;
  const A = Array.from({ length: k }, () => new Array(k).fill(0)), c = new Array(k).fill(0);
  rows.forEach((r, i) => { for (let p = 0; p < k; p++) { c[p] += r[p] * excessReturns[i]; for (let q = 0; q < k; q++) A[p][q] += r[p] * r[q]; } });
  return solve(A, c);
}
export const famaFrenchExpectedExcess = (alphaI: number, b: number, s: number, h: number, mkt: number, smb: number, hml: number) => alphaI + b * mkt + s * smb + h * hml;

// 8.3 Sharpe ratio
export const sharpeRatio = (returns: ArrayLike<number>, rf = 0) => (mean(returns) - rf) / stdev(returns); // per period, sample standard deviation
export const annualizeSharpe = (srPeriod: number, periodsPerYear = 252) => srPeriod * Math.sqrt(periodsPerYear);

// 8.4 Kelly for a continuous asset (the coin-flip version is kellyFraction in src/math.js)
export const kellyContinuous = (mu: number, rf: number, sigma: number) => (mu - rf) / sigma ** 2;
