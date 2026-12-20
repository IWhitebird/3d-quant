import * as THREE from 'three';
import { label, thin, fatLine } from '../../kit';
import { clamp, ease, rng, pct, num } from '../../math';
import { DOT } from '../../stage';
import { T } from '../../theme';
import { defineScene } from '../../scene';

export default defineScene({
  id: 'pca', ref: '3.3', nav: 'PCA', cam: [-3.1, 1.7, 2.9],
  title: 'When everything moves together, you own one bet',
  tex: String.raw`\Sigma v=\lambda v\qquad \text{explained}=\dfrac{\lambda_1}{\lambda_1+\lambda_2+\lambda_3}`,
  plain: 'Each dot is one trading day, placed by the returns of three stocks. Uncorrelated, the cloud is a round ball. As correlation rises it stretches into a cigar. The <b>glowing axis</b> is the first principal component: the single shared direction ("the market") that explains most of the movement.',
  controls: [{ key: 'rho', label: 'Correlation between the stocks', min: 0, max: 0.95, step: 0.01, value: 0.6, fmt: v => num(v) }],
  tries: [
    { label: 'Unrelated stocks (0.00)', set: { rho: 0 }, note: 'A round ball: no direction dominates. Three 20% stocks mix into a portfolio with only 11.5% risk.' },
    { label: 'Crash mode (0.95)', set: { rho: 0.95 }, note: 'Everything moves as one. Three tickers, but really a single bet: risk is back up to 19.7%.' },
  ],
  init(g) {
    const C = 0.72, S = 0.3, n = 1100, r = rng(7), z = new Float32Array(n * 4); for (let i = 0; i < z.length; i++) z[i] = r();
    const pos = new Float32Array(n * 3), sh = new Float32Array(n * 3), col = new Float32Array(n * 3);
    const sprite = DOT;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: sprite, size: 0.05, vertexColors: true, transparent: true, depthWrite: false })); pts.frustumCulled = false; g.add(pts);
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sh, 3));
    const shadow = new THREE.Points(sg, new THREE.PointsMaterial({ map: sprite, size: 0.05, color: T.pca.shadow, transparent: true, opacity: 0.22, depthWrite: false })); shadow.frustumCulled = false; g.add(shadow);
    const D = [[1, 1, 1], [1, -1, 0], [1, 1, -2]].map(d => new THREE.Vector3(...d).normalize());
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshPhysicalMaterial({ color: T.pca.shell, transparent: true, opacity: 0.13, roughness: 0.15, depthWrite: false, side: THREE.DoubleSide }));
    const wire = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), new THREE.MeshBasicMaterial({ color: T.pca.wire, wireframe: true, transparent: true, opacity: 0.1, depthWrite: false }));
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(D[0], D[1], D[2]));
    [shell, wire].forEach(o => { o.quaternion.copy(q); o.position.set(0, C, 0); g.add(o); });
    const ax = D.map((d, i) => fatLine(g, 2, i ? T.second : T.mark, i ? 2.5 : 5, i ? 1.3 : 1.1));
    const tips = D.flatMap((d, i) => [1, -1].map(s => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(i ? 0.022 : 0.034, i ? 0.07 : 0.1, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(i ? T.second : T.mark).multiplyScalar(i ? 1.3 : 1.1) }));
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().multiplyScalar(s)); g.add(cone); return { cone, d, s, i };
    }));
    thin(g, [[-1.05, C, 0], [1.05, C, 0]], T.line, 0.35); thin(g, [[0, 0, 0], [0, C + 0.78, 0]], T.line, 0.35); thin(g, [[0, C, -1.05], [0, C, 1.05]], T.line, 0.35);
    label(g, 'Stock A', [1.2, C, 0], { color: T.ink }); label(g, 'Stock B', [0, C + 0.88, 0], { color: T.ink }); label(g, 'Stock C', [0, C, 1.2], { color: T.ink });
    const lm = label(g, 'the market', [0, 0, 0], { color: T.markText, size: 0.085 });
    const lo = new THREE.Color(T.pca.lo), hi = new THREE.Color(T.pca.hi), c = new THREE.Color();
    return (p, t, rv) => {
      const a = Math.sqrt(p.rho), b = Math.sqrt(1 - p.rho), e = ease(rv * 1.4), lam = [1 + 2 * p.rho, 1 - p.rho, 1 - p.rho];
      for (let i = 0; i < n; i++) {
        const x = a * z[4 * i] + b * z[4 * i + 1], y = a * z[4 * i] + b * z[4 * i + 2], w = a * z[4 * i] + b * z[4 * i + 3];
        pos[3 * i] = x * S * e; pos[3 * i + 1] = C + y * S * e; pos[3 * i + 2] = w * S * e; sh[3 * i] = pos[3 * i]; sh[3 * i + 1] = 0.002; sh[3 * i + 2] = pos[3 * i + 2];
        c.copy(lo).lerp(hi, clamp(0.5 + (x + y + w) / 1.732 / (4.4 * Math.sqrt(lam[0])))); col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b;
      }
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = sg.attributes.position.needsUpdate = true;
      const L = lam.map(l => 2 * S * Math.sqrt(l) * ease(rv * 1.6 - 0.5)), breathe = 1 + 0.012 * Math.sin(t * 1.6);
      [shell, wire].forEach(o => o.scale.set(L[0] * breathe + 1e-4, L[1] * breathe + 1e-4, L[2] * breathe + 1e-4));
      ax.forEach((l, i) => { const d = D[i], s = L[i] * 1.18; l.set(0, -d.x * s, C - d.y * s, -d.z * s); l.set(1, d.x * s, C + d.y * s, d.z * s); l.commit(); });
      tips.forEach(({ cone, d, s, i }) => cone.position.set(d.x * s * L[i] * 1.18, C + d.y * s * L[i] * 1.18, d.z * s * L[i] * 1.18));
      lm.position.set(D[0].x * L[0] * 1.18 + 0.12, C + D[0].y * L[0] * 1.18 + 0.1, D[0].z * L[0] * 1.18);
    };
  },
  read(p) {
    const ex = (1 + 2 * p.rho) / 3, vol = 0.2 * Math.sqrt(ex);
    return {
      hero: { v: pct(ex), k: 'of all movement comes from one shared direction', tone: ex > 0.85 ? 'bad' : '' },
      rows: [
        { k: 'Each stock alone (risk)', v: '20.0%' }, { k: 'Equal mix of all three', v: pct(vol), tone: 'good' },
        { k: 'Risk removed by diversifying', v: pct(0.2 - vol), tone: 0.2 - vol < 0.02 ? 'bad' : 'good' },
      ],
      code: `la = qm.linear_algebra\n# corr: 1 on the diagonal, ${num(p.rho)} elsewhere\ncov = la.covariance_from_vols_corr(\n    [0.2]*3, corr)\nla.pca_explained_variance(cov)[0]   # ${num(ex, 3)}\nla.portfolio_volatility(\n    [1/3]*3, cov)                   # ${num(vol, 4)}`,
    };
  },
});
