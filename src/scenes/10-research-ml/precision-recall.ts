import { label, thin, fatLine, makeRibbon, makePlane, makePoints } from '../../kit';
import { ease, normCdf, normPdf, pct, num } from '../../math';
import { precision, recall, f1Score } from '../../qtmath/level10_research_ml';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const TRADES = 1000, SEC = 61, CURVE = 81, X = (s: number) => (s + 3) / 4 - 1; // model scores run from -3 to 5 across the stage
const rates = (p: { skill: number }, thr: number) => ({ hit: 1 - normCdf(thr - p.skill), alarm: 1 - normCdf(thr) }); // share of winners, and of losers, scoring above the bar
function counts(p: { base: number; thr: number; skill: number }) { // what happens to 1,000 possible trades
  const win = Math.round(TRADES * p.base), { hit, alarm } = rates(p, p.thr), tp = Math.round(win * hit), fp = Math.round((TRADES - win) * alarm);
  return { tp, fp, fn: win - tp, tn: TRADES - win - fp };
}

export default defineScene({
  id: 'precision-recall', ref: '10.4', nav: 'Precision, recall', cam: [-1.5, 2.3, 4.8],
  title: 'Be right more often, or catch more winners',
  tex: String.raw`P=\tfrac{TP}{TP+FP}\quad\; R=\tfrac{TP}{TP+FN}\quad\; F_1=\tfrac{2PR}{P+R}`,
  plain: 'A model scores every possible trade: the many <b>losers</b> behind, the real <b>winners</b> in front. You take everything right of the wall. White is a winner taken, red a loser taken, grey a winner missed. <b>Precision</b> is the white share of what you took, <b>recall</b> the white share of all winners.',
  controls: [
    { key: 'thr', label: 'Score needed to take a trade', min: -2, max: 5, step: 0.1, value: 1, fmt: v => num(v, 1) },
    { key: 'skill', label: 'Model skill (gap between the hills)', min: 0, max: 3, step: 0.1, value: 1.5, fmt: v => num(v, 1) },
    { key: 'base', label: 'Share of trades that are winners', min: 0.01, max: 0.5, step: 0.01, value: 0.2, fmt: v => pct(v, 0) },
  ],
  tries: [
    { label: 'Raise the bar', set: { thr: 2.5, skill: 1.5, base: 0.2 }, note: 'Only 37 trades clear the bar and 86% of them are winners. But you now catch just 16% of the winners that were there.' },
    { label: '1% winners, say no to all', set: { thr: 5, skill: 1.5, base: 0.01 }, note: 'The model never takes a trade. It is right about 99% of them and catches no winner at all. Accuracy rewards the common answer.' },
    { label: 'A sharper model', set: { thr: 1.5, skill: 3, base: 0.2 }, note: 'Pull the hills apart and you no longer have to choose: 78% of the trades taken are winners, and 94% of all winners are caught.' },
  ],
  init(g) {
    const zw = 0.42, zl = 0.08, zb = -0.9, parts = { missed: makeRibbon(g, SEC, { color: T.sub, opacity: 0.3 }), skipped: makeRibbon(g, SEC, { color: T.line, opacity: 0.16 }), wrong: makeRibbon(g, SEC, { color: T.mark, opacity: 0.45 }), caught: makeRibbon(g, SEC, { opacity: 0.55 }) };
    const losers = fatLine(g, CURVE, T.sub, 2, 1), winners = fatLine(g, CURVE, 0xffffff, 2.5, 1.3), bar = fatLine(g, 2, 0xffffff, 2, 1.4), wall = makePlane(g, { w: 1.0, d: 0.66, opacity: 0.1, upright: true }); wall.rotation.y = Math.PI / 2;
    thin(g, [[-1, 0, zw + 0.2], [1, 0, zw + 0.2]]); label(g, 'Model score', [0, 0, zw + 0.6], { color: T.ink }); label(g, 'low', [-0.92, 0, zw + 0.36], { size: 0.085 }); label(g, 'high', [0.92, 0, zw + 0.36], { size: 0.085 });
    const lTake = label(g, 'take the trade', [0, 0, 0], { color: T.ink, size: 0.09 }), lSkip = label(g, 'skip', [0, 0, 0], { color: T.ink, size: 0.09 });
    const lWin = label(g, 'winners', [0, 0, zw], { color: T.ink, size: 0.085 }), lLose = label(g, 'losers', [0, 0, zl], { size: 0.085 });
    const trade = fatLine(g, CURVE, 0xffffff, 2.5, 1.3), dot = makePoints(g, 1, { size: 0.2 }), Rx = (r: number) => -0.75 + 1.5 * r, Py = (v: number) => 0.55 + 0.66 * v; // back wall: every possible bar, as precision against recall
    thin(g, [[Rx(0), Py(0), zb], [Rx(1), Py(0), zb]]); thin(g, [[Rx(0), Py(0), zb], [Rx(0), Py(1) + 0.04, zb]]);
    label(g, 'right when it says take', [Rx(0), Py(1) + 0.14, zb], { color: T.ink, size: 0.085 }); label(g, 'winners caught', [Rx(1) + 0.02, Py(0) - 0.09, zb], { color: T.ink, size: 0.085 });
    label(g, '100%', [Rx(0) - 0.14, Py(1), zb], { size: 0.075 });
    return (p, t, rv) => {
      const grow = ease(rv * 1.6), late = ease(rv * 3 - 2), sc = 0.5 / (Math.max(p.base, 1 - p.base) * 0.39894) * grow, xt = X(p.thr);
      const hw = (s: number) => p.base * normPdf(s - p.skill) * sc, hl = (s: number) => (1 - p.base) * normPdf(s) * sc;
      for (let i = 0; i < CURVE; i++) { const s = -3 + 8 * i / (CURVE - 1); losers.set(i, X(s), hl(s), zl); winners.set(i, X(s), hw(s), zw); }
      losers.commit(); winners.commit();
      for (let i = 0; i < SEC; i++) { // each hill is cut in two at the wall
        const a = -3 + (p.thr + 3) * i / (SEC - 1), b = p.thr + (5 - p.thr) * i / (SEC - 1);
        parts.missed.set(i, X(a), hw(a), zw); parts.caught.set(i, X(b), hw(b), zw); parts.skipped.set(i, X(a), hl(a), zl); parts.wrong.set(i, X(b), hl(b), zl);
      }
      Object.values(parts).forEach(r => r.commit());
      wall.position.set(xt, 0.33, 0.25); wall.material.opacity = 0.1 * late; bar.set(0, xt, 0, zw + 0.2); bar.set(1, xt, 0.66, zw + 0.2); bar.commit();
      lTake.position.set(xt + 0.05 + lTake.scale.x / 2, 0.62, zw + 0.2); lSkip.position.set(xt - 0.05 - lSkip.scale.x / 2, 0.62, zw + 0.2);
      lWin.position.set(Math.min(0.95, X(p.skill + 2.3)), 0.1, zw); lLose.position.set(X(0) - 0.1, hl(0) + 0.09, zl);
      bar.line.material.opacity = lTake.material.opacity = lSkip.material.opacity = lWin.material.opacity = lLose.material.opacity = late;
      for (let i = 0; i < CURVE; i++) { // the trade-off curve: slide the bar from low to high
        const { hit, alarm } = rates(p, -3 + 8 * i / (CURVE - 1)), tp = p.base * hit, fp = (1 - p.base) * alarm; trade.set(i, Rx(hit), Py(tp + fp > 1e-9 ? tp / (tp + fp) : 1), zb);
      }
      trade.commit(Math.round(CURVE * ease(rv * 1.5 - 0.3)));
      const { hit, alarm } = rates(p, p.thr), tp = p.base * hit, fp = (1 - p.base) * alarm; dot.set(0, Rx(hit), Py(tp + fp > 1e-9 ? tp / (tp + fp) : 1), zb + 0.01, T.flat.red); dot.commit(late > 0.05 ? 1 : 0);
    };
  },
  read(p) {
    const c = counts(p), P = precision(c.tp, c.fp), R = recall(c.tp, c.fn), F = f1Score(c.tp, c.fp, c.fn), taken = c.tp + c.fp;
    return {
      hero: { v: taken ? pct(P, 0) : 'no trades', k: taken ? 'of the trades you take are real winners (precision)' : 'taken at all, so there is nothing to be right about', tone: taken && P < 0.5 ? 'warn' : '' },
      rows: [
        { k: 'Real winners you catch (recall)', v: pct(R, 0), tone: R < 0.2 ? 'bad' : '' }, { k: 'Both in one number (F1)', v: num(F) },
        { k: 'Trades taken, out of 1,000', v: String(taken) }, { k: 'Take-or-skip calls that are right', v: pct((c.tp + c.tn) / TRADES, 0) },
      ],
      code: `rs = qm.research\nrs.precision(tp=${c.tp}, fp=${c.fp})   # ${num(P, 3)}\nrs.recall(tp=${c.tp}, fn=${c.fn})      # ${num(R, 3)}\nrs.f1_score(${c.tp}, ${c.fp}, ${c.fn})   # ${num(F, 3)}`,
    };
  },
});
