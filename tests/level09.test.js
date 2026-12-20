// Level 9 · Microstructure and execution: the same reference values as quant-trading-math/tests/test_level09.py.
import { describe, expect, it } from 'bun:test';
import {
  asQuotes, bookImbalance, halfSpreadCostBps, implementationShortfall, midPrice, optimalSpread, reservationPrice, spreadBps, sqrtImpact, twap, vwap, weightedMid,
} from '../src/qtmath/level09_microstructure.js';

describe('9.1 spread and mid', () => {
  it('reads the sheet book: 99.98 / 100.02 is a mid of 100 and 4 bps', () => { expect(midPrice(99.98, 100.02)).toBeCloseTo(100, 10); expect(spreadBps(99.98, 100.02)).toBeCloseTo(4, 9); });
  it('charges a round trip the full spread, two half spreads', () => expect(2 * halfSpreadCostBps(99.98, 100.02)).toBeCloseTo(spreadBps(99.98, 100.02), 12));
  it('is zero for a locked book and scales with the price', () => { expect(spreadBps(100, 100)).toBe(0); expect(spreadBps(49.99, 50.01)).toBeCloseTo(4, 9); });
});

describe('9.2 order-book imbalance', () => {
  it('answers the interview: bid 99.98 x 10, ask 100.02 x 30', () => { expect(bookImbalance(10, 30)).toBeCloseTo(0.25, 12); expect(weightedMid(99.98, 100.02, 10, 30)).toBeCloseTo(99.99, 10); });
  it('handles the edges', () => { expect(bookImbalance(5, 5)).toBe(0.5); expect(bookImbalance(0, 7)).toBe(0); });
  it('is the plain mid for equal sizes and leans toward the thin side otherwise', () => {
    expect(weightedMid(99.98, 100.02, 20, 20)).toBeCloseTo(100, 10); expect(weightedMid(99.98, 100.02, 30, 10)).toBeCloseTo(100.01, 10);
  });
});

describe('9.3 square-root impact', () => {
  it('gives the sheet number: 2% vol, 1% of daily volume, about 0.2%', () => expect(sqrtImpact(0.02, 1, 100, 1)).toBeCloseTo(0.002, 12));
  it('grows less than in proportion: 4x the size, 2x the impact', () => expect(sqrtImpact(0.02, 4, 100)).toBeCloseTo(2 * sqrtImpact(0.02, 1, 100), 12));
  it('halves for each piece when an order is split in four', () => expect(sqrtImpact(0.02, 0.25, 100)).toBeCloseTo(sqrtImpact(0.02, 1, 100) / 2, 12));
  it('is zero for no order', () => expect(sqrtImpact(0.02, 0, 100)).toBe(0));
});

describe('9.4 VWAP, TWAP and shortfall', () => {
  it('matches the worked example', () => { expect(vwap([100, 101], [10, 30])).toBeCloseTo(100.75, 12); expect(twap([100, 101])).toBeCloseTo(100.5, 12); });
  it('makes TWAP and VWAP agree when volume is even', () => { const p = [10, 11, 12, 13]; expect(vwap(p, [5, 5, 5, 5])).toBeCloseTo(twap(p), 12); });
  it('charges a buy 20 for fills at 100.1 and 100.3', () => expect(implementationShortfall('buy', 100, [100.1, 100.3], [50, 50])).toBeCloseTo(20, 9));
  it('handles sells and the part left unfilled', () => {
    expect(implementationShortfall('sell', 100, [99.9], [100])).toBeCloseTo(10, 9);
    expect(implementationShortfall('buy', 100, [100], [60], 100, 101)).toBeCloseTo(40, 9);
  });
});

describe('9.5 Avellaneda-Stoikov', () => {
  it('shifts the reservation price down when long and up when short', () => {
    expect(reservationPrice(100, 5, 0.1, 2, 1)).toBeCloseTo(98, 12); expect(reservationPrice(100, -5, 0.1, 2, 1)).toBeCloseTo(102, 12); expect(reservationPrice(100, 0, 0.1, 2, 1)).toBeCloseTo(100, 12);
  });
  it('gives the sheet spread of 1.2908', () => expect(optimalSpread(0.1, 0.02, 1, 1.5)).toBeCloseTo(0.1 * 0.02 ** 2 + 20 * Math.log(1 + 0.1 / 1.5), 12));
  it('moves both quotes down for a long inventory and keeps their width', () => {
    const [b0, a0] = asQuotes(100, 0, 0.1, 2, 1, 1.5), [b1, a1] = asQuotes(100, 5, 0.1, 2, 1, 1.5);
    expect(b1).toBeLessThan(b0); expect(a1).toBeLessThan(a0); expect(a1 - b1).toBeCloseTo(a0 - b0, 12); expect(b0 + a0).toBeCloseTo(200, 10);
    expect(b1).toBeCloseTo(97.155, 3); expect(a1).toBeCloseTo(98.845, 3); // the README's worked numbers
  });
});
