import * as THREE from 'three';

/** Vuurwerk boven het podium aan het eind van een festivaldag. */
export class Fireworks {
  constructor(scene, bursts = 9, n = 90) {
    this.n = n; this.bursts = Array.from({ length: bursts }, () => ({ age: 9 })); this.next = 0; this.left = 0;
    const size = bursts * n, g = new THREE.BufferGeometry(); this.pos = new Float32Array(size * 3).fill(-999); this.col = new Float32Array(size * 3); this.vel = new Float32Array(size * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.55, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.points.frustumCulled = false; this.points.visible = false; scene.add(this.points);
  }
  start(seconds) { this.left = seconds; }
  update(dt) {
    if (this.left > 0) { this.left -= dt; this.next -= dt; if (this.next <= 0) { this.next = 0.35 + Math.random() * 0.6; this.#burst(); } }
    let live = false;
    this.bursts.forEach((b, k) => {
      if (b.age > 2.4) return; live = true; b.age += dt; const fade = Math.max(0, 1 - b.age / 2.3) ** 1.4;
      for (let i = k * this.n * 3; i < (k + 1) * this.n * 3; i += 3) {
        for (let a = 0; a < 3; a++) { this.vel[i + a] *= 1 - dt * 1.1; this.pos[i + a] += this.vel[i + a] * dt; this.col[i + a] = b.c[a] * fade * 2.6; } this.vel[i + 1] -= dt * 2.6;
      }
    });
    this.points.visible = live; if (live) { this.points.geometry.attributes.position.needsUpdate = true; this.points.geometry.attributes.color.needsUpdate = true; }
  }
  #burst() {
    const k = this.bursts.findIndex((b) => b.age > 2.4); if (k < 0) return;
    const c = new THREE.Color().setHSL(Math.random(), 0.95, 0.55), x = (Math.random() - 0.5) * 44, y = 19 + Math.random() * 11, z = -32 - Math.random() * 14, speed = 7 + Math.random() * 5;
    this.bursts[k] = { age: 0, c: c.toArray() };
    for (let i = k * this.n * 3; i < (k + 1) * this.n * 3; i += 3) { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - u * u), v = speed * (0.85 + Math.random() * 0.2); this.vel.set([Math.cos(a) * r * v, u * v, Math.sin(a) * r * v], i); this.pos.set([x, y, z], i); }
  }
}
