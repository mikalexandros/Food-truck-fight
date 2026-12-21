/** First-person besturing: muis kijken, WASD lopen, Shift rennen. */
export class Controller {
  constructor(camera, canvas) {
    this.camera = camera; this.canvas = canvas;
    this.pos = { x: 0, y: 0, z: 14 }; this.yaw = 0; this.pitch = 0;
    this.eye = 1.62; this.keys = new Set(); this.enabled = false; this.locked = false;
    this.bob = 0; this.moving = 0; this.floor = 0;
    this.sensitivity = Number(localStorage.getItem('ttt.sens') ?? 1);
    this.collide = () => {}; this.floorAt = () => 0; this.onStep = () => {}; this.onLockChange = () => {}; this.onLockFail = () => {};
    addEventListener('keydown', (e) => { if (e.target.tagName !== 'INPUT') { this.keys.add(e.code); if (this.locked && ['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); } });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; if (!this.locked) this.keys.clear(); this.onLockChange(this.locked); });
    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      // Sommige browsers geven af en toe een grote uitschieter; negeer die.
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      const k = 0.0021 * this.sensitivity;
      this.yaw -= e.movementX * k;
      this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - e.movementY * k));
    });
  }

  setSensitivity(v) { this.sensitivity = v; localStorage.setItem('ttt.sens', v); }
  async lock() { try { await this.canvas.requestPointerLock(); } catch (e) { this.onLockFail(e); } }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }

  update(dt) {
    dt = Math.min(dt, 0.1);
    let f = 0, s = 0;
    if (this.enabled && this.locked) {
      const k = this.keys;
      f = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
      s = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    }
    const l = Math.hypot(f, s), run = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const speed = l ? (run ? 5 : 3) : 0;
    this.moving += (speed - this.moving) * Math.min(1, dt * 11);
    if (l) { this.dir = [(-Math.sin(this.yaw) * f + Math.cos(this.yaw) * s) / l, (-Math.cos(this.yaw) * f - Math.sin(this.yaw) * s) / l]; }
    if (this.moving > 0.05 && this.dir) {
      const steps = Math.ceil((this.moving * dt) / 0.12);
      for (let i = 0; i < steps; i++) { this.pos.x += this.dir[0] * this.moving * dt / steps; this.pos.z += this.dir[1] * this.moving * dt / steps; this.collide(this.pos); }
      const before = Math.floor(this.bob / Math.PI);
      this.bob += this.moving * dt * 2.5;
      if (Math.floor(this.bob / Math.PI) !== before) this.onStep();
    }
    const target = this.floorAt(this.pos.x, this.pos.z);
    this.pos.y += (target - this.pos.y) * Math.min(1, dt * 12);
    const amp = Math.min(1, this.moving / 3);
    this.camera.position.set(this.pos.x, this.pos.y + this.eye + Math.abs(Math.sin(this.bob)) * 0.035 * amp, this.pos.z);
    this.camera.rotation.set(this.pitch, this.yaw, Math.sin(this.bob) * 0.004 * amp, 'YXZ');
  }
}
