import { label, thin, fatLine, makeBars, makeRibbon } from '../../kit';
import { clamp, ease, damp, rng, uniform, pct, num } from '../../math';
import { stationaryDistribution, expectedDuration, hmmFilter } from '../../qtmath/level10_research_ml';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const DAYS = 200, CALM = 0.006, G = rng(17), U = uniform(29), shock = Float64Array.from({ length: DAYS }, G), flip = Float64Array.from({ length: DAYS }, U);
let memo: { key: string; P: number[][]; state: Uint8Array; r: Float64Array; belief: number[]; right: number; wait: number } | null = null;
function world(p: { calm: number; storm: number; ratio: number }) { // a hidden calm or storm state, the returns it produces, and what a filter can tell from those returns alone
  const key = `${p.calm}|${p.storm}|${p.ratio}`; if (memo?.key === key) return memo;
  const P = [[p.calm, 1 - p.calm], [1 - p.storm, p.storm]], sds = [CALM, CALM * p.ratio], state = new Uint8Array(DAYS), r = new Float64Array(DAYS);
  for (let t = 0, s = 0; t < DAYS; t++) { if (t && flip[t] > P[s][s]) s = 1 - s; state[t] = s; r[t] = sds[s] * shock[t]; }
  const belief = hmmFilter(r, P, [0, 0], sds).map(b => b[1]); // chance of "storm" given the returns so far: no look-ahead
  let right = 0, storms = 0, wait = 0;
  for (let t = 0; t < DAYS; t++) {
    if ((belief[t] > 0.5) === (state[t] === 1)) right++;
    if (state[t] && !(t && state[t - 1])) { let d = 0; while (t + d < DAYS && state[t + d] && belief[t + d] <= 0.5) d++; storms++; wait += d; } // days until the model believes in this storm
  }
  return (memo = { key, P, state, r, belief, right: right / DAYS, wait: storms ? wait / storms : 0 });
}

export default defineScene({
  id: 'regimes', ref: '10.5', nav: 'Regimes (HMM)', cam: [2.1, 2.3, 4.6],
  title: 'The market has moods you cannot see',
  tex: String.raw`P(s_t\mid s_{t-1})=A\qquad \text{stay}=\dfrac{1}{1-A_{ii}}`,
  plain: 'This market flips between a hidden <b>calm</b> state and a <b>storm</b>. Nobody sees the state, only the daily returns (storm days are red for you, not for the model). The ribbon is a model\'s running belief that a storm is on, built from <b>past returns only</b>. It always notices a little late.',
  controls: [
    { key: 'calm', label: 'Chance calm is followed by calm', min: 0.8, max: 0.99, step: 0.01, value: 0.95, fmt: v => pct(v, 0) },
    { key: 'storm', label: 'Chance a storm continues', min: 0.5, max: 0.98, step: 0.01, value: 0.9, fmt: v => pct(v, 0) },
    { key: 'ratio', label: 'How much wilder a storm is', min: 1, max: 5, step: 0.25, value: 3, fmt: v => num(v, 2) + '×' },
  ],
  tries: [
    { label: 'The textbook pair: 90% and 80%', set: { calm: 0.9, storm: 0.8, ratio: 3 }, note: 'A 90% chance of staying calm and 80% of staying stormy: calm lasts 10 days, a storm 5. Two days of a five-day storm are gone before the model believes in it.' },
    { label: 'Storms that look like calm', set: { calm: 0.95, storm: 0.9, ratio: 1.25 }, note: 'When a storm is only a little wilder, single days cannot tell the two states apart. The belief just hovers near the long-run 33%.' },
    { label: 'Long, violent storms', set: { calm: 0.97, storm: 0.96, ratio: 5 }, note: 'Sticky, violent regimes are the easy case: a storm now lasts 25 days and the belief snaps to it within a day or two.' },
  ],
  init(g) {
    const zf = 0.5, zb = -0.55, W = 2 / DAYS, mid = 0.31, base = 0.46, B = (v: number) => base + 0.62 * v, bars = makeBars(g, DAYS), truth = makeBars(g, DAYS), h = new Float32Array(DAYS);
    const fill = makeRibbon(g, DAYS, { opacity: 0.3 }), line = fatLine(g, DAYS, 0xffffff, 2.5, 1.1);
    thin(g, [[-1, mid, zf], [1, mid, zf]], T.line, 0.4); thin(g, [[-1, 0, zf + 0.14], [1, 0, zf + 0.14]]);
    label(g, 'Two hundred trading days', [0, 0, zf + 0.55], { color: T.ink }); label(g, 'daily returns', [-1.02, mid, zf + 0.3], { color: T.ink, size: 0.085 });
    thin(g, [[-1, B(0), zb], [1, B(0), zb]]); thin(g, [[-1, B(0.5), zb], [1, B(0.5), zb]], T.line, 0.28); thin(g, [[-1, B(0), zb], [-1, B(1) + 0.03, zb]]);
    label(g, "the model's belief that a storm is on", [0, B(1) + 0.15, zb], { color: T.ink }); label(g, '100%', [-1.16, B(1), zb], { size: 0.075 }); label(g, '50%', [-1.14, B(0.5), zb], { size: 0.075 });
    label(g, 'the truth', [-1.2, base - 0.07, zb], { size: 0.08 });
    let unit: number | null = null;
    return (p, t, rv, dt) => {
      const w = world(p), k = 1 - Math.exp(-dt * 10), shown = Math.round(DAYS * ease(rv * 1.4)), unitT = 0.28 / (2.6 * CALM * p.ratio); unit = unit === null ? unitT : damp(unit, unitT, 6, dt);
      for (let i = 0; i < DAYS; i++) {
        const x = -1 + (i + 0.5) * W, stormy = w.state[i] === 1; h[i] += ((i < shown ? clamp(w.r[i] * unit, -0.3, 0.3) : 0) - h[i]) * k;
        bars.set(i, x, mid, zf, W * 0.78, h[i], 0.07, stormy ? T.matte.red : T.matte.bone); // returns: up and down from the middle line
        if (i < shown) truth.set(i, x, base - 0.085, zb, W * 1.02, 0.03, 0.05, stormy ? T.matte.red : T.matte.dark); else truth.hide(i); // the hidden state, under the belief it should match
        const b = B(w.belief[i]); line.set(i, x, b, zb); fill.set(i, x, b, zb, B(0), w.belief[i] > 0.5 ? T.flat.red : T.flat.bone);
      }
      bars.commit(); truth.commit(); line.commit(shown); fill.commit(shown);
    };
  },
  read(p) {
    const w = world(p), stay = expectedDuration(w.P), share = stationaryDistribution(w.P), f = (v: number) => num(v, v < 10 ? 2 : 1);
    return {
      hero: { v: num(stay[1], 1) + ' days', k: 'how long a storm lasts on average, once it has started' },
      rows: [
        { k: 'A calm spell lasts', v: num(stay[0], 1) + ' days' }, { k: 'Share of all days spent in a storm', v: pct(share[1], 0), sw: T.mark },
        { k: 'Days the model reads right', v: pct(w.right, 0), tone: w.right < 0.75 ? 'warn' : 'good' }, { k: 'Days it needs to spot a storm', v: num(w.wait, 1) },
      ],
      code: `rs = qm.research\nP = [[${num(p.calm)}, ${num(1 - p.calm)}],\n     [${num(1 - p.storm)}, ${num(p.storm)}]]\nrs.expected_duration(P)\n# [${f(stay[0])}, ${f(stay[1])}] days: calm, storm\nrs.stationary_distribution(P)\n# [${num(share[0], 3)}, ${num(share[1], 3)}] share of days`,
    };
  },
});
