import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
export const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, damp = THREE.MathUtils.damp;
export const smooth = (x: number, a = 0, b = 1) => THREE.MathUtils.smoothstep(x, a, b);
export const back = (x: number) => { x = clamp(x, 0, 1); const c = 1.4; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
export const C = { ink: '#15161c', blue: '#2743ff', white: '#ffffff', yellow: '#ffcb2e', orange: '#ff7043', violet: '#b9a5ff', sand: '#efe6d2' };
const mats = new Map<string, THREE.MeshStandardMaterial>();
export const mat = (c: string, r = .55, m = 0, e = 0) => { const k = c + r + m + e; if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: c, emissiveIntensity: e })); return mats.get(k)!; };
export function box(w: number, h: number, d: number, m: THREE.Material | string, r = .04) {
  const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), typeof m === 'string' ? mat(m) : m); o.castShadow = true; o.receiveShadow = true; return o;
}
export const cyl = (r: number, h: number, m: THREE.Material | string, seg = 32) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), typeof m === 'string' ? mat(m) : m); o.castShadow = true; return o; };
export const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z = 0) => { o.position.set(x, y, z); return o; };

export type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;
export class Panel {
  tex: THREE.CanvasTexture; mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; g: CanvasRenderingContext2D; private key = '';
  constructor(public w: number, public h: number, res = 512) {
    const c = document.createElement('canvas'); c.width = Math.round(res * w / Math.max(w, h)); c.height = Math.round(res * h / Math.max(w, h)); this.g = c.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, toneMapped: false }));
  }
  draw(key: string, f: Draw) { if (key === this.key) return this; this.key = key; const c = this.g.canvas; this.g.clearRect(0, 0, c.width, c.height); f(this.g, c.width, c.height); this.tex.needsUpdate = true; return this; }
}
export function wrap(g: CanvasRenderingContext2D, s: string, x: number, y: number, w: number, lh: number) {
  let l = '', n = 0; for (const word of s.split(' ')) { if (g.measureText(l + word).width > w && l) { g.fillText(l.trimEnd(), x, y + n++ * lh); l = ''; } l += word + ' '; } g.fillText(l.trimEnd(), x, y + n++ * lh); return n;
}
/** A flat pill label that lives in the 3D scene. */
export function label(text: string, bg: string, ink: string, h = .2, head = false) {
  const m = document.createElement('canvas').getContext('2d')!; const font = head ? "60px 'Anton'" : "600 52px 'Geist Variable',sans-serif"; m.font = font;
  const s = head ? text.toUpperCase() : text, w = m.measureText(s).width + 72, p = new Panel(h * w / 104, h, Math.max(w, 104) * 1.5);
  p.draw(s, (g, W, H) => { const k = H / 104; g.scale(k, k); g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, W / k, 104, 52); g.fill(); g.font = font; g.fillStyle = ink; g.textBaseline = 'middle'; g.fillText(s, 36, head ? 56 : 54); });
  return p.mesh;
}
export function studioEnv(r: THREE.WebGLRenderer) {
  const s = new THREE.Scene(), card = (c: string, i: number, w: number, h: number, p: [number, number, number]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
  s.background = new THREE.Color('#7d8296'); card('#fff', 6, 5, 5, [-5, 4, 5]); card('#e4eaff', 4, 3, 6, [6, 2, 3]); card('#fff', 4, 8, 3, [0, 7, 0]);
  const p = new THREE.PMREMGenerator(r), t = p.fromScene(s, .03).texture; p.dispose(); return t;
}
export function lights(s: THREE.Scene, key = 2, map = 1024, reach = 3) {
  const k = new THREE.DirectionalLight('#fff', key); k.position.set(-2.2, 4.4, 4); k.castShadow = true; k.shadow.mapSize.set(map, map); k.shadow.radius = 6; k.shadow.bias = -.0006; k.shadow.normalBias = .02;
  Object.assign(k.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: .1, far: 14 }); s.add(k, k.target, new THREE.AmbientLight('#e6eaff', .9)); return k;
}
