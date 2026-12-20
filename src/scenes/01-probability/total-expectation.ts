import * as THREE from 'three';
import { label, thin, makeBars } from '../../kit';
import { clamp, ease, damp, uniform, num, pct } from '../../math';
import { totalExpectation, expectedTrialsUntilSuccess } from '../../qtmath/level01_probability';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const FLAT = 0.3, MONTHS = 60, U = uniform(31), luck = Float64Array.from({ length: MONTHS }, U);
const signed = (v: number) => (Math.abs(v) < 0.005 ? '$0' : (v < 0 ? '−$' : '+$') + (Math.abs(v) >= 10 || Number.isInteger(+v.toFixed(2)) ? Math.abs(v).toFixed(0) : Math.abs(v).toFixed(2)));
export function trade(p: { pc: number; rally: number; crash: number }) { // next month's three scenarios: how likely each is, and what the trade makes in it
  const probs = [1 - FLAT - p.pc, FLAT, p.pc], pnl = [p.rally, 0, p.crash]; let crashes = 0, sum = 0;
  const months = Array.from(luck, u => (u < p.pc ? 2 : u < p.pc + FLAT ? 1 : 0)); // sixty months lived through, from the same chances
  months.forEach(m => { sum += pnl[m]; if (m === 2) crashes++; });
  return { probs, pnl, ev: totalExpectation(probs, pnl), months, crashes, lived: sum / MONTHS };
}

export default defineScene({
  id: 'total-expectation', ref: '1.4', nav: 'Total expectation', cam: [1.9, 2.0, 4.6],
  title: 'A trade is worth its balance point',
  tex: String.raw`E[X]=\sum_{s}P(s)\;E[X\mid s]`,
  plain: 'Next month the market will <b>rally</b>, go <b>flat</b> or <b>crash</b>. Each weight is one of those months: where it sits is what the trade makes, its size is how likely that month is. The beam balances at the trade\'s <b>expected value</b>: every outcome, weighted by its chance. A small weight far out pulls as hard as a big one close in.',
  controls: [
    { key: 'pc', label: 'Chance of a crash', min: 0.01, max: 0.4, step: 0.01, value: 0.1, fmt: v => pct(v, 0) },
    { key: 'crash', label: 'What a crash costs', min: -300, max: -50, step: 10, value: -150, fmt: v => signed(Math.round(v)) },
    { key: 'rally', label: 'What a rally pays', min: 10, max: 120, step: 5, value: 60, fmt: v => signed(Math.round(v)) },
  ],
  tries: [
    { label: 'A rare disaster', set: { pc: 0.05, crash: -300, rally: 20 }, note: 'The trade wins $20 in 65 months out of 100 and crashes in only 5. Yet it is worth −$2 a month: one loss far out outweighs a pile of small wins.' },
    { label: 'Crashes twice as likely', set: { pc: 0.2, crash: -150, rally: 60 }, note: 'At a 20% chance of a crash the beam balances exactly on $0. The trade is worth nothing, however good the rally months feel.' },
    { label: 'Cap the crash at −$50', set: { pc: 0.1, crash: -50, rally: 60 }, note: 'Limit the crash loss to $50, with a stop or a hedge, and the trade is worth $31 a month instead of $21.' },
  ],
  init(g) {
    const X = (v: number) => (v + 90) / 210, YB = 0.36, ZM = 0.98, beam = new THREE.Group(); g.add(beam);
    const parts = makeBars(beam, 4), months = makeBars(g, MONTHS), hm = new Float32Array(MONTHS);
    const prism = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.5, 3).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, envMapIntensity: 0.3 })); g.add(prism);
    const names = ['rally', 'flat', 'crash'], tone = [T.matte.bone, T.matte.grey, T.matte.red], lane = [-0.13, 0.13, 0], deep = [0.22, 0.22, 0.44];
    const lTop = names.map((n, i) => label(beam, n, [0, 0, 0], { color: i === 2 ? T.markText : T.ink, size: 0.085 }));
    const lWorth = label(g, 'balance point', [0, 0, 0], { color: T.ink, size: 0.09 }), lLoss = label(g, 'balance point', [0, 0, 0], { color: T.markText, size: 0.09 });
    thin(g, [[-1.05, 0, ZM - 0.09], [1.05, 0, ZM - 0.09]], T.line, 0.4); label(g, 'sixty months of this trade', [0, 0, ZM + 0.3], { size: 0.08 });
    let xf = X(0), tilt = 0;
    return (p, t, rv, dt) => {
      const d = trade(p), to = clamp(X(d.ev), -1.05, 1.05), grow = ease(rv * 1.8);
      xf = damp(xf, to, 2.4, dt); tilt = damp(tilt, clamp((xf - to) * 1.6, -0.16, 0.16), 7, dt); // the beam tips toward the heavier side until the pivot catches up
      beam.position.set(xf, YB, 0); beam.rotation.z = tilt;
      parts.set(0, -xf, -0.035, 0, 2.3, 0.035, 0.5, T.matte.grey); // the plank; everything on the beam is placed relative to the pivot
      d.probs.forEach((pr, i) => {
        const x = X(d.pnl[i]) - xf, h = Math.max(pr, 0.004) * 1.05 * grow;
        parts.set(i + 1, x, 0, lane[i], 0.2, h, deep[i], tone[i]);
        lTop[i].setText(`${names[i]} ${signed(Math.round(d.pnl[i]))}`); lTop[i].material.opacity = grow; // the name and what the trade makes there; the block's size is the chance
        lTop[i].position.set(x, h + 0.1, lane[i]);
      });
      parts.commit();
      prism.position.set(xf, 0.107, 0); prism.material.color.copy(d.ev < 0 ? T.matte.red : T.matte.bone);
      const on = d.ev < 0 ? lLoss : lWorth, off = d.ev < 0 ? lWorth : lLoss; // the answer, written under the pivot
      on.setText(`worth ${signed(d.ev)} a month`); on.position.set(xf - 0.3 - on.scale.x / 2, 0.14, 0.27); on.material.opacity = ease(rv * 3 - 2); off.material.opacity = 0;
      for (let i = 0; i < MONTHS; i++) { // what living through it looks like: mostly small wins, now and then a crash
        const m = d.months[i], h = m === 2 ? 0.04 + 0.2 * -p.crash / 300 : m === 1 ? 0.02 : 0.03 + 0.08 * p.rally / 120;
        hm[i] = damp(hm[i], h * ease(rv * 2.6 - 0.8 - i / MONTHS), 9, dt);
        months.set(i, -1 + 2 * (i + 0.5) / MONTHS, 0, ZM, 0.026, hm[i], 0.08, tone[m]);
      }
      months.commit();
    };
  },
  read(p) {
    const d = trade(p), c = Math.round(p.pc * 100) / 100, pr = [(1 - FLAT - c).toFixed(2), FLAT.toFixed(2), c.toFixed(2)];
    return {
      hero: { v: signed(d.ev), k: 'what the trade is worth per month, on average', tone: d.ev < 0 ? 'bad' : '' },
      rows: [
        { k: 'Rally months', v: `${pct(d.probs[0], 0)} × ${signed(Math.round(p.rally))}` }, { k: 'Flat months', v: `${pct(FLAT, 0)} × $0` },
        { k: 'Crash months', v: `${pct(p.pc, 0)} × ${signed(Math.round(p.crash))}`, sw: T.mark }, { k: 'Average wait for a crash', v: num(expectedTrialsUntilSuccess(p.pc), 1) + ' months' },
        { k: 'Average over the 60 tiles', v: signed(d.lived), tone: d.lived < 0 ? 'bad' : '' },
      ],
      code: `pr = qm.probability\npr.total_expectation(\n    [${pr.join(', ')}],\n    [${Math.round(p.rally)}, 0, ${Math.round(p.crash)}])   # ${num(d.ev)}\npr.expected_trials_until_success(\n    ${c.toFixed(2)})              # ${num(1 / c, 1)}`,
    };
  },
});
