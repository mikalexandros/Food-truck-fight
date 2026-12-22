import * as THREE from 'three';
import { model, canvasTexture } from '../core/kit.js';
import { MATERIALS } from '../core/materials.js';
import { FLOOR, COUNTER } from '@shared/layout.js';
import { euro } from '@shared/config.js';

export const TEAM = {
  red: { main: '#b3382c', dark: '#7c241b', light: '#e0705f', name: 'Truck Rood' },
  blue: { main: '#2f5fa8', dark: '#1f4078', light: '#6f9bdc', name: 'Truck Blauw' },
};
export const font = (px, w = 600) => `${w} ${px}px "Inter Variable", Inter, system-ui, sans-serif`;
const WHITE = '#efede8', STEEL = '#c6c9cd', DARK = '#1f2124', INK = '#1b1c1f', PAPER = '#f7f6f3', GLASS = '#11161b';

/** Maten van het interieur in truck-coördinaten; gedeeld door model en interactie. */
export const DIM = {
  fridge: { x: -2.525, w: 0.95, z: -1.02, y0: FLOOR + 0.14, step: 0.36, cell: 0.29, cols: 3, rows: 5 },
  rack: { x: 1.85, y0: FLOOR + 0.84, step: 0.38, cell: 0.3, cols: 3, rows: 3 },
  board: { x: -1.6, z: -1.0 },
  packs: { xs: [-1.84, -1.6, -1.36], y: 1.86, z: -1.2 },
  grill: { x: -0.575, z: -1.03, xs: [-0.93, -0.575, -0.22], zs: [-1.17, -0.89], y: COUNTER + 0.108 },
  pots: { xs: [0.22, 0.58], z: -1.02, y: COUNTER + 0.075 },
  fryer: { xs: [0.94, 1.16], z: -1.0, y: COUNTER + 0.2 },
  oven: { x: 1.67, z: -1.0, ys: [COUNTER + 0.075, COUNTER + 0.355] },
  trash: { x: 1.8, z: 0 },
  lever: { x: 1.82, y: 1.92, z: 1.34 },
  till: { x: 1.4, z: 1.1 },
  plates: { xs: [0.92, 0.64], z: 1.06 },
  bins: { x0: 0.34, dx: -0.29, zs: [0.93, 1.19] },
  spots: { xs: [-1.42, -1.7, -1.98], z: 1.06 },
  shaker: { x: -2.7, z: 1.08 },
  blender: { x: -2.88, z: 1.12 },
  laptop: { x: -2.31, z: 1.08, s: 1.12 }, // vooraan in de barhoek: het eerste wat je ziet als je begint
  window: { x0: -2.1, x1: 1.68, y0: COUNTER + 0.03, y1: 2.32, z: 1.45 },
};
export const binPos = (i) => [DIM.bins.x0 + DIM.bins.dx * (i % 6), DIM.bins.zs[i < 6 ? 0 : 1]];

/* ---------- lokale materialen (PBR); de Kit levert de vormen ---------- */
const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
const MAT = {
  paint: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.2, clearcoat: 0.75, clearcoatRoughness: 0.16 }),
  steel: std({ roughness: 0.34, metalness: 0.9 }),
  chrome: std({ roughness: 0.12, metalness: 1 }),
  worktop: std({ roughness: 0.46, metalness: 0.82 }),
  enamel: std({ roughness: 0.3, metalness: 0.05 }),
  // spatwand: mat geborsteld rvs dat de buitenlucht niet spiegelt
  splash: std({ roughness: 0.66, metalness: 0.7, envMapIntensity: 0.4 }),
};
const BODY = { gloss: MAT.paint, metal: MAT.steel, counter: MAT.chrome };
const KITCHEN = { gloss: MAT.enamel, metal: MAT.steel, counter: MAT.worktop, steel: MAT.splash };
/** Bouw met de Kit en vervang daarna de gedeelde materialen door lokale. */
function build(fn, swap = BODY, opts) {
  const g = model(fn, opts);
  g.traverse((m) => { if (m.isMesh) for (const key in swap) if (m.material === MATERIALS[key]) { m.material = swap[key]; break; } });
  return g;
}
const plane = (w, h, mat, x, y, z, ry = 0, rx = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ'); return m; };
const tiled = (w, h, draw, rx, ry) => { const t = canvasTexture(w, h, draw); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return t; };
const liveCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return [c, t]; };

/** Complete foodtruck: carrosserie, keuken en beweegbare delen (luik, deuren, kassalade, toestellen). */
export function buildTruck(side) {
  const T = TEAM[side], g = new THREE.Group(), W = DIM.window;
  g.add(build((k) => { shell(k, T, W); cab(k, T); chassis(k); roof(k); }));
  g.add(build((k) => interior(k, T, W), KITCHEN));
  g.add(build((k) => appliances(k), KITCHEN));

  // vloer, tegelwand en belettering als getextureerde vlakken
  const floor = plane(5, 2.8, new THREE.MeshStandardMaterial({ map: tiled(256, 256, vinyl, 5, 2.8), roughness: 0.8 }), -0.5, FLOOR + 0.002, 0, 0, -Math.PI / 2); floor.receiveShadow = true; g.add(floor);
  g.add(plane(5, 2.26, new THREE.MeshStandardMaterial({ map: tiled(256, 256, tiles, 12.5, 11.3), roughness: 0.32 }), -0.5, FLOOR + 1.13, -1.388));
  const paintTex = (tex) => new THREE.MeshPhysicalMaterial({ map: tex, transparent: true, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.2, polygonOffset: true, polygonOffsetFactor: -2 });
  g.add(plane(4.9, 0.7, paintTex(lettering(T, 1960, 280, false)), -0.5, 0.92, 1.492));
  g.add(plane(4.9, 1.75, paintTex(lettering(T, 1960, 700, true)), -0.5, 1.6, -1.492, Math.PI));
  const signTex = canvasTexture(1024, 176, (c, w, h) => { c.fillStyle = INK; c.fillRect(0, 0, w, h); c.fillStyle = PAPER; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = font(92, 700); c.letterSpacing = '6px'; c.fillText(T.name.toUpperCase(), w / 2, h / 2 + 4); c.fillStyle = T.light; c.fillRect(60, h / 2 - 3, 110, 6); c.fillRect(w - 170, h / 2 - 3, 110, 6); });
  g.add(plane(2.5, 0.43, new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.55, roughness: 0.5 }), -0.21, 3.03, 1.345));

  // luik: scharniert bovenaan het raam en dient open als luifel
  const hatch = new THREE.Group(); hatch.position.set((W.x0 + W.x1) / 2, W.y1 + 0.03, W.z + 0.05);
  const hw = W.x1 - W.x0 + 0.08, hh = W.y1 - W.y0 + 0.08;
  hatch.add(build((k) => {
    k.box(T.main, hw, hh, 0.045, 0, -hh / 2, 0.02, { mat: 'gloss', r: 0.012 });
    k.box(WHITE, hw - 0.08, hh - 0.08, 0.012, 0, -hh / 2, -0.008, { r: 0 });
    for (const y of [-0.05, -hh + 0.05]) k.box(STEEL, hw, 0.035, 0.06, 0, y, 0.02, { mat: 'metal', r: 0.006 });
    for (const s of [-1, 1]) k.box(STEEL, 0.035, hh, 0.06, s * (hw / 2 - 0.017), -hh / 2, 0.02, { mat: 'metal', r: 0.006 });
    k.box(DARK, 0.3, 0.03, 0.03, 0, -hh + 0.12, 0.06, { r: 0.01 });
    k.box('#fff1d6', hw - 0.5, 0.022, 0.012, 0, -hh + 0.16, -0.018, { glow: 1.9, r: 0 });
  })); g.add(hatch);
  const lever = new THREE.Group(); lever.position.set(DIM.lever.x, DIM.lever.y, DIM.lever.z);
  lever.add(build((k) => { k.cyl(STEEL, 0.012, 0.012, 0.26, 0, 0.12, -0.05, { mat: 'metal', n: 10 }); k.cyl(T.main, 0.024, 0.024, 0.09, 0, 0.27, -0.05, { mat: 'gloss', n: 14 }); })); g.add(lever);

  // koelkastdeur (glas in rvs lijst) en rolluik van het droge schap
  const F = DIM.fridge, door = new THREE.Group(); door.position.set(F.x - F.w / 2, FLOOR + 0.1, F.z + 0.35);
  door.add(build((k) => {
    const h = 1.76, w = F.w, fr = (ww, hh2, x, y) => k.box(STEEL, ww, hh2, 0.045, x, y, 0.02, { mat: 'metal', r: 0.008 });
    fr(0.06, h, 0.03, h / 2); fr(0.06, h, w - 0.03, h / 2); fr(w, 0.06, w / 2, 0.03); fr(w, 0.06, w / 2, h - 0.03);
    k.box('#dfeef2', w - 0.1, h - 0.1, 0.012, w / 2, h / 2, 0.02, { mat: 'glass', r: 0 });
    k.cyl(STEEL, 0.012, 0.012, 0.5, w - 0.07, h / 2, 0.075, { mat: 'counter', n: 10 }); for (const y of [-0.22, 0.22]) k.box(STEEL, 0.02, 0.02, 0.05, w - 0.07, h / 2 + y, 0.05, { mat: 'metal' });
  }, KITCHEN)); g.add(door);
  const R = DIM.rack, shutter = new THREE.Group(); shutter.position.set(R.x - 0.165, FLOOR + 2.0, 0);
  shutter.add(build((k) => { for (let i = 0; i < 20; i++) k.box(i % 2 ? '#b4b8bd' : '#c2c6ca', 0.012, 0.059, 0.94, 0, -0.03 - i * 0.06, 0, { mat: 'metal', r: 0.004 }); k.box(DARK, 0.03, 0.03, 0.3, -0.01, -1.17, 0, { r: 0.008 }); }, KITCHEN)); g.add(shutter);

  // kassa: aanraakscherm op een voet met een geldlade eronder
  const Ti = DIM.till, drawer = new THREE.Group(); drawer.position.set(Ti.x, COUNTER + 0.055, Ti.z);
  drawer.add(build((k) => {
    k.box('#2b2d31', 0.5, 0.012, 0.38, 0, -0.03, 0); for (const s of [-1, 1]) { k.box('#2b2d31', 0.012, 0.07, 0.38, s * 0.25, 0, 0); k.box('#2b2d31', 0.5, 0.07, 0.012, 0, 0, s * 0.19); }
    for (let i = 1; i < 4; i++) k.box('#3a3d42', 0.006, 0.05, 0.2, -0.3 + i * 0.15, -0.005, 0.085); k.box('#3a3d42', 0.49, 0.05, 0.006, 0, -0.005, -0.015); for (let i = 1; i < 3; i++) k.box('#3a3d42', 0.006, 0.05, 0.17, -0.3 + i * 0.2, -0.005, -0.1);
    k.box(STEEL, 0.52, 0.09, 0.018, 0, 0, -0.2, { mat: 'metal', r: 0.004 }); k.box(DARK, 0.1, 0.012, 0.012, 0, 0.01, -0.212, { r: 0.004 });
  }, KITCHEN)); g.add(drawer);
  g.add(build((k) => k.at(Ti.x, COUNTER, Ti.z + 0.05, () => {
    k.box('#25272b', 0.54, 0.115, 0.42, 0, 0.0575, 0, { r: 0.012 }); k.cyl(DARK, 0.03, 0.045, 0.16, 0, 0.19, 0.1, { n: 14 });
    k.box('#17181b', 0.4, 0.24, 0.022, 0, 0.36, 0.115, { rot: [0.22, 0, 0], r: 0.01 });
    k.box('#2f3136', 0.09, 0.06, 0.14, 0.2, 0.145, -0.08, { r: 0.012 }); k.box(PAPER, 0.06, 0.05, 0.002, 0.2, 0.19, -0.1, { rot: [-0.5, 0, 0], r: 0 });
  }), KITCHEN));
  const [dispCanvas, dispTex] = liveCanvas(420, 240);
  const disp = plane(0.37, 0.211, new THREE.MeshBasicMaterial({ map: dispTex }), Ti.x, COUNTER + 0.36, Ti.z + 0.151, Math.PI, -0.22); g.add(disp);

  // laptop in de barhoek: het kantoor van de truck
  const L = DIM.laptop, [lapCanvas, lapTex] = liveCanvas(512, 320);
  g.add(build((k) => k.at(L.x, COUNTER, L.z, () => {
    k.box('#9da1a6', 0.36, 0.016, 0.25, 0, 0.008, 0, { mat: 'metal', r: 0.006 }); k.box('#1d1f22', 0.3, 0.003, 0.12, 0, 0.0165, 0.03, { r: 0 }); k.box('#8b8f94', 0.11, 0.002, 0.065, 0, 0.0165, -0.075, { mat: 'metal', r: 0 });
    k.at(0, 0.016, 0.125, [0.3, 0, 0], () => { k.box('#9da1a6', 0.36, 0.245, 0.01, 0, 0.1225, 0.005, { mat: 'metal', r: 0.004 }); k.box('#0c0d0f', 0.345, 0.23, 0.004, 0, 0.1225, -0.002, { r: 0 }); });
  }, L.s), KITCHEN));
  const lap = plane(0.33 * L.s, 0.206 * L.s, new THREE.MeshBasicMaterial({ map: lapTex }), L.x, COUNTER + L.s * (0.016 + Math.cos(0.3) * 0.1225 + Math.sin(0.3) * 0.005), L.z + L.s * (0.125 + Math.sin(0.3) * 0.1225 - Math.cos(0.3) * 0.005), Math.PI, -0.3); g.add(lap);

  // toestellen met bewegende delen
  const liquid = (r0, r1, h, color, o = {}) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 24).translate(0, h / 2, 0), new THREE.MeshStandardMaterial({ color, roughness: 0.18, ...o })); return m; };
  const water = DIM.pots.xs.map((x) => { const m = liquid(0.119, 0.119, 0.003, '#8fb1bd', { metalness: 0.2, roughness: 0.08 }); m.position.set(x, DIM.pots.y + 0.1605, DIM.pots.z); g.add(m); return m; });
  const baskets = DIM.fryer.xs.map((x) => {
    const b = new THREE.Group(); b.position.set(x, DIM.fryer.y, DIM.fryer.z);
    b.add(build((k) => {
      for (let i = 0; i < 7; i++) k.box('#a8acb1', 0.004, 0.004, 0.27, -0.075 + i * 0.025, 0, 0, { mat: 'metal', r: 0 }); for (let i = 0; i < 10; i++) k.box('#a8acb1', 0.16, 0.004, 0.004, 0, 0, -0.13 + i * 0.029, { mat: 'metal', r: 0 });
      for (const y of [0.035, 0.075]) for (const s of [-1, 1]) { k.box('#a8acb1', 0.005, 0.005, 0.27, s * 0.08, y, 0, { mat: 'metal', r: 0 }); k.box('#a8acb1', 0.165, 0.005, 0.005, 0, y, s * 0.135, { mat: 'metal', r: 0 }); }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('#a8acb1', 0.005, 0.075, 0.005, sx * 0.08, 0.0375, sz * 0.135, { mat: 'metal', r: 0 });
      k.cyl('#a8acb1', 0.005, 0.005, 0.16, 0, 0.1, 0.2, { rot: [Math.PI / 2 - 0.25, 0, 0], mat: 'metal', n: 8 }); k.cyl(DARK, 0.014, 0.014, 0.13, 0, 0.125, 0.31, { rot: [Math.PI / 2 - 0.1, 0, 0], n: 10 });
    }, KITCHEN, { cast: false })); g.add(b); return b;
  });
  // ovengloed: elementen achterin en bovenin, plus een warme gloed over de steen
  const glowMat = () => new THREE.MeshBasicMaterial({ color: 0x000000, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
  const ovenGlow = DIM.oven.ys.map((y) => { const m = new THREE.Group(), mats = [glowMat(), glowMat()]; m.add(plane(0.5, 0.16, mats[0], DIM.oven.x, y + 0.085, DIM.oven.z - 0.3), plane(0.5, 0.5, mats[0], DIM.oven.x, y + 0.178, DIM.oven.z - 0.04, 0, Math.PI / 2), plane(0.5, 0.58, mats[1], DIM.oven.x, y + 0.004, DIM.oven.z - 0.03, 0, -Math.PI / 2)); g.add(m); m.userData.mats = mats; return m; });
  const B = DIM.blender, jug = new THREE.Group(); jug.position.set(B.x, COUNTER + 0.115, B.z);
  jug.add(build((k) => { k.cyl('#eaf3f5', 0.082, 0.058, 0.25, 0, 0.125, 0, { mat: 'glass', n: 24, open: true }); k.cyl('#1b1c1f', 0.06, 0.066, 0.03, 0, 0.005, 0, { n: 20 }); k.cyl('#1b1c1f', 0.086, 0.086, 0.022, 0, 0.26, 0, { n: 24 }); k.cyl('#1b1c1f', 0.03, 0.036, 0.025, 0, 0.28, 0, { n: 14 }); k.box('#1b1c1f', 0.022, 0.2, 0.03, -0.115, 0.13, 0, { r: 0.01 }); for (const y of [0.04, 0.22]) k.box('#1b1c1f', 0.05, 0.022, 0.028, -0.09, y, 0, { r: 0.008 }); }, KITCHEN, { cast: false }));
  const blendLiquid = liquid(0.074, 0.055, 0.2, '#ffffff'); blendLiquid.position.y = 0.022; blendLiquid.visible = false; jug.add(blendLiquid); g.add(jug);
  const S = DIM.shaker, shaker = new THREE.Group(); shaker.position.set(S.x, COUNTER, S.z);
  shaker.add(build((k) => { k.cyl('#eaf3f5', 0.046, 0.036, 0.15, 0, 0.075, 0, { mat: 'glass', n: 22, open: true }); k.cyl('#dfe9ec', 0.036, 0.036, 0.008, 0, 0.004, 0, { mat: 'gloss', n: 22 }); }, KITCHEN, { cast: false }));
  const shakeLiquid = liquid(0.041, 0.034, 0.12, '#ffffff'); shakeLiquid.position.y = 0.009; shakeLiquid.visible = false; shaker.add(shakeLiquid);
  const tin = build((k) => { k.cyl(STEEL, 0.04, 0.05, 0.17, 0, 0.085, 0, { mat: 'counter', n: 22 }); k.torus(STEEL, 0.05, 0.003, 0, 0.002, 0, { rot: [Math.PI / 2, 0, 0], mat: 'counter', n2: 22 }); }, KITCHEN, { cast: false }); shaker.add(tin); g.add(shaker);

  // menubord buiten: strak wit bord in een zwart stoepframe
  const [boardCanvas, boardTex] = liveCanvas(512, 780);
  const board = plane(0.86, 1.31, new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.7 }), 2.62, 0.95, 2.03, 0, -0.16); board.position.add(new THREE.Vector3(0, Math.sin(0.16), Math.cos(0.16)).multiplyScalar(0.023)); g.add(board);
  g.add(build((k) => { k.at(2.62, 0.95, 2.03, [-0.16, 0, 0], () => { k.box(DARK, 0.94, 1.42, 0.035, 0, 0, 0, { r: 0.012 }); for (const s of [-1, 1]) k.box(DARK, 0.04, 0.2, 0.035, s * 0.4, -0.78, 0, { r: 0.008 }); }); k.at(2.62, 0.76, 1.75, [0.22, 0, 0], () => { for (const s of [-1, 1]) k.box(DARK, 0.04, 1.56, 0.03, s * 0.4, 0, 0, { r: 0.008 }); k.box(DARK, 0.84, 0.04, 0.03, 0, -0.4, 0, { r: 0.008 }); }); }));

  const light = new THREE.PointLight(0xfff0dc, 4.4, 6.5, 1.5); light.position.set(-0.4, 2.42, 0.1); g.add(light);
  const out = new THREE.PointLight(0xffd9a8, 0, 7, 1.7); out.position.set(-0.4, 2.3, 2.9); g.add(out);

  const parts = { hatch, door, shutter, drawer, lever, out, water, baskets, ovenGlow, jug, blendLiquid, shaker, shakeLiquid, tin, fridgeK: 0, hatchK: 0, tillK: 0 };
  g.userData = {
    parts,
    drawMenu(player, country) { drawMenu(boardCanvas.getContext('2d'), T, player, country); boardTex.needsUpdate = true; },
    drawTill(t) { drawTill(dispCanvas.getContext('2d'), t); dispTex.needsUpdate = true; },
    drawLaptop(info) { drawLaptop(lapCanvas.getContext('2d'), T, info); lapTex.needsUpdate = true; },
    /** Laat beweegbare delen soepel naar hun doelstand gaan. */
    animate(dt, { hatch: ho, fridge: fo, till: to }) {
      const k = (v, t, s) => v + (t - v) * Math.min(1, dt * s);
      parts.hatchK = k(parts.hatchK, ho ? 1 : 0, 4); parts.fridgeK = k(parts.fridgeK, fo ? 1 : 0, 7); parts.tillK = k(parts.tillK, to ? 1 : 0, 10);
      hatch.rotation.x = -parts.hatchK * 1.78; lever.rotation.x = 0.4 - parts.hatchK * 1.1; door.rotation.y = -parts.fridgeK * 1.75; shutter.scale.y = 1 - parts.fridgeK * 0.95;
      drawer.position.z = Ti.z - parts.tillK * 0.4; out.intensity = parts.hatchK * 3.2;
    },
  };
  g.userData.drawTill(null); g.userData.drawLaptop(null);
  return g;
}

/* ---------- carrosserie ---------- */
function shell(k, T, W) {
  const x0 = -3.05, x1 = 2.05, z = 1.45, lo = 0.42, hi = 2.7, cx = (x0 + x1) / 2, w = x1 - x0;
  const wall = (ww, hh, x, y, zz, c = T.main) => k.box(c, ww, hh, 0.08, x, y, zz, { mat: 'gloss', r: 0.01 });
  const band = 2.38, two = (d, x, zz) => { k.box(T.main, d ? 0.08 : w, band - lo, d || 0.08, x, (band + lo) / 2, zz, { mat: 'gloss', r: 0.01 }); k.box(WHITE, d ? 0.08 : w, hi - band, d || 0.08, x, (hi + band) / 2, zz, { mat: 'gloss', r: 0.01 }); };
  // verkoopkant rond het raam, achterkant, cabinewand en deurwand; boven de luifel loopt een witte band
  wall(w, W.y0 - lo, cx, (lo + W.y0) / 2, z); wall(w, hi - W.y1, cx, (hi + W.y1) / 2, z, WHITE);
  wall(W.x0 - x0, W.y1 - W.y0, (x0 + W.x0) / 2, (W.y0 + W.y1) / 2, z); wall(x1 - W.x1, W.y1 - W.y0, (x1 + W.x1) / 2, (W.y0 + W.y1) / 2, z);
  two(0, cx, -z); two(2.9, x1, 0);
  for (const s of [-1, 1]) two(0.98, x0, s * 0.96);
  k.box(WHITE, 0.08, hi - 2.4, 0.96, x0, (hi + 2.4) / 2, 0, { mat: 'gloss', r: 0.01 });
  k.box(STEEL, w + 0.02, 0.02, 0.012, cx, band, -z - 0.041, { mat: 'metal', r: 0 });
  // aluminium hoekprofielen, dakrand en donkere plint
  for (const sx of [x0, x1]) for (const s of [-1, 1]) k.box(STEEL, 0.07, hi - lo, 0.07, sx + (sx < 0 ? -0.012 : 0.012), (hi + lo) / 2, s * (z + 0.012), { mat: 'metal', r: 0.02 });
  for (const s of [-1, 1]) { k.box(STEEL, w + 0.1, 0.06, 0.05, cx, hi - 0.01, s * (z + 0.022), { mat: 'metal', r: 0.015 }); k.box(DARK, w + 0.06, 0.13, 0.05, cx, lo + 0.03, s * (z + 0.022), { r: 0.012 }); k.box(WHITE, w - 0.04, 0.035, 0.012, cx, 0.6, s * (z + 0.041), { mat: 'gloss', r: 0 }); }
  k.box(STEEL, 0.05, 0.06, 2.96, x0 - 0.022, hi - 0.01, 0, { mat: 'metal', r: 0.015 });
  // rvs raamlijst en serveerplank met steunen
  for (const x of [W.x0 - 0.02, W.x1 + 0.02]) k.box(STEEL, 0.045, W.y1 - W.y0 + 0.08, 0.11, x, (W.y0 + W.y1) / 2, z, { mat: 'metal', r: 0.008 });
  k.box(STEEL, W.x1 - W.x0 + 0.08, 0.045, 0.11, (W.x0 + W.x1) / 2, W.y1 + 0.02, z, { mat: 'metal', r: 0.008 });
  k.box(STEEL, W.x1 - W.x0 + 0.16, 0.03, 0.44, (W.x0 + W.x1) / 2, W.y0 - 0.005, 1.64, { mat: 'metal', r: 0.01 });
  for (let i = 0; i < 4; i++) k.box(STEEL, 0.025, 0.025, 0.36, W.x0 + 0.25 + i * (W.x1 - W.x0 - 0.5) / 3, W.y0 - 0.15, 1.63, { rot: [-0.72, 0, 0], mat: 'metal', r: 0.006 });
  // servethouder en sauzen op de plank
  k.box('#2b2d31', 0.13, 0.11, 0.1, 1.42, W.y0 + 0.065, 1.74, { r: 0.012 }); k.box(PAPER, 0.105, 0.012, 0.085, 1.42, W.y0 + 0.125, 1.74, { r: 0 });
  for (const [x, c] of [[1.2, '#9d2a22'], [1.11, '#d9a52c']]) { k.cyl(c, 0.024, 0.027, 0.11, x, W.y0 + 0.065, 1.76, { mat: 'gloss', n: 14 }); k.cyl(c, 0.006, 0.02, 0.04, x, W.y0 + 0.14, 1.76, { mat: 'gloss', n: 10 }); }
  // openstaande achterdeur, achterlichten en kentekenplaat
  k.at(x0 - 0.045, FLOOR, 0.5, [0, -0.07, 0], () => { k.box(T.main, 0.045, 1.96, 0.9, 0, 0.99, 0.45, { mat: 'gloss', r: 0.01 }); k.box(GLASS, 0.05, 0.55, 0.5, 0, 1.45, 0.45, { mat: 'gloss', r: 0.02 }); k.box(STEEL, 0.03, 0.03, 0.14, -0.04, 1.0, 0.8, { mat: 'counter', r: 0.01 }); });
  for (const s of [-1, 1]) { k.box('#b01c1c', 0.03, 0.26, 0.09, x0 - 0.05, 0.86, s * 1.3, { glow: 1.25, r: 0.01 }); k.box('#d98a1c', 0.03, 0.08, 0.09, x0 - 0.05, 1.06, s * 1.3, { glow: 1.1, r: 0.01 }); }
  k.box('#e9c12c', 0.012, 0.11, 0.5, x0 - 0.05, 0.6, -0.95, { r: 0 });
  // ventilatierooster en stroomaansluiting op de achterzijde
  k.box('#2a2c30', 0.7, 0.3, 0.02, 1.4, 0.75, -z - 0.04, { r: 0.006 }); for (let i = 0; i < 6; i++) k.box(STEEL, 0.64, 0.016, 0.02, 1.4, 0.64 + i * 0.045, -z - 0.05, { rot: [0.5, 0, 0], mat: 'metal', r: 0 });
  k.box(WHITE, 0.16, 0.16, 0.03, -2.6, 0.8, -z - 0.04, { mat: 'gloss', r: 0.02 });
}
function cab(k, T) {
  const prof = [[2.0, 0.42], [3.8, 0.42], [3.9, 0.6], [3.9, 1.0], [3.78, 1.2], [3.2, 1.36], [2.78, 2.32], [2.6, 2.46], [2.0, 2.46]];
  k.extrude(T.main, prof, 2.74, 0, 0, 0, { mat: 'gloss', bevel: 0.09, curve: 10 });
  // voorruit met rubber, wissers en zonneband
  k.at(2.99, 1.84, 0, [0, 0, 0.412], () => { k.box('#0b0c0e', 0.03, 0.96, 2.44, 0.03, 0, 0, { r: 0.012 }); k.box(GLASS, 0.03, 0.88, 2.34, 0.04, 0, 0, { mat: 'gloss', r: 0.012 }); for (const s of [-1, 1]) k.box('#0b0c0e', 0.012, 0.016, 0.8, 0.062, -0.4, s * 0.52 - 0.2, { rot: [0.25, 0, 0], r: 0.004 }); });
  for (const s of [-1, 1]) {
    k.extrude(GLASS, [[2.24, 1.44], [3.06, 1.44], [2.74, 2.22], [2.24, 2.22]], 0.03, 0, 0, s * 1.368, { mat: 'gloss', bevel: 0.01 });
    k.box('#0d0e10', 0.012, 0.86, 0.012, 2.14, 1.02, s * 1.373, { r: 0 }); k.box('#0d0e10', 0.012, 0.8, 0.012, 3.14, 0.99, s * 1.373, { r: 0 }); k.box('#0d0e10', 1.0, 0.012, 0.012, 2.64, 0.6, s * 1.373, { r: 0 });
    k.box(DARK, 0.14, 0.03, 0.03, 2.34, 1.3, s * 1.385, { r: 0.012 });
    // spiegel
    k.box(DARK, 0.03, 0.03, 0.2, 3.02, 1.58, s * 1.46, { r: 0.01 }); k.box(DARK, 0.08, 0.26, 0.15, 3.02, 1.62, s * 1.6, { r: 0.035 }); k.box('#8fa2ad', 0.006, 0.21, 0.11, 2.977, 1.62, s * 1.6, { mat: 'counter', r: 0 });
    // koplamp met chromen rand en richtingaanwijzer
    k.box(STEEL, 0.05, 0.24, 0.5, 3.885, 0.9, s * 0.98, { mat: 'counter', r: 0.06 }); k.box('#f1f5f7', 0.03, 0.18, 0.3, 3.91, 0.9, s * 0.92, { glow: 1.55, r: 0.05 }); k.box('#e08a1e', 0.03, 0.18, 0.11, 3.91, 0.9, s * 1.14, { glow: 1.15, r: 0.04 });
    k.cyl('#e8eef0', 0.045, 0.045, 0.02, 3.965, 0.52, s * 1.02, { rot: [0, 0, Math.PI / 2], n: 14, glow: 1.2 });
  }
  // grille, embleem, bumper en kenteken
  k.box('#101113', 0.03, 0.3, 1.36, 3.9, 0.9, 0, { r: 0.03 }); for (let i = 0; i < 4; i++) k.box(STEEL, 0.02, 0.022, 1.3, 3.915, 0.79 + i * 0.072, 0, { mat: 'counter', r: 0.006 });
  k.cyl(STEEL, 0.06, 0.06, 0.02, 3.93, 0.9, 0, { rot: [0, 0, Math.PI / 2], mat: 'counter', n: 20 });
  k.box('#232528', 0.2, 0.22, 2.84, 3.86, 0.52, 0, { r: 0.07 }); k.box('#e9c12c', 0.012, 0.11, 0.5, 3.963, 0.52, 0, { r: 0 });
  k.box('#101113', 0.02, 0.07, 1.5, 3.955, 0.42, 0, { r: 0.01 });
}
function chassis(k) {
  k.box('#17181a', 6.5, 0.14, 2.3, 0.4, 0.33, 0, { r: 0.02 });
  for (const x of [-1.85, 2.72]) for (const s of [-1, 1]) {
    const o = x < 0 ? 0.075 : 0;
    k.cyl('#141517', 0.4, 0.4, 0.2, x, 0.4, s * (1.36 + o), { rot: [Math.PI / 2, 0, 0], n: 32 });
    for (const dz of [-0.085, 0.085]) k.torus('#141517', 0.352, 0.05, x, 0.4, s * (1.36 + o) + dz, { n: 10, n2: 32 });
    k.cyl('#0d0d0e', 0.3, 0.3, 0.21, x, 0.4, s * (1.365 + o), { rot: [Math.PI / 2, 0, 0], n: 24 });
    k.cyl(STEEL, 0.245, 0.27, 0.03, x, 0.4, s * (1.462 + o), { rot: [s * Math.PI / 2, 0, 0], n: 28, mat: 'metal' }); k.cyl('#9b9fa4', 0.12, 0.2, 0.03, x, 0.4, s * (1.485 + o), { rot: [s * Math.PI / 2, 0, 0], n: 24, mat: 'metal' });
    for (let i = 0; i < 6; i++) { const a = i * 1.047; k.cyl('#1a1b1d', 0.03, 0.03, 0.012, x + Math.cos(a) * 0.19, 0.4 + Math.sin(a) * 0.19, s * (1.478 + o), { rot: [Math.PI / 2, 0, 0], n: 10 }); k.cyl(STEEL, 0.012, 0.012, 0.02, x + Math.cos(a + 0.52) * 0.075, 0.4 + Math.sin(a + 0.52) * 0.075, s * (1.5 + o), { rot: [Math.PI / 2, 0, 0], n: 6, mat: 'counter' }); }
    k.cyl(STEEL, 0.045, 0.055, 0.05, x, 0.4, s * (1.5 + o), { rot: [s * Math.PI / 2, 0, 0], n: 16, mat: 'counter' });
    k.torus('#1c1d20', 0.475, 0.06, x, 0.41, s * (1.475 + o), { arc: Math.PI, n: 8, n2: 24 });
    k.box('#141517', 0.04, 0.3, 0.3, x - 0.52, 0.42, s * (1.3 + o), { r: 0.008 });
  }
  // trapje van tranenplaat, gasfles en brandstoftank
  for (const [x, y] of [[-3.3, 0.27], [-3.66, 0.13]]) { k.box('#9a9ea3', 0.36, 0.035, 0.9, x, y, 0, { mat: 'metal', r: 0.008 }); k.box('#6f7378', 0.37, 0.05, 0.03, x, y - 0.03, 0.45, { mat: 'metal', r: 0.006 }); k.box('#6f7378', 0.37, 0.05, 0.03, x, y - 0.03, -0.45, { mat: 'metal', r: 0.006 }); }
  for (const s of [-1, 1]) k.box('#2a2c30', 0.8, 0.04, 0.035, -3.42, 0.14, s * 0.47, { rot: [0, 0, 0.37], r: 0.008 });
  k.cyl('#8e9499', 0.15, 0.15, 0.5, -3.26, 0.6, 1.08, { n: 20, mat: 'gloss' }); k.sphere('#8e9499', 0.15, -3.26, 0.85, 1.08, { mat: 'gloss', n: 20, n2: 10, scale: [1, 0.6, 1] }); k.cyl('#2a2c30', 0.16, 0.16, 0.05, -3.26, 0.36, 1.08, { n: 20 }); k.cyl('#b08d3a', 0.03, 0.035, 0.09, -3.26, 0.97, 1.08, { mat: 'metal', n: 10 }); k.torus('#2a2c30', 0.09, 0.012, -3.26, 0.99, 1.08, { rot: [Math.PI / 2, 0, 0], n2: 16 });
  k.box('#1c1d20', 0.9, 0.28, 0.34, 0.5, 0.36, -1.2, { r: 0.05 });
  k.cyl('#55585c', 0.035, 0.035, 0.7, -2.9, 0.26, -1.0, { rot: [0, 0, Math.PI / 2], n: 10, mat: 'metal' });
}
function roof(k) {
  k.box('#e6e4de', 5.2, 0.09, 3.0, -0.5, 2.745, 0, { mat: 'gloss', r: 0.04, seg: 2 });
  // afvoer boven de kooklijn, dakventilator en airco
  k.cyl(STEEL, 0.12, 0.12, 0.5, 0.1, 3.02, -1.0, { mat: 'metal', n: 20 }); k.cyl(STEEL, 0.2, 0.13, 0.07, 0.1, 3.36, -1.0, { mat: 'metal', n: 20 }); k.cyl(STEEL, 0.02, 0.2, 0.06, 0.1, 3.425, -1.0, { mat: 'metal', n: 20 }); for (const a of [0, 2.1, 4.2]) k.box(STEEL, 0.015, 0.1, 0.015, 0.1 + Math.cos(a) * 0.1, 3.3, -1.0 + Math.sin(a) * 0.1, { mat: 'metal', r: 0 });
  k.box('#cfd2d5', 0.5, 0.05, 0.5, -2.3, 2.81, 0.2, { mat: 'metal', r: 0.01 }); k.box('#dcdedf', 0.58, 0.05, 0.58, -2.3, 2.9, 0.2, { rot: [0.16, 0, 0], mat: 'gloss', r: 0.02 });
  k.box('#dcdedf', 0.95, 0.24, 0.7, 1.15, 2.91, 0.1, { mat: 'gloss', r: 0.04 }); for (let i = 0; i < 6; i++) k.box('#8e9297', 0.012, 0.15, 0.6, 0.8 + i * 0.14, 2.91, 0.1, { r: 0 }); k.cyl('#2a2c30', 0.22, 0.22, 0.012, 1.15, 3.032, 0.1, { n: 24 });
  // lichtbak met de naam
  for (const x of [-1.2, 0.78]) k.box(DARK, 0.05, 0.18, 0.05, x, 2.85, 1.29, { r: 0.008 }); k.box(DARK, 2.6, 0.5, 0.09, -0.21, 3.03, 1.295, { r: 0.02 });
}

/* ---------- keuken ---------- */
function interior(k, T, W) {
  const C = COUNTER, H = C - FLOOR;
  k.box('#2c2e31', 5, 0.04, 2.8, -0.5, FLOOR - 0.02, 0, { r: 0 });
  k.box(PAPER, 5, 0.03, 2.8, -0.5, 2.665, 0, { r: 0 }); for (const x of [-1.75, 0.6]) { k.box('#d9dbdd', 1.56, 0.02, 0.22, x, 2.645, 0.05, { mat: 'metal', r: 0 }); k.box('#fff3e2', 1.5, 0.012, 0.16, x, 2.633, 0.05, { glow: 1.6, r: 0 }); }
  // wandbekleding: wit hygiënepaneel; de achterwand is betegeld
  const pan = (w, h, d, x, y, z) => k.box(WHITE, w, h, d, x, y, z, { mat: 'gloss', r: 0 });
  pan(0.02, 2.26, 2.8, 2.0, FLOOR + 1.13, 0); for (const s of [-1, 1]) pan(0.02, 2.26, 0.94, -3.0, FLOOR + 1.13, s * 0.93); pan(0.02, 0.26, 0.92, -3.0, 2.53, 0);
  pan(5, W.y0 - FLOOR, 0.02, -0.5, (W.y0 + FLOOR) / 2, 1.4); pan(5, 2.66 - W.y1, 0.02, -0.5, (2.66 + W.y1) / 2, 1.4); pan(W.x0 + 3, W.y1 - W.y0, 0.02, (W.x0 - 3) / 2, (W.y0 + W.y1) / 2, 1.4); pan(2 - W.x1, W.y1 - W.y0, 0.02, (2 + W.x1) / 2, (W.y0 + W.y1) / 2, 1.4);
  for (const s of [-1, 1]) k.box(STEEL, 0.05, 2.0, 0.06, -3.0, FLOOR + 1.0, s * 0.47, { mat: 'metal', r: 0.008 }); k.box(STEEL, 0.05, 0.06, 1.0, -3.0, 2.4, 0, { mat: 'metal', r: 0.008 });
  // spatwand achter de kooklijn: geborstelde rvs platen met naden, en een rail met keukengerei
  k.box(STEEL, 2.52, 0.84, 0.012, 0.07, C + 0.42, -1.38, { mat: 'steel', r: 0 });
  for (const x of [-0.56, 0.07, 0.7]) k.box('#6d7176', 0.006, 0.84, 0.002, x, C + 0.42, -1.373, { r: 0 });
  for (const x of [-1.19, 1.33]) k.box('#8f9398', 0.02, 0.84, 0.016, x, C + 0.42, -1.376, { mat: 'metal', r: 0.004 });
  k.cyl(STEEL, 0.008, 0.008, 1.1, -0.5, C + 0.66, -1.345, { rot: [0, 0, Math.PI / 2], mat: 'metal', n: 10 }); for (const x of [-1.02, 0.02]) k.box(STEEL, 0.014, 0.014, 0.034, x, C + 0.66, -1.36, { mat: 'metal', r: 0.003 });
  [[-0.86, 'spatel'], [-0.68, 'tang'], [-0.5, 'lepel'], [-0.2, 'doek']].forEach(([x, what]) => k.at(x, C + 0.66, -1.345, () => {
    if (what !== 'doek') { k.torus(STEEL, 0.012, 0.0025, 0, -0.012, 0, { mat: 'metal', n2: 12 }); k.box('#1d1e21', 0.02, 0.12, 0.014, 0, -0.085, 0, { r: 0.005 }); }
    if (what === 'spatel') { k.box(STEEL, 0.008, 0.07, 0.004, 0, -0.18, 0, { mat: 'metal', r: 0 }); k.box(STEEL, 0.07, 0.09, 0.003, 0, -0.26, 0, { mat: 'metal', r: 0.002 }); }
    if (what === 'tang') for (const s of [-1, 1]) k.box(STEEL, 0.012, 0.2, 0.003, s * 0.01, -0.24, 0, { rot: [0, 0, s * 0.05], mat: 'metal', r: 0 });
    if (what === 'lepel') { k.box(STEEL, 0.007, 0.13, 0.004, 0, -0.21, 0, { mat: 'metal', r: 0 }); k.sphere(STEEL, 0.034, 0, -0.295, 0.004, { mat: 'metal', scale: [1, 1, 0.4] }); }
    if (what === 'doek') { k.box('#e8e4da', 0.16, 0.24, 0.008, 0, -0.115, 0.004, { mat: 'matte', r: 0.003 }); for (const y of [-0.17, -0.2]) k.box('#9c3b32', 0.16, 0.012, 0.009, 0, y, 0.004, { mat: 'matte', r: 0 }); }
  }));
  // werkbladen met opstaande rand, rvs onderkasten en plint
  const bench = (x0, x1, z, d, s) => {
    const w = x1 - x0, cx = (x0 + x1) / 2, f = z + s * d / 2, n = Math.max(1, Math.round(w / 0.55));
    k.box(STEEL, w, 0.04, d, cx, C - 0.02, z, { mat: 'counter', r: 0.008 }); k.box(STEEL, w, 0.07, 0.02, cx, C + 0.035, z - s * (d / 2 - 0.01), { mat: 'counter', r: 0.004 });
    k.box('#b4b8bc', w, H - 0.15, d - 0.06, cx, FLOOR + 0.11 + (H - 0.15) / 2, z - s * 0.01, { mat: 'metal', r: 0.004 }); k.box('#17181a', w, 0.11, d - 0.14, cx, FLOOR + 0.055, z - s * 0.03, { r: 0 });
    for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) * w / n; k.box('#c2c5c9', w / n - 0.02, H - 0.2, 0.016, x, FLOOR + 0.13 + (H - 0.2) / 2, f - s * 0.022, { mat: 'metal', r: 0.004 }); k.box(STEEL, w / n * 0.5, 0.016, 0.022, x, C - 0.13, f - s * 0.002, { mat: 'counter', r: 0.006 }); }
  };
  bench(-2.0, 2.0, -1.04, 0.7, 1); bench(-3.0, 2.0, 1.09, 0.64, -1);
  // koelkast: rvs kast, wit van binnen, draadroosters en ledverlichting
  const F = DIM.fridge, sh = '#b4b8bc';
  for (const s of [-1, 1]) k.box(sh, 0.04, 1.96, 0.68, F.x + s * (F.w / 2 - 0.02), FLOOR + 0.98, F.z, { mat: 'metal', r: 0.004 });
  k.box(sh, F.w, 0.16, 0.7, F.x, FLOOR + 1.94, F.z + 0.01, { mat: 'metal', r: 0.006 }); for (let i = 0; i < 9; i++) k.box('#2a2c30', 0.06, 0.09, 0.01, F.x - 0.34 + i * 0.07, FLOOR + 1.94, F.z + 0.362, { r: 0 }); k.box('#7fd6a1', 0.05, 0.02, 0.01, F.x + 0.38, FLOOR + 1.94, F.z + 0.362, { glow: 1.4, r: 0 });
  k.box('#17181a', F.w, 0.1, 0.62, F.x, FLOOR + 0.05, F.z, { r: 0 }); k.box('#eef1f2', F.w - 0.08, 1.8, 0.02, F.x, FLOOR + 0.98, F.z - 0.32, { mat: 'gloss', r: 0 });
  for (let i = 0; i < F.rows; i++) { k.box('#e4e7e9', F.w - 0.08, 0.01, 0.58, F.x, F.y0 + i * F.step - 0.005, F.z, { mat: 'gloss', r: 0 }); k.box('#2b2d31', F.w - 0.08, 0.076, 0.012, F.x, F.y0 + i * F.step - 0.042, F.z + 0.278, { r: 0 }); }
  for (const s of [-1, 1]) k.box('#eaf6ff', 0.018, 1.7, 0.018, F.x + s * (F.w / 2 - 0.055), FLOOR + 1.0, F.z + 0.3, { glow: 1.35, r: 0 });
  // droog schap aan de cabinewand met rolluikkast, daaronder de pedaalemmer
  const R = DIM.rack;
  for (const s of [-1, 1]) for (const x of [R.x - 0.14, R.x + 0.13]) k.box(STEEL, 0.025, 1.3, 0.025, x, FLOOR + 1.4, s * 0.47, { mat: 'metal', r: 0.004 });
  for (let i = 0; i < R.rows; i++) { k.box('#cdd0d3', 0.3, 0.014, 0.94, R.x, R.y0 + i * R.step - 0.007, 0, { mat: 'metal', r: 0.004 }); k.box('#2b2d31', 0.012, 0.076, 0.92, R.x - 0.146, R.y0 + i * R.step - 0.042, 0, { r: 0 }); }
  k.box('#b4b8bc', 0.32, 0.14, 0.98, R.x, FLOOR + 2.07, 0, { mat: 'metal', r: 0.008 });
  const B = DIM.trash; k.cyl('#b9bcc0', 0.19, 0.18, 0.58, B.x, FLOOR + 0.29, B.z, { n: 28, mat: 'metal' }); k.cyl('#1d1e21', 0.2, 0.195, 0.05, B.x, FLOOR + 0.6, B.z, { n: 28 }); k.cyl('#101113', 0.16, 0.16, 0.012, B.x, FLOOR + 0.626, B.z, { n: 24 }); k.cyl('#1d1e21', 0.195, 0.195, 0.04, B.x, FLOOR + 0.02, B.z, { n: 28 }); k.box('#1d1e21', 0.1, 0.02, 0.08, B.x - 0.22, FLOOR + 0.03, B.z, { r: 0.006 });
  // snijplank, messenstrip en plank met het bakjesrek
  const S = DIM.board; k.box('#c79a63', 0.5, 0.032, 0.34, S.x, C + 0.016, S.z, { r: 0.012 }); k.box('#b88750', 0.5, 0.0325, 0.012, S.x, C + 0.016, S.z + 0.1, { r: 0 }); k.box('#b88750', 0.5, 0.0325, 0.012, S.x, C + 0.016, S.z - 0.09, { r: 0 });
  const P = DIM.packs; k.box(STEEL, 0.8, 0.02, 0.36, -1.6, P.y - 0.01, P.z, { mat: 'counter', r: 0.004 }); k.box('#2b2d31', 0.8, 0.07, 0.012, -1.6, P.y - 0.045, P.z + 0.176, { r: 0 }); for (const x of [-1.96, -1.24]) k.box(STEEL, 0.02, 0.16, 0.3, x, P.y - 0.1, P.z - 0.02, { mat: 'metal', r: 0.004 });
  k.box('#1d1e21', 0.5, 0.04, 0.014, -1.6, 1.62, -1.378, { r: 0.004 }); for (let i = 0; i < 4; i++) { k.box('#d5d9dc', 0.03 + (i % 2) * 0.012, 0.15 - i * 0.02, 0.003, -1.78 + i * 0.1, 1.54 + i * 0.01, -1.368, { mat: 'counter', r: 0 }); k.box('#15161a', 0.022, 0.08, 0.012, -1.78 + i * 0.1, 1.66, -1.366, { r: 0.004 }); }
  // afzuigkap met filters en verlichting
  k.box(STEEL, 2.56, 0.16, 0.7, 0.07, 2.25, -1.05, { mat: 'metal', r: 0.012 }); k.box('#b4b8bc', 1.3, 0.3, 0.42, 0.07, 2.48, -1.17, { mat: 'metal', r: 0.012 });
  for (let i = 0; i < 5; i++) { k.box('#6f7378', 0.46, 0.012, 0.4, -0.95 + i * 0.51, 2.166, -1.1, { mat: 'metal', r: 0 }); for (let j = 0; j < 6; j++) k.box('#3c3f43', 0.012, 0.006, 0.38, -1.13 + i * 0.51 + j * 0.072, 2.158, -1.1, { r: 0 }); }
  for (const x of [-0.6, 0.75]) k.box('#fff0da', 0.3, 0.01, 0.05, x, 2.165, -0.78, { glow: 1.5, r: 0 });
  // matten voor het opbouwen en de vrije plekken
  for (const x of DIM.plates.xs) { k.box('#c79a63', 0.25, 0.014, 0.31, x, C + 0.007, DIM.plates.z, { r: 0.006 }); }
  for (const x of DIM.spots.xs) k.box('#2b2d31', 0.24, 0.006, 0.28, x, C + 0.003, DIM.spots.z, { r: 0.003 });
  // gastronormbakken in het werkblad
  for (let i = 0; i < 12; i++) { const [x, z] = binPos(i); for (const s of [-1, 1]) { k.box(STEEL, 0.01, 0.075, 0.232, x + s * 0.128, C + 0.0375, z, { mat: 'counter', r: 0.003 }); k.box(STEEL, 0.266, 0.075, 0.01, x, C + 0.0375, z + s * 0.116, { mat: 'counter', r: 0.003 }); } k.box('#8d9196', 0.25, 0.006, 0.225, x, C + 0.004, z, { mat: 'metal', r: 0 }); k.box('#2b2d31', 0.25, 0.012, 0.07, x, C + 0.07, z - 0.127, { rot: [-0.75, 0, 0], r: 0 }); }
  // barhoek: plank met flessen boven blender, shaker en laptop
  k.box(STEEL, 0.82, 0.018, 0.15, -2.56, 1.99, 1.31, { mat: 'counter', r: 0.004 });
  [['#2f5a34', 0.036], ['#e9e3d2', 0.04], ['#6b3a1c', 0.038], ['#c9d7dc', 0.034], ['#a8742c', 0.04], ['#254a6b', 0.036]].forEach(([c, r], i) => { const x = -2.9 + i * 0.135; k.cyl(c, r, r, 0.17, x, 2.085, 1.31, { mat: 'gloss', n: 14 }); k.cyl(c, 0.012, r * 0.9, 0.05, x, 2.195, 1.31, { mat: 'gloss', n: 12 }); k.cyl(c, 0.012, 0.012, 0.06, x, 2.25, 1.31, { mat: 'gloss', n: 10 }); k.cyl('#1d1e21', 0.014, 0.014, 0.016, x, 2.286, 1.31, { n: 10 }); k.box(PAPER, r * 1.5, 0.07, 0.002, x, 2.08, 1.31 - r, { r: 0 }); });
  // blendervoet en hendelplaat
  const BL = DIM.blender; k.cyl('#1b1c1f', 0.075, 0.095, 0.115, BL.x, C + 0.0575, BL.z, { n: 24 }); k.cyl(STEEL, 0.02, 0.02, 0.012, BL.x, C + 0.05, BL.z - 0.09, { rot: [Math.PI / 2, 0, 0], mat: 'counter', n: 14 });
  k.box(STEEL, 0.07, 0.3, 0.012, DIM.lever.x, DIM.lever.y + 0.02, 1.385, { mat: 'metal', r: 0.004 }); k.box('#1d1e21', 0.02, 0.2, 0.012, DIM.lever.x, DIM.lever.y + 0.04, 1.378, { r: 0 });
  void T;
}
function appliances(k) {
  const C = COUNTER, knob = (x, y, z) => { k.cyl('#17181a', 0.022, 0.026, 0.03, x, y, z, { rot: [Math.PI / 2, 0, 0], n: 14 }); k.box('#d9dbdd', 0.004, 0.02, 0.004, x, y + 0.006, z + 0.016, { r: 0 }); };
  // gasgrill: rvs behuizing, gietijzeren rooster boven gloeiende branders
  const G = DIM.grill; k.box('#b4b8bc', 1.14, 0.1, 0.64, G.x, C + 0.05, G.z, { mat: 'metal', r: 0.008 }); k.box('#0e0e0f', 1.06, 0.02, 0.56, G.x, C + 0.092, G.z, { r: 0 }); k.box('#ff5a1c', 1.02, 0.004, 0.52, G.x, C + 0.094, G.z, { glow: 0.62, r: 0 });
  for (let i = 0; i < 24; i++) k.box('#1b1b1d', 0.014, 0.014, 0.56, G.x - 0.515 + i * 0.0448, G.y - 0.007, G.z, { r: 0.003 }); for (const z of [-0.27, 0, 0.27]) k.box('#1b1b1d', 1.06, 0.012, 0.016, G.x, G.y - 0.012, G.z + z, { r: 0.003 });
  for (let i = 0; i < 3; i++) knob(G.x - 0.36 + i * 0.36, C + 0.05, G.z + 0.325);
  // fornuis: twee branders met pannendragers en pannen vol water
  const P = DIM.pots; k.box('#b4b8bc', 0.72, 0.06, 0.64, 0.4, C + 0.03, G.z, { mat: 'metal', r: 0.008 }); k.box('#141415', 0.66, 0.006, 0.5, 0.4, C + 0.062, P.z - 0.02, { r: 0 });
  for (const x of P.xs) {
    k.cyl('#1b1b1d', 0.05, 0.06, 0.012, x, C + 0.067, P.z, { n: 18 }); k.torus('#3f7df0', 0.062, 0.005, x, C + 0.07, P.z, { rot: [Math.PI / 2, 0, 0], n: 5, n2: 20, glow: 1.7 });
    for (const a of [0, Math.PI / 2]) k.box('#1b1b1d', 0.3, 0.012, 0.014, x, P.y - 0.006, P.z, { rot: [0, a, 0], r: 0.003 });
    k.cyl('#c9ccd0', 0.13, 0.126, 0.16, x, P.y + 0.08, P.z, { mat: 'metal', n: 32 }); k.torus('#d6d9dc', 0.128, 0.005, x, P.y + 0.16, P.z, { rot: [Math.PI / 2, 0, 0], mat: 'counter', n: 6, n2: 32 });
    for (const s of [-1, 1]) { k.box('#c9ccd0', 0.05, 0.012, 0.07, x + s * 0.15, P.y + 0.125, P.z, { mat: 'metal', r: 0.005 }); }
    knob(x, C + 0.03, G.z + 0.325);
  }
  // frituur: dubbele bak met olie, ophangbeugel en bediening
  const F = DIM.fryer, fx = (F.xs[0] + F.xs[1]) / 2;
  k.box('#b4b8bc', 0.48, 0.2, 0.6, fx, C + 0.1, G.z + 0.01, { mat: 'metal', r: 0.008 }); k.box('#c2c5c9', 0.48, 0.2, 0.05, fx, C + 0.3, G.z - 0.27, { mat: 'metal', r: 0.008 });
  for (const x of F.xs) { k.box('#231808', 0.19, 0.012, 0.36, x, C + 0.197, F.z + 0.01, { r: 0 }); k.box('#b9791a', 0.184, 0.006, 0.354, x, C + 0.203, F.z + 0.01, { mat: 'gloss', r: 0 }); knob(x - 0.03, C + 0.1, G.z + 0.312); k.box('#e2701c', 0.018, 0.018, 0.006, x + 0.05, C + 0.1, G.z + 0.312, { glow: 1.5, r: 0 }); }
  // pizzaoven: twee etages met steen
  const O = DIM.oven, d = 0.66, z = -1.04, body = '#232528';
  for (const s of [-1, 1]) k.box(body, 0.05, 0.64, d, O.x + s * 0.285, C + 0.32, z, { r: 0.008 }); k.box(body, 0.62, 0.64, 0.04, O.x, C + 0.32, z - d / 2 + 0.02, { r: 0.006 });
  for (const [y, h] of [[0, 0.07], [0.27, 0.08], [0.55, 0.09]]) k.box(body, 0.62, h, d, O.x, C + y + h / 2, z, { r: 0.008 });
  for (const y of O.ys) { k.box('#b5a58c', 0.52, 0.008, 0.6, O.x, y - 0.002, z, { r: 0 }); k.box(STEEL, 0.62, 0.014, 0.02, O.x, y - 0.012, z + d / 2 + 0.004, { mat: 'counter', r: 0.004 }); }
  k.box(STEEL, 0.62, 0.05, 0.012, O.x, C + 0.6, z + d / 2 + 0.002, { mat: 'metal', r: 0.004 }); knob(O.x - 0.2, C + 0.305, z + d / 2 + 0.002); knob(O.x + 0.2, C + 0.305, z + d / 2 + 0.002);
  k.cyl(PAPER, 0.03, 0.03, 0.008, O.x, C + 0.305, z + d / 2 + 0.004, { rot: [Math.PI / 2, 0, 0], n: 18 }); k.box('#b3382c', 0.003, 0.022, 0.003, O.x + 0.006, C + 0.312, z + d / 2 + 0.009, { rot: [0, 0, -0.6], r: 0 });
}

/* ---------- texturen ---------- */
function vinyl(c, w, h) {
  c.fillStyle = '#5b5e62'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { const v = 60 + Math.random() * 80; c.fillStyle = `rgba(${v},${v},${v + 4},${0.25 + Math.random() * 0.4})`; c.fillRect(Math.random() * w, Math.random() * h, 1.6, 1.6); }
}
function tiles(c, w, h) {
  c.fillStyle = '#c9c8c2'; c.fillRect(0, 0, w, h);
  for (let r = 0; r < 2; r++) for (let i = -1; i < 2; i++) { const x = i * w + (r ? w / 2 : 0) + 3, y = r * h / 2 + 3, g = c.createLinearGradient(0, y, 0, y + h / 2); g.addColorStop(0, '#f6f5f1'); g.addColorStop(1, '#eceae4'); c.fillStyle = g; c.beginPath(); c.roundRect(x, y, w - 6, h / 2 - 6, 5); c.fill(); }
}
/** Belettering op de lak: naam groot, ondertitel klein. Doorzichtige achtergrond. */
function lettering(T, w, h, big) {
  return canvasTexture(w, h, (c) => {
    c.fillStyle = PAPER; c.textBaseline = 'middle';
    if (big) { c.textAlign = 'center'; c.font = font(250, 700); c.letterSpacing = '-4px'; c.fillText(T.name, w / 2, h * 0.44); c.font = font(54, 500); c.letterSpacing = '22px'; c.globalAlpha = 0.85; c.fillText('STREETFOOD · VERS BEREID', w / 2, h * 0.8); c.fillRect(w / 2 - 130, h * 0.66, 260, 5); }
    else { c.textAlign = 'left'; c.font = font(150, 700); c.letterSpacing = '-2px'; c.fillText(T.name, 700, h * 0.56); const x = 700 + c.measureText(T.name).width + 70; c.fillRect(x, h * 0.3, 5, h * 0.5); c.font = font(46, 500); c.letterSpacing = '10px'; c.globalAlpha = 0.85; c.fillText('STREETFOOD', x + 50, h * 0.43); c.fillText('VERS BEREID', x + 50, h * 0.69); }
  });
}
function drawMenu(c, T, player, country) {
  const w = 512, h = 780, P = 38; c.fillStyle = PAPER; c.fillRect(0, 0, w, h); c.textBaseline = 'middle'; c.letterSpacing = '0px';
  c.fillStyle = INK; c.fillRect(0, 0, w, 112); c.fillStyle = T.light; c.fillRect(P, 82, 44, 4);
  c.fillStyle = PAPER; c.textAlign = 'left'; c.font = font(46, 700); c.fillText('Menu', P, 48); c.textAlign = 'right'; c.font = font(20, 500); c.globalAlpha = 0.7; c.letterSpacing = '3px'; c.fillText(T.name.toUpperCase(), w - P, 50); c.globalAlpha = 1; c.letterSpacing = '0px';
  const recipes = player?.recipes ?? [], drinks = [...(player?.drinks ?? []).map((d) => ({ name: d.name, price: d.price, soldOut: d.soldOut })), ...Object.keys(country?.drinks ?? {}).map((id) => ({ name: country.drinks[id].name, price: player?.drinkPrices?.[id] ?? country.drinks[id].defaultPrice }))];
  const rows = recipes.length + drinks.length, lh = Math.min(50, (h - 112 - 2 * 62 - 20) / Math.max(1, rows)), fs = Math.min(29, lh * 0.62); let y = 112;
  const head = (t) => { y += 40; c.fillStyle = '#8b8d91'; c.textAlign = 'left'; c.font = font(17, 600); c.letterSpacing = '3px'; c.fillText(t, P, y); c.letterSpacing = '0px'; y += 22; c.fillStyle = '#dcdad5'; c.fillRect(P, y - 4, w - 2 * P, 1); };
  const line = (r) => { y += lh / 2; c.globalAlpha = r.soldOut ? 0.38 : 1; c.fillStyle = INK; c.textAlign = 'left'; c.font = font(fs, 600); c.fillText(r.name, P, y, w - 2 * P - 120); c.textAlign = 'right'; c.font = font(fs, 500); c.fillText(r.soldOut ? 'op' : euro(r.price), w - P, y); c.globalAlpha = 1; y += lh / 2; };
  head('ETEN'); recipes.forEach(line);
  if (!recipes.length) { y += 26; c.fillStyle = '#8b8d91'; c.textAlign = 'left'; c.font = font(24, 500); c.fillText('Vandaag nog niets op de kaart', P, y); y += 26; }
  head('DRINKEN'); drinks.forEach(line);
}
function drawTill(c, t) {
  if (t?.total == null) t = null;
  const w = 420, h = 240; c.fillStyle = '#101216'; c.fillRect(0, 0, w, h); c.textBaseline = 'middle'; c.fillStyle = '#1b1e24'; c.fillRect(0, 0, w, 44); c.fillStyle = '#9aa0a8'; c.textAlign = 'left'; c.font = font(20, 600); c.fillText('Kassa', 20, 23);
  if (!t) { c.fillStyle = '#5d636c'; c.textAlign = 'center'; c.font = font(26, 500); c.fillText('Wacht op betaling', w / 2, 140); return; }
  [['Totaal', t.total, 92], ['Ontvangen', t.paid, 144], ['Terug', Math.max(0, t.paid - t.total), 198]].forEach(([l, v, y], i) => { c.fillStyle = i === 2 ? '#7fd6a1' : '#e8eaed'; c.font = font(i === 2 ? 34 : 28, i === 2 ? 700 : 500); c.textAlign = 'left'; c.fillText(l, 20, y); c.textAlign = 'right'; c.fillText(euro(v), w - 20, y); });
  c.fillStyle = '#2a2e35'; c.fillRect(20, 170, w - 40, 1);
}
/** Scherm van de laptop: klein dashboard dat uitnodigt om te klikken. */
function drawLaptop(c, T, info) {
  const w = 512, h = 320; c.fillStyle = PAPER; c.fillRect(0, 0, w, h); c.textBaseline = 'middle'; c.letterSpacing = '0px';
  c.fillStyle = INK; c.fillRect(0, 0, w, 50); c.fillStyle = PAPER; c.textAlign = 'left'; c.font = font(22, 700); c.fillText('Truckbeheer', 22, 26); c.textAlign = 'right'; c.font = font(18, 500); c.globalAlpha = 0.7; c.fillText(T.name, w - 22, 26); c.globalAlpha = 1;
  ['Vandaag', 'Inkoop', 'Menu'].forEach((t, i) => { c.fillStyle = i ? '#8b8d91' : INK; c.textAlign = 'left'; c.font = font(19, 600); c.fillText(t, 22 + i * 118, 80); if (!i) { c.fillStyle = T.main; c.fillRect(22, 96, 78, 3); } }); c.fillStyle = '#dcdad5'; c.fillRect(0, 99, w, 1);
  [['Saldo', info ? euro(info.money) : '–'], ['Gerechten', info ? String(info.recipes) : '–'], ['Drankjes', info ? String(info.drinks) : '–']].forEach(([l, v], i) => { const x = 22 + i * 160; c.fillStyle = '#ffffff'; c.strokeStyle = '#dcdad5'; c.lineWidth = 1; c.beginPath(); c.roundRect(x, 120, 148, 96, 8); c.fill(); c.stroke(); c.fillStyle = '#8b8d91'; c.textAlign = 'left'; c.font = font(16, 500); c.fillText(l, x + 14, 146); c.fillStyle = INK; c.font = font(i ? 34 : 27, 700); c.fillText(v, x + 14, 186, 124); });
  c.fillStyle = T.main; c.beginPath(); c.roundRect(22, 240, w - 44, 56, 8); c.fill(); c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.font = font(22, 600); c.fillText('Klik om inkoop en menu te openen', w / 2, 269);
}
