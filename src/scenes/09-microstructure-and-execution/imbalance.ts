import { label, thin, fatLine, makeBars, makeMarker } from '../../kit';
import { clamp, ease, num, pct } from '../../math';
import { bookImbalance, weightedMid } from '../../qtmath/level09_microstructure';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const BID = 99.98, ASK = 100.02, MAXQ = 40, LI = 0.55, W = 0.4, XC = LI + W / 2, Z0 = 0.55, DQ = 1.5 / MAXQ; // LI: where the bid and ask prices sit; Z0: the head of both queues; DQ: floor taken by 100 shares
const shares = (v: number) => (Math.round(v) * 100).toLocaleString('en-US');

export default defineScene({
  id: 'imbalance', ref: '9.2', nav: 'Book imbalance', cam: [0.6, 2.9, 4.6],
  title: 'The price leans toward the shorter queue',
  tex: String.raw`I=\tfrac{Q_b}{Q_b+Q_a}\quad P_w=\dfrac{P_b\,Q_a+P_a\,Q_b}{Q_b+Q_a}`,
  plain: 'Two queues at the best prices: shares waiting to buy on the left, shares waiting to sell on the right. Each block is 100 shares. Run a line from the back of each queue to the front of the other: <b>where the lines cross is the fair price</b>. It always sits nearer the <b>shorter</b> queue, the one that will be used up first.',
  controls: [
    { key: 'bid', label: 'Shares waiting to buy', min: 1, max: MAXQ, step: 1, value: 10, fmt: shares },
    { key: 'ask', label: 'Shares waiting to sell', min: 1, max: MAXQ, step: 1, value: 30, fmt: shares },
  ],
  tries: [
    { label: 'Buyers pile in (3,000 against 1,000)', set: { bid: 30, ask: 10 }, note: 'Now 75% of the waiting shares are buyers. The short sell queue will run out first, so fair value moves up to $100.01.' },
    { label: 'An even book', set: { bid: 20, ask: 20 }, note: 'Equal queues: the lines cross dead centre and fair value is the plain mid, $100.00.' },
    { label: 'One last seller', set: { bid: 30, ask: 1 }, note: 'A single 100-share offer stands between the buyers and a higher price. Fair value sits almost on the ask, at $100.019.' },
  ],
  init(g) {
    const bars = makeBars(g, MAXQ * 2), b1 = fatLine(g, 2, 0xffffff, 2.5, 1.4), b2 = fatLine(g, 2, 0xffffff, 2.5, 1.4), drop = fatLine(g, 2, T.mark, 2, 1.1), mk = makeMarker(g), ZR = Z0 + 0.13;
    thin(g, [[-LI, 0, ZR], [LI, 0, ZR]]); [-LI, 0, LI].forEach(x => thin(g, [[x, 0, ZR - 0.06], [x, 0, ZR + 0.06]])); // the price ruler: bid, mid, ask
    label(g, 'best bid $99.98', [-XC - 0.02, 0, ZR + 0.2], { color: T.ink, size: 0.085 }); label(g, 'best ask $100.02', [XC + 0.02, 0, ZR + 0.2], { color: T.ink, size: 0.085 }); label(g, 'mid', [0, 0, ZR + 0.16], { size: 0.075 });
    const lB = label(g, 'buy', [0, 0, 0], { color: T.ink, size: 0.095 }), lA = label(g, 'sell', [0, 0, 0], { color: T.ink, size: 0.095 }), lF = label(g, 'fair value', [0, 0, 0], { color: T.markText, size: 0.095 });
    return (p, t, rv) => {
      const grow = ease(rv * 1.6), qb = p.bid * grow, qa = p.ask * grow, Lb = qb * DQ, La = qa * DQ, late = ease(rv * 3 - 1.8);
      for (let j = 0; j < MAXQ; j++) { // each block is 100 shares; the head of the queue is at the front, where trades happen
        const fb = clamp(qb - j), fa = clamp(qa - j), z = Z0 - (j + 0.5) * DQ;
        if (fb > 0) bars.set(j, -XC, 0, z, W, 0.16 * fb, DQ * 0.8, T.matte.bone); else bars.hide(j);
        if (fa > 0) bars.set(MAXQ + j, XC, 0, z, W, 0.16 * fa, DQ * 0.8, T.matte.grey); else bars.hide(MAXQ + j);
      }
      bars.commit();
      const xs = LI * (p.bid - p.ask) / (p.bid + p.ask), zs = Z0 - Lb * La / (Lb + La || 1); // the crossing is the size-weighted mid, exactly
      b1.set(0, -LI, 0.01, Z0 - Lb); b1.set(1, LI, 0.01, Z0); b1.commit(); b2.set(0, LI, 0.01, Z0 - La); b2.set(1, -LI, 0.01, Z0); b2.commit();
      drop.set(0, xs, 0.012, zs); drop.set(1, xs, 0.012, ZR); drop.commit(); b1.line.material.opacity = b2.line.material.opacity = drop.line.material.opacity = late;
      mk.set(xs, 0.06, zs, t);
      lB.setText(shares(p.bid) + ' to buy'); lA.setText(shares(p.ask) + ' to sell'); lF.setText('fair value $' + weightedMid(BID, ASK, p.bid, p.ask).toFixed(3));
      lB.position.set(-XC, 0.26, Z0 - Lb - 0.14); lA.position.set(XC, 0.26, Z0 - La - 0.14); lF.position.set(xs, 0, ZR + 0.46); lF.material.opacity = late; // queue sizes float behind each queue, fair value is read off the ruler
    };
  },
  read(p) {
    const I = bookImbalance(p.bid, p.ask), w = weightedMid(BID, ASK, p.bid, p.ask), lean = (w - 100) * 100, b = Math.round(p.bid) * 100, a = Math.round(p.ask) * 100;
    return {
      hero: { v: pct(I, 0), k: `of the waiting shares are buyers. ${I > 0.55 ? 'The short sell queue runs out first, so the price leans up' : I < 0.45 ? 'The short buy queue runs out first, so the price leans down' : 'An even book: no lean either way'}` },
      rows: [
        { k: 'Plain mid', v: '$100.000' }, { k: 'Fair value (weighted mid)', v: '$' + w.toFixed(3), sw: T.mark },
        { k: 'Lean against the plain mid', v: (lean < -0.005 ? '−' : '+') + num(Math.abs(lean)) + '¢' }, { k: 'Next move is more likely', v: I > 0.55 ? 'up' : I < 0.45 ? 'down' : 'either way' },
      ],
      code: `qm.book_imbalance(${b}, ${a})   # ${num(I, 3)}\nqm.microstructure.weighted_mid(\n    99.98, 100.02, ${b}, ${a})   # ${w.toFixed(3)}`,
    };
  },
});
