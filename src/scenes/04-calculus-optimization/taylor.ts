import * as THREE from 'three';
import { label, fatLine, axes, ramp, makeSurface, makeMarker, makeRibbon, makePlane } from '../../kit';
import { clamp, ease, damp, blackScholes } from '../../math';
import { optionPnlTaylor } from '../../qtmath/level04_calculus_optimization';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const S0 = 100, MOVE = 20, DAYS = 20, call = (S: number, years: number) => blackScholes(S, 100, 0.05, 0.2, Math.max(years, 1e-5));
const Y = (v: number) => (v + 10) / 30; // dollars of profit to height: a $10 loss is the floor, a $20 gain the top
const money = (v: number) => (v < 0 ? '−$' : '$') + Math.abs(v).toFixed(2);
function today(p: { months: number }) { // the option as it stands today, with its Greeks rounded the way the Python panel prints them
  const years = p.months / 12, o = call(S0, years);
  return { years, price: o.price, delta: +o.delta.toFixed(4), gamma: +o.gamma.toFixed(5), theta: +(o.theta / 365).toFixed(5) }; // theta per day
}
const real = (o: { years: number; price: number }, dS: number, days: number) => call(S0 + dS, o.years - days / 365).price - o.price; // the honest answer: reprice the option after the move

export default defineScene({
  id: 'taylor', ref: '4.1', nav: 'Taylor expansion', cam: [3.0, 2.3, 4.2],
  title: 'Up close, every curve is a slope and a bend',
  tex: String.raw`f(x+h)\approx f(x)+f'(x)\,h+\tfrac12 f''(x)\,h^2`,
  plain: 'The surface is the real profit on a call option, for every move in the stock and every day that passes. Traders estimate it from three numbers measured today: <b>delta</b> (the slope), <b>gamma</b> (the bend) and <b>theta</b> (the daily cost of waiting). The red sliver is where that shortcut strays.',
  controls: [
    { key: 'order', type: 'seg', label: 'Shortcut', value: 'two', options: [['one', 'Delta only'], ['two', 'Delta + gamma']] },
    { key: 'dS', label: 'Stock move', min: -20, max: 20, step: 0.5, value: 10, fmt: v => (v < 0 ? '−$' : '+$') + Math.abs(v).toFixed(1) },
    { key: 'dt', label: 'Days passed', min: 0, max: 20, step: 1, value: 5, fmt: v => String(Math.round(v)) },
    { key: 'months', label: 'Months until the option expires', min: 1, max: 12, step: 1, value: 3, fmt: v => String(Math.round(v)) },
  ],
  tries: [
    { label: 'A small $2 move', set: { order: 'two', dS: 2, dt: 1, months: 3 }, note: 'The shortcut says $1.19 and so does repricing the option: they agree to within a cent. Up close, a curve is just its slope and its bend.' },
    { label: 'A $20 jump, delta only', set: { order: 'one', dS: 20, dt: 5, months: 3 }, note: 'The straight line says $11.25, the real profit is $16.65. Delta alone misses $5.40, because the option gets more sensitive as the stock climbs.' },
    { label: 'Same jump, add gamma', set: { order: 'two', dS: 20, dt: 5, months: 3 }, note: 'The bend brings it to $19.10: now $2.45 too high instead of $5.40 too low. Better, but far from where you started every shortcut drifts.' },
  ],
  init(g) {
    const surf = makeSurface(g), F = surf.field(), mk = makeMarker(g), N = 65;
    axes(g, { x: { name: 'Stock move', lo: '−$20', hi: '+$20' }, z: { name: 'Days passed', lo: '20 days', hi: 'today' }, y: 'Profit' });
    const zero = makePlane(g, { opacity: 0.06 }), lZero = label(g, 'break-even', [-1.05, 0, -1.08], { size: 0.08 });
    const truth = fatLine(g, N, 0xffffff, 3.5, 1.4), guess = fatLine(g, N, T.second, 2.2, 1.05), gap = makeRibbon(g, N, { color: T.mark, opacity: 0.42 }), miss = fatLine(g, 2, T.mark, 3, 1.1);
    [gap.mesh, truth.line, guess.line, miss.line].forEach((o, i) => { o.material.depthTest = false; o.renderOrder = i ? 5 : 4; }); // the cut is drawn over the surface, like an X-ray
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.026, 18, 12), new THREE.MeshBasicMaterial({ color: T.glow.bone, depthTest: false })); dot.renderOrder = 6; g.add(dot);
    const lReal = label(g, 'real profit', [0, 0, 0], { color: '#ffffff', size: 0.085 }), lGuess = label(g, 'delta + gamma', [0, 0, 0], { color: T.ink, size: 0.085 });
    let w = 1;
    return (p, t, rv, dt) => {
      const o = today(p), zc = 1 - 2 * p.dt / DAYS, late = ease(rv * 3 - 2);
      w = damp(w, p.order === 'two' ? 1 : 0, 6, dt); // gamma fades in and out instead of snapping
      const approx = (dS: number, days: number) => clamp(Y(optionPnlTaylor(o.delta, o.gamma * w, o.theta, dS, days)), 0, 1.2);
      F.fill((u, v) => real(o, MOVE * (2 * u - 1), DAYS * (1 - v)));
      surf.draw(k => clamp(Y(F.v[k]), 0, 1.1), (k, h, c) => ramp(c, 0.1 + h * 0.95), rv);
      const y0 = Y(0) * ease(rv * 1.5); zero.position.y = y0; lZero.position.y = y0 + 0.06;
      for (let i = 0; i < N; i++) { // the cut at today's date plus the days passed: the truth, the shortcut and the sliver between them
        const x = -1 + 2 * i / (N - 1), yr = surf.yAt(x, zc, Y(real(o, MOVE * x, p.dt))) + 0.012, ya = surf.yAt(x, zc, approx(MOVE * x, p.dt)) + 0.012;
        truth.set(i, x, yr, zc); guess.set(i, x, ya, zc); gap.set(i, x, ya, zc, yr);
      }
      const drawn = Math.round(N * ease(rv * 1.8 - 0.5)); truth.commit(drawn); guess.commit(drawn); gap.commit(drawn); gap.mesh.material.opacity = 0.42 * late;
      const xm = p.dS / MOVE, yr = surf.yAt(xm, zc, Y(real(o, p.dS, p.dt))), ya = surf.yAt(xm, zc, approx(p.dS, p.dt));
      mk.set(xm, yr + 0.03, zc, t); dot.position.set(xm, ya + 0.012, zc); miss.set(0, xm, yr + 0.012, zc); miss.set(1, xm, ya + 0.012, zc); miss.commit();
      const eR = Y(real(o, MOVE, p.dt)), eA = approx(MOVE, p.dt), push = Math.max(0.11 - Math.abs(eA - eR), 0) / 2 * (eA >= eR ? 1 : -1); // name the two curves at their right-hand ends
      lGuess.setText(p.order === 'two' ? 'delta + gamma' : 'delta only');
      lReal.position.set(1.06 + lReal.scale.x / 2, eR - push, zc); lGuess.position.set(1.06 + lGuess.scale.x / 2, eA + push, zc);
      miss.line.material.opacity = dot.material.opacity = lReal.material.opacity = lGuess.material.opacity = late; dot.material.transparent = true;
    };
  },
  read(p) {
    const o = today(p), two = p.order === 'two', dS = Math.round(p.dS * 2) / 2, days = Math.round(p.dt), r = real(o, dS, days);
    const total = optionPnlTaylor(o.delta, two ? o.gamma : 0, o.theta, dS, days), err = Math.abs(total - r);
    return {
      hero: { v: '$' + err.toFixed(2), k: `gap between the shortcut (${money(total)}) and the real profit (${money(r)})`, tone: err > 1.5 ? 'bad' : err > 0.4 ? 'warn' : '' },
      rows: [
        { k: 'Delta part: slope × move', v: money(o.delta * dS) }, { k: 'Gamma part: ½ × bend × move²', v: two ? money(0.5 * o.gamma * dS * dS) : 'left out' },
        { k: 'Time part: theta × days', v: money(o.theta * days), tone: days ? 'bad' : '' }, { k: 'Real profit, option repriced', v: money(r), sw: T.mark },
      ],
      code: `qm.optimization.option_pnl_taylor(\n    delta=${o.delta}, gamma=${two ? o.gamma : 0},\n    theta=${o.theta}, d_s=${dS}, dt=${days})\n# ${total.toFixed(2)}  (option repriced: ${r.toFixed(2)})`,
    };
  },
});
