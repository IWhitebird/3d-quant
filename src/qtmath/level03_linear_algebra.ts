// Level 3 · Linear algebra. JavaScript ports of qtmath/level03_linear_algebra.py: same names in camelCase, same numbers.
// A matrix is a list of rows.
import { solve } from '../math';

const diag = (n: number, v: number) => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? v : 0)));
const trace = (m: number[][]) => m.reduce((s, r, i) => s + r[i], 0);

// 3.1 Covariance matrix
export function covarianceMatrix(returns: number[][], ddof = 1) { // sample covariance of asset returns; rows are days, columns are assets
  const t = returns.length, n = returns[0].length, mu = new Array(n).fill(0), s = diag(n, 0);
  for (const row of returns) for (let i = 0; i < n; i++) mu[i] += row[i] / t;
  for (const row of returns) for (let i = 0; i < n; i++) { const a = row[i] - mu[i]; for (let j = i; j < n; j++) s[i][j] += a * (row[j] - mu[j]); }
  for (let i = 0; i < n; i++) for (let j = i; j < n; j++) s[j][i] = s[i][j] = s[i][j] / (t - ddof);
  return s;
}
export const covarianceFromVolsCorr = (vols: ArrayLike<number>, corr: number[][]) => corr.map((row, i) => row.map((c, j) => c * vols[i] * vols[j])); // Sigma = D R D
export function isPositiveSemidefinite(sigma: number[][], tol = 1e-10) { // no mix of the assets may have negative variance
  for (let i = 0; i < sigma.length; i++) for (let j = 0; j < i; j++) if (Math.abs(sigma[i][j] - sigma[j][i]) > 1e-10) return false;
  return eigenDecomposition(sigma)[0].at(-1)! >= -tol;
}

// 3.2 Portfolio variance
export function portfolioVariance(weights: ArrayLike<number>, sigma: number[][]) { // w' Sigma w
  let v = 0; for (let i = 0; i < weights.length; i++) for (let j = 0; j < weights.length; j++) v += weights[i] * sigma[i][j] * weights[j];
  return Math.max(v, 0);
}
export const portfolioVolatility = (weights: ArrayLike<number>, sigma: number[][]) => Math.sqrt(portfolioVariance(weights, sigma));
export function twoAssetVolatility(w1: number, vol1: number, vol2: number, rho: number) { // weights w1 and 1 - w1
  const w2 = 1 - w1;
  return Math.sqrt(Math.max((w1 * vol1) ** 2 + (w2 * vol2) ** 2 + 2 * w1 * w2 * rho * vol1 * vol2, 0));
}

// 3.3 Eigenvalues and PCA
export function eigenDecomposition(sigma: number[][]): [number[], number[][]] { // [eigenvalues, descending; eigenvectors in the columns of Q], by cyclic Jacobi rotations (symmetric input)
  const n = sigma.length, A = sigma.map(r => [...r]), Q = diag(n, 1);
  let size = 0; for (const r of A) for (const v of r) size += v * v;
  for (let sweep = 0; sweep < 60; sweep++) {
    let off = 0; for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += A[p][q] ** 2;
    if (off <= 1e-26 * size) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (A[p][q] === 0) continue;
      const th = (A[q][q] - A[p][p]) / (2 * A[p][q]), t = (th < 0 ? -1 : 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < n; k++) { const a = A[k][p], b = A[k][q]; A[k][p] = c * a - s * b; A[k][q] = s * a + c * b; }
      for (let k = 0; k < n; k++) { const a = A[p][k], b = A[q][k]; A[p][k] = c * a - s * b; A[q][k] = s * a + c * b; }
      for (let k = 0; k < n; k++) { const a = Q[k][p], b = Q[k][q]; Q[k][p] = c * a - s * b; Q[k][q] = s * a + c * b; }
    }
  }
  const order = A.map((_, i) => i).sort((i, j) => A[j][j] - A[i][i]);
  return [order.map(i => A[i][i]), Q.map(row => order.map(i => row[i]))];
}
export function pcaExplainedVariance(sigma: number[][]) { // share of total variance of each principal component
  const lam = eigenDecomposition(sigma)[0].map(v => Math.max(v, 0)), total = lam.reduce((a, b) => a + b, 0);
  return lam.map(v => v / total);
}
export function pcaComponents(sigma: number[][], k = 1): [number[], number[][]] { // top-k components: [shares, loadings], each loading column flipped to sum positive
  const Q = eigenDecomposition(sigma)[1], load = Q.map(row => row.slice(0, k));
  for (let j = 0; j < k; j++) if (load.reduce((s, row) => s + row[j], 0) < 0) load.forEach(row => { row[j] = -row[j]; });
  return [pcaExplainedVariance(sigma).slice(0, k), load];
}

// 3.4 Inverse and conditioning
export function conditionNumber(sigma: number[][]) { // kappa = largest eigenvalue / smallest
  const lam = eigenDecomposition(sigma)[0], hi = lam[0], lo = lam.at(-1)!;
  return lo <= 1e-12 * hi ? Infinity : hi / lo;
}
export function minVarianceWeights(sigma: number[][]) { // fully invested minimum variance: Sigma^-1 1 / (1' Sigma^-1 1)
  const x = solve(sigma, new Array(sigma.length).fill(1)), total = x.reduce((a, b) => a + b, 0);
  return x.map(v => v / total);
}

// 3.5 Shrinkage
export const scaledIdentityTarget = (sample: number[][]) => diag(sample.length, trace(sample) / sample.length); // every variance the average one, no co-movement
export function constantCorrelationTarget(sample: number[][]) { // the sample's own variances, every pair at the average correlation
  const n = sample.length, sd = sample.map((r, i) => Math.sqrt(r[i]));
  let sum = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) sum += sample[i][j] / (sd[i] * sd[j]);
  const rbar = n > 1 ? sum / (n * (n - 1)) : 0;
  return sample.map((r, i) => r.map((v, j) => (i === j ? v : rbar * sd[i] * sd[j])));
}
export const shrinkCovariance = (sample: number[][], target: number[][], delta: number) => sample.map((r, i) => r.map((v, j) => delta * target[i][j] + (1 - delta) * v)); // delta F + (1 - delta) S
export function ledoitWolfIntensity(returns: number[][]) { // Ledoit-Wolf (2004) shrinkage intensity toward the scaled identity
  const t = returns.length, n = returns[0].length, s = covarianceMatrix(returns, 0), mu = trace(s) / n, m = new Array(n).fill(0);
  for (const row of returns) for (let i = 0; i < n; i++) m[i] += row[i] / t;
  let d2 = 0, ss = 0, x4 = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { d2 += (s[i][j] - (i === j ? mu : 0)) ** 2 / n; ss += s[i][j] ** 2; }
  for (const row of returns) { let q = 0; for (let i = 0; i < n; i++) q += (row[i] - m[i]) ** 2; x4 += q * q; } // sum over days of (sum_i x_i^2)^2 = sum(x2' x2)
  const b2 = Math.min((x4 / t - ss) / (n * t), d2);
  return d2 <= 0 ? 1 : Math.min(1, Math.max(0, b2 / d2));
}
export function ledoitWolfCovariance(returns: number[][]): [number[][], number] { // [shrunk covariance, its delta]
  const delta = ledoitWolfIntensity(returns), s = covarianceMatrix(returns, 0);
  return [shrinkCovariance(s, scaledIdentityTarget(s), delta), delta];
}
