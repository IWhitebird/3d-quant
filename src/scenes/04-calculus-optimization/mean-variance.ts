import * as THREE from 'three';
import { label, thin, fatLine, axes, ramp, makePoints, makeRibbon, makeMarker } from '../../kit';
import { clamp, ease, uniform, pct, num } from '../../math';
import { meanVarianceWeightsBudget } from '../../qtmath/level04_calculus_optimization';
import { T } from '../../theme';
import { defineScene } from '../../scene';
import type { Vec3 } from '../../scene';

// Two stock funds that are near-twins (A and B) and a bond fund. Only A's forecast and the A-B correlation move.
const VOL = [0.18, 0.18, 0.06], NAME = ['A', 'B', 'Bonds'], N = 520, NF = 49, TOP = 0.2, U = uniform(31);
const MIX: Vec3[] = []; while (MIX.length < N) { const a = -0.5 + 1.7 * U(), b = -0.5 + 1.7 * U(), c = 1 - a - b; if (c > -0.5 && c < 1.5) MIX.push([a, b, c]); } // random mixes, some with a little borrowing or short selling
interface Market { mu: number[]; cov: number[][] }
const market = (p: { rho: number; muA: number }) => { // forecasts and the covariance table for the current sliders
  const c = [[1, p.rho, 0.1], [p.rho, 1, 0.1], [0.1, 0.1, 1]];
  return { mu: [p.muA, 0.08, 0.03], cov: c.map((r, i) => r.map((v, j) => v * VOL[i] * VOL[j])) };
};
const stats = (w: ArrayLike<number>, { mu, cov }: Market) => { // expected return and risk of one mix
  let r = 0, v = 0; for (let i = 0; i < 3; i++) { r += w[i] * mu[i]; for (let j = 0; j < 3; j++) v += w[i] * w[j] * cov[i][j]; }
  return [r, Math.sqrt(v)];
};
function frontier(M: Market) { // every frontier mix is the safest mix plus some multiple of one fixed trade, so it can be read off for any level of risk
  const safe = meanVarianceWeightsBudget(M.mu, M.cov, 1e9), tilt = meanVarianceWeightsBudget(M.mu, M.cov, 1).map((v, i) => v - safe[i]), s0 = stats(safe, M)[1];
  let q = 0; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) q += tilt[i] * tilt[j] * M.cov[i][j];
  return { s0, at: (risk: number) => { const t = Math.sqrt(Math.max(risk * risk - s0 * s0, 0) / q); return safe.map((v, i) => v + t * tilt[i]); } };
}
const X = (risk: number) => clamp(-1 + 2 * (risk - 0.04) / (TOP - 0.04), -1.05, 1.06), Y = (ret: number) => clamp((ret - 0.02) / 0.08, 0, 1.12), H = (w: number) => Math.min(Math.abs(w), 2.2) * 0.42;
const share = (w: number) => (w < -0.005 ? 'short ' : '') + pct(Math.abs(w), 0);

export default defineScene({
  id: 'mean-variance', ref: '4.4', nav: 'Mean-variance', cam: [2.7, 2.3, 4.3],
  title: 'A 1% change of mind can flip the whole portfolio',
  tex: String.raw`w^*=\dfrac{1}{\gamma}\,\Sigma^{-1}\mu`,
  plain: 'On the back wall, each dot is one way to split your money between two stock funds, <b>A</b> and <b>B</b>, and bonds. The bright line is the <b>efficient frontier</b>: the most return for each level of risk. The three bands show what is inside every frontier mix, and the red line marks the one the formula picks for you.',
  controls: [
    { key: 'gamma', label: 'Your caution (risk aversion γ)', min: 2, max: 12, step: 0.5, value: 4, fmt: v => num(v, 1) },
    { key: 'muA', label: 'Forecast return for fund A', min: 0.06, max: 0.1, step: 0.001, value: 0.08, fmt: v => pct(v) },
    { key: 'rho', label: 'How alike funds A and B are', min: 0, max: 0.98, step: 0.01, value: 0.85, fmt: v => num(v) },
  ],
  tries: [
    { label: "Raise fund A's forecast by 1%", set: { gamma: 4, muA: 0.09, rho: 0.85 }, note: 'A jumps from 24% to 52% of the portfolio and its twin B drops to zero, all on a 1% guess. Forecasts are never that exact, so the formula ends up betting on its own errors.' },
    { label: 'Make A and B nearly identical', set: { gamma: 4, muA: 0.09, rho: 0.95 }, note: 'Now it wants 102% in A, paid for by selling B short (53%, in red). The more alike two assets are, the wilder the answer.' },
    { label: 'A cautious investor', set: { gamma: 10, muA: 0.08, rho: 0.85 }, note: 'More caution slides the red line toward low risk: 76% in bonds and 12% in each stock fund.' },
  ],
  init(g) {
    const zw = -1, lane = [0.72, 0.16, -0.4], c = new THREE.Color(), pts = makePoints(g, N, { size: 0.055 }), mk = makeMarker(g);
    axes(g, { x: { name: 'Risk (volatility)', lo: '4%', hi: '20%' }, y: 'Expected return' }); thin(g, [[-1, 0, zw], [1, 0, zw]]);
    const edge = fatLine(g, NF, 0xffffff, 3.2, 1.4), lEdge = label(g, 'efficient frontier', [0, 0, 0], { color: '#ffffff', size: 0.085 }), lDots = label(g, 'every other mix', [0, 0, 0], { size: 0.075 });
    const band = lane.map(() => makeRibbon(g, NF, { color: T.ink, opacity: 0.3 })), rim = lane.map(() => fatLine(g, NF, T.second, 2, 1));
    const post = lane.map(() => fatLine(g, 2, 0xffffff, 3, 1.3)), lW = NAME.map(() => label(g, '', [0, 0, 0], { color: T.ink, size: 0.09 })), cut = fatLine(g, 2, T.mark, 1.8, 1.1);
    return (p, t, rv) => {
      const M = market(p), F = frontier(M), late = ease(rv * 3 - 2), sweep = Math.round(NF * ease(rv * 1.8 - 0.3));
      for (let i = 0; i < N; i++) { const [r, s] = stats(MIX[i], M), seen = s < TOP && r > 0.02 && r < 0.108; pts.set(i, X(s), seen ? Y(r) : -9, zw, ramp(c, clamp(0.25 + (r / s - 0.3) * 1.5))); } // the cloud, brighter where the return per unit of risk is better
      pts.commit(Math.round(N * ease(rv * 1.5)));
      for (let k = 0; k < NF; k++) { // walk up the frontier: its point on the wall, and its three weights as bands (red where the fund is sold short)
        const risk = F.s0 + (TOP - F.s0) * (k / (NF - 1)) ** 2, w = F.at(risk), x = X(risk); edge.set(k, x, Y(stats(w, M)[0]), zw + 0.012);
        w.forEach((v, j) => { band[j].set(k, x, H(v), lane[j], 0, v < 0 ? T.flat.red : T.flat.bone); rim[j].set(k, x, H(v) + 0.004, lane[j]); });
      }
      edge.commit(sweep); band.forEach(b => b.commit(sweep)); rim.forEach(r => r.commit(sweep));
      const w = meanVarianceWeightsBudget(M.mu, M.cov, p.gamma), [r, s] = stats(w, M), xm = X(s); // the mix for your caution
      mk.set(xm, Y(r), zw + 0.03, t); cut.set(0, xm, 0.006, zw); cut.set(1, xm, 0.006, 1); cut.commit(); cut.line.material.opacity = 0.8 * late;
      w.forEach((v, j) => {
        post[j].set(0, xm, 0, lane[j]); post[j].set(1, xm, H(v) * late, lane[j]); post[j].commit(); post[j].line.material.opacity = late;
        lW[j].setText(NAME[j] + ' ' + share(v)); lW[j].position.set(xm, H(v) + 0.1, lane[j]); lW[j].material.opacity = late;
      });
      const hi = F.at(0.165), [rh, sh] = stats(hi, M); lEdge.position.set(X(sh) - 0.42, Y(rh) + 0.1, zw); lDots.position.set(X(0.165), Y(stats(F.at(0.165), M)[0]) - 0.42, zw);
      lEdge.material.opacity = lDots.material.opacity = late;
    };
  },
  read(p) {
    const M = market(p), w = meanVarianceWeightsBudget(M.mu, M.cov, p.gamma), [r, s] = stats(w, M), odd = w.some(v => v < -0.005 || v > 1.005);
    return {
      hero: { v: share(w[0]), k: 'of your money goes into fund A', tone: odd ? 'bad' : '' },
      rows: [
        { k: 'Fund B', v: share(w[1]), tone: w[1] < -0.005 ? 'bad' : '' }, { k: 'Bonds', v: share(w[2]), tone: w[2] < -0.005 ? 'bad' : '' },
        { k: 'Expected return of the mix', v: pct(r) }, { k: 'Risk of the mix (volatility)', v: pct(s), sw: T.mark },
      ],
      code: `opt = qm.optimization\nmu = [${num(p.muA, 3)}, 0.08, 0.03]\n# cov: vols 18%, 18%, 6%\n# correlations: A-B ${num(p.rho)}, bonds 0.10\nopt.mean_variance_weights_budget(\n    mu, cov, gamma=${num(p.gamma, 1)})\n# [${w.map(v => num(v)).join(', ')}]`,
    };
  },
});
