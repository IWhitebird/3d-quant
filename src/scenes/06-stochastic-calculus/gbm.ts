import * as THREE from 'three';
import { H, label, fatLine, axes } from '../../kit';
import { clamp, ease, lerp, normCdf, rng, pct, num, usd } from '../../math';
import { T } from '../../theme';
import { defineScene } from '../../scene';

export default defineScene({
  id: 'gbm', ref: '6.3', nav: 'GBM price paths', cam: [3.2, 2.3, 4.1],
  title: 'One stock, a hundred possible futures',
  tex: String.raw`S_t=S_0\,\exp\!\Big(\big(\mu-\tfrac{\sigma^2}{2}\big)t+\sigma W_t\Big)`,
  plain: 'Every thread is one possible future for a $100 stock with the same average return and the same volatility. Threads that end below $100 are drawn in the <b>warning colour</b>. The thick white line is the average outcome, the thick coloured line is the typical one. Volatility drags the typical outcome below the average.',
  controls: [
    { key: 'mu', label: 'Average return per year (μ)', min: -0.1, max: 0.3, step: 0.01, value: 0.08, fmt: v => pct(v, 0) },
    { key: 'sigma', label: 'Volatility per year (σ)', min: 0.05, max: 0.8, step: 0.01, value: 0.2, fmt: v => pct(v, 0) },
    { key: 'T', label: 'Years ahead', min: 1, max: 10, step: 1, value: 5, fmt: v => String(Math.round(v)) },
  ],
  tries: [
    { label: 'Double the volatility (40%)', set: { mu: 0.08, sigma: 0.4, T: 5 }, note: 'Same 8% average return, yet the typical path now goes nowhere. The drag σ²/2 = 8% eats all of it.' },
    { label: 'Go wild (70%)', set: { mu: 0.08, sigma: 0.7, T: 5 }, note: 'A few lottery winners hold the average up while most futures lose money.' },
    { label: 'Calm market (8%)', set: { mu: 0.08, sigma: 0.08, T: 5 }, note: 'The threads hug the average. With low volatility, typical and average are nearly the same.' },
  ],
  init(g) {
    const nP = 100, nS = 110, r = rng(42), W: Float32Array[] = [];
    for (let i = 0; i < nP; i++) { const w = new Float32Array(nS + 1); for (let k = 1; k <= nS; k++) w[k] = w[k - 1] + r() / Math.sqrt(nS); W.push(w); }
    const pos = new Float32Array(nP * nS * 6), col = new Float32Array(nP * nS * 6), geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); lines.frustumCulled = false; g.add(lines);
    const mean = fatLine(g, nS + 1, 0xffffff, 4, 1.5), med = fatLine(g, nS + 1, T.mark, 4, 1.1), base = fatLine(g, 2, T.line, 1.5, 1);
    const lAvg = label(g, 'average', [0, 0, 0], { color: '#ffffff', size: 0.09 }), lTyp = label(g, 'typical', [0, 0, 0], { color: T.markText, size: 0.09 }), l100 = label(g, '$100', [0, 0, 0], { size: 0.085 });
    const ax = axes(g, { x: { name: 'Time', lo: 'today', hi: '5 years' }, y: 'Price' }), lTop = label(g, '$300', [-1.2, H, -1], { size: 0.085 });
    const bins = 18, bars: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>[] = [], len = new Float32Array(bins);
    for (let b = 0; b < bins; b++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.9, roughness: 0.8, envMapIntensity: 0.3 })); g.add(m); bars.push(m); }
    const up = new THREE.Color(T.up).multiplyScalar(T.thread), dn = new THREE.Color(T.dn).multiplyScalar(0.8), ends = new Float32Array(nP);
    let top = 0;
    return (p, t, rv, dt) => {
      const sT = Math.sqrt(p.T), drift = p.mu - 0.5 * p.sigma ** 2;
      for (let i = 0; i < nP; i++) ends[i] = 100 * Math.exp(drift * p.T + p.sigma * sT * W[i][nS]);
      const want = Math.max(160, [...ends].sort((a, b) => a - b)[Math.floor(nP * 0.93)] * 1.15, 100 * Math.exp(p.mu * p.T) * 1.12);
      top = top ? top + (want - top) * (1 - Math.exp(-dt * 6)) : want;
      const Y = (s: number) => Math.min(s / top, 1.04) * H, X = (k: number) => -1 + 2 * k / nS;
      let o = 0;
      for (let k = 0; k < nS; k++) for (let i = 0; i < nP; i++) { // ordered by time, so the draw range sweeps left to right
        const z = -0.9 + 1.8 * i / (nP - 1), c = ends[i] >= 100 ? up : dn, f = 0.35 + 0.65 * (k / nS);
        pos[o] = X(k); pos[o + 1] = Y(100 * Math.exp(drift * p.T * k / nS + p.sigma * sT * W[i][k])); pos[o + 2] = z;
        pos[o + 3] = X(k + 1); pos[o + 4] = Y(100 * Math.exp(drift * p.T * (k + 1) / nS + p.sigma * sT * W[i][k + 1])); pos[o + 5] = z;
        col[o] = col[o + 3] = c.r * f; col[o + 1] = col[o + 4] = c.g * f; col[o + 2] = col[o + 5] = c.b * f; o += 6;
      }
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
      const drawn = Math.round(clamp(rv * 1.3) * nS); geo.setDrawRange(0, drawn * nP * 2);
      for (let k = 0; k <= nS; k++) { const tt = p.T * k / nS; mean.set(k, X(k), Y(100 * Math.exp(p.mu * tt)), 1); med.set(k, X(k), Y(100 * Math.exp(drift * tt)), 1); }
      mean.commit(drawn + 1); med.commit(drawn + 1);
      base.set(0, -1, Y(100), 1); base.set(1, 1, Y(100), 1); base.commit();
      const yA = Y(100 * Math.exp(p.mu * p.T)), yM = Y(100 * Math.exp(drift * p.T)), gap = Math.max(0.1 - (yA - yM), 0) / 2, show = ease(rv * 4 - 3);
      const yT = lerp(yM - 0.07 - gap, yM + 0.07, clamp((0.2 - yM) / 0.08)); // near the floor the label moves above its line, clear of the axis text
      lAvg.position.set(0.86, Math.max(yA + 0.07 + gap, yT + 0.1), 1); lTyp.position.set(0.86, yT, 1); lAvg.material.opacity = lTyp.material.opacity = show;
      l100.position.set(-1.17, Y(100), 1); lTop.setText(usd(Math.round(top / 10) * 10, 0)); ax.xHi!.setText(Math.round(p.T) + (Math.round(p.T) > 1 ? ' years' : ' year'));
      const counts = new Array(bins).fill(0); for (let i = 0; i < nP; i++) counts[Math.min(bins - 1, Math.floor(ends[i] / top * bins))]++;
      const mx = Math.max(...counts), k = 1 - Math.exp(-dt * 8);
      bars.forEach((m, b) => { // sideways histogram of where the futures land
        len[b] += (0.7 * counts[b] / mx * show - len[b]) * k; const L = Math.max(len[b], 1e-4);
        m.scale.set(L, H / bins * 0.84, 0.34); m.position.set(1.03 + L / 2, (b + 0.5) / bins * H, 0); m.visible = L > 0.002;
        const above = (b + 0.5) / bins * top >= 100; const bc = above ? T.up : T.dn; m.material.color.set(bc).multiplyScalar(above ? 0.62 : 0.9);
      });
    };
  },
  read(p) {
    const drift = p.mu - 0.5 * p.sigma ** 2, mean = 100 * Math.exp(p.mu * p.T), med = 100 * Math.exp(drift * p.T), below = normCdf(-drift * Math.sqrt(p.T) / p.sigma);
    return {
      hero: { v: usd(med), k: 'typical value of $100 at the end', tone: med < 100 ? 'bad' : '' },
      rows: [
        { k: 'Average ending value', v: usd(mean), sw: '#ffffff' }, { k: 'Typical ending value', v: usd(med), sw: T.mark },
        { k: 'Volatility drag per year', v: pct(0.5 * p.sigma ** 2, 2) }, { k: 'Chance of ending below $100', v: pct(below), tone: below > 0.5 ? 'bad' : '' },
      ],
      code: `sc = qm.stochastic\nsc.gbm_expected_price(\n    s0=100, mu=${num(p.mu)}, t=${num(p.T, 1)})   # ${num(mean)}\nsc.volatility_drag(sigma=${num(p.sigma)})   # ${num(0.5 * p.sigma ** 2, 4)}`,
    };
  },
});
