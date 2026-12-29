import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils, type VRM, type VRMHumanBoneName } from '@pixiv/three-vrm';

/**
 * The character: a VRM model driven by real motion capture.
 * Layers, bottom to top:
 *   1. mocap clips, cross-faded by name        play()
 *   2. walk cycle advanced by distance, not by time, so feet stay planted   walk()
 *   3. head and eye look-at, eyes leading      gaze
 *   4. face: blinks, eye darts, smile
 *   5. spring physics on hair and hoodie strings (three-vrm)
 */
export type ClipName = 'idle' | 'look' | 'talk' | 'relaxed' | 'assured' | 'presentL' | 'presentR' | 'think' | 'nod' | 'wave' | 'walk' | 'sit' | 'sit2';
interface ClipMeta { fps: number; n: number; stride: number; root: number; tracks: [string, number, number][] }
export interface AvatarAssets { vrm: ArrayBuffer; meta: Record<string, ClipMeta>; bin: ArrayBuffer }

const base = import.meta.env.BASE_URL + 'avatar/';

/** Unpacks gzip, unless the host already did it on the way. */
async function gunzip(b: ArrayBuffer): Promise<ArrayBuffer> {
  const h = new Uint8Array(b, 0, 2); if (h[0] !== 0x1f || h[1] !== 0x8b) return b;
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

/** Streams the files so the loader shows true progress. */
export async function loadAvatarAssets(onProgress: (p: number) => void): Promise<AvatarAssets> {
  const total = import.meta.env.VITE_PACKED ? 2458303 : 1843727; let got = 0;
  const packed = !!import.meta.env.VITE_PACKED; // some hosts only serve text files: ship the binaries as base64 JSON there
  const get = async (name: string): Promise<ArrayBuffer> => {
    const f = packed ? name + '.json' : name;
    const r = await fetch(base + f); if (!r.ok || !r.body) throw new Error(f + ' ' + r.status);
    const rd = r.body.getReader(), parts: Uint8Array[] = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; got += value.length; onProgress(Math.min(.98, got / total)); }
    const o = new Uint8Array(n); let k = 0; for (const p of parts) { o.set(p, k); k += p.length; }
    if (!packed) return o.buffer;
    const b = atob(JSON.parse(new TextDecoder().decode(o))), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer;
  };
  const [vrm, bin, meta] = await Promise.all([get('hero.vrm.gz').then(gunzip), get('clips.bin.gz').then(gunzip), fetch(base + 'clips.json').then(r => r.json())]);
  return { vrm, bin, meta };
}

async function parse(buf: ArrayBuffer): Promise<VRM> {
  const l = new GLTFLoader();
  // Plain <img> decoding: works under strict content-security policies that refuse fetch(blob:)
  l.register(p => { (p as any).textureLoader = new THREE.TextureLoader((p as any).options.manager); return new VRMLoaderPlugin(p); });
  const g = await l.parseAsync(buf.slice(0), ''), v = g.userData.vrm as VRM;
  VRMUtils.rotateVRM0(v); VRMUtils.combineSkeletons(g.scene);
  g.scene.traverse(o => { o.frustumCulled = false; if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  return v;
}

const damp = THREE.MathUtils.damp, clamp = THREE.MathUtils.clamp;
const A = new THREE.Vector3(), B = new THREE.Vector3(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler();

export class Avatar {
  root = new THREE.Group();
  gaze = new THREE.Vector3(0, 1.4, 5);
  gazeWeight = 1; smile = .25; height: number;
  private mixer: THREE.AnimationMixer; private actions: Record<string, THREE.AnimationAction> = {};
  private current = ''; private once = 0; private onceAct?: THREE.AnimationAction;
  private t = Math.random() * 9; private nextBlink = 1.5; private blinkT = -1;
  private sacc = new THREE.Vector2(); private nextSacc = 0; private look = new THREE.Vector2(); private joy = 0; private walkW = 0;

  static async create(a: AvatarAssets) { return new Avatar(await parse(a.vrm), a); }

  private constructor(public vrm: VRM, private a: AvatarAssets) {
    this.root.add(vrm.scene);
    const h = vrm.humanoid, hips = h.getNormalizedBoneNode('hips')!, rest = hips.position.clone(), k = rest.y / .895;
    this.mixer = new THREE.AnimationMixer(vrm.scene);
    for (const [name, c] of Object.entries(a.meta)) {
      const times = Float32Array.from({ length: c.n }, (_, i) => i / c.fps), tr: THREE.KeyframeTrack[] = [];
      for (const [b, o, n] of c.tracks) {
        const node = h.getNormalizedBoneNode(b as VRMHumanBoneName); if (!node) continue;
        tr.push(new THREE.QuaternionKeyframeTrack(node.name + '.quaternion', times as any, Float32Array.from(new Int16Array(a.bin, o, n * 4), x => x / 32767) as any));
      }
      const p = Float32Array.from(new Float32Array(a.bin, c.root, c.n * 3), (x, i) => x * k + rest.getComponent(i % 3));
      tr.push(new THREE.VectorKeyframeTrack(hips.name + '.position', times as any, p as any));
      this.actions[name] = this.mixer.clipAction(new THREE.AnimationClip(name, (c.n - 1) / c.fps, tr));
    }
    this.actions.walk.play().setEffectiveWeight(0).paused = true;
    vrm.scene.updateMatrixWorld(true);
    this.height = h.getNormalizedBoneNode('head')!.getWorldPosition(A).y + .24;
  }

  play(name: ClipName, fade = .6) {
    if (this.current === name) return;
    const nx = this.actions[name], pv = this.actions[this.current];
    nx.reset().setEffectiveWeight(1).play(); if (pv) { if (fade) nx.crossFadeFrom(pv, fade, false); else pv.stop(); }
    this.current = name;
  }

  /** One-shot gesture over the current loop. */
  gesture(name: ClipName) {
    if (this.once > 0) return;
    const o = this.actions[name]; o.reset().setLoop(THREE.LoopOnce, 1); o.clampWhenFinished = true; o.setEffectiveWeight(1).play().fadeIn(.3);
    this.actions[this.current]?.fadeOut(.3); this.once = o.getClip().duration - .45; this.onceAct = o;
  }
  get waving() { return this.once > 0; }

  walk(metres: number, weight: number) {
    this.walkW = weight; const w = this.actions.walk, d = w.getClip().duration, s = clamp(metres / this.a.meta.walk.stride * d, -.055, .055);
    w.time = ((w.time + s) % d + d) % d;
  }

  update(dt: number) {
    this.t += dt;
    const stand = this.actions[this.current];
    if (this.once > 0 && (this.once -= dt) <= 0) { stand?.reset().setEffectiveWeight(1).play().fadeIn(.45); this.onceAct!.fadeOut(.45); }
    if (this.walkW > .001 && this.once <= 0) { this.actions.walk.setEffectiveWeight(this.walkW); stand?.setEffectiveWeight(1 - this.walkW); }
    else if (this.actions.walk.getEffectiveWeight() > 0) { this.actions.walk.setEffectiveWeight(0); if (this.once <= 0) stand?.setEffectiveWeight(1); }
    this.mixer.update(dt);
    // the hoodie is bulkier than the mocap actor: ease the arms out a little
    for (const [n, z] of [['leftUpperArm', .11], ['rightUpperArm', -.11]] as const) this.vrm.humanoid.getNormalizedBoneNode(n)!.quaternion.premultiply(Q2.setFromEuler(E.set(0, 0, -z)));
    this.aim(dt); this.face(dt);
    this.vrm.update(Math.min(dt, 1 / 30));
  }

  private aim(dt: number) {
    const h = this.vrm.humanoid, head = h.getNormalizedBoneNode('head')!, neck = h.getNormalizedBoneNode('neck')!;
    head.getWorldPosition(A); this.root.getWorldQuaternion(Q1).invert(); B.copy(this.gaze).sub(A).applyQuaternion(Q1);
    let yaw = Math.atan2(B.x, B.z), pitch = Math.atan2(B.y, Math.hypot(B.x, B.z)); const w = (Math.abs(yaw) < 1.8 ? 1 : 0) * this.gazeWeight;
    yaw = clamp(yaw, -1, 1) * w; pitch = clamp(pitch, -.45, .45) * w;
    this.look.x = damp(this.look.x, yaw, 5, dt); this.look.y = damp(this.look.y, pitch, 5, dt);
    for (const [b, k] of [[neck, .25], [head, .42]] as const) b.quaternion.premultiply(Q2.setFromEuler(E.set(this.look.y * k, this.look.x * k, 0, 'YXZ'))); // VRM0 faces -Z
    if (this.t > this.nextSacc) { this.sacc.set((Math.random() - .5) * 7, (Math.random() - .5) * 4); this.nextSacc = this.t + .5 + Math.random() * 1.8; }
    const la = this.vrm.lookAt; if (la) { la.autoUpdate = false; la.yaw = clamp((yaw - this.look.x * .67) * 57, -26, 26) + this.sacc.x; la.pitch = -clamp((pitch - this.look.y * .67) * 57, -14, 14) + this.sacc.y; la.applier.applyYawPitch(la.yaw, la.pitch); }
  }

  private face(dt: number) {
    if (this.blinkT < 0 && this.t > this.nextBlink) this.blinkT = 0;
    let bl = 0;
    if (this.blinkT >= 0) { const b = this.blinkT += dt; bl = b < .06 ? b / .06 : b < .1 ? 1 : Math.max(0, 1 - (b - .1) / .13); if (b > .25) { this.blinkT = -1; this.nextBlink = this.t + (Math.random() < .15 ? .18 : 2 + Math.random() * 3.4); } }
    const e = this.vrm.expressionManager!; this.joy = damp(this.joy, this.waving ? .78 : this.smile, 5, dt);
    const j = this.joy, hi = clamp((j - .5) * 4, 0, 1); e.setValue('relaxed', Math.min(j, .32) * (1 - hi)); e.setValue('happy', hi * .8); e.setValue('sad', hi * .38); e.setValue('blink', bl * (1 - hi)); e.update();
  }
}
