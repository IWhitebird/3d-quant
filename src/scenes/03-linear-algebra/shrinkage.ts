import * as THREE from 'three';
import { label, thin, fatLine, makeBars, makePlane } from '../../kit';
import { clamp, ease, damp, rng, pct, num } from '../../math';
import { conditionNumber, covarianceMatrix, ledoitWolfIntensity, scaledIdentityTarget, shrinkCovariance } from '../../qtmath/level03_linear_algebra';
import { T } from '../../theme';
import { defineScene } from '../../scene';

// Eight assets that truly share one mild common driver: every variance is 1, every pair has covariance 0.2.
const N = 8, DAYS = 250, RHO = 0.2, STEPS = 50, G = rng(67);
const RET = Array.from({ length: DAYS }, () => { const m = Math.sqrt(RHO) * G(); return Array.from({ length: N }, () => m + Math.sqrt(1 - RHO) * G()); });
const TRUE = Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => (i === j ? 1 : RHO)));
const miss = (m: number[][]) => Math.sqrt(m.reduce((s, r, i) => s + r.reduce((q, v, j) => q + (v - TRUE[i][j]) ** 2, 0), 0)); // distance from the true table
interface Study { t: number; S: number[][]; F: number[][]; err: number[]; best: number; lw: number }
let memo: Study | undefined;
function study(days: number): Study { // what the first `days` days of data say, and how the error changes along the blend
  const t = Math.round(days); if (memo?.t === t) return memo;
  const data = RET.slice(0, t), S = covarianceMatrix(data), F = scaledIdentityTarget(S), err = Array.from({ length: STEPS + 1 }, (_, k) => miss(shrinkCovariance(S, F, k / STEPS)));
  return (memo = { t, S, F, err, best: err.indexOf(Math.min(...err)) / STEPS, lw: ledoitWolfIntensity(data) });
}
const kappa = (k: number) => (k > 9999 ? '9,999+' : num(k, k < 100 ? 1 : 0));

export default defineScene({
  id: 'shrinkage', ref: '3.5', nav: 'Shrinkage', cam: [2.7, 2.5, 4.2],
  title: 'A little bias buys a lot of stability',
  tex: String.raw`\hat\Sigma=\delta\,F+(1-\delta)\,S`,
  plain: 'The skyline is a covariance table for eight assets, estimated from a few days of data. It is jagged because it is mostly noise: blocks far from the truth are <b>red</b>. Shrinking blends it with a plain, smooth target. The curve behind is the error against the true table, lowest <b>in between</b>: the raw sample is too noisy, the target too simple.',
  controls: [
    { key: 'delta', label: 'How far to shrink (δ)', min: 0, max: 1, step: 0.01, value: 0.3, fmt: v => num(v) },
    { key: 'days', label: 'Days of data', min: 10, max: 250, step: 5, value: 20, fmt: v => String(Math.round(v)) },
  ],
  tries: [
    { label: 'The raw sample (δ = 0)', set: { delta: 0, days: 20 }, note: 'Twenty days cannot pin down 36 different numbers. The table is jagged and red, and its condition number is 21 when the true table’s is 3: an optimiser fed this will chase noise.' },
    { label: 'The best blend', set: { delta: 0.57, days: 20 }, note: 'Shrunk 57% of the way, the error is 48% lower than the raw sample. It is also the blend the Ledoit-Wolf formula picks without seeing the truth. Going all the way to the target keeps only 16%.' },
    { label: 'A full year of data', set: { delta: 0.15, days: 250 }, note: 'With 250 days the sample is already close to the truth. The best blend falls to about 0.16 and removes only 15% of the error. The more data you have, the less you shrink.' },
  ],
  init(g) {
    const Y0 = 0.16, KH = 0.42, SP = 0.19, ZC = 0.22, ZW = -1.0, B0 = 0.66, BH = 0.56, bars = makeBars(g, N * N), h = new Float32Array(N * N);
    const glass = makePlane(g, { w: 1.62, d: 1.62, opacity: 0.07 }); glass.position.set(0, Y0, ZC);
    label(g, 'covariance table, 8 assets', [0, 0, ZC + 1.02], { color: T.ink });
    const curve = fatLine(g, STEPS + 1, 0xffffff, 2.5, 1.4), stem = fatLine(g, 2, T.mark, 2, 1.1), tick = fatLine(g, 2, 0xffffff, 1.5, 1);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.036, 24, 16), new THREE.MeshBasicMaterial({ color: T.glow.red })); g.add(ball);
    thin(g, [[-0.85, B0, ZW], [0.85, B0, ZW]]); thin(g, [[-0.85, B0, ZW], [-0.85, B0 + BH + 0.06, ZW]]);
    label(g, 'error against the true table', [0, B0 + BH + 0.2, ZW], { color: T.ink }); label(g, 'raw sample', [-0.85, B0 - 0.09, ZW], { size: 0.08 }); label(g, 'smooth target', [0.85, B0 - 0.09, ZW], { size: 0.08 });
    const lBest = label(g, 'best blend', [0, 0, 0], { color: '#ffffff', size: 0.08 });
    let top = 0;
    return (p, t, rv, dt) => {
      const s = study(p.days), M = shrinkCovariance(s.S, s.F, p.delta), late = ease(rv * 3 - 2);
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { // the table: tall diagonal, low off-diagonal, red where it is far from the truth
        const q = i * N + j, x = (j - 3.5) * SP, z = (i - 3.5) * SP + ZC, v = M[i][j];
        h[q] = damp(h[q], Math.max(v * KH, 0.006 - Y0) * ease(rv * 2.6 - (i + j) * 0.11), 9, dt);
        const off = clamp((Math.abs(v - TRUE[i][j]) - 0.22) / 0.14); // only a clear miss turns red
        bars.set(q, x, Y0, z, 0.15, h[q], 0.15, off > 0.5 ? T.matte.red : i === j ? T.matte.bone : T.matte.grey); // a block is either close to the truth or flagged: blending bone into red gives salmon
      }
      bars.commit();
      const want = Math.max(s.err[0], s.err[STEPS]); top = top ? damp(top, want, 6, dt) : want;
      const X = (d: number) => -0.85 + 1.7 * d, Y = (e: number) => B0 + BH * e / top, at = (d: number) => { const f = clamp(d) * STEPS, k = Math.min(Math.floor(f), STEPS - 1); return s.err[k] + (s.err[k + 1] - s.err[k]) * (f - k); };
      for (let k = 0; k <= STEPS; k++) curve.set(k, X(k / STEPS), Y(s.err[k]), ZW);
      curve.commit(Math.round((STEPS + 1) * ease(rv * 1.8 - 0.5)));
      const x = X(p.delta), y = Y(at(p.delta)); ball.position.set(x, y, ZW); ball.scale.setScalar((1 + 0.08 * Math.sin(t * 4)) * late);
      stem.set(0, x, B0, ZW); stem.set(1, x, y, ZW); stem.commit(); tick.set(0, X(s.best), B0, ZW); tick.set(1, X(s.best), B0 - 0.05, ZW); tick.commit();
      lBest.position.set(X(s.best), B0 - 0.2, ZW); stem.line.material.opacity = tick.line.material.opacity = lBest.material.opacity = late;
    };
  },
  read(p) {
    const s = study(p.days), M = shrinkCovariance(s.S, s.F, p.delta), cut = 1 - miss(M) / s.err[0];
    return {
      hero: { v: (cut < 0 ? '−' : '') + pct(Math.abs(cut), 0), k: cut < 0 ? 'more error than the raw sample: shrunk too far' : 'of the raw sample’s error removed by this blend', tone: cut < 0 ? 'bad' : '' },
      rows: [
        { k: 'Best blend for this much data', v: num(s.best) }, { k: 'Ledoit-Wolf’s pick, without knowing the truth', v: num(s.lw) },
        { k: 'Condition number, raw', v: kappa(conditionNumber(s.S)), tone: 'bad' }, { k: 'Condition number, blended', v: kappa(conditionNumber(M)), tone: 'good' },
      ],
      code: `la = qm.linear_algebra\n# returns: ${s.t} days x 8 assets\nS = la.covariance_matrix(returns)\nF = la.scaled_identity_target(S)\nqm.shrink_covariance(S, F, ${num(p.delta)})\nla.ledoit_wolf_intensity(returns)   # ${num(s.lw)}`,
    };
  },
});
