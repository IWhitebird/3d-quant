import * as THREE from 'three';
import { label, thin, fatLine, makeBars, makeMarker } from '../../kit';
import { clamp, ease, lerp, damp, rng, num } from '../../math';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const N = 2048; // each path is drawn once at the finest cut; coarser cuts read every 2nd, 4th, ... point of the same path
const PATHS = [31, 45, 52, 59, 66, 55].map(seed => { const g = rng(seed), w = new Float64Array(N + 1); for (let k = 1; k <= N; k++) w[k] = w[k - 1] + g() / Math.sqrt(N); return w; });
const cut = (p: { k: number; tm: number; path: number }) => { const n = 2 ** Math.round(p.k); return { n, m: Math.floor(n * p.tm + 1e-6), W: PATHS[clamp(Math.round(p.path) - 1, 0, 5)] }; };
function tally(p: { k: number; tm: number; path: number; kind: string }) { // sum of squared steps over the time passed, for the random path or for a smooth straight line
  const { n, m, W } = cut(p), at = (i: number) => p.kind === 'smooth' ? i / n : W[i * N / n]; let q = 0;
  for (let i = 1; i <= m; i++) q += (at(i) - at(i - 1)) ** 2;
  return { n, m, q, end: at(m), time: m / n };
}

export default defineScene({
  id: 'brownian', ref: '6.2', nav: 'Brownian motion', cam: [2.5, 2.3, 4.5],
  title: 'Square the wiggles and they add up to time',
  tex: String.raw`W_t\sim N(0,\,t)\qquad (dW)^2=dt`,
  plain: 'The line at the back is a <b>random path</b>: a price with no trend, cut into small steps. In front, every step is squared and stacked on the last. Where the path ends is pure luck, yet the stack always climbs to the <b>time that has passed</b>. Traders measure volatility exactly this way: by adding up squared returns.',
  controls: [
    { key: 'kind', type: 'seg', value: 'random', label: 'Kind of path', options: [['random', 'Random path'], ['smooth', 'Smooth line']] },
    { key: 'k', label: 'Steps the year is cut into', min: 3, max: 11, step: 1, value: 8, fmt: v => (2 ** Math.round(v)).toLocaleString('en-US') },
    { key: 'tm', label: 'Time passed, in years', min: 0.125, max: 1, step: 0.125, value: 1, fmt: v => num(v, 3) },
    { key: 'path', label: 'Which random path', min: 1, max: 6, step: 1, value: 1, fmt: v => 'no. ' + Math.round(v) },
  ],
  tries: [
    { label: 'Just 8 big steps', set: { kind: 'random', k: 3, tm: 1, path: 1 }, note: 'With 8 steps the squared sum is rough: 0.59 instead of 1.00. Too few steps for the luck to average out.' },
    { label: '2,048 tiny steps', set: { kind: 'random', k: 11, tm: 1, path: 1 }, note: 'Now the squared steps add up to 0.995, almost exactly the year that passed, although the path is as random as ever.' },
    { label: 'A smooth line instead', set: { kind: 'smooth', k: 11, tm: 1, path: 1 }, note: 'A smooth line has squared steps that shrink to nothing: 0.0005. Only a truly random path leaves this residue, and it is why random calculus needs an extra term.' },
  ],
  init(g) {
    const zp = -0.75, zs = 0.25, dp = 0.5, zf = zs + dp / 2 + 0.006, QS = 0.55, PY = (v: number) => 0.66 + 0.2 * v, X = (u: number) => 2 * u - 1;
    const bars = makeBars(g, N), path = fatLine(g, N + 1, 0xffffff, 2.2, 1.35), ref = fatLine(g, 2, 0xffffff, 1.6, 1.2), mk = makeMarker(g);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.024, 16, 12), new THREE.MeshBasicMaterial({ color: T.glow.bone })); g.add(head);
    thin(g, [[-1, 0, 1], [1, 0, 1]]); thin(g, [[-1, PY(0), zp], [1, PY(0), zp]], T.line, 0.3); thin(g, [[-1, PY(-1.3), zp], [-1, PY(1.3), zp]], T.line, 0.4);
    label(g, 'Time', [0, 0, 1.3], { color: T.ink }); label(g, 'today', [-0.9, 0, 1.13], { size: 0.085 }); label(g, 'one year', [0.88, 0, 1.13], { size: 0.085 });
    const lPath = label(g, 'the path', [-0.62, PY(1.3) + 0.04, zp], { color: T.ink }), lStack = label(g, 'its squared steps, stacked', [-0.3, 0, zf + 0.34], { color: T.ink });
    const lRef = label(g, 'time passed', [0, 0, 0], { size: 0.085 }), lQ = label(g, '1.000', [0, 0, 0], { color: T.markText, size: 0.1 });
    let mix = 0, used = 0;
    return (p, t, rv, dt) => {
      mix = damp(mix, p.kind === 'smooth' ? 1 : 0, 5, dt); // the random path melts into the smooth line and back
      const { n, m, W } = cut(p), stride = N / n, at = (i: number) => lerp(W[i * stride], i / n, mix), shown = Math.round(m * ease(rv * 1.3)), w = 2 / n * (n > 64 ? 1.03 : 0.9);
      let q = 0, prev = at(0); path.set(0, -1, PY(prev), zp);
      for (let i = 1; i <= shown; i++) { // one bar per step: as tall as all the squared steps so far
        const v = at(i), d = v - prev; q += d * d; prev = v;
        bars.set(i - 1, X((i - 0.5) / n), 0, zs, w, q * QS, dp, T.matte.bone); path.set(i, X(i / n), PY(v), zp);
      }
      for (let i = shown; i < used; i++) bars.hide(i);
      used = shown; bars.commit(); path.commit(shown + 1);
      const xe = X(shown / n), late = ease(rv * 3 - 2);
      head.position.set(xe, PY(prev), zp); mk.set(xe, q * QS + 0.03, zf, t);
      ref.set(0, -1, 0.002, zf); ref.set(1, 1, QS, zf); ref.commit(); ref.line.material.opacity = 0.9 * late; // the straight line the stack is measured against: one unit up per year
      lRef.position.set(1.22 + lRef.scale.x / 2, QS + 0.03, zf); lQ.setText(num(q, q < 0.0995 ? 4 : 3)); lQ.position.set(xe - lQ.scale.x / 2 - 0.07, q * QS + 0.16, zf);
      lRef.material.opacity = lQ.material.opacity = lPath.material.opacity = lStack.material.opacity = late;
    };
  },
  read(p) {
    const r = tally(p), gap = r.q - r.time, smooth = p.kind === 'smooth', sign = (v: number) => (v < 0 ? '−' : '+') + num(Math.abs(v), 3);
    return {
      hero: { v: num(r.q, r.q < 0.0995 ? 4 : 3), k: `sum of the squared steps so far. Time passed: ${num(r.time, 3)}`, tone: !smooth && Math.abs(gap) > 0.15 * r.time ? 'warn' : '' },
      rows: [
        { k: 'Steps taken so far', v: r.m.toLocaleString('en-US') }, { k: 'Squared steps minus time passed', v: sign(gap), tone: smooth ? 'bad' : '' },
        { k: 'Where the path itself has ended', v: sign(r.end) },
      ],
      code: smooth
        ? `import numpy as np\nline = np.linspace(0, ${num(r.time, 3)}, ${r.m + 1})\nqm.stochastic.quadratic_variation(\n    line)   # ${num(r.q, 4)}`
        : `sc = qm.stochastic\nw = sc.simulate_brownian_motion(\n    n_steps=${r.m}, t=${num(r.time, 3)}, seed=1)[0]\nsc.quadratic_variation(w)\n# close to ${num(r.time, 3)} (this path: ${num(r.q, 3)})`,
    };
  },
});
