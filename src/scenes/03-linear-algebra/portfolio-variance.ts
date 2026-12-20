import { fatLine, axes, ramp, makeSurface, makeMarker, label } from '../../kit';
import { clamp, ease, damp, pct, num } from '../../math';
import { twoAssetVolatility } from '../../qtmath/level03_linear_algebra';
import { defineScene } from '../../scene';

// the weight in A with the least risk: (vB² − ρ vA vB) / (vA² + vB² − 2ρ vA vB), kept between 0% and 100%
const safest = (a: number, b: number, rho: number) => { const d = a * a + b * b - 2 * rho * a * b; return d < 1e-12 ? 0.5 : clamp((b * b - rho * a * b) / d); };

export default defineScene({
  id: 'portfolio-variance', ref: '3.2', nav: 'Portfolio variance', cam: [2.7, 2.0, 4.3],
  title: 'Mix two risky things and the risk does not add up',
  tex: String.raw`\sigma_p^2=w^{\top}\Sigma\,w`,
  plain: 'You split your money between two assets. Height is the <b>risk of the mix</b> for every split and every correlation. Where the two move as one (+1) the risk is just their average. The less they move together, the deeper the valley, and at −1 the right split cancels the risk completely. The thin line is the safest split.',
  controls: [
    { key: 'w', label: 'Share of your money in A', min: 0, max: 1, step: 0.01, value: 0.5, fmt: v => pct(v, 0) },
    { key: 'rho', label: 'Correlation of A and B', min: -1, max: 1, step: 0.01, value: 0.5, fmt: v => (v < 0 ? '−' : '') + num(Math.abs(v)) },
    { key: 'volA', label: 'Risk of A alone', min: 0.05, max: 0.5, step: 0.01, value: 0.2, fmt: v => pct(v, 0) },
    { key: 'volB', label: 'Risk of B alone', min: 0.05, max: 0.5, step: 0.01, value: 0.2, fmt: v => pct(v, 0) },
  ],
  tries: [
    { label: 'Perfect opposites (−1)', set: { w: 0.5, rho: -1, volA: 0.2, volB: 0.2 }, note: 'Two 20% assets, split 50/50, and the risk of the mix is 0.0%. Every move in one is cancelled by the other: a perfect hedge.' },
    { label: 'Perfect twins (+1)', set: { w: 0.5, rho: 1, volA: 0.2, volB: 0.2 }, note: 'Risk is 20.0%, exactly the average of the two. When assets move as one, mixing them removes nothing.' },
    { label: 'Add a little of a wild asset', set: { w: 0.9, rho: -0.2, volA: 0.1, volB: 0.4 }, note: 'A is calm at 10%, B is wild at 40%. Yet 90% A plus 10% B has a risk of 9.1%, lower than A alone. Low correlation matters more than low risk.' },
  ],
  init(g) {
    const surf = makeSurface(g), F = surf.field(), mk = makeMarker(g), best = fatLine(g, 65, 0xffffff, 2.5, 1.4);
    axes(g, { x: { name: 'Share in A', lo: '0%', hi: '100%' }, z: { name: 'Correlation', lo: '+1', hi: '−1' }, y: 'Risk of the mix' });
    const lBest = label(g, 'safest split', [0, 0, 0], { color: '#ffffff', size: 0.085 });
    let top = 0;
    return (p, t, rv, dt) => {
      const want = Math.max(p.volA, p.volB) * 1.12; top = top ? damp(top, want, 6, dt) : want; // the back edge keeps to the same height while the risks change
      const R = (v: number) => -v, vol = (u: number, v: number) => twoAssetVolatility(u, p.volA, p.volB, 1 - 2 * v); // v = 0 is the far edge (correlation +1), v = 1 the near edge (−1)
      F.fill(vol); surf.draw(k => F.v[k] / top, (k, h, c) => ramp(c, 0.06 + h * 0.66), rv); // capped well below white: most of this sheet is high and faces the light
      for (let j = 0; j <= 64; j++) { const rho = 1 - 2 * j / 64, w = safest(p.volA, p.volB, rho), x = 2 * w - 1, z = R(rho); best.set(j, x, surf.yAt(x, z, twoAssetVolatility(w, p.volA, p.volB, rho) / top) + 0.012, z); }
      best.commit(Math.round(65 * ease(rv * 2 - 1)));
      const wN = safest(p.volA, p.volB, -0.42), xN = 2 * wN - 1; lBest.position.set(xN + 0.3, surf.yAt(xN, 0.42, twoAssetVolatility(wN, p.volA, p.volB, -0.42) / top) + 0.16, 0.42); // beside the line, not on it lBest.material.opacity = ease(rv * 3 - 2);
      const x = 2 * p.w - 1, z = R(p.rho); mk.set(x, surf.yAt(x, z, twoAssetVolatility(p.w, p.volA, p.volB, p.rho) / top) + 0.03, z, t);
    };
  },
  read(p) {
    const vol = twoAssetVolatility(p.w, p.volA, p.volB, p.rho), avg = p.w * p.volA + (1 - p.w) * p.volB, w = safest(p.volA, p.volB, p.rho), low = twoAssetVolatility(w, p.volA, p.volB, p.rho);
    return {
      hero: { v: pct(vol), k: 'risk of your mix (its volatility)' },
      rows: [
        { k: 'Plain average of the two risks', v: pct(avg) }, { k: 'Risk removed by mixing', v: pct(avg - vol), tone: avg - vol < 0.0005 ? 'bad' : 'good' },
        { k: 'Safest split at this correlation', v: `${pct(w, 0)} in A` }, { k: 'Risk of that safest split', v: pct(low) },
      ],
      code: `la = qm.linear_algebra\nla.two_asset_volatility(\n    w1=${num(p.w)}, vol1=${num(p.volA)},\n    vol2=${num(p.volB)}, rho=${num(p.rho)})   # ${num(vol, 4)}`,
    };
  },
});
