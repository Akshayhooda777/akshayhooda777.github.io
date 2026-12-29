import * as THREE from 'three';
/** Studio lighting baked from a handful of light cards: no HDR download needed. */
export function studioEnv(r: THREE.WebGLRenderer, dark = false) {
  const s = new THREE.Scene(), box = (c: string, i: number, w: number, h: number, p: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }));
    m.position.set(...p); m.lookAt(0, 0, 0); s.add(m);
  };
  s.background = new THREE.Color(dark ? '#090a10' : '#8d93a3');
  box('#fff4e6', dark ? 5 : 7, 4, 5, [-5, 4, 5]); box('#dfe8ff', dark ? 2 : 4, 3, 6, [6, 2, 3]); box('#ffffff', dark ? 3 : 5, 7, 3, [0, 7, 0]); box('#4a63ff', 5, 2, 6, [5, 1, -6]);
  const p = new THREE.PMREMGenerator(r), t = p.fromScene(s, .03).texture; p.dispose(); return t;
}
