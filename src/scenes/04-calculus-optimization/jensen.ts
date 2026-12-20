import * as THREE from 'three';
import { label, fatLine, axes, makeRibbon, makeMarker, makePlane } from '../../kit';
import { clamp, ease, pct, num } from '../../math';
import { roundTripReturn, volatilityDragGrowth } from '../../qtmath/level04_calculus_optimization';
import { T } from '../../theme';
import { defineScene } from '../../scene';

// Each year is a coin flip: the average return plus the swing, or minus it. Growth that adds up from year to year is ln(1 + return).
const SMAX = 0.6, X = (r: number) => -1 + 2 * (r + 0.7) / 1.7, Z = (s: number) => -1 + 2 * s / SMAX, G = (r: number) => Math.log(1 + r);
const growth = (m: number, s: number) => (G(m + s) + G(m - s)) / 2; // the average of the two outcomes on the growth curve: what you really compound at

export default defineScene({
  id: 'jensen', ref: '4.5', nav: 'Jensen', cam: [1.4, 2.0, 5.3],
  title: 'Big swings eat your growth',
  tex: String.raw`E[\ln(1+r)]\;\le\;\ln(1+E[r])\qquad g\approx\mu-\tfrac{\sigma^2}{2}`,
  plain: 'A year goes well or badly: the two ends of the bright rung. The curve they sit on turns a return into growth that adds up over the years, and it <b>bends</b>: a loss drops you further than an equal gain lifts you. So the middle of the rung, what you <b>really compound at</b>, hangs below the curve. Fainter rungs: other swing sizes.',
  controls: [
    { key: 'm', label: 'Average yearly return', min: -0.1, max: 0.3, step: 0.01, value: 0.1, fmt: v => pct(v, 0) },
    { key: 's', label: 'Size of the swings (±)', min: 0, max: SMAX, step: 0.01, value: 0.4, fmt: v => pct(v, 0) },
  ],
  tries: [
    { label: '+50% then −50%', set: { m: 0, s: 0.5 }, note: 'The average year is 0%, yet $100 becomes $150 and then $75: down 25%. That is compounding at −13.4% a year.' },
    { label: 'A typical stock (20% swings)', set: { m: 0.1, s: 0.2 }, note: 'An average of 10% compounds at about 8%. The rule of thumb: growth is the average minus half the swing squared.' },
    { label: 'No swings at all', set: { m: 0.1, s: 0 }, note: 'The rung shrinks to a point on the curve. With no swings, what you average is what you get: 10% a year.' },
  ],
  init(g) {
    const NS = 33, NC = 49, R = 6;
    axes(g, { x: { name: "One year's return", lo: '−70%', hi: '+100%' }, z: { name: 'Size of the swings', lo: 'none', hi: '±60%' }, y: 'Growth' });
    const zero = makePlane(g, { opacity: 0.04 }), lZero = label(g, 'no growth', [1.0, 0, 0.8], { size: 0.075 }), fan = makeRibbon(g, NS, { color: T.ink, opacity: 0.05 }); // the fan on the floor: the spread of outcomes for each swing size
    const wall = fatLine(g, NC, T.second, 2, 0.9), shade = makeRibbon(g, NC, { color: T.ink, opacity: 0.06 }); // the growth curve itself, on the back wall
    const up = fatLine(g, NS, T.second, 1.6, 0.9), down = fatLine(g, NS, T.second, 1.6, 0.9);
    const level = fatLine(g, 2, T.second, 1.6, 1), mid = fatLine(g, NS, T.mark, 3, 1.1), drag = makeRibbon(g, NS, { color: T.mark, opacity: 0.3 });
    const rungs = Array.from({ length: R }, () => fatLine(g, 2, T.second, 1.2, 0.8)), chord = fatLine(g, 2, 0xffffff, 3.2, 1.4), arc = fatLine(g, NS, 0xffffff, 2.2, 1.25), lens = makeRibbon(g, NS, { color: T.mark, opacity: 0.34 });
    const posts = [fatLine(g, 2, T.line, 1.2, 1), fatLine(g, 2, T.line, 1.2, 1)], ends = [0, 1, 2].map(i => { const b = new THREE.Mesh(new THREE.SphereGeometry(i < 2 ? 0.028 : 0.024, 18, 12), new THREE.MeshBasicMaterial({ color: T.glow.bone })); g.add(b); return b; });
    rungs.forEach(r => { r.line.material.opacity = 0.6; }); posts.forEach(q => { q.line.material.opacity = 0.5; }); level.line.material.opacity = 0.7;
    const mk = makeMarker(g), lGood = label(g, 'good year', [0, 0, 0], { color: T.ink, size: 0.08 }), lBad = label(g, 'bad year', [0, 0, 0], { color: T.ink, size: 0.08 });
    const lGet = label(g, 'what you really compound at', [0, 0, 0], { color: T.markText, size: 0.08 }), lFlat = label(g, 'with no swings', [0, 0, 0], { color: T.ink, size: 0.075 });
    return (p, t, rv) => {
      const m = p.m, lo = G(m - SMAX) - 0.1, hi = G(m + SMAX) + 0.08, Y = (v: number) => (v - lo) / (hi - lo), late = ease(rv * 3 - 2), sweep = ease(rv * 1.6);
      zero.position.y = Y(0) * ease(rv * 1.5); lZero.position.y = zero.position.y + 0.05;
      for (let i = 0; i < NC; i++) { const r = Math.exp(lo) - 1 + (1 - (Math.exp(lo) - 1)) * i / (NC - 1), y = Math.min(Y(G(r)), 1.12); wall.set(i, X(r), y, -1); shade.set(i, X(r), y, -1); }
      wall.commit(Math.round(NC * sweep)); shade.commit(Math.round(NC * sweep));
      for (let i = 0; i < NS; i++) { // the ladder: for every swing size, the good year and the bad year on the curve, and the rung between them
        const s = SMAX * i / (NS - 1) * sweep, z = Z(s), ga = G(m + s), gb = G(m - s), xa = X(m + s), xb = X(m - s), ya = Y(ga), yb = Y(gb), gm = (ga + gb) / 2;
        up.set(i, xa, ya, z); down.set(i, xb, yb, z); fan.span(i, xa, 0.003, z, xb, 0.003, z); mid.set(i, X(m), Y(gm), z); drag.set(i, X(m), Y(G(m)), z, Y(gm));
      }
      [up, down, mid, drag, fan].forEach(o => o.commit());
      rungs.forEach((r, j) => { const s = SMAX * (j + 1) / R * sweep; r.set(0, X(m + s), Y(G(m + s)), Z(s)); r.set(1, X(m - s), Y(G(m - s)), Z(s)); r.commit(); });
      level.set(0, X(m), Y(G(m)), -1); level.set(1, X(m), Y(G(m)), Z(SMAX * sweep)); level.commit();
      const s = p.s * sweep, z = Z(s), xa = X(m + s), xb = X(m - s), ya = Y(G(m + s)), yb = Y(G(m - s)), ym = (ya + yb) / 2; // your rung, the arc of the curve above it, and the sag between
      chord.set(0, xa, ya, z); chord.set(1, xb, yb, z); chord.commit();
      for (let i = 0; i < NS; i++) { const r = m - s + 2 * s * i / (NS - 1), y = Y(G(r)); arc.set(i, X(r), y, z); lens.set(i, X(r), y, z, yb + (ya - yb) * i / (NS - 1)); }
      arc.commit(); lens.commit();
      posts[0].set(0, xa, 0, z); posts[0].set(1, xa, ya, z); posts[1].set(0, xb, 0, z); posts[1].set(1, xb, yb, z); posts.forEach(q => q.commit());
      ends[0].position.set(xa, ya, z); ends[1].position.set(xb, yb, z); ends[2].position.set(X(m), Y(G(m)), z); mk.set(X(m), ym, z, t);
      lGood.position.set(xa + 0.05 + lGood.scale.x / 2, ya + 0.04, z); lBad.position.set(xb - 0.05 - lBad.scale.x / 2, yb - 0.02, z);
      lGet.position.set(X(m) + 0.06 + lGet.scale.x / 2, ym - 0.08, z); lFlat.position.set(X(m) - 0.05 - lFlat.scale.x / 2, Y(G(m)) + 0.08, z);
      lGood.material.opacity = lBad.material.opacity = late * clamp(s * 12); lGet.material.opacity = lFlat.material.opacity = late;
    };
  },
  read(p) {
    const g = Math.exp(growth(p.m, p.s)) - 1, two = roundTripReturn(p.m + p.s, p.m - p.s), rule = volatilityDragGrowth(p.m, p.s);
    return {
      hero: { v: pct(g), k: 'growth you really compound at each year', tone: g < 0 ? 'bad' : g < p.m / 2 ? 'warn' : '' },
      rows: [
        { k: 'Average of the two kinds of year', v: pct(p.m) }, { k: 'One good year, then one bad year', v: pct(two), tone: two < 0 ? 'bad' : '' },
        { k: 'Lost to the swings, per year', v: pct(p.m - g), sw: T.mark }, { k: 'Rule of thumb: average − swing² ÷ 2', v: pct(rule) },
      ],
      code: `opt = qm.optimization\nopt.round_trip_return(\n    ${num(p.m + p.s)}, ${num(p.m - p.s)})         # ${num(two, 4)}\nqm.volatility_drag_growth(\n    mean=${num(p.m)}, sigma=${num(p.s)})   # ${num(rule, 4)}`,
    };
  },
});
