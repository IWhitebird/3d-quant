// Quant math and number formatting. Mirrors the tested Python in quant-trading-math (qtmath);
// tests/math.test.js checks the same reference values.

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = x => 1 - Math.pow(1 - clamp(x), 3);
export const normPdf = x => Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
export function normCdf(x) { // Abramowitz-Stegun 26.2.17, |error| < 7.5e-8
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const tail = normPdf(x) * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x >= 0 ? 1 - tail : tail;
}
export function blackScholes(S, K, r, sigma, T) {
  const sq = sigma * Math.sqrt(T), d1 = (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) / sq, d2 = d1 - sq, disc = Math.exp(-r * T);
  return {
    price: S * normCdf(d1) - K * disc * normCdf(d2), delta: normCdf(d1), gamma: normPdf(d1) / (S * sq),
    vega: S * normPdf(d1) * Math.sqrt(T), theta: -S * normPdf(d1) * sigma / (2 * Math.sqrt(T)) - r * K * disc * normCdf(d2),
  };
}
export const kellyFraction = (p, b) => p - (1 - p) / b;
export const kellyGrowth = (p, b, f) => p * Math.log(1 + b * f) + (1 - p) * Math.log(1 - f);
export function rng(seed) { // seeded normals, so the "random" picture is identical on every visit and stable under the sliders
  let a = seed >>> 0;
  const u = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u());
}
export const pct = (x, d = 1) => (x * 100).toFixed(d) + '%';
export const num = (x, d = 2) => x.toFixed(d);
export const usd = (x, d = 2) => '$' + x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
