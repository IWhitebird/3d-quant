import * as THREE from 'three';
import { axes, label, thin, fatLine, makeMarker, makePlane } from '../../kit';
import type { FatLine } from '../../kit';
import { ease, num, usd } from '../../math';
import { reservationPrice, optimalSpread } from '../../qtmath/level09_microstructure';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const S = 100, K = 1.5, QMAX = 5, M = 13, Y = (v: number) => 0.5 + (v - S) / 3.7 * 0.48; // mid price, how fast orders arrive, the inventory range, grid size, price to height
const quotes = (p: { q: number; gamma: number; sigma: number; tau: number }) => { const r = reservationPrice(S, p.q, p.gamma, p.sigma, p.tau), w = optimalSpread(p.gamma, p.sigma, p.tau, K); return { r, w, bid: r - w / 2, ask: r + w / 2 }; };
function sheet(g: THREE.Object3D, color: THREE.ColorRepresentation) { // an M by M wire sheet with a faint fill, re-shaped in place
  const pos = new Float32Array(M * M * 3), at = new THREE.BufferAttribute(pos, 3), tri: number[] = [], seg: number[] = [];
  for (let i = 0; i < M - 1; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j, b = a + 1, c = a + M, d = c + 1; tri.push(a, b, c, b, d, c); }
  for (let i = 0; i < M; i++) for (let j = 0; j < M - 1; j++) seg.push(i * M + j, i * M + j + 1, j * M + i, (j + 1) * M + i);
  const fg = new THREE.BufferGeometry(), wg = new THREE.BufferGeometry(); fg.setAttribute('position', at); fg.setIndex(tri); wg.setAttribute('position', at); wg.setIndex(seg);
  const fill = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false })), wire = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color, transparent: true, depthWrite: false }));
  fill.frustumCulled = wire.frustumCulled = false; g.add(fill, wire);
  return { set(i: number, j: number, x: number, y: number, z: number) { const o = 3 * (i * M + j); pos[o] = x; pos[o + 1] = y; pos[o + 2] = z; }, commit(op: number) { at.needsUpdate = true; fill.material.opacity = 0.1 * op; wire.material.opacity = 0.55 * op; } };
}

export default defineScene({
  id: 'market-making', ref: '9.5', nav: 'Market making', cam: [0.9, 1.6, 5.5],
  title: 'Long? Quote lower. Short? Quote higher.',
  tex: String.raw`r=s-q\,\gamma\,\sigma^{2}\,(T-t)`,
  plain: 'A market maker posts a price to buy (the lower sheet) and a price to sell (the upper sheet). Its risk is <b>inventory</b>: stock it is stuck with while the price moves. So the rule tilts both sheets: long, quote lower to sell; short, quote higher to buy. The tilt fades as the day runs out. The red bar is your pair of quotes.',
  controls: [
    { key: 'q', label: 'Your inventory', min: -QMAX, max: QMAX, step: 1, value: 3, fmt: v => Math.abs(v) < 0.5 ? 'flat' : `${v > 0 ? 'long' : 'short'} ${Math.round(Math.abs(v))} lots` },
    { key: 'gamma', label: 'How much you fear risk (γ)', min: 0.02, max: 0.12, step: 0.01, value: 0.1, fmt: v => num(v) },
    { key: 'sigma', label: 'Volatility (σ, dollars a day)', min: 0.5, max: 2.2, step: 0.1, value: 2, fmt: v => '$' + num(v, 1) },
    { key: 'tau', label: 'Time left today', min: 0, max: 1, step: 0.05, value: 1, fmt: v => v < 0.02 ? 'the close' : num(v * 6.5, 1) + ' h' },
  ],
  tries: [
    { label: 'Stuck long 5 lots', set: { q: 5, gamma: 0.1, sigma: 2, tau: 1 }, note: 'Both quotes drop $2.00. Your ask, $98.85, is now below the mid, so someone takes it fast; your bid, $97.15, is too low to buy more. The width stays $1.69.' },
    { label: 'Short 5 lots', set: { q: -5, gamma: 0.1, sigma: 2, tau: 1 }, note: 'The mirror image: both quotes rise $2.00, to $101.15 and $102.85, so you buy back what you owe before you sell any more.' },
    { label: 'One minute to the close', set: { q: 5, gamma: 0.1, sigma: 2, tau: 0 }, note: 'With no time left for the price to move against you, the tilt is gone: the quotes sit level around the mid, $1.29 apart.' },
  ],
  init(g) {
    const ask = sheet(g, T.ink), bid = sheet(g, T.sub), mk = makeMarker(g), bar = fatLine(g, 2, T.mark, 3.5, 1.1), sA = fatLine(g, 2, 0xffffff, 2.5, 1.3), sB = fatLine(g, 2, T.sub, 2.5, 1.2), sR = fatLine(g, 2, T.line, 1.5, 1);
    axes(g, { x: { name: 'Your inventory', lo: 'short 5', hi: 'long 5' }, z: { name: 'Time left', lo: 'the close', hi: 'the open' }, y: 'Quote price' });
    makePlane(g, { opacity: 0.04 }).position.y = 0.5; thin(g, [[-1, 0.5, 1], [1, 0.5, 1], [1, 0.5, -1], [-1, 0.5, -1], [-1, 0.5, 1]], T.line, 0.5); label(g, 'mid $100.00', [-0.72, 0.43, 1], { size: 0.08 }); // the level sheet both quotes would hug with no inventory risk
    const ends = [0, 1].map(() => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.02, 16, 12), new THREE.MeshBasicMaterial({ color: T.glow.red })); g.add(b); return b; });
    const lA = label(g, 'ask', [0, 0, 0], { color: T.markText, size: 0.085 }), lB = label(g, 'bid', [0, 0, 0], { color: T.markText, size: 0.085 });
    return (p, t, rv) => {
      const e = ease(rv * 1.6), late = ease(rv * 3 - 2), lift = (v: number) => 0.5 + (Y(v) - 0.5) * e;
      for (let j = 0; j < M; j++) { // one row per moment of the day: the back edge is the close, the front edge the open
        const tau = j / (M - 1), half = optimalSpread(p.gamma, p.sigma, tau, K) / 2, z = -1 + 2 * j / (M - 1);
        for (let i = 0; i < M; i++) { const x = -1 + 2 * i / (M - 1), r = reservationPrice(S, x * QMAX, p.gamma, p.sigma, tau); ask.set(i, j, x, lift(r + half), z); bid.set(i, j, x, lift(r - half), z); }
      }
      ask.commit(ease(rv * 2)); bid.commit(ease(rv * 2));
      const u = quotes(p), x = p.q / QMAX, z = 2 * p.tau - 1, at = (q: number) => reservationPrice(S, q, p.gamma, p.sigma, p.tau), ya = lift(u.ask), yb = lift(u.bid);
      ([[sA, u.w / 2], [sB, -u.w / 2], [sR, 0]] as [FatLine, number][]).forEach(([l, d]) => { l.set(0, -1, lift(at(-QMAX) + d), z); l.set(1, 1, lift(at(QMAX) + d), z); l.commit(); l.line.material.opacity = late; }); // the rule right now, across every inventory
      mk.set(x, lift(u.r), z, t); bar.set(0, x, yb, z); bar.set(1, x, ya, z); bar.commit(); bar.line.material.opacity = late; ends[0].position.set(x, yb, z); ends[1].position.set(x, ya, z);
      lA.setText('you sell at ' + usd(u.ask)); lB.setText('you buy at ' + usd(u.bid)); const side = x > 0.3 ? -1 : 1; // the two tags sit beside the bar, on whichever side has room
      lA.position.set(x + side * (lA.scale.x / 2 + 0.05), ya + 0.07, z); lB.position.set(x + side * (lB.scale.x / 2 + 0.05), yb - 0.07, z); lA.material.opacity = lB.material.opacity = late;
    };
  },
  read(p) {
    const u = quotes(p), per = p.gamma * p.sigma ** 2 * p.tau, sh = u.r - S;
    return {
      hero: { v: `${usd(u.bid)} / ${usd(u.ask)}`, k: p.q > 0.5 ? 'your bid and ask. Both sit below the $100.00 mid, to sell what you are stuck with' : p.q < -0.5 ? 'your bid and ask. Both sit above the $100.00 mid, to buy back what you owe' : 'your bid and ask, centred on the $100.00 mid' },
      rows: [
        { k: 'Centre of your quotes', v: usd(u.r), sw: T.mark }, { k: 'Shift from the mid', v: (sh < -0.005 ? '−' : '+') + usd(Math.abs(sh)) },
        { k: 'Shift for each lot you hold', v: usd(per) }, { k: 'Width of your quotes', v: usd(u.w) },
      ],
      code: `ms = qm.microstructure\nms.reservation_price(100, ${num(p.q, 0)},\n    ${num(p.gamma)}, ${num(p.sigma, 1)}, ${num(p.tau)})        # ${num(u.r)}\nms.as_quotes(100, ${num(p.q, 0)}, ${num(p.gamma)},\n    ${num(p.sigma, 1)}, ${num(p.tau)}, 1.5)   # ${num(u.bid)}, ${num(u.ask)}`,
    };
  },
});
