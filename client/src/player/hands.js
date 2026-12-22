import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { itemModel } from '../food/models.js';
import { TEAM } from '../truck/model.js';

/* Vingers: [x, z van de knokkel, lengtes van de drie kootjes, dikte]; x is voor de rechterhand (duim aan de -x kant). */
const FINGERS = [
  [-0.0305, -0.093, [0.04, 0.025, 0.021], 0.0092],
  [-0.0095, -0.097, [0.044, 0.028, 0.022], 0.0096],
  [0.0115, -0.093, [0.041, 0.026, 0.021], 0.009],
  [0.031, -0.084, [0.032, 0.02, 0.018], 0.0079],
];
/**
 * Handhoudingen: c = kromming per vinger, t = duim [spreiden, naar de handpalm, buigen],
 * p/r = positie en rotatie van de rechterhand in camera-ruimte (links is gespiegeld).
 */
const POSE = {
  rest: { c: [0.26, 0.32, 0.4, 0.5], t: [0.5, 0.3, 0.25], p: [0.27, -0.34, -0.47], r: [0.12, 0.3, -0.4] },
  cup: { c: [0.6, 0.66, 0.72, 0.8], t: [0.7, 0.45, 0.35], p: [0.19, -0.3, -0.45], r: [0.42, 0.34, -2.85] },
  flat: { c: [0.14, 0.14, 0.17, 0.22], t: [0.85, 0.45, 0.3], p: [0.135, -0.3, -0.44], r: [0.34, 0.5, -2.95] },
  wrap: { c: [0.72, 0.76, 0.8, 0.86], t: [0.9, 0.75, 0.45], p: [0.21, -0.25, -0.46], r: [0.62, 0.3, -1.5] },
  pinch: { c: [0.62, 0.95, 1.05, 1.12], t: [0.35, 0.7, 0.4], p: [0.19, -0.28, -0.45], r: [0.45, 0.32, -2.5] },
  fist: { c: [1.18, 1.24, 1.3, 1.36], t: [0.3, 0.9, 0.6], p: [0.2, -0.26, -0.46], r: [-0.05, 0.22, -0.8] },
  open: { c: [0.1, 0.08, 0.1, 0.18], t: [0.8, 0.1, 0.1], p: [0.2, -0.25, -0.47], r: [0.4, 0.2, -0.75] },
  press: { c: [0.2, 0.2, 0.24, 0.3], t: [0.6, 0.25, 0.2], p: [0.2, -0.25, -0.47], r: [0.55, 0.2, -0.1] },
  claw: { c: [0.85, 0.9, 0.9, 0.9], t: [0.4, 0.8, 0.5], p: [0.2, -0.3, -0.47], r: [0.6, 0.45, -0.2] },
};
const TIME = { reach: 0.3, chop: 0.38, flip: 0.4, stir: 0.75, blend: 0.6 };
const TOOL = { chop: 'knife', flip: 'spatula', stir: 'spoon' };
const ease = (x) => x * x * (3 - 2 * x), lerp = (a, b, k) => a + (b - a) * k;

/** Eén hand met onderarm en mouw. s = 1 rechts, -1 links. Neutraal: handpalm omlaag, vingers naar -z. */
function buildHand(s, M) {
  const g = new THREE.Group(), mesh = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  // mouw van de koksbuis met manchet, pols
  const sleeve = mesh(new THREE.CylinderGeometry(0.041, 0.062, 0.4, 20, 1, true), M.cloth, 0, -0.006, 0.245); sleeve.rotation.x = -Math.PI / 2; sleeve.scale.z = 0.86;
  const cuff = mesh(new THREE.CylinderGeometry(0.0445, 0.047, 0.05, 20, 1, true), M.cuff, 0, -0.005, 0.068); cuff.rotation.x = -Math.PI / 2; cuff.scale.z = 0.86;
  const rim = mesh(new THREE.TorusGeometry(0.0445, 0.0035, 6, 20), M.cuff, 0, -0.005, 0.043); rim.scale.y = 0.86;
  mesh(new THREE.CircleGeometry(0.044, 20), M.dark, 0, -0.005, 0.05).scale.y = 0.86;
  mesh(new THREE.SphereGeometry(0.0045, 8, 6), M.button, s * 0.03, 0.028, 0.07);
  const wrist = mesh(new THREE.CylinderGeometry(0.031, 0.034, 0.08, 14), M.skin, 0, -0.002, 0.03); wrist.rotation.x = -Math.PI / 2; wrist.scale.z = 0.72;
  // handpalm met muis van de duim en handrug
  mesh(new RoundedBoxGeometry(0.086, 0.027, 0.096, 4, 0.0125), M.skin, 0, 0, -0.048);
  mesh(new THREE.SphereGeometry(0.03, 14, 10), M.skin, 0, 0.0015, -0.046).scale.set(1.36, 0.5, 1.55);
  mesh(new THREE.SphereGeometry(0.021, 10, 8), M.skin, -s * 0.026, -0.009, -0.03).scale.set(0.95, 0.55, 1.5);
  mesh(new THREE.SphereGeometry(0.016, 10, 8), M.skin, s * 0.03, -0.007, -0.04).scale.set(0.8, 0.5, 2);
  const joints = [], seg = (parent, len, r, nail) => {
    const j = new THREE.Group(); parent.add(j);
    const m = mesh(new THREE.CapsuleGeometry(r, len, 4, 10), M.skin, 0, 0, -len / 2, j); m.rotation.x = Math.PI / 2;
    if (nail) mesh(new THREE.SphereGeometry(r * 0.78, 8, 6), M.nail, 0, r * 0.6, -len * 0.72, j).scale.set(1, 0.38, 1.25);
    return j;
  };
  FINGERS.forEach(([x, z, len, r], i) => {
    const a = seg(g, len[0], r), b = seg(a, len[1], r * 0.93), c = seg(b, len[2], r * 0.86, true);
    a.position.set(s * x, 0, z + 0.004); a.rotation.y = -s * (i - 1.3) * 0.06; b.position.z = -len[0]; c.position.z = -len[1];
    mesh(new THREE.SphereGeometry(r * 1.12, 8, 6), M.skin, s * x, 0.004, z + 0.006).scale.y = 0.8;   // knokkel
    joints.push([a, b, c]);
  });
  // duim: middenhandsbeen + twee kootjes
  const t0 = seg(g, 0.034, 0.0118), t1 = seg(t0, 0.03, 0.0105), t2 = seg(t1, 0.025, 0.0097, true);
  t0.position.set(-s * 0.034, -0.005, -0.022); t0.rotation.order = 'YXZ'; t1.position.z = -0.034; t2.position.z = -0.03;
  g.traverse((o) => { o.castShadow = false; o.receiveShadow = false; });
  const grip = new THREE.Group(); grip.position.set(0, -0.03, -0.062); g.add(grip);
  return { g, joints, thumb: [t0, t1, t2], grip, s, pose: { c: [...POSE.rest.c], t: [...POSE.rest.t] } };
}

function curl(h, target, k) {
  const P = h.pose;
  for (let i = 0; i < 4; i++) { P.c[i] = lerp(P.c[i], target.c[i], k); const c = P.c[i], [a, b, d] = h.joints[i]; a.rotation.x = -c * 0.95; b.rotation.x = -c * 1.2; d.rotation.x = -c * 0.75; }
  for (let i = 0; i < 3; i++) P.t[i] = lerp(P.t[i], target.t[i], k);
  const [t0, t1, t2] = h.thumb;
  t0.rotation.set(-P.t[1] * 0.9, h.s * (0.25 + P.t[0] * 0.75), h.s * (0.5 + P.t[1] * 0.8)); t1.rotation.x = -P.t[2] * 0.7; t2.rotation.x = -P.t[2] * 0.9;
}

/** Gereedschap ligt schuin in de vuist en wijst naar voren (-z). */
function tools(M) {
  const part = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; return m; };
  const knife = new THREE.Group();
  const blade = new THREE.Shape(); blade.moveTo(0, 0.02); blade.lineTo(0.13, 0.02); blade.quadraticCurveTo(0.2, 0.012, 0.215, -0.02); blade.quadraticCurveTo(0.12, -0.03, 0, -0.026); blade.closePath();
  const bg = new THREE.ExtrudeGeometry(blade, { depth: 0.003, bevelEnabled: true, bevelSize: 0.0012, bevelThickness: 0.001, bevelSegments: 1 }); bg.translate(0, 0, -0.0011); bg.rotateY(Math.PI / 2); bg.rotateZ(-Math.PI / 2);
  // na de draaiingen: lemmet langs -z, hoogte langs x (snijkant aan +x)
  knife.add(part(bg, M.steel, 0, 0, -0.062), part(new RoundedBoxGeometry(0.03, 0.019, 0.118, 3, 0.008), M.handle, 0.002, 0, 0), part(new THREE.BoxGeometry(0.036, 0.02, 0.012), M.steel, 0.002, 0, -0.06));
  for (const z of [-0.025, 0.012, 0.04]) knife.add(part(new THREE.CylinderGeometry(0.003, 0.003, 0.0195, 8), M.steel, 0.002, 0, z));
  const spatula = new THREE.Group();
  spatula.add(part(new RoundedBoxGeometry(0.085, 0.0022, 0.105, 2, 0.001), M.steel, 0, -0.03, -0.3, 0.12), part(new THREE.CylinderGeometry(0.0035, 0.0035, 0.2, 8), M.steel, 0, -0.012, -0.16, Math.PI / 2 - 0.16),
    part(new THREE.CapsuleGeometry(0.0115, 0.11, 4, 12), M.handle, 0, 0, 0, Math.PI / 2));
  const spoon = new THREE.Group();
  const bowl = part(new THREE.SphereGeometry(0.026, 14, 10), M.wood, 0, 0, -0.27); bowl.scale.set(1, 0.32, 1.4);
  spoon.add(bowl, part(new THREE.CylinderGeometry(0.0062, 0.0085, 0.3, 10), M.wood, 0, 0, -0.1, Math.PI / 2));
  for (const t of [knife, spatula, spoon]) { t.visible = false; t.traverse((o) => { o.castShadow = false; }); }
  return { knife, spatula, spoon };
}

/** Realistische handen in beeld, met het voorwerp dat je vasthoudt en gereedschap tijdens het koken. */
export class Hands {
  constructor(camera, side) {
    this.root = new THREE.Group(); camera.add(this.root);
    const T = TEAM[side], cloth = new THREE.Color(T.main).multiplyScalar(0.82);
    const M = {
      skin: new THREE.MeshPhysicalMaterial({ color: '#c8926d', roughness: 0.58, sheen: 0.35, sheenRoughness: 0.5, sheenColor: '#e8907a' }),
      nail: new THREE.MeshStandardMaterial({ color: '#dfb5a3', roughness: 0.28 }),
      cloth: new THREE.MeshStandardMaterial({ color: cloth, roughness: 0.9 }), cuff: new THREE.MeshStandardMaterial({ color: '#efece6', roughness: 0.85 }),
      dark: new THREE.MeshBasicMaterial({ color: '#0d0b0b' }), button: new THREE.MeshStandardMaterial({ color: '#d8d4cc', roughness: 0.4 }),
      steel: new THREE.MeshStandardMaterial({ color: '#d5d9dd', roughness: 0.22, metalness: 0.95 }), handle: new THREE.MeshStandardMaterial({ color: '#1f1d1c', roughness: 0.55 }),
      wood: new THREE.MeshStandardMaterial({ color: '#b98d5c', roughness: 0.75 }),
    };
    this.R = buildHand(1, M); this.L = buildHand(-1, M);
    this.right = this.R.g; this.left = this.L.g; this.root.add(this.right, this.left); this.right.scale.setScalar(1.12); this.left.scale.setScalar(1.12);
    this.item = new THREE.Group(); this.root.add(this.item);
    this.tools = tools(M); this.knife = this.tools.knife; this.spatula = this.tools.spatula;
    for (const t of Object.values(this.tools)) { t.position.set(0.004, -0.026, -0.058); t.rotation.y = 0.42; this.right.add(t); }
    this.tools.spoon.rotation.set(-1.05, 0.3, 0); this.knife.rotation.z = -0.55;
    this.t = 1; this.kind = 'reach'; this.key = null; this.aim = new THREE.Vector3(); this.visible = true; this.holdK = 0; this.pop = 1;
    this.v = new THREE.Vector3(); this.e = new THREE.Euler();
    this.update(0, 0, 0, 0);
  }

  setHeld(h) {
    const key = h ? JSON.stringify(h.k === 'unit' ? [h.k, h.ing, h.cut, h.cook] : h.k === 'portion' ? [h.k, h.ing] : h) : null;
    if (key === this.key) return;
    this.key = key; this.held = h; this.item.clear();
    if (h) {
      const m = itemModel(h); m.traverse((o) => { o.castShadow = false; }); m.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(m), size = b.getSize(new THREE.Vector3());   // gemeten vóór het in de hand ligt: onafhankelijk van de stand van de hand
      this.item.add(m); this.pop = 0;
      this.size = size; this.low = b.min.y;
    }
  }
  /** Speel een handbeweging af richting een punt in de wereld. Onbekende bewegingen worden reiken. */
  play(kind, camera, world) { this.kind = TIME[kind] ? kind : 'reach'; this.t = 0; this.aim.copy(world); camera.worldToLocal(this.aim); }

  /** Welke greep past bij wat je vasthoudt. */
  #grip() {
    const h = this.held; if (!h) return 'rest';
    if (h.k === 'drink') return 'wrap';
    if (h.k === 'cash' || h.k === 'change') return 'pinch';
    const w = this.size ? Math.max(this.size.x, this.size.z) * this.#scale() : 0, tall = this.size && this.size.y > 1.35 * Math.max(this.size.x, this.size.z);
    if (tall) return 'wrap';                                    // fles, pot of blik: in de vuist
    if (h.k === 'dish' || h.k === 'batch' || h.k === 'pack' || w > 0.16) return 'flat';
    return 'cup';
  }

  /** Losse ingrediënten zijn op het werkblad wat groter getekend dan in het echt; in de hand op ware grootte. */
  #scale() { const k = this.held?.k; return k === 'unit' || k === 'portion' ? 0.66 : 0.9; }

  #place(h, pose, p, r, k) {
    const g = h.g, s = h.s;
    g.position.set(lerp(g.position.x, p[0] * s, k), lerp(g.position.y, p[1], k), lerp(g.position.z, p[2], k));
    g.rotation.set(lerp(g.rotation.x, r[0], k), lerp(g.rotation.y, r[1] * s, k), lerp(g.rotation.z, r[2] * s, k));
    curl(h, pose, k);
  }

  update(dt, bob, moving, t) {
    const dur = TIME[this.kind] ?? TIME.reach;
    this.t = Math.min(1, this.t + dt / dur); this.pop = Math.min(1, this.pop + dt * 7);
    const amp = Math.min(1, moving / 3), sx = Math.sin(bob) * 0.01 * amp, sy = Math.abs(Math.cos(bob)) * 0.012 * amp + Math.sin(t * 1.6) * 0.0025;
    const busy = this.t < 1, u = this.t, arc = busy ? Math.sin(u * Math.PI) : 0, kind = this.kind;
    const toolName = busy ? TOOL[kind] : null, tool = !!toolName, grip = this.#grip(), two = grip === 'flat';
    for (const [n, m] of Object.entries(this.tools)) m.visible = n === toolName;
    const k = dt ? Math.min(1, dt * 14) : 1, aim = this.v.copy(this.aim), d = Math.min(0.62, aim.length() * 0.7); aim.normalize().multiplyScalar(d);

    // rechterhand
    let pose = POSE[grip], p = [...pose.p], r = [...pose.r];
    if (tool) {
      pose = POSE.fist; r = [...pose.r];
      const in_ = ease(Math.min(1, u * 4)) * ease(Math.min(1, (1 - u) * 5));
      p = [lerp(pose.p[0], aim.x + 0.07, in_), lerp(pose.p[1], aim.y + 0.03, in_), lerp(pose.p[2], aim.z + 0.2, in_)];
      if (kind === 'chop') { const c = Math.abs(Math.sin(u * Math.PI * 2.5)); p[1] += c * 0.06 * in_; r[0] += (c * 0.32 - 0.1) * in_; p[2] -= u * 0.03 * in_; }
      else if (kind === 'flip') { const f = ease(Math.min(1, Math.max(0, (u - 0.3) * 2.6))); r[2] = lerp(-0.55, -2.3, Math.sin(f * Math.PI)); r[0] += 0.1 - Math.sin(f * Math.PI) * 0.3; p[1] += Math.sin(f * Math.PI) * 0.07; p[2] -= (1 - f) * 0.03; }
      else { const a = u * Math.PI * 4; p[0] += Math.cos(a) * 0.035 * in_; p[2] += Math.sin(a) * 0.03 * in_; p[1] += 0.13 * in_; p[2] += 0.06 * in_; r[0] = 0.3; r[2] = -0.25 + Math.sin(a) * 0.1; }
    } else if (busy && kind === 'blend') {
      pose = POSE.press; r = [...pose.r]; const in_ = ease(Math.min(1, u * 3.5)) * ease(Math.min(1, (1 - u) * 4));
      p = [lerp(p[0], aim.x + 0.02, in_), lerp(p[1], aim.y + 0.07, in_) + Math.sin(u * 90) * 0.0025 * in_, lerp(p[2], aim.z + 0.14, in_)]; r[0] = lerp(pose.r[0], 0.25, in_);
    } else if (busy) {
      const f = arc * 0.62; p = [lerp(p[0], aim.x, f), lerp(p[1], aim.y, f), lerp(p[2], aim.z, f)];
      if (!this.held) { pose = u < 0.55 ? POSE.open : POSE.cup; r = [lerp(r[0], POSE.open.r[0], arc), r[1], lerp(r[2], POSE.open.r[2], arc)]; }
    }
    p[0] += sx; p[1] -= sy;
    this.#place(this.R, pose, p, r, tool || busy ? Math.min(1, k * 1.6) : k);

    // linkerhand: helpt bij een bord, houdt het product vast bij het snijden, anders ontspannen
    let lp = POSE.rest, q = [...lp.p], lr = [...lp.r];
    if (two && !tool) { lp = POSE.flat; q = [...lp.p]; lr = [...lp.r]; if (busy && kind === 'reach') { const f = arc * 0.62; q = [q[0] - aim.x * f, lerp(q[1], aim.y, f), lerp(q[2], aim.z, f)]; } }
    else if (tool && kind === 'chop') { lp = POSE.claw; lr = [...lp.r]; const in_ = ease(Math.min(1, u * 4)) * ease(Math.min(1, (1 - u) * 5)); q = [lerp(q[0], -aim.x + 0.14, in_), lerp(q[1], aim.y + 0.035, in_), lerp(q[2], aim.z + 0.13, in_)]; }
    else if (tool || (busy && kind === 'blend')) { q[1] -= 0.03; }
    q[0] -= sx; q[1] -= sy * 0.8; q[1] -= 0.015;
    this.#place(this.L, lp, q, lr, k);

    // voorwerp: in de handpalm, tussen twee handen (bord) of in de greep (glas)
    const it = this.item; it.visible = !tool && !!this.held;
    if (it.visible) {
      const R = this.right, v = this.v, low = this.low ?? 0, sc = this.#scale() * (0.6 + 0.4 * this.pop);
      if (two) { v.set((R.position.x + this.left.position.x) / 2, (R.position.y + this.left.position.y) / 2 + 0.03, (R.position.z + this.left.position.z) / 2 - 0.085); it.rotation.set(0.3, 0, 0); }
      else if (grip === 'wrap') { v.set(0, -0.044, -0.06).applyEuler(R.rotation).add(R.position); v.y -= (this.size?.y ?? 0.12) * 0.42 * sc; it.rotation.set(0.12, 0.3, 0); }
      else { v.set(0, -0.03, grip === 'pinch' ? -0.09 : -0.058).applyEuler(R.rotation).add(R.position); it.rotation.set(0.3, grip === 'pinch' ? 0 : 0.35, 0); }
      v.y -= low * sc; it.position.copy(v); it.scale.setScalar(sc);
    }
  }
}
