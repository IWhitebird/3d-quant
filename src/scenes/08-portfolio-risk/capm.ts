import * as THREE from 'three';
import { axes, label, fatLine, makeBars, makeMarker, makePlane, makeRibbon } from '../../kit';
import { clamp, ease, damp, rng, uniform, pct, num } from '../../math';
import { alpha, capmExpectedReturn } from '../../qtmath/level08_portfolio_risk';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const N = 26, U = uniform(8), G = rng(31), ZME = 0.62;
const field = Array.from({ length: N }, (_, i) => ({ b: 0.1 + 1.8 * (i + U()) / N, z: -0.9 + 1.15 * U(), a: 0.035 * G() })); // the other stocks: a beta, a place, and a little alpha of their own
const signed = (v: number) => (v >= 0 ? '+' : '−') + pct(Math.abs(v));

export default defineScene({
  id: 'capm', ref: '8.1', nav: 'CAPM', cam: [1.6, 2.0, 4.9],
  title: 'Alpha is the return the market cannot explain',
  tex: String.raw`\begin{gathered}E[R_i]=r_f+\beta_i\,(E[R_m]-r_f)\\[3pt] \alpha=R_i-E[R_i]\end{gathered}`,
  plain: 'Every post is a stock, standing at its <b>beta</b>: how hard it swings with the market. The tilted sheet is fair pay for that risk. A post that ends <b>above</b> the sheet earned <b>alpha</b>; one that stops short (red) was not paid for its risk. Your stock has the marker.',
  controls: [
    { key: 'beta', label: "Your stock's beta", min: 0, max: 2, step: 0.05, value: 1.5, fmt: v => num(v) },
    { key: 'ret', label: 'What it actually returned', min: -0.2, max: 0.4, step: 0.01, value: 0.12, fmt: v => pct(v, 0) },
    { key: 'mkt', label: 'What the market returned', min: -0.1, max: 0.2, step: 0.01, value: 0.08, fmt: v => pct(v, 0) },
    { key: 'rf', label: 'Safe rate (risk-free)', min: 0, max: 0.06, step: 0.005, value: 0.03, fmt: v => pct(v) },
  ],
  tries: [
    { label: 'A roaring market (+20%)', set: { beta: 1.5, ret: 0.12, mkt: 0.2, rf: 0.03 }, note: 'Same 12% return, but the market gave 20%. A stock this risky should have made 28.5%, so its alpha is −16.5%. A good year is not skill.' },
    { label: 'Same 12% from a calm stock', set: { beta: 0.5, ret: 0.12, mkt: 0.08, rf: 0.03 }, note: 'With half the market\'s risk (beta 0.5), fair pay was only 5.5%. The other 6.5% is alpha: return the market cannot explain.' },
    { label: 'Lose 5% in a falling market', set: { beta: 1.5, ret: -0.05, mkt: -0.1, rf: 0.03 }, note: 'The market fell 10%, so a beta-1.5 stock should have lost 16.5%. Losing only 5% is an alpha of +11.5%.' },
  ],
  init(g) {
    const bars = makeBars(g, 2 * N + 2), mk = makeMarker(g), sheet = makeRibbon(g, 2, { color: T.ink, opacity: 0.1 }), zero = makePlane(g, { opacity: 0.045 });
    axes(g, { x: { name: 'Beta (market risk)', lo: '0', hi: '2' }, y: 'Return' });
    const front = fatLine(g, 2, 0xffffff, 3, 1.4), back = fatLine(g, 2, T.line, 1.5, 1);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 20, 14), new THREE.MeshBasicMaterial({ color: T.glow.bone })); g.add(dot);
    const lSafe = label(g, 'safe rate', [0, 0, 0], { size: 0.08 }), lMkt = label(g, 'the market', [0, 0, 0], { color: T.ink, size: 0.085 });
    const lUp = label(g, 'alpha', [0, 0, 0], { color: '#ffffff', size: 0.09 }), lDn = label(g, 'alpha', [0, 0, 0], { color: T.markText, size: 0.09 });
    const lTop = label(g, '20%', [-1.16, 1, -1], { size: 0.075 }), l0 = label(g, '0%', [-1.14, 0, -1], { size: 0.075 }), lBot = label(g, '−5%', [-1.16, 0.02, -1], { size: 0.075 });
    let lo = -0.05, hi = 0.22;
    return (p, t, rv, dt) => {
      const fair = (b: number) => capmExpectedReturn(b, p.rf, p.mkt), f0 = fair(0), f2 = fair(2), mine = fair(p.beta), a = alpha(p.ret, p.beta, p.rf, p.mkt);
      hi = damp(hi, Math.max(0.2, 1.12 * Math.max(f0, f2, p.ret) + 0.07), 6, dt); lo = damp(lo, Math.min(-0.05, 1.12 * Math.min(f0, f2, p.ret) - 0.07), 6, dt); // the return axis stretches to hold whatever is on stage
      const Y = (r: number) => clamp((r - lo) / (hi - lo), 0, 1.06), y0 = Y(0), late = ease(rv * 3 - 2), X = (b: number) => b - 1;
      const post = (i: number, b: number, z: number, r: number, w: number) => { // grey up to fair pay, then the part above (alpha) or the part missing (red)
        const x = X(b), f = fair(b), up = ease(rv * 2.2 - (x + 1) * 0.45), tip = ease(rv * 2.2 - (x + 1) * 0.45 - 0.7), top = y0 + (Y(f) - y0) * up;
        bars.set(i, x, y0, z, w, (Y(f) - y0) * up, w, T.matte.grey); bars.set(i + 1, x, top, z, w * 1.22, (Y(r) - Y(f)) * tip, w * 1.22, r >= f ? T.matte.bone : T.matte.red);
      };
      field.forEach((s, i) => post(2 * i, s.b, s.z, fair(s.b) + s.a, 0.055));
      post(2 * N, p.beta, ZME, p.ret, 0.09); bars.commit();
      sheet.span(0, -1, Y(f0), -1, -1, Y(f0), 1); sheet.span(1, 1, Y(f2), -1, 1, Y(f2), 1); sheet.commit(); sheet.mesh.material.opacity = 0.1 * ease(rv * 2 - 0.6);
      front.set(0, -1, Y(f0), 1); front.set(1, 1, Y(f2), 1); front.commit(Math.round(2 * ease(rv * 2 - 0.4))); back.set(0, -1, Y(f0), -1); back.set(1, 1, Y(f2), -1); back.commit(); back.line.material.opacity = 0.6 * late;
      zero.position.y = y0; l0.position.y = y0; lTop.setText(pct(hi, 0)); lBot.setText(pct(lo, 0).replace('-', '−')); l0.material.opacity = Math.abs(y0 - 0.02) < 0.08 ? 0 : 1;
      dot.position.set(0, Y(p.mkt), 1); dot.scale.setScalar(late + 1e-3);
      lSafe.setText('safe rate ' + pct(p.rf)); lSafe.position.set(-1 + lSafe.scale.x / 2, Y(f0) + (f2 >= f0 ? -0.075 : 0.075), 1);
      lMkt.setText('the market ' + pct(p.mkt, 0).replace('-', '−')); lMkt.position.set(0, Y(p.mkt) + (a < 0 && Math.abs(p.beta - 1) < 0.6 ? 0.1 : -0.1), 1); // below the line, unless a red alpha label needs that spot lSafe.material.opacity = lMkt.material.opacity = late;
      const x = X(p.beta), yr = Y(p.ret), L = a >= 0 ? lUp : lDn; mk.set(x, yr + 0.05, ZME, t);
      L.setText('alpha ' + signed(a)); L.position.set(x + (x > 0.62 ? -1 : 1) * (L.scale.x / 2 + 0.12), (yr + Y(mine)) / 2, ZME);
      lUp.material.opacity = a >= 0 ? late : 0; lDn.material.opacity = a >= 0 ? 0 : late;
    };
  },
  read(p) {
    const fair = capmExpectedReturn(p.beta, p.rf, p.mkt), a = alpha(p.ret, p.beta, p.rf, p.mkt);
    return {
      hero: { v: signed(a), k: 'alpha: what your stock made beyond fair pay for its market risk', tone: a < -0.0005 ? 'bad' : '' },
      rows: [
        { k: 'Fair pay for this much market risk', v: pct(fair) }, { k: 'What the stock actually made', v: pct(p.ret), sw: T.mark },
        { k: 'Extra the market paid over the safe rate', v: pct(p.mkt - p.rf), tone: p.mkt < p.rf ? 'bad' : '' },
      ],
      code: `qm.risk.capm_expected_return(\n    beta_i=${num(p.beta)}, rf=${num(p.rf, 3)},\n    market_return=${num(p.mkt)})   # ${num(fair, 4)}\nqm.risk.alpha(\n    realized_return=${num(p.ret)},\n    beta_i=${num(p.beta)}, rf=${num(p.rf, 3)},\n    market_return=${num(p.mkt)})   # ${num(a, 4)}`,
    };
  },
});
