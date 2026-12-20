import { H, label, thin, makeBars, makePlane } from '../../kit';
import { clamp, ease, damp, rng, normInv, num, pct } from '../../math';
import { probAtLeastOneFalseWin, expectedFalseWins, bonferroniAlpha } from '../../qtmath/level02_statistics';
import { T } from '../../theme';
import { defineScene } from '../../scene';

// 400 trading ideas with no edge at all: each backtest t-stat is pure luck, fixed so the picture is the same on every visit
const MAX = 400, G = rng(21), LUCK = Float64Array.from({ length: MAX }, G), TOP = 4; // a t-stat of 4 reaches the top of the box
const small = (a: number) => pct(a, a < 0.001 ? 4 : 2);
function tally(p: { n: number; alpha: number }) { // which of the first N ideas clear the bar by luck
  const N = Math.round(p.n), bar = normInv(1 - p.alpha); let wins = 0, best = -Infinity;
  for (let i = 0; i < N; i++) { if (LUCK[i] > bar) wins++; if (LUCK[i] > best) best = LUCK[i]; }
  return { N, bar, wins, best };
}

export default defineScene({
  id: 'multiple-testing', ref: '2.5', nav: 'Multiple testing', cam: [3.0, 2.7, 3.9],
  title: 'Test enough ideas and some will pass by luck',
  tex: String.raw`P(\ge 1\ \text{false win})=1-(1-\alpha)^{N}`,
  plain: 'Every block is a trading idea you backtested, and <b>every one of them is worthless</b>. Its height is how good its backtest happens to look. The sheet is the usual bar for "significant": only 5% of worthless ideas should clear it. Try enough of them, though, and some will. They stand out in red, looking exactly like discoveries.',
  controls: [
    { key: 'n', label: 'Ideas you backtested (N)', min: 1, max: 400, step: 1, value: 20, fmt: v => String(Math.round(v)) },
    { key: 'alpha', label: 'Bar for "significant" (α)', min: 0.0005, max: 0.1, step: 0.0005, value: 0.05, fmt: v => pct(v, 2) },
  ],
  tries: [
    { label: 'Try 400 ideas', set: { n: 400, alpha: 0.05 }, note: 'You should expect 20 fake winners, and this run has 18. The best one shows a t-stat of 2.64, and every one of them looks like a discovery.' },
    { label: 'Raise the bar (Bonferroni)', set: { n: 20, alpha: 0.0025 }, note: 'Share the 5% out over the 20 tries: each idea must now clear 0.25%, a t-stat of about 2.8. No fake winner is left, and the chance of one is back under 5%.' },
    { label: 'One honest test', set: { n: 1, alpha: 0.05 }, note: 'A single test fools you 1 time in 20, which is exactly what the 5% bar promises. The promise breaks as soon as you run more.' },
  ],
  init(g) {
    const bars = makeBars(g, MAX), sheet = makePlane(g, { w: 2.2, d: 2.2, opacity: 0.1 }), px = new Float32Array(MAX), pz = new Float32Array(MAX), pw = new Float32Array(MAX), ph = new Float32Array(MAX);
    thin(g, [[-1.1, 0, -1.1], [-1.1, 1.04, -1.1]]); label(g, 'How good the backtest looks', [-1.1, 1.14, -1.1], { color: T.ink });
    const lBar = label(g, 'the 5% bar', [0, 0, 0], { size: 0.1, color: T.ink }), lN = label(g, '20 worthless ideas', [0, 0, 1.32], { color: T.ink });
    let first = true;
    return (p, t, rv, dt) => {
      const { N, bar } = tally(p), side = Math.ceil(Math.sqrt(N)), cell = 2 / side, yBar = clamp(bar / TOP, 0, 1.08) * H;
      for (let i = 0; i < MAX; i++) { // the first N ideas share the floor; the grid re-packs itself as N changes
        const col = i % side, row = Math.floor(i / side), on = i < N, tx = on ? -1 + (col + 0.5) * cell : px[i], tz = on ? -1 + (row + 0.5) * cell : pz[i];
        const th = on ? (0.014 + clamp(LUCK[i], 0, 4.2) / TOP * H) * ease(rv * 2.2 - (col + row) / side * 0.6) : 0;
        if (first) { px[i] = tx; pz[i] = tz; pw[i] = on ? cell * 0.84 : 0; }
        px[i] = damp(px[i], tx, 7, dt); pz[i] = damp(pz[i], tz, 7, dt); pw[i] = damp(pw[i], on ? cell * 0.84 : 0, 7, dt); ph[i] = damp(ph[i], th, 8, dt);
        if (pw[i] < 0.002) bars.hide(i); else bars.set(i, px[i], 0, pz[i], pw[i], ph[i], pw[i], LUCK[i] > bar ? T.matte.red : LUCK[i] > 0 ? T.matte.bone : T.matte.dark);
      }
      bars.commit(); first = false;
      sheet.position.y = yBar * ease(rv * 1.5); lBar.setText(`the ${small(p.alpha).replace(/\.?0+%$/, '%')} bar`); lBar.position.set(-0.98 + lBar.scale.x / 2, sheet.position.y + 0.08, -1.1); lBar.material.opacity = ease(rv * 3 - 2);
      lN.setText(N === 1 ? '1 worthless idea' : N + ' worthless ideas');
    };
  },
  read(p) {
    const { N, wins, best } = tally(p), prob = probAtLeastOneFalseWin(N, p.alpha);
    return {
      hero: { v: pct(prob), k: 'chance that at least one worthless idea clears the bar', tone: prob > 0.5 ? 'bad' : prob > 0.2 ? 'warn' : '' },
      rows: [
        { k: 'Fake winners you should expect', v: num(expectedFalseWins(N, p.alpha), 1) },
        { k: 'Fake winners in this run', v: String(wins), sw: T.mark, tone: wins ? 'bad' : '' },
        { k: 'Best-looking backtest (t-stat)', v: num(best) },
        { k: 'Bar that keeps luck at 5% (Bonferroni)', v: small(bonferroniAlpha(0.05, N)) },
      ],
      code: `qm.prob_at_least_one_false_win(\n    n_tests=${N}, alpha=${num(p.alpha, 4)})   # ${num(prob, 3)}\nst = qm.statistics\nst.expected_false_wins(${N}, ${num(p.alpha, 4)})   # ${num(expectedFalseWins(N, p.alpha), 1)}\nst.bonferroni_alpha(0.05, ${N})   # ${num(bonferroniAlpha(0.05, N), 5)}`,
    };
  },
});
