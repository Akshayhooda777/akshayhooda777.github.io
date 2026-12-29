import * as THREE from 'three';
import { C, Panel, at, back, box, clamp, damp, label, lerp, lights, mat, smooth, wrap } from '../kit';
import { roles, type Role } from '../../content';
import type { StageScene } from '../stages';

/** Follow one request through Fulcrum. Six stations on a line; the camera rides beside the packet. */
const GAP = 4.2, M4 = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), COL = new THREE.Color();
const bubble = (g: CanvasRenderingContext2D, s: string, x: number, y: number, w: number, bg: string, ink: string, right = false) => {
  g.font = "500 30px 'Geist Variable',sans-serif"; const m = document.createElement('canvas').getContext('2d')!; m.font = g.font; let l = '', n = 1; for (const k of s.split(' ')) { if (m.measureText(l + k).width > w - 48 && l) { n++; l = ''; } l += k + ' '; }
  const h = n * 40 + 34; g.fillStyle = bg; g.beginPath(); g.roundRect(right ? x - w : x, y, w, h, 26); g.fill(); g.fillStyle = ink; g.textAlign = 'left'; wrap(g, s, (right ? x - w : x) + 24, y + 47, w - 48, 40); return h;
};
export function fulcrum(): StageScene & { setRole(r: Role): void } {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .1, 40); scene.background = new THREE.Color('#080b1f'); scene.fog = new THREE.Fog('#080b1f', 7, 17);
  const key = lights(scene, 2.4, 1024, 4); const rim = new THREE.PointLight('#5a74ff', 40, 9); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 14), new THREE.MeshStandardMaterial({ color: '#0d1233', roughness: .55, metalness: .3 })); floor.rotation.x = -Math.PI / 2; floor.position.set(GAP * 2.5, -1.25, -1); floor.receiveShadow = true; scene.add(floor);
  const st = Array.from({ length: 6 }, (_, i) => { const g = new THREE.Group(); g.position.x = i * GAP; scene.add(g); return g; }), glass = new THREE.MeshPhysicalMaterial({ color: '#8fa0ff', roughness: .12, transmission: 0, transparent: true, opacity: .2, clearcoat: 1, side: THREE.DoubleSide });
  let role: Role = 'employee', spin = 0;

  // the wire and the packet that rides it
  const pts = [[0, -.1, .5], [GAP * .5, .35, .9], [GAP, 0, .2], [GAP * 1.5, -.3, .8], [GAP * 2, 0, .9], [GAP * 2.5, .3, .9], [GAP * 3 + .25, -.55, .4], [GAP * 3.5, -.25, .5], [GAP * 4, .03, .75], [GAP * 4.5, .3, .8], [GAP * 5 - .62, -.42, .5]].map(p => new THREE.Vector3(...p as [number, number, number]));
  const curve = new THREE.CatmullRomCurve3(pts), tube = (r: number, m: THREE.Material) => { const o = new THREE.Mesh(new THREE.TubeGeometry(curve, 420, r, 8), m); scene.add(o); return o; };
  tube(.012, new THREE.MeshBasicMaterial({ color: '#2a3480' })); const lit = tube(.02, new THREE.MeshBasicMaterial({ color: '#8ea1ff' })), litN = lit.geometry.index!.count;
  const packet = new THREE.Mesh(new THREE.SphereGeometry(.1, 24, 16), new THREE.MeshBasicMaterial({ color: '#ffffff' })); scene.add(packet); const glow = new THREE.PointLight('#8ea1ff', 6, 3); packet.add(glow);
  const T = 26, trail = new THREE.InstancedMesh(new THREE.SphereGeometry(.05, 10, 8), new THREE.MeshBasicMaterial({ color: '#8ea1ff' }), T); trail.frustumCulled = false; scene.add(trail);

  // 1 ask
  const ask = new THREE.Group(); ask.add(box(1.72, 2.12, .08, '#1a2150', .06)); const askP = new Panel(1.6, 2, 900); at(askP.mesh, 0, 0, .045); ask.add(askP.mesh); st[0].add(ask);
  // 2 understand
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(.46, 1), new THREE.MeshStandardMaterial({ color: C.blue, roughness: .25, flatShading: true, emissive: C.blue, emissiveIntensity: .35 })), shell = new THREE.Mesh(new THREE.IcosahedronGeometry(.78, 1), new THREE.MeshBasicMaterial({ color: '#7d90ff', wireframe: true, transparent: true, opacity: .35 })); st[1].add(core, shell);
  const parts = [0, 1, 2].map(i => { const g = new THREE.Group(); st[1].add(g); return g; });
  // 3 the tool wall: every tile is one tool
  const N = 1300, wall = new THREE.InstancedMesh(box(.082, .082, .03, '#fff', .012).geometry, new THREE.MeshStandardMaterial({ roughness: .4, metalness: .1 }), N); wall.frustumCulled = false; st[2].add(wall); const pick = [610, 655, 700, 563, 742, 517, 788, 659, 566, 704, 611, 745];
  const files = ['Angular', 'JSF', 'TypeScript'].map((s, i) => { const f = new THREE.Group(); f.add(box(.62, .8, .04, '#ffffff', .04)); const l = label(s, C.blue, '#fff', .15); at(l, 0, .24, .025); f.add(l); for (let k = 0; k < 3; k++) f.add(at(box(.42 - k * .08, .035, .01, '#c4cae6', .004), -.03 - k * .04, .02 - k * .1, .024)); f.scale.setScalar(.8); at(f, -1.12 + i * .1, .62 - i * .56, .9 + i * .1); st[2].add(f); return f; });
  // 4 the gate
  const gate = new THREE.Group(); st[3].add(gate); for (const x of [-.95, .95]) gate.add(at(box(.14, 2.3, .3, '#ffffff', .05), x, -.1)); gate.add(at(box(2.04, .14, .3, '#ffffff', .05), 0, 1.07)); const film = at(new THREE.Mesh(new THREE.PlaneGeometry(1.76, 2.2), glass), 0, -.1); gate.add(film); const scan = at(box(1.76, .02, .02, mat('#9fb0ff', .3, 0, 1.2)), 0, 0, .02); gate.add(scan); gate.rotation.y = .5; gate.position.x = .25;
  const chips = [0, 1, 2, 3].map(() => { const g = new THREE.Group(); st[3].add(g); return g; });
  // 5 execute
  const plates = ['Preview', 'Conflict check', 'Save', 'Read back'].map((s, i) => { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#1c2560', roughness: .35, emissive: C.blue, emissiveIntensity: 0 }); g.add(box(1.7, .26, 1, m, .07)); const l = label(s, '#ffffff', C.ink, .2); at(l, 0, .0, .52); g.add(l); at(g, 0, .78 - i * .5, 0); st[4].add(g); return { g, m }; });
  const loop = new THREE.Mesh(new THREE.TorusGeometry(.78, .02, 8, 60, Math.PI), mat(C.orange, .4, 0, .6)); loop.rotation.z = -Math.PI / 2; at(loop, .8, .03, .2); st[4].add(loop); const rb = label('Rollback', C.orange, C.ink, .17); at(rb, 1.42, .03, .34); st[4].add(rb);
  // 6 answer + trace
  const ans = new THREE.Group(); ans.add(box(1.72, 2.12, .08, '#1a2150', .06)); const ansP = new Panel(1.6, 2, 900); at(ansP.mesh, 0, 0, .045); ans.add(ansP.mesh); at(ans, -.62, -.02, 0); st[5].add(ans);
  const spans = [['Understand', 0, .5, C.violet], ['Find tool', .18, .42, C.yellow], ['Authorize', .42, .22, '#ffffff'], ['Execute', .55, .7, C.blue], ['Answer', 1.1, .32, C.orange]].map(([n, x, w, c], i) => { const g = new THREE.Group(), b = box(1, .13, .13, c as string, .04), l = label(n as string, '#1a2150', '#fff', .12); g.add(b, l); g.scale.setScalar(.8); at(g, .42, .52 - i * .32, .1); st[5].add(g); return { g, b, l, x: x as number, w: w as number }; });
  const tr = label('Langfuse trace', '#ffffff', C.ink, .16); at(tr, .86, .82, .1); st[5].add(tr);

  const clear = (g: THREE.Group) => g.children.slice().forEach(c => { g.remove(c); ((c as THREE.Mesh).material as THREE.MeshBasicMaterial)?.map?.dispose(); });
  function setRole(r: Role) {
    role = r; const d = roles[r]; spin = 1;
    askP.draw(r, (g, w) => { g.fillStyle = '#fff'; g.font = "46px 'Anton'"; g.fillText('FULCRUM', 36, 78); g.fillStyle = '#9aa6e6'; g.font = "500 26px 'Geist Variable'"; g.fillText('Signed in as ' + d.label.toLowerCase(), 36, 122); const h = bubble(g, 'Hi. What do you need done?', 36, 180, 440, '#2b3576', '#fff'); bubble(g, d.ask, w - 36, 180 + h + 26, 470, C.blue, '#fff', true); g.fillStyle = '#2b3576'; g.beginPath(); g.roundRect(36, 780, w - 72, 84, 42); g.fill(); g.fillStyle = '#9aa6e6'; g.font = "500 27px 'Geist Variable'"; g.fillText('Ask for anything', 70, 831); });
    ansP.draw(r, (g, w) => { const h = bubble(g, d.ask, w - 36, 60, 470, C.blue, '#fff', true), h2 = bubble(g, d.answer, 36, 60 + h + 26, 500, '#ffffff', C.ink); g.fillStyle = '#46d08a'; g.beginPath(); g.arc(70, 60 + h + h2 + 90, 26, 0, 7); g.fill(); g.strokeStyle = '#080b1f'; g.lineWidth = 6; g.beginPath(); g.moveTo(58, 60 + h + h2 + 91); g.lineTo(67, 60 + h + h2 + 100); g.lineTo(83, 60 + h + h2 + 81); g.stroke(); g.fillStyle = '#c4cdff'; g.font = "500 27px 'Geist Variable'"; g.fillText('Saved and verified', 112, 60 + h + h2 + 100); });
    parts.forEach((g, i) => { clear(g); g.add(label(d.parts[i], '#ffffff', C.ink, .2)); }); chips.forEach((g, i) => { clear(g); const [n, ok] = d.tools[i]; g.add(label(n, ok ? C.blue : '#3a3f5c', ok ? '#fff' : '#a9aec8', .21)); g.userData.ok = ok; });
  }
  setRole(role); let cx = 0;

  return { scene, camera, setRole, n: 6, update(t, dt, p, w, h) {
    const pos = clamp(p * 7 - .5, 0, 5.4), i = Math.floor(pos), f = pos - i, trip = Math.min(5, i + smooth(f, .35, 1)), wide = w > h * 1.05; cx = damp(cx, trip * GAP, 7, dt); spin = damp(spin, 0, 4, dt);
    const u = clamp((cx / GAP) / 5, 0, 1), pu = curve.getUtoTmapping(u, 0); curve.getPoint(u, V); void pu; packet.position.copy(V); packet.scale.setScalar(1 + Math.sin(t * 6) * .1); lit.geometry.setDrawRange(0, Math.floor(litN * u / 48) * 48);
    // TubeGeometry is arc-length spaced, getPoint is not: place the wire's lit end by arc length instead
    const arc = arcAt(u); lit.geometry.setDrawRange(0, Math.floor(420 * arc) * 48);
    for (let k = 0; k < T; k++) { curve.getPoint(clamp(u - k * .0022, 0, 1), V); S.setScalar(Math.max(.001, (1 - k / T) * smooth(Math.abs(trip * GAP - cx), .01, .4))); trail.setMatrixAt(k, M4.compose(V, Q.identity(), S)); } trail.instanceMatrix.needsUpdate = true;
    const sway = Math.sin(t * .35) * .12, z = wide ? 5.9 : 11.4; const fog = scene.fog as THREE.Fog; fog.near = z + 1.1; fog.far = z + 11; camera.position.set(cx + .5 + sway, .42 + Math.sin(t * .28) * .05, z); camera.lookAt(cx, wide ? 0 : .1, 0); if (wide) camera.setViewOffset(w, h, -w * .155, 0, w, h); else camera.setViewOffset(w, h, 0, h * .05, w, h);
    key.position.set(cx - 2, 4.4, 4); key.target.position.set(cx, 0, 0); key.target.updateMatrixWorld(); rim.position.set(cx + 1.5, 1.4, -2);
    const on = (k: number) => smooth(cx / GAP, k - .85, k - .12), here = (k: number) => 1 - smooth(Math.abs(cx / GAP - k), .15, .8); st.forEach((g, k) => { const gone = smooth(cx / GAP - k, .22, .62); g.visible = gone < .999 && cx / GAP - k > -1.7; g.scale.setScalar(Math.max(.001, 1 - gone)); g.position.y = gone * 1.2; });
    ask.rotation.set(0, .26 + spin * 3 + Math.sin(t * .6) * .04, 0); ask.scale.setScalar(1);
    const a1 = on(1); core.rotation.set(t * .5, t * .7, 0); core.scale.setScalar(Math.max(.001, back(a1) * (1 + Math.sin(t * 3) * .03))); shell.rotation.set(-t * .2, t * .3, 0); shell.scale.setScalar(Math.max(.001, back(a1)));
    parts.forEach((g, k) => { const e = back(a1 * 2.2 - .6 - k * .25), a = -.5 + k * .95 + Math.sin(t * .5) * .1; g.position.set(lerp(-1.6, .55 + (k === 1 ? .35 : 0), clamp(e, 0, 1.2)), .8 - k * .78, .9 + Math.sin(a) * .1); g.scale.setScalar(Math.max(.001, e)); });
    const a2 = on(2), h2 = here(2);
    for (let k = 0; k < N; k++) { const c = k % 46, r = Math.floor(k / 46), an = (c - 21) * .031, R = 3, e = smooth(a2 * 1.9 - c / 46 * .7 - (r % 5) * .02, .05, .7), hit = pick.indexOf(k); V.set(Math.sin(an) * R, (r - 14) * .097 + .08, -Math.cos(an) * R + 2.3); V.lerp(COLV.set(-1.1, V.y * .5, .9), 1 - e); if (hit >= 0) V.z += h2 * (hit ? .32 : .75); Q.setFromEuler(EU.set(0, -an + (1 - e) * 4, (1 - e) * 3)); S.setScalar(Math.max(.001, e * (hit === 0 ? 1 + h2 * 1.3 : 1))); wall.setMatrixAt(k, M4.compose(V, Q, S)); const wv = Math.max(0, Math.sin(t * 1.6 - c * .16 + r * .1)) ** 12; COL.set(hit === 0 ? '#ffffff' : hit > 0 ? C.yellow : k % 3 ? '#2b3a9e' : '#3d50d8').lerp(WHITE, hit < 0 ? wv * .35 : 0); wall.setColorAt(k, COL); } wall.instanceMatrix.needsUpdate = true; wall.instanceColor!.needsUpdate = true;
    files.forEach((g, k) => { g.scale.setScalar(Math.max(.001, .8 * back(a2 * 2 - k * .2))); g.rotation.set(0, .45, Math.sin(t + k) * .03); });
    const a3 = on(3); gate.scale.setScalar(Math.max(.001, back(a3 * 1.5))); scan.position.y = -.1 + Math.sin(t * 1.8) * 1.05;
    chips.forEach((g, k) => { const ok = g.userData.ok, e = back(a3 * 2.4 - .8 - k * .18), pass = smooth(cx / GAP, 2.75, 3) , y = .75 - k * .5; g.position.set(ok ? lerp(-1.4, .38, pass) : -1.08 - Math.abs(Math.sin(t * 2 + k)) * .05, y, ok ? .75 : .6); g.scale.setScalar(Math.max(.001, e * (ok ? 1.12 : .85))); g.rotation.y = .12; });
    const a4 = on(4), seq = (t * .55) % 1.6; plates.forEach(({ g, m }, k) => { g.scale.setScalar(Math.max(.001, back(a4 * 2 - k * .22))); g.rotation.set(.16, -.32 + Math.sin(t * .5) * .04, 0); m.emissiveIntensity = .12 + .95 * smooth(seq, k * .28, k * .28 + .14) * (1 - smooth(seq, 1.35, 1.6)); }); const rk = back(a4 * 2 - 1); loop.scale.setScalar(Math.max(.001, rk)); rb.scale.setScalar(Math.max(.001, rk));
    const a5 = on(5); ans.scale.setScalar(Math.max(.001, .9 * back(a5 * 1.5))); ans.rotation.y = .3 + spin * 3 + Math.sin(t * .6) * .03; tr.scale.setScalar(Math.max(.001, back(a5 * 2 - .7))); spans.forEach((o, k) => { const e = smooth(a5 * 2.2 - .9 - k * .16); o.b.scale.x = Math.max(.001, o.w * e); o.b.position.x = o.x + o.w * e / 2; o.l.position.set(o.x + .22, .14, .02); o.l.scale.setScalar(Math.max(.001, e)); });
  } };
  function arcAt(u: number) { const L = (arcAt as any).L ??= curve.getLengths(400) as number[]; return L[Math.round(u * 400)] / L[400]; }
}
const COLV = new THREE.Vector3(), EU = new THREE.Euler(), WHITE = new THREE.Color('#fff');
