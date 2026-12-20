import * as THREE from 'three';
import { label, thin, fatLine, makeBars, makePlane } from '../../kit';
import { ease, damp, pct, num } from '../../math';
import { famaFrenchExpectedExcess } from '../../qtmath/level08_portfolio_risk';
import { T } from '../../theme';
import { defineScene } from '../../scene';
import type { Vec3 } from '../../scene';

const MKT = 0.06, SMB = 0.02, HML = 0.03; // what each kind of risk has paid per year over the safe rate (the reference repo's example)
const signed = (v: number) => (v >= 0 ? '+' : '−') + pct(Math.abs(v));

export default defineScene({
  id: 'fama-french', ref: '8.2', nav: 'Fama-French', cam: [-1.3, 1.9, 4.2],
  title: 'Much of what looks like alpha is a tilt you can buy',
  tex: String.raw`R_i-r_f=\alpha+b\,\mathrm{MKT}+s\,\mathrm{SMB}+h\,\mathrm{HML}`,
  plain: 'Three kinds of risk are known to pay: owning the <b>market</b>, owning <b>small</b> companies, and owning <b>cheap</b> ("value") ones. On the left, three bars and an arrow show how much of each a fund carries. On the right its return builds up from those three, block by block. Only what is left on top is <b>alpha</b>.',
  controls: [
    { key: 'b', label: 'Market loading (b)', min: 0, max: 2, step: 0.05, value: 1, fmt: v => num(v) },
    { key: 's', label: 'Small-company tilt (s)', min: -0.5, max: 1.5, step: 0.05, value: 0.5, fmt: v => num(v) },
    { key: 'h', label: 'Value tilt (h)', min: -0.5, max: 1.5, step: 0.05, value: 0.3, fmt: v => num(v) },
    { key: 'ret', label: 'Fund return over the safe rate', min: 0, max: 0.2, step: 0.005, value: 0.1, fmt: v => pct(v) },
  ],
  tries: [
    { label: 'A small-cap value fund', set: { b: 1, s: 1, h: 0.8, ret: 0.105 }, note: 'Measured against the market alone this fund shows 4.5% of alpha. Count its small-cap and value tilts and 0.1% is left. The "skill" was a tilt you can buy cheaply.' },
    { label: 'A plain index fund', set: { b: 1, s: 0, h: 0, ret: 0.06 }, note: 'Pure market exposure and nothing else: 6% of pay, exactly zero alpha.' },
    { label: 'A growth stock (negative value tilt)', set: { b: 1.2, s: 0, h: -0.4, ret: 0.09 }, note: 'Expensive growth stocks load negatively on value, which lowers fair pay to 6.0%. Making 9% is then a real 3.0% of alpha.' },
  ],
  init(g) {
    // left: factor space. Market runs along x, small companies toward you, value up. One unit of loading is U long.
    const O: Vec3 = [-1, 0.3, -0.6], U = 0.5, TH = 0.11, P = (b: number, h: number, s: number): Vec3 => [O[0] + U * b, O[1] + U * h, O[2] + U * s];
    const plate = makePlane(g, { w: 2 * U, d: 2 * U, opacity: 0.05 }); plate.position.set(O[0] + U, O[1], O[2] + U / 2);
    thin(g, [P(0, 0, 0), P(2.12, 0, 0)]); thin(g, [P(0, 0, -0.5), P(0, 0, 1.62)]); thin(g, [P(0, -0.5, 0), P(0, 1.62, 0)]);
    [[P(2, 0, -0.5), P(2, 0, 1.5)], [P(0, 0, 1.5), P(2, 0, 1.5)], [P(0, 0, -0.5), P(2, 0, -0.5)], [P(1, 0, -0.5), P(1, 0, 1.5)], [P(0, 0, 1), P(2, 0, 1)]].forEach(l => thin(g, l, T.line, 0.22));
    label(g, 'market', [O[0] + 1.5 * U, O[1] + 0.03, P(0, 0, -0.5)[2] - 0.16], { color: T.ink, size: 0.09 }); label(g, 'small companies', [O[0] + 0.1, O[1] - 0.09, P(0, 0, 1.62)[2] + 0.06], { color: T.ink, size: 0.09 }); label(g, 'value', [O[0], P(0, 1.62, 0)[1] + 0.09, O[2]], { color: T.ink, size: 0.09 });
    label(g, '1', [P(1, 0, 0)[0], O[1] - 0.07, P(0, 0, -0.5)[2]], { size: 0.065 }); label(g, '2', [P(2, 0, 0)[0], O[1] - 0.07, P(0, 0, -0.5)[2]], { size: 0.065 }); label(g, '1', [O[0] - 0.08, P(0, 1, 0)[1], O[2]], { size: 0.065 }); label(g, '1', [P(2, 0, 0)[0] + 0.07, O[1], P(0, 0, 1)[2]], { size: 0.065 });
    const tones = [T.matte.bone.clone().multiplyScalar(0.8), T.matte.grey, T.matte.grey.clone().multiplyScalar(0.62)]; // market, size, value: the same three tones on both sides
    const gauge = makeBars(g, 3), arrow = fatLine(g, 2, 0xffffff, 5, 1.45), legs = [0, 1].map(() => fatLine(g, 2, T.line, 1.3, 0.9)), shade = fatLine(g, 2, T.line, 1.2, 0.7);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.13, 20).translate(0, -0.065, 0), new THREE.MeshBasicMaterial({ color: T.flat.bone.clone().multiplyScalar(1.15) })); g.add(tip);
    const lFund = label(g, 'the fund', [0, 0, 0], { color: '#ffffff', size: 0.09 }), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
    // right: the fund's return, built up block by block
    const xs = [0.1, 0.43, 0.76, 1.09], zw = 0.5, w = 0.27, bars = makeBars(g, 4), steps = [0, 1, 2].map(() => fatLine(g, 2, T.line, 1.2, 0.9));
    ['market', 'size', 'value', 'alpha'].forEach((s, i) => label(g, s, [xs[i], 0, zw + 0.22], { size: 0.075, color: i === 3 ? T.ink : T.sub }));
    const made = fatLine(g, 2, T.mark, 2, 1.1), lMade = label(g, 'the fund made', [0, 0, 0], { color: T.markText, size: 0.085 });
    const lUp = label(g, 'alpha', [0, 0, 0], { color: '#ffffff', size: 0.09 }), lDn = label(g, 'alpha', [0, 0, 0], { color: T.markText, size: 0.09 });
    let scale = 7;
    return (p, t, rv, dt) => {
      const e = ease(rv * 1.6), late = ease(rv * 3 - 2), b = p.b * e, s = p.s * e, h = p.h * e, c = P(b, h, s);
      gauge.set(0, O[0] + U * b / 2, O[1] - TH / 2, O[2], Math.max(U * b, 1e-4), TH, TH, tones[0]); // how much market
      gauge.set(1, O[0], O[1] - TH / 2, O[2] + U * s / 2, TH, TH, Math.max(Math.abs(U * s), 1e-4), tones[1]); // how much small-company tilt
      gauge.set(2, O[0], O[1], O[2], TH, U * h, TH, tones[2]); gauge.commit(); // how much value tilt (hangs down when negative)
      legs[0].set(0, ...P(b, 0, 0)); legs[0].set(1, ...P(b, 0, s)); legs[1].set(0, ...P(b, 0, s)); legs[1].set(1, ...c); legs.forEach(l => { l.commit(); l.line.material.opacity = 0.8; });
      shade.set(0, ...O); shade.set(1, ...P(b, 0, s)); shade.commit(); arrow.set(0, ...O); arrow.set(1, ...c); arrow.commit();
      dir.set(c[0] - O[0], c[1] - O[1], c[2] - O[2]); tip.visible = dir.length() > 0.04; if (tip.visible) { tip.quaternion.setFromUnitVectors(up, dir.normalize()); tip.position.set(...c); }
      lFund.position.set(c[0], c[1] + 0.12, c[2]); lFund.material.opacity = late;
      const parts = [p.b * MKT, p.s * SMB, p.h * HML], model = famaFrenchExpectedExcess(0, p.b, p.s, p.h, MKT, SMB, HML), al = p.ret - model; let lv = 0;
      scale = damp(scale, 0.82 / Math.max(p.ret, model, 0.04), 6, dt); const YR = (r: number) => Math.max(r, 0) * scale; // the blocks stretch to fill the height
      [...parts, al].forEach((v, i) => { // each block starts where the last one ended
        const k = ease(rv * 3 - 0.6 - i * 0.45), next = lv + v * k;
        bars.set(i, xs[i], YR(lv), zw, w, YR(next) - YR(lv), w, i < 3 ? tones[i] : al >= 0 ? T.matte.bone : T.matte.red);
        if (i < 3) { steps[i].set(0, xs[i] - w / 2, YR(next), zw); steps[i].set(1, xs[i + 1] + w / 2, YR(next), zw); steps[i].commit(); steps[i].line.material.opacity = 0.7 * k; }
        lv = next;
      });
      bars.commit();
      const ym = YR(p.ret), L = al >= 0 ? lUp : lDn; made.set(0, xs[0] - 0.18, ym, zw); made.set(1, xs[3] + 0.16, ym, zw); made.commit(); made.line.material.opacity = late;
      lMade.setText('the fund made ' + pct(p.ret)); lMade.position.set(xs[0] - 0.18 + lMade.scale.x / 2, ym + 0.08, zw); lMade.material.opacity = late;
      L.setText('alpha ' + signed(al)); L.position.set(xs[3], Math.max(ym, YR(model)) + 0.09, zw); // above its block, clear of the line
      lUp.material.opacity = al >= 0 ? late : 0; lDn.material.opacity = al >= 0 ? 0 : late;
    };
  },
  read(p) {
    const model = famaFrenchExpectedExcess(0, p.b, p.s, p.h, MKT, SMB, HML), a = p.ret - model, naive = p.ret - p.b * MKT;
    return {
      hero: { v: signed(a), k: 'alpha left once market, size and value are paid for', tone: a < -0.0005 ? 'bad' : '' },
      rows: [
        { k: 'Market pay (b × 6%)', v: pct(p.b * MKT) }, { k: 'Small-company pay (s × 2%)', v: pct(p.s * SMB) }, { k: 'Value pay (h × 3%)', v: pct(p.h * HML) },
        { k: 'Alpha against the market alone', v: signed(naive), tone: naive - a > 0.01 ? 'warn' : '' },
      ],
      code: `qm.risk.fama_french_expected_excess(\n    alpha_i=0, b=${num(p.b)}, s=${num(p.s)}, h=${num(p.h)},\n    mkt=0.06, smb=0.02, hml=0.03)   # ${num(model, 4)}\n# what the fund made minus that:\n# alpha = ${num(p.ret, 3)} - ${num(model, 4)} = ${num(a, 4)}`,
    };
  },
});
