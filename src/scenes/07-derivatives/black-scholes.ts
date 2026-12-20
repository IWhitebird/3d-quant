import { label, fatLine, axes, ramp, makeSurface, makeMarker } from '../../kit';
import { clamp, lerp, ease, blackScholes, pct, num, usd } from '../../math';
import { defineScene } from '../../scene';

const NAMES = { price: 'Option price', delta: 'Delta', gamma: 'Gamma', vega: 'Vega', theta: 'Theta' };

export default defineScene({
  id: 'bs', ref: '7.1', nav: 'Black-Scholes', cam: [-3.4, 2.4, 3.9],
  title: 'What an option is worth, everywhere at once',
  tex: String.raw`C=S\,N(d_1)-K\,e^{-rT}\,N(d_2)`,
  plain: 'A call option is the right to buy a stock at $100 later. This surface is its value for <b>every stock price</b> and <b>every amount of time left</b>. At expiry it is a sharp hockey stick. Time and volatility inflate it. The Greeks are simply the slopes and curves of this one shape.',
  controls: [
    { key: 'view', type: 'seg', value: 'price', options: [['price', 'Price'], ['delta', 'Delta'], ['gamma', 'Gamma'], ['vega', 'Vega'], ['theta', 'Theta']] },
    { key: 'S', label: 'Stock price (the glowing dot)', min: 50, max: 150, step: 1, value: 100, fmt: v => usd(v, 0) },
    { key: 'T', label: 'Time left, in years', min: 0.05, max: 2, step: 0.05, value: 1, fmt: v => num(v) },
    { key: 'sigma', label: 'Volatility (σ)', min: 0.05, max: 0.8, step: 0.01, value: 0.2, fmt: v => pct(v, 0) },
    { key: 'r', label: 'Interest rate (r)', min: 0, max: 0.1, step: 0.005, value: 0.05, fmt: v => pct(v) },
  ],
  tries: [
    { label: 'Raise volatility to 50%', set: { sigma: 0.5, view: 'price' }, note: 'The whole surface inflates. More movement means more chances to finish above $100, so the option costs more.' },
    { label: 'Three weeks to expiry', set: { T: 0.05, S: 100, sigma: 0.2, view: 'price' }, note: 'With little time left the option deflates toward its bare payoff. That decay is theta.' },
    { label: 'Show me gamma', set: { view: 'gamma', sigma: 0.2 }, note: 'Gamma piles into a ridge at the $100 strike as expiry nears. That ridge is where option risk lives.' },
  ],
  init(g) {
    const surf = makeSurface(g), A = surf.field(), B = surf.field(), mk = makeMarker(g), K = 100, S = (u: number) => 50 + 100 * u, T = (v: number) => 0.05 + 1.95 * v;
    const ax = axes(g, { x: { name: 'Stock price', lo: '$50', hi: '$150' }, z: { name: 'Time left', lo: 'expiry', hi: '2 years' }, y: 'Option price', zSide: -1 });
    const strike = fatLine(g, 2, 0xffffff, 1.5, 1); strike.set(0, 0, 0.004, -1); strike.set(1, 0, 0.004, 1); strike.commit(); strike.line.material.opacity = 0.5;
    label(g, 'strike $100', [0, 0.06, -1.14], { size: 0.085 });
    let cur: keyof typeof NAMES = 'price', prev: keyof typeof NAMES = 'price', mix = 1;
    return (p, t, rv, dt) => {
      if (p.view !== cur) { prev = cur; cur = p.view; mix = 0; } // cross-fade between views instead of snapping
      mix = Math.min(1, mix + dt / 0.8); const w = ease(mix);
      A.fill((u, v) => blackScholes(S(u), K, p.r, p.sigma, T(v))[cur]); if (w < 1) B.fill((u, v) => blackScholes(S(u), K, p.r, p.sigma, T(v))[prev]);
      const hOf = (k: number) => w < 1 ? lerp(B.norm(k), A.norm(k), w) : A.norm(k);
      surf.draw(hOf, (k, h, c) => ramp(c, 0.08 + h * 0.92), rv);
      const here = blackScholes(p.S, K, p.r, p.sigma, clamp(p.T, 0.05, 2))[cur], x = (p.S - 50) / 50 - 1, z = (p.T - 0.05) / 1.95 * 2 - 1;
      mk.set(x, surf.yAt(x, z, clamp((here - A.mn) / ((A.mx - A.mn) || 1))) + 0.03, z, t); ax.y!.setText(NAMES[cur]);
    };
  },
  read(p) {
    const h = blackScholes(p.S, 100, p.r, p.sigma, p.T);
    return {
      hero: { v: usd(h.price), k: 'price of the call option at the glowing dot' },
      rows: [
        { k: 'Delta · move per $1 in the stock', v: num(h.delta, 3) }, { k: 'Gamma · how fast delta changes', v: num(h.gamma, 4) },
        { k: 'Vega · per 1.00 of volatility', v: num(h.vega) }, { k: 'Theta · lost per year of waiting', v: num(h.theta), tone: 'bad' },
      ],
      code: `qm.black_scholes_call(S=${num(p.S, 0)}, K=100, r=${num(p.r, 3)},\n    sigma=${num(p.sigma)}, T=${num(p.T)})   # ${num(h.price)}`,
    };
  },
});
