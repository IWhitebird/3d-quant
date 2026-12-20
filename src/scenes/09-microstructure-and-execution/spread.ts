import * as THREE from 'three';
import { label, thin, fatLine, makeBars } from '../../kit';
import { clamp, ease, rng, num, usd } from '../../math';
import { midPrice, spreadBps, halfSpreadCostBps } from '../../qtmath/level09_microstructure';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const ROWS = 12, LV = 40, TRIPS = 20, BPS = 0.05; // BPS: floor units per basis point, so the floor runs from 20 bps below the mid to 20 bps above
const G = rng(31), wander = (() => { // the mid drifting through the day, in cents, ending on today's price at the front row
  const w = [0]; for (let r = 1; r < ROWS; r++) w.push(w[r - 1] + 0.5 * G());
  return w.map(v => v - w[ROWS - 1]);
})(), swell = Array.from({ length: ROWS }, () => 1 + 0.07 * G());
const quote = (p: { price: number; spread: number }) => ({ bid: p.price - p.spread / 200, ask: p.price + p.spread / 200 }), px = (v: number) => '$' + v.toFixed(3).replace(/0$/, '');

export default defineScene({
  id: 'spread', ref: '9.1', nav: 'Spread and mid', cam: [0.85, 3.1, 5.3],
  title: 'Every round trip pays the spread',
  tex: String.raw`\text{spread}=\dfrac{\text{ask}-\text{bid}}{\text{mid}}\times 10^{4}\ \text{bps}`,
  plain: 'Buyers queue on the left, sellers on the right. Each step is the shares waiting at one price. The gap between the best buyer (the bid) and the best seller (the ask) is the <b>spread</b>; its middle, the <b>mid</b>, is the fair price. Each <b>red bridge</b> is one round trip: buy at one side, sell at the other, lose the whole gap.',
  controls: [
    { key: 'spread', label: 'Gap between best buyer and seller', min: 1, max: 10, step: 1, value: 4, fmt: v => Math.round(v) + '¢' },
    { key: 'price', label: 'Share price', min: 25, max: 200, step: 5, value: 100, fmt: v => usd(v, 0) },
    { key: 'trips', label: 'Round trips per day', min: 1, max: TRIPS, step: 1, value: 5, fmt: v => String(Math.round(v)) },
  ],
  tries: [
    { label: 'The same 4¢ on a $25 share', set: { spread: 4, price: 25, trips: 5 }, note: 'Four cents is 16 basis points of a $25 share, four times the cost on a $100 one. Cheap shares are expensive to trade.' },
    { label: 'A busy stock, 1¢ wide', set: { spread: 1, price: 100, trips: 5 }, note: 'One cent on $100 is 1 basis point. This is why heavy traders stick to the most liquid names.' },
    { label: 'Trade 20 times a day', set: { spread: 4, price: 100, trips: 20 }, note: 'Twenty round trips a day at 4 basis points each is $20,160 a year on $10,000. Your edge must beat that before you earn a cent.' },
  ],
  init(g) {
    const dz = 2 / ROWS, bars = makeBars(g, ROWS * LV * 2), mid = fatLine(g, ROWS + 2, 0xffffff, 1.5, 1.2);
    const rungs = Array.from({ length: TRIPS }, () => fatLine(g, 9, T.mark, 2.5, 1.1));
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.03, 20, 14), new THREE.MeshBasicMaterial({ color: T.glow.red })); g.add(ball);
    thin(g, [[1.08, 0, -1], [1.08, 0, 1]]); label(g, 'this morning', [1.36, 0, -0.95], { size: 0.085 }); label(g, 'now', [1.2, 0, 0.94], { size: 0.085 });
    label(g, 'buyers waiting', [-0.55, 0.9, -1.06], { color: T.ink, size: 0.11 }); label(g, 'sellers waiting', [0.55, 0.9, -1.06], { color: T.ink, size: 0.11 });
    const lBid = label(g, 'best buyer', [0, 0, 1.14], { color: T.ink, size: 0.09 }), lAsk = label(g, 'best seller', [0, 0, 1.14], { color: T.ink, size: 0.09 }), lMid = label(g, 'mid', [0, 0, 1.38], { size: 0.085 });
    return (p, t, rv) => {
      const pitch = 100 / p.price * BPS, hg = p.spread / 2 * pitch, arch = clamp(hg * 0.8, 0.035, 0.16), late = ease(rv * 3 - 1.8), { bid, ask } = quote(p); // pitch: one cent on the floor
      let i = 0;
      for (let r = 0; r < ROWS; r++) { // one row of steps per moment of the day; the canyon between them is the spread
        const z = -1 + (r + 0.5) * dz, c = wander[r] * pitch, grow = ease(rv * 2.2 - r / ROWS) * swell[r];
        for (let s = -1; s <= 1; s += 2) for (let j = 0; j < LV; j++, i++) {
          const d = (j + 0.5) * pitch, x = c + s * (hg + d);
          if (Math.abs(x) + pitch * 0.44 > 1.03) bars.hide(i); else bars.set(i, x, 0, z, pitch * 0.88, (0.08 + 0.6 * (1 - Math.exp(-2.3 * d))) * grow, dz * 0.9, s < 0 ? T.matte.bone : T.matte.grey);
        }
        mid.set(r + 1, c, 0.012, z);
      }
      bars.commit(); mid.set(0, wander[0] * pitch, 0.012, -1); mid.set(ROWS + 1, 0, 0.012, 1); mid.commit(); mid.line.material.opacity = 0.7 * late;
      const n = Math.round(p.trips), live = Math.max(1, Math.round(n * late)), at = (k: number, w: number, out: THREE.Vector3) => { // point w (0..1) along bridge k: from the best seller across to the best buyer
        const z = -1 + 2 * (k + 0.5) / n, c = wander[clamp(Math.floor((z + 1) / dz), 0, ROWS - 1)] * pitch;
        return out.set(c + hg * (1 - 2 * w), 0.02 + arch * Math.sin(Math.PI * w), z);
      };
      rungs.forEach((l, k) => { if (k < n && k < live && late > 0) { for (let q = 0; q < 9; q++) { at(k, q / 8, ball.position); l.set(q, ball.position.x, ball.position.y, ball.position.z); } l.commit(); } else l.commit(0); });
      at(Math.floor(t * 0.8) % live, (t * 0.8) % 1, ball.position); ball.visible = late > 0.5; // one trade at a time: buy at the ask, sell at the bid
      lBid.setText('best buyer ' + px(bid)); lAsk.setText('best seller ' + px(ask)); lMid.setText(`${Math.round(p.spread)}¢ apart, mid ${usd(p.price)}`);
      lBid.position.x = -Math.min(hg + lBid.scale.x / 2 + 0.03, 0.8); lAsk.position.x = Math.min(hg + lAsk.scale.x / 2 + 0.03, 0.8);
      lBid.material.opacity = lAsk.material.opacity = lMid.material.opacity = late;
    };
  },
  read(p) {
    const { bid, ask } = quote(p), bps = spreadBps(bid, ask), n = Math.round(p.trips), f = (v: number) => v.toFixed(3).replace(/0$/, '');
    return {
      hero: { v: num(bps, 1) + ' bps', k: 'the spread: what one round trip costs, in hundredths of a percent of the price' },
      rows: [
        { k: 'Mid, the fair price', v: usd(midPrice(bid, ask)) }, { k: 'Cost of crossing once', v: num(halfSpreadCostBps(bid, ask), 1) + ' bps' },
        { k: 'Round trip on $10,000', v: '−' + usd(bps), tone: 'bad', sw: T.mark }, { k: 'A year of round trips', v: '−' + usd(bps * n * 252, 0), tone: 'bad' },
      ],
      code: `ms = qm.microstructure\nms.mid_price(${f(bid)}, ${f(ask)})   # ${num(midPrice(bid, ask))}\nqm.spread_bps(${f(bid)}, ${f(ask)})  # ${num(bps, 1)}\nms.half_spread_cost_bps(\n    ${f(bid)}, ${f(ask)})            # ${num(bps / 2, 1)}`,
    };
  },
});
