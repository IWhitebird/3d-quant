// Level 2 · Statistics. JavaScript ports of qtmath/level02_statistics.py: same names in camelCase, same numbers.
import { mean, solve } from '../math.js';

// 2.3 OLS regression
export function olsBeta(X, y, addIntercept = false) { // beta = (X'X)^-1 X'y; X is a list of rows (or of numbers for one variable)
  const rows = X.map(r => { const v = typeof r === 'number' ? [r] : [...r]; return addIntercept ? [1, ...v] : v; }), k = rows[0].length;
  const A = Array.from({ length: k }, () => new Array(k).fill(0)), b = new Array(k).fill(0);
  rows.forEach((r, i) => { for (let p = 0; p < k; p++) { b[p] += r[p] * y[i]; for (let q = 0; q < k; q++) A[p][q] += r[p] * r[q]; } });
  return solve(A, b);
}
export function olsBetaOneVariable(x, y) { // beta = Cov(x, y) / Var(x)
  const mx = mean(x), my = mean(y); let sxy = 0, sxx = 0;
  for (let i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; }
  return sxy / sxx;
}
export function olsFit(x, y) { // y = alpha + beta x
  const beta = olsBetaOneVariable(x, y), alpha = mean(y) - beta * mean(x);
  return { alpha, beta, r2: rSquared(y, Array.from(x, v => alpha + beta * v)) };
}

// 2.4 Correlation and R²
export function correlation(x, y) {
  const mx = mean(x), my = mean(y); let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
  return sxy / Math.sqrt(sxx * syy);
}
export function rSquared(y, yPred) { // 1 - SS_res / SS_tot
  const my = mean(y); let res = 0, tot = 0;
  for (let i = 0; i < y.length; i++) { res += (y[i] - yPred[i]) ** 2; tot += (y[i] - my) ** 2; }
  return 1 - res / tot;
}
