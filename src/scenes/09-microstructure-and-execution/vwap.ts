import { label, thin, fatLine, makeBars, makeRibbon } from '../../kit';
import type { FatLine } from '../../kit';
import { clamp, ease, damp, rng, num, pct, usd } from '../../math';
import { vwap, twap, implementationShortfall } from '../../qtmath/level09_microstructure';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const N = 26, Q = 10000, P0 = 100, G = rng(17); // 26 quarter-hours, a 10,000-share buy order decided at $100.00
const walk = (() => { const w = [0]; for (let i = 1; i <= N; i++) w.push(w[i - 1] + G()); return w.map((v, i) => v - w[N] * i / N); })(); // price noise that starts and ends at zero, so the slider alone sets the day's move
const market = Array.from({ length: N }, (_, i) => (1 + 2.2 * (2 * (i + 0.5) / N - 1) ** 2) * (1 + 0.12 * G())), VMAX = Math.max(...market), VSUM = market.reduce((a, b) => a + b, 0); // the market's U shape: busy open, quiet lunch, busy close
function day(p: { drift: number; follow: number; tilt: number }) { // the price through the day, your slices, and the three averages
  const path = walk.map((w, i) => P0 * (1 + p.drift * i / N + 0.0006 * w)), prices: number[] = [], fills: number[] = []; let sum = 0;
  for (let i = 0; i < N; i++) { const u = (i + 0.5) / N, w = ((1 - p.follow) / N + p.follow * market[i] / VSUM) * Math.exp(3 * p.tilt * (u - 0.5)); prices.push((path[i] + path[i + 1]) / 2); fills.push(w); sum += w; }
  for (let i = 0; i < N; i++) fills[i] *= Q / sum;
  const cost = implementationShortfall('buy', P0, prices, fills);
  return { path, fills, avg: vwap(prices, fills), mkt: vwap(prices, market), tw: twap(prices), cost, bps: cost / (P0 * Q) * 1e4 };
}
const signed = (v: number, d = 1) => (v < 0 ? '−' : '+') + num(Math.abs(v), d);

export default defineScene({
  id: 'vwap', ref: '9.4', nav: 'VWAP and TWAP', cam: [0.9, 2.4, 5.3],
  title: 'A fill is only good or bad against a benchmark',
  tex: String.raw`\mathrm{VWAP}=\dfrac{\sum p_i\,q_i}{\sum q_i}\qquad \mathrm{TWAP}=\dfrac{1}{n}\sum p_i`,
  plain: 'You decide to buy 10,000 shares at the open, at <b>$100.00</b>, and work the order all day. Grey bars: what the whole market traded. Bone bars: <b>your slices</b>. Your average price is judged against the market\'s volume-weighted average (<b>VWAP</b>) and against the price you decided at. That last gap is the <b>shortfall</b>.',
  controls: [
    { key: 'tilt', label: 'When you trade', min: -1, max: 1, step: 0.1, value: 0, fmt: v => Math.abs(v) < 0.05 ? 'evenly' : `${v < 0 ? 'early' : 'late'} ${pct(Math.abs(v), 0)}` },
    { key: 'follow', label: 'Follow the market\'s volume', min: 0, max: 1, step: 0.1, value: 0, fmt: v => pct(v, 0) },
    { key: 'drift', label: 'Price move over the day', min: -0.01, max: 0.01, step: 0.001, value: 0.006, fmt: v => signed(v * 100) + '%' },
  ],
  tries: [
    { label: 'Trade in step with the market', set: { tilt: 0, follow: 1, drift: 0.006 }, note: 'Your slices now copy the market\'s U shape, so your average is the market VWAP, $100.24. You were exactly average, which is what most desks are asked to be.' },
    { label: 'Buy most of it early', set: { tilt: -1, follow: 0, drift: 0.006 }, note: 'Most of the order is done before the price has risen much: you pay $100.10 on average and the shortfall drops from 21.5 to 9.9 basis points.' },
    { label: 'The price falls instead', set: { tilt: 0, follow: 0, drift: -0.006 }, note: 'Now patience pays: even slices come in 38.5 basis points below your decision price. Shortfall mixes skill with luck.' },
  ],
  init(g) {
    const zw = -1, zm = -0.42, zy = 0.45, bw = 2 / N, bars = makeBars(g, N * 2), hm = new Float32Array(N), hy = new Float32Array(N), PY = (v: number) => 0.62 + clamp((v / P0 - 1) / 0.008, -1.15, 1.2) * 0.36;
    const price = fatLine(g, N + 1, 0xffffff, 2.5, 1.4), lnD = fatLine(g, 2, T.line, 1.5, 1), lnM = fatLine(g, 2, 0xffffff, 1.5, 1.1), lnY = fatLine(g, 2, T.mark, 2.5, 1.1), gap = makeRibbon(g, 2, { color: T.mark, opacity: 0.2 });
    thin(g, [[-1, 0, zw], [-1, 1.08, zw]]); thin(g, [[-1, 0, zw], [1, 0, zw]], T.line, 0.3); thin(g, [[-1, 0, 1], [1, 0, 1]]);
    label(g, 'Price through the day', [-0.42, 1.17, zw], { color: T.ink }); label(g, 'what the whole market traded', [0, 0.4, zm], { size: 0.09 }); label(g, 'your 10,000 shares, slice by slice', [0, 0, zy + 0.36], { color: T.ink, size: 0.09 });
    label(g, '9:30', [-0.93, 0, 1.13], { size: 0.08 }); label(g, '16:00', [0.93, 0, 1.13], { size: 0.08 });
    const lD = label(g, 'decided', [0, 0, zw], { size: 0.095 }), lM = label(g, 'VWAP', [0, 0, zw], { color: T.ink, size: 0.095 }), lY = label(g, 'you paid', [0, 0, zw], { color: T.markText, size: 0.095 }), tags = [lD, lM, lY];
    return (p, t, rv, dt) => {
      const d = day(p), late = ease(rv * 3 - 2);
      for (let i = 0; i < N; i++) { // back row: the market's volume; front row: your slices
        const x = -1 + (i + 0.5) * bw, grow = ease(rv * 2.4 - i / N);
        hm[i] = damp(hm[i], 0.5 * market[i] / VMAX * grow, 9, dt); hy[i] = damp(hy[i], Math.min(0.24 * d.fills[i] / (Q / N), 0.8) * grow, 9, dt);
        bars.set(i, x, 0, zm, bw * 0.78, hm[i], 0.28, T.matte.grey); bars.set(N + i, x, 0, zy, bw * 0.78, hy[i], 0.28, T.matte.bone);
      }
      bars.commit();
      for (let i = 0; i <= N; i++) price.set(i, -1 + i * bw, PY(d.path[i]), zw);
      price.commit(Math.round((N + 1) * ease(rv * 1.5)));
      const yD = PY(P0), yM = PY(d.mkt), yY = PY(d.avg), tone = d.avg > P0 ? T.flat.red : T.flat.bone; // level lines: the price you decided at, the market's average, your average
      ([[lnD, yD], [lnM, yM], [lnY, yY]] as [FatLine, number][]).forEach(([l, y]) => { l.set(0, -1, y, zw); l.set(1, 1, y, zw); l.commit(); l.line.material.opacity = late; });
      gap.span(0, -1, yD, zw, -1, yY, zw, tone); gap.span(1, 1, yD, zw, 1, yY, zw, tone); gap.commit(); gap.mesh.material.opacity = 0.2 * late; // the shortfall: red when you paid up, bone when you saved
      lD.setText('decided ' + usd(P0)); lM.setText('VWAP ' + usd(d.mkt)); lY.setText('you paid ' + usd(d.avg));
      const ys = [yD, yM, yY], order = [0, 1, 2].sort((a, b) => ys[a] - ys[b]); let floor = -1;
      order.forEach(k => { const y = Math.max(ys[k], floor + 0.1); floor = y; tags[k].position.set(1.06 + tags[k].scale.x / 2, y, zw); tags[k].material.opacity = late; }); // keep the three tags from sitting on each other
    };
  },
  read(p) {
    const d = day(p), paid = d.cost > 0;
    return {
      hero: { v: signed(d.bps) + ' bps', k: paid ? 'shortfall: what you paid above the $100.00 you decided at, in hundredths of a percent' : 'shortfall is negative: you paid less than the $100.00 you decided at', tone: paid ? 'bad' : '' },
      rows: [
        { k: 'Your average price', v: usd(d.avg), sw: T.mark }, { k: 'Market VWAP', v: usd(d.mkt) }, { k: 'TWAP (plain average over time)', v: usd(d.tw) },
        { k: 'Shortfall on 10,000 shares', v: paid ? '−' + usd(d.cost, 0) : 'saved ' + usd(-d.cost, 0), tone: paid ? 'bad' : 'good' },
      ],
      code: `ms = qm.microstructure\nms.vwap(prices, market_volume)   # ${num(d.mkt)}\nms.twap(prices)                  # ${num(d.tw)}\nqm.implementation_shortfall("buy",\n    100, prices, my_fills)       # ${num(d.cost, 0)}`,
    };
  },
});
