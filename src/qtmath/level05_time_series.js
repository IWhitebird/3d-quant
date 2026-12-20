// Level 5 · Time series. JavaScript ports of qtmath/level05_time_series.py: same names in camelCase, same numbers.
import { mean, solve } from '../math.js';

// 5.1 Log returns
export const logReturns = prices => Array.from({ length: prices.length - 1 }, (_, i) => Math.log(prices[i + 1] / prices[i])); // r_t = ln(P_t / P_t-1); they add up over time
export const simpleReturns = prices => Array.from({ length: prices.length - 1 }, (_, i) => prices[i + 1] / prices[i] - 1);
export const annualizeVol = (sigmaDaily, periods = 252) => sigmaDaily * Math.sqrt(periods);
export const deannualizeVol = (sigmaAnnual, periods = 252) => sigmaAnnual / Math.sqrt(periods);

// 5.2 Autocorrelation
export function autocorrelation(x, lag = 1) { // standard ACF estimator: demeaned, divided by the full variance
  if (lag === 0) return 1;
  const m = mean(x); let num = 0, den = 0;
  for (let i = 0; i < x.length; i++) { den += (x[i] - m) ** 2; if (i >= lag) num += (x[i] - m) * (x[i - lag] - m); }
  return num / den;
}
export const acf = (x, nlags = 10) => Array.from({ length: nlags + 1 }, (_, k) => autocorrelation(x, k)); // lags 0..nlags

// 5.3 Stationarity (ADF)
export const ADF_CRIT = { '1%': -3.43, '5%': -2.86, '10%': -2.57 }; // MacKinnon, regression with a constant and no trend
export function adfStatistic(y, lags = 0) { // t-statistic of gamma in  dy_t = a + gamma y_t-1 + sum phi_i dy_t-i + e_t
  const dy = Array.from({ length: y.length - 1 }, (_, i) => y[i + 1] - y[i]), n = dy.length - lags, k = 2 + lags, rows = [];
  for (let t = 0; t < n; t++) { const r = [1, y[lags + t]]; for (let i = 1; i <= lags; i++) r.push(dy[lags - i + t]); rows.push(r); }
  const A = Array.from({ length: k }, () => new Array(k).fill(0)), b = new Array(k).fill(0);
  rows.forEach((r, t) => { for (let p = 0; p < k; p++) { b[p] += r[p] * dy[lags + t]; for (let q = 0; q < k; q++) A[p][q] += r[p] * r[q]; } });
  const beta = solve(A, b); let ss = 0;
  rows.forEach((r, t) => { let fit = 0; for (let p = 0; p < k; p++) fit += r[p] * beta[p]; ss += (dy[lags + t] - fit) ** 2; });
  const unit = new Array(k).fill(0); unit[1] = 1;
  return beta[1] / Math.sqrt(ss / (n - k) * solve(A, unit)[1]); // gamma over its standard error
}
export function adfTest(y, lags = 0) { // stationary when the statistic is below the critical value
  const stat = adfStatistic(y, lags);
  return { stat, crit: { ...ADF_CRIT }, stationary5pct: stat < ADF_CRIT['5%'] };
}

// 5.4 Cointegration and half-life
export function hedgeRatio(logA, logB) { // OLS fit ln A = c + beta ln B; returns [beta, intercept]
  const ma = mean(logA), mb = mean(logB); let sab = 0, sbb = 0;
  for (let i = 0; i < logA.length; i++) { sab += (logA[i] - ma) * (logB[i] - mb); sbb += (logB[i] - mb) ** 2; }
  return [sab / sbb, ma - sab / sbb * mb];
}
export function spread(priceA, priceB, beta) { // s = ln A - beta ln B; beta is fitted when left out
  const la = Array.from(priceA, Math.log), lb = Array.from(priceB, Math.log), b = beta ?? hedgeRatio(la, lb)[0];
  return la.map((v, i) => v - b * lb[i]);
}
export function meanReversionSpeed(s) { // lambda from  ds_t = lambda s_t-1 + c + e_t; negative means the gap closes
  const ds = [], lag = []; for (let i = 0; i < s.length - 1; i++) { ds.push(s[i + 1] - s[i]); lag.push(s[i]); }
  const md = mean(ds), ml = mean(lag); let sdl = 0, sll = 0;
  for (let i = 0; i < ds.length; i++) { sdl += (ds[i] - md) * (lag[i] - ml); sll += (lag[i] - ml) ** 2; }
  return sdl / sll;
}
export const halfLife = lam => -Math.LN2 / lam; // for lambda < 0
export function halfLifeFromSeries(s) { const lam = meanReversionSpeed(s); return lam < 0 ? halfLife(lam) : Infinity; }

// 5.5 GARCH(1,1)
export const garchNextVariance = (omega, alpha, beta, epsPrev, varPrev) => omega + alpha * epsPrev ** 2 + beta * varPrev;
export const garchLongRunVariance = (omega, alpha, beta) => omega / (1 - alpha - beta); // needs alpha + beta < 1
export function garchVariancePath(returns, omega, alpha, beta, initVar) { // conditional variance for each return
  const v = new Array(returns.length), m = mean(returns);
  v[0] = initVar ?? returns.reduce((a, r) => a + (r - m) ** 2, 0) / returns.length;
  for (let t = 1; t < returns.length; t++) v[t] = omega + alpha * returns[t - 1] ** 2 + beta * v[t - 1];
  return v;
}
export function garchForecast(omega, alpha, beta, varNow, horizon) { // variance for steps 1..horizon, relaxing to the long-run level
  const V = garchLongRunVariance(omega, alpha, beta);
  return Array.from({ length: horizon }, (_, h) => V + (alpha + beta) ** h * (varNow - V));
}
