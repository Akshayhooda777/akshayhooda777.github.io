import * as THREE from 'three';
import { at, clamp, damp, lights, studioEnv } from './kit';
import { city, phone, queue, type Prop } from './props';
import { fulcrum } from './scenes/fulcrum';
import { tarash } from './scenes/tarash';

/** One WebGL context draws every project scene, then copies the frame into whichever 2D canvas is on screen. */
export interface StageScene { scene: THREE.Scene; camera: THREE.PerspectiveCamera; n: number; update(t: number, dt: number, p: number, w: number, h: number): void }
function card(p: Prop, bg: string, o: { fov?: number; pos: [number, number, number]; look: [number, number, number]; turn: number; scale: number }): StageScene & { load: number } {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(o.fov ?? 28, 1, .1, 40); scene.background = new THREE.Color(bg); const l = lights(scene, 2.2, 1024, 2.6); l.position.set(-2, 4.6, 3);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: .18 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor); const g = new THREE.Group(); g.add(p.group); g.scale.setScalar(o.scale); scene.add(g); let k = 0;
  const s = { scene, camera, n: 1, load: .5, update(t: number, dt: number, q: number, w: number, h: number) {
    k = damp(k, q > .28 ? 1 : 0, 2.6, dt); p.update(t, k, s.load); g.rotation.y = o.turn + (q - .5) * .7 + Math.sin(t * .3) * .05; const wide = w > h * 1.1, z = wide ? 1 : clamp(1.32 / (w / h), 1.5, 2); camera.position.set(o.pos[0], o.look[1] + (o.pos[1] - o.look[1]) * z, o.pos[2] * z); camera.lookAt(...o.look); if (wide) camera.setViewOffset(w, h, -w * .19, h * .02, w, h); else camera.setViewOffset(w, h, 0, h * .17, w, h);
  } }; return s;
}
interface Slot { el: HTMLElement; cv: HTMLCanvasElement; ctx: CanvasRenderingContext2D; make: () => StageScene; s?: StageScene; pinned: boolean }

export class Stages {
  private r: THREE.WebGLRenderer; private env: THREE.Texture; private slots: Slot[] = []; private w = 0; private h = 0; load = .5; q = 1;
  onStep: (id: string, step: number, p: number) => void = () => {};
  constructor() {
    this.r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); this.r.shadowMap.enabled = true; this.env = studioEnv(this.r);
    const mk: Record<string, () => StageScene> = {
      fulcrum, tarash, trip: () => card(city(), '#efe6d2', { pos: [0, 4, 5.4], look: [0, .35, 0], turn: -.5, scale: 1.02 }),
      saib: () => card(phone(), '#b9a5ff', { pos: [.2, 1.3, 5.6], look: [.2, .92, 0], turn: -.1, scale: 1.16 }), queue: () => card(queue(), '#ffcb2e', { pos: [0, 2, 6.6], look: [.05, .8, 0], turn: -.25, scale: 1.14 }),
    };
    document.querySelectorAll<HTMLElement>('[data-stage],[data-card]').forEach(el => { const cv = el.querySelector('canvas')!, id = el.dataset.stage ?? el.dataset.card!; this.slots.push({ el, cv, ctx: cv.getContext('2d', { alpha: false })!, make: mk[id], pinned: !!el.dataset.stage }); });
  }
  scene(id: string) { const s = this.slots.find(x => (x.el.dataset.stage ?? x.el.dataset.card) === id)!; return this.ensure(s); }
  private ensure(s: Slot) { if (!s.s) { s.s = s.make(); s.s.scene.environment = this.env; s.s.scene.environmentIntensity = .5; } return s.s; }
  /** Build scenes one at a time while the visitor is still at the top. */
  warm() { const nx = this.slots.find(s => !s.s); if (!nx) return; this.ensure(nx); nx.s!.update(0, .016, .5, 800, 600); (this.r as any).compileAsync?.(nx.s!.scene, nx.s!.camera); setTimeout(() => this.warm(), 350); }
  frame(t: number, dt: number) {
    const vh = innerHeight;
    for (const s of this.slots) {
      const r = s.el.getBoundingClientRect(); if (r.top > vh + 60 || r.bottom < -60) continue; const id = s.el.dataset.stage ?? s.el.dataset.card!;
      const w = s.cv.clientWidth, h = s.cv.clientHeight; if (!w || !h) continue; if (s.el.dataset.covered) continue;
      const p = s.pinned ? clamp(-r.top / (r.height - vh), 0, 1) : clamp((vh - r.top) / (vh + 1), 0, 1), sc = this.ensure(s), d = Math.min(devicePixelRatio, 1.75) * this.q, W = Math.round(w * d), H = Math.round(h * d);
      if (id === 'trip') (sc as any).load = this.load;
      sc.camera.aspect = w / h; sc.update(t, dt, p, w, h); sc.camera.updateProjectionMatrix();
      if (this.w !== W || this.h !== H) { this.r.setSize(W, H, false); this.w = W; this.h = H; } if (s.cv.width !== W || s.cv.height !== H) { s.cv.width = W; s.cv.height = H; }
      this.r.render(sc.scene, sc.camera); s.ctx.drawImage(this.r.domElement, 0, 0); if (s.pinned) this.onStep(id, clamp(Math.floor(p * (sc.n + 1) - .06), 0, sc.n - 1), p);
    }
  }
}
void at;
