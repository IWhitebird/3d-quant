import * as THREE from 'three';
import { label, thin, fatLine, makeMarker, makeRibbon } from '../../kit';
import { ease, lerp, pct, num } from '../../math';
import { itoDrift } from '../../qtmath/level06_stochastic_calculus';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const KIND = { // each curve as a function of r = S / S0, with its slope f_x and bend f_xx at r = 1; lo and hi are its range over r = 0.5 .. 1.5
  line: { name: 'S', g: (r: number) => r - 1, fx: 1, fxx: 0, lo: -0.5, hi: 0.5, base: 0.62, ref: 1 },
  log: { name: 'ln S', g: (r: number) => Math.log(r), fx: 1, fxx: -1, lo: Math.log(0.5), hi: Math.log(1.5), base: 0.86, ref: 0.12 },
  square: { name: 'S²', g: (r: number) => r * r - 1, fx: 2, fxx: 2, lo: -0.75, hi: 1.25, base: 0.32, ref: 0.21 },
};
const Y = (k: keyof typeof KIND, r: number) => 0.05 + 0.75 * (KIND[k].g(r) - KIND[k].lo) / (KIND[k].hi - KIND[k].lo); // height of the curve on the stage
const rise = (k: keyof typeof KIND, total: number) => Math.sign(total) * 0.5 * Math.sqrt(Math.abs(total) / KIND[k].ref); // the back chart is magnified (and compressed), or a 2% drift would be a hairline
function shake(kind: keyof typeof KIND, sigma: number, steps: number) { // one step of the year: an equal shake up and down in S, and what it does to the height on the curve
  const K = KIND[kind], m = Math.round(steps), a = sigma / Math.sqrt(m), up = K.g(1 + a), dn = K.g(1 - a);
  return { K, m, a, up, dn, gap: (up + dn) / 2, ito: itoDrift(0, K.fx, K.fxx, 0, sigma) };
}
const signed = (v: number, d = 2) => Math.abs(v) < 5e-7 ? pct(0, d) : (v < 0 ? '−' : '+') + pct(Math.abs(v), d);

export default defineScene({
  id: 'ito', ref: '6.4', nav: "Itô's lemma", cam: [2.6, 2.5, 4.5],
  title: 'Shake a curve and its average drifts',
  tex: String.raw`df=\big(\mu f_x+\tfrac12\sigma^2 f_{xx}\big)\,dt+\sigma f_x\,dW`,
  plain: 'The ball is a stock price shaking <b>equally</b> up and down. Its height on the curve is ln S, the scale growth is measured on. Because the curve bends, equal shakes give <b>unequal moves</b>: the rise is smaller than the fall. The chart behind adds up that shortfall, step after step. It is Itô\'s extra term.',
  controls: [
    { key: 'kind', type: 'seg', value: 'log', label: 'Which curve', options: [['line', 'Straight line'], ['log', 'ln S'], ['square', 'S²']] },
    { key: 'sigma', label: 'Volatility (size of the shake)', min: 0.05, max: 0.45, step: 0.01, value: 0.2, fmt: v => pct(v, 0) },
    { key: 'm', label: 'Steps the year is cut into', min: 1, max: 24, step: 1, value: 1, fmt: v => String(Math.round(v)) },
  ],
  tries: [
    { label: 'A straight line instead', set: { kind: 'line', sigma: 0.2, m: 1 }, note: 'No bend, no gap: the shake up and the shake down are both 20%, so the average stays put. Ordinary calculus is enough.' },
    { label: 'Cut the year into 12 steps', set: { kind: 'log', sigma: 0.2, m: 12 }, note: 'Each shake is smaller and its gap shrinks to −0.17%. But there are 12 of them, and 12 × −0.17% is still −2.0%. The term never goes away.' },
    { label: 'A curve that bends up (S²)', set: { kind: 'square', sigma: 0.2, m: 1 }, note: 'Now the rise beats the fall, so the average lands above: +4% a year. The bend of the curve decides the sign.' },
  ],
  init(g) {
    const zf = 0.62, zb = -1, xa = -0.9, xb = 0.9, NC = 81, X = (r: number) => (r - 1) * 2;
    const curtain = makeRibbon(g, NC, { opacity: 0.1 }), curve = fatLine(g, NC, 0xffffff, 3, 1.35);
    const guides = [0, 1, 2, 3, 4].map(() => fatLine(g, 2, T.line, 1.2, 1)), swing = fatLine(g, 2, 0xffffff, 3, 1.3), upSeg = fatLine(g, 2, 0xffffff, 6, 1.3), dnSeg = fatLine(g, 2, T.mark, 6, 1.1);
    const level = fatLine(g, 2, 0xffffff, 1.8, 1.25), lost = makeRibbon(g, 49, { color: T.mark, opacity: 0.28 }), stair = fatLine(g, 49, T.mark, 3, 1.1), mk = makeMarker(g);
    const onWall = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 12), new THREE.MeshBasicMaterial({ color: T.glow.bone })); g.add(onWall);
    thin(g, [[-1, 0, zf], [1, 0, zf]]); thin(g, [[-1, 0, zf], [-1, 0.9, zf]]);
    thin(g, [[xa, 0.14, zb], [xa, 1.04, zb]], T.line, 0.4); thin(g, [[xa, 0.14, zb], [xb, 0.14, zb]], T.line, 0.4); thin(g, [[xb, 0.14, zb], [xb, 1.04, zb]], T.line, 0.2);
    label(g, 'Stock price', [0, 0, zf + 0.5], { color: T.ink }); label(g, '$50', [-1, 0, zf + 0.32], { size: 0.08 }); label(g, '$150', [1, 0, zf + 0.32], { size: 0.08 });
    label(g, 'The average height, over one year', [0, 1.2, zb], { color: T.ink }); label(g, 'today', [xa, 0.06, zb], { size: 0.08 }); label(g, 'year end', [xb, 0.06, zb], { size: 0.08 });
    const lName = label(g, 'ln S', [-1, 1, zf], { color: T.ink }), lL = label(g, '−$20', [0, 0, 0], { size: 0.085 }), lR = label(g, '+$20', [0, 0, 0], { size: 0.085 });
    const lUp = label(g, '+18.2%', [0, 0, 0], { color: T.ink, size: 0.085 }), lDn = label(g, '−22.3%', [0, 0, 0], { color: T.markText, size: 0.085 });
    const lFlat = label(g, 'ordinary calculus expects no drift', [0, 0, 0], { color: T.ink, size: 0.085 }), lIto = label(g, 'Itô', [0, 0, 0], { color: T.markText, size: 0.1 });
    let cur: keyof typeof KIND = 'log', prev: keyof typeof KIND = 'log', mix = 1;
    return (p, t, rv, dt) => {
      if (p.kind !== cur) { prev = cur; cur = p.kind; mix = 0; } // one curve melts into the next
      mix = Math.min(1, mix + dt / 0.7); const w = ease(mix), y = (r: number) => lerp(Y(prev, r), Y(cur, r), w), s = shake(cur, p.sigma, p.m), s0 = shake(prev, p.sigma, p.m), late = ease(rv * 3 - 2);
      for (let i = 0; i < NC; i++) { const r = 0.5 + i / (NC - 1), h = y(r); curve.set(i, X(r), h, zf); curtain.set(i, X(r), h, zf); }
      const drawn = Math.round(NC * ease(rv * 1.5)); curve.commit(drawn); curtain.commit(drawn);
      const a = s.a, rt = 1 + a * Math.sin(t * 2.4), yb = y(rt), yu = y(1 + a), yd = y(1 - a), yc = y(1), xu = X(1 + a), xd = X(1 - a); // the ball swings between the two ends of the shake
      mk.set(X(rt), yb, zf, t); onWall.position.set(-1, yb, zf);
      [[X(rt), yb, -1, yb], [xu, 0, xu, yu], [xd, 0, xd, yd], [xu, yu, -1, yu], [xd, yd, -1, yd]].forEach(([x1, y1, x2, y2], i) => { guides[i].set(0, x1, y1, zf); guides[i].set(1, x2, y2, zf); guides[i].commit(); guides[i].line.material.opacity = 0.6 * late; });
      swing.set(0, xd, 0.006, zf); swing.set(1, xu, 0.006, zf); swing.commit();
      upSeg.set(0, -1, yc, zf); upSeg.set(1, -1, yu, zf); upSeg.commit(); dnSeg.set(0, -1, yd, zf); dnSeg.set(1, -1, yc, zf); dnSeg.commit(); // the rise and the fall, end to end on the left axis
      lUp.setText(signed(s.up, 1)); lDn.setText(signed(s.dn, 1)); lName.setText(s.K.name);
      lUp.position.set(-1.07 - lUp.scale.x / 2, Math.max((yc + yu) / 2, yc + 0.06), zf); lDn.position.set(-1.07 - lDn.scale.x / 2, Math.min((yc + yd) / 2, yc - 0.06), zf);
      const dollars = '$' + num(100 * a, a < 0.095 ? 1 : 0), off = Math.max(xu, 0.2); lL.setText('−' + dollars); lR.setText('+' + dollars); lL.position.set(-off, 0, zf + 0.15); lR.position.set(off, 0, zf + 0.15);
      const m = s.m, base = lerp(s0.K.base, s.K.base, w), total = lerp(rise(prev, m * s0.gap), rise(cur, m * s.gap), w), side = total > 0 ? 1 : -1; // the back chart: every step's shortfall stacks on the last
      for (let k = 0; k < 49; k++) { const j = Math.min(k, 2 * m), x = xa + (xb - xa) * Math.ceil(j / 2) / m, h = base + total * Math.floor(j / 2) / m; stair.set(k, x, h, zb); lost.set(k, x, h, zb, base); }
      stair.commit(); lost.commit(); level.set(0, xa, base, zb + 0.004); level.set(1, xb, base, zb + 0.004); level.commit(); // drawn just in front, so the level stays visible where the first step runs along it
      lIto.setText('Itô: ' + signed(m * s.gap)); lIto.position.set(xb - lIto.scale.x / 2, base + total + side * 0.09, zb); lFlat.position.set(xa + lFlat.scale.x / 2 + 0.04, base - side * 0.08, zb);
      [stair.line, level.line, upSeg.line, dnSeg.line, swing.line].forEach(l => { l.material.opacity = late; }); lost.mesh.material.opacity = 0.28 * late;
      [lUp, lDn, lL, lR, lFlat, lIto].forEach(l => { l.material.opacity = late; });
    };
  },
  read(p) {
    const s = shake(p.kind, p.sigma, p.m), K = s.K;
    return {
      hero: { v: signed(s.ito), k: "a year: the drift that ordinary calculus misses (Itô's term, ½σ²f″)", tone: s.ito < 0 ? 'bad' : '' },
      rows: [
        { k: 'One shake up lifts the height by', v: signed(s.up) }, { k: 'The same shake down drops it by', v: signed(s.dn), tone: 'bad' },
        { k: 'Their average: the gap per step', v: signed(s.gap) }, { k: 'Gap per step × steps in the year', v: signed(s.m * s.gap) },
      ],
      code: `sc = qm.stochastic\nsc.ito_drift(f_t=0, f_x=${K.fx}, f_xx=${K.fxx},\n    mu=0, sigma=${num(p.sigma)})   # ${num(s.ito, 4)}` + (p.kind === 'log' ? `\nsc.ito_log_drift(\n    mu=0.08, sigma=${num(p.sigma)})   # ${num(0.08 + s.ito, 4)}` : ''),
    };
  },
});
