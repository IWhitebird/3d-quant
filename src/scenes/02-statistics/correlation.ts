import { axes, ramp, makeSurface, makePoints } from '../../kit';
import { lerp, ease, rng, normCdf, num, pct } from '../../math';
import { correlation, olsFit } from '../../qtmath/level02_statistics';
import { T } from '../../theme';
import { defineScene } from '../../scene';

// 400 days of two returns, built as mirrored pairs so the cloud is perfectly balanced. Both returns are in units of 1%.
const N = 400, R = 3, G = rng(9), zx = Float64Array.from({ length: N / 2 }, G), ze = Float64Array.from({ length: N / 2 }, G), A = Math.sqrt(3), SD = Math.sqrt(0.8);
const bend = (x: number) => (x * x - 1) / SD; // B = A², rescaled to mean 0 and spread 1
function sample(shape: string, rho: number) {
  const xs = new Float64Array(N), ys = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const j = i >> 1, s = i & 1 ? -1 : 1;
    if (shape === 'curve') { xs[i] = s * A * (2 * normCdf(zx[j]) - 1); ys[i] = bend(xs[i]) + 0.1 * ze[j]; } else { xs[i] = s * zx[j]; ys[i] = rho * xs[i] + Math.sqrt(1 - rho * rho) * ze[j]; }
  }
  return { xs, ys };
}
function density(shape: string, rho: number) { // how often a pair of returns lands at (x, y), scaled so the most common spot is 1
  if (shape !== 'curve') return (x: number, y: number) => Math.exp(-(x * x - 2 * rho * x * y + y * y) / (2 * (1 - rho * rho)));
  return (x: number, y: number) => Math.exp(-((y - bend(x)) ** 2) / (0.1 * (1 + (2 * x / SD) ** 2))) / (1 + Math.exp((Math.abs(x) - A) * 9)); // a band of even width along the curve
}
const tidy = (v: number) => Math.abs(v) < 0.005 ? '0.00' : num(v);

export default defineScene({
  id: 'correlation', ref: '2.4', nav: 'Correlation, R²', cam: [-1.1, 2.9, 4.7],
  title: 'Correlation sees straight lines, and nothing else',
  tex: String.raw`\rho=\dfrac{\mathrm{Cov}(X,Y)}{\sigma_X\,\sigma_Y}\qquad R^2=1-\dfrac{SS_{\text{res}}}{SS_{\text{tot}}}`,
  plain: 'The landscape shows where two daily returns land together: <b>high ground is common, flat ground is rare</b>. Each dot is one day. Uncorrelated, it is a round hill. As correlation rises the hill is squeezed into a ridge, and one return tells you more about the other. <b>R²</b> is the share a straight line explains.',
  controls: [
    { key: 'shape', type: 'seg', label: 'Kind of link', value: 'line', options: [['line', 'Straight-line link'], ['curve', 'Curved link: B = A²']] },
    { key: 'rho', label: 'Correlation (ρ)', min: -0.95, max: 0.95, step: 0.01, value: 0.6, fmt: v => num(v) },
  ],
  tries: [
    { label: 'A tiny edge (0.05)', set: { shape: 'line', rho: 0.05 }, note: 'R² is 0.25%: a straight line explains almost nothing. Yet the two now move the same way 51.6% of the time, and in markets that is a real edge.' },
    { label: 'Crash mode (0.95)', set: { shape: 'line', rho: 0.95 }, note: 'The hill is squeezed into a knife edge: know one return and you nearly know the other. R² is 90%.' },
    { label: 'The trap: B = A²', set: { shape: 'curve' }, note: 'Correlation is exactly 0, yet B is completely decided by A. Correlation only sees straight-line links.' },
  ],
  init(g) {
    const surf = makeSurface(g, 96), F = surf.field(), P = surf.field(), pts = makePoints(g, N, { size: 0.045 }), TOP = 0.85;
    axes(g, { x: { name: 'Return of A', lo: '−3%', hi: '+3%' }, z: { name: 'Return of B', lo: '−3%', hi: '+3%' }, y: 'How often', zSide: -1 });
    let cur = 'line', prev = 'line', mix = 1;
    return (p, t, rv, dt) => {
      if (p.shape !== cur) { prev = cur; cur = p.shape; mix = 0; } // cross-fade between the two kinds of link
      mix = Math.min(1, mix + dt / 0.9); const w = ease(mix), now = density(cur, p.rho), was = density(prev, p.rho), at = (u: number) => R * (2 * u - 1);
      F.fill((u, v) => now(at(u), at(v))); if (w < 1) P.fill((u, v) => was(at(u), at(v)));
      surf.draw(k => TOP * (w < 1 ? lerp(P.v[k], F.v[k], w) : F.v[k]), (k, h, c) => ramp(c, 0.07 + h * 1.05), rv);
      const a = sample(cur, p.rho), b = w < 1 ? sample(prev, p.rho) : a;
      for (let i = 0; i < N; i++) { // every day rides on the landscape, so dots gather where the ground is high
        const x = lerp(b.xs[i], a.xs[i], w), y = lerp(b.ys[i], a.ys[i], w), inside = Math.abs(x) < R && Math.abs(y) < R;
        pts.set(i, x / R, inside ? surf.yAt(x / R, y / R, TOP * lerp(was(x, y), now(x, y), w)) + 0.016 : -9, y / R, T.flat.bone);
      }
      pts.commit(N * ease(rv * 1.6 - 0.5));
    };
  },
  read(p) {
    const curve = p.shape === 'curve', { xs, ys } = sample(p.shape, p.rho), r = correlation(xs, ys), rho = curve ? 0 : p.rho, r2 = rho * rho;
    return {
      hero: { v: tidy(rho), k: curve ? 'correlation, although B is completely decided by A' : 'correlation between the two returns', tone: curve ? 'warn' : '' },
      rows: [
        { k: 'R²: share a straight line explains', v: pct(r2, r2 < 0.01 ? 2 : 1) },
        { k: 'Correlation measured on the 400 dots', v: tidy(r) },
        { k: 'Days both move the same way', v: pct(0.5 + Math.asin(rho) / Math.PI) },
        { k: 'Does A tell you anything about B?', v: curve ? 'everything' : Math.abs(p.rho) < 0.005 ? 'nothing' : 'yes', tone: curve ? 'warn' : '' },
      ],
      code: curve ? `st = qm.statistics\nst.correlation(a, a**2)    # ${tidy(r)}\n# zero, yet b = a**2 is known exactly`
        : `st = qm.statistics\nst.correlation(a, b)       # ${tidy(r)}\nst.ols_fit(a, b)[2]        # R² = ${num(olsFit(xs, ys).r2, 3)}`,
    };
  },
});
