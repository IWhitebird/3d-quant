import { axes, label, fatLine, makePlane, makeRibbon, makeThreads } from '../../kit';
import { clamp, ease, damp, normCdf, rng, pct, num } from '../../math';
import { annualizeSharpe } from '../../qtmath/level08_portfolio_risk';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const NP = 70, NS = 100, YEARS = 5, G = rng(33), W: Float32Array[] = []; // luck: the same seventy random walks, whatever the sliders say
for (let i = 0; i < NP; i++) { const w = new Float32Array(NS + 1); for (let k = 1; k <= NS; k++) w[k] = w[k - 1] + G() * Math.sqrt(YEARS / NS); W.push(w); }
const years = (v: number) => v < 0.1 ? 'under 0.1' : v > 99 ? '99+' : num(v, 1);

export default defineScene({
  id: 'sharpe', ref: '8.3', nav: 'Sharpe ratio', cam: [1.3, 1.5, 5.0],
  title: 'Sharpe: how fast skill pulls away from luck',
  tex: String.raw`\mathrm{SR}=\dfrac{R-r_f}{\sigma}\qquad \mathrm{SR}_{\text{year}}=\mathrm{SR}_{\text{day}}\sqrt{252}`,
  plain: 'Seventy possible five-year runs of one strategy. All share one edge, so the <b>average path</b> climbs steadily, while luck spreads them into a cone that widens ever more slowly. A higher Sharpe ratio brings even an unlucky run back above zero sooner. Red is time <b>under water</b>.',
  controls: [
    { key: 'mu', label: 'Return per year, above the safe rate', min: 0, max: 0.3, step: 0.001, value: 0.1, fmt: v => pct(v) },
    { key: 'sigma', label: 'Volatility per year', min: 0.02, max: 0.4, step: 0.01, value: 0.2, fmt: v => pct(v, 0) },
  ],
  tries: [
    { label: 'Same return, half the volatility', set: { mu: 0.1, sigma: 0.1 }, note: 'Sharpe doubles to 1.00. The cone is half as wide, so an unlucky run is back above zero after 1 year instead of 4.' },
    { label: 'A daily Sharpe of 0.10', set: { mu: 0.159, sigma: 0.1 }, note: 'Just 0.10 a day is 1.59 a year, because the edge adds up with time while luck only grows with its square root.' },
    { label: 'Wild: 40% volatility', set: { mu: 0.1, sigma: 0.4 }, note: 'Sharpe 0.25. Four years in ten lose money, and an unlucky run can stay under water for 16 years.' },
  ],
  init(g) {
    const th = makeThreads(g, NP, NS, { opacity: 0.75 }), col = th.lines.geometry.attributes.color.array, ZF = 0.93, v = new Float32Array(NS + 1);
    const hi = makeRibbon(g, NS + 1, { color: T.ink, opacity: 0.07 }), lo = makeRibbon(g, NS + 1, { color: T.ink, opacity: 0.07 });
    const avg = fatLine(g, NS + 1, 0xffffff, 3.5, 1.5), eHi = fatLine(g, NS + 1, T.line, 1.6, 1.2), eLo = fatLine(g, NS + 1, T.line, 1.6, 1.2);
    const zero = makePlane(g, { opacity: 0.06 }), cross = fatLine(g, 2, T.line, 1.5, 1.1);
    axes(g, { x: { name: 'Time', lo: 'start', hi: '5 years' }, y: 'Profit so far' });
    const lAvg = label(g, 'average path', [0, 0, 0], { color: '#ffffff', size: 0.085 }), lHi = label(g, 'lucky run', [0, 0, 0], { color: T.ink, size: 0.075 }), lLo = label(g, 'unlucky run', [0, 0, 0], { color: T.ink, size: 0.075 });
    const l0 = label(g, 'break-even', [0, 0, 0], { size: 0.075 }), lX = label(g, 'back above zero', [0, 0, 0], { color: T.ink, size: 0.08 });
    let top = 1.5, bot = -0.5;
    return (p, t, rv, dt) => {
      const K = 2.3, sT = Math.sqrt(YEARS), tMin = p.mu > 1e-9 ? (K * p.sigma / (2 * p.mu)) ** 2 : Infinity; // the axis stretches to hold the cone, down to its deepest dip
      top = damp(top, p.mu * YEARS + K * p.sigma * sT, 6, dt); bot = damp(bot, Math.min(-0.04, tMin < YEARS ? -((K * p.sigma) ** 2) / (4 * p.mu) : p.mu * YEARS - K * p.sigma * sT), 6, dt);
      const Y = (x: number) => clamp(0.03 + 0.97 * (x - bot) / (top - bot), 0, 1.08), X = (k: number) => -1 + 2 * k / NS, drawn = Math.round(NS * ease(rv * 1.3)), late = ease(rv * 3 - 2);
      for (let i = 0; i < NP; i++) { // one run: the shared edge plus its own luck. Stretches below zero are drawn in red.
        const z = -0.85 + 1.7 * i / (NP - 1), w = W[i];
        for (let k = 0; k <= NS; k++) { v[k] = p.mu * YEARS * k / NS + p.sigma * w[k]; th.set(i, k, X(k), Y(v[k]), z); }
        for (let k = 0; k < NS; k++) { const o = (k * NP + i) * 6, c = v[k] + v[k + 1] < 0 ? T.threads.dn : T.threads.up, f = 0.4 + 0.6 * k / NS; col[o] = col[o + 3] = c.r * f; col[o + 1] = col[o + 4] = c.g * f; col[o + 2] = col[o + 5] = c.b * f; }
      }
      th.commit(drawn);
      for (let k = 0; k <= NS; k++) { // the average, and the cone one standard deviation of luck either side of it
        const tt = YEARS * k / NS, m = p.mu * tt, s = p.sigma * Math.sqrt(tt), x = X(k);
        avg.set(k, x, Y(m), ZF); eHi.set(k, x, Y(m + s), ZF); eLo.set(k, x, Y(m - s), ZF); hi.span(k, x, Y(m + s), -0.9, x, Y(m + s), ZF); lo.span(k, x, Y(m - s), -0.9, x, Y(m - s), ZF);
      }
      avg.commit(drawn + 1); eHi.commit(drawn + 1); eLo.commit(drawn + 1); hi.commit(drawn + 1); lo.commit(drawn + 1);
      const y0 = Y(0), m5 = p.mu * YEARS, s5 = p.sigma * sT, tX = p.mu > 1e-9 ? (p.sigma / p.mu) ** 2 : Infinity, xX = -1 + 2 * tX / YEARS, on = tX <= YEARS ? late : 0;
      zero.position.y = y0; l0.position.set(-0.55, y0 - 0.075, ZF + 0.02); l0.material.opacity = late - on; // shown only while the crossing label is not
      const gap = Math.max(0.085 - (Y(m5 + s5) - Y(m5)), 0); // keep the three end labels apart when the cone is thin
      lAvg.setText('average path +' + pct(m5, 0)); lAvg.position.set(1.1 + lAvg.scale.x / 2, Y(m5), ZF); lHi.position.set(1.24 + lHi.scale.x / 2, Y(m5 + s5) + gap, ZF); lLo.position.set(1.24 + lLo.scale.x / 2, Y(m5 - s5) - gap, ZF);
      lAvg.material.opacity = lHi.material.opacity = lLo.material.opacity = late;
      cross.set(0, Math.min(xX, 1), y0 + 0.004, -0.9); cross.set(1, Math.min(xX, 1), y0 + 0.004, ZF); cross.commit(); cross.line.material.opacity = on;
      lX.setText('back above zero after ' + years(tX) + (Math.abs(tX - 1) < 0.05 ? ' year' : ' years')); lX.position.set(clamp(xX, -0.55, 0.6), y0 - 0.075, ZF + 0.02); lX.material.opacity = on;
    };
  },
  read(p) {
    const sr = p.mu / p.sigma, daily = sr / Math.sqrt(252), annual = annualizeSharpe(daily), tX = sr > 1e-9 ? 1 / sr ** 2 : Infinity;
    let under = 0; for (let i = 0; i < NP; i++) if (p.mu * YEARS + p.sigma * W[i][NS] < 0) under++;
    return {
      hero: { v: num(annual), k: 'Sharpe ratio: return per unit of risk, per year', tone: annual < 0.3 ? 'bad' : annual < 0.5 ? 'warn' : '' },
      rows: [
        { k: 'The same, measured per day', v: num(daily, 3) }, { k: 'Chance of a losing year', v: pct(normCdf(-sr)), tone: normCdf(-sr) > 0.3 ? 'bad' : '' },
        { k: 'Years for an unlucky run to get back above zero', v: years(tX), tone: tX > YEARS ? 'bad' : '' }, { k: 'Runs still under water at year 5', v: `${under} of ${NP}`, tone: under > NP / 5 ? 'bad' : '' },
      ],
      code: `# Sharpe of the daily returns: ${num(daily, 4)}\nqm.annualize_sharpe(\n    sr_period=${num(daily, 4)})   # ${num(annual)}\n# straight from a return series:\n# qm.sharpe_ratio(daily_returns)`,
    };
  },
});
