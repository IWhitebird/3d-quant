// Level 4 · Calculus and optimization. JavaScript ports of qtmath/level04_calculus_optimization.py: same names in camelCase, same numbers.
import { mean, solve } from '../math.js';

// 4.1 Taylor expansion
export const taylorApprox = (f0, f1, f2, h) => f0 + f1 * h + 0.5 * f2 * h * h; // f(x + h) from the value, slope and bend at x
export const sqrtTaylor = (n, base) => taylorApprox(base, 0.5 / base, -0.25 / base ** 3, n - base * base); // sqrt(n) from a nearby square
export const optionPnlTaylor = (delta, gamma, theta, dS, dt = 0) => delta * dS + 0.5 * gamma * dS * dS + theta * dt; // theta per unit of dt

// 4.2 Gradient descent
export function gradientDescent(grad, theta0, lr, nSteps = 100) { // theta <- theta - lr * grad(theta)
  let theta = [...theta0];
  for (let i = 0; i < nSteps; i++) { const g = grad(theta); theta = theta.map((v, k) => v - lr * g[k]); }
  return theta;
}
export const maxStableLearningRate = curvature => 2 / curvature;
export const gdConverges = (lr, curvature) => Math.abs(1 - lr * curvature) < 1;

// 4.3 Lagrange multipliers
export const lagrangeMaxProduct = total => [total / 2, total / 2, total * total / 4]; // maximise x*y with x + y = total: [x, y, best]
export function equalityConstrainedQuadratic(Q, c, A, b) { // minimise 0.5 x'Qx - c'x subject to A x = b, by solving the KKT system; returns [x, lambda]
  const n = Q.length, m = A.length, K = [];
  for (let i = 0; i < n; i++) K.push([...Q[i], ...A.map(r => r[i])]);
  for (let j = 0; j < m; j++) K.push([...A[j], ...new Array(m).fill(0)]);
  const sol = solve(K, [...c, ...b]);
  return [sol.slice(0, n), sol.slice(n)];
}

// 4.4 Mean-variance weights
export const meanVarianceWeights = (mu, cov, gamma = 1) => solve(cov, mu).map(w => w / gamma); // w* = (1/gamma) inv(Sigma) mu
export function meanVarianceWeightsBudget(mu, cov, gamma = 1) { // the same, with the weights forced to sum to 1 (a Lagrange multiplier on the budget)
  const sMu = solve(cov, mu), s1 = solve(cov, mu.map(() => 1)), sum = a => a.reduce((p, q) => p + q, 0), lam = (sum(sMu) - gamma) / sum(s1);
  return sMu.map((v, i) => (v - lam * s1[i]) / gamma);
}

// 4.5 Convexity and Jensen
export const volatilityDragGrowth = (meanReturn, sigma) => meanReturn - sigma * sigma / 2; // growth ~ mean - sigma^2 / 2
export const jensenGap = (f, samples) => mean(samples.map(f)) - f(mean(samples)); // E[f(X)] - f(E[X]); never negative for a convex f
export const roundTripReturn = (...returns) => returns.reduce((a, r) => a * (1 + r), 1) - 1; // compound a run of simple returns
