import { label, thin, fatLine, makeBars, makeRibbon } from '../../kit';
import type { Label } from '../../kit';
import { clamp, ease, rng, stdev, pct, num } from '../../math';
import { logReturns, simpleReturns, annualizeVol } from '../../qtmath/level05_time_series';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const MAXN = 60, U = (() => { const g = rng(31), u = [1, -1]; for (let i = 2; i < MAXN; i++) u.push(clamp(g() / 1.6, -1, 1)); return u; })(); // day 1 up, day 2 down by the same share, then a fixed random mix
function series(p: { n: number; swing: number }) { // the price, its two kinds of daily return, and their running sums
  const n = Math.round(p.n), P = [100]; for (let i = 0; i < n; i++) P.push(P[i] * (1 + p.swing * U[i]));
  const sr = simpleReturns(P), lr = logReturns(P), cs = [0], cl = [0];
  for (let i = 0; i < n; i++) { cs.push(cs[i] + sr[i]); cl.push(cl[i] + lr[i]); }
  return { n, P, sr, lr, cs, cl, real: P[n] / 100 - 1 };
}
const signed = (x: number, d = 1) => (x < 0 ? '−' : '+') + pct(Math.abs(x), d);

export default defineScene({
  id: 'log-returns', ref: '5.1', nav: 'Log returns', cam: [1.7, 2.9, 3.5],
  title: 'Log returns add up, simple returns do not',
  tex: String.raw`r_t=\ln\dfrac{P_t}{P_{t-1}}\qquad \sigma_{\text{yr}}=\sigma_{\text{day}}\sqrt{252}`,
  plain: 'Each row stacks one stock\'s daily returns end to end, like steps. The <b>bright line</b> is what the money really did. Stack <b>simple returns</b> (the usual +5%, −3%) and the steps drift away from it: the red gap. Stack <b>log returns</b> and every step lands exactly on it. That is why quants add logs.',
  controls: [
    { key: 'swing', label: 'Biggest daily move', min: 0.01, max: 0.5, step: 0.01, value: 0.15, fmt: v => pct(v, 0) },
    { key: 'n', label: 'Number of days', min: 2, max: MAXN, step: 1, value: 30, fmt: v => String(Math.round(v)) },
  ],
  tries: [
    { label: 'Up 50%, then down 50%', set: { swing: 0.5, n: 2 }, note: 'The simple returns add up to 0%, yet $100 became $150 and then $75: you are down 25%. The logs add up to −0.288, exactly ln(0.75).' },
    { label: 'Sixty wild days (20% moves)', set: { swing: 0.2, n: 60 }, note: 'Adding the simple returns says you lost 47%. In truth you lost 58%. The longer and wilder the path, the bigger the miss.' },
    { label: 'A calm stock (1% moves)', set: { swing: 0.01, n: 60 }, note: 'For small moves the two kinds of return are almost the same: the miss is under 0.1%. The gap only opens when moves get big.' },
  ],
  init(g) {
    const xL = -1.05, xR = 0.35, xE = xR + 0.12, xT = xE + 0.06, y0 = 0.34, lanes = [-0.5, 0.6], D = 0.3;
    const bars = lanes.map(() => makeBars(g, MAXN)), truth = lanes.map(() => fatLine(g, MAXN + 2, 0xffffff, 2.5, 1.2)), miss = fatLine(g, 2, T.mark, 4, 1.1), drift = makeRibbon(g, MAXN + 1, { color: T.mark, opacity: 0.5 });
    lanes.forEach(z => { thin(g, [[xL, y0, z], [xE, y0, z]], T.line, 0.4); label(g, '0', [xL - 0.09, y0, z], { size: 0.075 }); });
    const text = (s: string, z: number, y: number, o: { color?: string; size?: number }) => { const l = label(g, s, [0, y, z], o) as Label & { put(): void }; l.put = () => l.position.setX(xT + l.scale.x / 2); l.put(); return l; }; // a left-aligned line of text beside a row
    text('Simple returns', lanes[0], 0.7, { color: T.ink, size: 0.105 }); text('Log returns', lanes[1], 0.7, { color: T.ink, size: 0.105 });
    const lSum = text('add up to', lanes[0], 0.57, { size: 0.085 }), lReal = text('the truth is', lanes[0], 0.45, { color: T.ink, size: 0.085 }), lMiss = text('miss', lanes[0], 0.33, { color: T.markText, size: 0.085 });
    const lLog = text('add up to', lanes[1], 0.57, { size: 0.085 }), lExact = text('exactly', lanes[1], 0.45, { color: T.ink, size: 0.085 });
    return (p, t, rv) => {
      const s = series(p), n = s.n, bw = (xR - xL) / n, late = ease(rv * 3 - 2), real = s.P.map(v => v / 100 - 1); // the true total return so far, and in the log row its logarithm
      let m = 0; for (let i = 1; i <= n; i++) m = Math.max(m, Math.abs(s.cs[i]), Math.abs(s.cl[i]), Math.abs(real[i]));
      const S = 0.3 / Math.max(m, 0.02), Yv = (v: number) => y0 + S * v; // one scale for both rows, so their steps can be compared
      [[s.sr, s.cs, real], [s.lr, s.cl, s.cl]].forEach(([r, c, tr], k) => {
        for (let i = 0; i < MAXN; i++) { // each bar starts where the last one ended
          if (i < n) bars[k].set(i, xL + (i + 0.5) * bw, Yv(c[i]), lanes[k], bw * 0.84, S * r[i] * ease(rv * 2.4 - 1.2 * i / n), D, r[i] < 0 ? T.matte.grey : T.matte.bone); else bars[k].hide(i);
        }
        bars[k].commit();
        for (let i = 0; i <= MAXN + 1; i++) { const j = Math.min(i, n); truth[k].set(i, i > n ? xE : xL + j * bw, Yv(tr[j]), lanes[k] + D / 2 + 0.012); } // the true path, drawn on the front face of the steps
        truth[k].commit(Math.max(2, Math.round((n + 2) * ease(rv * 1.6 - 0.3))));
      });
      const sumS = s.cs[n], sumL = s.cl[n], off = Math.abs(sumS - s.real);
      for (let i = 0; i <= n; i++) drift.set(i, xL + i * bw, Yv(s.cs[i]), lanes[0] + D / 2 + 0.008, Yv(real[i])); // the growing gap between the stacked simple returns and the truth
      drift.commit(Math.round((n + 1) * ease(rv * 1.6 - 0.3))); drift.mesh.material.opacity = 0.5 * late;
      miss.set(0, xE, Yv(sumS), lanes[0] + D / 2 + 0.012); miss.set(1, xE, Yv(s.real), lanes[0] + D / 2 + 0.012); miss.commit(); miss.line.material.opacity = late;
      lSum.setText('add up to ' + signed(sumS)); lReal.setText('the truth is ' + signed(s.real)); lMiss.setText(off < 0.0005 ? 'no miss' : 'a miss of ' + pct(off)); lLog.setText('add up to ' + num(sumL, 3)); lExact.setText('exactly ln(' + num(s.P[n] / 100) + ')');
      [lSum, lReal, lMiss, lLog, lExact].forEach(l => { l.put(); l.material.opacity = late; });
    };
  },
  read(p) {
    const s = series(p), sumS = s.cs[s.n], sumL = s.cl[s.n], off = sumS - s.real, sd = s.n > 4 ? stdev(s.lr) : 0;
    return {
      hero: { v: signed(off), k: 'error from simply adding up the daily returns', tone: Math.abs(off) > 0.02 ? 'bad' : '' },
      rows: [
        { k: 'What really happened to $100', v: signed(s.real), tone: s.real < 0 ? 'bad' : '' }, { k: 'Simple returns, added up', v: signed(sumS) },
        { k: 'Log returns, added up', v: num(sumL, 3) }, { k: 'That log sum as a return', v: signed(Math.exp(sumL) - 1) },
        { k: 'Daily volatility, then per year', v: sd ? pct(sd) + ' → ' + pct(annualizeVol(sd), 0) : 'needs 5 days' },
      ],
      code: `r = qm.log_returns(prices)\nr.sum()                  # ${num(sumL, 4)}\nnp.exp(r.sum()) - 1      # ${num(Math.exp(sumL) - 1, 4)}${sd ? `\nqm.annualize_vol(${num(sd, 4)})   # ${num(annualizeVol(sd), 4)}` : ''}`,
    };
  },
});
