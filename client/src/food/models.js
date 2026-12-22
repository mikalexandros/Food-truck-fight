import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BAKE, PACKS } from '@shared/config.js';
import { Kit, canvasTexture } from '../core/kit.js';
import { MATERIALS } from '../core/materials.js';
import { makeRng } from '../core/rng.js';

// De ingrediëntvormen staan in streetfood.js. Ontbreekt het bestand of een vorm, dan valt het model terug op een neutrale vorm.
const found = import.meta.glob('./streetfood.js', { eager: true });
const SHAPES = { streetfood: Object.values(found)[0]?.default ?? {} };
let shapes = SHAPES.streetfood, country = null;
/** Kies de modellen van het actieve land. */
export function useCountry(c) { country = c; shapes = SHAPES[c.id] ?? {}; cache.clear(); }

const TAU = Math.PI * 2;
const def = (id) => country?.ingredients[id] ?? {};
const hex = (id, fallback = '#b9b2a6') => def(id).color ?? fallback;
const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
const seed = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);

/** Neutrale vorm in de kleur uit de catalogus, voor een ingrediënt zonder eigen model. */
const neutral = (c) => ({
  cooked: [0.55, 0.42, 0.28],
  raw: (k) => k.sphere(c, 0.045, 0, 0.033, 0, { scale: [1.15, 0.74, 1], n: 18, n2: 12 }),
  pile: (k, r) => { for (let i = 0; i < 8; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 0.036; k.sphere(c, 0.011 + r() * 0.004, Math.cos(a) * d, 0.012 + r() * 0.014, Math.sin(a) * d, { scale: [1.2, 0.7, 1], n: 8, n2: 6 }); } },
  half: (k, top) => k.cyl(c, 0.05, 0.05, 0.014, 0, top ? 0.021 : 0.007, 0, { n: 18 }),
});
const fallback = new Map();
function shape(id) {
  if (!fallback.has(id)) fallback.set(id, { ...neutral(hex(id)), ...(shapes[id] ?? {}) });
  return fallback.get(id);
}

/* ---------- bouwen ---------- */
const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
/** Eigen materialen naast die uit core/materials.js. */
const LOCAL = {
  sauce: std({ roughness: 0.3 }),            // saus, gesmolten kaas, smoothie
  liquid: std({ roughness: 0.1 }),           // heldere drank
  crust: std({ roughness: 0.7 }),            // brood en deeg
  paper: std({ roughness: 0.97 }),           // karton en papier
  wood: std({ roughness: 0.46 }),            // gelakt bamboe
  can: std({ roughness: 0.3, metalness: 0.55, envMapIntensity: 1 }),
  clear: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.26, depthWrite: false, envMapIntensity: 1.3 }),
};
function build(fn, { cast = true } = {}) {
  const kit = new Kit(), group = new THREE.Group(); fn(kit);
  for (const [key, list] of kit.parts) {
    const see = key === 'glass' || key === 'clear' || key === 'glow', mesh = new THREE.Mesh(mergeGeometries(list), LOCAL[key] ?? MATERIALS[key] ?? MATERIALS.matte);
    mesh.castShadow = cast && !see; mesh.receiveShadow = !see; if (key === 'glass' || key === 'clear') mesh.renderOrder = 2;
    group.add(mesh); list.forEach((g) => g.dispose());
  }
  return group;
}
const cache = new Map();
/** Bouw een model één keer en geef daarna goedkope kopieën (gedeelde geometrie). */
function cached(key, fn, opts) {
  if (!cache.has(key)) cache.set(key, build(fn, opts));
  return cache.get(key).clone();
}
/** Kleur alles wat `fn` toevoegt bij met `f(kleur, rng)`: verbrand, bedorven. */
function tinted(k, fn, f) {
  const before = new Map([...k.parts].map(([key, l]) => [key, l.length])), r = makeRng(5), c = new THREE.Color();
  fn();
  for (const [key, list] of k.parts) for (const g of list.slice(before.get(key) ?? 0)) {
    const col = g.attributes.color, amt = r();
    for (let i = 0; i < col.count; i++) { c.fromBufferAttribute(col, i); f(c, amt); col.setXYZ(i, c.r, c.g, c.b); }
  }
}
const lathe = (k, color, pts, o = {}) => k.add(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), o.n ?? 32), color, o.x ?? 0, o.y ?? 0, o.z ?? 0, { smooth: true, ...o });
const dome = (k, color, r, x, y, z, o = {}) => k.add(new THREE.SphereGeometry(r, 22, 9, 0, TAU, 0, Math.PI / 2), color, x, y, z, { smooth: true, ...o });
const capsule = (k, color, r, len, x, y, z, o = {}) => k.add(new THREE.CapsuleGeometry(r, len, 5, 12), color, x, y, z, { smooth: true, ...o });
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _e = new THREE.Euler();
/** Dun staafje van punt p naar punt q. */
function tube(k, color, p, q, rad, o = {}) {
  _a.set(...p); _b.set(...q); const len = _a.distanceTo(_b); if (len < 1e-5) return;
  _e.setFromQuaternion(_q.setFromUnitVectors(_up, _b.sub(_a).normalize()));
  k.cyl(color, rad, rad, len, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, { rot: [_e.x, _e.y, _e.z], n: 6, ...o });
}
/** Straaltje saus in zigzag over een oppervlak met hoogte `hf(x, z)`. */
function drizzle(k, color, R, hf, o = {}) {
  const n = o.lines ?? 6, pts = [], rad = o.rad ?? 0.0027;
  for (let i = 0; i <= n; i++) { const x = -R + (2 * R * i) / n, z = (i % 2 ? 1 : -1) * Math.sqrt(Math.max(0, R * R - x * x)) * 0.8 * (o.wide ?? 1); pts.push([x, z]); }
  for (let i = 1; i < pts.length; i++) for (let s = 0; s < 4; s++) {
    const p = (t) => { const x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, z = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t; return [x, hf(x, z) + rad * 0.6, z]; };
    const a = p(s / 4), b = p((s + 1) / 4); tube(k, color, a, b, rad, { mat: 'sauce' }); k.sphere(color, rad, ...b, { n: 6, n2: 4, mat: 'sauce' });
  }
}
const topping = (k, id, r, x, y, z, s) => k.at(x, y, z, [0, r() * TAU, 0], () => shape(id).pile(k, r), s);
/** Plekken voor n soorten beleg: één in het midden, anders in een kring. */
const ring = (n, rad, i) => (n === 1 ? [0, 0] : [Math.cos((i / n) * TAU + 0.5) * rad, Math.sin((i / n) * TAU + 0.5) * rad]);

export const rawModel = (id) => cached(`raw:${id}`, (k) => shape(id).raw(k));
export const pileModel = (id, v = 0) => cached(`pile:${id}:${v}`, (k) => shape(id).pile(k, makeRng(seed(id) + v)));

const FLAT = ['tortilla', 'pizzabodem'];
/** Bakje in het werkblad, gevuld naar het aantal porties. */
export function binFill(id, n) {
  const level = Math.min(3, Math.ceil(n / 3)), one = FLAT.includes(id);
  return cached(`bin:${id}:${level}`, (k) => { const r = makeRng(seed(id)); for (let l = 0; l < level; l++) for (const [x, z] of [[-0.045, -0.035], [0.045, 0.035], [0.045, -0.035], [-0.045, 0.035]].slice(0, one ? 1 : 4)) k.at(one ? 0 : x, l * 0.018, one ? 0 : z, [0, r() * 6, 0], () => shape(id).pile(k, r)); }, { cast: false });
}

/** Stuk op de grill: twee helften met een eigen, kleurbaar materiaal. */
export function grillModel(id) {
  const g = new THREE.Group(); g.userData.mats = [];
  for (const top of [false, true]) {
    const part = cached(`half:${id}:${top}`, (k) => shape(id).half(k, top));
    const mat = MATERIALS.matte.clone(); mat.roughness = 0.55;
    part.traverse((o) => { if (o.isMesh) o.material = mat; });
    g.userData.mats.push(mat); g.add(part);
  }
  return g;
}
const RAW = new THREE.Color(1, 1, 1), BURNT = new THREE.Color(0.07, 0.06, 0.06), CRUST = new THREE.Color(0.035, 0.018, 0.006), tint = new THREE.Color();
/** Kleur een helft naar gaartijd: rauw, bruin gegrild, zwart. */
export function cookColor(mat, t, d, id) {
  tint.fromArray(shape(id).cooked);
  const k = Math.min(1, t / d.done) ** 1.3, over = Math.min(1, Math.max(0, (t - d.done) / (d.burn - d.done))) ** 2.2;
  mat.color.copy(RAW).lerp(tint, k).lerp(BURNT, over);
  mat.emissive.copy(CRUST).multiplyScalar(k * (1 - over));
}

/* ---------- gaar uit pan en frituur ---------- */
function pastaNest(k, r, y, R = 0.052, c = '#e8cb74') {
  k.sphere(mix(c, '#b8963c', 0.35), R * 0.8, 0, y + 0.004, 0, { scale: [1, 0.4, 1], n: 16, n2: 8, mat: 'crust' }); // kern, zodat je er niet doorheen kijkt
  for (let i = 0; i < 34; i++) { const t = i / 34, rad = R * (0.3 + 0.68 * r()) * (1 - t * 0.5); k.torus(mix(c, i % 3 ? '#f1dc94' : '#cfae52', 0.45), rad, 0.0021, (r() - 0.5) * 0.02, y + 0.004 + t * 0.036, (r() - 0.5) * 0.02, { rot: [Math.PI / 2 + (r() - 0.5) * 0.6, 0, (r() - 0.5) * 0.6], scale: [1, 0.8 + r() * 0.4, 1], n: 6, n2: 28, mat: 'crust' }); }
  return y + 0.044;
}
function riceMound(k, r, y, R = 0.064, h = 0.034) {
  dome(k, '#ebe5d3', R, 0, y, 0, { scale: [1, h / R, 1], mat: 'crust' });
  for (let i = 0; i < 70; i++) { const a = r() * TAU, d = Math.sqrt(r()) * R * 0.93, yy = y + h * Math.sqrt(Math.max(0, 1 - (d / R) ** 2)); k.sphere(i % 4 ? '#f6f1e2' : '#ded6bf', 0.0032, Math.cos(a) * d, yy, Math.sin(a) * d, { scale: [2.3, 0.9, 1], rot: [0, r() * TAU, 0], n: 6, n2: 4, mat: 'crust' }); }
  return (x, z) => y + h * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / (R * R)));
}
const FRY = ['#d9a441', '#cf9634', '#e2b556', '#d39c3a'];
/** Friet: staand in een bakje (lean klein) of liggend op een hoop (lean groot). */
function fries(k, r, y, n, R, lean, ls = 1) {
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * R, len = (0.05 + r() * 0.03) * ls, tilt = lean > 1 ? Math.PI / 2 - r() * 0.3 : (0.1 + r() * lean) * (d / R + 0.25);
    const yy = lean > 1 ? y + 0.006 + r() * 0.03 * (1 - d / R) : y + len / 2 * Math.cos(tilt) + r() * 0.012;
    k.at(Math.cos(a) * d, yy, Math.sin(a) * d, [0, -a + (lean > 1 ? r() * 3 : 0), 0], () => k.box(FRY[i % 4], 0.0085, len, 0.0085, 0, 0, 0, { rot: [0, r(), -tilt], r: 0.0018, fade: 0.2, mat: 'crust' }));
  }
}
function potatoes(k, r, y) {
  for (const [x, z, s] of [[-0.03, -0.012, 1], [0.028, -0.02, 0.9], [0.006, 0.03, 1.05], [0.0, -0.002, 0.8]]) k.sphere(s < 0.85 ? '#ecd68a' : '#e2c670', 0.026 * s, x, y + 0.02 * s + (s < 0.85 ? 0.022 : 0), z, { scale: [1.25, 0.78, 0.95], rot: [0, r() * 3, r() * 0.3], n: 14, n2: 10, mat: 'crust' });
  for (let i = 0; i < 9; i++) k.sphere('#5f8f3c', 0.003, (r() - 0.5) * 0.08, y + 0.038 + r() * 0.012, (r() - 0.5) * 0.07, { scale: [1.6, 0.4, 1], n: 5, n2: 3 });
}
const COOKED = {
  pasta: (k, r) => pastaNest(k, r, 0),
  rijst: (k, r) => riceMound(k, r, 0, 0.058, 0.036),
  friet: (k, r) => fries(k, r, 0, 26, 0.03, 2),
  aardappel: (k, r) => potatoes(k, r, 0),
};
const CHAR = new THREE.Color(0.012, 0.01, 0.009);
const char = (c, amt) => c.lerp(CHAR, 0.8 + amt * 0.17);
/** Gaar product uit pan of frituur: gekookte pasta, rijst, aardappel, gebakken friet. */
export const cookedModel = (id, burnt = false) => cached(`cooked:${id}:${burnt}`, (k) => {
  const r = makeRng(seed(id)), go = () => (COOKED[id] ? COOKED[id](k, r) : k.at(0, 0, 0, () => shape(id).pile(k, r), 1.25));
  if (burnt) tinted(k, go, char); else go();
});

/* ---------- bakjes ---------- */
const KRAFT = '#b88f5e', KRAFT_D = '#a67c4c', PALM = '#c6a773', PALM_D = '#a98a55', BAMBOO = '#a9743c', BAMBOO_L = '#cfa063';
/** Plat bakje (w × d) of vel papier; geeft de hoogte van de bodem terug. */
function flatTray(k, pack, w = 0.19, d = 0.13) {
  if (!pack) { k.box('#f4f0e7', w, 0.0016, d + 0.02, 0, 0.001, 0, { r: 0, rot: [0, 0.1, 0], mat: 'paper' }); k.box('#e9e3d5', w - 0.03, 0.0016, d, 0, 0.0026, 0, { r: 0, rot: [0, -0.35, 0], mat: 'paper' }); return 0.0035; }
  if (pack === 'karton') {
    k.box(KRAFT, w, 0.003, d, 0, 0.0015, 0, { r: 0, mat: 'paper' });
    for (const s of [-1, 1]) { k.box(s > 0 ? KRAFT : KRAFT_D, w + 0.012, 0.03, 0.0025, 0, 0.0145, s * (d / 2 + 0.005), { r: 0, rot: [s * 0.38, 0, 0], mat: 'paper' }); k.box(KRAFT_D, 0.0025, 0.03, d + 0.012, s * (w / 2 + 0.005), 0.0145, 0, { r: 0, rot: [0, 0, -s * 0.38], mat: 'paper' }); }
    return 0.003;
  }
  if (pack === 'palm') {
    k.box(PALM, w, 0.006, d, 0, 0.003, 0, { r: 0.003, seg: 2, mat: 'paper' });
    for (const s of [-1, 1]) { k.box(PALM, w + 0.014, 0.007, 0.02, 0, 0.0105, s * (d / 2), { r: 0.0034, seg: 2, rot: [s * 0.5, 0, 0], mat: 'paper' }); k.box(PALM, 0.02, 0.007, d + 0.014, s * (w / 2), 0.0105, 0, { r: 0.0034, seg: 2, rot: [0, 0, -s * 0.5], mat: 'paper' }); }
    for (let i = 0; i < 7; i++) k.box(PALM_D, w * 0.9, 0.0006, 0.0016, 0, 0.0062, (-0.42 + i * 0.14) * d, { r: 0, mat: 'paper' });
    return 0.006;
  }
  lathe(k, BAMBOO, [[0, 0], [0.06, 0], [0.066, 0.002], [0.088, 0.013], [0.09, 0.016]], { scale: [w / 0.17, 1, d / 0.17], mat: 'wood', n: 40 });
  lathe(k, BAMBOO_L, [[0.09, 0.016], [0.086, 0.0155], [0.064, 0.006], [0, 0.005]], { scale: [w / 0.17, 1, d / 0.17], mat: 'wood', n: 40 });
  return 0.006;
}
/** Diep bakje voor pasta, rijst en bowls; geeft de hoogte van de bodem terug. */
function deepBowl(k, pack) {
  if (!pack) return flatTray(k, null, 0.17, 0.15);
  const [out, inn, mat] = pack === 'karton' ? [KRAFT, '#f3eee3', 'paper'] : pack === 'palm' ? [PALM, '#d2b684', 'paper'] : [BAMBOO, BAMBOO_L, 'wood'];
  lathe(k, out, [[0, 0], [0.047, 0], [0.05, 0.002], [0.076, 0.05], [0.078, 0.052]], { mat });
  lathe(k, inn, [[0.078, 0.052], [0.074, 0.0515], [0.05, 0.008], [0, 0.007]], { mat });
  k.torus(pack === 'luxe' ? '#8f5f2e' : out, 0.0765, 0.0022, 0, 0.052, 0, { rot: [Math.PI / 2, 0, 0], n: 8, n2: 40, mat });
  if (pack === 'luxe') for (const y of [0.018, 0.034]) k.torus('#8f5f2e', 0.0495 + (y / 0.05) * 0.0262, 0.0008, 0, y, 0, { rot: [Math.PI / 2, 0, 0], n: 5, n2: 40, mat });
  if (pack === 'palm') for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; tube(k, PALM_D, [Math.cos(a) * 0.051, 0.004, Math.sin(a) * 0.051], [Math.cos(a) * 0.0755, 0.048, Math.sin(a) * 0.0755], 0.0009, { mat }); }
  return 0.016;
}
/** Frietbakje van karton: taps toelopend, open aan de bovenkant. */
function fryBox(k) {
  lathe(k, '#f2ede2', [[0, 0], [0.034, 0], [0.058, 0.072], [0.0555, 0.072], [0.032, 0.003], [0, 0.003]], { n: 4, rot: [0, Math.PI / 4, 0], scale: [1.15, 1, 0.82], smooth: false, mat: 'paper' });
  lathe(k, '#b3382c', [[0.0375, 0.008], [0.0455, 0.032], [0.0445, 0.032], [0.0365, 0.008]], { n: 4, rot: [0, Math.PI / 4, 0], scale: [1.15, 1, 0.82], smooth: false, mat: 'paper' });
  return 0.012;
}
export const packModel = (id) => cached(`pack:${id}`, (k) => { if (id === 'luxe') deepBowl(k, id); else flatTray(k, id); });

/* ---------- gerechten per bodem ---------- */
const SAUCE = (id) => def(id).cat === 'saus' || ['tomatensaus', 'pesto', 'bbqsaus', 'knoflooksaus', 'sriracha'].includes(id);

function taco(k, r, c) {
  const y = flatTray(k, c.pack), R = 0.086, rho = 0.021, th = 1.12, t = 0.004, NR = 7, NS = 40, pos = [], idx = [];
  const bend = (x, s, off) => { const a = Math.max(-th, Math.min(th, s / rho)), e = s - a * rho; return [x, rho * (1 - Math.cos(a)) + e * Math.sin(a) + off * Math.cos(a), rho * Math.sin(a) + e * Math.cos(a) - off * Math.sin(a)]; };
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= NR; i++) for (let j = 0; j <= NS; j++) { const rad = (R * i) / NR * (1 + 0.02 * Math.sin(j * 1.7)), a = (j / NS) * TAU; pos.push(...bend(Math.cos(a) * rad, Math.sin(a) * rad, (side * t) / 2)); }
    for (let i = 0; i < NR; i++) for (let j = 0; j < NS; j++) { const p = base + i * (NS + 1) + j, q = p + NS + 1; if (side > 0) idx.push(p, p + 1, q, p + 1, q + 1, q); else idx.push(p, q, p + 1, p + 1, q, q + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  k.at(0, y + 0.002, 0, [0, 0.12, 0], () => {
    k.add(g, '#dfb970', 0, 0, 0, { smooth: true, mat: 'crust' });
    for (let i = 0; i < 26; i++) { const rad = R * Math.sqrt(r()) * 0.94, a = r() * TAU, p = bend(Math.cos(a) * rad, Math.sin(a) * rad, -t / 2 + 0.0034); k.sphere(i % 3 ? '#bf8e48' : '#a8763a', 0.0045 + r() * 0.003, ...p, { n: 6, n2: 4, mat: 'crust' }); }
    c.tops.forEach((id, i) => { for (const x of [-0.042, 0, 0.042]) topping(k, id, r, x + (i % 2 ? 0.01 : -0.01), 0.02 + i * 0.0095, (i % 2 ? 1 : -1) * 0.003, [0.5, 0.75, 0.4 + i * 0.03]); });
    const top = 0.034 + c.tops.length * 0.0095;
    c.sauces.forEach((id, i) => { const pts = []; for (let j = 0; j <= 9; j++) pts.push([-0.056 + j * 0.0124 + i * 0.005, top + 0.004 * Math.sin(j * 2.1), (j % 2 ? 1 : -1) * 0.013]); for (let j = 1; j < pts.length; j++) { tube(k, hex(id), pts[j - 1], pts[j], 0.003, { mat: 'sauce' }); k.sphere(hex(id), 0.003, ...pts[j], { n: 6, n2: 4, mat: 'sauce' }); } });
  });
  return y + 0.07;
}

function pizza(k, r, c) {
  const y = flatTray(k, c.pack, 0.215, 0.215) + (c.pack === 'luxe' ? 0.001 : 0), done = c.state !== 'raw', R = 0.094;
  const dough = done ? '#d9a95c' : '#ead8b0', crust = done ? '#c98a3c' : '#e3cfa2';
  k.cyl(dough, R - 0.004, R - 0.006, 0.006, 0, y + 0.003, 0, { n: 40, mat: 'crust' });
  for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU, w = 1 + 0.12 * Math.sin(i * 2.3) + 0.08 * r(); k.sphere(done && i % 5 === 0 ? '#a9692c' : crust, 0.0105 * w, Math.cos(a) * (R - 0.006), y + 0.0075, Math.sin(a) * (R - 0.006), { scale: [1, 0.72, 1], n: 10, n2: 7, mat: 'crust' }); }
  if (done) for (let i = 0; i < 12; i++) { const a = r() * TAU; k.sphere('#7a4a22', 0.0034 + r() * 0.002, Math.cos(a) * (R - 0.004), y + 0.0142, Math.sin(a) * (R - 0.004), { scale: [1.3, 0.4, 1], n: 6, n2: 4, mat: 'crust' }); }
  const sauces = [...c.sauces], bed = sauces.find((s) => s !== 'sriracha'), Rs = R - 0.019; let top = y + 0.0065;
  if (bed) { sauces.splice(sauces.indexOf(bed), 1); const col = done ? mix(hex(bed), '#5a1f12', 0.18) : hex(bed); k.cyl(col, Rs, Rs, 0.002, 0, top + 0.0008, 0, { n: 36, mat: 'sauce' }); for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; k.sphere(col, 0.008 + r() * 0.004, Math.cos(a) * Rs, top + 0.0008, Math.sin(a) * Rs, { scale: [1, 0.16, 1], n: 8, n2: 4, mat: 'sauce' }); } top += 0.002; }
  const cheese = c.tops.filter((i) => i === 'kaas' || i === 'mozzarella'), rest = c.tops.filter((i) => !cheese.includes(i));
  for (const id of cheese) {
    const moz = id === 'mozzarella';
    if (!done && !moz) { for (let i = 0; i < 7; i++) { const [x, z] = i ? [Math.cos(i * 1.05) * 0.048, Math.sin(i * 1.05) * 0.048] : [0, 0]; topping(k, id, r, x, top - 0.006, z, [0.55, 0.5, 0.55]); } continue; }
    const n = moz ? 7 : 16, col = moz ? '#f6f1e2' : done ? '#eebb4e' : '#edc660';
    for (let i = 0; i < n; i++) { const a = i * 2.4 + (moz ? 0.6 : 0), d = Rs * (moz ? 0.2 + 0.62 * ((i * 0.618) % 1) : 0.92 * Math.sqrt((i + 0.5) / n)), rad = moz ? 0.019 : 0.022 + r() * 0.008; k.sphere(col, rad, Math.cos(a) * d, top + 0.0005, Math.sin(a) * d, { scale: [1, moz && !done ? 0.24 : 0.13, 1], n: 12, n2: 6, mat: 'sauce' }); if (done && i % 2) k.sphere(moz ? '#e3c58c' : '#cf9440', rad * 0.34, Math.cos(a) * d + 0.004, top + (moz ? 0.0022 : 0.0026), Math.sin(a) * d - 0.003, { scale: [1.2, 0.2, 1], n: 7, n2: 4, mat: 'sauce' }); }
    top += 0.0022;
  }
  rest.forEach((id, i) => { const n = rest.length > 3 ? 4 : 5; for (let j = 0; j < n; j++) { const a = ((j + i / Math.max(1, rest.length)) / n) * TAU + i * 0.9, d = Rs * (j % 2 || rest.length < 2 ? 0.62 : 0.3) + (r() - 0.5) * 0.01; topping(k, id, r, Math.cos(a) * d, top - 0.007, Math.sin(a) * d, [0.42, 0.42, 0.42]); } });
  sauces.forEach((id, i) => k.at(0, 0, 0, [0, 0.7 + i * 1.2, 0], () => drizzle(k, hex(id), Rs, () => top + 0.008, { lines: 7 })));
  return top + 0.02;
}

/** Broodje: gestapelde burger, of een lang broodje als er worst op gaat. */
function sandwich(k, r, c) {
  const y = flatTray(k, c.pack), BUN = '#c98d44', CUT = '#f0dcae';
  if (c.tops.includes('worst') && !c.tops.includes('burger')) {
    for (const s of [-1, 1]) capsule(k, BUN, 0.02, 0.1, 0, y + 0.02, s * 0.016, { rot: [s * 0.35, 0, Math.PI / 2], scale: [1, 1, 0.9], fade: 0.25, mat: 'crust' });
    k.box(CUT, 0.125, 0.012, 0.022, 0, y + 0.02, 0, { r: 0.005, mat: 'crust' });
    capsule(k, '#8f4226', 0.0125, 0.118, 0, y + 0.037, 0, { rot: [0, 0, Math.PI / 2], mat: 'sauce' });
    for (let i = 0; i < 5; i++) k.box('#5e2616', 0.003, 0.004, 0.02, -0.048 + i * 0.024, y + 0.0475, 0, { rot: [0, 0.5, 0], r: 0.001 });
    const rest = c.tops.filter((i) => i !== 'worst');
    rest.forEach((id, i) => { for (let j = 0; j < 4; j++) topping(k, id, r, -0.045 + j * 0.03 + (i % 2) * 0.012, y + 0.034 + i * 0.004, (i % 2 ? 1 : -1) * 0.011, [0.3, 0.42, 0.3]); });
    c.sauces.forEach((id, i) => { for (let j = 0; j < 11; j++) { const p = (n) => [-0.058 + n * 0.0106 + i * 0.004, y + 0.0505 + rest.length * 0.003, (n % 2 ? 1 : -1) * 0.007]; tube(k, hex(id), p(j), p(j + 1), 0.0026, { mat: 'sauce' }); k.sphere(hex(id), 0.0026, ...p(j + 1), { n: 6, n2: 4, mat: 'sauce' }); } });
    return y + 0.06;
  }
  const R = 0.05; let h = y + 0.017;
  k.sphere(BUN, R, 0, y + 0.017, 0, { scale: [1, 0.36, 1], n: 26, n2: 12, fade: 0.2, mat: 'crust' }); k.cyl(CUT, R * 0.97, R * 0.99, 0.006, 0, y + 0.02, 0, { n: 26, mat: 'crust' }); h = y + 0.023;
  const layers = [...c.tops.filter((i) => i === 'burger'), ...c.tops.filter((i) => i === 'kaas'), ...c.tops.filter((i) => i !== 'burger' && i !== 'kaas')];
  for (const id of layers) {
    if (id === 'burger') { k.cyl('#5b3421', R + 0.003, R + 0.003, 0.013, 0, h + 0.0065, 0, { n: 26, mat: 'crust', fade: 0.15 }); for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU; k.sphere(i % 2 ? '#4d2a1a' : '#68402a', 0.0075, Math.cos(a) * R, h + 0.0065, Math.sin(a) * R, { scale: [1, 0.85, 1], n: 7, n2: 5, mat: 'crust' }); } h += 0.013; }
    else if (id === 'kaas') { k.box('#efb640', 0.098, 0.0028, 0.098, 0, h + 0.0014, 0, { rot: [0, 0.6, 0], r: 0.001, mat: 'sauce' }); for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) k.box('#efb640', 0.02, 0.0028, 0.02, x * 0.058, h - 0.004, z * 0.058, { rot: [z * 0.75, 0.6 + Math.PI / 4, -x * 0.75], r: 0.001, mat: 'sauce' }); h += 0.003; }
    else { topping(k, id, r, 0, h - 0.008, 0, [1.05, 0.62, 1.05]); h += 0.0105; }
  }
  for (const id of c.sauces) { k.cyl(hex(id), R * 0.86, R * 0.9, 0.003, 0, h + 0.0015, 0, { n: 20, mat: 'sauce' }); for (let i = 0; i < 6; i++) { const a = i * 1.1 + h * 300; k.sphere(hex(id), 0.0075, Math.cos(a) * R * 0.9, h, Math.sin(a) * R * 0.9, { scale: [1, 1.2, 0.7], rot: [0, -a, 0], n: 8, n2: 6, mat: 'sauce' }); } h += 0.003; }
  k.at(0, h, 0, [0.07, 0, -0.05], () => {
    k.cyl(CUT, R * 0.97, R * 0.97, 0.004, 0, 0.002, 0, { n: 26, mat: 'crust' });
    dome(k, BUN, R + 0.002, 0, 0.003, 0, { scale: [1, 0.62, 1], mat: 'crust' }); k.torus(mix(BUN, '#e2b46c', 0.6), R, 0.004, 0, 0.005, 0, { rot: [Math.PI / 2, 0, 0], n: 8, n2: 30, mat: 'crust' });
    for (let i = 0; i < 22; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 0.78, yy = 0.003 + (R + 0.002) * 0.62 * Math.sqrt(1 - d * d); k.sphere('#f3e6bf', 0.0026, Math.cos(a) * d * R, yy, Math.sin(a) * d * R, { scale: [1.7, 0.6, 1], rot: [0, r() * 3, 0], n: 6, n2: 4, mat: 'crust' }); }
  });
  return h + 0.04;
}

function pastaDish(k, r, c) {
  const y = deepBowl(k, c.pack), s0 = c.sauces[0], top = pastaNest(k, r, y, c.pack ? 0.058 : 0.05, s0 ? mix('#e8cb74', hex(s0), 0.3) : '#e8cb74');
  c.sauces.forEach((id, i) => { k.sphere(hex(id), 0.027 - i * 0.006, i * 0.014, top - 0.007 + i * 0.003, i * 0.01, { scale: [1, 0.3, 1], n: 14, n2: 7, mat: 'sauce' }); for (let j = 0; j < 5; j++) { const a = j * 1.3 + i; k.sphere(hex(id), 0.011, Math.cos(a) * 0.027, top - 0.011, Math.sin(a) * 0.027, { scale: [1, 0.3, 1], n: 8, n2: 5, mat: 'sauce' }); } });
  c.tops.forEach((id, i) => { const [x, z] = ring(c.tops.length, 0.027, i); topping(k, id, r, x, top - 0.012, z, c.tops.length === 1 ? 0.75 : 0.55); });
  return top + 0.03;
}

function riceBowl(k, r, c) {
  const y = deepBowl(k, c.pack), hf = riceMound(k, r, y + (c.pack ? 0.018 : 0), 0.06, c.pack ? 0.03 : 0.036);
  c.tops.forEach((id, i) => { const [x, z] = ring(c.tops.length, 0.035, i); topping(k, id, r, x, hf(x, z) - 0.009, z, c.tops.length === 1 ? 0.85 : 0.6); });
  c.sauces.forEach((id, i) => k.at(0, 0, 0, [0, 0.5 + i * 1.3, 0], () => drizzle(k, hex(id), 0.05, (x, z) => hf(x, z) + 0.007, { lines: 7, rad: 0.0021 })));
  return y + 0.075;
}

function friesDish(k, r, c) {
  const box = c.pack === 'karton', y = box ? fryBox(k) : deepBowl(k, c.pack);
  if (box) fries(k, r, y, 34, 0.03, 0.42); else if (c.pack) { fries(k, r, y - 0.004, 30, 0.026, 2, 0.72); fries(k, r, y + 0.012, 22, 0.03, 2, 0.8); } else fries(k, r, y, 36, 0.045, 2);
  const top = box ? y + 0.064 : c.pack ? y + 0.036 : y + 0.03, rad = box ? 0.02 : 0.028;
  c.tops.forEach((id, i) => { const [x, z] = ring(c.tops.length, rad, i); topping(k, id, r, x, top - 0.006, z, c.tops.length === 1 ? 0.7 : 0.5); });
  c.sauces.forEach((id, i) => { const [x, z] = ring(Math.max(2, c.sauces.length), rad * 0.9, i + 0.5), yy = top + (c.tops.length ? 0.012 : 0.004); k.sphere(hex(id), 0.02, x, yy, z, { scale: [1, 0.42, 1], n: 14, n2: 8, mat: 'sauce' }); k.sphere(hex(id), 0.011, x + 0.004, yy + 0.006, z, { scale: [1, 0.7, 1], n: 10, n2: 6, mat: 'sauce' }); });
  return top + 0.03;
}

function plainBowl(k, r, c) {
  const y = deepBowl(k, c.pack), n = c.tops.length, lift = c.pack ? 0.012 : 0;
  if (n) topping(k, c.tops[0], r, 0, y + lift - 0.008, 0, [0.95, 0.8, 0.95]);
  c.tops.forEach((id, i) => { const [x, z] = ring(n, 0.027, i); topping(k, id, r, x, y + lift + 0.004, z, n === 1 ? 0.9 : 0.6); });
  c.sauces.forEach((id, i) => k.at(0, 0, 0, [0, 0.4 + i * 1.3, 0], () => drizzle(k, hex(id), 0.046, () => y + lift + 0.024, { lines: 7, rad: 0.0022 })));
  return y + lift + 0.05;
}
const FORMS = { tortilla: taco, pizzabodem: pizza, broodje: sandwich, pasta: pastaDish, rijst: riceBowl, friet: friesDish };

const bakeOf = (o) => (o.burnt || o.baked > BAKE.burn ? 'burnt' : o.baked === true || o.baked >= BAKE.done ? 'done' : 'raw');
const rot = (c, amt) => c.lerp(tint.set('#6d7341'), 0.3 + amt * 0.2);
/**
 * Gerecht in een bakje (of op papier als `pack` null is). De vorm volgt de bodem:
 * taco, pizza, broodje, pastabord, rijstbowl, friet of bowl. `opts = {baked, burnt}` voor uit de oven.
 */
export function dishModel(ings, spoiled = false, pack = 'karton', opts = {}) {
  if (!ings.length) return packModel(pack);
  const state = bakeOf(opts);
  return cached(`dish:${ings.join(',')}:${spoiled}:${pack}:${state}`, (k) => {
    const r = makeRng(3), base = ings.find((i) => def(i).base || FORMS[i]), rest = ings.filter((i) => i !== base);
    const c = { pack: pack && PACKS[pack] ? pack : null, state, tops: rest.filter((i) => !SAUCE(i)), sauces: rest.filter(SAUCE) };
    const before = new Map([...k.parts].map(([key, l]) => [key, l.length]));
    let top = 0.05;
    const go = () => { top = (FORMS[base] ?? plainBowl)(k, r, c); };
    // Het bakje zelf verkleurt niet mee: alleen wat ná het bakje is toegevoegd.
    if (state === 'burnt' || spoiled) {
      const f = state === 'burnt' ? char : rot, own = makeRng(5), col = new THREE.Color();
      go();
      for (const [key, list] of k.parts) if (key !== 'paper' && key !== 'wood') for (const g of list.slice(before.get(key) ?? 0)) { const a = g.attributes.color, amt = own(); for (let i = 0; i < a.count; i++) { col.fromBufferAttribute(a, i); f(col, amt); a.setXYZ(i, col.r, col.g, col.b); } }
    } else go();
    if (spoiled) for (let i = 0; i < 10; i++) k.sphere(i % 2 ? '#8a9a52' : '#b9c2a0', 0.007 + r() * 0.004, (r() - 0.5) * 0.09, top - 0.03 + r() * 0.012, (r() - 0.5) * 0.07, { scale: [1, 0.5, 1], n: 7, n2: 5 });
  });
}

/* ---------- drankjes ---------- */
const KIND = { cola: 'blik', water: 'fles', bier: 'fles', ijsthee: 'blik', limonada: 'beker' };
const GLASS = '#d3e2e8';
function can(k, body) {
  k.cyl(body, 0.0305, 0.0305, 0.098, 0, 0.059, 0, { n: 28, mat: 'can' });
  k.cyl('#f1efe9', 0.0308, 0.0308, 0.02, 0, 0.05, 0, { n: 28, mat: 'can' }); k.cyl(mix(body, '#ffffff', 0.25), 0.031, 0.031, 0.003, 0, 0.066, 0, { n: 28, mat: 'can' });
  k.cyl('#c9ccd0', 0.0305, 0.025, 0.01, 0, 0.005, 0, { n: 28, mat: 'metal' }); k.cyl('#c9ccd0', 0.026, 0.0305, 0.009, 0, 0.1125, 0, { n: 28, mat: 'metal' });
  k.torus('#d6d8dc', 0.0255, 0.0014, 0, 0.117, 0, { rot: [Math.PI / 2, 0, 0], n: 6, n2: 28, mat: 'metal' }); k.cyl('#b9bcc1', 0.0245, 0.0245, 0.002, 0, 0.1145, 0, { n: 24, mat: 'metal' });
  k.box('#d6d8dc', 0.011, 0.0014, 0.018, 0, 0.1162, 0.004, { r: 0.0006, mat: 'metal' }); k.cyl('#8f9297', 0.0055, 0.0055, 0.0012, 0, 0.1158, -0.011, { n: 10, mat: 'metal' });
}
function bottle(k, fill, label, tintGlass) {
  lathe(k, fill, [[0, 0.004], [0.0262, 0.004], [0.0262, 0.086], [0.021, 0.104], [0.0095, 0.128], [0, 0.128]], { mat: 'liquid', n: 24 });
  lathe(k, tintGlass, [[0, 0], [0.027, 0], [0.029, 0.004], [0.029, 0.087], [0.0235, 0.107], [0.012, 0.135], [0.0115, 0.158], [0, 0.158]], { mat: 'clear', n: 24 });
  k.cyl(label, 0.0294, 0.0294, 0.042, 0, 0.05, 0, { n: 24, mat: 'paper' }); k.cyl('#f4f1ea', 0.0296, 0.0296, 0.012, 0, 0.052, 0, { n: 24, mat: 'paper' });
  k.cyl(mix(label, '#22262b', 0.35), 0.0128, 0.0128, 0.011, 0, 0.1575, 0, { n: 16, mat: 'can' });
}
const ICE = [[0.011, 0.012], [-0.013, -0.006], [0.005, -0.016]];
const ice = (k, y, s = 1) => { for (const [x, z] of ICE) k.box('#f2f9fb', 0.016 * s, 0.016 * s, 0.016 * s, x * s, y, z * s, { rot: [x * 30, z * 30, 0.4], r: 0.003, mat: 'gloss' }); };
function cup(k, fill, top) {
  k.cyl(fill, 0.0335, 0.0255, 0.112, 0, 0.062, 0, { n: 24, mat: 'liquid' });
  lathe(k, GLASS, [[0, 0], [0.026, 0], [0.0275, 0.003], [0.0375, 0.134], [0.0362, 0.134], [0.0265, 0.006], [0, 0.006]], { mat: 'clear', n: 24 });
  ice(k, 0.119); k.cyl('#2b2d31', 0.0033, 0.0033, 0.165, -0.012, 0.11, 0.01, { rot: [0.1, 0, 0.16], n: 8 });
  top?.(k);
}
/** Schijfje citrus, rechtop op de rand van het glas. */
function wheel(k, rind, flesh, x, y, z, ry = 0) {
  k.at(x, y, z, [0, ry, 0], () => { k.cyl(flesh, 0.019, 0.019, 0.004, 0, 0, 0, { rot: [Math.PI / 2, 0, 0], n: 20, mat: 'sauce' }); k.torus(rind, 0.0195, 0.0024, 0, 0, 0, { n: 6, n2: 22, mat: 'sauce' }); for (let i = 0; i < 4; i++) k.box(mix(flesh, '#ffffff', 0.5), 0.036, 0.0009, 0.0046, 0, 0, 0, { rot: [0, 0, (i / 4) * Math.PI], r: 0 }); });
}
const leaf = (k, x, y, z, a, s = 1) => k.sphere('#4c9a4f', 0.011 * s, x, y, z, { scale: [1, 0.22, 0.6], rot: [0.5, a, 0.7], n: 8, n2: 5 });
/** Garnering op basis van de ingrediënten; (x, y) is de rand van het glas. */
function garnish(k, ings, x, y) {
  const has = (i) => ings.includes(i);
  if (has('limoen')) wheel(k, '#5f9a2c', '#cfe28c', x, y + 0.004, 0, 0.3);
  else if (has('sinaasappel')) wheel(k, '#e5831f', '#f8b750', x, y + 0.004, 0, 0.3);
  else if (has('ananas')) k.at(x, y + 0.006, 0, [0, 0.3, 0.25], () => { k.extrude('#edc94a', [[-0.018, -0.012], [0.018, -0.012], [0, 0.024]], 0.007, 0, 0, 0, { bevel: 0.0015, mat: 'sauce' }); k.box('#8a6a2c', 0.038, 0.004, 0.0075, 0, -0.013, 0, { r: 0.001 }); });
  else if (has('aardbei')) k.at(x, y + 0.008, 0, [0, 0, 0.5], () => { k.sphere('#cf3140', 0.014, 0, 0, 0, { scale: [0.9, 1.2, 0.9], n: 12, n2: 8, mat: 'sauce' }); for (let i = 0; i < 5; i++) leaf(k, Math.cos(i * 1.26) * 0.006, 0.015, Math.sin(i * 1.26) * 0.006, i * 1.26, 0.6); });
  else if (has('banaan')) k.cyl('#f3e6b0', 0.014, 0.014, 0.005, x, y + 0.004, 0, { rot: [Math.PI / 2, 0.3, 0], n: 14, mat: 'crust' });
  if (has('munt')) for (let i = 0; i < 4; i++) leaf(k, -x * 0.35 + Math.cos(i * 1.6) * 0.008, y + 0.004 + i * 0.003, -0.012 + Math.sin(i * 1.6) * 0.008, i * 1.6, 1 - i * 0.1);
  if (has('koffie')) for (let i = 0; i < 3; i++) k.sphere('#3a2216', 0.0042, -0.006 + i * 0.008, y - 0.0005, 0.012 - i * 0.004, { scale: [1.4, 0.7, 1], rot: [0, i, 0], n: 7, n2: 5 });
}
const WEIGHT = { ijs: 0, bruiswater: 0.1, wodka: 0.1, tequila: 0.2, siroop: 0.2, munt: 0.35, rum: 0.4, limoen: 0.7, melk: 0.55, kokosmelk: 0.55, aardbei: 1.7, mango: 1.6, sinaasappel: 1.6, koffie: 1.5, banaan: 0.9, ananas: 1.2 };
const _hsl = {};
/** Kleur van een gemixt drankje: gewogen gemiddelde van wat erin zit. */
export function mixColor(ings) {
  const out = new THREE.Color(0, 0, 0), c = new THREE.Color(); let sum = 0;
  for (const i of ings) { const w = WEIGHT[i] ?? 1; c.set(hex(i, '#e8eef0')); out.r += c.r * w; out.g += c.g * w; out.b += c.b * w; sum += w; }
  if (sum <= 0.2) return out.set('#e6eef0');
  out.multiplyScalar(1 / sum).getHSL(_hsl);
  return out.setHSL(_hsl.h, Math.min(1, _hsl.s * 1.35 + 0.05), _hsl.l * 0.94); // iets voller dan het kale gemiddelde
}
function mixed(k, ings, m) {
  const col = '#' + mixColor(ings).getHexString(), has = (i) => ings.includes(i);
  if (m === 'blend') {
    const creamy = has('melk') || has('kokosmelk') || has('banaan');
    k.cyl(col, 0.0338, 0.0265, 0.128, 0, 0.07, 0, { n: 28, mat: 'sauce', fade: 0.12 });
    k.cyl(mix(col, '#ffffff', creamy ? 0.6 : 0.35), 0.0346, 0.0338, 0.008, 0, 0.138, 0, { n: 28, mat: 'crust' });
    for (let i = 0; i < 9; i++) k.sphere(mix(col, '#ffffff', 0.7), 0.004 + (i % 3) * 0.0015, Math.cos(i * 2.4) * 0.02 * ((i % 3) / 2), 0.1415, Math.sin(i * 2.4) * 0.02 * ((i % 3) / 2), { scale: [1, 0.4, 1], n: 7, n2: 4, mat: 'crust' });
    lathe(k, GLASS, [[0, 0], [0.027, 0], [0.0285, 0.003], [0.0375, 0.156], [0.0362, 0.156], [0.0272, 0.006], [0, 0.006]], { mat: 'clear', n: 28 });
    k.at(-0.011, 0.118, 0.009, [0.1, 0, 0.15], () => { k.cyl('#efe8d8', 0.0038, 0.0038, 0.19, 0, 0, 0, { n: 10, mat: 'paper' }); for (let i = 0; i < 4; i++) k.cyl('#b3382c', 0.0039, 0.0039, 0.007, 0, 0.038 + i * 0.016, 0, { n: 10, mat: 'paper' }); });
    garnish(k, ings, 0.037, 0.156);
    return;
  }
  // geschud: coupeglas op een voet
  lathe(k, GLASS, [[0, 0], [0.034, 0], [0.034, 0.002], [0.007, 0.007], [0.004, 0.012], [0.004, 0.07], [0.012, 0.078], [0.046, 0.108], [0.052, 0.128], [0.0508, 0.128], [0.045, 0.11], [0.011, 0.08], [0, 0.079]], { mat: 'clear', n: 36 });
  lathe(k, col, [[0, 0.081], [0.0105, 0.0815], [0.044, 0.1105], [0.047, 0.119], [0, 0.119]], { mat: 'liquid', n: 36 });
  if (has('ijs')) k.at(0.004, 0.117, 0.002, () => ice(k, 0, 0.8));
  if (has('tequila')) k.torus('#fbfaf6', 0.0515, 0.0022, 0, 0.128, 0, { rot: [Math.PI / 2, 0, 0], n: 6, n2: 36, mat: 'paper' });
  if (has('melk') || has('kokosmelk')) k.cyl(mix(col, '#ffffff', 0.55), 0.0468, 0.0468, 0.0015, 0, 0.1195, 0, { n: 30, mat: 'crust' });
  garnish(k, ings, 0.0515, 0.128);
}
/** Drankje: kant-en-klaar (id: blik, fles of beker) of gemixt (`{ings, m}`: blender → hoog glas, shaker → cocktailglas). */
export function drinkModel(x) {
  if (x && typeof x === 'object') return cached(`mix:${x.m}:${[...x.ings].sort().join(',')}`, (k) => mixed(k, x.ings, x.m));
  return cached(`drink:${x}`, (k) => {
    const d = shapes.$drinks?.[x] ?? {}, cat = country?.drinks?.[x]?.color ?? '#c9b28a', fill = d.fill ?? cat, kind = d.kind ?? KIND[x] ?? 'beker';
    if (d.model) d.model(k);
    else if (kind === 'blik') can(k, x === 'cola' ? '#a3261f' : mix(cat, '#1d2a33', 0.15));
    else if (kind === 'fles') bottle(k, x === 'bier' ? mix(fill, '#4a2508', 0.62) : fill, x === 'bier' ? '#b08a2e' : mix(cat, '#2f5fa8', 0.55), x === 'bier' ? '#6b3d16' : GLASS);
    else cup(k, fill, d.top);
  });
}

/* ---------- geld ---------- */
const FONT = '"Inter Variable", Inter, system-ui, sans-serif';
const NOTE = { 5000: ['#c98646', '#f3e2c8'], 2000: ['#4d79ad', '#dbe6f2'], 1000: ['#bd5d63', '#f4dcda'], 500: ['#7d8c86', '#e6ebe5'] };
const noteMats = new Map();
/** Biljet in eigen ontwerp: fijne golflijnen, boog, waardecijfer en een zilveren strook. */
function noteMat(v) {
  if (!noteMats.has(v)) {
    const [c, l] = NOTE[v], n = String(v / 100);
    noteMats.set(v, new THREE.MeshStandardMaterial({ roughness: 0.86, side: THREE.DoubleSide, map: canvasTexture(512, 270, (g, w, h) => {
      g.fillStyle = l; g.fillRect(0, 0, w, h); g.fillStyle = c; g.globalAlpha = 0.3; g.fillRect(0, 0, w, h);
      g.strokeStyle = c; g.globalAlpha = 0.45; g.lineWidth = 1.2;
      for (let i = 0; i < 26; i++) { g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, i * 11 + Math.sin(x * 0.022 + i * 0.5) * 9); g.stroke(); }
      g.globalAlpha = 0.75; g.lineWidth = 5; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(w * 0.52, h * 0.98, 62 + i * 22, Math.PI, TAU); g.stroke(); }
      g.globalAlpha = 0.85; g.fillStyle = c; g.fillRect(w * 0.52 - 110, h * 0.9, 220, 6);
      g.globalAlpha = 1; g.fillStyle = mix(c, '#1b1c1f', 0.35); g.textBaseline = 'middle'; g.font = `700 104px ${FONT}`; g.fillText(n, 26, h * 0.36);
      g.font = `600 22px ${FONT}`; g.fillText('EURO', 30, h * 0.66); g.textAlign = 'right'; g.font = `700 46px ${FONT}`; g.fillText(n, w - 76, h * 0.82);
      g.fillStyle = '#d9dde0'; g.fillRect(w - 58, 0, 34, h); g.fillStyle = '#f4f6f7'; for (let i = 0; i < 6; i++) g.fillRect(w - 52, 14 + i * 44, 22, 22);
      g.strokeStyle = c; g.globalAlpha = 0.6; g.lineWidth = 3; g.strokeRect(8, 8, w - 16, h - 16);
    }) }));
  }
  return noteMats.get(v);
}
const noteGeo = new THREE.PlaneGeometry(0.125, 0.066, 12, 1).rotateX(-Math.PI / 2);
{ const p = noteGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, 0.0012 + 0.0011 * Math.sin(p.getX(i) * 62) + 0.0006 * Math.sin(p.getZ(i) * 40)); noteGeo.computeVertexNormals(); }
const COIN = { 200: [0.0235, '#c9ccd1', '#d6b04e'], 100: [0.0215, '#d6b04e', '#c9ccd1'], 50: [0.019, '#d2a94a', '#d9b458'] };
const coinParts = new Map();
/** Munt met opstaande rand en geslagen cijfer; biljet licht gegolfd. */
export function moneyModel(v) {
  if (v >= 500) { const m = new THREE.Mesh(noteGeo, noteMat(v)); m.castShadow = true; m.receiveShadow = true; return m; }
  const [rad, rim, mid] = COIN[v] ?? COIN[50];
  if (!coinParts.has(v)) {
    const n = v < 100 ? String(v) : String(v / 100), met = { metalness: 0.82, roughness: 0.36, envMapIntensity: 1.1 };
    const face = new THREE.MeshStandardMaterial({ ...met, map: canvasTexture(160, 160, (g) => {
      g.fillStyle = rim; g.fillRect(0, 0, 160, 160); g.fillStyle = mid; g.beginPath(); g.arc(80, 80, 55, 0, 7); g.fill();
      g.strokeStyle = 'rgba(60,45,20,0.35)'; g.lineWidth = 2; for (const q of [55, 73]) { g.beginPath(); g.arc(80, 80, q, 0, 7); g.stroke(); }
      for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(60,45,20,0.4)'; g.beginPath(); g.arc(80 + Math.cos(i * 0.5236) * 64, 80 + Math.sin(i * 0.5236) * 64, 2.4, 0, 7); g.fill(); }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${v < 100 ? 54 : 74}px ${FONT}`;
      g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillText(n, 81.5, 85.5); g.fillStyle = 'rgba(58,42,18,0.82)'; g.fillText(n, 80, 84);
    }) });
    coinParts.set(v, [new THREE.CylinderGeometry(rad, rad, 0.0036, 28), [new THREE.MeshStandardMaterial({ ...met, color: rim }), face, face]]);
  }
  const g = new THREE.Mesh(...coinParts.get(v)); g.castShadow = true; g.receiveShadow = true; return g;
}
/** Een hand vol geld, netjes uitgespreid. */
export function moneyPile(coins) {
  const g = new THREE.Group(), notes = coins.filter((c) => c >= 500), cs = coins.filter((c) => c < 500);
  notes.forEach((v, i) => { const m = moneyModel(v); m.position.set(-0.02 + i * 0.018, 0.001 + i * 0.0022, -0.02 + i * 0.012); m.rotation.y = 0.15 - i * 0.16; g.add(m); });
  cs.forEach((v, i) => { const m = moneyModel(v); m.position.set(-0.05 + (i % 4) * 0.045, 0.004 + notes.length * 0.0022 + Math.floor(i / 4) * 0.004, 0.05 + Math.floor(i / 4) * 0.012); m.rotation.y = 1.57 + i; g.add(m); });
  return g;
}

/** Model voor iets dat iemand in de hand heeft of heeft neergezet. */
export function itemModel(h) {
  if (h.k === 'unit') {
    const d = def(h.ing), t = (h.cook?.[0] ?? 0) + (h.cook?.[1] ?? 0);
    if (d.prep === 'boil' || d.prep === 'fry') return h.cook?.[0] >= d.done * 0.6 ? cookedModel(h.ing, h.cook[0] > d.burn) : rawModel(h.ing);
    if (t > 0) { const g = grillModel(h.ing); g.userData.mats.forEach((m, i) => cookColor(m, h.cook[i], d, h.ing)); return g; }
    if (h.cut) { const g = new THREE.Group(); for (const [x, z, v] of [[-0.03, 0, 0], [0.035, 0.015, 1]]) { const p = pileModel(h.ing, v); p.position.set(x, 0, z); g.add(p); } return g; }
    return rawModel(h.ing);
  }
  if (h.k === 'portion') return pileModel(h.ing);
  if (h.k === 'batch') return cached(`batch:${h.ing}`, (k) => { const r = makeRng(9); tinted(k, () => k.at(0, 0, 0, () => shape(h.ing).pile(k, r), 1.3), rot); for (let i = 0; i < 8; i++) k.sphere(i % 2 ? '#8a9a52' : '#b9c2a0', 0.009, (r() - 0.5) * 0.09, 0.03 + r() * 0.01, (r() - 0.5) * 0.09, { scale: [1, 0.5, 1], n: 7, n2: 5 }); });
  if (h.k === 'dish') return dishModel(h.ings, h.spoiled, h.pack ?? null, h);
  if (h.k === 'pack') return packModel(h.id);
  if (h.k === 'drink') return drinkModel(h.id ?? { ings: h.ings ?? [], m: h.m });
  return moneyPile(h.coins ?? []);
}

/**
 * Render alle producten als plaatje voor de UI: transparante achtergrond, één vaste studio-opstelling
 * (zacht omgevingslicht, hoofdlicht linksboven, zachte schaduw op de grond).
 */
export function renderIcons(c, S = 224) {
  const icons = {}, r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setSize(S, S, false); r.setClearColor(0x000000, 0); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.95;
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(22, 1, 0.01, 6), pmrem = new THREE.PMREMGenerator(r);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.42; pmrem.dispose();
  const key = new THREE.DirectionalLight(0xfff4e6, 1.9); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.002;
  const fill = new THREE.DirectionalLight(0xe6eefc, 0.45);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.16 })); floor.receiveShadow = true;
  scene.add(key, key.target, fill, fill.target, floor);
  const box = new THREE.Box3(), ctr = new THREE.Vector3(), size = new THREE.Vector3(), dir = new THREE.Vector3(0.42, 0.62, 1).normalize();
  const shot = (obj) => {
    scene.add(obj); box.setFromObject(obj); box.getCenter(ctr); const rad = Math.max(0.03, box.getSize(size).length() / 2);
    floor.position.y = box.min.y - 0.0005;
    key.position.copy(ctr).add(new THREE.Vector3(-0.55, 1, 0.45).multiplyScalar(rad * 4)); key.target.position.copy(ctr);
    fill.position.copy(ctr).add(new THREE.Vector3(1, 0.4, 0.6)); fill.target.position.copy(ctr);
    Object.assign(key.shadow.camera, { left: -rad * 1.6, right: rad * 1.6, top: rad * 1.6, bottom: -rad * 1.6, near: rad, far: rad * 9 }); key.shadow.camera.updateProjectionMatrix();
    cam.position.copy(ctr).addScaledVector(dir, (rad / Math.sin(0.192)) * 0.9); cam.lookAt(ctr); r.render(scene, cam); scene.remove(obj);
    return r.domElement.toDataURL('image/png');
  };
  for (const id in c.ingredients) icons[id] = shot(rawModel(id));
  for (const id in c.drinks) icons[id] = shot(drinkModel(id));
  for (const id in PACKS) icons[id] = shot(packModel(id));
  icons.dish = (ings, pack = 'karton', opts) => (icons[`d:${ings.join()}:${pack}:${opts ? bakeOf(opts) : ''}`] ??= shot(dishModel(ings, false, pack, opts ?? { baked: true })));
  icons.drink = (ings, m = 'blend') => (icons[`m:${m}:${[...ings].sort().join()}`] ??= shot(drinkModel({ ings, m })));
  /** Plaatje van iets dat je vast kunt hebben (zelfde vorm als `itemModel`). */
  icons.of = (held) => shot(itemModel(held));
  return icons;
}
export { Kit };
