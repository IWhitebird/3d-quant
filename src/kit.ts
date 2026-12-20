import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { T } from './theme';
import { clamp, ease } from './math';
import { view, fatMats, DOT } from './stage';
import type { Vec3 } from './scene';

// What each helper hands back. Scenes build these once and reshape them in place every frame.
export type Label = THREE.Sprite & { setText(s: string): void };
export interface Axis { name: string; lo: string; hi: string }
export interface FatLine { line: Line2; set(i: number, x: number, y: number, z: number): void; commit(count?: number): void }
export interface Field { v: Float32Array; mn: number; mx: number; fill(f: (u: number, v: number) => number): Field; norm(k: number, lo?: number, hi?: number): number }
export interface Surface { m: number; cnt: number; field(): Field; draw(hOf: (k: number) => number, colOf: (k: number, h: number, c: THREE.Color) => void, reveal: number): void; yAt(x: number, z: number, h: number): number }
export interface Marker { set(x: number, y: number, z: number, t: number): void }
export interface Bars { mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>; set(i: number, x: number, y: number, z: number, w: number, h: number, d: number, color?: THREE.Color): void; hide(i: number): void; commit(): void }
export interface Points { points: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>; set(i: number, x: number, y: number, z: number, color?: THREE.Color): void; commit(count?: number): void }
export interface Ribbon { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; span(i: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, c?: THREE.Color): void; set(i: number, x: number, y: number, z: number, y0?: number, c?: THREE.Color): void; commit(count?: number): void }
export interface Threads { lines: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>; set(i: number, k: number, x: number, y: number, z: number): void; tint(i: number, c: THREE.Color, from?: number): void; commit(steps?: number): void }

// Drawing kit shared by the scenes. Model box: x and z in [-1, 1], height in [0, H]
export const H = 1.0, SERIF = '400 88px "Instrument Serif", Georgia, serif', MONO = '500 62px "JetBrains Mono", ui-monospace, monospace'; // the site's own faces, for the labels inside the 3D scenes
export function label(g: THREE.Object3D, text: string, pos: Vec3, { color = T.sub, size = 0.1 }: { color?: string; size?: number } = {}): Label {
  const cv = document.createElement('canvas'), ctx = cv.getContext('2d')!, tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true })) as Label; sp.renderOrder = 10; sp.position.set(...pos); g.add(sp);
  let cur: string | undefined;
  sp.setText = (s: string) => {
    if (s === cur) return; if (cur !== undefined) tex.dispose(); cur = s;
    const font = /^[-−+±$\d.,%×kM ]+$/.test(s) ? MONO : SERIF; // numbers in the mono face, words in the display serif, as in the panels
    ctx.font = font; const w = Math.ceil(ctx.measureText(s).width) + 48; cv.width = w; cv.height = 128;
    ctx.font = font; ctx.fillStyle = color; ctx.textBaseline = 'middle'; ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 10; ctx.fillText(s, 24, 68); ctx.fillText(s, 24, 68); // soft dark halo keeps text readable over bright shapes
    tex.needsUpdate = true; const k = (view.x < 700 ? 1.6 : 1) * 1.25; sp.scale.set(k * size * w / 128, k * size, 1); // larger on phones
  };
  sp.setText(text); return sp;
}
export function thin(g: THREE.Object3D, pts: Vec3[], color: THREE.ColorRepresentation = T.line, opacity = 0.55) {
  const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(...p))), new THREE.LineBasicMaterial({ color, transparent: true, opacity })); g.add(l); return l;
}
// Screen-space thick line with a fixed number of points, updated in place. boost > 1 pushes it into bloom; keep it near 1 for the signal colour, which washes out to salmon when over-driven.
export function fatLine(g: THREE.Object3D, nPts: number, color: THREE.ColorRepresentation, width = 3, boost = 2.2): FatLine {
  const geo = new LineGeometry(); geo.setPositions(new Float32Array(nPts * 3));
  const mat = new LineMaterial({ color, linewidth: width, transparent: true }); mat.color.multiplyScalar(boost); mat.resolution.copy(view); fatMats.push(mat);
  const l = new Line2(geo, mat); l.frustumCulled = false; g.add(l);
  const buf = (geo.attributes.instanceStart as THREE.InterleavedBufferAttribute).data, a = buf.array;
  return {
    line: l,
    set(i, x, y, z) { if (i < nPts - 1) { a[6 * i] = x; a[6 * i + 1] = y; a[6 * i + 2] = z; } if (i > 0) { a[6 * i - 3] = x; a[6 * i - 2] = y; a[6 * i - 1] = z; } },
    commit(count = nPts) { buf.needsUpdate = true; geo.instanceCount = Math.max(0, count - 1); },
  };
}
export function axes(g: THREE.Object3D, { x, z, y, zSide = 1 }: { x?: Axis; z?: Axis; y?: string; zSide?: number }) {
  thin(g, [[-1, 0, 1], [1, 0, 1]]); thin(g, [[zSide, 0, -1], [zSide, 0, 1]]); thin(g, [[-zSide, 0, -1], [-zSide, H + 0.08, -1]]);
  const out: { y?: Label; xHi?: Label } = {};
  if (y) out.y = label(g, y, [-zSide, H + 0.2, -1], { color: T.ink });
  if (x) { label(g, x.name, [0, 0, 1.3], { color: T.ink }); label(g, x.lo, [-0.86, 0, 1.13], { size: 0.085 }); out.xHi = label(g, x.hi, [0.86, 0, 1.13], { size: 0.085 }); }
  if (z) { label(g, z.name, [1.4 * zSide, 0, 0], { color: T.ink }); label(g, z.lo, [1.17 * zSide, 0, -0.86], { size: 0.085 }); label(g, z.hi, [1.17 * zSide, 0, 0.86], { size: 0.085 }); }
  return out;
}
export function ramp(c: THREE.Color, t: number) { const R = T.ramp, s = clamp(t) * (R.length - 1), i = Math.min(Math.floor(s), R.length - 2); return c.copy(R[i]).lerp(R[i + 1], s - i); }

// A glossy height-field that is re-shaped in place every frame, so sliders morph it instead of rebuilding it.
export function makeSurface(g: THREE.Object3D, n = 72): Surface {
  const m = n + 1, cnt = m * m, pos = new Float32Array(cnt * 3), col = new Float32Array(cnt * 3), delay = new Float32Array(cnt), idx: number[] = [];
  for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) { const k = i * m + j, x = -1 + 2 * i / n, z = -1 + 2 * j / n; pos[3 * k] = x; pos[3 * k + 2] = z; delay[k] = Math.hypot(x, z) / 1.4143; }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = i * m + j, b = a + 1, c = a + m, d = c + 1; idx.push(a, b, c, b, d, c); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx);
  g.add(new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, ...T.surf })));
  const pairs: number[] = [], every = n / 12;
  for (let a = 0; a <= n; a += every) for (let b = 0; b < n; b++) pairs.push(a * m + b, a * m + b + 1, b * m + a, (b + 1) * m + a);
  const lp = new Float32Array(pairs.length * 3), lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
  g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: T.wireOp, depthWrite: false })));
  const c = new THREE.Color(); let rv = 1;
  const grow = (d: number) => ease(rv * 1.7 - d * 0.7); // rises from the centre outward
  return {
    m, cnt,
    field() { // scratch buffer of raw values with its own min/max
      const v = new Float32Array(cnt), F: Field = { v, mn: 0, mx: 1,
        fill(f) { let mn = Infinity, mx = -Infinity; for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) { const x = f(i / n, j / n); v[i * m + j] = x; if (x < mn) mn = x; if (x > mx) mx = x; } F.mn = mn; F.mx = mx; return F; },
        norm(k, lo = F.mn, hi = F.mx) { return clamp((v[k] - lo) / ((hi - lo) || 1)); } };
      return F;
    },
    draw(hOf, colOf, reveal) { // hOf(k) in 0..1, colOf(k, h, color)
      rv = reveal;
      for (let k = 0; k < cnt; k++) { const h = hOf(k); pos[3 * k + 1] = h * H * grow(delay[k]); colOf(k, h, c); col[3 * k] = c.r; col[3 * k + 1] = c.g; col[3 * k + 2] = c.b; }
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true; geo.computeVertexNormals();
      for (let q = 0; q < pairs.length; q++) { const k = pairs[q]; lp[3 * q] = pos[3 * k]; lp[3 * q + 1] = pos[3 * k + 1] + 0.004; lp[3 * q + 2] = pos[3 * k + 2]; }
      lg.attributes.position.needsUpdate = true;
    },
    yAt(x, z, h) { return h * H * grow(Math.hypot(x, z) / 1.4143); },
  };
}
export function makeMarker(g: THREE.Object3D, color: THREE.ColorRepresentation = T.mark): Marker { // glowing "you are here" ball with a stem and a pulsing ring on the floor
  const hdr = new THREE.Color(color).multiplyScalar(1.1);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: DOT, color, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false })); halo.scale.setScalar(0.24); g.add(halo); // soft glow in the true colour, instead of over-driving the ball
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.042, 28, 20), new THREE.MeshBasicMaterial({ color: hdr })); g.add(ball);
  const stem = thin(g, [[0, 0, 0], [0, 1, 0]], color, 0.7);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: hdr, transparent: true, depthWrite: false, side: THREE.DoubleSide })); g.add(ring);
  return { set(x, y, z, t) {
    ball.position.set(x, y, z); halo.position.set(x, y, z); ball.scale.setScalar(1 + 0.08 * Math.sin(t * 4));
    const p = stem.geometry.attributes.position; p.setXYZ(0, x, 0, z); p.setXYZ(1, x, y, z); p.needsUpdate = true;
    const w = (t * 0.7) % 1; ring.position.set(x, 0.003, z); ring.scale.setScalar(0.04 + 0.2 * w); ring.material.opacity = 0.8 * (1 - w);
  } };
}

// Matte boxes for histograms, order books and matrices, drawn in one call. Bar i stands on (x, y, z), is w wide and d deep,
// and reaches from y to y + h (h may be negative). Pass a THREE.Color (T.matte.*) to recolour it.
export function makeBars(g: THREE.Object3D, n: number, { opacity = 1 }: { opacity?: number } = {}): Bars {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, envMapIntensity: 0.3, transparent: opacity < 1, opacity }), n);
  mesh.frustumCulled = false; g.add(mesh);
  const M = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { mesh.setMatrixAt(i, M.makeScale(0, 0, 0)); mesh.setColorAt(i, T.matte.bone); }
  return {
    mesh,
    set(i, x, y, z, w, h, d, color) { mesh.setMatrixAt(i, M.makeScale(w, Math.max(Math.abs(h), 1e-4), d).setPosition(x, h < 0 ? y + h : y, z)); if (color) mesh.setColorAt(i, color); },
    hide(i) { mesh.setMatrixAt(i, M.makeScale(0, 0, 0)); },
    commit() { mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true; },
  };
}
// Soft round dots for scatter plots and samples. Pass a THREE.Color (T.flat.*) per point.
export function makePoints(g: THREE.Object3D, n: number, { size = 0.05, opacity = 1 }: { size?: number; opacity?: number } = {}): Points {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3).fill(0.8), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({ map: DOT, size, vertexColors: true, transparent: true, opacity, depthWrite: false })); points.frustumCulled = false; g.add(points);
  return {
    points,
    set(i, x, y, z, color) { pos[3 * i] = x; pos[3 * i + 1] = y; pos[3 * i + 2] = z; if (color) { col[3 * i] = color.r; col[3 * i + 1] = color.g; col[3 * i + 2] = color.b; } },
    commit(count = n) { geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true; geo.setDrawRange(0, Math.max(0, Math.round(count))); },
  };
}
// A translucent band with n cross-sections: the area under a curve, a confidence cone, a drawdown. set() hangs a curtain from (x, y, z)
// down to height y0; span() joins any two points. Unlit, so it never blows out.
export function makeRibbon(g: THREE.Object3D, n: number, { color = T.ink, opacity = 0.22 }: { color?: THREE.ColorRepresentation; opacity?: number } = {}): Ribbon {
  const pos = new Float32Array(n * 6), col = new Float32Array(n * 6), idx: number[] = [], base = new THREE.Color(color), geo = new THREE.BufferGeometry();
  for (let i = 0; i < n * 2; i++) { col[3 * i] = base.r; col[3 * i + 1] = base.g; col[3 * i + 2] = base.b; }
  for (let i = 0; i < n - 1; i++) { const a = 2 * i; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false })); mesh.frustumCulled = false; g.add(mesh);
  const R: Ribbon = {
    mesh,
    span(i, ax, ay, az, bx, by, bz, c) { const o = 6 * i; pos[o] = ax; pos[o + 1] = ay; pos[o + 2] = az; pos[o + 3] = bx; pos[o + 4] = by; pos[o + 5] = bz; if (c) { col[o] = col[o + 3] = c.r; col[o + 1] = col[o + 4] = c.g; col[o + 2] = col[o + 5] = c.b; } },
    set(i, x, y, z, y0 = 0, c) { R.span(i, x, y0, z, x, y, z, c); },
    commit(count = n) { geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true; geo.setDrawRange(0, Math.max(0, Math.round(count) - 1) * 6); },
  };
  return R;
}
// A bundle of thin paths (simulated futures), stored by time step so commit(steps) sweeps them in from the start. Additive: crossings brighten.
export function makeThreads(g: THREE.Object3D, nPaths: number, nSteps: number, { opacity = 0.8 }: { opacity?: number } = {}): Threads {
  const pos = new Float32Array(nPaths * nSteps * 6), col = new Float32Array(nPaths * nSteps * 6), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false })); lines.frustumCulled = false; g.add(lines);
  return {
    lines,
    set(i, k, x, y, z) { // point k (0..nSteps) of path i
      if (k < nSteps) { const o = (k * nPaths + i) * 6; pos[o] = x; pos[o + 1] = y; pos[o + 2] = z; }
      if (k > 0) { const o = ((k - 1) * nPaths + i) * 6 + 3; pos[o] = x; pos[o + 1] = y; pos[o + 2] = z; }
    },
    tint(i, c, from = 0.35) { // colour of path i (T.threads.*), fading in along its length
      for (let k = 0; k < nSteps; k++) { const o = (k * nPaths + i) * 6, f = from + (1 - from) * k / nSteps; col[o] = col[o + 3] = c.r * f; col[o + 1] = col[o + 4] = c.g * f; col[o + 2] = col[o + 5] = c.b * f; }
    },
    commit(steps = nSteps) { geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true; geo.setDrawRange(0, Math.round(clamp(steps, 0, nSteps)) * nPaths * 2); },
  };
}
// A faint reference sheet: a zero level, a threshold, a wall. Flat on the floor unless upright (then it faces +z; rotate it as needed).
export function makePlane(g: THREE.Object3D, { w = 2, d = 2, color = 0xffffff, opacity = 0.07, upright = false }: { w?: number; d?: number; color?: THREE.ColorRepresentation; opacity?: number; upright?: boolean } = {}) {
  const geo = new THREE.PlaneGeometry(w, d); if (!upright) geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false })); g.add(m); return m;
}
