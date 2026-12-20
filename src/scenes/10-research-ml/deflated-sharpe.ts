import { label, thin, fatLine, makeBars, makeRibbon, makeMarker } from '../../kit';
import { clamp, ease, damp, normCdf, normPdf, rng, pct, num } from '../../math';
import { expectedMaxSharpe, deflatedSharpeRatio } from '../../qtmath/level10_research_ml';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const MAXN = 200, BIN = 0.3, BINS = 20, PTS = 121, G = rng(31), draw = Float64Array.from({ length: MAXN }, G); // one lucky or unlucky draw per strategy tried
const spread = (p: { years: number }) => 1 / Math.sqrt(p.years); // a worthless strategy's yearly Sharpe scatters by about 1 / sqrt(years of data)
const bestOf = (s: number, n: number, sd: number) => n * normPdf(s / sd) / sd * Math.pow(normCdf(s / sd), n - 1); // density of the best of n worthless tries
const binOf = (i: number) => clamp(Math.floor((draw[i] + 3) / BIN), 0, BINS - 1);

export default defineScene({
  id: 'deflated-sharpe', ref: '10.3', nav: 'Deflated Sharpe', cam: [1.2, 2.1, 4.6],
  title: 'Beat the best that luck can do',
  tex: String.raw`\begin{aligned}SR_0&=\sigma_{SR}\big[(1-\gamma)\,\Phi^{-1}\!\big(1-\tfrac{1}{N}\big)\\&\qquad+\gamma\,\Phi^{-1}\!\big(1-\tfrac{1}{Ne}\big)\big]\end{aligned}`,
  plain: 'The blocks are strategies with <b>no edge at all</b>. By luck, the best of them looks like a discovery. The front curve shows where that best one lands, and your strategy must clear it. The <b>red area</b> is the chance that luck alone beats yours.',
  controls: [
    { key: 'n', label: 'Strategies you tried', min: 1, max: MAXN, step: 1, value: 50, fmt: v => String(Math.round(v)) },
    { key: 'years', label: 'Years of data in each backtest', min: 1, max: 16, step: 1, value: 4, fmt: v => String(Math.round(v)) },
    { key: 'mine', label: 'Sharpe of your best strategy', min: 0, max: 3, step: 0.05, value: 1, fmt: v => num(v) },
  ],
  tries: [
    { label: 'Try 200 ideas', set: { n: 200, years: 4, mine: 1 }, note: 'With 200 tries the hurdle climbs to 1.38. A Sharpe of 1.00 is now well inside what luck alone produces: luck beats it 99 times in 100.' },
    { label: 'One honest try', set: { n: 1, years: 4, mine: 1 }, note: 'If this was the only idea you ever tested there is nothing to deflate: the hurdle is zero and a Sharpe of 1.00 over four years is 98% likely to be real.' },
    { label: 'Sixteen years of data', set: { n: 50, years: 16, mine: 1 }, note: 'Longer backtests shrink the scatter from luck to ±0.25. The hurdle halves to 0.57 and the same Sharpe of 1.00 clears it.' },
  ],
  init(g) {
    const zb = -0.6, zf = 0.5, cubes = makeBars(g, MAXN), cy = new Float32Array(MAXN), cs = new Float32Array(MAXN), stack = new Int16Array(BINS), dens = new Float32Array(PTS);
    const bell = fatLine(g, PTS, 0xffffff, 1.5, 1.1), best = fatLine(g, PTS, 0xffffff, 2.5, 1.4), fill = makeRibbon(g, PTS, { opacity: 0.32 });
    const hurdle = fatLine(g, 2, 0xffffff, 2.5, 1.5), link = fatLine(g, 2, T.line, 1.2, 1), zero = fatLine(g, 2, T.line, 1.2, 1), mk = makeMarker(g);
    thin(g, [[-1, 0, zf + 0.12], [1, 0, zf + 0.12]]); thin(g, [[-1, 0, zb - 0.08], [1, 0, zb - 0.08]], T.line, 0.3);
    label(g, 'Sharpe ratio', [0, 0, zf + 0.55], { color: T.ink }); const ticks = [-2, -1, 0, 1, 2, 3, 4].map(s => ({ s, l: label(g, String(s).replace('-', '−'), [0, 0, zf + 0.28], { size: 0.085 }) }));
    const lBack = label(g, '', [0, 0, zb], { color: T.ink, size: 0.09 }), lFront = label(g, 'where the best one lands', [0, 0, zf], { color: T.ink, size: 0.09 });
    const lHurdle = label(g, '', [0, 0, zf], { color: '#ffffff', size: 0.09 }), lMine = label(g, 'yours', [0, 0, zf], { color: T.markText, size: 0.09 });
    let unit = 0.09, lo: number | null = null, hi: number | null = null;
    return (p, t, rv, dt) => {
      const N = Math.round(p.n), sd = spread(p), sr0 = expectedMaxSharpe(N, sd), late = ease(rv * 3 - 2), k = 1 - Math.exp(-dt * 8);
      const loT = -2.7 * sd, hiT = Math.max(sr0 + 2 * sd, p.mine + 0.5 * sd, 2.7 * sd); lo = lo === null ? loT : damp(lo, loT, 6, dt); hi = hi === null ? hiT : damp(hi, hiT, 6, dt); // the Sharpe axis zooms to fit, like a chart's
      const X = (s: number) => clamp(-1 + 2 * (s - lo!) / (hi! - lo!), -1.04, 1.04), wide = 2 * BIN * sd / (hi - lo);
      let tallest = 1, lucky = 0; stack.fill(0); // back lane: every strategy tried is one block in a histogram
      for (let i = 0; i < N; i++) { if (++stack[binOf(i)] > tallest) tallest = stack[binOf(i)]; if (draw[i] > draw[lucky]) lucky = i; }
      unit = damp(unit, Math.min(0.09, 0.72 / tallest), 8, dt); stack.fill(0);
      for (let i = 0; i < MAXN; i++) {
        const on = i < N, b = binOf(i); if (on) cy[i] += (stack[b]++ * unit - cy[i]) * k;
        cs[i] += ((on ? ease(rv * 2.4 - 1.2 * i / N) : 0) - cs[i]) * k;
        if (cs[i] > 0.02) cubes.set(i, X((-3 + (b + 0.5) * BIN) * sd), cy[i], zb, wide * 0.84 * cs[i], unit * 0.84 * cs[i], 0.12 * cs[i], i === lucky ? T.matte.bone : T.matte.grey); else cubes.hide(i);
      }
      cubes.commit();
      let peak = 1e-9; // front lane: where the best of the N lands, and how much of that lies beyond your strategy
      for (let i = 0; i < PTS; i++) { const s = lo + (hi - lo) * i / (PTS - 1); dens[i] = bestOf(s, N, sd); if (dens[i] > peak) peak = dens[i]; bell.set(i, X(s), N * normPdf(s / sd) * BIN * unit, zb + 0.08); }
      for (let i = 0; i < PTS; i++) { const s = lo + (hi - lo) * i / (PTS - 1), y = dens[i] / peak * 0.62; best.set(i, X(s), y, zf); fill.set(i, X(s), y, zf, 0, s >= p.mine ? T.flat.red : T.flat.bone); }
      const shown = Math.round(PTS * ease(rv * 1.6 - 0.3)); bell.commit(shown); best.commit(shown); fill.commit(shown);
      const xh = X(sr0), xm = X(p.mine), ym = bestOf(p.mine, N, sd) / peak * 0.62, x0 = X(0);
      hurdle.set(0, xh, 0, zf); hurdle.set(1, xh, 0.8, zf); hurdle.commit(); link.set(0, xh, 0.004, zf); link.set(1, xh, 0.004, zb - 0.08); link.commit();
      zero.set(0, x0, 0.003, zf + 0.12); zero.set(1, x0, 0.003, zb - 0.08); zero.commit();
      ticks.forEach(({ s, l }) => { const x = -1 + 2 * (s - lo!) / (hi! - lo!); l.position.x = x; l.material.opacity = Math.abs(x) < 1.02 ? 1 : 0; });
      lHurdle.setText("luck's best: " + num(sr0)); lHurdle.position.set(xh, 0.9, zf); mk.set(xm, ym + 0.03, zf, t); lMine.position.set(xm, ym + 0.16, zf);
      lBack.setText(N === 1 ? 'one strategy tried' : `${N} strategies tried, none with an edge`); lBack.position.set(x0, tallest * unit + 0.16, zb); lFront.position.set(Math.min(-0.5, xh - 0.75), 0.12, zf);
      hurdle.line.material.opacity = link.line.material.opacity = lHurdle.material.opacity = lMine.material.opacity = lBack.material.opacity = lFront.material.opacity = late;
    };
  },
  read(p) {
    const N = Math.round(p.n), sd = spread(p), sr0 = expectedMaxSharpe(N, sd), day = Math.sqrt(252), obs = Math.round(p.years * 252);
    const real = deflatedSharpeRatio(p.mine / day, N, sd / day, obs), beaten = 1 - Math.pow(normCdf(p.mine / sd), N);
    return {
      hero: { v: num(sr0), k: N === 1 ? 'the hurdle: with a single try there is no luck to beat' : `the hurdle: the Sharpe the luckiest of ${N} worthless strategies is expected to show` },
      rows: [
        { k: 'Your best strategy', v: num(p.mine), sw: T.mark, tone: p.mine > sr0 ? 'good' : 'bad' }, { k: 'Scatter of one worthless try', v: '±' + num(sd) },
        { k: 'Chance luck alone beats yours', v: pct(beaten, 0), tone: beaten > 0.5 ? 'bad' : '' }, { k: 'Chance yours is real (deflated)', v: pct(real, 0), tone: real > 0.95 ? 'good' : real < 0.5 ? 'bad' : 'warn' },
      ],
      code: `rs = qm.research\nrs.expected_max_sharpe(\n    n_trials=${N}, sr_std=${num(sd, 3)})   # ${num(sr0)}\nd = 252 ** 0.5   # yearly to daily Sharpe\nrs.deflated_sharpe_ratio(\n    ${num(p.mine)} / d, ${N}, ${num(sd, 3)} / d,\n    n_obs=${obs})   # ${num(real, 3)}`,
    };
  },
});
