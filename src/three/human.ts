import * as THREE from 'three';
import { Avatar, loadAvatarAssets, type ClipName } from './avatar';
import { C, Panel, at, box, clamp, cyl, damp, lerp, lights, mat, smooth, studioEnv } from './kit';
import { city, fastlane, phone, queue, tools, type Prop } from './props';
import { journey } from '../content';

/**
 * The fixed, full-page canvas the character lives in.
 *  intro   : a portrait card follows the page's slots and flips between two real 3D scenes
 *  journey : he walks past five set pieces, one per job
 *  finale  : he comes back and waves
 */
const FOV = 26, VIS = 2, DIST = VIS / 2 / Math.tan(FOV * Math.PI / 360);
const CARD = { w: .575, h: .76, y0: .93, r: .035, d: .03 };
const $ = <T extends Element>(s: string) => document.querySelector<T>(s)!;

/** Clipping planes that match the card's rounded outline, so the figure is cropped by the card but can lean out of its top. */
class CardClip {
  planes = Array.from({ length: 9 }, () => new THREE.Plane()); private l: THREE.Plane[] = []; private wide = 0;
  /** side: which edge opens when an arm needs to leave the frame (1 = screen left on the front face) */
  constructor(private side = 1) { this.shape(0); }
  private shape(open: number) {
    const w = CARD.w / 2, h = CARD.h / 2, r = CARD.r, a0 = this.side > 0 ? open : 0, b0 = this.side > 0 ? 0 : open, v = (x: number, y: number, c: number) => new THREE.Plane(new THREE.Vector3(x, y, 0), c);
    this.l = [v(0, 1, h), v(1, 0, w + a0), v(-1, 0, w + b0)];
    for (const a of [22.5, 45, 67.5]) { const n = a * Math.PI / 180, nx = Math.cos(n), ny = Math.sin(n), c = (w - r) * nx + (h - r) * ny + r; this.l.push(v(nx, ny, c + a0 * nx), v(-nx, ny, c + b0 * nx)); }
  }
  set(m: THREE.Matrix4, open: number) { if (open !== this.wide) this.shape(this.wide = open); this.l.forEach((p, i) => this.planes[i].copy(p).applyMatrix4(m)); }
  off() { this.planes.forEach(p => p.set(new THREE.Vector3(0, 1, 0), 99)); }
}
function clipAll(o: THREE.Object3D, planes: THREE.Plane[]) {
  o.traverse(n => { const m = (n as THREE.Mesh).material; if (!m) return; const own = (x: THREE.Material) => (x as any).isMeshStandardMaterial ? x.clone() : x; // kit materials are shared, so take a private copy
    const list = Array.isArray(m) ? m : [m], mine = list.map(own); (n as THREE.Mesh).material = Array.isArray(m) ? mine : mine[0];
    for (const x of mine) { x.clippingPlanes = planes; x.clipShadows = false; (x as any).clipping = true; } });
}

export class Human {
  private r: THREE.WebGLRenderer; private s = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(FOV, 1, .1, 30);
  private a!: Avatar; private b!: Avatar; private card = new THREE.Group(); private front = new THREE.Group(); private rear = new THREE.Group(); private stage = new THREE.Group();
  private clipA = new CardClip(); private clipB = new CardClip(-1); private props: { p: Prop; g: THREE.Group; k: number }[] = []; private floor!: THREE.Mesh; private screen!: Panel;
  private key: THREE.DirectionalLight; private ptr = new THREE.Vector2(0, .1); private ptrOn = false; private mode = ''; private dist = 0; private yaw = .2; private vel = 0; private open = 0; private greeted = false;
  private slots = ['hero', 'build', 'about'].map(k => $(`[data-slot=${k}]`)); private secs = ['#hero', '#build', '#about'].map(k => $(k)); private sj = $('#journey'); private se = $('#contact');
  private W = 0; private H = 0; onChapter: (i: number, f: number) => void = () => {}; chapter = -1;

  constructor(canvas: HTMLCanvasElement, private reduced: boolean) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.r.localClippingEnabled = true; this.r.shadowMap.enabled = true; this.s.environment = studioEnv(this.r); this.s.environmentIntensity = .55;
    this.key = lights(this.s, 2.2, 1024, 1.5); this.cam.position.z = DIST; this.resize();
    addEventListener('pointermove', e => { this.ptr.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); this.ptrOn = e.pointerType === 'mouse'; }, { passive: true });
  }
  resize() {
    const c = this.r.domElement; this.W = c.clientWidth; this.H = c.clientHeight; this.r.setPixelRatio(Math.min(devicePixelRatio, this.W < 860 ? 1.75 : 2) * this.q); this.r.setSize(this.W, this.H, false); this.cam.aspect = this.W / this.H; this.cam.updateProjectionMatrix();
  }
  q = 1;

  async load(onProgress: (p: number) => void) {
    const assets = await loadAvatarAssets(p => onProgress(p * .9));
    this.a = await Avatar.create(assets); onProgress(.95); this.b = await Avatar.create(assets);
    this.buildCard(); this.buildJourney(); this.a.play('idle', 0); this.b.play('sit2', 0);
    for (let i = 0; i < 40; i++) { this.a.update(1 / 30); this.b.update(1 / 30); }
    this.r.compile(this.s, this.cam); this.ready = true; onProgress(1);
  }
  private ready = false;
  wave() { this.a.gesture('wave'); }

  private buildCard() {
    const slab = box(CARD.w, CARD.h, CARD.d, new THREE.MeshBasicMaterial({ color: C.blue }), .012);
    const sh = new THREE.Shape(), w = CARD.w / 2, h = CARD.h / 2, r = CARD.r; sh.moveTo(-w + r, -h); sh.lineTo(w - r, -h); sh.absarc(w - r, -h + r, r, -Math.PI / 2, 0); sh.lineTo(w, h - r); sh.absarc(w - r, h - r, r, 0, Math.PI / 2); sh.lineTo(-w + r, h); sh.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI); sh.lineTo(-w, -h + r); sh.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5);
    (slab as THREE.Mesh).geometry = new THREE.ExtrudeGeometry(sh, { depth: CARD.d, bevelEnabled: false, curveSegments: 10 }); slab.position.z = -CARD.d / 2; slab.castShadow = slab.receiveShadow = false;
    const shade = new THREE.ShapeGeometry(sh, 10), sm = new THREE.ShadowMaterial({ color: '#0a1466', opacity: .42 });
    const s1 = at(new THREE.Mesh(shade, sm), 0, 0, CARD.d / 2 + .001), s2 = at(new THREE.Mesh(shade, sm), 0, 0, -CARD.d / 2 - .001); s1.receiveShadow = s2.receiveShadow = true; s2.rotation.y = Math.PI;
    // front: bust, leaning out of the frame
    this.front.add(this.a.root); this.a.root.position.set(0, -CARD.y0 - CARD.h / 2, CARD.d / 2 + .11);
    // back: over the shoulder at the desk, squashed in depth like a relief
    const d = new THREE.Group(), desk = at(box(1.9, .04, .74, '#e9ecf7', .015), .1, .70, .60), lap = new THREE.Group();
    this.screen = new Panel(.5, .32, 640); const lid = new THREE.Group(); lid.add(box(.53, .35, .015, C.ink, .008), at(this.screen.mesh, 0, 0, -.009)); this.screen.mesh.rotation.y = Math.PI; at(lid, 0, .18, .1); lid.rotation.x = .28; lap.add(at(box(.53, .018, .34, '#c9ccd6', .008), 0, .012, -.09), lid); at(lap, -.02, .72, .47); lap.rotation.y = -.25; lap.scale.setScalar(1.18);
    const mug = new THREE.Group(); mug.add(at(cyl(.04, .1, C.orange), 0, .05)); at(mug, .36, .72, .30);
    const pot = new THREE.Group(); pot.add(at(cyl(.07, .12, C.yellow), 0, .06)); for (let i = 0; i < 9; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(.05, 10, 8), mat('#1f9d63', .7)); l.scale.set(.5, 2.2, .25); l.position.set(Math.cos(i * 2.4) * .05, .2 + (i % 3) * .035, Math.sin(i * 2.4) * .04); l.rotation.set(Math.sin(i * 2.4) * .6, i, -Math.cos(i * 2.4) * .6); l.castShadow = true; pot.add(l); } at(pot, -.42, .72, .66);
    d.add(this.b.root, desk, lap, mug, pot); d.rotation.y = Math.PI - .78; at(d, 0, 0, 0);
    const relief = new THREE.Group(); relief.add(d); relief.scale.set(.82, .82, .40); relief.rotation.x = .16; relief.position.set(-.155, -.80, CARD.d / 2 + .12); this.rear.add(relief); this.rear.rotation.y = Math.PI; this.b.gazeWeight = 0; this.b.smile = .1;
    this.card.add(slab, s1, s2, this.front, this.rear); this.s.add(this.card);
    clipAll(this.a.root, this.clipA.planes); clipAll(this.rear, this.clipB.planes);
  }

  private buildJourney() {
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 5), new THREE.ShadowMaterial({ opacity: .16 })); this.floor.rotation.x = -Math.PI / 2; this.floor.receiveShadow = true; this.stage.add(this.floor);
    this.props = [queue(), fastlane(), city(), phone(), tools()].map(p => { const g = new THREE.Group(); g.add(p.group); this.stage.add(g); return { p, g, k: 0 }; }); this.s.add(this.stage);
  }

  private drawScreen(t: number) {
    const code = ['@Tool("apply_leave")', 'public Result apply(LeaveRequest r) {', '  access.check(user, r);', '  var plan = preview(r);', '  conflicts.verify(plan);', '  return leave.save(plan);', '}'], total = code.join('').length, n = Math.floor(t * 16) % (total + 60);
    this.screen.draw('' + Math.min(n, total), (g, w, h) => {
      g.fillStyle = '#0d1030'; g.fillRect(0, 0, w, h); g.fillStyle = '#1a2057'; g.fillRect(0, 0, w, 34); [C.orange, C.yellow, '#46d08a'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(24 + i * 24, 17, 7, 0, 7); g.fill(); });
      g.font = "600 27px ui-monospace,Menlo,monospace"; let left = n; code.forEach((l, i) => { const s = l.slice(0, Math.max(0, left)); left -= l.length; g.fillStyle = i ? (i === 6 ? '#fff' : i === 1 ? C.violet : '#dfe4ff') : C.yellow; g.fillText(s, 26, 82 + i * 45); });
    });
  }

  private setMode(m: string) {
    if (m === this.mode) return; this.mode = m; const card = m === 'card';
    this.card.visible = card; this.stage.visible = m === 'walk'; this.a.root.visible = m !== ''; this.r.domElement.style.visibility = m ? 'visible' : 'hidden';
    if (card) { this.front.add(this.a.root); this.a.root.position.set(0, -CARD.y0 - CARD.h / 2, CARD.d / 2 + .11); this.a.root.rotation.y = 0; this.a.root.scale.setScalar(1); this.a.walk(0, 0); this.a.play('idle', .3); }
    else if (m) { this.s.add(this.a.root); this.clipA.off(); if (m === 'end') { this.a.walk(0, 0); this.a.play('idle', .3); this.greeted = false; } }
    this.a.vrm.springBoneManager?.reset();
  }

  frame(t: number, dt: number) {
    if (!this.ready) return; const { H, W } = this, vh = innerHeight, rj = this.sj.getBoundingClientRect(), re = this.se.getBoundingClientRect(), rl = this.secs[2].getBoundingClientRect();
    this.setMode(re.top < vh * .98 && re.bottom > 0 ? 'end' : rj.top < vh && rj.bottom > 0 ? 'walk' : rl.bottom > 0 ? 'card' : ''); if (!this.mode) return;
    const u = VIS / H, wide = W > 860 || W > H * 1.2;
    // he follows the cursor; without one he drifts between you and the page
    const gx = this.ptrOn ? this.ptr.x : Math.sin(t * .5) * .25, gy = this.ptrOn ? this.ptr.y : .1 + Math.sin(t * .37) * .1;
    this.a.gaze.set(gx * this.cam.aspect * 1.1, gy * 1.1, 1.7);
    if (this.mode === 'card') this.cardFrame(t, dt, u, vh); else if (this.mode === 'walk') this.walkFrame(t, dt, u, vh, rj, wide); else this.endFrame(t, dt, u, vh, re, wide);
    this.a.update(dt); this.r.render(this.s, this.cam);
  }

  private cardFrame(t: number, dt: number, u: number, vh: number) {
    const f = [1, 2].map(i => { const x = clamp((vh - this.secs[i].getBoundingClientRect().top) / vh, 0, 1); return this.reduced ? +(x > .5) : smooth(x, .04, .92); });
    const pose = this.slots.map(s => { const r = s.getBoundingClientRect(); return [(r.left + r.width / 2 - this.W / 2) * u, (this.H / 2 - r.top - r.height / 2) * u, r.height * u / CARD.h]; });
    const p = [0, 1, 2].map(k => lerp(lerp(pose[0][k], pose[1][k], f[0]), pose[2][k], f[1])), hold = [[-.05, .0], [.30, -.09], [-.30, .07]], tilt = [0, 1].map(k => lerp(lerp(hold[0][k], hold[1][k], f[0]), hold[2][k], f[1]));
    const m = this.reduced ? 0 : 1, turn = (f[0] + f[1]) * Math.PI, lift = Math.sin(f[0] * Math.PI) + Math.sin(f[1] * Math.PI);
    this.card.position.set(p[0], p[1] + Math.sin(t * .9) * .008 * m, 0); this.card.scale.setScalar(p[2] * (1 - lift * .06));
    this.card.rotation.set((this.ptrOn ? -this.ptr.y * .07 : 0) * m + lift * .1, turn + tilt[0] * m + (this.ptrOn ? this.ptr.x * .10 : Math.sin(t * .6) * .05) * m, tilt[1] * m, 'YXZ');
    this.card.updateMatrixWorld(true); const c = Math.cos(this.card.rotation.y); this.front.visible = c > -.12; this.rear.visible = c < .12;
    this.open = damp(this.open, this.a.waving ? .5 : 0, 7, dt); if (this.open < .002) this.open = 0; this.clipA.set(this.card.matrixWorld, this.open); this.clipB.set(this.card.matrixWorld, .2);
    this.a.play(f[1] > .6 ? 'talk' : 'idle'); this.a.smile = f[1] > .6 ? .4 : .3;
    if (this.rear.visible) { this.b.update(dt); this.drawScreen(t); }
    this.key.position.set(p[0] - 1.6 * p[2], p[1] + 2.4, 3.2); this.key.target.position.set(p[0], p[1], 0); this.key.target.updateMatrixWorld();
  }

  private walkFrame(t: number, dt: number, u: number, vh: number, r: DOMRect, wide: boolean) {
    const n = journey.length, raw = clamp(-r.top / (r.height - vh), 0, 1) * n, i = Math.min(n - 1, Math.floor(raw)), enter = clamp(1 - r.top / vh, 0, 1);
    const fr = raw - i, step = i === n - 1 ? 0 : this.reduced ? +(fr > .8) : smooth(fr, .56, 1), at = i + step - (1 - (this.reduced ? 1 : smooth(enter, .1, 1)));   // stands for a while, then walks to the next chapter
    const metres = 3.4, d = at * metres, move = d - this.dist; this.dist = Math.abs(move) > 6 ? d : damp(this.dist, d, 9, dt); const dm = Math.abs(move) > 6 ? 0 : this.dist - this.lastD; this.lastD = this.dist;
    const v = dt ? dm / dt : 0; this.vel = damp(this.vel, v, 8, dt); const w = smooth(Math.abs(this.vel), .04, .5), dir = this.vel < -.03 ? -1 : 1;
    let sc = .80, fx = Math.min(.22, this.cam.aspect * .16), fy = -.80;
    if (!wide) { // feet land just above the active text block, head stays under the title
      const li = this.jobs[Math.max(0, this.chapter)], top = li ? Math.min(...[...this.jobs].map(l => vh - 66 - l.offsetHeight)) : vh * .55, floorPx = Math.max(vh * .34, top - 14), headPx = 124;
      fy = (this.H / 2 - floorPx) * u; sc = clamp((floorPx - headPx) * u / (this.a.height + .03), .24, .52); fx = -.10;
    }
    const oy = (Math.max(0, r.top) - Math.max(0, vh - r.bottom)) * -u;
    this.a.walk(Math.abs(dm) / sc, w); this.yaw = damp(this.yaw, lerp(wide ? -.25 : .1, dir * 1.12, w), 7, dt);
    this.a.play((['relaxed', 'talk', 'presentL', 'assured', 'presentR'] as ClipName[])[clamp(Math.round(at), 0, n - 1)], .8); this.a.gazeWeight = 1 - w * .75; this.a.smile = .35;
    this.a.root.scale.setScalar(sc); this.a.root.position.set(fx, fy + oy, .25); this.a.root.rotation.y = this.yaw;
    this.stage.position.set(0, fy + oy, 0); const pos = this.dist / metres;
    this.props.forEach((o, j) => { const x = j - pos, near = Math.abs(x) < 1.15; o.g.visible = near; if (!near) { o.k = 0; return; } const vis = x < 0 ? 1 - smooth(-x, .04, .34) : 1 - smooth(x, .25, .95); o.k = this.reduced ? +(Math.abs(x) < .5) : vis; const s = [.58, .58, .50, .74, .62][j] * (wide ? 1 : sc * 1.3); o.g.scale.setScalar(s * Math.max(.001, x < 0 ? vis : 1)); o.g.position.set(fx + [.94, .98, .92, .82, .98][j] * (wide ? 1 : sc * 1.22) + x * metres, j === 2 ? .1 : 0, -.5); o.g.rotation.y = j === 2 ? -.35 : -.18; o.p.group.rotation.x = j === 2 ? .32 : 0; o.p.update(t, o.k, .6); });
    this.key.position.set(fx - 1.4, fy + oy + 3.2, 3); this.key.target.position.set(fx + .2, fy + oy + .6, 0); this.key.target.updateMatrixWorld();
    this.chapter = clamp(Math.round(at), 0, n - 1); this.onChapter(this.chapter, raw);
  }
  private lastD = 0; private jobs = document.querySelector('#jobs')!.children as unknown as HTMLElement[];

  private endFrame(t: number, _dt: number, u: number, vh: number, r: DOMRect, wide: boolean) {
    const e = clamp((vh - r.top) / r.height, 0, 1), s = wide ? 1.12 : .86, top = wide ? .22 : .18, y = lerp(-3.1, top - this.a.height * s, this.reduced ? 1 : 1 - (1 - smooth(e, .25, .95)) ** 2);
    this.a.root.scale.setScalar(s); this.a.root.position.set(0, y, 0); this.a.root.rotation.y = Math.sin(t * .4) * .05; this.a.gazeWeight = 1; this.a.smile = .5; void u;
    if (e > .86 && !this.greeted) { this.greeted = true; this.a.gesture('wave'); } if (e < .4) this.greeted = false;
    this.key.position.set(-1.6, 3, 3); this.key.target.position.set(0, 0, 0); this.key.target.updateMatrixWorld();
  }
}
