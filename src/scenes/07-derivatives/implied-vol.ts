import { H, label, thin, fatLine, axes, ramp, makeSurface, makeMarker, makePlane } from '../../kit';
import { clamp, ease, pct, num, usd } from '../../math';
import { blackScholesCall, blackScholesPut, impliedVol } from '../../qtmath/level07_derivatives';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const S0 = 100, R = 0.05, FLAT = 0.2, T0 = 1 / 12, strike = (u: number) => 70 + 60 * u, expiry = (v: number) => T0 * 24 ** v, vOf = (T: number) => Math.log(T / T0) / Math.log(24); // expiry runs 1 month to 2 years on a log scale
// A stand-in for a real market's quotes: flat at 20%, plus a skew (low strikes dearer) and a smile (both wings dearer), both stronger near expiry.
function marketVol(K: number, T: number, p: { skew: number; smile: number }) { const m = Math.log(K / S0), g = Math.min((0.5 / T) ** 0.4, 2.1); return FLAT + g * (p.skew * 0.32 * (m < 0 ? -m : -0.45 * m) + p.smile * 0.6 * m * m); }
function quote(p: { K: number; T: number; skew: number; smile: number }) { // the out-of-the-money option at the dot: a put below the stock price, a call above
  const kind = p.K < S0 ? 'put' : 'call', f = kind === 'put' ? blackScholesPut : blackScholesCall, iv = marketVol(p.K, p.T, p), price = f(S0, p.K, R, iv, p.T);
  return { kind, iv, price, flat: f(S0, p.K, R, FLAT, p.T), solved: impliedVol(price, S0, p.K, R, p.T, kind) };
}

export default defineScene({
  id: 'implied-vol', ref: '7.4', nav: 'Implied vol', cam: [3.5, 1.9, 3.7],
  title: 'Every option price hides a volatility',
  tex: String.raw`\sigma_{\text{imp}}:\quad \mathrm{BS}(\sigma_{\text{imp}})=\text{market price}`,
  plain: 'The stock is at $100. Black-Scholes turns a volatility into a price. Traders run it backwards: take the price people really pay and solve for the volatility that explains it. Were the model exactly right, this sheet would lie <b>flat</b>. It does not: options that insure against a crash cost extra, most of all near expiry.',
  controls: [
    { key: 'skew', label: 'Crash fear (skew)', min: 0, max: 1, step: 0.05, value: 0.6, fmt: v => pct(v, 0) },
    { key: 'smile', label: 'Fear of big moves either way (smile)', min: 0, max: 1, step: 0.05, value: 0.4, fmt: v => pct(v, 0) },
    { key: 'K', label: 'Strike (the glowing dot)', min: 75, max: 125, step: 1, value: 85, fmt: v => usd(v, 0) },
    { key: 'T', label: 'Time to expiry, in years', min: 0.1, max: 2, step: 0.05, value: 0.25, fmt: v => num(v) },
  ],
  tries: [
    { label: 'If Black-Scholes were exactly right', set: { skew: 0, smile: 0, K: 85, T: 0.25 }, note: 'One volatility for every strike and expiry: the sheet lies flat at 20%, and the $85 put costs just $0.15. Real option markets never look like this.' },
    { label: 'Crash fear', set: { skew: 1, smile: 0.2, K: 80, T: 0.25 }, note: 'A three-month $80 put now trades at $0.34. At a flat 20% it would cost $0.03. Its price says 30.2%: crash insurance is in demand, and sellers charge for it.' },
    { label: 'Two years to expiry', set: { skew: 0.6, smile: 0.4, K: 85, T: 2 }, note: 'Two years out the $85 strike implies 22.2%, down from 25.0% at three months. With more time, sudden shocks matter less and the sheet flattens.' },
  ],
  init(g) {
    const surf = makeSurface(g), F = surf.field(), mk = makeMarker(g), hOf = (iv: number) => clamp((iv - 0.1) / 0.47, 0, 1.04), cut = fatLine(g, 73, 0xffffff, 3, 1.4), yF = hOf(FLAT) * H;
    axes(g, { x: { name: 'Strike price', lo: '$70', hi: '$130' }, z: { name: 'Time to expiry', lo: '2 years', hi: '1 month' }, y: 'Implied volatility' });
    const flat = makePlane(g, { opacity: 0.09 }); flat.position.y = yF; // what the model assumes: one level for every strike and expiry
    const rim = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z], i, a) => thin(g, [[x, yF, z], [a[(i + 1) % 4][0], yF, a[(i + 1) % 4][1]]], T.line, 0.5));
    const lFlat = label(g, 'flat 20%: what the model assumes', [0.4, yF + 0.11, -1.03], { size: 0.09 });
    return (p, t, rv) => {
      F.fill((u, v) => marketVol(strike(u), expiry(1 - v), p)); // one month at the front, two years at the back
      surf.draw(k => hOf(F.v[k]), (k, h, c) => ramp(c, 0.12 + h * 0.95), rv);
      const zM = 1 - 2 * clamp(vOf(p.T)), xM = (p.K - 100) / 30, late = ease(rv * 3 - 2);
      for (let i = 0; i <= 72; i++) { const x = i / 36 - 1; cut.set(i, x, surf.yAt(x, zM, hOf(marketVol(strike(i / 72), p.T, p))) + 0.012, zM); } // the smile at the dot's expiry
      cut.commit(Math.round(73 * ease(rv * 2 - 1)));
      mk.set(xM, surf.yAt(xM, zM, hOf(marketVol(p.K, p.T, p))) + 0.03, zM, t);
      flat.material.opacity = 0.09 * ease(rv * 1.5); lFlat.material.opacity = late; rim.forEach(l => { l.material.opacity = 0.5 * late; });
    };
  },
  read(p) {
    const q = quote(p), extra = (q.iv - FLAT) * 100;
    return {
      hero: { v: pct(q.iv), k: 'volatility implied by the option price at the dot' },
      rows: [
        { k: 'Market price of that option', v: `${usd(q.price)} ${q.kind}` }, { k: 'Its price at a flat 20%', v: usd(q.flat) },
        { k: 'Solved back from that price', v: Number.isFinite(q.solved) ? pct(q.solved) : 'too small' },
        { k: 'Extra over the flat level', v: `${extra < 0 ? '−' : '+'}${num(Math.abs(extra), 1)} pts`, tone: extra > 5 ? 'warn' : '' },
      ],
      code: `p = qm.black_scholes_${q.kind}(100, ${num(p.K, 0)},\n    0.05, ${num(q.iv, 4)}, ${num(p.T)})     # ${num(q.price, 3)}\nqm.implied_vol(p, S=100, K=${num(p.K, 0)},\n    r=0.05, T=${num(p.T)},\n    kind="${q.kind}")${q.kind === 'put' ? ' ' : ''}            # ${num(q.iv, 4)}`,
    };
  },
});
