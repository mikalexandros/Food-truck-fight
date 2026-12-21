import * as THREE from 'three';
import { Kit, model, canvasTexture } from '../core/kit.js';
import { makeRng } from '../core/rng.js';

/** Alle vaste aankleding van een festivalplein. Kleuren en motieven komen uit het land-thema. */

export function buildGround(theme) {
  const group = new THREE.Group();
  const size = 2048, m = 46; // 46 x 46 meter plein
  const tex = canvasTexture(size, size, (g, w) => {
    const rng = makeRng(7), s = w / m;
    g.fillStyle = theme.ground.joint; g.fillRect(0, 0, w, w);
    g.translate(w / 2, w / 2);
    // ringen van klinkers
    for (let r = 1.9, k = 0; r < 24; r += 0.62, k++) {
      const n = Math.round((Math.PI * 2 * r) / 0.95), band = k % 9 === 5;
      for (let i = 0; i < n; i++) {
        const a0 = ((i + (k % 2) / 2) / n) * Math.PI * 2, a1 = a0 + (Math.PI * 2) / n - 0.045 / r;
        g.beginPath(); g.arc(0, 0, (r + 0.6) * s, a0, a1); g.arc(0, 0, (r + 0.03) * s, a1, a0, true); g.closePath();
        const base = band ? theme.ground.band[i % theme.ground.band.length] : rng.pick(theme.ground.stones);
        g.fillStyle = base; g.fill();
        g.fillStyle = `rgba(${rng() < 0.5 ? '40,15,10' : '255,220,170'},${rng() * 0.11})`; g.fill();
      }
    }
    // mozaïekzon in het midden
    const disc = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r * s, 0, 7); g.fill(); };
    disc(1.88, theme.ground.mosaic[0]); disc(1.78, theme.ground.mosaic[1]);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, r = i % 2 ? 1.35 : 1.7, hw = 0.17;
      g.fillStyle = i % 2 ? theme.ground.mosaic[3] : theme.ground.mosaic[2];
      g.beginPath(); g.moveTo(Math.cos(a) * r * s, Math.sin(a) * r * s); g.lineTo(Math.cos(a - hw) * 0.75 * s, Math.sin(a - hw) * 0.75 * s); g.lineTo(Math.cos(a + hw) * 0.75 * s, Math.sin(a + hw) * 0.75 * s); g.fill();
    }
    disc(0.78, theme.ground.mosaic[0]); disc(0.68, theme.ground.mosaic[2]); disc(0.4, theme.ground.mosaic[3]); disc(0.2, theme.ground.mosaic[2]);
    // slijtage en confetti
    for (let i = 0; i < 900; i++) {
      const a = rng() * 7, r = Math.sqrt(rng()) * 22, x = Math.cos(a) * r * s, y = Math.sin(a) * r * s;
      if (i < 260) { g.fillStyle = 'rgba(50,20,15,.045)'; g.beginPath(); g.ellipse(x, y, rng.range(8, 50), rng.range(6, 30), rng() * 3, 0, 7); g.fill(); }
      else { g.save(); g.translate(x, y); g.rotate(rng() * 3); g.fillStyle = rng.pick(theme.flags); g.fillRect(-2.2, -1.2, 4.4, 2.4); g.restore(); }
    }
  });
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(m / 2, 96), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.82 }));
  plaza.rotation.x = -Math.PI / 2; plaza.receiveShadow = true;
  const land = new THREE.Mesh(new THREE.CircleGeometry(230, 64), new THREE.MeshStandardMaterial({ color: theme.ground.land, roughness: 1 }));
  land.rotation.x = -Math.PI / 2; land.position.y = -0.04; land.receiveShadow = true;
  group.add(land, plaza);
  // stoeprand
  group.add(model((k) => {
    const n = 88;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.17) continue; // ingang
      k.box(i % 2 ? '#d9b58a' : '#c99a6d', 1.6, 0.2, 0.4, Math.cos(a) * 23, 0.06, Math.sin(a) * 23, { rot: [0, -a + Math.PI / 2, 0], r: 0.04 });
    }
  }));
  return group;
}

/** Mexicaanse koloniale huizen, kerk en bergen rondom het plein. */
export function buildSkyline(theme) {
  const rng = makeRng(41);
  return model((k) => {
    const n = 30;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.05, front = Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.13;
      if (front) continue;
      const behindStage = Math.sin(a) < -0.86;
      const r = behindStage ? 38 : rng.range(30.5, 32.5), w = rng.range(5.6, 7), h = rng.pick([4.6, 5.4, 7.4, 8]);
      house(k, theme, rng, Math.cos(a) * r, Math.sin(a) * r, Math.atan2(-Math.cos(a), -Math.sin(a)), w, h);
    }
    church(k, -13, -44, 0.22);
    // bergen
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + rng() * 0.1, r = rng.range(100, 135), h = rng.range(16, 42);
      k.cyl(rng.pick(theme.mountains), rng.range(0.5, 4), h * rng.range(0.95, 1.4), h, Math.cos(a) * r, h / 2 - 2, Math.sin(a) * r, { n: 7, smooth: false, rot: [0, rng() * 3, 0] });
    }
  }, { cast: false });
}

function house(k, theme, rng, x, z, yaw, w, h) {
  const wall = rng.pick(theme.houses), trim = '#fff0d6', dark = '#4a2532', two = h > 6;
  k.at(x, 0, z, [0, yaw, 0], () => {
    k.box(wall, w, h, 5, 0, h / 2, -2.5, { r: 0.05, fade: 0.22 });
    k.box(rng.pick(theme.houses), w + 0.02, 0.75, 5.05, 0, 0.37, -2.48, { r: 0.02 });
    k.box(trim, w + 0.3, 0.24, 5.3, 0, h, -2.5, { r: 0.05 });
    for (let i = 0; i < 5; i++) k.cyl('#b5532f', 0.13, 0.13, 0.75, -w / 2 + (i + 0.5) * (w / 5), h - 0.5, 0.2, { n: 7, rot: [Math.PI / 2 + 0.12, 0, 0] });
    if (rng() < 0.5) k.box(wall, w * 0.45, 1, 0.5, 0, h + 0.5, -0.3, { r: 0.1 });
    const cols = w > 6.2 ? [-w / 3, 0, w / 3] : [-w / 4, w / 4], door = rng.int(0, cols.length - 1);
    cols.forEach((cx, i) => {
      if (i === door) {
        k.box(trim, 1.5, 2.75, 0.14, cx, 1.35, 0.04); k.box(rng.pick(theme.doors), 1.2, 2.5, 0.12, cx, 1.25, 0.1);
        k.box('#3a1f28', 0.03, 2.4, 0.13, cx, 1.25, 0.11, { r: 0 });
      } else window_(k, theme, rng, cx, 1.95, trim, dark);
      if (two) {
        window_(k, theme, rng, cx, h - 2.05, trim, dark);
        k.box('#5a3428', 1.7, 0.1, 0.7, cx, h - 3.0, 0.35);
        k.box('#2f2028', 1.7, 0.06, 0.06, cx, h - 2.35, 0.67, { r: 0.01 });
        for (let j = 0; j < 7; j++) k.box('#2f2028', 0.035, 0.6, 0.035, cx - 0.78 + j * 0.26, h - 2.65, 0.67, { r: 0 });
        for (let j = 0; j < 4; j++) k.rock(rng.pick(['#e23a78', '#3f8f4a', '#f2618f', '#57a34a']), 0.22, cx - 0.6 + j * 0.4, h - 2.88, 0.74);
      }
    });
    if (rng() < 0.6) { // gestreepte luifel boven de deur
      const cx = cols[door], c = rng.pick(theme.flags);
      for (let j = 0; j < 8; j++) k.box(j % 2 ? '#fff0d6' : c, 0.25, 0.05, 1.1, cx - 0.88 + j * 0.25, 2.95, 0.55, { r: 0, rot: [0.4, 0, 0] });
    }
  });
}
function window_(k, theme, rng, x, y, trim, dark) {
  const lit = rng() < 0.6;
  k.box(trim, 1.25, 1.65, 0.12, x, y, 0.03);
  if (lit) k.box('#ffb347', 0.98, 1.36, 0.1, x, y, 0.07, { glow: 1.15, r: 0 }); else k.box(dark, 0.98, 1.36, 0.1, x, y, 0.07, { r: 0, mat: 'gloss' });
  k.box(trim, 0.06, 1.36, 0.14, x, y, 0.07, { r: 0 }); k.box(trim, 0.98, 0.06, 0.14, x, y, 0.07, { r: 0 });
  const c = rng.pick(theme.doors);
  for (const s of [-1, 1]) k.box(c, 0.42, 1.5, 0.07, x + s * 0.83, y, 0.08);
}
function church(k, x, z, yaw) {
  const wall = '#f6d9a8', trim = '#fff3dc', dome = '#d8743a';
  k.at(x, 0, z, [0, yaw, 0], () => {
    k.box(wall, 9, 11, 14, 0, 5.5, -7, { fade: 0.2, r: 0.05 });
    k.extrude(wall, [[-3, 0], [3, 0], [2.4, 1.6], [1, 2.2], [0, 3.4], [-1, 2.2], [-2.4, 1.6]], 0.8, 0, 11, -0.4);
    k.box(trim, 9.6, 0.35, 0.9, 0, 11, 0);
    k.box('#6b2f2a', 2.4, 4, 0.2, 0, 2, 0.05); k.cyl('#6b2f2a', 1.2, 1.2, 0.2, 0, 4, 0.05, { rot: [Math.PI / 2, 0, 0], n: 18 });
    k.cyl('#ffbe55', 1.1, 1.1, 0.2, 0, 8, 0.05, { rot: [Math.PI / 2, 0, 0], n: 12, glow: 1.3 }); k.torus(trim, 1.2, 0.16, 0, 8, 0.1, { n2: 18 });
    for (const s of [-1, 1]) {
      k.box(wall, 3.2, 15, 3.2, s * 5.6, 7.5, -1, { fade: 0.2, r: 0.05 }); k.box(trim, 3.7, 0.35, 3.7, s * 5.6, 15, -1);
      k.box(wall, 2.6, 3.4, 2.6, s * 5.6, 16.8, -1); k.box('#5a2c33', 1.2, 2.2, 2.7, s * 5.6, 16.7, -1); k.box(trim, 3, 0.3, 3, s * 5.6, 18.6, -1);
      k.add(new THREE.SphereGeometry(1.45, 12, 6, 0, 6.3, 0, 1.57), dome, s * 5.6, 18.7, -1, { smooth: true }); k.box(trim, 0.12, 1.4, 0.12, s * 5.6, 20.7, -1); k.box(trim, 0.7, 0.12, 0.12, s * 5.6, 20.9, -1);
    }
    k.cyl(trim, 3.2, 3.2, 1.4, 0, 11.6, -9, { n: 14 }); k.add(new THREE.SphereGeometry(3.3, 16, 8, 0, 6.3, 0, 1.57), dome, 0, 12.3, -9, { smooth: true });
  });
}

/** Hoofdpodium met truss, zonneachterwand, speakers en lichtbundels. */
export function buildStage(theme) {
  const g = new THREE.Group(); g.position.set(0, 0, -21.6);
  g.add(model((k) => {
    k.box('#5c2f3a', 15, 1.2, 7, 0, 0.6, 0, { r: 0.04 });
    for (let i = 0; i < 30; i++) k.box(i % 2 ? '#a9643a' : '#b87243', 0.5, 0.06, 7.1, -7.25 + i * 0.5, 1.22, 0, { r: 0.01 });
    for (let i = 0; i < 20; i++) k.box(theme.flags[i % theme.flags.length], 0.75, 0.75, 0.06, -7.12 + i * 0.75, 0.72, 3.52, { r: 0, rot: [0, 0, Math.PI / 4], scale: 0.66 });
    for (let i = 0; i < 26; i++) k.sphere('#ffd58a', 0.055, -7.3 + i * 0.584, 1.14, 3.58, { glow: 2.4, n: 6, n2: 4 });
    for (let s = 0; s < 3; s++) k.box('#7a4234', 2, 0.3, 0.5, 5.6, 0.95 - s * 0.32, 3.75 + s * 0.42, { r: 0.02 });
    // truss
    for (const x of [-7.3, 7.3]) for (const z of [-3, 3.1]) truss(k, x, 1.2, z, 6.4, 0);
    k.at(0, 7.6, 3.1, [0, 0, 0], () => trussH(k, 15)); k.at(0, 7.6, -3, [0, 0, 0], () => trussH(k, 15));
    for (const x of [-7.3, 7.3]) k.at(x, 7.6, 0, [0, Math.PI / 2, 0], () => trussH(k, 6.4));
    // dak
    for (let i = 0; i < 16; i++) k.box(i % 2 ? '#fff0d6' : theme.accent, 1, 0.09, 7.6, -7.5 + i, 8.15, 0, { r: 0, rot: [0.1, 0, 0] });
    for (let i = 0; i < 16; i++) k.cyl(i % 2 ? '#fff0d6' : theme.accent, 0.5, 0.5, 0.06, -7.5 + i, 8.05 - 0.4, 3.85, { n: 14, rot: [Math.PI / 2, 0, 0] });
    // speakers
    for (const s of [-1, 1]) for (let j = 0; j < 4; j++) {
      k.box('#241a28', 1.35, 0.72, 1, s * 8.9, 0.4 + j * 0.76, 2.4, { r: 0.05 });
      for (const o of [-0.32, 0.32]) k.cyl('#4b3b50', 0.24, 0.24, 0.06, s * 8.9 + o, 0.4 + j * 0.76, 2.92, { rot: [Math.PI / 2, 0, 0], n: 14 });
    }
    // spots
    for (let i = 0; i < 6; i++) { k.cyl('#241a28', 0.2, 0.26, 0.42, -6 + i * 2.4, 7.15, 3.2, { rot: [-0.7, 0, 0] }); k.sphere(['#ff6b5a', '#ffd27a', '#54e0cf'][i % 3], 0.17, -6 + i * 2.4, 7.0, 3.36, { glow: 3 }); }
    // microfoons en trommel
    for (const x of [-3.2, -1, 1.2]) { k.cyl('#2d2530', 0.02, 0.02, 1.45, x, 1.95, 1.7, { n: 6 }); k.sphere('#8d8794', 0.065, x, 2.7, 1.7, { mat: 'metal' }); k.cyl('#2d2530', 0.2, 0.22, 0.04, x, 1.27, 1.7); }
    k.cyl(theme.accent, 0.42, 0.36, 0.72, 3.9, 1.95, 0.7, { n: 16 }); k.cyl('#fff0d6', 0.43, 0.43, 0.05, 3.9, 2.33, 0.7, { n: 16 });
    k.cyl('#0f8c80', 0.32, 0.27, 0.6, 4.75, 1.9, 1, { n: 16 }); k.cyl('#fff0d6', 0.33, 0.33, 0.05, 4.75, 2.22, 1, { n: 16 });
  }));
  const back = canvasTexture(1024, 420, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3a1545'); gr.addColorStop(0.65, '#c33a3f'); gr.addColorStop(1, '#f59a3a'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.save(); c.translate(w / 2, h * 0.62);
    for (let i = 0; i < 28; i++) { c.rotate((Math.PI * 2) / 28); c.fillStyle = i % 2 ? '#ffd56e' : '#f2742e'; c.beginPath(); c.moveTo(-15, -120); c.lineTo(15, -120); c.lineTo(0, i % 2 ? -230 : -185); c.fill(); }
    c.fillStyle = '#ffcf5a'; c.beginPath(); c.arc(0, 0, 118, 0, 7); c.fill(); c.strokeStyle = '#c33a3f'; c.lineWidth = 7; c.beginPath(); c.arc(0, 0, 98, 0, 7); c.stroke();
    c.fillStyle = '#7b2438'; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 36, -16, 12, 0, 7); c.fill(); } c.lineWidth = 9; c.strokeStyle = '#7b2438'; c.beginPath(); c.arc(0, 8, 44, 0.35, Math.PI - 0.35); c.stroke(); c.restore();
    c.textAlign = 'center'; c.font = '92px "Lilita One"'; c.lineWidth = 16; c.strokeStyle = '#3a1545'; c.lineJoin = 'round'; c.strokeText(theme.stageText, w / 2, 98); c.fillStyle = '#fff3dc'; c.fillText(theme.stageText, w / 2, 98);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { c.fillStyle = '#1f6b54'; const x = w / 2 + s * (300 + i * 85), hh = 170 - i * 26; c.beginPath(); c.roundRect(x - 17, h - hh, 34, hh, 17); c.roundRect(x - 48, h - hh + 48, 22, 58, 11); c.roundRect(x - 48, h - hh + 86, 48, 20, 10); c.roundRect(x + 26, h - hh + 30, 22, 58, 11); c.roundRect(x, h - hh + 68, 48, 20, 10); c.fill(); }
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(14.2, 5.9), new THREE.MeshBasicMaterial({ map: back }));
  screen.position.set(0, 4.25, -2.75); g.add(screen);
  // lichtbundels
  const beams = [];
  const beamGeo = new THREE.CylinderGeometry(0.12, 1.5, 13, 20, 1, true); beamGeo.translate(0, -6.5, 0);
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(beamGeo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(['#ff5a4a', '#ffc35e', '#3fd6c4'][i % 3]) } },
      vertexShader: 'varying float vY; varying vec3 vN, vV; void main(){ vY = -position.y/13.; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
      fragmentShader: 'uniform vec3 c; varying float vY; varying vec3 vN, vV; void main(){ float e = pow(abs(dot(normalize(vN),normalize(vV))),1.6); gl_FragColor = vec4(c, e*pow(1.-vY,1.7)*.26); }',
    }));
    m.position.set(-6 + i * 2.4, 7, 3.4); g.add(m); beams.push(m);
  }
  g.userData.update = (t) => beams.forEach((b, i) => { b.rotation.set(-0.85 + Math.sin(t * 0.7 + i) * 0.28, 0, Math.sin(t * 0.55 + i * 1.7) * 0.6); });
  return g;
}
function truss(k, x, y, z, h) {
  for (const [a, b] of [[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]]) k.cyl('#a9a3b5', 0.03, 0.03, h, x + a, y + h / 2, z + b, { n: 6, mat: 'metal' });
  for (let i = 0; i < h / 0.45 - 1; i++) for (const s of [-1, 1]) k.cyl('#8f889c', 0.014, 0.014, 0.53, x, y + 0.25 + i * 0.45, z + 0.16 * s, { n: 4, mat: 'metal', rot: [0, 0, (i % 2 ? 1 : -1) * 0.62] });
}
function trussH(k, w) {
  for (const [a, b] of [[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]]) k.cyl('#a9a3b5', 0.03, 0.03, w, 0, a, b, { n: 6, mat: 'metal', rot: [0, 0, Math.PI / 2] });
  for (let i = 0; i < w / 0.45 - 1; i++) k.cyl('#8f889c', 0.014, 0.014, 0.53, -w / 2 + 0.25 + i * 0.45, 0, 0.16, { n: 4, mat: 'metal', rot: [0, 0, (i % 2 ? 1 : -1) * 0.95] });
}

/** Marktkraam met luifel en uitgestalde waar. */
export function buildStall(theme, i) {
  const rng = makeRng(100 + i), c = theme.flags[i % theme.flags.length];
  return model((k) => {
    for (const x of [-1.4, 1.4]) for (const z of [-0.75, 0.85]) k.cyl('#8a5535', 0.05, 0.06, z > 0 ? 2.25 : 2.75, x, z > 0 ? 1.12 : 1.37, z, { n: 7 });
    k.box('#a9683f', 3, 0.1, 1.1, 0, 0.95, 0.25); k.box('#c98a55', 2.9, 0.8, 0.07, 0, 0.5, 0.76);
    for (let j = 0; j < 9; j++) k.box(theme.flags[(i + j) % theme.flags.length], 0.3, 0.3, 0.04, -1.2 + j * 0.3, 0.52, 0.8, { rot: [0, 0, 0.785], r: 0, scale: 0.65 });
    for (let j = 0; j < 12; j++) { const col = j % 2 ? '#fff0d6' : c; k.box(col, 0.27, 0.04, 2.15, -1.485 + j * 0.27, 2.52, 0.12, { r: 0, rot: [0.27, 0, 0] }); k.cyl(col, 0.135, 0.135, 0.035, -1.485 + j * 0.27, 2.2, 1.17, { n: 10, rot: [Math.PI / 2, 0, 0] }); }
    k.box('#6e3f2c', 2.8, 1.5, 0.05, 0, 1.6, -0.76);
    const kind = i % 4;
    if (kind === 0) for (let j = 0; j < 10; j++) pot(k, rng, -1.2 + (j % 5) * 0.6, 1, 0.05 + Math.floor(j / 5) * 0.45);
    if (kind === 1) for (let b = 0; b < 4; b++) { k.box('#8d5a35', 0.62, 0.16, 0.8, -1.05 + b * 0.7, 1.08, 0.25, { rot: [0.12, 0, 0] }); for (let j = 0; j < 16; j++) k.rock(['#e2573a', '#f5a623', '#7fb242', '#c3334d'][b], 0.085, -1.27 + b * 0.7 + (j % 4) * 0.145, 1.2, -0.02 + Math.floor(j / 4) * 0.17, { detail: 1 }); }
    if (kind === 2) for (let j = 0; j < 9; j++) { k.box(theme.flags[j % 6], 0.42, 0.09, 0.5, -1.15 + (j % 3) * 1.1, 1.05 + Math.floor(j / 3) * 0.09, 0.3); k.box('#fff0d6', 0.43, 0.02, 0.06, -1.15 + (j % 3) * 1.1, 1.05 + Math.floor(j / 3) * 0.09 + 0.045, 0.42); }
    if (kind === 3) for (let j = 0; j < 6; j++) sombrero(k, theme.flags[j % 6], -1.05 + (j % 3) * 1.05, 1.02, 0.05 + Math.floor(j / 3) * 0.55, 0.62);
    for (let j = 0; j < 5; j++) k.sphere('#ffcf7d', 0.05, -1.2 + j * 0.6, 2.13, 1.05, { glow: 2.6, n: 6, n2: 4 });
  });
}
function pot(k, rng, x, y, z) {
  const c = rng.pick(['#c9552f', '#0f8c80', '#2f6fc4', '#f5a623', '#d8432f']);
  k.sphere(c, 0.14, x, y + 0.12, z, { scale: [1, 0.95, 1], mat: 'gloss' }); k.cyl(c, 0.1, 0.07, 0.12, x, y + 0.27, z, { mat: 'gloss' }); k.torus('#fff0d6', 0.137, 0.013, x, y + 0.13, z, { rot: [Math.PI / 2, 0, 0], n: 4 });
}
export function sombrero(k, c, x, y, z, s = 1) {
  k.at(x, y, z, [0, 0, 0], () => { k.cyl('#d9a04c', 0.42, 0.38, 0.03, 0, 0.02, 0, { n: 18 }); k.torus(c, 0.41, 0.03, 0, 0.045, 0, { rot: [Math.PI / 2, 0, 0], n2: 20 }); k.cyl('#d9a04c', 0.09, 0.19, 0.24, 0, 0.14, 0, { n: 12 }); k.cyl(c, 0.186, 0.195, 0.05, 0, 0.06, 0, { n: 12 }); }, s);
}

/** Cactussen, agaves, palmen, picknicktafels, vaten en de toegangspoort. Geeft ook botscirkels terug. */
export function buildProps(theme) {
  const rng = makeRng(12), solids = [];
  const group = model((k) => {
    const saguaro = (x, z, s) => k.at(x, 0, z, [0, rng() * 6, 0], () => {
      const c = '#3f8455', d = '#336f49';
      k.cyl(c, 0.2, 0.24, 2.6, 0, 1.3, 0, { n: 9, smooth: false }); k.sphere(c, 0.2, 0, 2.6, 0, { n: 9, smooth: false });
      for (const [sx, y, h] of [[-1, 1.15, 0.95], [1, 1.5, 0.7]]) { k.cyl(d, 0.12, 0.12, 0.5, sx * 0.36, y, 0, { n: 8, rot: [0, 0, Math.PI / 2] }); k.sphere(d, 0.13, sx * 0.6, y, 0, { n: 8 }); k.cyl(c, 0.12, 0.13, h, sx * 0.6, y + h / 2, 0, { n: 8, smooth: false }); k.sphere(c, 0.12, sx * 0.6, y + h, 0, { n: 8 }); }
      k.rock('#f2618f', 0.1, 0.05, 2.8, 0.05); k.rock('#f2618f', 0.07, 0.6, 2.25, 0);
    }, s);
    const agave = (x, z, s, potted) => k.at(x, potted ? 0.62 : 0, z, [0, rng() * 6, 0], () => {
      for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + ring * 0.4, tilt = 1.05 - ring * 0.36; k.at(0, 0.05, 0, [0, a, 0], () => k.add(new THREE.ConeGeometry(0.085, 0.8, 4), ring % 2 ? '#4f9a86' : '#5fae92', 0, Math.cos(tilt) * 0.4, Math.sin(tilt) * 0.4, { rot: [tilt, 0, 0], scale: [1.2, 1, 0.45] })); }
    }, s);
    const planter = (x, z) => { k.cyl('#c9552f', 0.46, 0.34, 0.62, x, 0.31, z, { n: 14, fade: 0.25 }); k.torus('#fff0d6', 0.42, 0.03, x, 0.42, z, { rot: [Math.PI / 2, 0, 0] }); k.torus('#e0703f', 0.46, 0.05, x, 0.61, z, { rot: [Math.PI / 2, 0, 0] }); k.cyl('#4a2a22', 0.42, 0.42, 0.03, x, 0.6, z); solids.push([x, z, 0.52]); };
    const bougain = (x, z) => { planter(x, z); for (let i = 0; i < 22; i++) { const a = rng() * 6.3, r = rng() * 0.5; k.rock(rng() < 0.3 ? '#3f8f4a' : rng.pick(['#e23a78', '#f2618f', '#c92a6b']), rng.range(0.12, 0.2), x + Math.cos(a) * r, 0.75 + rng() * 0.75, z + Math.sin(a) * r); } };
    const palm = (x, z, h) => {
      for (let i = 0; i < 9; i++) k.cyl(i % 2 ? '#8f6240' : '#7d5335', 0.15 - i * 0.006, 0.19 - i * 0.006, h / 9 + 0.05, x + (i / 9) ** 2 * 0.8, (i + 0.5) * (h / 9), z, { n: 8, smooth: false, rot: [0, 0, -i * 0.02] });
      for (let i = 0; i < 10; i++) k.at(x + 0.8, h, z, [0, (i / 10) * 6.283, 0], () => { for (let j = 0; j < 5; j++) k.box(i % 2 ? '#3f8f4a' : '#57a34a', 0.52 - j * 0.085, 0.05, 0.6, 0, 0.2 - j * j * 0.105 + j * 0.06, 0.3 + j * 0.48, { r: 0, rot: [0.02 + j * 0.24, 0, 0] }); });
      for (let i = 0; i < 4; i++) k.sphere('#6b4226', 0.13, x + 0.8 + Math.cos(i * 1.6) * 0.2, h - 0.12, z + Math.sin(i * 1.6) * 0.2, { n: 7 });
      solids.push([x, z, 0.3]);
    };
    const table = (x, z, yaw) => {
      k.at(x, 0, z, [0, yaw, 0], () => {
        k.box('#b87243', 1.9, 0.08, 0.85, 0, 0.76, 0); for (const s of [-1, 1]) { k.box('#a9643a', 1.9, 0.07, 0.3, 0, 0.45, s * 0.75); for (const q of [-1, 1]) k.box('#7d4a30', 0.08, 0.98, 0.1, s * 0.7 + q * 0.03, 0.38, 0, { rot: [q * 0.72, 0, 0] }); k.box('#7d4a30', 0.09, 0.07, 1.7, s * 0.7, 0.41, 0); }
        k.box(theme.accent, 0.5, 0.012, 0.87, 0, 0.807, 0, { r: 0 }); for (let i = 0; i < 4; i++) k.box(theme.flags[i + 1], 0.06, 0.014, 0.87, -0.18 + i * 0.12, 0.808, 0, { r: 0 });
        k.cyl('#0f8c80', 0.05, 0.04, 0.14, 0.5, 0.87, 0.1, { mat: 'gloss' }); k.cyl('#f3e6cf', 0.14, 0.1, 0.03, -0.5, 0.82, -0.1); k.rock('#e2a13c', 0.06, -0.48, 0.86, -0.1); k.cyl('#fff0d6', 0.04, 0.04, 0.1, 0, 0.86, 0); k.sphere('#ffb347', 0.03, 0, 0.94, 0, { glow: 3, n: 6, n2: 4 });
      });
      solids.push([x, z, 1.05]);
    };
    const barrel = (x, z) => { k.cyl('#94593a', 0.27, 0.27, 0.8, x, 0.42, z, { n: 14 }); k.cyl('#a9683f', 0.31, 0.31, 0.3, x, 0.42, z, { n: 14 }); for (const y of [0.18, 0.66]) k.torus('#3a3038', 0.28, 0.02, x, y, z, { rot: [Math.PI / 2, 0, 0], n: 4 }); solids.push([x, z, 0.36]); };
    for (const [x, z, s] of [[-21.5, 13, 1.3], [21, 14.5, 1.15], [-20.5, -16, 1.4], [20.5, -15.5, 1.25], [25, 3, 1.6], [-25.5, -3, 1.5], [-15, 21.5, 1.2], [14.5, 22, 1.35]]) { saguaro(x, z, s); solids.push([x, z, 0.5]); }
    for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283 + 0.2; if (Math.abs(a - 1.57) > 0.25) agave(Math.cos(a) * 24.6, Math.sin(a) * 24.6, rng.range(0.8, 1.5)); }
    for (const [x, z] of [[-3.2, 20.4], [3.2, 20.4], [-10.6, -19.3], [10.6, -19.3], [-16.7, 9.8], [16.7, 9.8], [-16.8, -11], [16.8, -11]]) bougain(x, z);
    for (const [x, z] of [[-13.5, 13.9], [13.7, 13.6]]) { planter(x, z); agave(x, z, 0.75, true); }
    for (const [x, z, h] of [[-19, 18, 6.6], [19, 18.5, 7.3], [-24, 8, 7], [24.5, -9, 6.8], [-23.5, -11.5, 7.5], [24, 10, 6.4]]) palm(x, z, h);
    for (const [x, z, y] of [[-4.6, 9.7, 0.3], [4.8, 9.9, -0.25], [-9.6, 11.3, 0.9], [9.8, 11.2, -0.8]]) table(x, z, y);
    for (const [x, z] of [[-11.4, -12], [-11.9, -12.6], [11.6, -12.2], [17.6, 3.2]]) barrel(x, z);
    // poort
    for (const s of [-1, 1]) { k.box('#e0693b', 0.9, 4.6, 0.9, s * 2.75, 2.3, 21.8, { fade: 0.25 }); k.box('#fff0d6', 1.1, 0.25, 1.1, s * 2.75, 4.65, 21.8); k.sphere('#0f8c80', 0.35, s * 2.75, 5, 21.8); for (let j = 0; j < 3; j++) k.box(['#0f8c80', '#f5a623', '#e2578c'][j], 0.42, 0.42, 0.95, s * 2.75, 1.4 + j * 1, 21.8, { rot: [0, 0, 0.785], r: 0.02 }); solids.push([s * 2.75, 21.8, 0.7]); }
    k.torus('#e0693b', 2.75, 0.24, 0, 4.7, 21.8, { arc: Math.PI, n2: 24, n: 8 });
    for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI; k.sphere('#ffd58a', 0.08, Math.cos(a) * 2.75, 4.7 + Math.sin(a) * 2.75, 21.5, { glow: 2.6, n: 6, n2: 4 }); }
    // grasplukken en stenen buiten het plein
    for (let i = 0; i < 130; i++) { const a = rng() * 6.283, r = rng.range(24, 29.5), x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(x) < 3 && z > 0) continue; if (i % 4) for (let j = 0; j < 3; j++) k.add(new THREE.ConeGeometry(0.05, rng.range(0.25, 0.5), 4), rng.pick(['#a3a04c', '#8fa04a', '#c0a850']), x + rng.range(-0.15, 0.15), 0.15, z + rng.range(-0.15, 0.15), { rot: [rng.range(-0.3, 0.3), 0, rng.range(-0.3, 0.3)] }); else k.rock(rng.pick(['#b98a68', '#a3755a']), rng.range(0.12, 0.4), x, 0.05, z); }
  });
  const sign = canvasTexture(1024, 200, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.fillStyle = '#5a1f35'; c.beginPath(); c.roundRect(6, 16, w - 12, h - 32, 40); c.fill(); c.strokeStyle = '#f5a623'; c.lineWidth = 9; c.beginPath(); c.roundRect(20, 30, w - 40, h - 60, 30); c.stroke();
    c.fillStyle = '#fff3dc'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '92px "Lilita One"'; c.fillText(theme.gateText, w / 2, h / 2 + 4, w - 90);
  });
  for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.9), new THREE.MeshStandardMaterial({ map: sign, transparent: true, roughness: 0.7 })); m.position.set(0, 4.75, 21.8 + s * 0.05); if (s < 0) m.rotation.y = Math.PI; group.add(m); }
  return { group, solids };
}

/** Reuzenrad achter de huizen; draait langzaam. */
export function buildWheel(theme) {
  const g = new THREE.Group(); g.position.set(35, 0, -34); g.rotation.y = -0.75;
  g.add(model((k) => { for (const z of [-1.2, 1.2]) for (const s of [-1, 1]) k.cyl('#8d2f45', 0.28, 0.4, 17, s * 3.4, 7.7, z, { rot: [0, 0, s * 0.42], n: 8 }); k.cyl('#f5a623', 0.7, 0.7, 3.4, 0, 15, 0, { rot: [Math.PI / 2, 0, 0], n: 14 }); }));
  const N = 14, R = 11;
  const wheel = model((k) => { for (const z of [-0.8, 0.8]) { k.torus('#f3e6cf', R, 0.13, 0, 0, z, { n2: 48 }); k.torus('#d8432f', R * 0.62, 0.09, 0, 0, z, { n2: 40 }); for (let i = 0; i < N; i++) { const a = (i / N) * 6.283; k.cyl('#e8c9a0', 0.07, 0.07, R, Math.cos(a) * R / 2, Math.sin(a) * R / 2, z, { rot: [0, 0, a + Math.PI / 2], n: 5 }); } } for (let i = 0; i < 56; i++) { const a = (i / 56) * 6.283; k.sphere(['#ffd27a', '#ff8a6a', '#6be3d2'][i % 3], 0.16, Math.cos(a) * R, Math.sin(a) * R, 0.95, { glow: 2.6, n: 6, n2: 4 }); } });
  wheel.position.y = 15; g.add(wheel);
  const cabins = [];
  for (let i = 0; i < N; i++) { const c = model((k) => { const col = theme.flags[i % theme.flags.length]; k.box(col, 1.5, 0.75, 1.3, 0, -1.25, 0); k.cyl(col, 0.2, 1, 0.45, 0, -0.1, 0, { n: 10 }); for (const s of [-0.65, 0.65]) k.cyl('#f3e6cf', 0.03, 0.03, 0.9, s, -0.6, 0, { n: 5 }); }); g.add(c); cabins.push(c); }
  g.userData.update = (t) => { wheel.rotation.z = t * 0.07; cabins.forEach((c, i) => { const a = (i / N) * 6.283 + t * 0.07; c.position.set(Math.cos(a) * R, 15 + Math.sin(a) * R, 0); }); };
  return g;
}

/** Lichtslingers en papel-picado-vlaggetjes tussen palen, in de wind. */
export function buildGarlands(theme) {
  const group = new THREE.Group(), rng = makeRng(5);
  const poles = [[-11.2, -11.2], [11.2, -11.2], [-11.2, 6.2], [11.2, 6.2], [-6.2, 14.5], [6.2, 14.5]], H = 6.4;
  group.add(model((k) => { for (const [x, z] of poles) { k.cyl('#7d4a30', 0.07, 0.1, H, x, H / 2, z, { n: 8 }); k.sphere('#f5a623', 0.13, x, H + 0.05, z); for (let i = 0; i < 9; i++) k.cyl(theme.flags[i % 6], 0.105, 0.11, 0.12, x, 0.5 + i * 0.12, z, { n: 8 }); k.cyl('#5a3428', 0.28, 0.33, 0.25, x, 0.12, z); } }));
  const wire = [], bulbs = [], flags = [];
  const span = (a, b, sag, kind, dy = 0) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B), at = (u) => new THREE.Vector3().lerpVectors(A, B, u).setY(A.y + (B.y - A.y) * u + dy - sag * 4 * u * (1 - u));
    for (let i = 0; i < 24; i++) wire.push(at(i / 24), at((i + 1) / 24));
    const n = Math.floor(len / (kind === 'bulb' ? 0.62 : 0.56));
    for (let i = 1; i < n; i++) { const p = at(i / n); if (kind === 'bulb') bulbs.push(p); else flags.push({ p, yaw: -Math.atan2(B.z - A.z, B.x - A.x), c: theme.flags[(i + flags.length) % theme.flags.length] }); }
  };
  const P = (i) => [poles[i][0], H, poles[i][1]];
  span(P(0), P(1), 1.1, 'flag'); span(P(2), P(3), 1.1, 'flag'); span(P(0), P(3), 1.5, 'flag'); span(P(1), P(2), 1.5, 'flag');
  span(P(4), P(5), 0.9, 'flag'); span(P(2), P(4), 0.6, 'flag'); span(P(3), P(5), 0.6, 'flag');
  span(P(0), P(2), 0.9, 'bulb'); span(P(1), P(3), 0.9, 'bulb'); span(P(4), P(3), 0.9, 'bulb', 0.05); span(P(5), P(2), 0.9, 'bulb', 0.05);
  span(P(0), [-7.3, 7.7, -18.5], 0.7, 'bulb'); span(P(1), [7.3, 7.7, -18.5], 0.7, 'bulb'); span([-11.2, H, -2.5], [11.2, H, -2.5], 1.35, 'bulb', 0.3);
  span(P(4), [-2.75, 5.2, 21.8], 0.5, 'bulb'); span(P(5), [2.75, 5.2, 21.8], 0.5, 'bulb');
  group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wire), new THREE.LineBasicMaterial({ color: 0x3a2430 })));
  const d = new THREE.Object3D(), col = new THREE.Color();
  const bm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.062, 8, 6), new THREE.MeshBasicMaterial(), bulbs.length);
  bulbs.forEach((p, i) => { d.position.copy(p).y -= 0.07; d.updateMatrix(); bm.setMatrixAt(i, d.matrix); bm.setColorAt(i, col.set(rng() < 0.75 ? '#ffc46b' : '#ff9a5a').multiplyScalar(3)); });
  // papel picado: dun papier met uitgeknipte figuren
  const paper = canvasTexture(256, 256, (c, w, h) => {
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(w, h * 0.8); for (let i = 7; i >= 0; i--) c.arc((i + 0.5) * w / 8, h * 0.8, w / 16, 0, Math.PI); c.fill();
    c.globalCompositeOperation = 'destination-out';
    const dot = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }, leaf = (x, y, l, b, a) => { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.ellipse(0, -l / 2, b, l / 2, 0, 0, 7); c.fill(); c.restore(); };
    for (let i = 0; i < 8; i++) leaf(w / 2 + Math.cos(i * 0.785) * 18, h * 0.42 + Math.sin(i * 0.785) * 18, 40, 10, i * 0.785 + 1.57); dot(w / 2, h * 0.42, 9);
    for (const s of [0, 1]) for (let i = 0; i < 5; i++) dot(s ? w - 18 : 18, 34 + i * 36, 8);
    for (let i = 0; i < 8; i++) dot((i + 0.5) * w / 8, h * 0.79, 7); for (let i = 0; i < 6; i++) leaf(44 + i * 34, 34, 18, 6, 0.5 * (i % 2 ? 1 : -1));
    for (const s of [-1, 1]) { leaf(w / 2 + s * 74, h * 0.68, 34, 9, s * 0.6); leaf(w / 2 + s * 74, h * 0.3, 26, 8, -s * 0.6); }
  });
  const geo = new THREE.PlaneGeometry(0.5, 0.5, 4, 4); geo.translate(0, -0.25, 0);
  const uTime = { value: 0 }, wind = 'uniform float uTime;', move = `#include <begin_vertex>
    { float s = uTime*2.1 + instanceMatrix[3].x*.9 + instanceMatrix[3].z*.7; float k = -transformed.y*2.; transformed.z += (sin(s)*.13 + sin(s*2.3 + position.x*5.)*.05)*k; }`;
  const patch = (s) => { s.uniforms.uTime = uTime; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${wind}`).replace('#include <begin_vertex>', move); };
  const fmat = new THREE.MeshStandardMaterial({ map: paper, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9, emissiveMap: paper, emissive: 0xffffff, emissiveIntensity: 0.1 }); fmat.onBeforeCompile = patch;
  const fm = new THREE.InstancedMesh(geo, fmat, flags.length); fm.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: paper, alphaTest: 0.5 }); fm.customDepthMaterial.onBeforeCompile = patch;
  flags.forEach((f, i) => { d.position.copy(f.p); d.rotation.set(0, f.yaw, 0); d.updateMatrix(); fm.setMatrixAt(i, d.matrix); fm.setColorAt(i, col.set(f.c)); });
  fm.castShadow = true; fm.frustumCulled = bm.frustumCulled = false;
  group.add(bm, fm);
  group.userData.update = (t) => { uTime.value = t; };
  // piñata's
  for (const [x, z] of [[-11.2, -2.5], [11.2, -2.5]]) group.add(model((k) => { k.cyl('#7d4a30', 0.07, 0.1, H, x, H / 2, z, { n: 8 }); k.sphere('#f5a623', 0.13, x, H + 0.05, z); }));
  for (const [x, z, i] of [[-4.5, 6.2, 0], [4.5, 6.2, 1], [0, 14.5, 2]]) {
    const p = model((k) => { k.sphere(theme.flags[i], 0.3, 0, -1, 0, { n: 10 }); for (let j = 0; j < 7; j++) { const a = (j / 7) * 6.283; k.at(0, -1, 0, [0, 0, a], () => { k.add(new THREE.ConeGeometry(0.13, 0.42, 8), theme.flags[(i + j + 1) % 6], 0, 0.45, 0); k.cyl('#fff0d6', 0.1, 0.1, 0.04, 0, 0.4, 0, { n: 8 }); k.sphere(theme.flags[(j + 2) % 6], 0.05, 0, 0.68, 0, { n: 6 }); }); } k.cyl('#3a2430', 0.01, 0.01, 0.7, 0, -0.35, 0, { n: 4 }); });
    p.position.set(x, z > 10 ? 5.5 : 5.65, z); group.add(p); const old = group.userData.update; group.userData.update = (t) => { old(t); p.rotation.z = Math.sin(t * 1.2 + i * 2) * 0.1; p.rotation.y = Math.sin(t * 0.4 + i) * 0.6; };
  }
  return group;
}

/** Los instrument voor de muzikanten op het podium. */
export function guitar(big) {
  return model((k) => { const s = big ? 1.35 : 1; k.at(0, 0, 0, [0, 0, 1.15], () => { k.cyl('#c9772e', 0.17, 0.17, 0.1, 0, 0, 0, { rot: [Math.PI / 2, 0, 0], n: 14, mat: 'gloss' }); k.cyl('#c9772e', 0.13, 0.13, 0.1, 0, 0.2, 0, { rot: [Math.PI / 2, 0, 0], n: 14, mat: 'gloss' }); k.cyl('#3a1a14', 0.05, 0.05, 0.105, 0, 0.1, 0, { rot: [Math.PI / 2, 0, 0] }); k.box('#5a2c1c', 0.05, 0.55, 0.04, 0, 0.55, 0.03); k.box('#3a1a14', 0.08, 0.14, 0.04, 0, 0.86, 0.03); }, s); });
}
export function trumpet() {
  return model((k) => { k.cyl('#f0b43c', 0.015, 0.015, 0.45, 0, 0, 0.2, { rot: [Math.PI / 2, 0, 0], n: 6, mat: 'metal' }); k.cyl('#f0b43c', 0.09, 0.015, 0.16, 0, 0, 0.5, { rot: [Math.PI / 2, 0, 0], n: 12, mat: 'metal' }); k.box('#f0b43c', 0.03, 0.12, 0.12, 0, 0, 0.18, { mat: 'metal' }); });
}
export { Kit };
