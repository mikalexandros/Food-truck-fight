import * as THREE from 'three';
import { model, canvasTexture } from '../core/kit.js';
import { FLOOR, COUNTER } from '@shared/layout.js';
import { euro } from '@shared/config.js';

export const TEAM = {
  red: { main: '#d8432f', dark: '#9c2a1c', light: '#ff8a5c', name: 'El Rojo' },
  blue: { main: '#2f6fd0', dark: '#1c4590', light: '#6cb2ff', name: 'La Azul' },
};
const CREAM = '#fff0d6', STEEL = '#c3c8d0', DARK = '#2d2530';

/** Maten van het interieur in truck-coördinaten; gedeeld door model en interactie. */
export const DIM = {
  fridge: { x: -2.35, w: 1.1, z: -1.02, y0: FLOOR + 0.12, step: 0.355, cell: 0.33 },
  board: { x: -1.22, z: -1.03 },
  grill: { x: -0.05, z: -1.03, xs: [-0.42, -0.05, 0.32], zs: [-1.19, -0.9], y: COUNTER + 0.045 },
  trash: { x: 0.95, z: -1.02 },
  packs: { xs: [1.36, 1.6, 1.84], y: FLOOR + 0.93, z: -1.08 },
  tablet: { x: 1.93, y: 1.82, z: -0.3 },
  lever: { x: 1.76, y: 1.92, z: 1.34 },
  till: { x: 1.38, z: 1.1 },
  plates: { xs: [0.86, 0.6], z: 1.06 },
  bins: { x0: 0.3, dx: -0.29, zs: [0.93, 1.19] },
  spots: { xs: [-1.62, -1.92, -2.22], z: 1.06 },
  window: { x0: -2.4, x1: 1.68, y0: COUNTER + 0.03, y1: 2.32, z: 1.45 },
};
export const binPos = (i) => [DIM.bins.x0 + DIM.bins.dx * (i % 6), DIM.bins.zs[i < 6 ? 0 : 1]];

/** Complete foodtruck: carrosserie, interieur en beweegbare delen (luik, koelkastdeur, kassalade). */
export function buildTruck(side) {
  const T = TEAM[side], g = new THREE.Group(), W = DIM.window;
  g.add(model((k) => { shell(k, T, W); cab(k, T); chassis(k, T); roof(k, T); }));
  g.add(model((k) => interior(k, T)));

  // decor op de zijkant
  const art = new THREE.MeshStandardMaterial({ map: sideArt(T), roughness: 0.4 });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 0.62), art); front.position.set(-0.36, 0.82, 1.507); g.add(front);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(4.7, 1.5), new THREE.MeshStandardMaterial({ map: backArt(T), roughness: 0.4 })); back.position.set(-0.5, 1.6, -1.507); back.rotation.y = Math.PI; g.add(back);
  const signTex = canvasTexture(1024, 232, (c, w, h) => {
    c.fillStyle = DARK; c.beginPath(); c.roundRect(0, 0, w, h, 60); c.fill(); c.fillStyle = T.main; c.beginPath(); c.roundRect(14, 14, w - 28, h - 28, 48); c.fill(); c.strokeStyle = '#ffd27a'; c.lineWidth = 7; c.setLineDash([2, 20]); c.lineCap = 'round'; c.beginPath(); c.roundRect(32, 32, w - 64, h - 64, 34); c.stroke();
    c.fillStyle = CREAM; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '132px "Lilita One"'; c.fillText(T.name, w / 2, h / 2 + 7);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.566), new THREE.MeshStandardMaterial({ map: signTex, transparent: true, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.32, roughness: 0.5 })); sign.position.set(-0.4, 3.25, 1.2); g.add(sign);

  // luik, scharniert bovenaan het raam
  const hatch = new THREE.Group(); hatch.position.set((W.x0 + W.x1) / 2, W.y1 + 0.03, W.z + 0.04);
  const hw = W.x1 - W.x0 + 0.06, hh = W.y1 - W.y0 + 0.06;
  hatch.add(model((k) => {
    k.box(T.main, hw, hh, 0.05, 0, -hh / 2, 0.02, { mat: 'gloss', r: 0.015 });
    for (let i = 0; i < 15; i++) k.box(i % 2 ? CREAM : T.main, hw / 15, hh - 0.04, 0.012, -hw / 2 + (i + 0.5) * hw / 15, -hh / 2, 0.05, { r: 0 });
    k.box(CREAM, hw - 0.1, hh - 0.1, 0.01, 0, -hh / 2, -0.01, { r: 0 });
    for (let i = 0; i < 9; i++) k.sphere('#ffcf8a', 0.034, -hw / 2 + 0.3 + i * (hw - 0.6) / 8, -hh + 0.12, -0.03, { glow: 2.6, n: 7, n2: 5 });
    k.box('#7c4a30', hw - 0.5, 0.03, 0.03, 0, -hh + 0.12, -0.012);
    for (let i = 0; i < 15; i++) k.cyl(i % 2 ? CREAM : T.main, hw / 30, hw / 30, 0.02, -hw / 2 + (i + 0.5) * hw / 15, -hh, 0.03, { rot: [Math.PI / 2, 0, 0], n: 12 });
  })); g.add(hatch);
  // hendel
  const lever = new THREE.Group(); lever.position.set(DIM.lever.x, DIM.lever.y, DIM.lever.z);
  lever.add(model((k) => { k.box(STEEL, 0.03, 0.28, 0.03, 0, 0.12, -0.05, { mat: 'metal' }); k.sphere(T.main, 0.045, 0, 0.27, -0.05, { mat: 'gloss' }); })); g.add(lever);

  // koelkastdeur
  const F = DIM.fridge, door = new THREE.Group(); door.position.set(F.x - F.w / 2, FLOOR + 0.06, F.z + 0.35);
  door.add(model((k) => {
    const h = 1.94, w = F.w;
    k.box(CREAM, 0.07, h, 0.05, 0.035, h / 2, 0.02, { mat: 'gloss' }); k.box(CREAM, 0.07, h, 0.05, w - 0.035, h / 2, 0.02, { mat: 'gloss' }); k.box(CREAM, w, 0.07, 0.05, w / 2, 0.035, 0.02, { mat: 'gloss' }); k.box(CREAM, w, 0.12, 0.05, w / 2, h - 0.06, 0.02, { mat: 'gloss' });
    k.box('#dff3f6', w - 0.12, h - 0.17, 0.012, w / 2, h / 2 - 0.02, 0.02, { mat: 'glass', r: 0 }); k.box(STEEL, 0.028, 0.5, 0.05, w - 0.05, h / 2, 0.075, { mat: 'metal' });
  })); g.add(door);

  // kassa met lade
  const Ti = DIM.till, drawer = new THREE.Group(); drawer.position.set(Ti.x, COUNTER + 0.055, Ti.z);
  drawer.add(model((k) => {
    k.box('#4a3a50', 0.6, 0.016, 0.38, 0, -0.03, 0); for (const s of [-1, 1]) { k.box('#4a3a50', 0.016, 0.07, 0.38, s * 0.3, 0, 0); k.box('#4a3a50', 0.6, 0.07, 0.016, 0, 0, s * 0.19); }
    for (let i = 1; i < 4; i++) k.box('#5d4a63', 0.008, 0.05, 0.2, -0.3 + i * 0.15, -0.005, 0.085); k.box('#5d4a63', 0.59, 0.05, 0.008, 0, -0.005, -0.015); for (let i = 1; i < 3; i++) k.box('#5d4a63', 0.008, 0.05, 0.17, -0.3 + i * 0.2, -0.005, -0.1);
    k.box(T.main, 0.62, 0.09, 0.02, 0, 0, -0.2, { mat: 'gloss' }); k.box(STEEL, 0.16, 0.02, 0.03, 0, 0, -0.22, { mat: 'metal' });
  })); g.add(drawer);
  const till = new THREE.Group(); till.position.set(Ti.x, COUNTER, Ti.z + 0.05);
  till.add(model((k) => {
    k.box('#3a2c40', 0.64, 0.13, 0.42, 0, 0.065, 0, { r: 0.02 }); k.box(T.main, 0.6, 0.18, 0.22, 0, 0.2, 0.08, { mat: 'gloss', r: 0.03 });
    k.box('#3a2c40', 0.46, 0.2, 0.03, 0, 0.4, 0.115, { rot: [0.22, 0, 0], r: 0.015 }); for (let i = 0; i < 12; i++) k.box(i === 11 ? '#4fae4a' : CREAM, 0.05, 0.02, 0.035, -0.18 + (i % 4) * 0.065, 0.2 + Math.floor(i / 4) * 0.035, -0.04, { r: 0.005 }); k.box('#e8b03c', 0.1, 0.1, 0.02, 0.2, 0.22, -0.035, { r: 0.01 });
  })); g.add(till);
  const dispCanvas = document.createElement('canvas'); dispCanvas.width = 420; dispCanvas.height = 180;
  const dispTex = new THREE.CanvasTexture(dispCanvas); dispTex.colorSpace = THREE.SRGBColorSpace;
  const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.18), new THREE.MeshBasicMaterial({ map: dispTex })); disp.position.set(Ti.x, COUNTER + 0.4, Ti.z + 0.147); disp.rotation.set(-0.22, Math.PI, 0, 'YXZ'); g.add(disp);

  // tablet aan de wand
  const tabTex = canvasTexture(480, 320, (c, w, h) => { c.fillStyle = '#0f7c73'; c.fillRect(0, 0, w, h); c.fillStyle = CREAM; c.beginPath(); c.roundRect(22, 22, w - 44, 84, 20); c.fill(); c.fillStyle = '#2b1730'; c.font = '52px "Lilita One"'; c.textAlign = 'center'; c.fillText('Menukaart', w / 2, 82); ['#f5a623', '#d8432f', '#e2578c'].forEach((x, i) => { c.fillStyle = x; c.beginPath(); c.roundRect(24 + i * 148, 130, 134, 160, 20); c.fill(); c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(91 + i * 148, 210, 40, Math.PI, 0); c.fill(); }); });
  const D = DIM.tablet, tab = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.48), new THREE.MeshBasicMaterial({ map: tabTex, color: 0xd8d8d8 })); tab.position.set(D.x - 0.022, D.y, D.z); tab.rotation.y = -Math.PI / 2; g.add(tab);

  // menubord buiten
  const boardCanvas = document.createElement('canvas'); boardCanvas.width = 420; boardCanvas.height = 640;
  const boardTex = new THREE.CanvasTexture(boardCanvas); boardTex.colorSpace = THREE.SRGBColorSpace; boardTex.anisotropy = 8;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 1.34), new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.9 })); board.position.set(2.62, 0.95, 2.03).add(new THREE.Vector3(0, Math.sin(0.16), Math.cos(0.16)).multiplyScalar(0.024)).setZ(2.06); board.rotation.x = -0.16; g.add(board);
  g.add(model((k) => { k.at(2.62, 0.95, 2.0, [-0.16, 0, 0], () => k.box('#8a5535', 0.98, 1.46, 0.04, 0, 0, 0)); k.at(2.62, 0.72, 1.78, [0.2, 0, 0], () => k.box('#7a4630', 0.9, 1.5, 0.04, 0, 0, 0)); }));

  const light = new THREE.PointLight(0xffc98a, 4.6, 6.5, 1.5); light.position.set(-0.4, 2.42, 0.15); g.add(light);
  const out = new THREE.PointLight(0xffb060, 0, 7, 1.7); out.position.set(-0.4, 2.3, 2.9); g.add(out);

  const parts = { hatch, door, drawer, lever, out, fridgeK: 0, hatchK: 0, tillK: 0 };
  g.userData = {
    parts,
    drawMenu(player, country) { drawMenu(boardCanvas.getContext('2d'), T, player, country); boardTex.needsUpdate = true; },
    drawTill(t) { drawTill(dispCanvas.getContext('2d'), t); dispTex.needsUpdate = true; },
    /** Laat beweegbare delen soepel naar hun doelstand gaan. */
    animate(dt, { hatch: ho, fridge: fo, till: to }) {
      const k = (v, t, s) => v + (t - v) * Math.min(1, dt * s);
      parts.hatchK = k(parts.hatchK, ho ? 1 : 0, 4); parts.fridgeK = k(parts.fridgeK, fo ? 1 : 0, 7); parts.tillK = k(parts.tillK, to ? 1 : 0, 10);
      hatch.rotation.x = -parts.hatchK * 1.78; lever.rotation.x = 0.4 - parts.hatchK * 1.1; door.rotation.y = -parts.fridgeK * 1.75; drawer.position.z = Ti.z - parts.tillK * 0.4; out.intensity = parts.hatchK * 3.2;
    },
  };
  g.userData.drawTill(null);
  return g;
}

function shell(k, T, W) {
  const x0 = -3.05, x1 = 2.05, z = 1.45, lo = 0.38, hi = 2.72, cx = (x0 + x1) / 2, w = x1 - x0;
  const wall = (c, ww, hh, x, y, zz, d = 0.1) => k.box(c, ww, hh, d, x, y, zz, { mat: 'gloss', r: 0.02 });
  // voorkant rond het raam
  wall(T.main, w, W.y0 - lo, cx, (lo + W.y0) / 2, z); wall(CREAM, w, hi - W.y1, cx, (hi + W.y1) / 2, z);
  wall(CREAM, W.x0 - x0, W.y1 - W.y0, (x0 + W.x0) / 2, (W.y0 + W.y1) / 2, z); wall(CREAM, x1 - W.x1, W.y1 - W.y0, (x1 + W.x1) / 2, (W.y0 + W.y1) / 2, z);
  // achterkant, cabinewand en deurwand
  wall(T.main, w, W.y0 - lo, cx, (lo + W.y0) / 2, -z); wall(CREAM, w, hi - W.y0, cx, (hi + W.y0) / 2, -z);
  k.box(CREAM, 0.1, hi - lo, 2.9, x1, (hi + lo) / 2, 0, { r: 0.02 });
  for (const s of [-1, 1]) { k.box(CREAM, 0.1, hi - lo, 1.0, x0, (hi + lo) / 2, s * 0.95, { r: 0.02 }); k.box(T.dark, 0.13, 2.02, 0.07, x0, FLOOR + 1, s * 0.46); }
  k.box(CREAM, 0.1, hi - 2.38, 0.92, x0, (hi + 2.38) / 2, 0, { r: 0.01 }); k.box(T.dark, 0.13, 0.07, 0.98, x0, 2.38, 0);
  // sierlijsten
  for (const s of [-1, 1]) { k.box('#f5a623', w + 0.04, 0.05, 0.03, cx, W.y0 - 0.06, s * 1.515, { mat: 'gloss' }); k.box(T.dark, w + 0.04, 0.09, 0.03, cx, 0.44, s * 1.51, { mat: 'gloss' }); k.box(STEEL, w, 0.03, 0.03, cx, 2.6, s * 1.51, { mat: 'metal' }); }
  // raamkozijn en toonbank buiten
  k.box(STEEL, W.x1 - W.x0 + 0.1, 0.035, 0.46, (W.x0 + W.x1) / 2, W.y0 - 0.005, 1.63, { mat: 'counter', r: 0.012 });
  for (let i = 0; i < 5; i++) k.box(T.dark, 0.04, 0.2, 0.26, W.x0 + 0.2 + i * 0.92, W.y0 - 0.12, 1.6, { rot: [-0.3, 0, 0] });
  for (const x of [W.x0, W.x1]) k.box(T.dark, 0.06, W.y1 - W.y0, 0.13, x, (W.y0 + W.y1) / 2, z);
  // potjes op de rand
  for (const [x, c] of [[1.45, '#d8342f'], [1.35, '#3f8f3a']]) { k.cyl(c, 0.022, 0.026, 0.1, x, W.y0 + 0.065, 1.74, { mat: 'gloss', n: 9 }); k.cyl(CREAM, 0.008, 0.018, 0.035, x, W.y0 + 0.13, 1.74, { n: 8 }); }
  k.cyl('#c9552f', 0.05, 0.035, 0.08, -2.2, W.y0 + 0.055, 1.7, { n: 10 }); for (let i = 0; i < 6; i++) k.rock(i % 2 ? '#e2578c' : '#57a34a', 0.032, -2.2 + Math.cos(i) * 0.035, W.y0 + 0.13 + (i % 3) * 0.02, 1.7 + Math.sin(i) * 0.035);
}
function cab(k, T) {
  const prof = [[2.0, 0.38], [3.72, 0.38], [3.78, 0.95], [3.68, 1.3], [3.1, 1.42], [2.72, 2.35], [2.55, 2.5], [2.0, 2.5]];
  k.extrude(T.main, prof, 2.72, 0, 0, 0, { mat: 'gloss', bevel: 0.06 });
  k.at(2.93, 1.9, 0, [0, 0, 0.4], () => { k.box('#3b4a63', 0.05, 0.82, 2.3, 0.03, -0.02, 0, { mat: 'gloss', r: 0.02 }); k.box('#9fc3d8', 0.05, 0.7, 0.9, 0.036, 0, 0.5, { mat: 'gloss', r: 0.02 }); });
  for (const s of [-1, 1]) {
    k.extrude('#3b4a63', [[2.2, 1.45], [2.95, 1.45], [2.65, 2.2], [2.2, 2.2]], 0.03, 0, 0, s * 1.365, { mat: 'gloss', bevel: 0.008 });
    k.box(T.dark, 0.02, 1.7, 0.02, 2.15, 1.3, s * 1.37, { r: 0 }); k.box(STEEL, 0.16, 0.03, 0.04, 2.35, 1.25, s * 1.38, { mat: 'metal' });
    k.box(DARK, 0.09, 0.26, 0.17, 3.02, 1.6, s * 1.56); k.box(DARK, 0.03, 0.03, 0.22, 3.02, 1.55, s * 1.44);
    k.cyl(STEEL, 0.19, 0.19, 0.08, 3.76, 0.88, s * 0.92, { rot: [0, 0, Math.PI / 2], n: 18, mat: 'metal' }); k.cyl('#ffe6b0', 0.15, 0.15, 0.03, 3.81, 0.88, s * 0.92, { rot: [0, 0, Math.PI / 2], n: 18, glow: 1.7 });
    k.sphere('#ff9a3c', 0.05, 3.72, 1.15, s * 1.1, { glow: 1.5, n: 8 });
  }
  k.box(CREAM, 0.03, 0.09, 2.6, 3.765, 1.12, 0, { mat: 'gloss' });
  for (let i = 0; i < 5; i++) k.box(STEEL, 0.05, 0.035, 1.2, 3.79, 0.68 + i * 0.075, 0, { mat: 'metal' });
  k.box(STEEL, 0.16, 0.16, 2.8, 3.82, 0.42, 0, { mat: 'metal', r: 0.05 }); k.box(CREAM, 0.02, 0.12, 0.42, 3.91, 0.43, 0);
}
function chassis(k, T) {
  k.box(DARK, 6.4, 0.16, 2.4, 0.35, 0.28, 0);
  for (const x of [-1.85, 2.72]) for (const s of [-1, 1]) {
    k.cyl('#241c26', 0.4, 0.4, 0.26, x, 0.4, s * 1.36, { rot: [Math.PI / 2, 0, 0], n: 22 }); k.torus('#352a38', 0.34, 0.075, x, 0.4, s * 1.45, { n: 7, n2: 22 });
    k.cyl(CREAM, 0.23, 0.23, 0.05, x, 0.4, s * 1.49, { rot: [Math.PI / 2, 0, 0], n: 18, mat: 'gloss' }); k.cyl(STEEL, 0.11, 0.13, 0.06, x, 0.4, s * 1.52, { rot: [s * Math.PI / 2, 0, 0], n: 12, mat: 'metal' });
    for (let i = 0; i < 5; i++) k.sphere(T.main, 0.018, x + Math.cos(i * 1.257) * 0.17, 0.4 + Math.sin(i * 1.257) * 0.17, s * 1.52, { n: 6 });
    k.torus(T.dark, 0.47, 0.05, x, 0.4, s * 1.48, { arc: Math.PI, n: 6, n2: 16, mat: 'gloss' });
  }
  // trapje
  k.box('#8a5535', 0.36, 0.06, 0.86, -3.3, 0.27, 0); k.box('#8a5535', 0.36, 0.06, 0.86, -3.66, 0.13, 0); for (const s of [-1, 1]) k.box(DARK, 0.75, 0.05, 0.04, -3.45, 0.16, s * 0.42, { rot: [0, 0, 0.36] });
  k.cyl('#e9e2d4', 0.17, 0.17, 0.62, -3.24, 0.7, 1.05, { n: 14, mat: 'gloss' }); k.sphere('#e9e2d4', 0.17, -3.24, 1.01, 1.05, { mat: 'gloss' }); k.cyl(STEEL, 0.05, 0.06, 0.1, -3.24, 1.2, 1.05, { mat: 'metal', n: 8 });
}
function roof(k, T) {
  k.box(CREAM, 5.3, 0.14, 3.06, -0.5, 2.79, 0, { mat: 'gloss', r: 0.06, seg: 2 }); k.box(T.main, 5.36, 0.06, 3.12, -0.5, 2.71, 0, { mat: 'gloss', r: 0.02 });
  for (let i = 0; i < 22; i++) for (const z of [-1.56, 1.56]) k.sphere('#ffcf7d', 0.038, -3.02 + i * 0.24, 2.64, z, { glow: 2.4, n: 6, n2: 4 });
  // schoorsteen boven de grill
  k.cyl(STEEL, 0.13, 0.13, 0.55, -0.05, 3.1, -1.0, { mat: 'metal', n: 12 }); k.cyl(STEEL, 0.21, 0.21, 0.04, -0.05, 3.45, -1.0, { mat: 'metal', n: 12 }); for (const a of [0, 2.1, 4.2]) k.box(STEEL, 0.02, 0.12, 0.02, -0.05 + Math.cos(a) * 0.11, 3.4, -1.0 + Math.sin(a) * 0.11, { mat: 'metal' });
  k.box('#b9b3ac', 0.9, 0.3, 0.8, -2.2, 3.0, -0.6); for (let i = 0; i < 5; i++) k.box('#8d8794', 0.8, 0.02, 0.03, -2.2, 3.16, -0.85 + i * 0.12, { r: 0 });
  // reclamebord met reuzentaco
  for (const x of [-1.5, 0.7]) k.box(DARK, 0.06, 0.5, 0.06, x, 3.05, 1.14); k.box(DARK, 2.4, 0.5, 0.06, -0.4, 3.25, 1.15, { r: 0.02 });
  k.at(-0.4, 3.62, 0.7, [0, 0, 0], () => {
    for (const s of [-1, 1]) { k.extrude(s > 0 ? '#f0c060' : '#dca548', halfDisc(0.82), 0.09, 0, 0, s * 0.2, { rot: [s * 0.22, 0, 0], bevel: 0.02, curve: 16 }); }
    k.cyl('#dca548', 0.17, 0.17, 1.56, 0, 0.03, 0, { rot: [0, 0, Math.PI / 2], n: 12 });
    for (let i = 0; i < 17; i++) { const a = (i / 16) * Math.PI; const x = Math.cos(a) * 0.74, y = Math.sin(a) * 0.74; k.rock(['#57a34a', '#7a3a22', '#d8432f', '#6fbf4a', '#ffd95a'][i % 5], 0.15, x, y + 0.03, ((i % 3) - 1) * 0.1, { detail: 1, rot: [i, i, 0] }); }
  });
}
function halfDisc(r) { const s = new THREE.Shape(); s.absarc(0, 0, r, 0, Math.PI); return s; }

function interior(k, T) {
  const top = (x0, x1, z, d) => { k.box(STEEL, x1 - x0, 0.045, d, (x0 + x1) / 2, COUNTER - 0.022, z, { mat: 'counter', r: 0.008 }); };
  // vloer in dambord
  for (let i = 0; i < 17; i++) for (let j = 0; j < 9; j++) k.box((i + j) % 2 ? '#efdcbc' : '#c9705a', 0.298, 0.04, 0.298, -2.88 + i * 0.3, FLOOR - 0.02, -1.2 + j * 0.3, { r: 0 });
  // tegels achterwand
  for (let i = 0; i < 25; i++) for (let j = 0; j < 7; j++) k.box((i * 7 + j * 3) % 11 === 0 ? '#e8a030' : (i + j) % 2 ? '#fff5e2' : '#d8efe8', 0.148, 0.128, 0.015, -1.72 + i * 0.15, COUNTER + 0.09 + j * 0.13, -1.39, { r: 0.004, mat: 'gloss' });
  k.box('#f3e2c4', 5, 0.03, 2.8, -0.5, 2.64, 0, { r: 0 }); k.box('#ffe2ad', 2.4, 0.025, 0.12, -0.5, 2.615, 0.05, { glow: 1.1, r: 0 });
  // werkbladen en kastjes
  top(-1.76, 0.68, -1.04, 0.7); k.box('#e9d3ae', 1.12, 0.86, 0.6, -1.2, FLOOR + 0.45, -1.07); k.box('#4b4452', 1.28, 0.86, 0.62, 0.0, FLOOR + 0.45, -1.06);
  for (let i = 0; i < 2; i++) { k.box('#d9b886', 0.5, 0.7, 0.02, -1.48 + i * 0.55, FLOOR + 0.45, -0.76); k.box(STEEL, 0.12, 0.02, 0.03, -1.48 + i * 0.55, FLOOR + 0.72, -0.74, { mat: 'metal' }); }
  for (let i = 0; i < 4; i++) k.cyl('#1f1822', 0.03, 0.03, 0.03, -0.42 + i * 0.28, FLOOR + 0.78, -0.73, { rot: [Math.PI / 2, 0, 0], n: 10 }); k.box('#2c2430', 0.9, 0.34, 0.02, 0, FLOOR + 0.42, -0.74);
  top(-2.98, 1.98, 1.09, 0.64); k.box('#e9d3ae', 4.9, 0.84, 0.52, -0.5, FLOOR + 0.44, 1.12); for (let i = 0; i < 8; i++) { k.box('#d9b886', 0.56, 0.68, 0.02, -2.63 + i * 0.61, FLOOR + 0.45, 0.85); k.box(STEEL, 0.12, 0.02, 0.03, -2.63 + i * 0.61, FLOOR + 0.72, 0.83, { mat: 'metal' }); }
  // koelkastkast
  const F = DIM.fridge; k.box(T.main, 0.05, 2.06, 0.66, F.x - F.w / 2 - 0.0, FLOOR + 1.03, F.z, { mat: 'gloss' }); k.box(T.main, 0.05, 2.06, 0.66, F.x + F.w / 2, FLOOR + 1.03, F.z, { mat: 'gloss' }); k.box(T.main, F.w + 0.05, 0.06, 0.66, F.x, FLOOR + 2.04, F.z, { mat: 'gloss' }); k.box(T.dark, F.w, 0.08, 0.64, F.x, FLOOR + 0.04, F.z); k.box('#eaf4f4', F.w, 2, 0.03, F.x, FLOOR + 1.03, F.z - 0.32);
  for (let i = 0; i < 5; i++) k.box('#cfdfe2', F.w - 0.06, 0.016, 0.56, F.x, F.y0 + i * F.step, F.z, { mat: 'gloss', r: 0.004 });
  for (const s of [-1, 1]) k.box('#e8fbff', 0.025, 1.8, 0.02, F.x + s * 0.5, FLOOR + 1.02, F.z + 0.27, { glow: 1.25, r: 0 });
  // snijplank
  k.box('#c98a55', 0.52, 0.035, 0.36, DIM.board.x, COUNTER + 0.018, DIM.board.z, { r: 0.012 }); k.box('#b87243', 0.52, 0.037, 0.03, DIM.board.x, COUNTER + 0.018, DIM.board.z + 0.12, { r: 0.004 });
  // grill
  const G = DIM.grill; k.box('#3a3440', 1.24, 0.07, 0.66, G.x, COUNTER + 0.005, G.z, { r: 0.015 }); k.box('#ff6a2a', 1.12, 0.01, 0.54, G.x, COUNTER + 0.028, G.z - 0.01, { glow: 0.85, r: 0 }); for (let i = 0; i < 21; i++) k.box('#241e28', 0.022, 0.024, 0.56, G.x - 0.55 + i * 0.055, G.y - 0.013, G.z - 0.01, { r: 0.005, mat: 'metal' });
  // afzuigkap
  k.at(G.x, 2.4, -1.12, [0, 0, 0], () => { k.extrude(STEEL, [[-0.66, -0.2], [0.66, -0.2], [0.66, -0.1], [0.3, 0.24], [-0.3, 0.24], [-0.66, -0.1]], 0.5, 0, 0, 0, { mat: 'metal', bevel: 0.01 }); });
  // afvalbak
  const R = DIM.trash; k.cyl('#57a34a', 0.22, 0.17, 0.62, R.x, FLOOR + 0.31, R.z, { n: 14 }); k.torus('#3f8040', 0.215, 0.022, R.x, FLOOR + 0.62, R.z, { rot: [Math.PI / 2, 0, 0], n2: 18 }); k.cyl('#22301f', 0.19, 0.19, 0.01, R.x, FLOOR + 0.56, R.z, { n: 14 });
  // plank met kruiden
  k.box('#a9683f', 0.98, 0.035, 0.2, -1.2, 2.13, -1.27); for (let i = 0; i < 8; i++) { const c = ['#d8342f', '#e8a030', '#3f8f3a', '#8a4a26'][i % 4]; k.cyl(c, 0.034, 0.034, 0.09, -1.6 + i * 0.115, 2.195, -1.27, { n: 9, mat: 'gloss' }); k.cyl(CREAM, 0.03, 0.036, 0.025, -1.6 + i * 0.115, 2.25, -1.27, { n: 9 }); }
  // messenrek, kratten en slinger
  k.box('#7a4630', 0.42, 0.05, 0.02, -1.22, 1.86, -1.375); // bakjesrek
  const P = DIM.packs; k.box('#a9683f', 0.76, 0.04, 0.44, 1.6, P.y - 0.02, P.z); for (const s of [-1, 1]) k.box('#7a4630', 0.04, P.y - FLOOR, 0.42, 1.6 + s * 0.35, (P.y + FLOOR) / 2, P.z); k.box('#b87243', 0.7, 0.03, 0.4, 1.6, FLOOR + 0.42, P.z);
  for (let i = 0; i < 6; i++) k.rock(['#f5a623', '#e8a030'][i % 2], 0.075, 1.42 + (i % 3) * 0.17, FLOOR + 0.51, P.z - 0.08 + Math.floor(i / 3) * 0.17, { detail: 1 });
  const D = DIM.tablet; k.box(DARK, 0.035, 0.56, 0.8, D.x, D.y, D.z, { r: 0.02 });
  k.box(T.dark, 0.05, 0.26, 0.07, DIM.lever.x, DIM.lever.y, 1.38);
  // onderleggers voor gerechten en vrije plekken
  for (const x of DIM.plates.xs) k.box('#c98a55', 0.23, 0.016, 0.3, x, COUNTER + 0.008, DIM.plates.z, { r: 0.006 });
  for (const x of DIM.spots.xs) { k.box('#0f8c80', 0.24, 0.008, 0.28, x, COUNTER + 0.004, DIM.spots.z, { r: 0.004 }); k.box(CREAM, 0.18, 0.01, 0.22, x, COUNTER + 0.004, DIM.spots.z, { r: 0.004 }); }
  // bakjes
  for (let i = 0; i < 12; i++) { const [x, z] = binPos(i); for (const s of [-1, 1]) { k.box(STEEL, 0.012, 0.075, 0.23, x + s * 0.127, COUNTER + 0.036, z, { mat: 'metal', r: 0.003 }); k.box(STEEL, 0.266, 0.075, 0.012, x, COUNTER + 0.036, z + s * 0.115, { mat: 'metal', r: 0.003 }); } k.box('#5d5866', 0.25, 0.006, 0.22, x, COUNTER + 0.004, z, { r: 0 }); }
}

function sideArt(T) {
  return canvasTexture(1800, 248, (c, w, h) => {
    c.fillStyle = T.main; c.fillRect(0, 0, w, h);
    const flower = (x, y, r, a, b) => { for (let i = 0; i < 8; i++) { c.save(); c.translate(x, y); c.rotate(i * 0.785); c.fillStyle = i % 2 ? a : b; c.beginPath(); c.ellipse(0, -r * 0.62, r * 0.27, r * 0.42, 0, 0, 7); c.fill(); c.restore(); } c.fillStyle = '#ffd27a'; c.beginPath(); c.arc(x, y, r * 0.27, 0, 7); c.fill(); };
    const leaf = (x, y, l, a, col) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * 0.35, -l / 2, 0, -l); c.quadraticCurveTo(-l * 0.35, -l / 2, 0, 0); c.fill(); c.restore(); };
    for (let i = 0; i < 7; i++) { const x = 130 + i * 257, r = i % 2 ? 62 : 84; for (const a of [-2.1, -1.4, 1.4, 2.1]) leaf(x, h / 2 + 8, r * 1.55, a, i % 2 ? '#0f8c80' : '#57a34a'); flower(x, h / 2, r, i % 2 ? '#fff0d6' : '#f5a623', i % 2 ? '#e2578c' : '#fff0d6'); if (i < 6) { c.fillStyle = '#ffd27a'; for (const d of [-26, 0, 26]) { c.beginPath(); c.arc(x + 128, h / 2 + d * 1.6, 9 - Math.abs(d) * 0.12, 0, 7); c.fill(); } } }
  });
}
function backArt(T) {
  return canvasTexture(1600, 510, (c, w, h) => {
    c.fillStyle = '#fff0d6'; c.fillRect(0, 0, w, h); c.save(); c.translate(w / 2, h * 1.02); for (let i = 0; i <= 26; i++) { c.save(); c.rotate(-Math.PI / 2 + (i / 26) * Math.PI); c.fillStyle = i % 2 ? '#f5a623' : T.main; c.globalAlpha = 0.9; c.beginPath(); c.moveTo(-34, -230); c.lineTo(34, -230); c.lineTo(64, -900); c.lineTo(-64, -900); c.fill(); c.restore(); } c.restore();
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.font = '230px "Lilita One"'; c.lineWidth = 38; c.strokeStyle = '#2b1730'; c.strokeText(T.name, w / 2, h / 2); c.fillStyle = '#fff0d6'; c.fillText(T.name, w / 2, h / 2);
  });
}
function drawMenu(c, T, player, country) {
  const w = 420, h = 640; c.fillStyle = '#2f2a33'; c.fillRect(0, 0, w, h); c.fillStyle = T.main; c.fillRect(0, 0, w, 92); c.fillStyle = CREAM; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '54px "Lilita One"'; c.fillText('Menú', w / 2, 50); c.textAlign = 'left';
  let y = 148; const many = (player?.recipes?.length ?? 0) > 3;
  for (const r of player?.recipes ?? []) { c.globalAlpha = r.soldOut ? 0.4 : 1; if (many) { c.font = '27px "Lilita One"'; c.fillStyle = '#ffd27a'; c.fillText(r.name, 24, y - 14, 262); c.textAlign = 'right'; c.fillStyle = CREAM; c.fillText(r.soldOut ? 'op' : euro(r.price), 396, y - 14); c.textAlign = 'left'; y += 56; c.globalAlpha = 1; continue; } c.font = '32px "Lilita One"'; c.fillStyle = '#ffd27a'; c.fillText(r.name, 26, y, 368); c.font = '40px "Lilita One"'; c.fillStyle = CREAM; c.fillText(r.soldOut ? 'uitverkocht' : euro(r.price), 26, y + 44); y += 108; c.globalAlpha = 1; }
  if (!player?.recipes?.length) { c.font = '30px "Lilita One"'; c.fillStyle = 'rgba(255,243,220,.6)'; c.fillText('Binnenkort meer…', 26, y); }
  y = 500; c.font = '24px "Lilita One"'; for (const id in country?.drinks ?? {}) { c.fillStyle = CREAM; c.fillText(country.drinks[id].name, 26, y, 260); c.textAlign = 'right'; c.fillText(euro(player?.drinkPrices?.[id] ?? 0), 394, y); c.textAlign = 'left'; y += 42; }
}
function drawTill(c, t) {
  if (t?.total == null) t = null;
  c.fillStyle = '#16302c'; c.fillRect(0, 0, 420, 180); c.fillStyle = '#8dffcf'; c.textBaseline = 'middle';
  if (!t) { c.globalAlpha = 0.6; c.textAlign = 'center'; c.font = '44px "Lilita One"'; c.fillText('Kassa', 210, 92); c.globalAlpha = 1; return; }
  c.font = '40px "Lilita One"'; for (const [l, v, y] of [['Totaal', t.total, 52], ['Ontvangen', t.paid, 126]]) { c.textAlign = 'left'; c.fillText(l, 22, y); c.textAlign = 'right'; c.fillText(euro(v), 398, y); }
}
