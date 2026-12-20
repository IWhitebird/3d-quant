import { fatLine, axes, ramp, label, makeSurface, makePoints } from '../../kit';
import { clamp, ease, rng, pct, num } from '../../math';
import { conditionNumber, covarianceFromVolsCorr, minVarianceWeights } from '../../qtmath/level03_linear_algebra';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const VOL = 0.2, K = 90, R = 3, G = rng(31), e1 = Float64Array.from({ length: K }, G), e2 = Float64Array.from({ length: K }, G);
const truth = (p: { rho: number }) => covarianceFromVolsCorr([VOL, VOL], [[1, p.rho], [p.rho, 1]]);
function swarm(p: { noise: number; rho: number }) { // 90 analysts each measure the two risks a little differently, then each asks for the lowest-risk mix
  const w = new Float64Array(K); let lo = Infinity, hi = -Infinity, wild = 0;
  for (let k = 0; k < K; k++) {
    w[k] = minVarianceWeights(covarianceFromVolsCorr([VOL * (1 + p.noise * e1[k]), VOL * (1 + p.noise * e2[k])], [[1, p.rho], [p.rho, 1]]))[0];
    lo = Math.min(lo, w[k]); hi = Math.max(hi, w[k]); if (w[k] < 0 || w[k] > 1) wild++;
  }
  return { w, lo, hi, wild };
}

export default defineScene({
  id: 'conditioning', ref: '3.4', nav: 'Conditioning', cam: [-3.4, 2.5, 3.4],
  title: 'Near-twin assets make the optimiser go wild',
  tex: String.raw`\kappa=\dfrac{\lambda_{\max}}{\lambda_{\min}}=\dfrac{1+\rho}{1-\rho}`,
  plain: 'The bowl is the risk of every portfolio of two assets, long or short. When the assets are alike, <b>long one and short the other</b> costs almost no risk: the bowl becomes a canyon with a flat floor. Each dot is the "safest mix" from slightly different risk estimates. On a flat floor a tiny error slides the answer a long way.',
  controls: [
    { key: 'rho', label: 'How alike the two assets are', min: 0, max: 0.99, step: 0.01, value: 0.9, fmt: v => num(v) },
    { key: 'noise', label: 'Error in each risk estimate', min: 0, max: 0.1, step: 0.005, value: 0.02, fmt: v => pct(v) },
  ],
  tries: [
    { label: 'Near twins (0.98)', set: { rho: 0.98, noise: 0.02 }, note: 'The condition number jumps from 19 to 99. The same 2% errors now put the "safest" share of A anywhere from −103% to 230%, when the true answer is 50%.' },
    { label: 'Unrelated assets (0)', set: { rho: 0, noise: 0.02 }, note: 'A round bowl, condition number 1. Errors pass through without being magnified: every answer lands between 47% and 54%.' },
    { label: 'Twins and sloppy estimates', set: { rho: 0.98, noise: 0.05 }, note: 'With 5% errors, 71 of the 90 "safest" portfolios short one asset to buy more of its twin, some by 200% of the account. Raw optimiser weights are never traded as they come.' },
  ],
  init(g) {
    const surf = makeSurface(g), F = surf.field(), dots = makePoints(g, K, { size: 0.08 }), budget = fatLine(g, 33, T.line, 1.5, 1.3), pin = fatLine(g, 2, 0xffffff, 1.5, 1.2);
    axes(g, { x: { name: 'Weight in A', lo: '−300%', hi: '+300%' }, z: { name: 'Weight in B', lo: '−300%', hi: '+300%' }, y: 'Risk', zSide: -1 });
    const lHome = label(g, 'true answer: 50 / 50', [0, 0, 0], { color: '#ffffff', size: 0.085 }), lSteep = label(g, 'long both: steep', [0, 0, 0], { color: '#ffffff', size: 0.085 });
    const lFlat = label(g, 'long B, short A: flat', [0, 0, 0], { color: '#ffffff', size: 0.085 });
    const bowl = (p: { rho: number }, x: number, z: number) => 0.92 * (x * x + z * z + 2 * p.rho * x * z) / (2 * (1 + p.rho)); // risk squared, with the steep corners always at the same height
    return (p, t, rv) => {
      F.fill((u, v) => bowl(p, 2 * u - 1, 2 * v - 1)); surf.draw(k => F.v[k], (k, h, c) => ramp(c, 0.1 + h * 0.8), rv);
      const at = (x: number, z: number, up: number) => surf.yAt(x, z, bowl(p, x, z)) + up, late = ease(rv * 3 - 2), s = swarm(p), hx = 0.5 / R;
      for (let i = 0; i <= 32; i++) { const a = -2 + 5 * i / 32, x = a / R, z = (1 - a) / R; budget.set(i, x, at(x, z, 0.008), z); } // every portfolio whose two weights add up to 100%
      budget.commit(Math.round(33 * ease(rv * 2 - 1)));
      for (let k = 0; k < K; k++) { const a = clamp(s.w[k], -2, 3), x = a / R, z = (1 - a) / R; dots.set(k, x, at(x, z, 0.03), z, s.w[k] < 0 || s.w[k] > 1 ? T.flat.red : T.flat.bone); }
      dots.commit(K * ease(rv * 2 - 0.8));
      pin.set(0, hx, at(hx, hx, 0.02), hx); pin.set(1, hx, 0.5, hx); pin.commit(); lHome.position.set(hx, 0.57, hx); // a pin marks where the answer should be
      lSteep.position.set(0.98, at(0.98, 0.98, 0.14), 0.98); lFlat.position.set(-0.72, at(-0.72, 0.72, 0.17), 0.72);
      pin.line.material.opacity = lHome.material.opacity = lSteep.material.opacity = lFlat.material.opacity = late;
    };
  },
  read(p) {
    const k = conditionNumber(truth(p)), s = swarm(p);
    return {
      hero: { v: num(k, 1), k: 'condition number: how much the table magnifies small errors', tone: k > 50 ? 'bad' : k > 10 ? 'warn' : '' },
      rows: [
        { k: 'True safest mix', v: '50% in A' }, { k: '"Safest" share of A, 90 estimates', v: `${pct(s.lo, 0)} to ${pct(s.hi, 0)}`, tone: s.hi - s.lo > 1 ? 'bad' : s.hi - s.lo > 0.3 ? 'warn' : '' },
        { k: 'Estimates that short an asset', v: `${s.wild} of ${K}`, tone: s.wild ? 'bad' : 'good' },
      ],
      code: `la = qm.linear_algebra\ncov = la.covariance_from_vols_corr(\n    [0.2, 0.2],\n    [[1, ${num(p.rho)}], [${num(p.rho)}, 1]])\nla.condition_number(cov)       # ${num(k, 1)}\nqm.min_variance_weights(cov)   # [0.5 0.5]`,
    };
  },
});
