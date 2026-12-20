// Level 7 · Derivatives: the same reference values as quant-trading-math/tests/test_level07.py.
import { describe, expect, it } from 'bun:test';
import {
  blackScholesCall, blackScholesPut, breakevenMove, callFromPut, d1d2, delta, gamma, gammaPnl, impliedVol, parityGap, putFromCall, rho, theta, vega,
} from '../src/qtmath/level07_derivatives';

const A: [number, number, number, number, number] = [100, 100, 0.05, 0.2, 1], B: [number, number, number, number, number] = [87, 95, 0.03, 0.35, 0.4]; // S, K, r, sigma, T
// Prices are checked to 4 decimals: the shared normCdf is accurate to 7.5e-8, which is about 1e-5 on a $100 stock.

describe('7.1 Black-Scholes', () => {
  it('prices the sheet example', () => { expect(blackScholesCall(...A)).toBeCloseTo(10.4505836, 4); expect(blackScholesCall(...B)).toBeCloseTo(4.9990826, 4); });
  it('gives d1 = 0.35 and d2 = 0.15', () => { const [d1, d2] = d1d2(...A); expect(d1).toBeCloseTo(0.35, 12); expect(d2).toBeCloseTo(0.15, 12); });
  it('is worth the stock minus the discounted strike when deep in the money', () => expect(blackScholesCall(1000, 100, 0.05, 0.2, 1)).toBeCloseTo(1000 - 100 * Math.exp(-0.05), 4));
});

describe('7.2 put-call parity', () => {
  it('gives the 5.57 put', () => {
    expect(putFromCall(10.45, 100, 100, 0.05, 1)).toBeCloseTo(5.5729425, 6);
    expect(blackScholesPut(...A)).toBeCloseTo(5.573526, 4);
    expect(blackScholesPut(...B)).toBeCloseTo(11.8658953, 4);
  });
  it('holds for Black-Scholes prices at any inputs', () => {
    const c = blackScholesCall(...B), p = blackScholesPut(...B);
    expect(parityGap(c, p, 87, 95, 0.03, 0.4)).toBeCloseTo(0, 10);
    expect(callFromPut(p, 87, 95, 0.03, 0.4)).toBeCloseTo(c, 10);
  });
  it('spots the arbitrage', () => { expect(parityGap(10.45, 4.57, 100, 100, 0.05, 1)).toBeCloseTo(1.0029425, 6); expect(parityGap(12, 5.57, 100, 100, 0.05, 1)).toBeCloseTo(1.5529425, 6); });
});

describe('7.3 the Greeks', () => {
  it('matches the sheet example', () => {
    expect(delta(...A)).toBeCloseTo(0.6368307, 6); expect(delta(...A, 'put')).toBeCloseTo(-0.3631693, 6);
    expect(gamma(...A)).toBeCloseTo(0.01876202, 7); expect(vega(...A)).toBeCloseTo(37.5240347, 5);
    expect(theta(...A)).toBeCloseTo(-6.4140275, 5); expect(theta(...A, 'put')).toBeCloseTo(-1.6578804, 5);
    expect(rho(...A)).toBeCloseTo(53.2324815, 4); expect(rho(...A, 'put')).toBeCloseTo(-41.8904609, 4);
  });
  it('matches qtmath away from the money', () => {
    expect(delta(...B)).toBeCloseTo(0.4080701, 6); expect(gamma(...B)).toBeCloseTo(0.02016292, 7); expect(vega(...B)).toBeCloseTo(21.3658372, 5);
    expect(theta(...B)).toBeCloseTo(-10.2626443, 5); expect(rho(...B)).toBeCloseTo(12.2012065, 4);
  });
  it('agrees with finite differences of the price', () => {
    const h = 1e-3, f = (S = 100, s = 0.2, T = 1) => blackScholesCall(S, 100, 0.05, s, T);
    expect(delta(...A)).toBeCloseTo((f(100 + h) - f(100 - h)) / (2 * h), 4);
    expect(vega(...A)).toBeCloseTo((f(100, 0.2 + h) - f(100, 0.2 - h)) / (2 * h), 2);
    expect(theta(...A)).toBeCloseTo(-(f(100, 0.2, 1 + h) - f(100, 0.2, 1 - h)) / (2 * h), 2);
  });
  it('has gamma highest at the money near expiry', () => {
    const T = 1 / 52, atm = gamma(100, 100, 0, 0.2, T);
    expect(atm).toBeGreaterThan(gamma(90, 100, 0, 0.2, T)); expect(atm).toBeGreaterThan(gamma(110, 100, 0, 0.2, T)); expect(atm).toBeGreaterThan(gamma(100, 100, 0, 0.2, 1));
  });
});

describe('7.4 implied volatility', () => {
  it('recovers 20% from the 10.45 call', () => expect(impliedVol(10.45, 100, 100, 0.05, 1)).toBeCloseTo(0.19998, 4));
  it('round-trips calls and puts', () => {
    for (const sig of [0.05, 0.2, 0.8, 2]) {
      expect(impliedVol(blackScholesCall(100, 110, 0.03, sig, 0.5), 100, 110, 0.03, 0.5)).toBeCloseTo(sig, 6);
      expect(impliedVol(blackScholesPut(100, 110, 0.03, sig, 0.5), 100, 110, 0.03, 0.5, 'put')).toBeCloseTo(sig, 6);
    }
  });
  it('rejects prices outside the no-arbitrage bounds', () => { expect(impliedVol(0.5, 100, 100, 0.05, 1)).toBeNaN(); expect(impliedVol(101, 100, 100, 0.05, 1)).toBeNaN(); });
});

describe('7.5 gamma P&L', () => {
  const g = gamma(...A);
  it('wins when realized beats implied and loses when it does not', () => {
    expect(gammaPnl(g, 100, 0.3, 0.2, 1 / 252)).toBeCloseTo(0.01861311, 7); // "0.0186"
    expect(gammaPnl(g, 100, 0.1, 0.2, 1 / 252)).toBeCloseTo(-0.01116787, 7);
  });
  it('bleeds the time decay in a flat market and breaks even at implied', () => { expect(gammaPnl(g, 100, 0, 0.2, 1 / 252)).toBeLessThan(0); expect(gammaPnl(g, 100, 0.2, 0.2, 1 / 252)).toBe(0); });
  it('gives the 1.26 break-even move', () => expect(breakevenMove(0.2, 100, 1 / 252)).toBeCloseTo(1.2598816, 6));
});
