import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Alle mensen (publiek, klanten, muzikanten, tegenstander) zitten in één InstancedMesh.
 * Het lichaam bestaat uit tien delen (romp, hoofd, boven-/onderarmen, boven-/onderbenen);
 * de animatie (lopen met knieën en ellebogen, wachten, dansen, eten, boos zijn) gebeurt in de vertex shader.
 */
const PART = { torso: 0, head: 1, armL: 2, armR: 3, foreL: 4, foreR: 5, legL: 6, legR: 7, shinL: 8, shinR: 9 };
const SLOT = { skin: 0, shirt: 1, pants: 2, hair: 3, dark: 4, cream: 5, straw: 6, white: 7, lip: 8, shoe: 9, sleeve: 10, leg: 11 };
/** Hoofddeksels. Varianten in de geometrie: 0 = altijd zichtbaar, anders alleen als de instantie die variant heeft. */
export const HAT = { none: 0, sombrero: 1, cap: 2, beanie: 3 };
const V = { skirt: 3, apron: 4, longHair: 5, moustache: 6, calm: 7, cross: 8, glasses: 9, beard: 10, eyes: 11, beanie: 12, bun: 13, hair: 14 };

function personGeometry() {
  const list = [];
  const add = (g, part, slot, variant, x, y, z, rot = [0, 0, 0], scale = [1, 1, 1]) => {
    g.deleteAttribute('uv');
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale)));
    const n = g.attributes.position.count, m = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { m[i * 3] = part; m[i * 3 + 1] = slot; m[i * 3 + 2] = variant; }
    g.setAttribute('aMeta', new THREE.BufferAttribute(m, 3));
    list.push(g);
  };
  const cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n, 1);
  const ball = (r, a = 10, b = 7) => new THREE.SphereGeometry(r, a, b);
  const box = (...a) => new THREE.BoxGeometry(...a);
  const lathe = (pts, n = 14) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
  const cap = (r, a, b, to) => new THREE.SphereGeometry(r, a, b, 0, Math.PI * 2, 0, to);

  // romp: shirt van heup tot schouder, bekken in broekkleur, nek
  add(lathe([[0.162, 0.885], [0.158, 0.98], [0.146, 1.09], [0.162, 1.24], [0.178, 1.33], [0.176, 1.385], [0.14, 1.435], [0.07, 1.47], [0.001, 1.478]]), PART.torso, SLOT.shirt, 0, 0, 0, 0, [0, 0, 0], [1, 1, 0.64]);
  add(lathe([[0.001, 0.775], [0.09, 0.79], [0.145, 0.85], [0.147, 0.95]], 12), PART.torso, SLOT.pants, 0, 0, 0, 0, [0, 0, 0], [1, 1, 0.6]);
  add(cyl(0.046, 0.054, 0.11, 9), PART.torso, SLOT.skin, 0, 0, 1.49, 0.004);
  add(lathe([[0.16, 0.95], [0.19, 0.78], [0.235, 0.54]], 14), PART.torso, SLOT.pants, V.skirt, 0, 0, 0, [0, 0, 0], [1, 1, 0.8]);
  add(cyl(0.16, 0.172, 0.52, 12).translate(0, 0, 0), PART.torso, SLOT.cream, V.apron, 0, 0.86, 0.012, [0, 0, 0], [0.86, 1, 0.66]);
  add(box(0.16, 0.26, 0.012), PART.torso, SLOT.cream, V.apron, 0, 1.24, 0.108, [-0.03, 0, 0]);

  // hoofd: schedel, kaak, neus, oren en een eenvoudig, rustig gezicht
  add(ball(0.1, 16, 12), PART.head, SLOT.skin, 0, 0, 1.64, 0, [0, 0, 0], [0.93, 1.16, 1.04]);
  add(ball(0.072, 12, 8), PART.head, SLOT.skin, 0, 0, 1.578, 0.018, [0, 0, 0], [1.02, 0.95, 1.05]);
  add(ball(0.014, 7, 5), PART.head, SLOT.skin, 0, 0, 1.612, 0.103, [0, 0, 0], [0.85, 1.5, 0.9]);
  for (const s of [-1, 1]) {
    add(ball(0.02, 6, 5), PART.head, SLOT.skin, 0, 0.092 * s, 1.625, -0.004, [0, 0, 0], [0.45, 1.05, 0.75]);
    add(ball(0.0105, 7, 5), PART.head, SLOT.dark, V.eyes, 0.036 * s, 1.647, 0.0925, [0, 0, 0], [1.15, 0.95, 0.5]);
    add(box(0.03, 0.006, 0.008), PART.head, SLOT.hair, V.calm, 0.037 * s, 1.67, 0.095, [0, 0, -0.07 * s]);
    add(box(0.03, 0.007, 0.008), PART.head, SLOT.hair, V.cross, 0.036 * s, 1.666, 0.096, [0, 0, 0.36 * s]);
    add(new THREE.TorusGeometry(0.021, 0.0028, 4, 14), PART.head, SLOT.dark, V.glasses, 0.038 * s, 1.646, 0.102);
    add(box(0.07, 0.004, 0.004), PART.head, SLOT.dark, V.glasses, 0.078 * s, 1.65, 0.066, [0, s * 1.35, 0]);
  }
  add(box(0.036, 0.0055, 0.006), PART.head, SLOT.lip, V.calm, 0, 1.573, 0.0935);
  add(box(0.03, 0.011, 0.006), PART.head, SLOT.dark, V.cross, 0, 1.571, 0.0935);
  add(box(0.02, 0.003, 0.004), PART.head, SLOT.dark, V.glasses, 0, 1.65, 0.103);
  add(box(0.044, 0.009, 0.008), PART.head, SLOT.hair, V.moustache, 0, 1.59, 0.097);
  add(new THREE.SphereGeometry(0.106, 12, 6, 0, Math.PI * 2, 1.9, 1.1), PART.head, SLOT.hair, V.beard, 0, 1.628, 0.012, [0.32, 0, 0], [0.93, 1.16, 1.0]);
  // kapsels
  add(cap(0.112, 16, 8, 1.62), PART.head, SLOT.hair, V.hair, 0, 1.64, -0.01, [-0.5, 0, 0], [0.95, 1.13, 1.06]);
  add(ball(0.1, 10, 7), PART.head, SLOT.hair, V.longHair, 0, 1.56, -0.052, [0.1, 0, 0], [1.04, 1.45, 0.62]);
  add(ball(0.043, 8, 6), PART.head, SLOT.hair, V.bun, 0, 1.735, -0.085);
  // hoofddeksels: pet, muts en (zeldzaam) een strohoed
  add(cap(0.117, 14, 6, 1.45), PART.head, SLOT.shirt, HAT.cap, 0, 1.648, -0.004, [-0.14, 0, 0], [0.95, 1.1, 1.06]);
  add(cyl(0.075, 0.075, 0.008, 12), PART.head, SLOT.shirt, HAT.cap, 0, 1.692, 0.13, [0.2, 0, 0], [1, 1, 0.95]);
  add(cap(0.118, 14, 7, 1.62), PART.head, SLOT.pants, V.beanie, 0, 1.65, -0.008, [-0.3, 0, 0], [0.95, 1.2, 1.05]);
  add(new THREE.TorusGeometry(0.108, 0.014, 5, 16), PART.head, SLOT.pants, V.beanie, 0, 1.662, -0.006, [Math.PI / 2 - 0.3, 0, 0], [1, 1.1, 1]);
  add(cyl(0.25, 0.235, 0.014, 16), PART.head, SLOT.straw, HAT.sombrero, 0, 1.728, -0.005, [-0.08, 0, 0]);
  add(cyl(0.075, 0.108, 0.1, 12), PART.head, SLOT.straw, HAT.sombrero, 0, 1.78, -0.008, [-0.08, 0, 0]);
  add(cyl(0.11, 0.111, 0.022, 12), PART.head, SLOT.dark, HAT.sombrero, 0, 1.745, -0.006, [-0.08, 0, 0]);

  for (const s of [-1, 1]) {
    const L = s < 0;
    // arm: schouder + bovenarm, elleboog + onderarm + hand
    add(ball(0.051, 9, 6), L ? PART.armL : PART.armR, SLOT.shirt, 0, 0.2 * s, 1.378, 0);
    add(cyl(0.05, 0.046, 0.15, 9), L ? PART.armL : PART.armR, SLOT.shirt, 0, 0.207 * s, 1.31, 0);
    add(cyl(0.045, 0.039, 0.13, 9), L ? PART.armL : PART.armR, SLOT.sleeve, 0, 0.212 * s, 1.175, 0);
    add(ball(0.039, 8, 6), L ? PART.foreL : PART.foreR, SLOT.sleeve, 0, 0.214 * s, 1.11, 0);
    add(cyl(0.038, 0.028, 0.25, 9), L ? PART.foreL : PART.foreR, SLOT.sleeve, 0, 0.215 * s, 0.985, 0);
    add(ball(0.04, 8, 6), L ? PART.foreL : PART.foreR, SLOT.skin, 0, 0.215 * s, 0.82, 0.006, [0, 0, 0], [0.5, 1.2, 0.85]);
    // been: bovenbeen, knie + onderbeen + schoen
    add(cyl(0.079, 0.064, 0.46, 10), L ? PART.legL : PART.legR, SLOT.pants, 0, 0.08 * s, 0.72, 0);
    add(ball(0.063, 8, 6), L ? PART.shinL : PART.shinR, SLOT.leg, 0, 0.081 * s, 0.495, 0);
    add(cyl(0.062, 0.044, 0.41, 10), L ? PART.shinL : PART.shinR, SLOT.leg, 0, 0.082 * s, 0.295, 0);
    add(ball(0.06, 10, 6), L ? PART.shinL : PART.shinR, SLOT.shoe, 0, 0.084 * s, 0.047, 0.045, [0, 0, 0], [0.82, 0.78, 1.9]);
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
  bool is(float v, float x){ return abs(v - x) < .5; }
  void animate(inout vec3 p, inout vec3 n) {
    float part = aMeta.x, v = aMeta.z, hat = iLook.x, m = iLook.y;
    bool show = v < .5 || (v < 2.5 && is(hat, v)) || (is(v,12.) && is(hat,3.))
      || (is(v,3.) && hasBit(m,1.)) || (is(v,4.) && hasBit(m,2.)) || (is(v,5.) && hasBit(m,4.)) || (is(v,6.) && hasBit(m,8.))
      || (is(v,7.) && iLook.w < .5) || (is(v,8.) && iLook.w >= .5)
      || (is(v,9.) && hasBit(m,16.)) || (is(v,10.) && hasBit(m,32.)) || is(v,11.)
      || (is(v,13.) && hasBit(m,512.) && hat < .5) || (is(v,14.) && !hasBit(m,1024.));
    if (!show) { p = vec3(0.); return; }
    float ph = iAnim.x, w = iAnim.y, up = iAnim.z, dn = iAnim.w, ang = iLook.w;
    float id = float(gl_InstanceID) * 1.618;
    if (is(v,11.) && fract(uTime*.21 + id*.37) > .965) p.y = 1.647 + (p.y-1.647)*.12; // knipperen
    float idle = sin(uTime*1.3 + id*3.), still = 1. - w;
    float sw = sin(ph) * w;
    float beat = uTime*7.96 + id;
    // eten: armen in "draaghouding", af en toe gaat de rechterhand naar de mond
    float hold = smoothstep(.3,.4,up) * (1. - smoothstep(.57,.6,up)) * (1. - smoothstep(0.,.3,dn));
    float bite = hold * smoothstep(.35,.8, sin(uTime*1.9 + id*2.3));
    if (part < .5) {
      // romp: ademhaling en gewicht verplaatsen tijdens het wachten
      vec3 c = vec3(0.,.95,0.);
      mat3 r = rz(idle*.018*still) * rx(w*.05 + ang*.04);
      p = r*(p-c)+c; n = r*n;
    } else if (part < 1.5) {
      vec3 c = vec3(0.,1.5,0.);
      mat3 r = ry(iLook.z + idle*.1*still) * rx(sin(uTime*.9+id)*.03 + ang*.14 + bite*.16) * rz(sin(beat*.5)*.12*dn);
      p = r*(p-c)+c; n = r*n;
      p.z += w*.02;
    } else if (part < 5.5) {
      float s = mod(part, 2.) < .5 ? -1. : 1.;
      vec3 c = vec3(.196*s,1.392,0.), e = vec3(.214*s,1.11,0.);
      float fwd = max(0., s*sin(ph));                      // deze arm zwaait naar voren
      float raise = 2.6*pow(up,1.6) + dn*(1.05 + .55*sin(beat + s)) - s*sw*.45;
      float el = .14 + w*(.28 + .35*fwd) + 1.5*sin(3.14159*min(up,1.))*(1.-.5*up) + dn*(1.1 + .45*sin(beat*.5 + s*1.6));
      float ab = .07 + .16*dn + .1*up - hold*.1;
      if (s > 0.) { raise += ang*(1.25 + .12*sin(uTime*13.)) + bite*.22; el += ang*(1.35 + .3*sin(uTime*13.)) + bite*1.05; ab -= bite*.3; }
      else el += ang*.35;
      if (part > 3.5) { mat3 q = rx(-el); p = q*(p-e)+e; n = q*n; }
      mat3 r = rz(s*ab) * rx(-raise);
      p = r*(p-c)+c; n = r*n;
    } else {
      float s = mod(part, 2.) < .5 ? -1. : 1.;
      vec3 c = vec3(.083*s,.93,0.), kc = vec3(.083*s,.495,0.);
      float hop = max(0., sin(beat*.5 + (s>0.?3.14159:0.)));
      float a = s*sw*.42 - dn*hop*.35;
      float kn = w*(.1 + .95*pow(max(0., -s*cos(ph)), 1.4)) + dn*hop*.8;
      if (part > 7.5) { mat3 q = rx(kn); p = q*(p-kc)+kc; n = q*n; }
      mat3 r = rx(a - kn*.35); p = r*(p-c)+c; n = r*n;
    }
    if (part < 5.5) {
      p.y += idle*.004 + dn*abs(sin(beat*.5))*.04;
      mat3 t = ry(sw*.1) * rz(sin(beat*.5)*.06*dn); p = t*p; n = t*n;
    }
    p.y -= w*.045*sin(ph)*sin(ph);                         // heup zakt als de benen gespreid staan
  }`;

const TINT = /* glsl */ `
  float sl = aMeta.y; float mk = iLook.y;
  vec3 shoe = hasBit(mk,64.) ? vec3(.78,.76,.72) : mix(vec3(.02,.018,.018), vec3(.09,.05,.03), fract(float(gl_InstanceID)*.37));
  vTint = sl<.5?iSkin: sl<1.5?iShirt: sl<2.5?iPants: sl<3.5?iHair: sl<4.5?vec3(.02,.016,.018): sl<5.5?vec3(.82,.78,.7): sl<6.5?vec3(.62,.46,.24): sl<7.5?vec3(.9,.89,.86)
    : sl<8.5?mix(iSkin, vec3(.42,.1,.09), .5): sl<9.5?shoe: sl<10.5?(hasBit(mk,128.)?iShirt:iSkin): (hasBit(mk,256.)?iSkin:iPants);`;

const BITS = [['skirt', 1], ['apron', 2], ['longHair', 4], ['moustache', 8], ['glasses', 16], ['beard', 32], ['sneakers', 64], ['sleeves', 128], ['shorts', 256], ['bun', 512], ['bald', 1024]];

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
        .replace('#include <begin_vertex>', `vec3 transformed = animP;${TINT}`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vTint;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb *= vTint;');
    };
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.78 });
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
      skin: '#c08a63', shirt: '#8c3b30', pants: '#2f3848', hair: '#2a1c17', hat: HAT.none,
      skirt: false, apron: false, longHair: false, moustache: false, glasses: false, beard: false,
      sneakers: false, sleeves: false, shorts: false, bun: false, bald: false, ...look,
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
      let mask = 0; for (const [k, b] of BITS) if (p[k]) mask += b;
      iLook.setXYZW(i, p.hat, mask, p.turn, p.angry);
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

/* Gedempte, realistische tinten: huid, kleding (veel denim, katoen, aardetinten) en haar. */
const SKINS = ['#dcb294', '#cfa07c', '#c08a66', '#a87650', '#8f5f3d', '#74492f', '#573623', '#d6a988'];
const SHIRTS = ['#e8e4dc', '#d9d2c3', '#2b2e35', '#3d4a5c', '#56657a', '#7d8c9c', '#6b7a5a', '#8a9a7b', '#a2473c', '#b8704a', '#c9a35a', '#7a5a6e', '#4f6b6a', '#9aa7b5', '#c7b299', '#5b4638'];
const PANTS = ['#2c3646', '#3e4d66', '#5a6c88', '#26272b', '#4a4338', '#6e6250', '#8c7f68', '#3b4034', '#53443c'];
const HAIR = ['#17120f', '#241812', '#3a261a', '#553621', '#7a5230', '#a67c4a', '#c9a868', '#8a3b22', '#8e8b87', '#c9c6c0'];

/** Willekeurig maar herhaalbaar uiterlijk. */
export function randomLook(rng) {
  const female = rng() < 0.5, h = rng();
  const hat = h < 0.02 ? HAT.sombrero : h < 0.14 ? HAT.cap : h < 0.2 ? HAT.beanie : HAT.none;
  const skirt = female && rng() < 0.3, shorts = !skirt && rng() < 0.28, longHair = female ? rng() < 0.6 : rng() < 0.06;
  return {
    skin: rng.pick(SKINS), shirt: rng.pick(SHIRTS), pants: rng.pick(PANTS), hair: rng.pick(HAIR), hat,
    longHair, skirt, shorts: shorts || skirt, bun: female && !longHair && rng() < 0.55, bald: !female && rng() < 0.08,
    moustache: !female && rng() < 0.12, beard: !female && rng() < 0.3, glasses: rng() < 0.18,
    sleeves: rng() < 0.4, sneakers: rng() < 0.45,
    scale: (female ? 0.955 : 1.01) * rng.range(0.95, 1.05), phase: rng() * 6,
  };
}
