import { label, thin, fatLine, makeBars, makeRibbon } from '../../kit';
import { clamp, ease, damp, rng, uniform, pct, num, usd } from '../../math';
import { parametricVar, parametricEs, maxDrawdown } from '../../qtmath/level08_portfolio_risk';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const V = 1e6, DAYS = 250, SPAN = 80e3, G = rng(11), U = uniform(5);
const shock = Float64Array.from({ length: DAYS }, G), storm = Array.from({ length: DAYS }, () => U() < 0.04);
const kUsd = (v: number) => '$' + (v / 1000).toFixed(1) + 'k';
function year(p: { tails: number; vol: number }) { // one simulated year of daily returns: ordinary days, plus a few storm days when the tails are fat. Volatility stays the same.
  const m = 1 + 3 * p.tails, c = Math.sqrt((1 - 0.04 * m * m) / 0.96), r = new Float64Array(DAYS), eq = new Float64Array(DAYS + 1); eq[0] = V;
  for (let i = 0; i < DAYS; i++) { r[i] = Math.max(-0.95, p.vol * (storm[i] ? m : c) * shock[i]); eq[i + 1] = eq[i] * (1 + r[i]); }
  return { r, eq };
}

export default defineScene({
  id: 'var', ref: '8.5', nav: 'VaR and drawdown', cam: [1.5, 2.3, 4.9],
  title: 'How much can you lose on a bad day?',
  tex: String.raw`\mathrm{VaR}_{95}=1.645\,\sigma V\qquad \mathrm{ES}_{95}=\dfrac{\varphi(1.645)}{0.05}\,\sigma V`,
  plain: 'The front row is one year of daily profit and loss on a <b>$1,000,000</b> book. <b>VaR</b> is the loss you should cross on only 1 day in 20. <b>ES</b> is the average loss on the days you do cross it. Behind it, the same year as an account balance, with its <b>deepest fall</b> from a peak in red.',
  controls: [
    { key: 'vol', label: 'Daily volatility', min: 0.005, max: 0.05, step: 0.001, value: 0.02, fmt: v => pct(v) },
    { key: 'conf', label: 'Confidence level', min: 0.9, max: 0.995, step: 0.005, value: 0.95, fmt: v => pct(v) },
    { key: 'tails', label: 'Fat tails (storm days)', min: 0, max: 1, step: 0.05, value: 0, fmt: v => v < 0.03 ? 'none' : pct(v, 0) },
  ],
  tries: [
    { label: 'Ask for 99% confidence', set: { vol: 0.02, conf: 0.99, tails: 0 }, note: 'The line moves out to $46.5k and you should cross it on 1 day in 100. VaR says where the line is, never how bad it gets beyond it. ES answers that.' },
    { label: 'Give the market fat tails', set: { vol: 0.02, conf: 0.95, tails: 1 }, note: 'Same volatility, same VaR on paper. But real markets have storm days: fewer losses cross the line, and the ones that do go much further. VaR alone is not enough.' },
    { label: 'A calm book (0.5% a day)', set: { vol: 0.005, conf: 0.95, tails: 0 }, note: 'A quarter of the volatility, a quarter of the VaR. That is why risk limits are set on position size.' },
  ],
  init(g) {
    const zf = 0.45, zc = zf + 0.09, zb = -0.85, B = 48, bw = 2 / B, bars = makeBars(g, B), h = new Float32Array(B), bell = (x: number) => 0.6 * Math.exp(-0.5 * x * x);
    const curve = fatLine(g, 97, 0xffffff, 2.5, 1.4), tail = makeRibbon(g, 40, { color: T.mark, opacity: 0.4 });
    const lineV = fatLine(g, 2, T.mark, 2.5, 1.1), lineE = fatLine(g, 2, T.mark, 1.5, 1.1);
    const lV = label(g, 'VaR', [0, 0, 0], { color: T.markText, size: 0.085 }), lE = label(g, 'ES', [0, 0, 0], { color: T.markText, size: 0.075 });
    thin(g, [[-1, 0, zc], [1, 0, zc]]); label(g, "One day's profit or loss", [0, 0, zf + 0.5], { color: T.ink });
    label(g, '−$80k', [-0.9, 0, zf + 0.27], { size: 0.08 }); label(g, '$0', [0, 0, zf + 0.27], { size: 0.08 }); label(g, '+$80k', [0.9, 0, zf + 0.27], { size: 0.08 });
    const eqLine = fatLine(g, DAYS + 1, 0xffffff, 2.5, 1.3), dd = makeRibbon(g, DAYS + 1, { color: T.mark, opacity: 0.3 }), peak = fatLine(g, 2, T.mark, 1.5, 1.1);
    thin(g, [[-1, 0.2, zb], [-1, 1.06, zb]]); thin(g, [[-1, 0.62, zb], [1, 0.62, zb]], T.line, 0.3);
    label(g, 'The same year as an account balance', [0, 1.2, zb], { color: T.ink }); label(g, '$1M', [-1.15, 0.62, zb], { size: 0.08 });
    const lD = label(g, 'deepest fall', [0, 0, 0], { color: T.markText, size: 0.085 }), cnt = new Float32Array(B);
    const Y = (e: number) => 0.62 + 0.42 * clamp(Math.log(e / V) / 0.9, -1, 1), X = (d: number) => clamp(d / SPAN, -1, 1);
    return (p, t, rv, dt) => {
      const { r, eq } = year(p), sd = p.vol * V, VaR = parametricVar(p.vol, V, p.conf), ES = parametricEs(p.vol, V, p.conf);
      cnt.fill(0); for (let i = 0; i < DAYS; i++) cnt[clamp(Math.floor((r[i] * V / SPAN + 1) / 2 * B), 0, B - 1)]++;
      const unit = 0.6 * sd * Math.sqrt(2 * Math.PI) / (DAYS * 2 * SPAN / B); // a bar this tall per day reaches the top of the bell
      for (let b = 0; b < B; b++) { // histogram of the year, the days past VaR in red
        const x = -1 + (b + 0.5) * bw; h[b] = damp(h[b], Math.min(cnt[b] * unit, 1.1) * ease(rv * 2 - Math.abs(x) * 0.8), 9, dt);
        if (h[b] > 0.003) bars.set(b, x, 0, zf, bw * 0.8, h[b], 0.13, x * SPAN < -VaR ? T.matte.red : T.matte.bone); else bars.hide(b);
      }
      bars.commit();
      for (let i = 0; i <= 96; i++) { const x = -1 + i / 48; curve.set(i, x, bell(x * SPAN / sd), zc); }
      curve.commit(Math.round(97 * ease(rv * 1.6)));
      const xV = X(-VaR), xE = X(-ES), late = ease(rv * 3 - 2);
      for (let i = 0; i < 40; i++) { const x = -1 + (xV + 1) * i / 39; tail.set(i, x, bell(x * SPAN / sd), zc + 0.004); }
      tail.commit(); tail.mesh.material.opacity = 0.4 * late;
      lineV.set(0, xV, 0, zc); lineV.set(1, xV, 0.8, zc); lineV.commit(); lineE.set(0, xE, 0, zc); lineE.set(1, xE, 0.5, zc); lineE.commit();
      lineV.line.material.opacity = lineE.line.material.opacity = lV.material.opacity = lE.material.opacity = late;
      lV.setText('VaR ' + kUsd(VaR)); lV.position.set(xV - lV.scale.x / 2 - 0.02, 0.74, zc); lE.setText('ES ' + kUsd(ES)); lE.position.set(xE - lE.scale.x / 2 - 0.02, 0.44, zc); // both labels sit left of their lines
      let top = 0, pk = 0, tr = 0, worst = 0; // the account balance, and its deepest fall from a peak
      for (let i = 0; i <= DAYS; i++) { if (eq[i] > eq[top]) top = i; const f = 1 - eq[i] / eq[top]; if (f > worst) { worst = f; pk = top; tr = i; } eqLine.set(i, -1 + 2 * i / DAYS, Y(eq[i]), zb); }
      eqLine.commit(Math.round((DAYS + 1) * ease(rv * 1.3)));
      for (let i = pk; i <= tr; i++) dd.set(i - pk, -1 + 2 * i / DAYS, Y(eq[i]), zb, Y(eq[pk]));
      dd.commit(tr - pk + 1); dd.mesh.material.opacity = 0.3 * late;
      peak.set(0, -1 + 2 * pk / DAYS, Y(eq[pk]), zb); peak.set(1, -1 + 2 * tr / DAYS, Y(eq[pk]), zb); peak.commit(); peak.line.material.opacity = lD.material.opacity = late;
      lD.setText('deepest fall −' + pct(worst, 0)); lD.position.set(clamp((pk + tr) / DAYS - 1, -0.6, 0.6), Y(eq[pk]) + 0.09, zb);
    };
  },
  read(p) {
    const { r, eq } = year(p), VaR = parametricVar(p.vol, V, p.conf), ES = parametricEs(p.vol, V, p.conf), bad = r.filter(x => x * V < -VaR), past = bad.length, due = DAYS * (1 - p.conf), avg = past ? -bad.reduce((a, b) => a + b, 0) / past * V : 0;
    return {
      hero: { v: usd(VaR, 0), k: `loss you should cross on only 1 day in ${Math.round(1 / (1 - p.conf))}` },
      rows: [
        { k: 'Average loss past that line (ES)', v: usd(ES, 0), sw: T.mark },
        { k: 'Days past the line this year', v: `${past} (${num(due, 1)} due)`, tone: past > due * 1.5 ? 'bad' : '' },
        { k: 'Their average loss', v: past ? usd(avg, 0) : 'none', tone: avg > ES * 1.1 ? 'bad' : '' },
        { k: 'Deepest fall from a peak', v: pct(maxDrawdown(eq)), tone: 'bad' },
      ],
      code: `qm.parametric_var(sigma=${num(p.vol, 3)},\n    value=1_000_000,\n    confidence=${num(p.conf, 3)})   # ${VaR.toFixed(0)}\nqm.parametric_es(sigma=${num(p.vol, 3)},\n    value=1_000_000,\n    confidence=${num(p.conf, 3)})   # ${ES.toFixed(0)}`,
    };
  },
});
