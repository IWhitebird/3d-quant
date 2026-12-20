import { label, thin, fatLine, makeRibbon } from '../../kit';
import { clamp, ease, rng, pct, num } from '../../math';
import { halfLife } from '../../qtmath/level05_time_series';
import { correlation } from '../../qtmath/level02_statistics';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const ND = 160, T0 = 40, G = rng(77), EB = Float64Array.from({ length: ND }, G), ES = Float64Array.from({ length: ND }, G);
const LB = (() => { const b = [0]; for (let i = 1; i <= ND; i++) b.push(b[i - 1] + 0.012 * EB[i - 1]); return b; })(); // log price of stock B: a random walk
const B0 = Math.min(...LB), B1 = Math.max(...LB);
function pair(p: { lam: number; noise: number; shock: number }) { // the gap between the stocks: each day a share lam of it closes, noise is added, and on day T0 a shock hits
  const s = [0]; for (let i = 1; i <= ND; i++) s.push((1 - p.lam) * s[i - 1] + p.noise * ES[i - 1] + (i === T0 ? p.shock : 0));
  const la = LB.map((b, i) => b + s[i]), da = [], db = [];
  for (let i = 1; i <= ND; i++) if (i !== T0) { da.push(la[i] - la[i - 1]); db.push(LB[i] - LB[i - 1]); }
  return { s, la, corr: correlation(da, db), hl: p.lam > 0.0025 ? halfLife(-p.lam) : Infinity };
}
const days = (v: number) => Number.isFinite(v) ? num(v, 1) + ' days' : 'never';

export default defineScene({
  id: 'cointegration', ref: '5.4', nav: 'Cointegration', cam: [2.3, 2.0, 4.0],
  title: 'Tied together: how fast does the gap close?',
  tex: String.raw`s_t=\ln A_t-\beta\,\ln B_t\qquad t_{1/2}=-\dfrac{\ln 2}{\lambda}`,
  plain: 'Two related stocks wander, but a rubber band ties them: the <b>gap</b> between them keeps closing. On day 40 a shock pushes stock A away. The thin curve is how the gap should heal: the same share of it closes every day, so half is gone after one <b>half-life</b>. Pairs traders bet on that healing; the half-life is how long they will hold.',
  controls: [
    { key: 'lam', label: 'Share of the gap that closes each day', min: 0, max: 0.2, step: 0.005, value: 0.05, fmt: v => v < 0.0025 ? 'none' : pct(v) },
    { key: 'noise', label: 'Daily noise in the gap', min: 0, max: 0.015, step: 0.001, value: 0.005, fmt: v => pct(v) },
    { key: 'shock', label: 'Size of the shock on day 40', min: 0, max: 0.1, step: 0.005, value: 0.06, fmt: v => pct(v, 0) },
  ],
  tries: [
    { label: 'No pull at all', set: { lam: 0, noise: 0.005, shock: 0.06 }, note: 'Day to day the two stocks still move almost in step (correlation 0.92), yet nothing closes the gap: it never comes back. Correlation is not cointegration.' },
    { label: 'A fast pair (20% a day)', set: { lam: 0.2, noise: 0.005, shock: 0.06 }, note: 'Half the gap is gone in 3.5 days. This is a trade you hold for a week, not a season.' },
    { label: 'A slow pair (1% a day)', set: { lam: 0.01, noise: 0.005, shock: 0.06 }, note: 'The half-life is 69 days. The gap does close, but your money is tied up for months while it does.' },
  ],
  init(g) {
    const zB = -0.75, zF = 0.5, y0 = 0.26, KS = 6.5, X = (i: number) => -1 + 2 * i / ND, Yp = (v: number) => clamp(0.22 + 0.75 * (v - B0 + 0.02) / (B1 - B0 + 0.12), 0.04, 1.1), Ys = (v: number) => clamp(y0 + KS * v, 0.02, 1.02);
    const lineA = fatLine(g, ND + 1, 0xffffff, 2.5, 1.15), lineB = fatLine(g, ND + 1, T.line, 1.5, 0.8), tie = makeRibbon(g, ND + 1, { color: T.ink, opacity: 0.3 });
    const gapLine = fatLine(g, ND + 1, 0xffffff, 2.5, 1.15), gapFill = makeRibbon(g, ND + 1, { color: T.ink, opacity: 0.14 }), heal = fatLine(g, ND + 1 - T0, T.sub, 1.5, 1), half = fatLine(g, 2, T.mark, 3, 1.1);
    thin(g, [[-1, 0, zB], [1, 0, zB]]); thin(g, [[-1, y0, zF], [1, y0, zF]], T.line, 0.5); thin(g, [[X(T0), 0, zF], [X(T0), y0, zF]], T.line, 0.3);
    label(g, 'Two related stocks', [-0.45, 1.2, zB], { color: T.ink }); label(g, 'The gap between them', [0.1, 0, zF + 0.34], { color: T.ink });
    label(g, 'no gap', [-1.2, y0, zF], { size: 0.075 }); label(g, 'day 0', [-0.95, 0, zF + 0.14], { size: 0.075 }); label(g, 'day 160', [0.92, 0, zF + 0.14], { size: 0.075 }); label(g, 'shock', [X(T0), 0, zF + 0.14], { size: 0.075 });
    const lA = label(g, 'stock A', [0, 0, 0], { color: T.ink, size: 0.085 }), lB = label(g, 'stock B', [0, 0, 0], { size: 0.085 }), lHalf = label(g, 'half gone', [0, 0, 0], { color: T.markText, size: 0.085 });
    return (p, t, rv) => {
      const m = pair(p), drawn = Math.max(2, Math.round((ND + 1) * ease(rv * 1.3))), late = ease(rv * 3 - 2);
      for (let i = 0; i <= ND; i++) { // the two prices, with the gap between them filled in
        const x = X(i), ya = Yp(m.la[i]), yb = Yp(LB[i]), ys = Ys(m.s[i]);
        lineA.set(i, x, ya, zB); lineB.set(i, x, yb, zB); tie.set(i, x, ya, zB, yb); gapLine.set(i, x, ys, zF); gapFill.set(i, x, ys, zF, y0);
      }
      [lineA, lineB, gapLine].forEach(l => l.commit(drawn)); tie.commit(drawn); gapFill.commit(drawn);
      const yA = Yp(m.la[ND]), yB = Yp(LB[ND]), d = Math.max(0.09 - Math.abs(yA - yB), 0) / 2, s = yA >= yB ? 1 : -1;
      lA.position.set(1.05 + lA.scale.x / 2, yA + s * d, zB); lB.position.set(1.05 + lB.scale.x / 2, yB - s * d, zB); lA.material.opacity = lB.material.opacity = late;
      for (let i = T0; i <= ND; i++) heal.set(i - T0, X(i), Ys(p.shock * (1 - p.lam) ** (i - T0)), zF + 0.004); // how a gap of this size should close
      heal.commit(Math.max(0, drawn - T0)); heal.line.material.opacity = 0.9;
      const th = Math.min(T0 + m.hl, ND), xh = X(th); // the half-life mark, parked at the right edge when it falls off the chart
      half.set(0, xh, y0, zF + 0.006); half.set(1, xh, Math.min(Ys(p.shock) + 0.04, 0.9), zF + 0.006); half.commit(); half.line.material.opacity = late * (p.shock > 0.004 ? 1 : 0);
      lHalf.setText(!Number.isFinite(m.hl) ? 'never closes' : T0 + m.hl > ND ? 'half gone only after ' + days(m.hl) : 'half gone after ' + days(m.hl));
      lHalf.position.set(clamp(xh + 0.04 + lHalf.scale.x / 2, -1, 1.25 - lHalf.scale.x / 2), Math.min(Ys(p.shock) + 0.09, 0.95), zF); // above the spike, clear of the gap line lHalf.material.opacity = late;
    };
  },
  read(p) {
    const m = pair(p);
    return {
      hero: { v: days(m.hl), k: 'half-life: how long until half of a gap has closed', tone: Number.isFinite(m.hl) ? '' : 'bad' },
      rows: [
        { k: 'Share of a gap closing each day', v: pct(p.lam) }, { k: 'Gap left 30 days after a shock', v: pct((1 - p.lam) ** 30, 0) },
        { k: 'How alike their daily moves are', v: num(m.corr) + ' corr.' }, { k: 'Stock A minus stock B today', v: pct(m.s[ND]) },
      ],
      code: p.lam > 0.0025 ? `# 'closes ${pct(p.lam)} a day' is lambda = ${num(-p.lam, 3)}\nqm.half_life(${num(-p.lam, 3)})   # ${num(m.hl, 2)}` : '# lambda = 0: nothing pulls the gap back,\n# so qm.half_life(0) raises an error',
    };
  },
});
