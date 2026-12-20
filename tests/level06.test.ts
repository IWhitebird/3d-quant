// Level 6 · Stochastic calculus: the same reference values as quant-trading-math/tests/test_level06.py.
import { describe, expect, it } from 'bun:test';
import {
  brownianIncrements, doublingStrategyRuinProbability, gamblersRuinUnfair, gamblersRuinWinProbability, gbmExpectedPrice, gbmLogDrift, itoDiffusion, itoDrift,
  itoLogDrift, quadraticVariation, randomWalkTypicalDistance, randomWalkVariance, simulateBrownianMotion, simulateRandomWalk, volatilityDrag,
} from '../src/qtmath/level06_stochastic_calculus';

const std = (a: number[]) => { const m = a.reduce((s, x) => s + x, 0) / a.length; return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / a.length); };

describe('6.1 random walk', () => {
  it('is typically 10 from the start after 100 fair steps', () => { expect(randomWalkTypicalDistance(100)).toBeCloseTo(10, 12); expect(randomWalkVariance(100)).toBeCloseTo(100, 12); });
  it('scales with the square root of time', () => expect(randomWalkTypicalDistance(400)).toBeCloseTo(2 * randomWalkTypicalDistance(100), 12));
  it('scales straight with the step size', () => expect(randomWalkTypicalDistance(64, 2.5)).toBeCloseTo(20, 12));
  it('simulates walks that match the theory', () => {
    const w = simulateRandomWalk(100, 20000, 0, 1);
    expect(w.length).toBe(20000); expect(w[0].length).toBe(101); expect(w[0][0]).toBe(0);
    expect(Math.abs(std(w.map(p => p[100])) / 10 - 1)).toBeLessThan(0.03);
  });
});

describe('6.2 Brownian motion', () => {
  it('ends with variance t', () => {
    const w = simulateBrownianMotion(100, 2, 20000, 2), end = w.map(p => p[100]);
    expect(w.every(p => p[0] === 0)).toBe(true);
    expect(Math.abs(std(end) ** 2 / 2 - 1)).toBeLessThan(0.05);
    expect(Math.abs(end.reduce((s, x) => s + x, 0) / end.length)).toBeLessThan(0.05);
  });
  it('has squared steps that add up to the time passed: (dW)² = dt', () => {
    expect(Math.abs(quadraticVariation(simulateBrownianMotion(100000, 1, 1, 3)[0]) - 1)).toBeLessThan(0.02);
    expect(quadraticVariation(Float64Array.from({ length: 100001 }, (_, i) => i / 100000))).toBeLessThan(1e-4); // a smooth path leaves nothing
  });
  it('matches qtmath.quadratic_variation on fixed paths', () => { expect(quadraticVariation([0, 1, -1, 2])).toBe(14); expect(quadraticVariation([0, 0.5, 0.2, 0.9, 0.4])).toBeCloseTo(1.08, 12); });
  it('draws increments of the right size', () => expect(Math.abs(std([...brownianIncrements(40000, 4, 1, 5)[0]]) / 0.01 - 1)).toBeLessThan(0.03));
});

describe('6.3 geometric Brownian motion', () => {
  it('grows on average at the drift', () => expect(gbmExpectedPrice(100, 0.08, 5)).toBeCloseTo(149.18246976, 7));
  it('has a typical growth rate of mu - sigma²/2', () => { expect(gbmLogDrift(0.10, 0.20)).toBeCloseTo(0.08, 12); expect(volatilityDrag(0.20)).toBeCloseTo(0.02, 12); });
});

describe("6.4 Itô's lemma", () => {
  it('gives ln S a drift of mu - sigma²/2', () => { expect(itoLogDrift(0.10, 0.20)).toBeCloseTo(0.08, 12); expect(itoLogDrift(0.08, 0.20)).toBeCloseTo(0.06, 12); });
  it('reduces to the ordinary chain rule when there is no noise', () => { expect(itoDrift(1, 2, 5, 3, 0)).toBeCloseTo(7, 12); expect(itoDiffusion(2, 0.5)).toBeCloseTo(1, 12); });
  it('adds sigma² for f = x²', () => { expect(itoDrift(0, 6, 2, 0.1, 0.2)).toBeCloseTo(0.64, 12); expect(itoDrift(0, 2, 2, 0.08, 0.2)).toBeCloseTo(0.2, 12); });
});

describe("6.5 martingales and gambler's ruin", () => {
  it('wins 30% of the time starting with 30 of 100 on a fair coin', () => { expect(gamblersRuinWinProbability(30, 100)).toBeCloseTo(0.3, 12); expect(gamblersRuinUnfair(30, 100, 0.5)).toBeCloseTo(0.3, 12); });
  it('collapses when the coin is slightly unfair', () => {
    expect(gamblersRuinUnfair(30, 100, 0.49)).toBeCloseTo(0.04327365, 8); expect(gamblersRuinUnfair(30, 100, 0.48)).toBeCloseTo(0.00335391, 8);
    expect(gamblersRuinUnfair(30, 100, 0.51)).toBeCloseTo(0.71188567, 8); expect(gamblersRuinUnfair(30, 100, 0.52)).toBeCloseTo(0.90970207, 8);
    expect(gamblersRuinUnfair(90, 100, 0.49)).toBeCloseTo(0.66413601, 8);
  });
  it('handles the edges', () => { expect(gamblersRuinUnfair(0, 100, 0.5)).toBe(0); expect(gamblersRuinUnfair(100, 100, 0.5)).toBe(1); });
  it('cannot beat a fair game by doubling after losses', () => {
    const ruin = doublingStrategyRuinProbability(1023, 1, 0.5);
    expect(ruin).toBeCloseTo(1 / 1024, 15); expect((1 - ruin) * 1 - ruin * 1023).toBeCloseTo(0, 9);
    expect(doublingStrategyRuinProbability(30, 1, 0.5)).toBeCloseTo(0.0625, 12); expect(doublingStrategyRuinProbability(100, 1, 0.5)).toBeCloseTo(0.015625, 12);
  });
});
