import { axes, label, thin, fatLine, makeThreads, makeRibbon, makePlane } from '../../kit';
import { clamp, ease, rng, num, usd } from '../../math';
import { standardError, requiredSampleSize } from '../../qtmath/level02_statistics';
import { T } from '../../theme';
import { defineScene } from '../../scene';

// 60 track records of the same strategy: running sums of trade-by-trade luck, fixed so the picture is the same on every visit
const NP = 60, NMAX = 1600, NS = 100, G = rng(33), LUCK: Float64Array[] = [];
for (let i = 0; i < NP; i++) { const c = new Float64Array(NMAX + 1); for (let k = 1; k <= NMAX; k++) c[k] = c[k - 1] + G(); LUCK.push(c); }
const avg = (p: { mu: number; sigma: number }, i: number, m: number) => p.mu + p.sigma * LUCK[i][m] / m; // average profit per trade of record i after m trades
const count = (n: number) => Math.round(n).toLocaleString('en-US');
function losing(p: { n: number; mu: number; sigma: number }) { const n = Math.round(p.n); let c = 0; for (let i = 0; i < NP; i++) if (avg(p, i, n) < 0) c++; return c; }

export default defineScene({
  id: 'standard-error', ref: '2.1', nav: 'Standard error', cam: [3.3, 2.1, 4.0],
  title: 'More data narrows the average, slowly',
  tex: String.raw`\mathrm{SE}=\dfrac{\sigma}{\sqrt{n}}`,
  plain: 'Each thread is one possible track record of the <b>same strategy</b>: its average profit per trade so far. All share one true edge (the white line), yet luck throws them far apart early on. The pale funnel holds 95% of them: two <b>standard errors</b> either side of the truth. To halve it you need four times the trades.',
  controls: [
    { key: 'mu', label: 'True edge per trade', min: 0, max: 30, step: 1, value: 10, fmt: v => usd(v, 0) },
    { key: 'sigma', label: 'Noise per trade (σ)', min: 100, max: 400, step: 10, value: 200, fmt: v => usd(v, 0) },
    { key: 'n', label: 'Number of trades (n)', min: 25, max: 1600, step: 25, value: 400, fmt: count },
  ],
  tries: [
    { label: 'Four times the trades (1,600)', set: { mu: 10, sigma: 200, n: 1600 }, note: 'Four times the data, and the funnel is only half as wide: $5 instead of $10. Now the $10 edge stands two errors clear of zero, and just 1 track record in 60 is still losing.' },
    { label: 'A noisier strategy ($400)', set: { mu: 10, sigma: 400, n: 400 }, note: 'Twice the noise, twice the error: $20. The same $10 edge is buried, and 18 of the 60 track records end below zero.' },
    { label: 'No edge at all', set: { mu: 0, sigma: 200, n: 400 }, note: 'With zero edge, 33 of the 60 track records still finish in profit, some by a wide margin. That is what luck looks like.' },
  ],
  init(g) {
    const Y0 = 0.3, threads = makeThreads(g, NP, NS), up = makeRibbon(g, NS + 1, { opacity: 0.1 }), dn = makeRibbon(g, NS + 1, { opacity: 0.1 });
    const hi = fatLine(g, NS + 1, 0xffffff, 2, 1.3), lo = fatLine(g, NS + 1, 0xffffff, 2, 1.3), edge = fatLine(g, 2, 0xffffff, 3, 1.5), err = fatLine(g, 2, T.mark, 3.5, 1.1);
    const zero = makePlane(g, { opacity: 0.05 }); zero.position.y = Y0; thin(g, [[-1, Y0, 1], [1, Y0, 1]], T.line, 0.6);
    const ax = axes(g, { x: { name: 'Trades so far', lo: '1', hi: '400' }, y: 'Average profit per trade' });
    label(g, '$0', [-1.16, Y0 - 0.035, 1], { size: 0.085 });
    const lEdge = label(g, '$10', [-1.16, 0, 1], { size: 0.085, color: T.ink });
    const lErr = label(g, '$10 ± $20', [0, 0, 1], { color: T.markText, size: 0.09 }), lFun = label(g, '95% of track records stay inside', [0, 0, -0.95], { size: 0.09, color: T.ink });
    return (p, t, rv) => {
      const n = Math.round(p.n), Y = (v: number) => clamp(Y0 + 2 * v / p.sigma, 0, 1.08), drawn = Math.round(clamp(rv * 1.3) * NS), late = ease(rv * 3 - 2);
      for (let i = 0; i < NP; i++) {
        const z = -0.9 + 1.8 * i / (NP - 1);
        for (let k = 0; k <= NS; k++) { const m = Math.max(1, Math.round(1 + (n - 1) * k / NS)); threads.set(i, k, -1 + 2 * k / NS, Y(avg(p, i, m)), z); }
        threads.tint(i, avg(p, i, n) < 0 ? T.threads.dn : T.threads.up);
      }
      threads.commit(drawn);
      for (let k = 0; k <= NS; k++) { // the funnel: two standard errors either side of the true edge
        const x = -1 + 2 * k / NS, w = 2 * standardError(p.sigma, 1 + (n - 1) * k / NS), a = Y(p.mu + w), b = Y(p.mu - w);
        up.span(k, x, a, -0.95, x, a, 0.95); dn.span(k, x, b, -0.95, x, b, 0.95); hi.set(k, x, a, 1); lo.set(k, x, b, 1);
      }
      up.commit(drawn + 1); dn.commit(drawn + 1); hi.commit(drawn + 1); lo.commit(drawn + 1);
      const yE = Y(p.mu), se2 = 2 * standardError(p.sigma, n);
      edge.set(0, -1, yE, 1); edge.set(1, 1, yE, 1); edge.commit(); err.set(0, 1.03, Y(p.mu - se2), 1); err.set(1, 1.03, Y(p.mu + se2), 1); err.commit();
      lEdge.setText(usd(p.mu, 0)); lEdge.position.y = yE + 0.035; lEdge.material.opacity = p.mu < 1.5 ? 0 : 1;
      lErr.setText(usd(p.mu, 0) + ' ± ' + usd(se2, 0)); lErr.position.set(1.07 + lErr.scale.x / 2, yE, 1);
      lFun.position.set(0.3, Y(p.mu + 2 * standardError(p.sigma, 1 + (n - 1) * 0.65)) + 0.12, -0.95);
      err.line.material.opacity = lErr.material.opacity = lFun.material.opacity = late; ax.xHi!.setText(count(n));
    };
  },
  read(p) {
    const n = Math.round(p.n), se = standardError(p.sigma, n), t = p.mu / se, lose = losing(p);
    return {
      hero: { v: usd(se), k: `standard error: how far the average of ${count(n)} trades typically lands from the truth` },
      rows: [
        { k: 'True edge ÷ standard error', v: num(t), tone: t >= 2 ? 'good' : 'warn' },
        { k: 'Is the edge clearly above zero?', v: t >= 2 ? 'yes' : 'not yet', tone: t >= 2 ? 'good' : 'warn' },
        { k: 'Track records ending below zero', v: `${lose} of ${NP}`, sw: T.mark, tone: lose ? 'bad' : '' },
        { k: 'Trades needed to halve the error', v: count(requiredSampleSize(p.sigma, se / 2)) },
      ],
      code: `st = qm.statistics\nst.standard_error(sigma=${num(p.sigma, 0)}, n=${n})   # ${num(se)}\nst.required_sample_size(\n    sigma=${num(p.sigma, 0)}, target_se=${num(se / 2)})   # ${Math.round(requiredSampleSize(p.sigma, se / 2))}`,
    };
  },
});
