// Level 7 · Derivatives. JavaScript ports of qtmath/level07_derivatives.py: same names in camelCase, same argument order, same numbers.
// (black_scholes_call lives in src/math.js as blackScholes(...).price, where the Black-Scholes scene has always used it.)
import { blackScholes, normCdf, normPdf } from '../math';

// 7.1 Black-Scholes
export function d1d2(S: number, K: number, r: number, sigma: number, T: number) { const sq = sigma * Math.sqrt(T), d1 = (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) / sq; return [d1, d1 - sq]; }
export const blackScholesCall = (S: number, K: number, r: number, sigma: number, T: number) => blackScholes(S, K, r, sigma, T).price;
export function blackScholesPut(S: number, K: number, r: number, sigma: number, T: number) { const [d1, d2] = d1d2(S, K, r, sigma, T); return K * Math.exp(-r * T) * normCdf(-d2) - S * normCdf(-d1); }

// 7.2 Put-call parity: C - P = S - K exp(-rT)
export const putFromCall = (call: number, S: number, K: number, r: number, T: number) => call - S + K * Math.exp(-r * T);
export const callFromPut = (put: number, S: number, K: number, r: number, T: number) => put + S - K * Math.exp(-r * T);
export const parityGap = (call: number, put: number, S: number, K: number, r: number, T: number) => (call - put) - (S - K * Math.exp(-r * T)); // zero means no arbitrage

// 7.3 The Greeks
export function delta(S: number, K: number, r: number, sigma: number, T: number, kind = 'call') { const d = normCdf(d1d2(S, K, r, sigma, T)[0]); return kind === 'call' ? d : d - 1; }
export const gamma = (S: number, K: number, r: number, sigma: number, T: number) => normPdf(d1d2(S, K, r, sigma, T)[0]) / (S * sigma * Math.sqrt(T)); // same for calls and puts
export const vega = (S: number, K: number, r: number, sigma: number, T: number) => S * normPdf(d1d2(S, K, r, sigma, T)[0]) * Math.sqrt(T); // per 1.00 of volatility
export function theta(S: number, K: number, r: number, sigma: number, T: number, kind = 'call') { // per year; negative for a long option
  const [d1, d2] = d1d2(S, K, r, sigma, T), decay = -S * normPdf(d1) * sigma / (2 * Math.sqrt(T)), carry = r * K * Math.exp(-r * T);
  return kind === 'call' ? decay - carry * normCdf(d2) : decay + carry * normCdf(-d2);
}
export function rho(S: number, K: number, r: number, sigma: number, T: number, kind = 'call') { // per 1.00 of interest rate
  const d2 = d1d2(S, K, r, sigma, T)[1], disc = K * T * Math.exp(-r * T);
  return kind === 'call' ? disc * normCdf(d2) : -disc * normCdf(-d2);
}

// 7.4 Implied volatility: the sigma at which the model price equals the market price. No closed form, so search for it.
// Returns NaN where the Python raises: a price outside the no-arbitrage bounds, or no root between lo and hi.
export function impliedVol(price: number, S: number, K: number, r: number, T: number, kind = 'call', lo = 1e-6, hi = 5) {
  const f = kind === 'call' ? blackScholesCall : blackScholesPut, disc = K * Math.exp(-r * T);
  const lower = kind === 'call' ? Math.max(S - disc, 0) : Math.max(disc - S, 0), upper = kind === 'call' ? S : disc;
  if (!(lower < price && price < upper) || f(S, K, r, lo, T) > price || f(S, K, r, hi, T) < price) return NaN;
  for (let i = 0; i < 80; i++) { const mid = 0.5 * (lo + hi); if (f(S, K, r, mid, T) < price) lo = mid; else hi = mid; } // the price rises with sigma, so bisect
  return 0.5 * (lo + hi);
}

// 7.5 Gamma P&L of a delta-hedged option over dt years
export const gammaPnl = (gamma_: number, S: number, realizedVol: number, impliedVol_: number, dt: number) => 0.5 * gamma_ * S * S * (realizedVol ** 2 - impliedVol_ ** 2) * dt;
export const breakevenMove = (sigmaImplied: number, S: number, dt: number) => S * sigmaImplied * Math.sqrt(dt); // the move the stock must beat in dt to pay for the time decay
