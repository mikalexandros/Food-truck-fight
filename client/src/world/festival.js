import * as THREE from 'three';
import { People, HAT } from './people.js';
import { Crowd } from './crowd.js';
import { Kit } from '../core/kit.js';
import { buildGround, buildSkyline, buildPark, buildStage, buildStalls, buildProps, buildLights, buildGate, POLES, guitar, keyboard } from './decor.js';
import { ReviewBoard } from './reviewboard.js';
import { Fireworks } from './fireworks.js';
import { BOARD } from '@shared/layout.js';
import streetfood from './themes/streetfood.js';

const THEMES = { streetfood };
const MOOD = { zonnig: { grey: 0, heat: 0 }, hitte: { grey: 0, heat: 1 }, bewolkt: { grey: 0.6, heat: 0 }, regen: { grey: 1, heat: 0 } };
/** Kraampjes langs de rand: x, z, draaiing (open kant naar het midden). */
const STALLS = [[-18.4, -7, 1.2], [-19.2, 0.4, 1.57], [-18, 7, 1.95], [18.4, -7, -1.2], [19.2, 0, -1.57], [18, 6.8, -1.95], [-10.2, 17.2, 2.6], [10.2, 17.2, -2.6]];

/** De complete festivalomgeving: decor, publiek, muzikanten en botsingen. */
export class Festival {
  constructor(view, sky, countryId = 'streetfood') {
    this.view = view; this.sky = sky;
    const theme = (this.theme = THEMES[countryId] ?? THEMES.streetfood), scene = view.scene;
    this.root = new THREE.Group(); scene.add(this.root);
    /** @type {Array<[number,number,number]>} cirkels: x, z, straal */
    this.circles = [];
    /** @type {Array<{x0,x1,z0,z1}>} rechthoeken (podium met geluidstorens) */
    this.boxes = [{ x0: -10.2, x1: 10.2, z0: -26, z1: -17.7 }];
    // Al het vaste decor gaat in twee bouwdozen (met en zonder schaduw), zodat het maar een handvol draw calls kost.
    const near = new Kit(), far = new Kit();
    this.ground = buildGround(far, theme, view.quality);
    this.board = new ReviewBoard(theme, near);
    this.circles.push(...buildProps(near, theme), ...POLES.map(([x, z]) => [x, z, 0.3]), ...STALLS.map(([x, z]) => [x, z, 1.55]), [BOARD.x, BOARD.z, 1.15]);
    buildPark(far, theme, view.low); buildLights(near, far, theme);
    this.root.add(this.ground, buildSkyline(far, theme), buildStage(near, theme), buildGate(near, theme), buildStalls(near, theme, STALLS), this.board.root);
    this.root.add(near.build(), far.build({ cast: false }));
    this.fireworks = new Fireworks(scene);
    this.people = new People(scene, 170);
    this.crowd = new Crowd(this.people, view.low ? { strollers: 26, dancers: 18, groups: 5 } : {});
    this.#band();
    this.#rain();
    this.weather = 'zonnig'; this.wet = 0;
  }

  /** Vijf muzikanten op het podium: gitaar, zang, toetsen, bas en drums. */
  #band() {
    const looks = [
      { shirt: '#22242a', pants: '#2b2f38', skin: '#c99872', hair: '#2a1c17' }, { shirt: '#e6e1d6', pants: '#22242a', skin: '#8a5a3c', hair: '#15100d', longHair: true },
      { shirt: '#3d4a5c', pants: '#22242a', skin: '#e0b592', hair: '#6a4a2c', glasses: true }, { shirt: '#5a2f2a', pants: '#2b2f38', skin: '#a8754e', hair: '#1c1512', beard: true },
      { shirt: '#22242a', pants: '#22242a', skin: '#d4a57e', hair: '#3a2a1c' },
    ];
    const spots = [[-3.2, -20.55, guitar(false)], [-1, -20.5, null], [1.25, -20.75, keyboard()], [-5.2, -21.1, guitar(true)], [4.3, -23.35, null]];
    this.band = spots.map(([x, z, prop], i) => {
      const p = this.people.add({ hat: HAT.none, ...looks[i] });
      if (!p) return null;
      p.x = x; p.y = 1.25; p.z = z;
      if (prop) { this.root.add(prop); if (i === 2) prop.position.set(x, 1.25, z + 0.48); else prop.position.set(x, 2.33, z + 0.22); }
      return { p, prop, i };
    }).filter(Boolean);
  }

  #rain() {
    const n = this.view.low ? 2200 : 4200, pos = new Float32Array(n * 6), seed = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const x = (Math.random() - 0.5) * 36, y = Math.random() * 14, z = (Math.random() - 0.5) * 36, l = 0.16 + Math.random() * 0.22; pos.set([x, y, z, x + l * 0.12, y + l, z + l * 0.04], i * 6); seed[i * 2] = seed[i * 2 + 1] = Math.random(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    this.rainU = { uTime: { value: 0 }, uAmount: { value: 0 }, uCam: { value: new THREE.Vector3() } };
    this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: this.rainU,
      // Druppels vallen niet door de daken van de trucks (|x| tussen 6.45 en 9.95) en het podiumdak.
      vertexShader: `uniform float uTime; uniform vec3 uCam; attribute float aSeed; varying float vA;
        void main(){ vec3 p = position; p.xz += floor(uCam.xz); float fall = uTime * (12. + aSeed * 5.);
          p.y = position.y - mod(fall, 14.); if (p.y < 0.) p.y += 14.;
          p.x -= (14. - p.y) * .12; p.z -= (14. - p.y) * .04;
          bool roof = (abs(abs(p.x)-8.2) < 1.75 && abs(p.z) < 4.3 && p.y < 3.5) || (abs(p.x) < 8. && p.z < -18. && p.z > -25.2 && p.y < 6.5);
          vA = roof ? 0. : .45 + aSeed * .55; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: 'uniform float uAmount; varying float vA; void main(){ gl_FragColor = vec4(.80,.84,.90,.24*uAmount*vA); }',
    }));
    this.rain.frustumCulled = false; this.rain.visible = false; this.rain.renderOrder = 5; this.root.add(this.rain);
  }

  /** @param {'zonnig'|'hitte'|'bewolkt'|'regen'} w */
  setWeather(w) {
    if (!MOOD[w]) return;
    this.weather = w;
    this.sky.setMood(MOOD[w]);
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
    this.crowd.update(dt, t, player);
    for (const { p, prop, i } of this.band) {
      // drummer en zanger bewegen het meest; de gitaristen wiegen met hun instrument mee
      p.dance = i === 4 ? 0.7 : i === 1 ? 0.35 : 0; p.up = i === 1 ? 0.45 : i === 4 ? 0 : 0.3; p.yaw = Math.sin(t * 1.2 + i * 2) * (i === 2 ? 0.08 : 0.2);
      if (prop && i !== 2) { prop.rotation.y = p.yaw; prop.position.x = p.x + Math.sin(p.yaw) * 0.22; }
    }
    this.people.update(t); this.fireworks.update(dt);
    // Het plein wordt snel nat en droogt langzaam op.
    const rain = this.weather === 'regen' ? 1 : 0;
    this.rainU.uAmount.value += (rain - this.rainU.uAmount.value) * Math.min(1, dt);
    this.wet += (rain - this.wet) * Math.min(1, dt * (rain ? 0.35 : 0.08));
    this.ground.userData.setWet(this.wet);
    this.rain.visible = this.rainU.uAmount.value > 0.02;
    this.rainU.uTime.value = t; this.rainU.uCam.value.copy(this.view.camera.position);
  }
}
