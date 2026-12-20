import * as THREE from 'three';
import { label } from '../../kit';
import { ease, pct, num } from '../../math';
import { T } from '../../theme';
import { defineScene } from '../../scene';

function counts(p: { prev: number; acc: number }) { const N = 10000, nSick = Math.round(N * p.prev), tp = Math.round(nSick * p.acc), fp = Math.round((N - nSick) * (1 - p.acc)); return { N, nSick, tp, fp, post: tp + fp ? tp / (tp + fp) : 0 }; }

export default defineScene({
  id: 'bayes', ref: '1.1', nav: "Bayes' rule", cam: [3.3, 2.5, 3.9],
  title: 'A positive test is not the whole story',
  tex: String.raw`P(\text{sick}\mid +)=\dfrac{P(+\mid\text{sick})\;P(\text{sick})}{P(+)}`,
  plain: 'Each tile is one of <b>10,000 people</b>. Tall tiles tested positive. One wall is the people who are really sick, the other is healthy people the test got wrong. When an illness is rare, a few mistakes on the huge healthy crowd add up to as many positives as the real cases.',
  controls: [
    { key: 'prev', label: 'How common the illness is', min: 0.005, max: 0.3, step: 0.005, value: 0.01, fmt: v => pct(v) },
    { key: 'acc', label: 'Test accuracy', min: 0.8, max: 0.999, step: 0.001, value: 0.99, fmt: v => pct(v) },
  ],
  tries: [
    { label: 'Make the illness 10× more common', set: { prev: 0.1, acc: 0.99 }, note: 'Now the real cases dwarf the false alarms. A positive test means 92% sick.' },
    { label: 'Use a sloppier 90% test', set: { prev: 0.01, acc: 0.9 }, note: 'Only 8% of positives are real. A rare event plus an imperfect signal is mostly noise, in medicine and in trading.' },
  ],
  init(g) {
    const N = 10000, side = 100, mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0, envMapIntensity: 0.25 }), N);
    mesh.frustumCulled = false; g.add(mesh);
    const h = new Float32Array(N).fill(0.012), rgb = new Float32Array(N * 3), M = new THREE.Matrix4(), c = new THREE.Color();
    const C = { tp: new THREE.Color(T.b.tp), fn: new THREE.Color(T.b.fn), fp: new THREE.Color(T.b.fp).multiplyScalar(0.72), tn: new THREE.Color(T.b.tn) };
    const lSick = label(g, 'really sick', [0, 0.5, 0], { color: T.b.tpText, size: 0.11 }), lFalse = label(g, 'false alarms', [0, 0.5, 0], { color: T.b.fpText, size: 0.11 });
    label(g, '10,000 people', [0, 0, 1.2], { color: T.ink });
    return (p, t, rv, dt) => {
      const { nSick, tp, fp } = counts(p), k = 1 - Math.exp(-dt * 9);
      for (let i = 0; i < N; i++) {
        const sick = i < nSick, pos = sick ? i < tp : i >= N - fp, col = Math.floor(i / side), row = i % side; // real cases at the near edge, false alarms at the far edge
        const wave = ease(rv * 2.4 - (col + row) / 150), target = pos ? 0.012 + (0.42 + 0.012 * Math.sin(t * 2.2 + i * 0.31)) * wave : 0.012;
        h[i] += (target - h[i]) * k;
        M.makeScale(0.0166, h[i], 0.0166).setPosition(0.99 - 0.02 * col, 0, -0.99 + 0.02 * row); mesh.setMatrixAt(i, M);
        const to = C[sick ? (pos ? 'tp' : 'fn') : (pos ? 'fp' : 'tn')], o = 3 * i;
        rgb[o] += (to.r - rgb[o]) * k; rgb[o + 1] += (to.g - rgb[o + 1]) * k; rgb[o + 2] += (to.b - rgb[o + 2]) * k; mesh.setColorAt(i, c.setRGB(rgb[o], rgb[o + 1], rgb[o + 2]));
      }
      mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true;
      lSick.position.set(1 - 0.01 * Math.max(1, nSick / side), 0.7, 0); lFalse.position.set(-1 + 0.01 * Math.max(1, fp / side), 0.7, 0);
      lSick.material.opacity = lFalse.material.opacity = ease(rv * 2 - 1);
    };
  },
  read(p) {
    const { nSick, tp, fp, post } = counts(p);
    return {
      hero: { v: pct(post), k: 'chance you are really sick after testing positive', tone: post < 0.5 ? 'bad' : post < 0.8 ? 'warn' : '' },
      rows: [
        { k: 'Sick, tested positive', v: tp.toLocaleString(), sw: T.b.tp }, { k: 'Healthy, tested positive', v: fp.toLocaleString(), sw: T.b.fp },
        { k: 'Sick, test missed it', v: (nSick - tp).toLocaleString(), sw: T.b.fn },
      ],
      code: `qm.bayes_posterior(\n    prior=${num(p.prev, 3)}, p_pos_given_a=${num(p.acc, 3)},\n    p_pos_given_not_a=${num(1 - p.acc, 3)})   # ${num(post, 3)}`,
    };
  },
});
