// Shared numeric core and number formatting. The formula-by-formula ports of the tested Python package (qtmath)
// live in src/qtmath/, one file per level; tests/ checks them against the same reference values.

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
export const normPdf = (x: number) => Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
export function normCdf(x: number) { // Abramowitz-Stegun 26.2.17, |error| < 7.5e-8
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const tail = normPdf(x) * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x >= 0 ? 1 - tail : tail;
}
export function blackScholes(S: number, K: number, r: number, sigma: number, T: number) {
  const sq = sigma * Math.sqrt(T), d1 = (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) / sq, d2 = d1 - sq, disc = Math.exp(-r * T);
  return {
    price: S * normCdf(d1) - K * disc * normCdf(d2), delta: normCdf(d1), gamma: normPdf(d1) / (S * sq),
    vega: S * normPdf(d1) * Math.sqrt(T), theta: -S * normPdf(d1) * sigma / (2 * Math.sqrt(T)) - r * K * disc * normCdf(d2),
  };
}
export const kellyFraction = (p: number, b: number) => p - (1 - p) / b;
export const kellyGrowth = (p: number, b: number, f: number) => p * Math.log(1 + b * f) + (1 - p) * Math.log(1 - f);
export function uniform(seed: number) { // seeded uniform numbers in [0, 1), so the "random" picture is identical on every visit and stable under the sliders
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function rng(seed: number) { // seeded standard normals
  const u = uniform(seed);
  return () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u());
}
export function normInv(p: number): number { // inverse normal CDF, Acklam's rational approximation, |relative error| < 1.2e-9
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.3577518672690, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  if (p > 1 - 0.02425) return -normInv(1 - p);
  if (p < 0.02425) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  const q = p - 0.5, r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}
export function solve(A: readonly (readonly number[])[], b: ArrayLike<number>) { // solve A x = b by Gaussian elimination with partial pivoting; A is a list of rows and is left untouched
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let piv = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    [M[c], M[piv]] = [M[piv], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let j = c; j <= n; j++) M[r][j] -= f * M[c][j]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}
export const damp = (cur: number, to: number, rate: number, dt: number) => cur + (to - cur) * (1 - Math.exp(-dt * rate)); // frame-rate independent easing toward a target
export const mean = (a: ArrayLike<number>) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s / a.length; };
export const stdev = (a: ArrayLike<number>) => { const m = mean(a); let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - m) ** 2; return Math.sqrt(s / (a.length - 1)); }; // sample standard deviation (ddof = 1), as numpy.std(ddof=1)
export const pct = (x: number, d = 1) => (x * 100).toFixed(d) + '%';
export const num = (x: number, d = 2) => x.toFixed(d);
export const usd = (x: number, d = 2) => '$' + x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
