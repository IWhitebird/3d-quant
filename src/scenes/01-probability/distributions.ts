import * as THREE from 'three';
import { label, fatLine, makeBars, makeRibbon } from '../../kit';
import { clamp, ease, damp, num, pct } from '../../math';
import { geometricPmf, poissonPmf, poissonCdf, normalCoverage, expectedTrialsUntilSuccess } from '../../qtmath/level01_probability';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const NB = 25, Z = { geo: -0.76, pois: 0, norm: 0.76 }, PEAK = 0.7, W = 3.5; // three rows, back to front; the normal row spans ±3.5 standard deviations

export default defineScene({
  id: 'distributions', ref: '1.5', nav: 'Distributions', cam: [0.7, 2.7, 4.6],
  title: 'Three shapes that randomness keeps taking',
  tex: String.raw`\dfrac{1}{p}\qquad\dfrac{\lambda^{k}e^{-\lambda}}{k!}\qquad 68\,/\,95\,/\,99.7\,\%`,
  plain: 'Three everyday kinds of luck, back to front. <b>Geometric</b>: how many tries until the first win. <b>Poisson</b>: how many orders arrive in one second. <b>Normal</b>: how big a day\'s move is, with the usual band shaded and the rare days beyond it in red. Pick a row, then turn its dial.',
  controls: [
    { key: 'focus', type: 'seg', label: 'Which shape the headline is about', value: 'norm', options: [['geo', 'Geometric'], ['pois', 'Poisson'], ['norm', 'Normal']] },
    { key: 'p', label: 'Chance of a win per try', min: 0.05, max: 0.6, step: 0.01, value: 0.2, fmt: v => pct(v, 0) },
    { key: 'lam', label: 'Orders per second (λ)', min: 0.5, max: 14, step: 0.5, value: 4, fmt: v => num(v, 1) },
    { key: 'k', label: 'Width of the usual band', min: 0.5, max: 3, step: 0.1, value: 2, fmt: v => '±' + num(v, 1) + 'σ' },
  ],
  tries: [
    { label: 'A long shot: 5% a try', set: { focus: 'geo', p: 0.05 }, note: 'At 5% a try you wait 20 tries on average, and the bars barely fall. A long dry spell is normal here, not a sign that something broke.' },
    { label: 'A busy market: 12 orders a second', set: { focus: 'pois', lam: 12 }, note: 'The hump moves out to 12 and is about 3.5 wide either side, the square root of 12. Busier flow is steadier in percentage terms.' },
    { label: 'A three-sigma day', set: { focus: 'norm', k: 3 }, note: 'On paper only 0.3% of days land outside three standard deviations: one day every year and a half. Real markets have fatter tails and do it far more often.' },
  ],
  init(g) {
    const bars = makeBars(g, NB * 2), h = new Float32Array(NB * 2), bw = 2 / NB, lit = { geo: 0, pois: 0, norm: 0 }, cG = new THREE.Color(), cP = new THREE.Color();
    const mGeo = fatLine(g, 2, 0xffffff, 2, 1.3), mPois = fatLine(g, 2, 0xffffff, 2, 1.3), curve = fatLine(g, 97, 0xffffff, 2.5, 1.4), eL = fatLine(g, 2, T.mark, 1.5, 1.1), eR = fatLine(g, 2, T.mark, 1.5, 1.1);
    const band = makeRibbon(g, 49, { color: T.ink, opacity: 0.26 }), tailL = makeRibbon(g, 25, { color: T.mark, opacity: 0.45 }), tailR = makeRibbon(g, 25, { color: T.mark, opacity: 0.45 });
    const lGeo = label(g, 'average wait', [0, 0, 0], { color: T.ink, size: 0.08 }), lPois = label(g, 'average', [0, 0, 0], { color: T.ink, size: 0.08 }), lNorm = label(g, 'inside the band', [0, 0, 0], { color: T.ink, size: 0.085 });
    const cap = {
      geo: label(g, 'Geometric', [1.33, 0, Z.geo], { color: T.ink, size: 0.095 }), pois: label(g, 'Poisson', [1.28, 0, Z.pois], { color: T.ink, size: 0.095 }), norm: label(g, 'Normal', [1.27, 0, Z.norm], { color: T.ink, size: 0.095 }),
    };
    const marks: [string, number, number][] = [['1', -1 + bw / 2, Z.geo], ['25', 1 - bw / 2, Z.geo], ['0', -1 + bw / 2, Z.pois], ['24', 1 - bw / 2, Z.pois], ['−3σ', -3 / W, Z.norm + 0.06], ['+3σ', 3 / W, Z.norm + 0.06]];
    marks.forEach(([s, x, z]) => label(g, s, [x, 0, z + 0.14], { size: 0.065 }));
    const bell = (s: number) => PEAK * Math.exp(-0.5 * s * s);
    return (p, t, rv, dt) => {
      for (const r of Object.keys(lit) as (keyof typeof lit)[]) lit[r] = damp(lit[r], p.focus === r ? 1 : 0, 6, dt); // the chosen row lights up, the others step back
      cG.copy(T.matte.dark).lerp(T.matte.bone, 0.3 + 0.7 * lit.geo); cP.copy(T.matte.dark).lerp(T.matte.bone, 0.3 + 0.7 * lit.pois);
      const top = poissonPmf(Math.floor(p.lam), p.lam);
      for (let j = 0; j < NB; j++) { // geometric: tries 1..25; Poisson: counts 0..24. Both drawn against their tallest bar
        const x = -1 + (j + 0.5) * bw, a = j, b = NB + j;
        h[a] = damp(h[a], geometricPmf(j + 1, p.p) / p.p * PEAK * ease(rv * 2.4 - j / NB * 0.7), 10, dt);
        h[b] = damp(h[b], poissonPmf(j, p.lam) / top * PEAK * ease(rv * 2.4 - 0.4 - j / NB * 0.7), 10, dt);
        bars.set(a, x, 0, Z.geo, bw * 0.78, h[a], 0.12, cG); bars.set(b, x, 0, Z.pois, bw * 0.78, h[b], 0.12, cP);
      }
      bars.commit();
      const late = ease(rv * 3 - 2), xg = -1 + (clamp(1 / p.p, 1, NB) - 0.5) * bw, xp = -1 + (p.lam + 0.5) * bw, og = late * lit.geo, op = late * lit.pois, on = 0.35 + 0.65 * lit.norm;
      mGeo.set(0, xg, 0, Z.geo + 0.07); mGeo.set(1, xg, 0.86, Z.geo + 0.07); mGeo.commit(); mGeo.line.material.opacity = lGeo.material.opacity = og;
      mPois.set(0, xp, 0, Z.pois + 0.07); mPois.set(1, xp, 0.86, Z.pois + 0.07); mPois.commit(); mPois.line.material.opacity = lPois.material.opacity = op;
      lGeo.setText(`average wait ${num(expectedTrialsUntilSuccess(p.p), 1)} tries`); lGeo.position.set(clamp(xg, -0.55, 0.55), 0.96, Z.geo);
      lPois.setText(`${num(p.lam, 1)} orders on average`); lPois.position.set(clamp(xp, -0.55, 0.55), 0.96, Z.pois);
      for (let i = 0; i <= 96; i++) { const s = -W + 2 * W * i / 96; curve.set(i, s / W, bell(s), Z.norm); } // normal: the bell, its usual band and the two tails
      curve.commit(Math.round(97 * ease(rv * 1.8 - 0.5))); curve.line.material.opacity = on;
      for (let i = 0; i < 49; i++) { const s = -p.k + 2 * p.k * i / 48; band.set(i, s / W, bell(s), Z.norm); }
      for (let i = 0; i < 25; i++) { const s = p.k + (W - p.k) * i / 24; tailR.set(i, s / W, bell(s), Z.norm); tailL.set(i, -s / W, bell(s), Z.norm); }
      band.commit(); tailL.commit(); tailR.commit(); band.mesh.material.opacity = 0.26 * late * on; tailL.mesh.material.opacity = tailR.mesh.material.opacity = 0.5 * late * on;
      eL.set(0, -p.k / W, 0, Z.norm); eL.set(1, -p.k / W, 0.8, Z.norm); eL.commit(); eR.set(0, p.k / W, 0, Z.norm); eR.set(1, p.k / W, 0.8, Z.norm); eR.commit();
      eL.line.material.opacity = eR.line.material.opacity = late * on; lNorm.material.opacity = late * lit.norm;
      lNorm.setText(`${pct(normalCoverage(p.k))} of days inside ±${num(p.k, 1)}σ`); lNorm.position.set(0, 0, Z.norm + 0.3);
      for (const r of Object.keys(cap) as (keyof typeof cap)[]) cap[r].material.opacity = 0.4 + 0.6 * lit[r];
    };
  },
  read(p) {
    const mode = Math.floor(p.lam), cov = normalCoverage(p.k), wait = expectedTrialsUntilSuccess(p.p);
    return {
      hero: {
        geo: { v: num(wait, 1), k: `tries until the first win, on average, at ${pct(p.p, 0)} a try` },
        pois: { v: pct(poissonPmf(mode, p.lam)), k: `chance of exactly ${mode} orders in a second, the most likely count` },
        norm: { v: pct(cov), k: `of days land within ${num(p.k, 1)} standard deviations of the average` },
      }[p.focus],
      rows: [
        { k: 'Geometric: no win in 10 tries', v: pct((1 - p.p) ** 10) }, { k: 'Poisson: a silent second', v: pct(poissonPmf(0, p.lam)) },
        { k: 'Poisson: double the usual flow', v: pct(1 - poissonCdf(Math.ceil(2 * p.lam) - 1, p.lam)) }, { k: 'Normal: days outside, per year', v: num(252 * (1 - cov), 1) },
      ],
      code: {
        geo: `pr = qm.probability\npr.geometric_pmf(k=1, p=${num(p.p)})   # ${num(geometricPmf(1, p.p), 3)}\npr.expected_trials_until_success(\n    ${num(p.p)})                     # ${num(wait, 1)}`,
        pois: `qm.poisson_pmf(${mode}, lam=${num(p.lam, 1)})   # ${num(poissonPmf(mode, p.lam), 3)}\nqm.poisson_pmf(0, lam=${num(p.lam, 1)})   # ${num(poissonPmf(0, p.lam), 3)}`,
        norm: `qm.probability.normal_coverage(${num(p.k, 1)})\n# ${num(cov, 3)}`,
      }[p.focus],
    };
  },
});
