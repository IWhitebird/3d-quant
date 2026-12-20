// Level 6 · Stochastic calculus. JavaScript ports of qtmath/level06_stochastic_calculus.py: same names in camelCase, same numbers.
// The simulators draw from this app's own seeded generators, so a simulated path differs from numpy's for the same seed; the formulas match exactly.
import { rng, uniform } from '../math';

// 6.1 Random walk
export const randomWalkVariance = (t: number, sigma = 1) => t * sigma * sigma; // Var = t sigma^2
export const randomWalkTypicalDistance = (t: number, sigma = 1) => Math.sqrt(randomWalkVariance(t, sigma)); // one standard deviation: sigma sqrt(t)
export function simulateRandomWalk(nSteps: number, nPaths = 1, s0 = 0, seed = 0) { // fair +1/-1 walks, each of nSteps + 1 points
  const u = uniform(seed);
  return Array.from({ length: nPaths }, () => { const w = new Float64Array(nSteps + 1); w[0] = s0; for (let k = 1; k <= nSteps; k++) w[k] = w[k - 1] + (u() < 0.5 ? -1 : 1); return w; });
}

// 6.2 Brownian motion
export function brownianIncrements(nSteps: number, t = 1, nPaths = 1, seed = 0) { // dW ~ N(0, dt), dt = t / nSteps
  const g = rng(seed), sd = Math.sqrt(t / nSteps);
  return Array.from({ length: nPaths }, () => Float64Array.from({ length: nSteps }, () => sd * g()));
}
export function simulateBrownianMotion(nSteps: number, t = 1, nPaths = 1, seed = 0) { // W_0 = 0, W_t ~ N(0, t)
  return brownianIncrements(nSteps, t, nPaths, seed).map(dw => { const w = new Float64Array(nSteps + 1); for (let k = 0; k < nSteps; k++) w[k + 1] = w[k] + dw[k]; return w; });
}
export function quadraticVariation(path: ArrayLike<number>) { // sum of squared increments; for Brownian motion it tends to t, the meaning of (dW)^2 = dt
  let s = 0; for (let k = 1; k < path.length; k++) s += (path[k] - path[k - 1]) ** 2;
  return s;
}

// 6.3 Geometric Brownian motion
export const gbmExpectedPrice = (s0: number, mu: number, t: number) => s0 * Math.exp(mu * t); // E[S_t]
export const gbmLogDrift = (mu: number, sigma: number) => mu - 0.5 * sigma * sigma; // drift of ln S, the typical growth rate
export const volatilityDrag = (sigma: number) => 0.5 * sigma * sigma; // sigma^2 / 2 a year

// 6.4 Itô's lemma
export const itoDrift = (fT: number, fX: number, fXx: number, mu: number, sigma: number) => fT + mu * fX + 0.5 * sigma * sigma * fXx; // drift of df under dX = mu dt + sigma dW
export const itoDiffusion = (fX: number, sigma: number) => sigma * fX; // coefficient of dW in df
export const itoLogDrift = (mu: number, sigma: number) => itoDrift(0, 1, -1, mu, sigma); // Itô on ln S: mu - sigma^2 / 2

// 6.5 Martingales and gambler's ruin
export const gamblersRuinWinProbability = (start: number, target: number) => start / target; // fair game, stop at 0 or target
export function gamblersRuinUnfair(start: number, target: number, p: number) { // P(reach target before 0) with +1/-1 bets won with probability p
  if (start <= 0) return 0;
  if (start >= target) return 1;
  if (p === 0.5) return start / target;
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  const r = (1 - p) / p;
  return (1 - r ** start) / (1 - r ** target);
}
export function doublingStrategyRuinProbability(bankroll: number, firstBet = 1, p = 0.5) { // chance that double-after-loss meets a losing streak the bankroll cannot cover
  const k = Math.floor(Math.log2(bankroll / firstBet + 1) + 1e-12);
  return (1 - p) ** k;
}
