import * as THREE from 'three';
import { H, label, fatLine, axes, makeSurface, makeMarker } from '../../kit';
import { clamp, ease, kellyFraction, kellyGrowth, pct, num, usd } from '../../math';
import { T } from '../../theme';
import { defineScene } from '../../scene';

export default defineScene({
  id: 'kelly', ref: '8.4', nav: 'Kelly sizing', cam: [-3.4, 2.4, 3.9],
  title: 'Even with an edge, betting too big loses',
  tex: String.raw`f^*=p-\dfrac{1-p}{b}`,
  plain: 'You have a bet you win more often than you lose. How much of your money should you stake each time? This surface is your long-run growth: <b>bright grows, red shrinks</b>. The white ridge is the Kelly bet, the fastest growth possible. Bet about twice that and you go broke while holding an edge.',
  controls: [
    { key: 'p', label: 'Chance of winning (p)', min: 0.5, max: 0.9, step: 0.01, value: 0.55, fmt: v => pct(v, 0) },
    { key: 'f', label: 'Share of your money you bet (f)', min: 0, max: 0.95, step: 0.01, value: 0.1, fmt: v => pct(v, 0) },
    { key: 'b', label: 'Payout per $1 risked (b)', min: 0.5, max: 3, step: 0.1, value: 1, fmt: v => usd(v) },
  ],
  tries: [
    { label: 'Bet 25% (2.5× Kelly)', set: { p: 0.55, b: 1, f: 0.25 }, note: 'Same 55% edge, but now you shrink about 0.7% per bet. Over-betting turns a winning game into a losing one.' },
    { label: 'Half Kelly (5%)', set: { p: 0.55, b: 1, f: 0.05 }, note: 'Three quarters of the growth with far smaller swings. This is what most professionals actually do.' },
    { label: 'Nearly all in (95%)', set: { p: 0.55, b: 1, f: 0.95 }, note: 'A single loss wipes out 95% of everything. Ruin is close to certain.' },
  ],
  init(g) {
    const surf = makeSurface(g), F = surf.field(), mk = makeMarker(g), P = (v: number) => 0.5 + 0.4 * v, LO = -0.12;
    axes(g, { x: { name: 'Bet size', lo: '0%', hi: '100%' }, z: { name: 'Chance of winning', lo: '50%', hi: '90%' }, y: 'Growth per bet', zSide: -1 });
    const ridge = fatLine(g, 65, 0xffffff, 3.5, 1.6);
    const zero = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false })); g.add(zero);
    const lz = label(g, 'break-even', [1.05, 0, 1.05], { size: 0.08 }), lr = label(g, 'Kelly bet', [0, 0, 0], { size: 0.085, color: '#ffffff' });
    const grow = new THREE.Color(T.k.grow), flat = new THREE.Color(T.k.flat), lose = new THREE.Color(T.k.lose);
    return (p, t, rv) => {
      const hi = Math.max(kellyGrowth(0.9, p.b, clamp(kellyFraction(0.9, p.b), 0, 0.98)), 0.05), n01 = (v: number) => clamp((v - LO) / (hi - LO));
      F.fill((u, v) => Math.max(LO, kellyGrowth(P(v), p.b, Math.min(u, 0.985))));
      surf.draw(k => n01(F.v[k]), (k, h, c) => { const v = F.v[k]; v >= 0 ? c.copy(flat).lerp(grow, Math.sqrt(clamp(v / hi))) : c.copy(flat).lerp(lose, Math.sqrt(clamp(v / LO))); }, rv);
      for (let j = 0; j <= 64; j++) { const pp = P(j / 64), f = clamp(kellyFraction(pp, p.b), 0, 0.985), x = 2 * f - 1, z = 2 * j / 64 - 1; ridge.set(j, x, surf.yAt(x, z, n01(kellyGrowth(pp, p.b, f))) + 0.014, z); }
      ridge.commit(Math.round(65 * ease(rv * 2 - 1)));
      const y0 = n01(0) * H * ease(rv * 1.5); zero.position.y = y0; lz.position.y = y0 + 0.06;
      const fT = clamp(kellyFraction(0.9, p.b), 0, 0.985); lr.position.set(2 * fT - 1, surf.yAt(2 * fT - 1, 1, n01(kellyGrowth(0.9, p.b, fT))) + 0.12, 1); lr.material.opacity = ease(rv * 3 - 2);
      const x = 2 * p.f - 1, z = (p.p - 0.5) / 0.2 - 1; mk.set(x, surf.yAt(x, z, n01(Math.max(LO, kellyGrowth(p.p, p.b, Math.min(p.f, 0.985))))) + 0.03, z, t);
    };
  },
  read(p) {
    const gNow = kellyGrowth(p.p, p.b, p.f), fStar = Math.max(0, kellyFraction(p.p, p.b)), gStar = kellyGrowth(p.p, p.b, fStar), after = 100 * Math.exp(100 * gNow);
    return {
      hero: { v: after > 1e7 ? '$10M+' : usd(after, after < 10 ? 2 : 0), k: 'what $100 typically becomes after 100 bets', tone: after < 100 ? 'bad' : '' },
      rows: [
        { k: 'Kelly bet (the best size)', v: pct(fStar) }, { k: 'Your bet', v: pct(p.f, 0), sw: T.mark },
        { k: 'Growth per bet at your size', v: pct(gNow, 2), tone: gNow < 0 ? 'bad' : 'good' }, { k: 'Growth per bet at Kelly', v: pct(gStar, 2) },
      ],
      code: `qm.kelly_fraction(p=${num(p.p)}, b=${num(p.b, 1)})   # ${num(kellyFraction(p.p, p.b), 3)}`,
    };
  },
});
