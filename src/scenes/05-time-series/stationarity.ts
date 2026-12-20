import { label, thin, fatLine, makeBars, makeRibbon, makeThreads } from '../../kit';
import { clamp, ease, damp, rng, pct, num } from '../../math';
import { adfStatistic, meanReversionSpeed, ADF_CRIT } from '../../qtmath/level05_time_series';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const NP = 60, NS = 400, CRIT = ADF_CRIT['5%'], G = rng(45), E = Array.from({ length: NP }, () => Float64Array.from({ length: NS }, G));
function walk(i: number, pull: number, out: Float64Array) { // one series: each day it keeps (1 - pull) of yesterday's distance from the average, plus fresh noise
  let y = 0; out[0] = 0; for (let k = 1; k <= NS; k++) { y = (1 - pull) * y + E[i][k - 1]; out[k] = y; } return out;
}
const spreadAt = (t: number, pull: number) => pull < 1e-6 ? Math.sqrt(t) : Math.sqrt((1 - (1 - pull) ** (2 * t)) / (1 - (1 - pull) ** 2)); // standard deviation after t days
function test(p: { n: number; pull: number }) { const n = Math.round(p.n), y = Array.from(walk(0, p.pull, new Float64Array(NS + 1)).subarray(0, n + 1)), stat = adfStatistic(y, 0); return { n, y, stat, ok: stat < CRIT }; }
const neg = (v: number, d = 2) => (v < 0 ? '−' : '') + num(Math.abs(v), d);

export default defineScene({
  id: 'stationarity', ref: '5.3', nav: 'Stationarity', cam: [2.6, 2.0, 4.5],
  title: 'Prices wander off, spreads come home',
  tex: String.raw`\Delta y_t=\alpha+\gamma\,y_{t-1}+\varepsilon_t\qquad \text{stationary if }\gamma<0`,
  plain: 'Sixty series start together. With <b>no pull</b> each is a random walk, like a price: the bundle fans out and nothing brings it back. Add a pull and they stay on a leash, like the gap between two related stocks. The ADF test asks of the <b>bright path</b>: when it is high, does it tend to fall? The column is the evidence, and it has to clear the red line.',
  controls: [
    { key: 'pull', label: 'Pull back to the average, per day', min: 0, max: 0.3, step: 0.005, value: 0, fmt: v => v < 0.0025 ? 'none' : pct(v) },
    { key: 'n', label: 'Days of data', min: 50, max: NS, step: 10, value: NS, fmt: v => String(Math.round(v)) },
  ],
  tries: [
    { label: 'Add a gentle pull (5% a day)', set: { pull: 0.05, n: 400 }, note: 'The fan collapses into a band. The statistic drops to −3.63, under the −2.86 line: this series keeps coming home, so its swings can be traded.' },
    { label: 'Same pull, only 100 days', set: { pull: 0.05, n: 100 }, note: 'The pull is still there, but the statistic is only −1.62. A hundred days are too few to tell a leash from a wander.' },
    { label: 'A strong pull (25% a day)', set: { pull: 0.25, n: 400 }, note: 'A tight leash: the statistic is −8.11, far under the line. Nobody would mistake this for a price.' },
  ],
  init(g) {
    const zF = 0.35, zB = -0.9, S = 0.46 / 40, Y = (v: number) => clamp(0.5 + v * S, 0.02, 1.03), X = (k: number) => -1.2 + 1.9 * k / NS, xm = 1.02, top = 9, hm = 0.9;
    const th = makeThreads(g, NP - 1, NS, { opacity: 0.55 }), bright = fatLine(g, NS + 1, 0xffffff, 2.5, 1.4), band = makeRibbon(g, 81, { color: T.ink, opacity: 0.07 });
    const up = fatLine(g, 81, T.line, 1.5, 1), dn = fatLine(g, 81, T.line, 1.5, 1), buf = new Float64Array(NS + 1);
    for (let i = 0; i < NP - 1; i++) th.tint(i, T.threads.up, 0.5);
    thin(g, [[-1.2, 0.5, zF], [0.7, 0.5, zF]], T.line, 0.45); thin(g, [[-1.2, 0, zF], [0.7, 0, zF]]); thin(g, [[-1.2, 0, zF], [-1.2, 1.03, zF]]);
    label(g, 'Time', [-0.25, 0, zF + 0.32], { color: T.ink }); label(g, 'day 0', [-1.12, 0, zF + 0.14], { size: 0.08 }); label(g, 'day 400', [0.6, 0, zF + 0.14], { size: 0.08 }); label(g, 'the average', [-1.45, 0.5, zF], { size: 0.08 });
    const lBand = label(g, 'where 95% of paths should be', [-0.1, 1.12, zB], { size: 0.08 });
    const meter = makeBars(g, 1); let hNow = 0; // the evidence: how far below zero the ADF statistic sits
    const bar = fatLine(g, 2, T.mark, 2.5, 1.1); bar.set(0, xm - 0.17, hm * -CRIT / top, zF + 0.11); bar.set(1, xm + 0.17, hm * -CRIT / top, zF + 0.11); bar.commit();
    label(g, 'clear −2.86', [xm, hm * -CRIT / top + 0.06, zF + 0.5], { color: T.markText, size: 0.075 }); label(g, 'Evidence', [xm, 0, zF + 0.34], { color: T.ink, size: 0.09 });
    const lStat = label(g, '0', [0, 0, 0], { color: T.ink, size: 0.095 });
    return (p, t, rv, dt) => {
      const n = Math.round(p.n), steps = n * ease(rv * 1.3), late = ease(rv * 3 - 2);
      for (let i = 1; i < NP; i++) { walk(i, p.pull, buf); const z = zB + 0.05 + (zF - 0.1 - zB) * (i - 1) / (NP - 2); for (let k = 0; k <= NS; k++) th.set(i - 1, k, X(k), Y(buf[k]), z); }
      th.commit(steps);
      walk(0, p.pull, buf); for (let k = 0; k <= NS; k++) { const j = Math.min(k, n); bright.set(k, X(j), Y(buf[j]), zF); }
      bright.commit(Math.max(2, Math.round(steps) + 1));
      for (let i = 0; i <= 80; i++) { // the 95% band: a widening horn without a pull, a level corridor with one
        const k = n * i / 80, w = 2 * spreadAt(k, p.pull), x = X(k);
        band.set(i, x, Y(w), zB, Y(-w)); up.set(i, x, Y(w), zF); dn.set(i, x, Y(-w), zF);
      }
      band.commit(); band.mesh.material.opacity = 0.07 * late; [up, dn].forEach(l => { l.commit(Math.max(2, Math.round(81 * ease(rv * 1.3)))); l.line.material.opacity = 0.8; });
      lBand.material.opacity = late;
      const s = adfStatistic(Array.from(buf.subarray(0, n + 1)), 0);
      hNow = damp(hNow, hm * clamp(-s, 0, top) / top * late, 8, dt);
      meter.set(0, xm, 0, zF, 0.2, hNow, 0.2, s < CRIT ? T.matte.bone : T.matte.grey); meter.commit();
      lStat.setText(neg(s)); lStat.position.set(xm, hNow + 0.09, zF); lStat.material.opacity = late;
    };
  },
  read(p) {
    const r = test(p), g = meanReversionSpeed(r.y);
    return {
      hero: { v: neg(r.stat), k: r.ok ? 'ADF statistic: under −2.86, so the bright path keeps coming home' : 'ADF statistic: not under −2.86, so it may wander off for good', tone: r.ok ? '' : 'warn' },
      rows: [
        { k: 'Verdict', v: r.ok ? 'stationary' : 'not proven', tone: r.ok ? 'good' : 'warn' }, { k: 'It has to get under', v: neg(CRIT) },
        { k: 'Pull the test measured, per day', v: pct(Math.max(0, -g)) }, { k: '95% of paths end within', v: '±' + num(2 * spreadAt(r.n, p.pull), 1) },
      ],
      code: `ts = qm.time_series\nts.adf_statistic(y)      # ${num(r.stat, 2)}\nts.adf_test(y)["stationary_5pct"]\n# ${r.ok ? 'True' : 'False'}`,
    };
  },
});
