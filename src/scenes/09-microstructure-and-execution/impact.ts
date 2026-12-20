import * as THREE from 'three';
import { label, fatLine, axes, ramp, makeSurface, makeMarker } from '../../kit';
import { ease, pct, num, usd } from '../../math';
import { sqrtImpact } from '../../qtmath/level09_microstructure';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const QMAX = 4, SMIN = 0.005, SMAX = 0.05, TOP = sqrtImpact(SMAX, QMAX, 100); // the sheet spans orders of 0 to 4% of the day and 0.5% to 5% volatility; its far corner is a 1% push
const imp = (q: number, s: number) => sqrtImpact(s, q, 100), X = (q: number) => 2 * q / QMAX - 1, Z = (s: number) => 2 * (s - SMIN) / (SMAX - SMIN) - 1;

export default defineScene({
  id: 'impact', ref: '9.3', nav: 'Market impact', cam: [-3.3, 2.3, 4.0],
  title: 'Four times the size, only twice the push',
  tex: String.raw`\dfrac{\Delta P}{P}\approx Y\,\sigma\sqrt{\dfrac{Q}{V}}`,
  plain: 'When you buy, your own order pushes the price up before you are finished. This sheet is that push for every <b>order size</b> and every level of <b>volatility</b>. It climbs fast, then flattens: a square root. The grey line is where your order (the red dot) would sit if impact grew in step with size.',
  controls: [
    { key: 'size', label: 'Order size (share of the day\'s volume)', min: 0.1, max: QMAX, step: 0.1, value: 1, fmt: v => num(v, 1) + '%' },
    { key: 'vol', label: 'Daily volatility', min: SMIN, max: SMAX, step: 0.001, value: 0.02, fmt: v => pct(v) },
    { key: 'pieces', label: 'Split into equal pieces', min: 1, max: 16, step: 1, value: 1, fmt: v => String(Math.round(v)) },
  ],
  tries: [
    { label: 'Four times the size', set: { size: 4, vol: 0.02, pieces: 1 }, note: 'Four times the size, only twice the push: 0.20% becomes 0.40%. Impact grows with the square root of size, far below the straight grey line.' },
    { label: 'Split it into 4 pieces', set: { size: 1, vol: 0.02, pieces: 4 }, note: 'Each piece is 0.25% of the day and pushes the price 0.10%, half of the 0.20% for the whole order. That is why large orders are worked in slices.' },
    { label: 'A wild day (5% volatility)', set: { size: 1, vol: 0.05, pieces: 1 }, note: 'Impact scales straight with volatility: the same order now pushes the price 0.50%. Jumpy markets are expensive to trade in.' },
  ],
  init(g) {
    const surf = makeSurface(g), F = surf.field(), mk = makeMarker(g), slice = fatLine(g, 65, 0xffffff, 2.5, 1.4), prop = fatLine(g, 2, T.line, 2, 1), stem = fatLine(g, 2, 0xffffff, 1.5, 1.2);
    axes(g, { x: { name: 'Order size', lo: '0%', hi: '4% of the day' }, z: { name: 'Volatility', lo: '0.5%', hi: '5%' }, y: 'Push on the price', zSide: -1 });
    const piece = new THREE.Mesh(new THREE.SphereGeometry(0.032, 20, 14), new THREE.MeshBasicMaterial({ color: T.glow.bone })); g.add(piece);
    const lProp = label(g, 'if impact grew in step with size', [0, 0, 0], { size: 0.08 }), lPiece = label(g, 'each piece', [0, 0, 0], { color: T.ink, size: 0.085 }), lTop = label(g, '1%', [1.16, 1, 1], { size: 0.085 });
    F.fill((u, v) => imp(QMAX * u, SMIN + (SMAX - SMIN) * v)); let built = -1;
    return (p, t, rv) => {
      if (rv !== built) { surf.draw(k => F.v[k] / TOP, (k, h, c) => ramp(c, 0.1 + h * 0.9), rv); built = rv; } // the sheet itself never changes, so it is only redrawn while it rises
      const z = Z(p.vol), late = ease(rv * 3 - 2), at = (q: number) => surf.yAt(X(q), z, imp(q, p.vol) / TOP), xm = X(p.size), ym = at(p.size);
      for (let k = 0; k <= 64; k++) { const q = QMAX * k / 64; slice.set(k, X(q), at(q) + 0.012, z); } // today's cross-section: impact against size at this volatility
      slice.commit(Math.round(65 * ease(rv * 2 - 0.8))); mk.set(xm, ym + 0.03, z, t);
      const xe = Math.min(1, 1.06 / Math.max(ym, 1e-3) * (xm + 1) - 1), ye = ym * (xe + 1) / (xm + 1); // the straight line through nothing and your order
      prop.set(0, xm, ym + 0.012, z); prop.set(1, xe, ye, z); prop.commit(); prop.line.material.opacity = lProp.material.opacity = late;
      lProp.position.set(Math.min(xe, 0.55), ye + 0.09, z); lTop.material.opacity = late;
      const n = Math.round(p.pieces), split = n > 1, qc = p.size / n, xc = X(qc), yc = at(qc) + 0.03;
      piece.visible = split; piece.position.set(xc, yc, z); stem.set(0, xc, 0, z); stem.set(1, xc, yc, z); stem.commit(split ? 2 : 0);
      lPiece.setText(`each of ${n} pieces: ${pct(imp(qc, p.vol), 2)}`); lPiece.position.set(xc - 0.1, yc + 0.2, z); lPiece.material.opacity = split ? late : 0;
    };
  },
  read(p) {
    const push = imp(p.size, p.vol), n = Math.round(p.pieces);
    return {
      hero: { v: pct(push, 2), k: 'how far your own order pushes the price against you' },
      rows: [
        { k: 'Cost on a $1,000,000 order', v: usd(push * 1e6, 0), tone: 'bad', sw: T.mark }, { k: 'Each piece, if you split it', v: n > 1 ? pct(imp(p.size / n, p.vol), 2) : 'not split' },
        { k: 'The same order, 100× larger', v: pct(push * 10, 2) + ' (10×)' },
      ],
      code: `qm.sqrt_impact(sigma=${num(p.vol, 3)},\n    order_size=${num(p.size, 1)}, daily_volume=100,\n    y=1.0)   # ${num(push, 5)}`,
    };
  },
});
