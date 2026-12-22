import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Alle mensen (publiek, klanten, muzikanten, tegenstander) zitten in één InstancedMesh.
 * De animatie (lopen, dansen, zwaaien, boos zijn) gebeurt in de vertex shader.
 */
const PART = { torso: 0, head: 1, armL: 2, armR: 3, legL: 4, legR: 5 };
const SLOT = { skin: 0, shirt: 1, pants: 2, hair: 3, dark: 4, cream: 5, straw: 6, white: 7, blush: 8 };
/** Varianten: 0 = altijd zichtbaar, 1..5 = alleen als de instantie die variant heeft. */
export const HAT = { none: 0, sombrero: 1, cap: 2 };

function personGeometry() {
  const list = [];
  const add = (geo, part, slot, variant, x, y, z, rot = [0, 0, 0], scale = [1, 1, 1]) => {
    let g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute('uv');
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale)));
    const n = g.attributes.position.count, m = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { m[i * 3] = part; m[i * 3 + 1] = slot; m[i * 3 + 2] = variant; }
    g.setAttribute('aMeta', new THREE.BufferAttribute(m, 3));
    list.push(g);
  };
  const cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n);
  const ball = (r, a = 12, b = 9) => new THREE.SphereGeometry(r, a, b);
  const box = (...a) => new THREE.BoxGeometry(...a);
  // romp
  add(cyl(0.19, 0.165, 0.5), PART.torso, SLOT.shirt, 0, 0, 1.12, 0, [0, 0.39, 0], [1, 1, 0.72]);
  add(ball(0.19, 8, 5), PART.torso, SLOT.shirt, 0, 0, 1.36, 0, [0, 0.39, 0], [1, 0.42, 0.72]);
  add(cyl(0.17, 0.18, 0.16), PART.torso, SLOT.pants, 0, 0, 0.85, 0, [0, 0.39, 0], [1, 1, 0.76]);
  add(cyl(0.062, 0.07, 0.12), PART.torso, SLOT.skin, 0, 0, 1.47, 0);
  add(cyl(0.18, 0.37, 0.55, 10), PART.torso, SLOT.pants, 3, 0, 0.66, 0);          // rok
  add(cyl(0.375, 0.385, 0.05, 10), PART.torso, SLOT.cream, 3, 0, 0.39, 0);
  add(box(0.27, 0.5, 0.03), PART.torso, SLOT.cream, 4, 0, 0.98, 0.145);            // schort
  add(box(0.17, 0.12, 0.03), PART.torso, SLOT.cream, 4, 0, 1.27, 0.14);
  // hoofd
  add(ball(0.155, 18, 13), PART.head, SLOT.skin, 0, 0, 1.66, 0, [0, 0, 0], [0.95, 1.08, 0.96]);
  add(ball(0.028, 5, 4), PART.head, SLOT.skin, 0, 0, 1.645, 0.155);
  for (const s of [-1, 1]) {
    add(ball(0.031, 10, 8), PART.head, SLOT.white, 11, 0.056 * s, 1.68, 0.124, [0, 0, 0], [0.9, 1.1, 0.6]);
    add(ball(0.018, 8, 6), PART.head, SLOT.dark, 11, 0.054 * s, 1.678, 0.139, [0, 0, 0], [1, 1.2, 0.6]);
    add(new THREE.TorusGeometry(0.042, 0.006, 5, 14), PART.head, SLOT.dark, 9, 0.056 * s, 1.68, 0.15);
    add(ball(0.026, 8, 6), PART.head, SLOT.blush, 0, 0.088 * s, 1.632, 0.109, [0, 0, 0], [1, 0.7, 0.5]);
    add(box(0.05, 0.012, 0.012), PART.head, SLOT.hair, 0, 0.056 * s, 1.722, 0.14, [0, 0, -0.12 * s]);
    add(ball(0.03, 5, 4), PART.head, SLOT.skin, 0, 0.15 * s, 1.655, 0);
  }
  add(new THREE.TorusGeometry(0.042, 0.009, 5, 10, Math.PI), PART.head, SLOT.dark, 7, 0, 1.606, 0.139, [-0.25, 0, Math.PI]);
  add(new THREE.TorusGeometry(0.036, 0.009, 5, 10, Math.PI), PART.head, SLOT.dark, 8, 0, 1.572, 0.134, [0.2, 0, 0]);
  add(box(0.03, 0.008, 0.01), PART.head, SLOT.dark, 9, 0, 1.685, 0.153);
  add(new THREE.SphereGeometry(0.158, 14, 8, 0, 6.3, 1.75, 1.2), PART.head, SLOT.hair, 10, 0, 1.655, 0.004, [0.18, 0, 0], [0.98, 1.1, 1]);
  add(new THREE.SphereGeometry(0.17, 18, 9, 0, 6.3, 0, 1.45), PART.head, SLOT.hair, 0, 0, 1.685, -0.018, [-0.35, 0, 0], [0.98, 1.05, 1]);
  add(ball(0.15, 8, 6), PART.head, SLOT.hair, 5, 0, 1.55, -0.075, [0.15, 0, 0], [1, 1.45, 0.6]);   // lang haar
  add(box(0.1, 0.022, 0.02), PART.head, SLOT.hair, 6, 0, 1.622, 0.15);                              // snor
  // hoeden
  add(cyl(0.37, 0.33, 0.028, 14), PART.head, SLOT.straw, 1, 0, 1.765, -0.01);
  add(new THREE.TorusGeometry(0.36, 0.027, 5, 14), PART.head, SLOT.shirt, 1, 0, 1.785, -0.01, [Math.PI / 2, 0, 0]);
  add(cyl(0.085, 0.165, 0.2, 10), PART.head, SLOT.straw, 1, 0, 1.87, -0.01);
  add(cyl(0.168, 0.172, 0.04, 10), PART.head, SLOT.shirt, 1, 0, 1.795, -0.01);
  add(new THREE.SphereGeometry(0.175, 10, 5, 0, 6.3, 0, 1.5), PART.head, SLOT.shirt, 2, 0, 1.7, -0.005);
  add(cyl(0.12, 0.13, 0.018, 8), PART.head, SLOT.shirt, 2, 0, 1.725, 0.13, [0.12, 0, 0], [1, 1, 0.95]);
  // armen en benen
  for (const [s, arm, leg] of [[-1, PART.armL, PART.legL], [1, PART.armR, PART.legR]]) {
    add(cyl(0.062, 0.055, 0.24, 7), arm, SLOT.shirt, 0, 0.235 * s, 1.26, 0);
    add(cyl(0.046, 0.04, 0.27, 7), arm, SLOT.skin, 0, 0.24 * s, 1.03, 0.01);
    add(ball(0.052, 6, 5), arm, SLOT.skin, 0, 0.24 * s, 0.875, 0.015);
    add(cyl(0.085, 0.066, 0.74, 7), leg, SLOT.pants, 0, 0.09 * s, 0.44, 0);
    add(box(0.115, 0.085, 0.24), leg, SLOT.dark, 0, 0.09 * s, 0.043, 0.035);
  }
  return mergeGeometries(list);
}

const ANIM_PARS = /* glsl */ `
  attribute vec3 aMeta;
  attribute vec3 iSkin, iShirt, iPants, iHair;
  attribute vec4 iAnim;  // fase, loopsnelheid, armen omhoog, dansen
  attribute vec4 iLook;  // hoed, bitmask extra's, hoofd draaien, boosheid
  uniform float uTime;
  varying vec3 vTint;
  mat3 rx(float a){ float c=cos(a), s=sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
  mat3 ry(float a){ float c=cos(a), s=sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
  mat3 rz(float a){ float c=cos(a), s=sin(a); return mat3(c,s,0., -s,c,0., 0.,0.,1.); }
  bool hasBit(float mask, float bit){ return mod(floor(mask / bit), 2.) > .5; }
  void animate(inout vec3 p, inout vec3 n) {
    float part = aMeta.x, v = aMeta.z;
    bool show = v < .5 || (v < 2.5 && abs(iLook.x - v) < .5)
      || (abs(v-3.)<.5 && hasBit(iLook.y,1.)) || (abs(v-4.)<.5 && hasBit(iLook.y,2.))
      || (abs(v-5.)<.5 && hasBit(iLook.y,4.)) || (abs(v-6.)<.5 && hasBit(iLook.y,8.))
      || (abs(v-7.)<.5 && iLook.w < .5) || (abs(v-8.)<.5 && iLook.w >= .5)
      || (abs(v-9.)<.5 && hasBit(iLook.y,16.)) || (abs(v-10.)<.5 && hasBit(iLook.y,32.)) || abs(v-11.)<.5;
    if (!show) { p = vec3(0.); return; }
    float ph = iAnim.x, w = iAnim.y, up = iAnim.z, dn = iAnim.w, ang = iLook.w;
    if (abs(v-11.)<.5 && fract(uTime*.21 + ph*.37) > .965) p.y = 1.68 + (p.y-1.68)*.12; // knipperen
    float idle = sin(uTime*1.7 + ph*3.);
    float sw = sin(ph) * w;
    float beat = uTime*7.96 + ph;
    if (part > .5 && part < 1.5) {
      vec3 c = vec3(0.,1.5,0.);
      mat3 r = ry(iLook.z + idle*.12*(1.-w)) * rx(idle*.03 + ang*.12) * rz(sin(beat*.5)*.14*dn);
      p = r*(p-c)+c; n = r*n;
    } else if (part > 1.5 && part < 3.5) {
      float s = part < 2.5 ? -1. : 1.;
      vec3 c = vec3(.215*s,1.36,0.);
      float swing = -s*sw*.75;
      float raise = up*(2.35 + .3*sin(beat + s)) + dn*(1.7 + .9*sin(beat + s*1.6));
      if (s > 0. && ang > 0.) raise += ang*(2.3 + .45*sin(uTime*15.));
      mat3 r = rz(s*(.13 + .25*dn + .2*up*(.5+.5*sin(beat)))) * rx(-raise + swing);
      p = r*(p-c)+c; n = r*n;
    } else if (part > 3.5) {
      float s = part < 4.5 ? -1. : 1.;
      vec3 c = vec3(.09*s,.82,0.);
      float a = s*sw*.62 + dn*max(0.,sin(beat*.5 + (s>0.?3.14159:0.)))*-.5;
      mat3 r = rx(a); p = r*(p-c)+c; n = r*n;
      p.y += max(0., s*cos(ph))*w*.05;
    }
    if (part < 3.5) {
      p.y += abs(cos(ph))*w*.035 + idle*.006 + dn*abs(sin(beat*.5))*.05;
      mat3 t = ry(sw*.09) * rz(sin(beat*.5)*.07*dn); p = t*p; n = t*n;
    }
  }`;

export class People {
  constructor(scene, max = 160) {
    this.max = max;
    const geo = personGeometry();
    this.attrs = {};
    for (const [name, size] of [['iSkin', 3], ['iShirt', 3], ['iPants', 3], ['iHair', 3], ['iAnim', 4], ['iLook', 4]]) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(max * size), size);
      a.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(name, a);
      this.attrs[name] = a;
    }
    this.uTime = { value: 0 };
    const patch = (sh, depth) => {
      sh.uniforms.uTime = this.uTime;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${ANIM_PARS}`);
      if (depth) {
        sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; vec3 nn = vec3(0.,1.,0.); animate(transformed, nn); vTint = vec3(0.);');
        return;
      }
      sh.vertexShader = sh.vertexShader
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal; vec3 animP = position; animate(animP, objectNormal);')
        .replace('#include <begin_vertex>', `vec3 transformed = animP;
          float sl = aMeta.y;
          vTint = sl<.5?iSkin: sl<1.5?iShirt: sl<2.5?iPants: sl<3.5?iHair: sl<4.5?vec3(.035,.022,.03): sl<5.5?vec3(.9,.78,.6): sl<6.5?vec3(.72,.45,.17): sl<7.5?vec3(.95,.93,.9): mix(iSkin, vec3(.85,.16,.13), .3);`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vTint;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb *= vTint;');
    };
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
    mat.onBeforeCompile = (s) => patch(s, false);
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    this.mesh.customDepthMaterial.onBeforeCompile = (s) => patch(s, true);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
    this.list = [];
    this.dummy = new THREE.Object3D();
  }

  add(look = {}) {
    if (this.list.length >= this.max) return null;
    const p = {
      x: 0, y: 0, z: 0, yaw: 0, scale: 1, phase: Math.random() * 6, walk: 0, up: 0, dance: 0, turn: 0, angry: 0,
      skin: '#c98a5e', shirt: '#d8432f', pants: '#33426b', hair: '#2a1a16', hat: HAT.none,
      skirt: false, apron: false, longHair: false, moustache: false, glasses: false, beard: false, ...look,
    };
    p.dirty = true;
    this.list.push(p);
    return p;
  }

  remove(p) {
    const i = this.list.indexOf(p);
    if (i < 0) return;
    this.list.splice(i, 1);
    this.list.forEach((q) => { q.dirty = true; });
  }

  update(t) {
    this.uTime.value = t;
    const { iAnim, iLook } = this.attrs, d = this.dummy, col = new THREE.Color();
    let recolor = false;
    this.list.forEach((p, i) => {
      d.position.set(p.x, p.y, p.z); d.rotation.y = p.yaw; d.scale.setScalar(p.scale); d.updateMatrix();
      this.mesh.setMatrixAt(i, d.matrix);
      iAnim.setXYZW(i, p.phase, p.walk, p.up, p.dance);
      iLook.setXYZW(i, p.hat, (p.skirt ? 1 : 0) + (p.apron ? 2 : 0) + (p.longHair ? 4 : 0) + (p.moustache ? 8 : 0) + (p.glasses ? 16 : 0) + (p.beard ? 32 : 0), p.turn, p.angry);
      if (p.dirty) {
        for (const [a, c] of [['iSkin', p.skin], ['iShirt', p.shirt], ['iPants', p.pants], ['iHair', p.hair]]) { col.set(c); this.attrs[a].setXYZ(i, col.r, col.g, col.b); }
        p.dirty = false; recolor = true;
      }
    });
    this.mesh.count = this.list.length;
    this.mesh.instanceMatrix.needsUpdate = iAnim.needsUpdate = iLook.needsUpdate = true;
    if (recolor) for (const a of ['iSkin', 'iShirt', 'iPants', 'iHair']) this.attrs[a].needsUpdate = true;
  }
}

const SKINS = ['#e2ab82', '#c98a5e', '#a86a43', '#8a5232', '#f0c4a0', '#6d3f28'];
const SHIRTS = ['#d8432f', '#0f8c80', '#f5a623', '#f3e6cf', '#7b3fa0', '#2f6fc4', '#e2578c', '#57a34a', '#ef7b45', '#3a4a7a'];
const PANTS = ['#33426b', '#5b3a2e', '#2d2a3a', '#7a6a52', '#8d2f45', '#1f6660', '#b8862f'];
const HAIR = ['#1d1212', '#2a1a16', '#4a2a1a', '#7a4a26', '#b98a4a', '#8c8a8a'];

/** Willekeurig maar herhaalbaar uiterlijk. */
export function randomLook(rng) {
  const female = rng() < 0.5;
  const hat = rng() < 0.2 ? HAT.sombrero : rng() < 0.16 ? HAT.cap : HAT.none;
  return {
    skin: rng.pick(SKINS), shirt: rng.pick(SHIRTS), pants: rng.pick(PANTS), hair: rng.pick(HAIR), hat,
    longHair: female && rng() < 0.85, skirt: female && rng() < 0.55, moustache: !female && rng() < 0.4, glasses: rng() < 0.2, beard: !female && rng() < 0.28,
    scale: rng.range(0.92, 1.08), phase: rng() * 6,
  };
}
