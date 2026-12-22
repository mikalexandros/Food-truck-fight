import * as THREE from 'three';
import { model } from '../core/kit.js';
import { itemModel } from '../food/models.js';
import { TEAM } from '../truck/model.js';

/** Low-poly handen in beeld, met het voorwerp dat je vasthoudt en gereedschap tijdens het koken. */
export class Hands {
  constructor(camera, side) {
    this.root = new THREE.Group(); camera.add(this.root);
    const T = TEAM[side], skin = '#d29a70';
    const hand = (s) => model((k) => {
      k.cyl(T.main, 0.05, 0.066, 0.24, 0, -0.02, 0.24, { rot: [Math.PI / 2 - 0.12, 0, 0], n: 9 }); k.torus('#fff0d6', 0.05, 0.012, 0, -0.005, 0.125, { rot: [0.1, 0, 0], n: 5, n2: 10 });
      k.cyl(skin, 0.034, 0.038, 0.07, 0, 0, 0.09, { rot: [Math.PI / 2, 0, 0], n: 8 }); k.box(skin, 0.085, 0.036, 0.095, 0, 0.0, 0.015, { r: 0.015 });
      for (let i = 0; i < 4; i++) { k.box(skin, 0.0185, 0.022, 0.048, -0.032 + i * 0.0215, 0.004, -0.052, { r: 0.008, rot: [0.25, 0, 0] }); k.box(skin, 0.018, 0.021, 0.036, -0.032 + i * 0.0215, 0.02, -0.082, { r: 0.008, rot: [0.95, 0, 0] }); }
      k.box(skin, 0.022, 0.024, 0.06, -s * 0.052, 0.012, -0.012, { r: 0.009, rot: [0.2, -s * 0.5, 0] });
    }, { cast: false });
    this.right = new THREE.Group(); this.right.add(hand(1)); this.left = new THREE.Group(); this.left.add(hand(-1));
    this.root.add(this.right, this.left);
    this.item = new THREE.Group(); this.root.add(this.item);
    this.knife = model((k) => { k.box('#dfe5ea', 0.02, 0.046, 0.2, 0, 0.0, -0.18, { mat: 'metal', r: 0.002 }); k.box('#4a2a22', 0.02, 0.026, 0.11, 0, 0.012, -0.03, { r: 0.007 }); }, { cast: false });
    this.spatula = model((k) => { k.box('#c3c8d0', 0.085, 0.004, 0.1, 0, -0.012, -0.3, { mat: 'metal', r: 0.001 }); k.cyl('#c3c8d0', 0.006, 0.006, 0.2, 0, 0.01, -0.17, { rot: [Math.PI / 2 - 0.15, 0, 0], n: 6, mat: 'metal' }); k.cyl(T.main, 0.013, 0.013, 0.12, 0, 0.03, -0.02, { rot: [Math.PI / 2 - 0.15, 0, 0], n: 8 }); }, { cast: false });
    this.right.add(this.knife, this.spatula); this.knife.visible = this.spatula.visible = false;
    this.t = 1; this.kind = 'reach'; this.key = null; this.aim = new THREE.Vector3(); this.visible = true;
  }

  setHeld(h) {
    const key = h ? JSON.stringify(h.k === 'unit' ? [h.k, h.ing, h.cut, h.cook] : h.k === 'portion' ? [h.k, h.ing] : h) : null;
    if (key === this.key) return;
    this.key = key; this.held = h; this.item.clear();
    if (h) { const m = itemModel(h); m.traverse((o) => { o.castShadow = false; }); this.item.add(m); this.pop = 0; }
  }
  /** Speel een handbeweging af richting een punt in de wereld. */
  play(kind, camera, world) { this.kind = kind ?? 'reach'; this.t = 0; this.aim.copy(world); camera.worldToLocal(this.aim); }

  update(dt, bob, moving, t) {
    this.t = Math.min(1, this.t + dt / (this.kind === 'reach' ? 0.28 : 0.34)); this.pop = Math.min(1, (this.pop ?? 1) + dt * 7);
    const amp = Math.min(1, moving / 3), sx = Math.sin(bob) * 0.012 * amp, sy = Math.abs(Math.cos(bob)) * 0.014 * amp + Math.sin(t * 1.6) * 0.003;
    const busy = this.t < 1, reach = busy ? Math.sin(this.t * Math.PI) : 0, big = this.held && ['dish', 'batch'].includes(this.held.k);
    const tool = busy && (this.kind === 'chop' || this.kind === 'flip');
    this.knife.visible = tool && this.kind === 'chop'; this.spatula.visible = tool && this.kind === 'flip';
    const hold = this.held && !tool ? 1 : 0; this.holdK = (this.holdK ?? 0) + (hold - (this.holdK ?? 0)) * Math.min(1, dt * 12);
    const R = new THREE.Vector3(0.25 - this.holdK * (big ? 0.12 : 0.05), -0.3 + this.holdK * 0.05, -0.5), dir = this.aim.clone().normalize().multiplyScalar(Math.min(0.75, this.aim.length() * 0.7));
    if (tool) { R.lerp(dir.clone().add(new THREE.Vector3(0.03, 0.06, 0.16)), Math.min(1, reach * 1.6)); if (this.kind === 'chop') R.y += Math.abs(Math.sin(this.t * Math.PI * 2)) * 0.07; else R.y += reach * 0.05; } else R.lerp(dir, reach * 0.62);
    this.right.position.set(R.x + sx, R.y - sy, R.z); this.right.rotation.set(0.15 + (this.kind === 'flip' && tool ? -reach * 0.5 : 0), 0.12, tool ? 0 : 0.25 - this.holdK * 0.2);
    const L = new THREE.Vector3(-0.27 + (big ? this.holdK * 0.14 : 0), -0.37 + (big ? this.holdK * 0.12 : 0) + (tool && this.kind === 'chop' ? reach * 0.08 : 0), -0.5);
    this.left.position.set(L.x + sx, L.y - sy, L.z); this.left.rotation.set(0.15, -0.12, -0.25);
    this.item.visible = !tool && !!this.held;
    this.item.position.set(this.right.position.x - (big ? 0.13 : 0), this.right.position.y + 0.032, this.right.position.z - 0.045); this.item.rotation.set(0.3, this.held?.k === 'cash' || this.held?.k === 'change' ? 0 : 0.35, 0); this.item.scale.setScalar(0.9 * (0.6 + 0.4 * this.pop));
  }
}
