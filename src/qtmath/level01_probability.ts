// Level 1 · Probability. JavaScript ports of qtmath/level01_probability.py: same names in camelCase, same numbers.
import { normCdf } from '../math';

const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };

// 1.1 Bayes' rule
export const bayesRule = (pBGivenA: number, pA: number, pB: number) => Math.min(pBGivenA * pA / pB, 1); // P(A | B) = P(B | A) P(A) / P(B)
export const bayesPosterior = (prior: number, pPosGivenA: number, pPosGivenNotA: number) => pPosGivenA * prior / (pPosGivenA * prior + pPosGivenNotA * (1 - prior));

// 1.2 Linearity of expectation
export const expectedSum = (means: number[]) => means.reduce((a, b) => a + b, 0); // E[X1 + ... + Xn] = sum of E[Xi], dependence does not matter
export const expectedPortfolioPnl = (weights: ArrayLike<number>, expectedPnls: ArrayLike<number>) => dot(weights, expectedPnls); // a book's expected P&L, position by position
export const expectedFixedPoints = (n: number) => n * (1 / n); // cards back in their own spot after a shuffle: n slots, each right 1 time in n

// 1.3 Variance
export function variance(values: number[], probs?: ArrayLike<number>) { // Var(X) = E[X²] - (E[X])²; equal chances when probs is left out
  const p = probs || values.map(() => 1 / values.length), ex = dot(p, values), ex2 = dot(p, values.map(v => v * v));
  return Math.max(ex2 - ex * ex, 0);
}
export const varianceOfSum = (varX: number, varY: number, covXy: number) => varX + varY + 2 * covXy; // Var(X + Y) = Var X + Var Y + 2 Cov(X, Y)

// 1.4 Total expectation
export const totalExpectation = (scenarioProbs: ArrayLike<number>, conditionalMeans: ArrayLike<number>) => dot(scenarioProbs, conditionalMeans); // E[X] = sum of P(scenario) x E[X | scenario]
export const expectedTrialsUntilSuccess = (p: number) => 1 / p; // average number of tries until the first success

// 1.5 Key distributions
export const geometricPmf = (k: number, p: number) => (1 - p) ** (k - 1) * p; // P(first success on try k), k = 1, 2, ...
export function poissonPmf(k: number, lam: number) { // lam^k e^(-lam) / k!, worked in logs so a large k stays finite
  if (lam === 0) return k === 0 ? 1 : 0;
  let logFact = 0; for (let i = 2; i <= k; i++) logFact += Math.log(i);
  return Math.exp(k * Math.log(lam) - lam - logFact);
}
export function poissonCdf(k: number, lam: number) { let s = 0; for (let i = 0; i <= k; i++) s += poissonPmf(i, lam); return s; } // P(K <= k)
export const normalCoverage = (k: number) => normCdf(k) - normCdf(-k); // chance a normal value lands within k standard deviations of its mean
export function couponCollectorExpectation(n: number) { let s = 0; for (let i = 1; i <= n; i++) s += 1 / i; return n * s; } // rolls to see all n faces
