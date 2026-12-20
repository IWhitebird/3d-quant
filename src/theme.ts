// The palette: every colour the 3D scenes use comes from here.
import * as THREE from 'three';

const tone = (hex: string, k = 1) => new THREE.Color(hex).multiplyScalar(k);
const base = { // black and bone-white, one vermilion signal colour, film grain on top
  bg: ['#141414', '#090909', '#030303'] as [top: string, middle: string, bottom: string], floor: '#e8e3d8', floorBase: [0.85, 0.83, 0.79] as [r: number, g: number, b: number], floorGlow: 0.07, floorFade: 4.2, dustSize: 0.024, dust: '#d8d3c8', rim: '#ffffff', bloom: 0.22, accent: '#f1ece1',
  ink: '#f1ece1', sub: '#a39e94', line: '#8f8b83', wireOp: 0.3, stops: ['#161615', '#3b3a37', '#85827b', '#c9c5bb', '#ebe7dd'],
  surf: { roughness: 0.6, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.5 },
  mark: '#ff5a36', markText: '#ff8a6b', second: '#f1ece1', ball: '#ffffff', up: '#ece7dc', dn: '#ff5a36', thread: 0.5,
  b: { tp: '#ff5a36', fp: '#f1ece1', fn: '#5c2414', tn: '#121212', tpText: '#ff8a6b', fpText: '#f1ece1' },
  pca: { lo: '#5a5751', hi: '#f6f2e8', shell: '#d9d5cb', wire: '#f1ece1', shadow: '#8f8b83' },
  k: { grow: '#f4efe4', flat: '#6f6c66', lose: '#ff5a36' },
};
export const T = {
  ...base,
  ramp: base.stops.map(c => new THREE.Color(c)),
  // Ready-made THREE.Color tones, so scenes never hard-code a colour.
  matte: { bone: tone(base.ink, 0.7), red: tone(base.mark, 0.9), grey: tone('#85827b', 0.75), dark: tone('#2b2a28') }, // big lit shapes: already dimmed, so the key light never pushes them into bloom
  glow: { bone: tone('#ffffff', 1.5), red: tone(base.mark, 1.1) }, // thin accents only: lines and small balls
  threads: { up: tone(base.up, base.thread), dn: tone(base.dn, 0.8), dim: tone(base.line, 0.45) }, // additive path bundles
  flat: { bone: tone(base.ink), red: tone(base.mark), grey: tone(base.sub), dim: tone(base.line) }, // unlit things: dots and ribbons
};
