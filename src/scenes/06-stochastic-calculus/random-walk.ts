import * as THREE from 'three';
import { axes, label, fatLine, ramp, makeSurface } from '../../kit';
import { clamp, ease, lerp, uniform, num } from '../../math';
import { randomWalkTypicalDistance } from '../../qtmath/level06_stochastic_calculus';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const X = 40, MAXN = 400, T0 = 0.05, NW = 5; // position runs from -X to +X and time from the start to MAXN steps; the surface begins 5% in, once the bell has some width
const WALKS = (() => { const u = uniform(19); return Array.from({ length: NW }, () => { const w = new Float32Array(MAXN + 1); for (let k = 1; k <= MAXN; k++) w[k] = w[k - 1] + (u() < 0.5 ? -1 : 1); return w; }); })();
const time = (v: number) => MAXN * (T0 + (1 - T0) * v), depth = (n: number) => 2 * clamp((n / MAXN - T0) / (1 - T0)) - 1; // time at a depth, and back

export default defineScene({
  id: 'random-walk', ref: '6.1', nav: 'Random walk', cam: [2.7, 2.5, 4.3],
  title: 'Distance grows with the square root of time',
  tex: String.raw`S_t=S_0+\sum X_i\qquad \mathrm{Var}=t\,\sigma^2`,
  plain: 'A walker takes one random step left or right each tick, like a price ticking up or down. The surface is where the walker probably is: a bell that <b>flattens and widens</b>. The bright lines mark the typical distance from the start. They open like a sideways parabola: distance grows with the <b>square root</b> of time.',
  controls: [
    { key: 'n', label: 'Number of steps', min: 25, max: 400, step: 25, value: 100, fmt: v => String(Math.round(v)) },
    { key: 's', label: 'Size of each step', min: 0.5, max: 1.5, step: 0.1, value: 1, fmt: v => num(v, 1) },
  ],
  tries: [
    { label: 'Four times the steps (400)', set: { n: 400, s: 1 }, note: 'Four times as many steps, yet the typical distance only doubles, from 10 to 20. That is why a year of risk is about 16 days of risk, not 252.' },
    { label: 'Only 25 steps', set: { n: 25, s: 1 }, note: 'A quarter of the steps still carries the walker half as far: 5. Randomness spreads fastest at the start.' },
    { label: 'Bigger steps (1.5)', set: { n: 100, s: 1.5 }, note: 'Step size scales the picture straight: 1.5 times the step, 1.5 times the distance (15). Only time works through a square root.' },
  ],
  init(g) {
    const surf = makeSurface(g), F = surf.field(), m = surf.m, N = m - 1, NP = 161;
    axes(g, { x: { name: 'Position', lo: '−40', hi: '+40' }, y: 'Probability' });
    label(g, 'Time', [1.46, 0, -0.2], { color: T.ink }); label(g, 'start', [1.17, 0, -0.9], { size: 0.085 }); label(g, '400 steps', [1.24, 0, 0.9], { size: 0.085 });
    const env = [0, 1].map(() => fatLine(g, m, 0xffffff, 3, 1.5)), slice = fatLine(g, m, 0xffffff, 2.5, 1.3);
    const walks = WALKS.map(() => { const l = fatLine(g, NP, 0xffffff, 1.4, 1); l.line.material.opacity = 0.7; return l; }), heads = WALKS.map(() => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.019, 16, 12), new THREE.MeshBasicMaterial({ color: T.glow.bone })); g.add(b); return b; });
    const span = fatLine(g, 2, T.mark, 3, 1.1), drops = [0, 1].map(() => fatLine(g, 2, T.mark, 1.5, 1.1)), lTyp = label(g, 'typical distance', [0, 0, 0], { color: T.markText, size: 0.095 }), lNow = label(g, '100 steps', [0, 0, 0], { color: T.markText, size: 0.085 });
    let t0 = 0, last = 2, top = 1;
    const on = (x: number, z: number) => { // height of the surface under a point, read off the same grid the mesh is built on
      const fx = clamp((x + 1) / 2) * N, fz = clamp((z + 1) / 2) * N, i = Math.min(Math.floor(fx), N - 1), j = Math.min(Math.floor(fz), N - 1), a = fx - i, b = fz - j, v = F.v;
      return surf.yAt(x, z, ((v[i * m + j] * (1 - a) + v[(i + 1) * m + j] * a) * (1 - b) + (v[i * m + j + 1] * (1 - a) + v[(i + 1) * m + j + 1] * a) * b) / top);
    };
    return (p, t, rv) => {
      if (rv < last) t0 = t; last = rv; // the walkers set off again whenever the scene is replayed
      const s = p.s, sd = randomWalkTypicalDistance(p.n, s), dens = (x: number, tt: number) => Math.exp(-0.5 * x * x / (s * s * tt)) / (s * Math.sqrt(tt));
      top = dens(0, time(0)); F.fill((u, v) => dens((2 * u - 1) * X, time(v)));
      surf.draw(k => F.v[k] / top, (k, h, c) => ramp(c, 0.12 + h * 0.9), rv);
      const zn = depth(p.n), late = ease(rv * 3 - 2);
      for (let j = 0; j < m; j++) { // the two typical-distance lines, and the bell at the chosen moment
        const u = 2 * j / N - 1, xs = Math.min(randomWalkTypicalDistance(time(j / N), s) / X, 1), y = on(xs, u) + 0.012;
        env[0].set(j, -xs, y, u); env[1].set(j, xs, y, u); slice.set(j, u, on(u, zn) + 0.012, zn);
      }
      const shown = Math.round(m * ease(rv * 1.5 - 0.4)); env[0].commit(shown); env[1].commit(shown); slice.commit(); slice.line.material.opacity = late;
      const q = clamp(((t - t0 - 1.4) / 9 % 1) / 0.6) * +(t - t0 > 1.4); // walkers cross in about five seconds, rest, then set off again
      WALKS.forEach((w, i) => {
        const at = (k: number) => { const tt = time(k / (NP - 1)), a = Math.floor(tt); return clamp(lerp(w[a], w[Math.min(a + 1, MAXN)], tt - a) * s / X, -1, 1); };
        for (let k = 0; k < NP; k++) { const x = at(k), z = 2 * k / (NP - 1) - 1; walks[i].set(k, x, on(x, z) + 0.016, z); }
        const c = Math.max(1, Math.round(NP * q)), x = at(c - 1), z = 2 * (c - 1) / (NP - 1) - 1;
        walks[i].commit(c); heads[i].position.set(x, on(x, z) + 0.03, z); heads[i].visible = q > 0;
      });
      const xe = Math.min(sd / X, 1), yb = on(0, zn) + 0.1; // the measuring bar over the bell: one typical distance either side
      span.set(0, -xe, yb, zn); span.set(1, xe, yb, zn); span.commit();
      drops.forEach((d, i) => { const x = i ? xe : -xe; d.set(0, x, on(x, zn) + 0.012, zn); d.set(1, x, yb, zn); d.commit(); d.line.material.opacity = late; });
      span.line.material.opacity = lTyp.material.opacity = lNow.material.opacity = late;
      lTyp.setText('typical distance ±' + num(sd, 1)); lTyp.position.set(-xe - lTyp.scale.x / 2 - 0.05, yb, zn); // the label sits left of the bar, clear of the peak behind it lNow.setText(Math.round(p.n) + ' steps'); lNow.position.set(-1.22, 0, zn);
    };
  },
  read(p) {
    const n = Math.round(p.n), sd = randomWalkTypicalDistance(p.n, p.s);
    return {
      hero: { v: num(sd, 1), k: `typical distance from the start after ${n} steps` },
      rows: [
        { k: 'Furthest it could possibly be', v: num(n * p.s, 0) }, { k: 'Typical distance as a share of that', v: num(100 * sd / (n * p.s), 1) + '%' },
        { k: 'Steps needed to double the distance', v: String(4 * n) },
      ],
      code: `sc = qm.stochastic\nsc.random_walk_typical_distance(\n    t=${n}, sigma=${num(p.s, 1)})   # ${num(sd, 1)}`,
    };
  },
});
