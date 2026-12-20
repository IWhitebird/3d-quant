import { label, thin, fatLine, makePoints, makeRibbon, makePlane } from '../../kit';
import { clamp, ease, damp, rng, pct, num, usd } from '../../math';
import { gamma, gammaPnl, breakevenMove } from '../../qtmath/level07_derivatives';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const S = 100, K = 100, R = 0.05, EXP = 1, DAYS = 252, DT = 1 / DAYS, SPAN = 4, Y0 = 0.25, P0 = 0.22; // $4 of move across the floor; Y0 is the zero-profit level
const G = rng(31), raw = Float64Array.from({ length: DAYS }, G), shock = raw.map(v => v / Math.sqrt(raw.reduce((a, b) => a + b * b, 0) / DAYS)); // rescaled so the year's realized volatility is exactly the slider's
const signed = (v: number, d = 2) => (v < 0 ? '−' : '+') + usd(Math.abs(v), d);
function year(p: { imp: number; real: number }) { // one year of owning a delta-hedged option: each day's stock move, and the profit that move brings
  const g = gamma(S, K, R, p.imp, EXP), be = breakevenMove(p.imp, S, DT), move = new Float64Array(DAYS), pnl = new Float64Array(DAYS); let total = 0, wins = 0;
  for (let i = 0; i < DAYS; i++) { move[i] = S * p.real * Math.sqrt(DT) * shock[i]; pnl[i] = 0.5 * g * (move[i] ** 2 - be ** 2); total += pnl[i]; if (pnl[i] > 0) wins++; }
  return { g, be, move, pnl, total, wins };
}

export default defineScene({
  id: 'gamma-pnl', ref: '7.5', nav: 'Gamma P&L', cam: [-2.5, 2.3, 4.5],
  title: 'Big moves pay, quiet days cost',
  tex: String.raw`\text{P\&L}\approx\tfrac12\,\Gamma S^2\big(\sigma_{\text{realized}}^2-\sigma_{\text{implied}}^2\big)\,dt`,
  plain: 'You own an option and hedge away its direction, so only the <b>size</b> of each day’s move matters. Every dot is one trading day: a quiet day sits in the red dip and costs that day’s rent, a big move either way climbs out and pays. <b>Implied</b> volatility sets the rent, <b>realized</b> volatility sets the moves. The back wall adds up the year.',
  controls: [
    { key: 'real', label: 'Realized volatility (what happens)', min: 0.05, max: 0.6, step: 0.01, value: 0.3, fmt: v => pct(v, 0) },
    { key: 'imp', label: 'Implied volatility (what you paid)', min: 0.15, max: 0.5, step: 0.01, value: 0.2, fmt: v => pct(v, 0) },
  ],
  tries: [
    { label: 'A dead-quiet market (5%)', set: { real: 0.05, imp: 0.2 }, note: 'The stock barely moves, so nearly every day lands in the red dip and you just pay the rent: $3.52 lost per option over the year.' },
    { label: 'You get exactly what you paid for', set: { real: 0.2, imp: 0.2 }, note: 'Realized equals implied: the wins on big days exactly cover the rent on quiet ones, and the year ends at $0.00.' },
    { label: 'Pay up for the option (40%)', set: { real: 0.3, imp: 0.4 }, note: 'The same 30% of movement, but now the stock must beat $2.52 a day. Most days fall short and the year loses $3.31 per option.' },
  ],
  init(g) {
    const N = 61, ZW = -1.3, YW = 0.55, Y = (v: number) => Math.min(Y0 + v / P0, 1.15), sheet = makeRibbon(g, N, { opacity: 0.13 }), curve = fatLine(g, N, 0xffffff, 3, 1.4), dip = fatLine(g, 21, T.mark, 3.5, 1.1);
    const dots = makePoints(g, DAYS, { size: 0.06 }), zero = makePlane(g, { opacity: 0.05 }), strip = makePlane(g, { w: 1, color: T.mark, opacity: 0.1 }), rails = [fatLine(g, 2, T.ink, 1.5, 1), fatLine(g, 2, T.ink, 1.5, 1)];
    zero.position.y = Y0; strip.position.y = Y0 + 0.002;
    thin(g, [[-1, Y0, 1], [1, Y0, 1]], T.line, 0.6); thin(g, [[-1, 0, 1], [-1, 1.1, 1]]); thin(g, [[-1, 0, 1], [1, 0, 1]]);
    label(g, 'Profit that day', [-1, 1.2, 1], { color: T.ink }); label(g, '$0', [-1.12, Y0, 1], { size: 0.08 });
    label(g, 'The stock’s move that day', [0, 0, 1.48], { color: T.ink });
    const lBe = [label(g, '−$1.26', [0, 0, 1.14], { size: 0.08, color: T.ink }), label(g, '+$1.26', [0, 0, 1.14], { size: 0.08, color: T.ink })];
    // the back wall: every day's profit added up over the year
    const wall = fatLine(g, DAYS + 1, 0xffffff, 2.5, 1.3), area = makeRibbon(g, DAYS + 1, { opacity: 0.2 }), cum = new Float64Array(DAYS + 1), lTot = label(g, '$0', [1, YW, ZW], { size: 0.095, color: '#ffffff' });
    thin(g, [[-1, YW, ZW], [1, YW, ZW]], T.line, 0.5); thin(g, [[-1, 0, ZW], [1, 0, ZW]], T.line, 0.4); thin(g, [[-1, 0, ZW], [-1, 1.05, ZW]], T.line, 0.4);
    label(g, 'Running total for the year', [0, 1.2, ZW], { color: T.ink }); label(g, 'day 1', [-1, -0.07, ZW], { size: 0.075 }); label(g, 'day 252', [1, -0.07, ZW], { size: 0.075 });
    let range = 0;
    return (p, t, rv, dt) => {
      const q = year(p), xb = q.be / SPAN, f = (x: number) => 0.5 * q.g * ((x * SPAN) ** 2 - q.be ** 2), late = ease(rv * 3 - 2), grow = ease(rv * 1.5);
      for (let i = 0; i < N; i++) { const x = -1 + 2 * i / (N - 1), v = f(x), y = Y0 + (Y(v) - Y0) * grow; sheet.span(i, x, y, -1, x, y, 1, v < 0 ? T.flat.red : T.flat.bone); curve.set(i, x, y, 1); }
      sheet.commit(); curve.commit();
      for (let i = 0; i <= 20; i++) { const x = xb * (i / 10 - 1); dip.set(i, x, Y0 + (Y(f(x)) - Y0) * grow, 1.004); } // the stretch where a day loses money
      dip.commit(); strip.scale.x = 2 * xb; strip.material.opacity = 0.1 * late;
      rails.forEach((r, k) => { const x = k ? xb : -xb; r.set(0, x, Y0, -1); r.set(1, x, Y0, 1); r.commit(); r.line.material.opacity = 0.55 * late; lBe[k].setText((k ? '+' : '−') + usd(q.be)); lBe[k].position.x = x; lBe[k].material.opacity = late; });
      const shownDays = Math.round(DAYS * ease(rv * 1.3 - 0.2)); let big = 0; cum[0] = 0;
      for (let i = 0; i < DAYS; i++) {
        const x = clamp(q.move[i] / SPAN, -1.03, 1.03), z = -0.98 + 1.96 * i / (DAYS - 1);
        dots.set(i, x, Y0 + (Y(q.pnl[i]) - Y0) * grow + 0.014, z, q.pnl[i] > 0 ? T.flat.bone : T.flat.red);
        cum[i + 1] = cum[i] + q.pnl[i]; big = Math.max(big, Math.abs(cum[i + 1]));
      }
      dots.commit(shownDays);
      range = range ? damp(range, Math.max(3, big * 1.15), 6, dt) : Math.max(3, big * 1.15);
      const tone = q.total < -0.005 ? T.flat.red : T.flat.bone;
      for (let i = 0; i <= DAYS; i++) { const x = -1 + 2 * i / DAYS, y = YW + 0.45 * clamp(cum[i] / range, -1, 1); wall.set(i, x, y, ZW); area.span(i, x, y, ZW, x, YW, ZW, tone); }
      wall.commit(shownDays + 1); area.commit(shownDays + 1); wall.line.material.color.copy(q.total < -0.005 ? T.glow.red : T.glow.bone);
      const yEnd = YW + 0.45 * clamp(q.total / range, -1, 1); lTot.setText(signed(q.total)); lTot.position.set(1.06 + lTot.scale.x / 2, yEnd, ZW); lTot.material.opacity = late;
    };
  },
  read(p) {
    const q = year(p), day = gammaPnl(q.g, S, p.real, p.imp, DT);
    return {
      hero: { v: signed(day, 4), k: 'average profit per option, per day', tone: day < -1e-6 ? 'bad' : '' },
      rows: [
        { k: 'Move the stock must beat each day', v: '±' + usd(q.be) }, { k: 'Days that beat it this year', v: `${q.wins} of ${DAYS}` },
        { k: 'Rent on a day with no move', v: signed(gammaPnl(q.g, S, 0, p.imp, DT), 4), tone: 'bad', sw: T.mark }, { k: 'Total for the year, per option', v: signed(q.total), tone: q.total < -0.005 ? 'bad' : 'good' },
      ],
      code: `d = qm.derivatives\ng = qm.gamma(100, 100, 0.05, ${num(p.imp)}, 1)\nd.gamma_pnl(g, 100, ${num(p.real)}, ${num(p.imp)},\n    1/252)                   # ${num(day, 4)}\nd.breakeven_move(${num(p.imp)}, 100,\n    1/252)                   # ${num(q.be)}`,
    };
  },
});
