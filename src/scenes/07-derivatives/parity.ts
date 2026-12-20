import * as THREE from 'three';
import { label, thin, fatLine, makeBars, makeRibbon } from '../../kit';
import { ease, num, usd } from '../../math';
import { blackScholesCall, putFromCall, parityGap } from '../../qtmath/level07_derivatives';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const K = 100, R = 0.05, H = (v: number) => v / 138; // dollars to height; both towers and both payoff walls share this scale
function prices(p: { S: number; sigma: number; T: number; mis: number }) {
  const call = blackScholesCall(p.S, K, R, p.sigma, p.T), cash = K * Math.exp(-R * p.T), fair = putFromCall(call, p.S, K, R, p.T), put = Math.max(0.01, fair + p.mis);
  return { call, cash, fair, put, gap: parityGap(call, put, p.S, K, R, p.T) };
}

export default defineScene({
  id: 'parity', ref: '7.2', nav: 'Put-call parity', cam: [0.6, 2.1, 5.5],
  title: 'A call and a put are locked together',
  tex: String.raw`C-P=S-K\,e^{-rT}`,
  plain: '<b>Left:</b> a call option, on top of the cash to pay its $100 strike later. <b>Right:</b> a put option, on top of the stock itself. The two walls show both pay <b>exactly the same</b> at expiry, so the two towers must cost the same today. If the market disagrees, the gap is free money.',
  controls: [
    { key: 'S', label: 'Stock price today', min: 70, max: 130, step: 1, value: 100, fmt: v => usd(v, 0) },
    { key: 'sigma', label: 'Volatility (σ)', min: 0.05, max: 0.6, step: 0.01, value: 0.2, fmt: v => (v * 100).toFixed(0) + '%' },
    { key: 'T', label: 'Time to expiry, in years', min: 0.1, max: 2, step: 0.05, value: 1, fmt: v => num(v) },
    { key: 'mis', label: 'Put price in the market', min: -3, max: 3, step: 0.1, value: 0, fmt: v => Math.abs(v) < 0.05 ? 'fair' : (v < 0 ? '−' : '+') + usd(Math.abs(v)) },
  ],
  tries: [
    { label: 'The put trades $1 too cheap', set: { S: 100, sigma: 0.2, T: 1, mis: -1 }, note: 'The right tower is now $1.00 short. Buy the put and the stock, sell the call, borrow $95.12: at expiry it all cancels, and you keep the $1.00 today.' },
    { label: 'Double the volatility', set: { S: 100, sigma: 0.4, T: 1, mis: 0 }, note: 'Both options get dearer, the call $18.02 and the put $13.15. The two towers still match to the cent at $113.15.' },
    { label: 'The stock jumps to $120', set: { S: 120, sigma: 0.2, T: 1, mis: 0 }, note: 'Now the call is worth $26.17 and the put only $1.29. Different pieces, same total: $121.29 on both sides.' },
  ],
  init(g) {
    const W = 0.3, xt = 0.17, zt = 0.3, bars = makeBars(g, 5), level = fatLine(g, 2, 0xffffff, 2, 1.4), cashTone = T.matte.dark.clone().lerp(T.matte.grey, 0.2);
    // Two payoff walls, opened like a book behind the towers: what each package is worth at expiry, for every final stock price from $40 to $140.
    const N = 41, sT = (i: number) => 40 + 100 * i / (N - 1), top = (s: number) => H(Math.max(s, K));
    const at: ((u: number) => [number, number])[] = [u => [-1.36 + 0.86 * u, -0.6 + 0.62 * u], u => [0.5 + 0.86 * u, 0.02 - 0.62 * u]]; // (x, z) along the left and the right wall
    const band = (color: THREE.ColorRepresentation, opacity: number) => makeRibbon(g, N, { color, opacity }), walls = [band(T.line, 0.2), band(T.ink, 0.5), band(T.line, 0.2), band(T.ink, 0.5)], rims = [fatLine(g, N, 0xffffff, 2.5, 1.35), fatLine(g, N, 0xffffff, 2.5, 1.35)];
    for (let i = 0; i < N; i++) {
      const s = sT(i), u = i / (N - 1), [xl, zl] = at[0](u), [xr, zr] = at[1](u);
      walls[0].set(i, xl, H(K), zl); walls[1].set(i, xl, top(s), zl, H(K)); // cash for the strike, with the call's payoff on top
      walls[2].set(i, xr, H(s), zr); walls[3].set(i, xr, top(s), zr, H(s)); // the stock, with the put's payoff filling the dip
      rims[0].set(i, xl, top(s), zl); rims[1].set(i, xr, top(s), zr);
    }
    at.forEach((f, k) => { const a = f(0), b = f(1); thin(g, [[a[0], 0, a[1]], [b[0], 0, b[1]]]); label(g, '$40', [a[0], -0.08, a[1]], { size: 0.07 }); label(g, '$140', [b[0], -0.08, b[1]], { size: 0.07 }); label(g, 'final stock price', [f(0.5)[0], -0.08, f(0.5)[1]], { size: 0.07 }); label(g, k ? 'a put + the stock pays' : 'a call + cash pays', [f(0.5)[0], 1.13, f(0.5)[1]], { color: T.ink, size: 0.095 }); });
    const dots = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.03, 20, 14), new THREE.MeshBasicMaterial({ color: T.glow.red })); g.add(m); return m; });
    const stems = [fatLine(g, 2, T.mark, 1.5, 1.1), fatLine(g, 2, T.mark, 1.5, 1.1)], lPay = label(g, 'both pay', [0, 1.36, -0.3], { color: T.markText, size: 0.09 });
    const lL = label(g, 'call + cash', [-0.62, 0, 0.82], { color: T.ink, size: 0.085 }), lR = label(g, 'put + stock', [0.62, 0, 0.82], { color: T.ink, size: 0.085 });
    const lSame = label(g, 'both cost', [0, 0, zt], { color: T.ink, size: 0.09 }), lGap = label(g, 'free money', [0, 0, zt], { color: T.markText, size: 0.1 });
    return (p, t, rv) => {
      const q = prices(p), up = ease(rv * 1.5), late = ease(rv * 3 - 2), a = H(q.call + q.cash) * up, b = H(p.S + q.put) * up, off = ease(Math.abs(q.gap) * 8);
      bars.set(0, -xt, 0, zt, W, H(q.cash) * up, W, cashTone); bars.set(1, -xt, H(q.cash) * up, zt, W, H(q.call) * up, W, T.matte.bone);
      bars.set(2, xt, 0, zt, W, H(p.S) * up, W, T.matte.grey); bars.set(3, xt, H(p.S) * up, zt, W, H(q.put) * up, W, T.matte.bone);
      if (Math.abs(a - b) > 1e-4) bars.set(4, a < b ? -xt : xt, Math.min(a, b), zt, W, Math.abs(a - b), W, T.matte.red); else bars.hide(4); // the missing piece on the cheaper side
      bars.commit();
      level.set(0, -xt - W * 0.62, a, zt + W / 2 + 0.004); level.set(1, xt + W * 0.62, a, zt + W / 2 + 0.004); level.commit(); level.line.material.opacity = late;
      lL.setText(`call ${usd(q.call)} on cash ${usd(q.cash)}`); lR.setText(`put ${usd(q.put)} on stock ${usd(p.S)}`); lL.material.opacity = lR.material.opacity = late;
      lSame.setText('both cost ' + usd(q.call + q.cash)); lGap.setText('free money ' + usd(Math.abs(q.gap)));
      lSame.position.y = lGap.position.y = Math.max(a, b) + 0.12; lSame.material.opacity = late * (1 - off); lGap.material.opacity = late * off;
      const n = Math.round(N * ease(rv * 1.4)); walls.forEach((w, k) => { w.commit(n); w.mesh.material.opacity = (k % 2 ? 0.5 : 0.2) * up; }); rims.forEach(r => r.commit(n));
      const s = 90 + 45 * Math.sin(t * 0.3), pay = Math.max(s, K); // a final stock price sweeps both walls: the payout is the same on each
      dots.forEach((d, k) => { const [x, z] = at[k]((s - 40) / 100); d.position.set(x, H(pay), z); d.visible = late > 0.5; stems[k].set(0, x, 0, z); stems[k].set(1, x, H(pay), z); stems[k].commit(); stems[k].line.material.opacity = 0.7 * late; });
      lPay.setText(`if the stock ends at ${usd(Math.round(s), 0)}, both pay ${usd(Math.round(pay), 0)}`); lPay.material.opacity = late;
    };
  },
  read(p) {
    const q = prices(p), off = Math.abs(q.gap) > 0.005;
    return {
      hero: { v: usd(q.fair), k: 'what the put must cost, given the price of the call' },
      rows: [
        { k: 'Call price', v: usd(q.call) }, { k: 'Cash set aside today for the strike', v: usd(q.cash) },
        { k: 'Put price in the market', v: usd(q.put), tone: off ? 'warn' : '' }, { k: 'Free money locked in', v: usd(Math.abs(q.gap)), tone: off ? 'bad' : '' },
      ],
      code: `d = qm.derivatives\nc = qm.black_scholes_call(${num(p.S, 0)}, 100,\n    0.05, ${num(p.sigma)}, ${num(p.T)})      # ${num(q.call)}\nd.put_from_call(c, S=${num(p.S, 0)}, K=100,\n    r=0.05, T=${num(p.T)})         # ${num(q.fair)}\nd.parity_gap(c, ${num(q.put)}, ${num(p.S, 0)}, 100,\n    0.05, ${num(p.T)})             # ${num(q.gap)}`,
    };
  },
});
