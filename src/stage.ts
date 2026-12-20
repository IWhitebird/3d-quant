// The shared stage: renderer, post-processing, camera, lights, floor and dust. Scenes draw into `world`.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { T } from './theme';

export const stage = document.getElementById('stage')!;
export let renderer: THREE.WebGLRenderer;
try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true }); }
catch (e) { document.getElementById('err')!.style.display = 'grid'; throw e; }
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
stage.append(renderer.domElement);
export const scene3 = new THREE.Scene();
export function setBackdrop(stops: readonly [string, string, string]) { // deep vertical gradient behind everything
  const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d')!, gr = x.createLinearGradient(0, 0, 0, 256);
  [0, 0.55, 1].forEach((at, i) => gr.addColorStop(at, stops[i])); x.fillStyle = gr; x.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; (scene3.background as THREE.Texture | null)?.dispose(); scene3.background = t;
}
scene3.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene3.environmentIntensity = 0.55;
export const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
export const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.5; controls.minDistance = 2; controls.maxDistance = 10;
export const key = new THREE.DirectionalLight(0xffffff, 2.0); key.position.set(3, 5, 2); scene3.add(key);
export const rim = new THREE.DirectionalLight(0x7aa2ff, 1.2); rim.position.set(-4, 2, -3); scene3.add(rim);

export const DOT = (() => { // soft round sprite shared by every point cloud
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, '#fff'); gr.addColorStop(0.45, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
export const floorMat = new THREE.ShaderMaterial({ // infinite-feeling grid that fades with distance, plus a soft accent glow under the model
  transparent: true, depthWrite: false, uniforms: { uColor: { value: new THREE.Color('#5eead4') }, uBase: { value: new THREE.Vector3(0.5, 0.6, 0.9) }, uGlow: { value: 0.16 }, uFade: { value: 6.5 } },
  vertexShader: 'varying vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
  fragmentShader: `varying vec3 vP; uniform vec3 uColor; uniform vec3 uBase; uniform float uGlow; uniform float uFade;
    float grid(vec2 p,float s){ vec2 q=p/s; vec2 g=abs(fract(q-.5)-.5)/fwidth(q); return 1.-min(min(g.x,g.y),1.); }
    void main(){ float d=length(vP.xz); float a=(grid(vP.xz,.2)*.16+grid(vP.xz,1.)*.34)*smoothstep(uFade,.6,d);
      float glow=exp(-d*d*.55)*uGlow; gl_FragColor=vec4(mix(uBase,uColor,.45)*a+uColor*glow, a+glow); }`,
});
export const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 16).rotateX(-Math.PI / 2), floorMat); floor.position.y = -0.004; scene3.add(floor);
export const dust = (() => { // slow drifting motes give the space depth
  const n = 420, pos = new Float32Array(n * 3), r = Math.random;
  for (let i = 0; i < n; i++) { pos[3 * i] = (r() - .5) * 14; pos[3 * i + 1] = r() * 5; pos[3 * i + 2] = (r() - .5) * 14; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x9fb4ff, map: DOT, size: 0.035, transparent: true, opacity: 0.45, depthWrite: false })); scene3.add(p); return p;
})();
export const world = new THREE.Group(); scene3.add(world);

export const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene3, camera));
export const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.42, 0.4, 1.15); composer.addPass(bloom); // only deliberately over-driven pixels glow, never a plainly lit surface
composer.addPass(new OutputPass());
export const fatMats: LineMaterial[] = []; // thick-line materials need the viewport size, so the stage keeps track of them
export const view = new THREE.Vector2(1, 1);
new ResizeObserver(() => {
  const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
  const pr = Math.min(devicePixelRatio, 2); view.set(w, h);
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false); composer.setPixelRatio(pr); composer.setSize(w, h);
  camera.aspect = w / h; camera.fov = w / h < 1 ? 52 : 38; camera.updateProjectionMatrix();
  fatMats.forEach(m => m.resolution.copy(view));
}).observe(stage);

{ // apply the palette to the shared stage
  setBackdrop(T.bg); floorMat.uniforms.uBase.value.set(...T.floorBase); floorMat.uniforms.uGlow.value = T.floorGlow; floorMat.uniforms.uFade.value = T.floorFade;
  floorMat.uniforms.uColor.value.set(T.floor); dust.material.size = T.dustSize; dust.material.color.set(T.dust); rim.color.set(T.rim); bloom.strength = T.bloom;
}
