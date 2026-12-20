import * as THREE from 'three';
import { axes, fatLine, makePoints } from '../../kit';
import { ease, rng, num, pct } from '../../math';
import { olsBeta, rSquared } from '../../qtmath/level02_statistics';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const N = 300, G = rng(23), mkt = Float64Array.from({ length: N }, G), oil = Float64Array.from({ length: N }, G), eps = Float64Array.from({ length: N }, G);
function fit(p: { n: number; b1: number; b2: number; noise: number }) { // the first n days of data, and the plane that fits them best
  const n = Math.round(p.n), X = [], y = [];
  for (let i = 0; i < n; i++) { X.push([mkt[i], oil[i]]); y.push(p.b1 * mkt[i] + p.b2 * oil[i] + p.noise * eps[i]); }
  const [a, b1, b2] = olsBeta(X, y, true);
  return { n, y, a, b1, b2, r2: rSquared(y, X.map(r => a + b1 * r[0] + b2 * r[1])) };
}

export default defineScene({
  id: 'ols', ref: '2.3', nav: 'OLS regression', cam: [-3.3, 2.4, 3.8],
  title: 'The best-fit sheet is a hedge recipe',
  tex: String.raw`\beta=(X^{\top}X)^{-1}X^{\top}y`,
  plain: 'Each dot is one trading day: how far the <b>market</b> moved, how far <b>oil</b> moved, and how high your stock moved. Regression tilts a flat sheet until the dots sit as close to it as they can. Its two tilts are the <b>betas</b>: how much of each driver is inside your stock, and so how much of each to sell to hedge it.',
  controls: [
    { key: 'b1', label: 'True market beta', min: 0, max: 1.5, step: 0.05, value: 1.2, fmt: v => num(v) },
    { key: 'b2', label: 'True oil beta', min: -1, max: 1, step: 0.05, value: 0.5, fmt: v => num(v) },
    { key: 'noise', label: 'Stock-specific noise', min: 0.1, max: 3, step: 0.1, value: 1, fmt: v => num(v, 1) + '%' },
    { key: 'n', label: 'Days of data', min: 10, max: 300, step: 10, value: 120, fmt: v => String(Math.round(v)) },
  ],
  tries: [
    { label: 'Only 20 noisy days', set: { b1: 1.2, b2: 0.5, noise: 2.5, n: 20 }, note: 'With 20 noisy days the fit says oil hardly matters (−0.03), though its true beta is 0.50. Hedge on that and you keep all of the oil risk.' },
    { label: 'A full, clean year', set: { b1: 1.2, b2: 0.5, noise: 0.3, n: 250 }, note: 'Now the fitted betas land almost exactly on the true ones. More data and less noise both sharpen the fit.' },
    { label: 'A stock that ignores oil', set: { b1: 1.2, b2: 0, noise: 1, n: 120 }, note: 'The sheet goes level along the oil axis. A beta near zero means there is nothing to hedge there.' },
  ],
  init(g) {
    const S = 0.5, Y = (v: number) => 0.55 + v / 8, pts = makePoints(g, N, { size: 0.075 }), edge = fatLine(g, 5, 0xffffff, 2, 1.3);
    axes(g, { x: { name: 'Market move', lo: '−2%', hi: '+2%' }, z: { name: 'Oil move', lo: '−2%', hi: '+2%' }, y: 'Stock move', zSide: -1 });
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: T.ink, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false })); g.add(sheet);
    const segs = (n: number) => { // n loose line segments, re-drawn in place
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
      const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: T.line, transparent: true, depthWrite: false })); l.frustumCulled = false; g.add(l);
      return { at: geo.attributes.position, geo, mat: l.material };
    };
    const grid = segs(18), stems = segs(N), sp = sheet.geometry.attributes.position, C = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]];
    return (p, t, rv) => {
      const f = fit(p), plane = (x: number, z: number) => Y(f.a + (f.b1 * x + f.b2 * z) / S), count = Math.round(f.n * ease(rv * 1.4)), late = ease(rv * 2.5 - 1.2);
      for (let i = 0; i < N; i++) { // each day, and its miss: the stem from the dot to the sheet
        const x = mkt[i] * S, z = oil[i] * S, y = Y(f.y[i] ?? 0), inside = i < f.n && Math.abs(x) < 1.05 && Math.abs(z) < 1.05 && y > 0 && y < 1.15, on = plane(x, z);
        pts.set(i, x, inside ? y : -9, z, y >= on ? T.flat.bone : T.flat.grey);
        stems.at.setXYZ(2 * i, x, inside ? y : -9, z); stems.at.setXYZ(2 * i + 1, x, inside ? on : -9, z);
      }
      pts.commit(count); stems.at.needsUpdate = true; stems.geo.setDrawRange(0, count * 2); stems.mat.opacity = 0.5 * ease(rv * 3 - 2);
      for (let i = 0; i < 4; i++) sp.setY(i, plane(sp.getX(i), sp.getZ(i)));
      sp.needsUpdate = true; sheet.material.opacity = 0.1 * late;
      for (let j = 0; j < 9; j++) { // grid lines on the sheet
        const u = -0.8 + 0.2 * j;
        grid.at.setXYZ(4 * j, u, plane(u, -1), -1); grid.at.setXYZ(4 * j + 1, u, plane(u, 1), 1); grid.at.setXYZ(4 * j + 2, -1, plane(-1, u), u); grid.at.setXYZ(4 * j + 3, 1, plane(1, u), u);
      }
      grid.at.needsUpdate = true; grid.mat.opacity = 0.32 * late;
      C.forEach(([x, z], i) => edge.set(i, x, plane(x, z), z)); edge.commit(); edge.line.material.opacity = late;
    };
  },
  read(p) {
    const f = fit(p), off = Math.abs(f.b1 - p.b1);
    return {
      hero: { v: num(f.b1), k: 'fitted market beta: how far the stock moves when the market moves 1%', tone: off > 0.15 ? 'warn' : '' },
      rows: [
        { k: 'True market beta (your slider)', v: num(p.b1) }, { k: 'Fitted oil beta', v: num(f.b2) }, { k: 'True oil beta (your slider)', v: num(p.b2) },
        { k: 'Movement the sheet explains (R²)', v: pct(f.r2, 0) },
      ],
      code: `# X: market and oil moves, y: the stock\nqm.ols_beta(X, y, add_intercept=True)\n# [alpha, market, oil]\n# [${num(f.a)}, ${num(f.b1)}, ${num(f.b2)}]`,
    };
  },
});
