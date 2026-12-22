import * as THREE from 'three';
import { People, HAT } from './people.js';
import { Crowd } from './crowd.js';
import { buildGround, buildSkyline, buildStage, buildStall, buildProps, buildWheel, buildGarlands, guitar, trumpet } from './decor.js';
import { parkVehicles } from './vehicles.js';
import { ReviewBoard } from './reviewboard.js';
import { Fireworks } from './fireworks.js';
import { BOARD } from '@shared/layout.js';
import mexico from './themes/mexico.js';

const THEMES = { mexico };

/** De complete festivalomgeving: decor, publiek, muzikanten en botsingen. */
export class Festival {
  constructor(view, sky, countryId = 'mexico') {
    this.view = view; this.sky = sky;
    const theme = (this.theme = THEMES[countryId] ?? THEMES.mexico), scene = view.scene;
    this.updaters = [];
    this.root = new THREE.Group(); scene.add(this.root);
    /** @type {Array<[number,number,number]>} cirkels: x, z, straal */
    this.circles = [];
    /** @type {Array<{x0,x1,z0,z1}>} rechthoeken */
    this.boxes = [{ x0: -10.2, x1: 10.2, z0: -26, z1: -17.7 }];
    const props = buildProps(theme);
    this.circles.push(...props.solids, ...[[-11.2, -11.2], [11.2, -11.2], [-11.2, 6.2], [11.2, 6.2], [-6.2, 14.5], [6.2, 14.5], [-11.2, -2.5], [11.2, -2.5]].map(([x, z]) => [x, z, 0.3]));
    for (const part of [buildGround(theme), buildSkyline(theme), buildStage(theme), props.group, buildWheel(theme), buildGarlands(theme)]) {
      this.root.add(part);
      if (part.userData.update) this.updaters.push(part.userData.update);
    }
    this.root.add(parkVehicles(theme.vehicles));
    for (const v of theme.vehicles) if (v.solid) this.circles.push([v.x, v.z, v.solid]);
    [[-18.4, -7, 1.2], [-19.2, 0.4, 1.57], [-18, 7, 1.95], [18.4, -7, -1.2], [19.2, 0, -1.57], [18, 6.8, -1.95], [-10.2, 17.2, 2.6], [10.2, 17.2, -2.6]].forEach(([x, z, yaw], i) => {
      const s = buildStall(theme, i); s.position.set(x, 0, z); s.rotation.y = yaw; this.root.add(s); this.circles.push([x, z, 1.55]);
    });
    this.board = new ReviewBoard(theme); this.root.add(this.board.root); this.circles.push([BOARD.x, BOARD.z, 1.15]);
    this.fireworks = new Fireworks(scene);
    this.people = new People(scene, 170);
    this.crowd = new Crowd(this.people, view.low ? { strollers: 26, dancers: 18, groups: 5 } : {});
    this.#band();
    this.#rain();
    this.weather = 'zonnig';
  }

  #band() {
    this.band = [[-3.2, guitar(false)], [-1, trumpet()], [1.2, trumpet()], [-5, guitar(true)], [4.3, null]].map(([x, prop], i) => {
      const p = this.people.add({ shirt: '#2a2030', pants: '#2a2030', hat: HAT.sombrero, moustache: i !== 1, skin: ['#c98a5e', '#a86a43', '#c98a5e', '#8a5232', '#a86a43'][i], scale: 1.08 });
      p.x = x; p.y = 1.25; p.z = -21.6 + (i === 4 ? 0.1 : 1.1);
      if (prop) { this.root.add(prop); prop.position.set(x + (prop.children.length ? 0 : 0), 2.42, p.z + 0.26); if (i === 1 || i === 2) prop.position.y = 2.98; }
      return { p, prop, i };
    });
  }

  #rain() {
    const n = 2600, pos = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) { const x = (Math.random() - 0.5) * 34, y = Math.random() * 14, z = (Math.random() - 0.5) * 34; pos.set([x, y, z, x + 0.03, y + 0.34, z], i * 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.rainU = { uTime: { value: 0 }, uAmount: { value: 0 }, uCam: { value: new THREE.Vector3() } };
    this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: this.rainU,
      // Druppels vallen niet door de daken van de trucks (x tussen 6.6 en 9.9).
      vertexShader: 'uniform float uTime; uniform vec3 uCam; varying float vA; void main(){ vec3 p = position; float base = floor(position.y*0.); p.xz += floor(uCam.xz); p.y = position.y - mod(uTime*11., 14.); if (p.y < 0.) p.y += 14.; vA = (abs(abs(p.x)-8.2) < 1.75 && abs(p.z) < 4.3 && p.y < 3.4) ? 0. : 1.; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }',
      fragmentShader: 'uniform float uAmount; varying float vA; void main(){ gl_FragColor = vec4(.85,.86,.95,.34*uAmount*vA); }',
    }));
    this.rain.frustumCulled = false; this.rain.visible = false; this.root.add(this.rain);
  }

  /** @param {'zonnig'|'hitte'|'bewolkt'|'regen'} w */
  setWeather(w) {
    this.weather = w;
    this.sky.setMood({ zonnig: { grey: 0, heat: 0 }, hitte: { grey: 0, heat: 1 }, bewolkt: { grey: 0.6, heat: 0 }, regen: { grey: 1, heat: 0 } }[w]);
  }

  /** Schuif een cirkel (speler) uit alle obstakels. */
  collide(p, r = 0.28) {
    for (const [x, z, R] of this.circles) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), m = R + r; if (d < m && d > 1e-4) { p.x = x + dx / d * m; p.z = z + dz / d * m; } }
    for (const b of this.boxes) {
      const cx = Math.max(b.x0, Math.min(b.x1, p.x)), cz = Math.max(b.z0, Math.min(b.z1, p.z)), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
      if (d >= r) continue;
      if (d > 1e-5) { p.x = cx + dx / d * r; p.z = cz + dz / d * r; continue; }
      const m = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z], i = m.indexOf(Math.min(...m));
      if (i === 0) p.x = b.x0 - r; else if (i === 1) p.x = b.x1 + r; else if (i === 2) p.z = b.z0 - r; else p.z = b.z1 + r;
    }
    const d = Math.hypot(p.x, p.z), max = 22.2; if (d > max) { p.x *= max / d; p.z *= max / d; }
  }

  update(dt, t, player) {
    this.updaters.forEach((u) => u(t));
    this.crowd.update(dt, t, player);
    this.band.forEach(({ p, prop, i }) => { p.dance = i === 4 ? 0.75 : 0; p.up = i === 4 ? 0 : i === 1 || i === 2 ? 0.62 : 0.32; p.yaw = Math.sin(t * 1.4 + i * 2) * 0.2; if (prop) { prop.rotation.y = p.yaw; prop.position.x = p.x + Math.sin(p.yaw) * 0.26; } });
    this.people.update(t); this.fireworks.update(dt);
    const wet = this.weather === 'regen' ? 1 : 0;
    this.rainU.uAmount.value += (wet - this.rainU.uAmount.value) * Math.min(1, dt);
    this.rain.visible = this.rainU.uAmount.value > 0.02;
    this.rainU.uTime.value = t; this.rainU.uCam.value.copy(this.view.camera.position);
  }
}
