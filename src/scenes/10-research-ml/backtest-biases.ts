import { label, thin, fatLine, makeRibbon } from '../../kit';
import { clamp, ease, damp, rng, pct, num } from '../../math';
import { strategyReturns } from '../../qtmath/level10_research_ml';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const BARS = 5000, YEARS = 20, STEP = 20, M = BARS / STEP, G = rng(6);
const move = Float64Array.from({ length: BARS + 1 }, G), luck = Float64Array.from({ length: BARS }, G), r = Float64Array.from({ length: BARS }, (_, t) => 0.01 * move[t]);
const signed = (x: number, d = 0) => Math.abs(x) < 0.5 / 10 ** (d + 2) ? '0%' : (x < 0 ? '−' : '+') + pct(Math.abs(x), d);
let memo: { key: string; lanes: { cum: Float32Array; perBar: number; perYear: number }[] } | null = null;
function run(p: { peek: number; hit: number; cost: number }) { // one signal on 20 years of noise, recorded three ways: same day, a day later, a day later with costs
  const key = `${p.peek}|${p.hit}|${p.cost}`; if (memo?.key === key) return memo;
  const q = p.peek, rho = Math.sin(Math.PI * (p.hit - 0.5)), a = 1 - 2 * rho * rho, b = -2 * rho * rho * q, c = -rho * rho * (q * q + (1 - q) * (1 - q));
  const k = (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a), sig = new Float64Array(BARS); // k: weight of real, lasting information that gives the chosen hit rate
  for (let t = 0; t < BARS; t++) sig[t] = (q + k) * move[t] + k * move[t + 1] + (1 - q) * luck[t] >= 0 ? 1 : -1;
  const lanes = [strategyReturns(sig, r, 0, 0), strategyReturns(sig, r, 0, 1), strategyReturns(sig, r, p.cost, 1)].map(x => {
    const cum = new Float32Array(M + 1); let s = 0;
    for (let t = 0; t < BARS; t++) { s += x[t]; if ((t + 1) % STEP === 0) cum[(t + 1) / STEP] = s; }
    return { cum, perBar: s / BARS, perYear: s / YEARS };
  });
  return (memo = { key, lanes });
}

export default defineScene({
  id: 'backtest-biases', ref: '10.1', nav: 'Backtest biases', cam: [3.0, 2.2, 4.2],
  title: 'A great backtest can be a leak',
  tex: String.raw`\text{signal at } t \;\longrightarrow\; \text{trade at } t+1`,
  plain: 'One strategy on 20 years of pure noise, recorded three ways. Back: <b>the backtest</b>, whose signal secretly sees part of each day before trading it. Middle: the same signal traded <b>a day later</b>. Front: with <b>trading costs</b>. The red sheets are profit that never existed.',
  controls: [
    { key: 'peek', label: 'How much of the day it peeks at', min: 0, max: 1, step: 0.05, value: 0.15, fmt: v => pct(v, 0) },
    { key: 'cost', label: 'Cost of each trade', min: 0, max: 0.002, step: 0.0001, value: 0.0005, fmt: v => pct(v, 2) },
    { key: 'hit', label: 'Real skill: days called right', min: 0.5, max: 0.53, step: 0.005, value: 0.5, fmt: v => pct(v, 1) },
  ],
  tries: [
    { label: 'Let it see the whole day', set: { peek: 1, cost: 0.0005, hit: 0.5 }, note: 'Now the signal knows each day\'s move before "trading" it: +200% a year on paper. Traded a day later it is a coin flip, and costs turn it into a loser.' },
    { label: 'No peeking at all', set: { peek: 0, cost: 0.0005, hit: 0.5 }, note: 'Without the peek the backtest is as flat as the real record. The edge was never there: it was the look-ahead.' },
    { label: 'A real edge: 52 days in 100', set: { peek: 0, cost: 0.0005, hit: 0.52 }, note: 'This edge is real, so it survives the one-day delay: about +11% a year. But at 0.05% a trade, costs take about 12% a year and nothing is left.' },
  ],
  init(g) {
    const ZL = [-0.72, 0, 0.72], NAMES = ['the backtest', 'traded a day later', 'after costs'], lanes = ZL.map((z, l) => ({
      fill: makeRibbon(g, M + 1, l ? { color: T.mark, opacity: 0.11 } : { opacity: 0.16 }), ghost: l ? fatLine(g, M + 1, T.line, 1.2, 1) : null,
      zero: fatLine(g, 2, T.line, 1.2, 1), line: fatLine(g, M + 1, 0xffffff, 3, 1.2),
      name: label(g, NAMES[l], [0, 0, z], { color: T.ink, size: 0.085 }), up: label(g, '', [0, 0, z], { color: T.ink, size: 0.085 }), down: label(g, '', [0, 0, z], { color: T.markText, size: 0.085 }),
    }));
    const bone = lanes[0].line.line.material.color.clone();
    thin(g, [[-1, 0, 1], [1, 0, 1]]); thin(g, [[-1, 0, ZL[0]], [-1, 1.06, ZL[0]]]);
    label(g, 'Twenty years of daily trading', [0, 0, 1.3], { color: T.ink }); label(g, 'start', [-0.9, 0, 1.13], { size: 0.085 }); label(g, 'year 20', [0.88, 0, 1.13], { size: 0.085 });
    label(g, 'Profit', [-1, 1.16, ZL[0]], { color: T.ink });
    let hi: number | null = null, lo: number | null = null;
    return (p, t, rv, dt) => {
      const rec = run(p).lanes; let hiT = 0.5, loT = -0.25;
      for (const L of rec) for (let k = 0; k <= M; k++) { if (L.cum[k] > hiT) hiT = L.cum[k]; if (L.cum[k] < loT) loT = L.cum[k]; }
      hi = hi === null ? hiT : damp(hi, hiT, 6, dt); lo = lo === null ? loT : damp(lo, loT, 6, dt); // one eased scale for all three lanes, so they stay comparable
      const Y = (v: number) => 0.04 + clamp((v - lo!) / (hi! - lo!), -0.02, 1.02) * 0.94, y0 = Y(0), late = ease(rv * 3 - 2);
      rec.forEach((L, l) => {
        const o = lanes[l], z = ZL[l], n = Math.round((M + 1) * ease(rv * 1.5 - 0.22 * l));
        for (let k = 0; k <= M; k++) {
          const x = -1 + 2 * k / M, y = Y(L.cum[k]); o.line.set(k, x, y, z);
          if (l) { const claimed = Y(rec[0].cum[k]); o.ghost!.set(k, x, claimed, z); o.fill.set(k, x, claimed, z, y); } else o.fill.set(k, x, y, z, y0); // red sheet: claimed minus real
        }
        o.line.commit(n); o.fill.commit(n); o.ghost?.commit(n); o.zero.set(0, -1, y0, z); o.zero.set(1, 1, y0, z); o.zero.commit();
        const loss = L.perYear < -0.005, tag = loss ? o.down : o.up, end = Y(L.cum[M]);
        if (l === 2) o.line.line.material.color.copy(loss ? T.glow.red : bone);
        tag.setText(signed(L.perYear) + ' a year'); tag.position.set(1.06 + tag.scale.x / 2, end, z); tag.material.opacity = late; (loss ? o.up : o.down).material.opacity = 0;
        o.name.position.set(-1.05 - o.name.scale.x / 2, y0 + 0.02, z); o.name.material.opacity = ease(rv * 3 - 1 - 0.3 * l);
      });
    };
  },
  read(p) {
    const [A, B, C] = run(p).lanes, perDay = (L: { perBar: number }) => (L.perBar < 0 ? '-' : '+') + num(Math.abs(L.perBar) * 100, 3) + '%';
    return {
      hero: { v: signed(C.perYear), k: `a year in real trading. The backtest claimed ${signed(A.perYear)}.`, tone: C.perYear < -0.005 ? 'bad' : '' },
      rows: [
        { k: 'The backtest claims', v: signed(A.perYear) + ' a year' }, { k: 'Traded one day later', v: signed(B.perYear) + ' a year' },
        { k: 'After trading costs', v: signed(C.perYear) + ' a year', tone: C.perYear < -0.005 ? 'bad' : 'good' },
        { k: 'Profit that was never there', v: pct(Math.max(0, A.perYear - C.perYear), 0) + ' a year', sw: T.mark },
      ],
      code: `rs = qm.research\n# r: daily returns, sig: the signal\nrs.strategy_returns(sig, r, lag=0).mean()\n# ${perDay(A)} a day: the backtest\nrs.strategy_returns(sig, r, lag=1,\n    cost=${num(p.cost, 4)}).mean()\n# ${perDay(C)} a day: real trading`,
    };
  },
});
