import * as THREE from 'three';
import { label, fatLine, axes, ramp, makeSurface, makeMarker } from '../../kit';
import { clamp, ease, num, pct } from '../../math';
import { lagrangeMaxProduct } from '../../qtmath/level04_calculus_optimization';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const D = 12, TOP = 38, EDGE = 0.45; // both dials run 0..12; a payoff of 38 reaches the top of the box; the cliff past the budget is this wide
const X = (v: number) => 1 - 2 * v / D, smooth = (t: number) => t * t * (3 - 2 * t); // the origin sits at the near corner, so the hill rises away from the camera

export default defineScene({
  id: 'lagrange', ref: '4.3', nav: 'Lagrange', cam: [3.4, 2.6, 3.8],
  title: 'The best split of a fixed budget',
  tex: String.raw`\nabla f=\lambda\,\nabla g\qquad f=xy,\;\; g=x+y=10`,
  plain: 'Two dials, x and y, and a payoff of <b>x times y</b>. A budget keeps you on the bright edge, where x + y uses all of it. Walk along the edge: the payoff rises, peaks and falls. At the peak the <b>curve of equal payoff</b> through you only touches the edge. Trading asks the same thing: the most return for a fixed risk.',
  controls: [
    { key: 's', label: 'Share of the budget put into x', min: 0.02, max: 0.98, step: 0.01, value: 0.3, fmt: v => pct(v, 0) },
    { key: 'B', label: 'Budget (x + y)', min: 4, max: 12, step: 0.5, value: 10, fmt: v => num(v, 1) },
  ],
  tries: [
    { label: 'Put 90% into x', set: { s: 0.9, B: 10 }, note: '9 times 1 is only 9. Your curve of equal payoff crosses the budget edge twice, so there is higher ground between the two crossings.' },
    { label: 'Split it evenly', set: { s: 0.5, B: 10 }, note: '5 times 5 is 25, the top of the arch. Here the curve only touches the edge: no step along the budget goes up any more.' },
    { label: 'Raise the budget to 12', set: { s: 0.5, B: 12 }, note: 'The best payoff climbs from 25 to 36: about 5.5 for each extra unit of budget. That price of the constraint is λ, the Lagrange multiplier.' },
  ],
  init(g) {
    const surf = makeSurface(g), F = surf.field(), m = surf.m, n = m - 1, mk = makeMarker(g), N = 65;
    axes(g, { x: { name: 'Amount in x', lo: '12', hi: '0' }, z: { name: 'Amount in y', lo: '12', hi: '0' }, y: 'x times y' });
    const edge = fatLine(g, N, 0xffffff, 3.5, 1.35), same = fatLine(g, N, 0xffffff, 2.2, 1.15);
    const best = new THREE.Mesh(new THREE.SphereGeometry(0.03, 20, 14), new THREE.MeshBasicMaterial({ color: T.glow.bone })); g.add(best);
    const lEdge = label(g, 'budget: x + y = 10', [0, 0, 0], { color: T.ink, size: 0.085 }), lBest = label(g, 'best split', [0, 0, 0], { color: '#ffffff', size: 0.085 });
    return (p, t, rv) => {
      const B = p.B, x0 = p.s * B, y0 = B - x0, c0 = x0 * y0, lo = Math.min(x0, y0), hi = Math.max(x0, y0), late = ease(rv * 3 - 2);
      F.fill((u, v) => { const x = D * (1 - u), y = D * (1 - v); return x * y * (1 - smooth(clamp((x + y - B) / EDGE))); }); // the hill, cut away past the budget
      surf.draw(k => F.v[k] / TOP, (k, h, c) => {
        const over = clamp((D * (2 - Math.floor(k / m) / n - (k % m) / n) - B) / EDGE);
        ramp(c, 0.16 + 0.84 * clamp(h)).multiplyScalar(1 - 0.72 * over);
      }, rv);
      for (let i = 0; i < N; i++) { // the budget edge, and the curve of equal payoff through your point
        const x = B * i / (N - 1), y = B - x; edge.set(i, X(x), surf.yAt(X(x), X(y), x * y / TOP) + 0.012, X(y));
        const a = lo * Math.pow(hi / lo, i / (N - 1)), b = c0 / a; same.set(i, X(a), surf.yAt(X(a), X(b), c0 / TOP) + 0.012, X(b)); // from your split to its mirror image
      }
      edge.commit(Math.round(N * ease(rv * 2 - 0.6))); same.commit(); same.line.material.opacity = 0.9 * late;
      mk.set(X(x0), surf.yAt(X(x0), X(y0), c0 / TOP) + 0.035, X(y0), t);
      const top = surf.yAt(X(B / 2), X(B / 2), B * B / 4 / TOP); best.position.set(X(B / 2), top + 0.02, X(B / 2)); best.scale.setScalar(late + 1e-3);
      lBest.position.set(X(B / 2), top + 0.14, X(B / 2)); lEdge.setText('budget: x + y = ' + num(B, B % 1 ? 1 : 0)); const ex = (p.s > 0.5 ? 0.22 : 0.78) * B, ey = B - ex; lEdge.position.set(X(ex), surf.yAt(X(ex), X(ey), ex * ey / TOP) + 0.14, X(ey)); // over the edge, on the side away from your marker
      lBest.material.opacity = lEdge.material.opacity = late;
    };
  },
  read(p) {
    const x = p.s * p.B, y = p.B - x, [bx, by, best] = lagrangeMaxProduct(p.B);
    return {
      hero: { v: num(x * y), k: `x times y at your split. The most this budget can give is ${num(best)}.`, tone: x * y < 0.8 * best ? 'warn' : '' },
      rows: [
        { k: 'Your split (x and y)', v: `${num(x, 1)} and ${num(y, 1)}`, sw: T.mark }, { k: 'Best split', v: `${num(bx, 1)} and ${num(by, 1)}` },
        { k: 'Left on the table', v: num(best - x * y), tone: best - x * y > 0.005 ? 'bad' : 'good' }, { k: 'Worth of one more unit of budget (λ)', v: num(p.B / 2) },
      ],
      code: `qm.optimization.lagrange_max_product(\n    ${num(p.B, 1)})\n# (x, y, best) = (${num(bx, 1)}, ${num(by, 1)}, ${num(best)})`,
    };
  },
});
