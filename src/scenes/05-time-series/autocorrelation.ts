import { label, thin, fatLine, makeBars, makePoints } from '../../kit';
import { clamp, ease, damp, rng, num } from '../../math';
import { acf } from '../../qtmath/level05_time_series';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const N = 400, LAGS = 10, E = Float64Array.from({ length: N }, rng(17));
function moves(p: { n: number; phi: number }) { // daily moves with memory: today = phi x yesterday + fresh news, rescaled so the typical size stays 1
  const n = Math.round(p.n), k = Math.sqrt(1 - p.phi * p.phi), x = new Array<number>(n); x[0] = E[0];
  for (let i = 1; i < n; i++) x[i] = p.phi * x[i - 1] + k * E[i];
  return { n, x, rho: acf(x, LAGS), band: 2 / Math.sqrt(n) };
}
const sgn = (v: number, d = 2) => (v < 0 ? '−' : '+') + num(Math.abs(v), d);

export default defineScene({
  id: 'autocorrelation', ref: '5.2', nav: 'Autocorrelation', cam: [-2.5, 2.0, 4.2],
  title: 'Does today say anything about tomorrow?',
  tex: String.raw`\rho_k=\operatorname{Corr}\!\big(r_t,\;r_{t-k}\big)`,
  plain: 'On the back wall each dot is one day: <b>yesterday\'s move</b> across, <b>today\'s move</b> up. A cloud that tilts up means moves tend to continue (momentum). One that tilts down means they tend to reverse (mean reversion). The side wall repeats the test for 2, 3, up to 10 days back. Bars that stay between the two thin lines are too small to tell from luck.',
  controls: [
    { key: 'phi', label: 'How much today repeats yesterday', min: -0.9, max: 0.9, step: 0.05, value: 0.5, fmt: v => sgn(v) },
    { key: 'n', label: 'Days of data', min: 60, max: N, step: 10, value: 250, fmt: v => String(Math.round(v)) },
  ],
  tries: [
    { label: 'Momentum (+0.6)', set: { phi: 0.6, n: 250 }, note: 'An up day tends to be followed by another. The cloud tilts up and the price runs in long swings: a strategy that follows the move fits.' },
    { label: 'Mean reversion (−0.6)', set: { phi: -0.6, n: 250 }, note: 'An up day tends to be followed by a down day. The cloud tilts down and the bars flip sign from one lag to the next: fade the move.' },
    { label: 'Pure noise, only 60 days', set: { phi: 0, n: 60 }, note: 'No memory at all, yet the bars are not zero. With 60 days anything inside ±0.26 is luck. Do not trade it.' },
  ],
  init(g) {
    const zW = -0.95, cx = -0.2, hw = 0.8, cy = 0.57, hh = 0.47, xW = 1.02, yb = 0.57, hb = 0.5, zOf = (k: number) => 0.85 - (k - 1) * 0.19; // back wall: the cloud. Side wall: one bar per lag, receding into the past
    const dots = makePoints(g, N, { size: 0.065 }), fit = fatLine(g, 2, 0xffffff, 2.5, 1.4), price = fatLine(g, N, 0xffffff, 2, 1.2), bars = makeBars(g, LAGS), h = new Float32Array(LAGS);
    const hi = fatLine(g, 2, T.line, 1.5, 1), lo = fatLine(g, 2, T.line, 1.5, 1), z1 = zOf(1) + 0.12, z2 = zOf(LAGS) - 0.12;
    thin(g, [[cx - hw, cy, zW], [cx + hw, cy, zW]], T.line, 0.5); thin(g, [[cx, cy - hh, zW], [cx, cy + hh, zW]], T.line, 0.5); thin(g, [[xW, yb, z1], [xW, yb, z2]], T.line, 0.6);
    label(g, "yesterday's move", [cx + hw - 0.22, cy - 0.07, zW], { size: 0.08 }); label(g, "today's move", [cx + 0.23, cy + hh + 0.04, zW], { size: 0.08 });
    label(g, 'How long the memory lasts', [xW, 1.22, -0.1], { color: T.ink }); label(g, '1 day back', [xW, 0.08, z1 + 0.1], { size: 0.08 }); label(g, '10 days back', [xW, 0.08, z2 - 0.05], { size: 0.08 });
    label(g, 'The price these moves make', [cx, 0, 0.95], { color: T.ink });
    const lLuck = label(g, 'luck', [0, 0, 0], { size: 0.075 });
    return (p, t, rv, dt) => {
      const m = moves(p), n = m.n, r1 = m.rho[1], late = ease(rv * 3 - 2);
      for (let i = 1; i < N; i++) { // the cloud: days that continued yesterday's move bright, days that reversed it dim
        const a = i < n ? m.x[i - 1] : 0, b = i < n ? m.x[i] : 0;
        dots.set(i - 1, cx + clamp(a / 2.9, -1, 1) * hw, cy + clamp(b / 2.9, -1, 1) * hh, zW, a * b >= 0 ? T.flat.bone : T.flat.grey);
      }
      dots.commit((n - 1) * ease(rv * 1.5));
      fit.set(0, cx - hw, cy - clamp(r1, -1, 1) * hh, zW + 0.004); fit.set(1, cx + hw, cy + clamp(r1, -1, 1) * hh, zW + 0.004); fit.commit(); fit.line.material.opacity = late; // the cloud's tilt is the lag-1 autocorrelation
      let c = 0, mn = 0, mx = 0; const P = new Float32Array(n); for (let i = 0; i < n; i++) { c += m.x[i]; P[i] = c; mn = Math.min(mn, c); mx = Math.max(mx, c); }
      for (let i = 0; i < N; i++) { const j = Math.min(i, n - 1); price.set(i, cx - hw + 2 * hw * j / (n - 1), 0.03 + 0.3 * (P[j] - mn) / (mx - mn || 1), 0.6); }
      price.commit(Math.max(2, Math.round(n * ease(rv * 1.4))));
      for (let k = 1; k <= LAGS; k++) { // one bar per lag; the ones inside the band are no better than luck
        h[k - 1] = damp(h[k - 1], m.rho[k] * hb * ease(rv * 2.6 - 0.9 - k * 0.08), 10, dt);
        bars.set(k - 1, xW, yb, zOf(k), 0.05, h[k - 1], 0.13, Math.abs(m.rho[k]) > m.band ? T.matte.bone : T.matte.grey);
      }
      bars.commit();
      [hi, lo].forEach((l, s) => { const y = yb + (s ? -1 : 1) * m.band * hb; l.set(0, xW, y, z1); l.set(1, xW, y, z2); l.commit(); l.line.material.opacity = 0.8 * late; });
      lLuck.setText('luck: within ±' + num(m.band)); lLuck.position.set(xW, yb - m.band * hb - 0.07, z2 + 0.25); lLuck.material.opacity = late;
    };
  },
  read(p) {
    const m = moves(p), r1 = m.rho[1], real = m.rho.slice(1).filter(v => Math.abs(v) > m.band).length;
    return {
      hero: { v: sgn(r1), k: 'lag-1 autocorrelation: how much of yesterday shows up in today' },
      rows: [
        { k: 'What that favours', v: r1 > m.band ? 'follow the move' : r1 < -m.band ? 'fade the move' : 'nothing' },
        { k: 'Two days back (lag 2)', v: sgn(m.rho[2]) }, { k: 'Too small to trust: within', v: '±' + num(m.band) }, { k: 'Lags that beat luck', v: real + ' of 10' },
      ],
      code: `ts = qm.time_series\nts.autocorrelation(x, 1)   # ${num(r1, 3)}\nts.acf(x, 10)[2]           # ${num(m.rho[2], 3)}`,
    };
  },
});
