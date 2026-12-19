// The palette: every colour the 3D scenes use comes from here.
import * as THREE from 'three';

export const T = { // black and bone-white, one vermilion signal colour, film grain on top
  bg: ['#141414', '#090909', '#030303'], floor: '#e8e3d8', floorBase: [0.85, 0.83, 0.79], floorGlow: 0.07, floorFade: 4.2, dustSize: 0.024, dust: '#d8d3c8', rim: '#ffffff', bloom: 0.22, accent: '#f1ece1',
  ink: '#f1ece1', sub: '#a39e94', line: '#8f8b83', wireOp: 0.3, stops: ['#161615', '#3b3a37', '#85827b', '#c9c5bb', '#ebe7dd'],
  surf: { roughness: 0.6, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.5 },
  mark: '#ff5a36', markText: '#ff8a6b', second: '#f1ece1', ball: '#ffffff', up: '#ece7dc', dn: '#ff5a36', thread: 0.5,
  b: { tp: '#ff5a36', fp: '#f1ece1', fn: '#5c2414', tn: '#121212', tpText: '#ff8a6b', fpText: '#f1ece1' },
  pca: { lo: '#5a5751', hi: '#f6f2e8', shell: '#d9d5cb', wire: '#f1ece1', shadow: '#8f8b83' },
  k: { grow: '#f4efe4', flat: '#6f6c66', lose: '#ff5a36' },
};
T.ramp = T.stops.map(c => new THREE.Color(c));
