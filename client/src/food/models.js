import * as THREE from 'three';
import { Kit, model, canvasTexture } from '../core/kit.js';
import { MATERIALS } from '../core/materials.js';
import { makeRng } from '../core/rng.js';
import mexico from './mexico.js';

const SHAPES = { mexico };
let shapes = mexico, country = null;
/** Kies de modellen van het actieve land. */
export function useCountry(c) { country = c; shapes = SHAPES[c.id]; cache.clear(); }

const cache = new Map();
/** Bouw een model één keer en geef daarna goedkope kopieën (gedeelde geometrie). */
function cached(key, fn, opts) {
  if (!cache.has(key)) cache.set(key, model(fn, opts));
  return cache.get(key).clone();
}
const seed = (s) => [...s].reduce((a, c) => a * 31 + c.charCodeAt(0), 7);

export const rawModel = (id) => cached(`raw:${id}`, (k) => shapes[id].raw(k));
export const pileModel = (id, v = 0) => cached(`pile:${id}:${v}`, (k) => shapes[id].pile(k, makeRng(seed(id) + v)));

/** Bakje in het werkblad, gevuld naar het aantal porties. */
export function binFill(id, n) {
  const level = Math.min(3, Math.ceil(n / 3));
  return cached(`bin:${id}:${level}`, (k) => { const r = makeRng(seed(id)); for (let l = 0; l < level; l++) for (const [x, z] of [[-0.045, -0.035], [0.045, 0.035], [0.045, -0.035], [-0.045, 0.035]].slice(0, id === country.base ? 1 : 4)) k.at(id === country.base ? 0 : x, l * 0.018, id === country.base ? 0 : z, [0, r() * 6, 0], () => shapes[id].pile(k, r)); }, { cast: false });
}

export function drinkModel(id) {
  const d = shapes.$drinks[id];
  return cached(`drink:${id}`, (k) => {
    k.cyl(d.fill, 0.034, 0.026, 0.115, 0, 0.063, 0, { n: 14, mat: 'gloss' });
    k.cyl('#ffffff', 0.038, 0.029, 0.135, 0, 0.0685, 0, { n: 14, mat: 'glass', open: true });
    k.cyl('#e9f1f2', 0.029, 0.029, 0.006, 0, 0.003, 0, { n: 14 });
    for (const [x, z] of [[0.012, 0.012], [-0.014, -0.006], [0.006, -0.016]]) k.box('#eef7f8', 0.016, 0.016, 0.016, x, 0.12, z, { rot: [x * 30, z * 30, 0.4], r: 0.003, mat: 'gloss' });
    k.cyl('#d8432f', 0.0035, 0.0035, 0.15, -0.012, 0.115, 0.012, { rot: [0.12, 0, 0.18], n: 6 });
    d.top(k);
  });
}

/** Stuk op de grill: twee helften met een eigen, kleurbaar materiaal. */
export function grillModel(id) {
  const g = new THREE.Group(); g.userData.mats = [];
  for (const top of [false, true]) {
    const part = cached(`half:${id}:${top}`, (k) => shapes[id].half(k, top));
    const mat = MATERIALS.matte.clone(); mat.roughness = 0.55;
    part.traverse((o) => { if (o.isMesh) o.material = mat; });
    g.userData.mats.push(mat); g.add(part);
  }
  return g;
}
const RAW = new THREE.Color(1, 1, 1), BURNT = new THREE.Color(0.07, 0.06, 0.06), CRUST = new THREE.Color(0.035, 0.018, 0.006), tint = new THREE.Color();
/** Kleur een helft naar gaartijd: rauw, bruin gegrild, zwart. */
export function cookColor(mat, t, def, id) {
  tint.fromArray(shapes[id].cooked);
  const k = Math.min(1, t / def.done) ** 1.3, over = Math.min(1, Math.max(0, (t - def.done) / (def.burn - def.done))) ** 2.2;
  mat.color.copy(RAW).lerp(tint, k).lerp(BURNT, over);
  mat.emissive.copy(CRUST).multiplyScalar(k * (1 - over));
}

/** Gerecht: taco (met bodem) of kom, laag voor laag opgebouwd in de volgorde van de speler. */
const TRAY = { karton: ['#fff0d6', '#d8432f'], palm: ['#b98a4e', '#8f6331'], luxe: ['#f7f3ea', '#2456b8'] };
/** Bakje (of servet als `pack` null is) waar het eten in ligt. */
function tray(k, pack) {
  if (!pack) { k.box('#fbf6ec', 0.19, 0.003, 0.15, 0, 0.002, 0, { r: 0, rot: [0, 0.12, 0] }); k.box('#eee2cd', 0.15, 0.003, 0.15, 0, 0.005, 0, { r: 0, rot: [0, 0.8, 0] }); return; }
  const [a, b] = TRAY[pack];
  if (pack === 'luxe') { k.cyl(a, 0.112, 0.072, 0.02, 0, 0.011, 0, { n: 26, mat: 'gloss' }); k.torus(b, 0.11, 0.0055, 0, 0.022, 0, { rot: [Math.PI / 2, 0, 0], n: 6, n2: 30, mat: 'gloss' }); for (let i = 0; i < 12; i++) { const t = (i / 12) * 6.283; k.sphere(i % 2 ? '#f0a52e' : b, 0.008, Math.cos(t) * 0.097, 0.0215, Math.sin(t) * 0.097, { n: 6, n2: 4, scale: [1, 0.3, 1], mat: 'gloss' }); } return; }
  k.box(a, 0.2, 0.008, 0.14, 0, 0.004, 0, { r: 0.003 });
  for (const s of [-1, 1]) { k.box(b, 0.2, 0.024, 0.006, 0, 0.014, s * 0.07, { r: 0.002, rot: [s * 0.35, 0, 0] }); k.box(pack === 'palm' ? b : a, 0.006, 0.024, 0.14, s * 0.1, 0.014, 0, { r: 0.002, rot: [0, 0, -s * 0.35] }); }
  if (pack === 'palm') for (let i = 0; i < 6; i++) k.box('#a3763c', 0.19, 0.002, 0.003, 0, 0.009, -0.055 + i * 0.022, { r: 0 });
}
export const packModel = (id) => cached(`pack:${id}`, (k) => tray(k, id));

export function dishModel(ings, spoiled = false, pack = 'karton') {
  if (!ings.length) return packModel(pack);
  const key = `dish:${ings.join(',')}:${spoiled}:${pack}`;
  return cached(key, (k) => {
    const r = makeRng(3), base = country.base, rest = ings.filter((i) => i !== base);
    tray(k, pack);
    if (ings.includes(base)) {
      k.at(0, 0.052, 0, () => {
        // gevouwen tortilla: twee halve cirkels die onderaan samenkomen
        for (const s of [-1, 1]) { const half = new THREE.Shape(); half.absarc(0, 0, 0.082, 0, Math.PI); k.extrude(s > 0 ? '#edc77e' : '#e4b865', half, 0.007, 0, -0.036, s * 0.013, { rot: [s * 0.36, 0, 0], curve: 12 }); }
        k.cyl('#e4b865', 0.016, 0.016, 0.15, 0, -0.034, 0, { rot: [0, 0, Math.PI / 2], n: 9 });
        for (let i = 0; i < 9; i++) k.cyl('#c98f45', 0.007, 0.007, 0.0015, -0.055 + r() * 0.11, -0.02 + r() * 0.045, 0.027 + 0.012 * r(), { rot: [Math.PI / 2 + 0.36, 0, 0], n: 6 });
        rest.forEach((id, i) => { for (const x of [-0.036, 0.004, 0.042]) k.at(x + (i % 2) * 0.008, -0.008 + i * 0.013, (i % 2 ? 1 : -1) * 0.004, [0, r() * 6, 0], () => shapes[id].pile(k, r), [0.52, 0.8, 0.52]); });
      });
    } else {
      k.cyl(pack === 'luxe' ? '#2456b8' : pack === 'palm' ? '#a3763c' : '#0f8c80', 0.075, 0.046, 0.05, 0, 0.033, 0, { n: 18, mat: 'gloss' }); k.torus('#fff0d6', 0.074, 0.004, 0, 0.058, 0, { rot: [Math.PI / 2, 0, 0], n: 5, n2: 20 }); k.cyl('#f0dcb0', 0.068, 0.068, 0.004, 0, 0.055, 0, { n: 16 });
      rest.forEach((id, i) => { const a = (i / Math.max(rest.length, 3)) * 6.283; k.at(Math.cos(a) * 0.034, 0.056, Math.sin(a) * 0.034, [0, r() * 6, 0], () => shapes[id].pile(k, r), 0.72); });
    }
    if (spoiled) for (let i = 0; i < 9; i++) k.rock(i % 2 ? '#7b8f3a' : '#5a6b2a', 0.011, (r() - 0.5) * 0.12, 0.075 + r() * 0.02, (r() - 0.5) * 0.06);
  });
}

/* ---------- geld ---------- */
const NOTE = { 5000: ['#e08a3c', '#fbe0b8'], 2000: ['#4a8fd0', '#d5e8fa'], 1000: ['#d9606a', '#fbdcd8'], 500: ['#7f9a94', '#e3ede6'] };
const noteMats = new Map();
function noteMat(v) {
  if (!noteMats.has(v)) {
    const [c, l] = NOTE[v];
    noteMats.set(v, new THREE.MeshStandardMaterial({ roughness: 0.8, map: canvasTexture(256, 136, (g, w, h) => { // speelgeld: eigen ontwerp
      g.fillStyle = l; g.fillRect(0, 0, w, h); g.strokeStyle = c; g.lineWidth = 10; g.strokeRect(9, 9, w - 18, h - 18); g.fillStyle = c; g.beginPath(); g.arc(w * 0.72, h / 2, 34, 0, 7); g.fill();
      g.fillStyle = l; for (let i = 0; i < 8; i++) { g.save(); g.translate(w * 0.72, h / 2); g.rotate(i * 0.785); g.fillRect(-3, -27, 6, 14); g.restore(); } g.beginPath(); g.arc(w * 0.72, h / 2, 9, 0, 7); g.fill();
      g.fillStyle = c; g.font = '70px "Lilita One"'; g.textBaseline = 'middle'; g.fillText(String(v / 100), 26, h / 2 + 4);
    }) }));
  }
  return noteMats.get(v);
}
const noteGeo = new THREE.BoxGeometry(0.125, 0.0015, 0.066);
const coinMats = new Map();
export function moneyModel(v) {
  if (v >= 500) { const m = new THREE.Mesh(noteGeo, noteMat(v)); m.castShadow = true; return m; }
  const rad = { 200: 0.0235, 100: 0.0215, 50: 0.019 }[v];
  if (!coinMats.has(v)) {
    const [rim, mid] = { 200: ['#cfd3da', '#f0bf4a'], 100: ['#f0bf4a', '#cfd3da'], 50: ['#e8b03c', '#f7cf6a'] }[v];
    coinMats.set(v, new THREE.MeshStandardMaterial({ metalness: 0.45, roughness: 0.4, map: canvasTexture(128, 128, (g) => { g.fillStyle = rim; g.fillRect(0, 0, 128, 128); g.fillStyle = mid; g.beginPath(); g.arc(64, 64, 46, 0, 7); g.fill(); g.fillStyle = '#4a3020'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${v === 50 ? 50 : 72}px "Lilita One"`; g.fillText(v === 50 ? '50' : String(v / 100), 64, 68); }) }));
  }
  const g = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, 0.004, 18), coinMats.get(v)); g.castShadow = true; return g;
}
/** Een hand vol geld, netjes uitgespreid. */
export function moneyPile(coins) {
  const g = new THREE.Group(), notes = coins.filter((c) => c >= 500), cs = coins.filter((c) => c < 500);
  notes.forEach((v, i) => { const m = moneyModel(v); m.position.set(-0.02 + i * 0.018, 0.002 + i * 0.002, -0.02 + i * 0.012); m.rotation.y = 0.15 - i * 0.16; g.add(m); });
  cs.forEach((v, i) => { const m = moneyModel(v); m.position.set(-0.05 + (i % 4) * 0.045, 0.004 + notes.length * 0.002 + Math.floor(i / 4) * 0.004, 0.05 + Math.floor(i / 4) * 0.012); m.rotation.y = 1.57 + i; g.add(m); });
  return g;
}

/** Model voor iets dat iemand in de hand heeft of heeft neergezet. */
export function itemModel(h) {
  if (h.k === 'unit') {
    if (h.cook[0] + h.cook[1] > 0) { const g = grillModel(h.ing), d = country.ingredients[h.ing]; g.userData.mats.forEach((m, i) => cookColor(m, h.cook[i], d, h.ing)); return g; }
    if (h.cut) { const g = new THREE.Group(); for (const [x, z, v] of [[-0.03, 0, 0], [0.035, 0.015, 1]]) { const p = pileModel(h.ing, v); p.position.set(x, 0, z); g.add(p); } return g; }
    return rawModel(h.ing);
  }
  if (h.k === 'portion') return pileModel(h.ing);
  if (h.k === 'batch') return cached(`batch:${h.ing}`, (k) => { const r = makeRng(9); k.at(0, 0, 0, () => shapes[h.ing].pile(k, r), 1.3); for (let i = 0; i < 8; i++) k.rock('#6b7a30', 0.013, (r() - 0.5) * 0.09, 0.035, (r() - 0.5) * 0.09); });
  if (h.k === 'dish') return dishModel(h.ings, h.spoiled, h.pack ?? null);
  if (h.k === 'pack') return packModel(h.id);
  if (h.k === 'drink') return drinkModel(h.id);
  return moneyPile(h.coins);
}

/** Render alle producten als plaatje voor de UI. */
export function renderIcons(c) {
  const icons = {}, S = 176, r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setSize(S, S, false); r.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.01, 5);
  const key = new THREE.DirectionalLight(0xffe2b8, 3.4); key.position.set(1, 2, 1.6);
  scene.add(key, new THREE.HemisphereLight(0xffffff, 0xd9a070, 2.1));
  const shot = (obj) => {
    scene.add(obj); const b = new THREE.Box3().setFromObject(obj), ctr = b.getCenter(new THREE.Vector3()), rad = b.getSize(new THREE.Vector3()).length() / 2;
    cam.position.copy(ctr).add(new THREE.Vector3(0.45, 0.72, 1).normalize().multiplyScalar(rad / Math.sin(0.21) * 0.93)); cam.lookAt(ctr); r.render(scene, cam); scene.remove(obj);
    return r.domElement.toDataURL('image/png');
  };
  for (const id in c.ingredients) icons[id] = shot(rawModel(id));
  for (const id in c.drinks) icons[id] = shot(drinkModel(id));
  for (const id of Object.keys(TRAY)) icons[id] = shot(packModel(id));
  icons.dish = (ings, pack = 'karton') => (icons[`d:${ings.join()}:${pack}`] ??= shot(dishModel(ings, false, pack)));
  return icons;
}
export { Kit };
