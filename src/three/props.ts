import * as THREE from 'three';
import { C, Panel, at, back, box, clamp, cyl, label, lerp, mat, smooth } from './kit';
/** Set pieces. Each explains one system; `k` 0..1 assembles it, `t` runs it. Shared by the journey and the project cards. */
export interface Prop { group: THREE.Group; update(t: number, k: number, load?: number): void }
const M4 = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

/** NowNow: a monolith's scheduled jobs leave as queue messages, picked up by independent workers. */
export function queue(): Prop {
  const g = new THREE.Group(), mono = new THREE.Group(); g.add(mono); at(mono, -1.05, 0);
  const bricks: THREE.Mesh[] = []; for (let y = 0; y < 5; y++) for (let x = 0; x < 2; x++) { const b = at(box(.3, .24, .5, C.ink, .03), x * .32 - .16, .13 + y * .26); bricks.push(b); mono.add(b); }
  const belt = at(box(1.7, .05, .46, '#ffffff', .02), .02, .33); g.add(belt); for (const x of [-.6, 0, .6]) g.add(at(box(.05, .32, .3, C.ink), x, .16));
  const N = 9, msg = new THREE.InstancedMesh(box(.13, .13, .2, C.blue, .025).geometry, mat(C.blue, .4), N); msg.castShadow = true; g.add(msg);
  const work = [0, 1, 2].map(i => { const w = new THREE.Group(); w.add(at(box(.36, .3, .36, '#ffffff', .05), 0, .16)); const wheel = at(cyl(.085, .05, C.orange, 6), 0, .17, .19); wheel.rotation.x = Math.PI / 2; w.add(wheel); at(w, 1.35, i * .42, 0); g.add(w); return { w, wheel }; });
  g.add(at(label('Scheduler', C.ink, '#fff', .15), -1.05, 1.55, .1), at(label('AWS SQS', C.blue, '#fff', .15), .02, .78, .1), at(label('Workers', '#fff', C.ink, .15), 1.35, 1.48, .1));
  return { group: g, update(t, k) {
    bricks.forEach((b, i) => { const e = back(k * 2 - i * .1); b.scale.setScalar(Math.max(.001, e)); b.position.x = (i % 2) * .32 - .16; b.rotation.y = Math.sin(t * 1.5 + i) * .03; });
    belt.scale.x = Math.max(.001, smooth(k, .2, .7));
    for (let i = 0; i < N; i++) { const u = (t * .16 + i / N) % 1, lane = i % 3, out = smooth(u, .72, 1); V.set(lerp(-.8, 1.2, u), lerp(.42, lane * .42 + .18, out) + Math.sin(u * Math.PI) * .02 + (u < .12 ? (1 - u / .12) * .5 : 0), 0); S.setScalar(smooth(k, .5, .9) * smooth(u, 0, .06) * (1 - smooth(u, .95, 1))); msg.setMatrixAt(i, M4.compose(V, Q.identity(), S)); }
    msg.instanceMatrix.needsUpdate = true; work.forEach(({ w, wheel }, i) => { w.scale.setScalar(Math.max(.001, back(k * 2 - .9 - i * .12))); wheel.rotation.y = t * 3 + i; });
  } };
}

/** FastLane: a car whose road is a stream of HR records processed in batches. */
export function fastlane(): Prop {
  const g = new THREE.Group(), car = new THREE.Group(); g.add(car);
  const s = new THREE.Shape(); s.moveTo(-.95, .2); s.lineTo(-.95, .42); s.quadraticCurveTo(-.93, .52, -.8, .54); s.lineTo(-.52, .57); s.quadraticCurveTo(-.32, .86, -.06, .87); s.lineTo(.2, .87); s.quadraticCurveTo(.42, .85, .58, .58); s.lineTo(.84, .52); s.quadraticCurveTo(.96, .48, .96, .36); s.lineTo(.96, .2); s.closePath();
  const ex = (sh: THREE.Shape, d: number, m: THREE.Material) => { const e = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelSize: .035, bevelThickness: .05, bevelSegments: 4, curveSegments: 18 }), m); e.position.z = -d / 2; e.castShadow = true; return e; };
  car.add(ex(s, .66, mat(C.white, .25, .1)));
  const w = new THREE.Shape(); w.moveTo(-.42, .59); w.quadraticCurveTo(-.27, .81, -.06, .82); w.lineTo(.18, .82); w.quadraticCurveTo(.35, .8, .47, .59); w.closePath(); car.add(ex(w, .72, mat(C.ink, .12, .3)));
  const wheels = [-.57, .57].flatMap(x => [-.36, .36].map(z => { const o = new THREE.Group(), r = cyl(.19, .12, C.ink); r.rotation.x = Math.PI / 2; const h = cyl(.1, .13, '#c9ccd6', 6); h.rotation.x = Math.PI / 2; o.add(r, h); at(o, x, .19, z); car.add(o); return o; }));
  car.add(at(box(.05, .08, .5, mat('#fff3c4', .3, 0, 1)), .98, .43), at(box(.04, .07, .56, mat('#ff3b2e', .3, 0, .9)), -.98, .44));
  const N = 22, doc = new THREE.InstancedMesh(box(.2, .012, .27, C.white, .005).geometry, mat(C.white, .7), N); doc.castShadow = true; g.add(doc);
  const tag = label('Batch processed', C.ink, '#fff', .16); at(tag, -.1, 1.28, .2); g.add(tag);
  return { group: g, update(t, k) {
    car.position.set(lerp(-3.2, 0, back(k)), Math.sin(t * 9) * .006, 0); car.rotation.z = (1 - smooth(k)) * -.05; wheels.forEach(o => o.rotation.z = -t * 7 - k * 12); tag.scale.setScalar(Math.max(.001, back(k * 2 - 1)));
    for (let i = 0; i < N; i++) { const u = (t * .35 + i / N) % 1; V.set(lerp(-1, -2.3, u), .3 + Math.sin(u * 7 + i) * .12 + u * .5, Math.sin(i * 2.4) * .3 * (1 + u)); Q.setFromEuler(new THREE.Euler(u * 5 + i, u * 3, i)); S.setScalar(k * (1 - smooth(u, .7, 1))); doc.setMatrixAt(i, M4.compose(V, Q, S)); } doc.instanceMatrix.needsUpdate = true;
  } };
}

/** CARS24: a city with surge heat, a geofence, and trips running on routes. Traffic follows `load`. */
export function city(): Prop {
  const g = new THREE.Group(), n = 9, st = .3, W = n * st, base = at(box(W + .24, .1, W * .72 + .24, '#ffffff', .05), 0, .05); g.add(base);
  const cells: [number, number, number][] = []; for (let x = 0; x < n; x++) for (let z = 0; z < 7; z++) { const r = Math.abs(Math.sin(x * 12.9 + z * 78.2) * 43758.5) % 1; if (x === 4 || z === 3 || (x === 7 && z > 3) || (x === 1 && z < 3)) continue; cells.push([(x - 4) * st, (z - 3) * st, .12 + r * r * .75]); }
  const b = new THREE.InstancedMesh(box(.22, 1, .22, '#fff', .02).geometry, new THREE.MeshStandardMaterial({ roughness: .6 }), cells.length); b.castShadow = b.receiveShadow = true; g.add(b);
  const path = new THREE.CurvePath<THREE.Vector3>(), p = [[-3, -3], [-3, 0], [0, 0], [0, 0], [3, 0], [3, 3]].map(([x, z]) => new THREE.Vector3(x * st, .13, z * st)); for (let i = 0; i < p.length - 1; i++) if (p[i].distanceTo(p[i + 1]) > .01) path.add(new THREE.LineCurve3(p[i], p[i + 1]));
  const road = (x: number, z: number, w: number, d: number) => g.add(at(box(w, .012, d, C.blue, .005), x, .108, z)); road(-3 * st, -1.5 * st, .05, 3 * st); road(0, 0, 6 * st, .05); road(3 * st, 1.5 * st, .05, 3 * st);
  const N = 26, cars = new THREE.InstancedMesh(box(.13, .07, .075, C.ink, .02).geometry, mat(C.ink, .4), N); cars.castShadow = true; g.add(cars);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.52, .014, 8, 64), mat(C.orange, .4, 0, .5)); ring.rotation.x = Math.PI / 2; at(ring, 3 * st, .14, 2 * st); g.add(ring);
  const pin = new THREE.Group(); pin.add(at(new THREE.Mesh(new THREE.SphereGeometry(.12, 24, 16), mat(C.orange, .3)), 0, .34), at(new THREE.Mesh(new THREE.ConeGeometry(.088, .26, 24), mat(C.orange, .3)), 0, .15)); (pin.children[1] as THREE.Mesh).rotation.x = Math.PI; at(pin, 3 * st, .12, 3 * st); g.add(pin);
  const fare = new Panel(.92, .3, 460); at(fare.mesh, -.1, 1.36, .1); g.add(fare.mesh);
  const col = new THREE.Color(), hot = new THREE.Color(C.orange), cool = new THREE.Color('#fffaf0'), len = path.getLength(), tan = new THREE.Vector3();
  return { group: g, update(t, k, load = .5) {
    cells.forEach(([x, z, h], i) => { const e = back(k * 2.2 - (x + z + 2) * .3); V.set(x, .1 + h * e / 2, z); S.set(1, Math.max(.001, h * e), 1); b.setMatrixAt(i, M4.compose(V, Q.identity(), S)); const heat = Math.exp(-((x - .35) ** 2 + (z + .1) ** 2) * 2.6) * (.15 + load) * (.75 + .25 * Math.sin(t * 2 + x * 4)); b.setColorAt(i, col.copy(cool).lerp(hot, clamp(heat, 0, 1))); }); b.instanceMatrix.needsUpdate = true; b.instanceColor!.needsUpdate = true;
    const on = Math.round(lerp(4, N, load)); for (let i = 0; i < N; i++) { const u = (t * (.05 + .03 * load) + i * .618) % 1; path.getPointAt(u, V); path.getTangentAt(u, tan); V.y = .15; V.x += tan.z * .035; V.z -= tan.x * .035; Q.setFromAxisAngle(UP, Math.atan2(-tan.z, tan.x)); S.setScalar(i < on ? smooth(k, .5, 1) * smooth(u, 0, .04) * (1 - smooth(u, .96, 1)) : 0); cars.setMatrixAt(i, M4.compose(V, Q, S)); } cars.instanceMatrix.needsUpdate = true;
    ring.scale.setScalar((1 + Math.sin(t * 2.4) * .06) * Math.max(.001, k)); pin.position.y = .12 + Math.abs(Math.sin(t * 2.4)) * .08; pin.scale.setScalar(Math.max(.001, back(k * 2 - 1)));
    const surge = (1 + load * .8).toFixed(1); fare.draw(surge, (c, w, h) => { c.fillStyle = C.ink; c.beginPath(); c.roundRect(0, 0, w, h, h / 2); c.fill(); c.fillStyle = '#fff'; c.font = `600 ${h * .42}px 'Geist Variable'`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Surge ' + surge + 'x', w / 2, h * .53); }); fare.mesh.scale.setScalar(Math.max(.001, back(k * 2 - .8))); fare.mesh.position.y = 1.36 + Math.sin(t * 1.4) * .03; void len;
  } };
}

/** StatusNeo: a phone, a one-time code, and the services behind it. */
export function phone(): Prop {
  const g = new THREE.Group(), ph = new THREE.Group(); g.add(ph); ph.add(at(box(.82, 1.62, .09, C.ink, .1), 0, .86)); const scr = new Panel(.74, 1.52, 760); at(scr.mesh, 0, .86, .047); ph.add(scr.mesh);
  scr.draw('app', (c, w, h) => { c.fillStyle = '#fff'; c.beginPath(); c.roundRect(0, 0, w, h, 46); c.fill(); c.fillStyle = C.ink; c.font = "44px 'Anton'"; c.fillText('HELLO', 34, 92); c.fillStyle = '#eef0f6'; for (let i = 0; i < 4; i++) { c.beginPath(); c.roundRect(34, 330 + i * 92, w - 68, 76, 20); c.fill(); } c.font = "600 25px 'Geist Variable'"; c.fillStyle = C.ink; ['Leave', 'Payslips', 'Requests', 'Team'].forEach((s, i) => c.fillText(s, 60, 377 + i * 92)); c.fillStyle = C.violet; c.beginPath(); c.roundRect(34, 126, w - 68, 180, 26); c.fill(); c.fillStyle = C.ink; c.fillText('Enter your code', 58, 172); });
  const dig = '4829'.split('').map((d, i) => { const b = new THREE.Group(); b.add(box(.2, .26, .1, C.blue, .04)); const p = new Panel(.18, .24, 180); p.draw(d, (c, w, h) => { c.fillStyle = '#fff'; c.font = `${h * .72}px 'Anton'`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(d, w / 2, h * .55); }); at(p.mesh, 0, 0, .053); b.add(p.mesh); g.add(b); return b; });
  const sv = ['Auth', 'Notify', 'HR data'].map((s, i) => { const o = new THREE.Group(); o.add(at(box(.44, .28, .3, '#fff', .06), 0, 0)); const l = label(s, '#fff', C.ink, .13); at(l, 0, 0, .16); o.add(l); at(o, 1.15, .38 + i * .52, -.1); g.add(o); return o; });
  const N = 12, dot = new THREE.InstancedMesh(new THREE.SphereGeometry(.03, 12, 8), mat(C.blue, .3), N); g.add(dot);
  return { group: g, update(t, k) {
    ph.scale.setScalar(Math.max(.001, back(k * 1.6))); ph.rotation.y = lerp(1.6, .22, smooth(k)) + Math.sin(t * .8) * .05;
    dig.forEach((b, i) => { const e = back(k * 2.4 - 1 - i * .14); b.scale.setScalar(Math.max(.001, e)); at(b, -.36 + i * .24, 1.14 + Math.sin(t * 2.2 + i * .7) * .035, .32); b.rotation.set(0, .22 + Math.sin(t * 1.3 + i) * .1, 0); });
    sv.forEach((o, i) => { o.scale.setScalar(Math.max(.001, back(k * 2.2 - 1 - i * .14))); o.rotation.y = -.25; });
    for (let i = 0; i < N; i++) { const u0 = (t * .4 + i / N) % 1, u = i % 2 ? u0 : 1 - u0, y = .38 + (i % 3) * .52; V.set(lerp(.42, .95, u), lerp(.86, y, smooth(u)), Math.sin(u * Math.PI) * .12); S.setScalar(smooth(k, .7, 1)); dot.setMatrixAt(i, M4.compose(V, Q.identity(), S)); } dot.instanceMatrix.needsUpdate = true;
  } };
}

/** PeopleStrong: 1,300 individual tiles, one per Fulcrum tool, swarm into a chat bubble. */
export function tools(tile = '#ffffff'): Prop {
  const N = 1300, g = new THREE.Group(), m = new THREE.InstancedMesh(box(.05, .05, .02, tile, .008).geometry, new THREE.MeshStandardMaterial({ roughness: .4 }), N), to: THREE.Vector3[] = [], from: THREE.Vector3[] = []; m.castShadow = true; g.add(m);
  const inside = (x: number, y: number) => { const X = Math.max(Math.abs(x) - .78, 0), Y = Math.max(Math.abs(y) - .33, 0); return Math.hypot(X, Y) < .3 || (x < -.35 && x > -.85 && y < -.5 && y > -.95 && x + .85 > (-.5 - y) * 0 && (x + .85) < .5 - (-.5 - y) * 1.1); };
  const pts: THREE.Vector3[] = []; for (let z = 0; z < 2; z++) for (let y = -1; y < .7; y += .0685) for (let x = -1.1; x < 1.1; x += .0685) if (inside(x, y)) pts.push(new THREE.Vector3(x, y + 1.05, z * .07));
  for (let i = 0; i < N; i++) { const q = pts[i % pts.length]; to.push(q.clone().add(new THREE.Vector3(0, 0, Math.floor(i / pts.length) * -.07))); const a = i * 2.39996, r = .6 + (i / N) * 2; from.push(new THREE.Vector3(Math.cos(a) * r, 1 + Math.sin(i * 1.7) * 1.3, Math.sin(a) * r * .6)); m.setColorAt(i, new THREE.Color(i % 11 === 0 ? C.yellow : i % 7 === 0 ? C.violet : tile)); }
  const eu = new THREE.Euler();
  return { group: g, update(t, k) { for (let i = 0; i < N; i++) { const e = smooth(k * 1.7 - (i / N) * .6, .05, .95); V.copy(from[i]).lerp(to[i], e); V.z += Math.sin(t * 1.8 + to[i].x * 3 + to[i].y * 2) * .025 * e; V.y += Math.sin(t + i) * .1 * (1 - e); Q.setFromEuler(eu.set((1 - e) * (t + i), (1 - e) * (t * .7 + i), 0)); S.setScalar(smooth(k, 0, .25)); m.setMatrixAt(i, M4.compose(V, Q, S)); } m.instanceMatrix.needsUpdate = true; } };
}
