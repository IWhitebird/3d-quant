import { label, thin, makeBars, makePlane } from '../../kit';
import { ease, damp, num, pct } from '../../math';
import { covarianceFromVolsCorr, eigenDecomposition } from '../../qtmath/level03_linear_algebra';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const VB = 0.2, VC = 0.3; // B and C keep their volatility; the slider moves A's
const corr = (p: { ab: number; ac: number; bc: number }) => [[1, p.ab, p.ac], [p.ab, 1, p.bc], [p.ac, p.bc, 1]];
const table = (p: { volA: number; ab: number; ac: number; bc: number }) => covarianceFromVolsCorr([p.volA, VB, VC], corr(p));
const signed = (v: number, d = 3) => (v < 0 ? '−' : '') + num(Math.abs(v), d);

export default defineScene({
  id: 'covariance', ref: '3.1', nav: 'Covariance', cam: [-2.9, 2.8, 3.8],
  title: 'The table behind every risk model',
  tex: String.raw`\Sigma_{ij}=\rho_{ij}\,\sigma_i\,\sigma_j`,
  plain: 'Three assets, nine blocks. Each block is a <b>covariance</b>: how strongly its row asset and its column asset move together. The diagonal is each asset with itself: its variance, volatility squared. Blocks hanging <b>below the glass</b> move against each other. The front slab is the least risk any mix can reach: never below zero.',
  controls: [
    { key: 'ab', label: 'Correlation of A and B', min: -0.95, max: 0.95, step: 0.05, value: 0.5, fmt: v => signed(v, 2) },
    { key: 'ac', label: 'Correlation of A and C', min: -0.95, max: 0.95, step: 0.05, value: 0.2, fmt: v => signed(v, 2) },
    { key: 'bc', label: 'Correlation of B and C', min: -0.95, max: 0.95, step: 0.05, value: -0.3, fmt: v => signed(v, 2) },
    { key: 'volA', label: 'Volatility of A', min: 0.05, max: 0.6, step: 0.01, value: 0.2, fmt: v => pct(v, 0) },
  ],
  tries: [
    { label: 'An impossible table', set: { ab: 0.9, bc: 0.9, ac: -0.9, volA: 0.2 }, note: 'A moves with B, B moves with C, yet A moves against C? No market can do that. The proof is the red slab: one mix of the three would have a variance of −0.041, and risk cannot be negative.' },
    { label: 'Triple the volatility of A', set: { ab: 0.5, ac: 0.2, bc: -0.3, volA: 0.6 }, note: 'The variance of A grows ninefold, from 0.040 to 0.360, because variance is volatility squared. Every other block in A’s row and column only triples.' },
    { label: 'Make C a hedge for A', set: { ab: 0.5, ac: -0.8, bc: -0.3, volA: 0.2 }, note: 'The A and C blocks now hang at −0.048. A negative covariance is what a hedge looks like in the table, and the best-hedged mix drops to 0.008.' },
  ],
  init(g) {
    const Y0 = 0.42, C = [-0.5, 0, 0.5], ZO = -0.3, ZS = 0.86, N = ['A', 'B', 'C'], bars = makeBars(g, 10), h = new Float32Array(10);
    const glass = makePlane(g, { w: 1.72, d: 2.16, opacity: 0.1 }); glass.position.set(0, Y0, 0);
    thin(g, [[-0.86, Y0, -1.08], [0.86, Y0, -1.08], [0.86, Y0, 1.08], [-0.86, Y0, 1.08], [-0.86, Y0, -1.08]], T.line, 0.45);
    N.forEach((n, k) => { label(g, n, [C[k], Y0, ZO + 0.84], { color: T.ink, size: 0.11 }); label(g, n, [-1.0, Y0, C[k] + ZO], { color: T.ink, size: 0.11 }); });
    const vals = Array.from({ length: 9 }, () => label(g, '0', [0, 0, 0], { color: '#ffffff', size: 0.088 }));
    const lSlab = label(g, 'best-hedged mix', [0, 0, 0], { size: 0.08 }), lLo = label(g, '0', [0, 0, 0], { color: '#ffffff', size: 0.088 });
    let top = 0;
    return (p, t, rv, dt) => {
      const S = table(p), lo = eigenDecomposition(S)[0][2], want = Math.max(S[0][0], S[1][1], S[2][2]) * 1.1, late = ease(rv * 3 - 2);
      top = top ? damp(top, want, 6, dt) : want; const k = 0.56 / top, drop = (v: number) => Math.max(v, 0.006 - Y0); // nothing hangs through the floor
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { // rows run back to front, columns left to right
        const q = 3 * i + j, v = S[i][j], x = C[j], z = C[i] + ZO; h[q] = damp(h[q], drop(v * k) * ease(rv * 2.4 - (i + j) * 0.3), 9, dt);
        bars.set(q, x, Y0, z, 0.42, h[q], 0.42, i === j ? T.matte.bone : v < 0 ? T.matte.red : T.matte.grey);
        vals[q].setText(signed(v)); vals[q].position.set(x, Y0 + Math.max(h[q], 0) + 0.085, z); vals[q].material.opacity = late;
      }
      h[9] = damp(h[9], drop(lo * k) * ease(rv * 2.4 - 1.2), 9, dt); // the smallest eigenvalue: the variance of the best-hedged mix
      bars.set(9, 0, Y0, ZS, 1.42, h[9], 0.16, lo < 0 ? T.matte.red : T.matte.bone); bars.commit();
      lLo.setText(signed(lo)); lLo.position.set(0, Y0 + Math.max(h[9], 0) + 0.085, ZS); lSlab.position.set(0, Y0, ZS + 0.3); lLo.material.opacity = lSlab.material.opacity = late;
    };
  },
  read(p) {
    const S = table(p), lo = eigenDecomposition(S)[0][2], ok = lo >= -1e-10, c = corr(p).map(r => '[' + r.map(v => num(v, 2)).join(', ') + ']');
    return {
      hero: { v: ok ? 'Possible' : 'Impossible', k: 'can three assets really move together like this?', tone: ok ? '' : 'bad' },
      rows: [
        { k: 'Variance of A (volatility squared)', v: num(S[0][0], 4) }, { k: 'Covariance of A and B', v: signed(S[0][1], 4), tone: S[0][1] < 0 ? 'bad' : '' },
        { k: 'Covariance of B and C', v: signed(S[1][2], 4), tone: S[1][2] < 0 ? 'bad' : '' }, { k: 'Variance of the best-hedged mix', v: signed(lo, 4), tone: ok ? '' : 'bad' },
      ],
      code: `la = qm.linear_algebra\ncorr = [${c[0]},\n        ${c[1]},\n        ${c[2]}]\ncov = la.covariance_from_vols_corr(\n    [${num(p.volA)}, 0.2, 0.3], corr)\ncov[0][1]                          # ${num(S[0][1], 4)}\nla.is_positive_semidefinite(cov)   # ${ok ? 'True' : 'False'}`,
    };
  },
});
