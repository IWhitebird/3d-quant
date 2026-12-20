import * as THREE from 'three';
import { label, thin, fatLine, makeRibbon, makePlane } from '../../kit';
import { ease, pct, num, usd } from '../../math';
import { delta, gamma, vega, theta } from '../../qtmath/level07_derivatives';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const K = 100, R = 0.05, N = 81, Y0 = 0.62; // Y0: theta's zero line; its curve hangs below, because theta is a cost
const LANES = [ // front to back: one Greek per lane, and how tall to draw it
  { name: 'delta', z: 0.75, f: delta, h: (v: number) => 0.45 * v, fmt: (v: number) => num(v) },
  { name: 'gamma', z: 0.25, f: gamma, h: (v: number) => Math.min(v / 0.09 * 0.95, 1.15), fmt: (v: number) => num(v, 4) },
  { name: 'vega', z: -0.25, f: vega, h: (v: number) => v / 56 * 0.45, fmt: (v: number) => num(v, 1) },
  { name: 'theta', z: -0.75, f: theta, h: (v: number) => Y0 - Math.min(-v / 20 * 0.5, 0.6), fmt: (v: number) => num(v), cost: true },
];

export default defineScene({
  id: 'greeks', ref: '7.3', nav: 'The Greeks', cam: [2.3, 2.5, 4.6],
  title: 'One option, four ways to react',
  tex: String.raw`\Delta=\tfrac{\partial V}{\partial S}\quad\;\Gamma=\tfrac{\partial^2 V}{\partial S^2}\quad\;\nu=\tfrac{\partial V}{\partial\sigma}\quad\;\Theta=\tfrac{\partial V}{\partial t}`,
  plain: 'Each lane answers one question about a $100 call, at every stock price. <b>Delta:</b> how far it moves when the stock moves $1. <b>Gamma:</b> how fast delta changes. <b>Vega:</b> what extra volatility is worth. <b>Theta:</b> what waiting costs, so it hangs below zero in red. To hedge, short delta shares per option.',
  controls: [
    { key: 'S', label: 'Stock price (the red sheet)', min: 60, max: 140, step: 1, value: 100, fmt: v => usd(v, 0) },
    { key: 'T', label: 'Time to expiry, in years', min: 0.08, max: 2, step: 0.02, value: 1, fmt: v => num(v) },
    { key: 'sigma', label: 'Volatility (σ)', min: 0.15, max: 0.5, step: 0.01, value: 0.2, fmt: v => pct(v, 0) },
  ],
  tries: [
    { label: 'One month to expiry', set: { S: 100, T: 0.08, sigma: 0.2 }, note: 'Gamma at the strike is almost four times larger (0.070 against 0.019) and theta deepens from −6.41 to −16.61 a year, while vega fades. Near expiry everything hangs on where the stock ends.' },
    { label: 'Deep in the money ($130)', set: { S: 130, T: 1, sigma: 0.2 }, note: 'Delta is 0.95: the option now moves almost one for one with the stock. Gamma and vega have faded, because the outcome is nearly settled.' },
    { label: 'Double the volatility (40%)', set: { S: 100, T: 1, sigma: 0.4 }, note: 'Every curve spreads out: with more movement expected, a wider range of stock prices still matters. Gamma at the strike halves to 0.0095.' },
  ],
  init(g) {
    const X = (s: number) => (s - 100) / 40, lanes = LANES.map(L => {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.03, 18, 12), new THREE.MeshBasicMaterial({ color: T.glow.red })); g.add(ball);
      thin(g, [[-1, 0, L.z], [1, 0, L.z]], T.line, 0.4); label(g, L.name, [-1.24, L.cost ? Y0 : 0.08, L.z], { color: L.cost ? T.markText : T.ink, size: 0.1 });
      return { ...L, ball, line: fatLine(g, N, L.cost ? T.mark : 0xffffff, 2.5, L.cost ? 1.1 : 1.4), rib: makeRibbon(g, N, { color: L.cost ? T.mark : T.ink, opacity: L.cost ? 0.3 : 0.2 }), val: label(g, '0', [0, 0, 0], { color: L.cost ? T.markText : '#ffffff', size: 0.09 }) };
    });
    thin(g, [[-1, Y0, -0.75], [1, Y0, -0.75]], T.line, 0.45); label(g, '0', [1.08, Y0, -0.75], { size: 0.07 });
    thin(g, [[0, 0, -1], [0, 0, 1]], T.line, 0.5); thin(g, [[-1, 0, 1], [1, 0, 1]]);
    label(g, 'strike $100', [0, 0, 1.14], { size: 0.08 }); label(g, '$60', [-1, 0, 1.14], { size: 0.08 }); label(g, '$140', [1, 0, 1.14], { size: 0.08 }); label(g, 'Stock price', [0, 0, 1.38], { color: T.ink });
    const slice = makePlane(g, { w: 2.1, d: 1, color: T.mark, opacity: 0.02, upright: true }); slice.rotation.y = Math.PI / 2; // "the stock is here", cutting all four lanes
    return (p, t, rv) => {
      const xs = X(p.S), late = ease(rv * 3 - 2);
      lanes.forEach((L, k) => {
        for (let i = 0; i < N; i++) { const s = 60 + 80 * i / (N - 1), y = L.h(L.f(s, K, R, p.sigma, p.T)); L.line.set(i, X(s), y, L.z); L.rib.set(i, X(s), y, L.z, L.cost ? Y0 : 0); }
        const n = Math.round(N * ease(rv * 1.7 - k * 0.2)); L.line.commit(n); L.rib.commit(n);
        const v = L.f(p.S, K, R, p.sigma, p.T), y = L.h(v);
        L.ball.position.set(xs, y, L.z); L.ball.visible = late > 0.3; L.val.setText(L.fmt(v)); L.val.position.set(xs + 0.06 + L.val.scale.x / 2, y + (L.cost ? -0.09 : 0.09), L.z); L.val.material.opacity = late;
      });
      slice.position.set(xs, 0.5, 0); slice.material.opacity = 0.02 * late;
    };
  },
  read(p) {
    const a: [number, number, number, number, number] = [p.S, K, R, p.sigma, p.T], d = delta(...a);
    return {
      hero: { v: num(d), k: 'delta: what the option gains when the stock gains $1' },
      rows: [
        { k: 'Gamma · how fast delta changes', v: num(gamma(...a), 4) }, { k: 'Vega · per 1.00 of volatility', v: num(vega(...a)) },
        { k: 'Theta · lost per year of waiting', v: num(theta(...a)), tone: 'bad', sw: T.mark },
      ],
      code: `a = (${num(p.S, 0)}, 100, 0.05, ${num(p.sigma)}, ${num(p.T)})\n# S, K, r, sigma, T\nqm.delta(*a)               # ${num(d, 3)}\nqm.gamma(*a)               # ${num(gamma(...a), 4)}\nqm.vega(*a)                # ${num(vega(...a))}\nqm.derivatives.theta(*a)   # ${num(theta(...a))}`,
    };
  },
});
