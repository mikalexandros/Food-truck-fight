import * as THREE from 'three';

/**
 * 3D-vormen voor alle streetfood-ingrediënten. Per ingrediënt:
 *   raw(k)      het hele product (koelkast, hand, snijplank)
 *   pile(k, r)  een portie klaargemaakt (bakje, gerecht); voor kook- en frituurproducten is dit het gare product
 *   half(k, b)  bovenste of onderste helft op de grill
 *   cooked      kleurfactor [r,g,b] als het gaar is
 * `$drinks[id]` beschrijft de kant-en-klare drankjes: `fill`, `kind`, `top(k)` (garnering op een beker)
 * en `model(k)` (het hele blikje/flesje/de hele beker).
 * Alle maten in meters rond de oorsprong, onderkant op y = 0.
 */
const TAU = Math.PI * 2, H = Math.PI / 2;
const V2 = (p) => new THREE.Vector2(p[0], p[1]);

/* ---------- bouwstenen ---------- */

const scatter = (k, r, n, fn, spread = 0.045) => { for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * spread; fn(Math.cos(a) * d, 0.012 + r() * 0.022, Math.sin(a) * d, r() * TAU); } };

/** Omwentelingslichaam uit een profiel [[straal, hoogte], ...]; `lie` legt de as langs x. */
function lathe(k, color, pts, x, y, z, o = {}) {
  const g = new THREE.LatheGeometry(pts.map(V2), o.n ?? 14);
  if (o.lie) g.rotateZ(-H);
  return k.add(g, color, x, y, z, { smooth: true, ...o });
}
/** Bol met een organische vervorming `f(x, y, z)` (eenheidsbol) als straalfactor. */
function blob(k, color, r, x, y, z, o = {}) {
  const g = new THREE.SphereGeometry(r, o.n ?? 12, o.n2 ?? 8), p = g.attributes.position, f = o.f ?? bump(0.06);
  for (let i = 0; i < p.count; i++) { const s = 1 + f(p.getX(i) / r, p.getY(i) / r, p.getZ(i) / r); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s); }
  g.computeVertexNormals();
  return k.add(g, color, x, y, z, { smooth: true, ...o });
}
const bump = (a, f = 2.2, ph = 0) => (x, y, z) => a * (Math.sin(x * f * 2.1 + 1 + ph) * Math.cos(y * f * 1.7 + 2) + Math.sin(z * f * 2.3 + y * f + ph));
const lobes = (n, a) => (x, y, z) => a * Math.cos(n * Math.atan2(z, x)) * (1 - y * y);
/** Buis langs een vloeiende lijn door `pts`. */
function tube(k, color, pts, rad, x, y, z, o = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), !!o.closed);
  const seg = o.seg ?? 12, n = o.n ?? 5, g = new THREE.TubeGeometry(c, seg, rad, n, !!o.closed);
  if (o.taper) { const p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i <= seg; i++) { const m = c.getPointAt(i / seg), f = o.taper(i / seg); for (let j = 0; j <= n; j++) { const q = i * (n + 1) + j; v.fromBufferAttribute(p, q).sub(m).multiplyScalar(f).add(m); p.setXYZ(q, v.x, v.y, v.z); } } }
  return k.add(g, color, x, y, z, { smooth: true, ...o });
}
/** Capsule langs de x-as. */
function caps(k, color, r, len, x, y, z, o = {}) {
  const g = new THREE.CapsuleGeometry(r, len, 3, o.n ?? 9); g.rotateZ(H);
  return k.add(g, color, x, y, z, { smooth: true, ...o });
}
/** Taartpunt (schijfsegment), plat op y. */
const wedge = (k, color, r, h, arc, x, y, z, o = {}) => k.add(new THREE.CylinderGeometry(r, r, h, o.n ?? 5, 1, false, 0, arc), color, x, y, z, o);
/** Blaadje: afgeplatte bol, lengte langs z. */
const leaf = (k, color, l, w, x, y, z, rot = [0, 0, 0], o = {}) => k.at(x, y, z, [0, rot[1], 0], () => k.sphere(color, 1, 0, 0, 0, { scale: [w, w * 0.16, l], n: 6, n2: 4, rot: [rot[0], 0, rot[2]], ...o }));
/** Blaadje dat vanuit (x, y, z) naar buiten wijst in richting `a`, `tilt` omhoog gekanteld. */
const petal = (k, color, l, w, x, y, z, a, tilt = 0.4, o = {}) => k.at(x, y, z, [0, H - a, 0], () => k.at(0, 0, 0, [-tilt, 0, 0], () => k.sphere(color, 1, 0, 0, l, { scale: [w, w * 0.16, l], n: 6, n2: 3, ...o })));
/** Golvende reep (spek): lengte langs x, breedte langs z. */
function ribbon(k, color, len, w, amp, waves, x, y, z, o = {}) {
  const n = o.seg ?? 8, t = o.t ?? 0.0035, top = [], bot = [];
  for (let i = 0; i <= n; i++) { const u = i / n, px = (u - 0.5) * len, py = amp * Math.sin(u * waves * TAU + (o.ph ?? 0)); top.push([px, py + t]); bot.unshift([px, py]); }
  return k.extrude(color, [...top, ...bot], w, x, y + amp, z, o);
}
/** Vloeiende gesloten vorm door punten. */
function spline(pts) { const s = new THREE.Shape(), p = pts.map(V2); s.moveTo(p[0].x, p[0].y); s.splineThru([...p.slice(1), p[0]]); return s; }
/** Twee helften voor de grill: dezelfde vorm, half zo dik, boven op elkaar. */
const split = (fn, h) => (k, b) => k.at(0, b ? h * 0.46 : 0, 0, () => fn(k), [1, 0.54, 1]);
/** Halve bol (boven- of onderkant). */
const dome = (k, color, r, x, y, z, o = {}) => k.add(new THREE.SphereGeometry(r, o.n ?? 14, o.n2 ?? 5, 0, TAU, o.under ? H : 0, H), color, x, y, z, { smooth: true, ...o });
/** Plasje saus met een onregelmatige rand. */
const puddle = (k, color, r, x, y, z, o = {}) => blob(k, color, r, x, y, z, { scale: [1, 0.16, 1], n: 20, n2: 5, mat: 'gloss', f: (px, py, pz) => 0.13 * Math.sin(Math.atan2(pz, px) * 3 + (o.ph ?? 0)) + 0.08 * Math.cos(Math.atan2(pz, px) * 5), ...o });
/** Zigzag-straal saus uit een knijpfles. */
function drizzle(k, color, r, n = 9, w = 0.03, len = 0.09) {
  const pts = []; for (let i = 0; i <= n; i++) pts.push([(i / n - 0.5) * len + (r() - 0.5) * 0.006, 0.006, (i % 2 ? 1 : -1) * w * (0.75 + r() * 0.25)]);
  tube(k, color, pts, 0.0042, 0, 0, 0, { seg: n * 6, n: 5, mat: 'gloss' });
  for (const p of [pts[0], pts[n]]) k.sphere(color, 0.0044, ...p, { n: 6, n2: 4, mat: 'gloss' });
}

/**
 * Fles. `glass` is de kleur van gekleurd glas (dekkend glanzend) of null voor helder glas met `liquid` erin.
 */
function bottle(k, o) {
  const { r = 0.03, h = 0.17, neck = 0.011, sh = 0.52, shl = 0.2, glass = null, liquid = '#ffffff', level = 0.8, cap = '#c9ccd0', capH = 0.014, capMat = 'metal', label = null, lw = 0.3, ly = 0.3, band = null, n = 14 } = o;
  const prof = (rr, nk, top) => { const p = [[0, 0.002], [rr * 0.9, 0.002], [rr, 0.008], [rr, h * sh]]; for (let i = 1; i <= 5; i++) { const t = i / 5; p.push([nk + (rr - nk) * (Math.cos(t * Math.PI) + 1) / 2, h * (sh + shl * t)]); } p.push([nk, top]); return p; };
  if (glass) lathe(k, glass, prof(r, neck, h), 0, 0, 0, { n, mat: 'gloss' });
  else {
    const lv = h * level, lp = prof(r - 0.003, neck - 0.003, h).filter((p) => p[1] < lv); lp.push([lp.at(-1)[0], lv]); lp.shift(); lp.shift();
    lathe(k, o.empty ?? '#dfe7e8', prof(r, neck, h), 0, 0, 0, { n, mat: 'gloss' });
    lathe(k, liquid, lp.map(([a, b]) => [a + 0.0034, b]), 0, 0, 0, { n, mat: 'gloss' });
  }
  k.cyl(cap, neck + 0.002, neck + 0.0025, capH, 0, h + capH / 2 - 0.004, 0, { n, mat: capMat });
  if (label) { k.cyl(label, r + 0.0012, r + 0.0012, h * lw, 0, h * ly, 0, { n, open: true }); if (band) k.cyl(band, r + 0.0018, r + 0.0018, h * lw * 0.28, 0, h * ly, 0, { n, open: true }); }
}
/** Conservenblik met wikkel. */
function tin(k, r, h, wrap, band, n = 18) {
  k.cyl('#c5cacf', r, r, h, 0, h / 2, 0, { n, mat: 'metal' });
  for (const y of [0.003, h - 0.003]) k.torus('#d5d9dd', r, 0.0022, 0, y, 0, { rot: [H, 0, 0], n: 5, n2: n, mat: 'metal' });
  k.cyl(wrap, r + 0.0008, r + 0.0008, h * 0.8, 0, h / 2, 0, { n, open: true });
  if (band) k.cyl(band, r + 0.0013, r + 0.0013, h * 0.3, 0, h * 0.5, 0, { n, open: true });
}
/** Glazen pot met deksel en inhoud. */
function jar(k, r, h, fill, lid, n = 16) {
  lathe(k, fill, [[0, 0.004], [r - 0.004, 0.004], [r - 0.003, h * 0.8], [0, h * 0.8]], 0, 0, 0, { n, mat: 'gloss' });
  lathe(k, '#ffffff', [[0, 0], [r * 0.94, 0], [r, 0.006], [r, h * 0.78], [r * 0.86, h * 0.88], [r * 0.86, h * 0.93]], 0, 0, 0, { n, mat: 'glass' });
  k.cyl(lid, r * 0.9, r * 0.9, h * 0.13, 0, h * 0.94, 0, { n, mat: 'metal' });
}
/** Knijpfles met spuitdop. */
function squeeze(k, body, cap, h = 0.15, r = 0.027, band = null) {
  lathe(k, body, [[0, 0], [r * 0.92, 0], [r, 0.006], [r, h * 0.62], [r * 0.82, h * 0.74], [r * 0.5, h * 0.8], [r * 0.5, h * 0.82]], 0, 0, 0, { n: 14, mat: 'gloss' });
  lathe(k, cap, [[r * 0.56, h * 0.8], [r * 0.56, h * 0.86], [r * 0.3, h * 0.9], [r * 0.12, h], [0, h]], 0, 0, 0, { n: 12, mat: 'gloss' });
  if (band) k.cyl(band, r + 0.0007, r + 0.0007, h * 0.26, 0, h * 0.34, 0, { n: 14, open: true });
}
/** Beker met ijs en rietje (zelfde maat als de glazen in models.js). */
function cup(k, fill, top) {
  k.cyl(fill, 0.034, 0.026, 0.115, 0, 0.063, 0, { n: 16, mat: 'gloss' });
  k.cyl('#ffffff', 0.038, 0.029, 0.135, 0, 0.0685, 0, { n: 16, mat: 'glass', open: true });
  k.cyl('#e4eaec', 0.029, 0.029, 0.006, 0, 0.003, 0, { n: 16 });
  for (const [x, z] of [[0.012, 0.012], [-0.014, -0.006], [0.006, -0.016]]) k.box('#eef5f7', 0.016, 0.016, 0.016, x, 0.118, z, { rot: [x * 30, z * 30, 0.4], r: 0.003, mat: 'gloss' });
  k.cyl('#2c2d30', 0.003, 0.003, 0.16, -0.012, 0.11, 0.012, { rot: [0.12, 0, 0.18], n: 6 });
  top?.(k);
}

/* ---------- producten met een eigen vorm ---------- */

const STEAK = spline([[-0.085, -0.02], [-0.058, -0.054], [0, -0.06], [0.06, -0.046], [0.09, -0.01], [0.076, 0.034], [0.03, 0.056], [-0.03, 0.05], [-0.076, 0.026]]);
function steak(k, y, th, top) {
  k.extrude('#a23a33', STEAK, th, 0, y, 0, { rot: [H, 0, 0], bevel: Math.min(0.005, th * 0.3), curve: 3, smooth: true, mat: 'gloss' });
  tube(k, '#ecd2c0', [[0.088, y, -0.012], [0.078, y, 0.032], [0.032, y, 0.055], [-0.028, y, 0.05], [-0.07, y, 0.03]], th * 0.42, 0, 0, 0, { seg: 10, n: 5 });
  if (top) for (const [x, z, l, a] of [[-0.02, -0.01, 0.05, 0.5], [0.03, -0.022, 0.04, -0.3], [0.02, 0.014, 0.045, 0.25], [-0.045, 0.012, 0.03, -0.5]]) k.box('#d79b8f', l, 0.002, 0.0035, x, y + th / 2, z, { rot: [0, a, 0], r: 0 });
}
const chicken = (k) => { blob(k, '#ecbfa6', 0.06, -0.012, 0.024, 0, { scale: [1.38, 0.4, 0.95], n: 14, n2: 8, f: (x, y, z) => 0.1 * x * z + 0.05 * Math.sin(x * 3), mat: 'gloss' }); blob(k, '#f1c9b2', 0.03, 0.05, 0.02, 0.022, { scale: [1.5, 0.5, 0.8], rot: [0, -0.4, 0], n: 9, n2: 6, mat: 'gloss' }); };
const patty = (k, c = '#b3534b', r = 1) => lathe(k, c, [[0, 0], [0.06 * r, 0], [0.069 * r, 0.006], [0.07 * r, 0.015], [0.064 * r, 0.022], [0, 0.024]], 0, 0, 0, { n: 20 });
const sausages = (k, c = '#cf8f7c') => { for (const [z, a] of [[-0.019, 0.08], [0.019, -0.1]]) { caps(k, c, 0.0155, 0.105, 0, 0.0155, z, { rot: [0, a, 0], mat: 'gloss' }); for (const s of [-1, 1]) k.sphere('#b8776a', 0.005, s * 0.07 * Math.cos(a), 0.0155, z - s * 0.07 * Math.sin(a), { n: 6, n2: 4 }); } };
function shrimp(k, x, z, rot, a, b, s = 1, lite = false) {
  k.at(x, 0.012 * s, z, [0, rot, 0], () => {
    const pts = []; for (let i = 0; i <= 6; i++) { const t = 0.2 + i * 0.6, rr = 0.024 - i * 0.0012; pts.push([Math.cos(t) * rr, 0, Math.sin(t) * rr]); }
    tube(k, a, pts, 0.012, 0, 0, 0, { seg: 8, n: 6, taper: (u) => 1 - u * 0.62, scale: [1, 0.9, 1] });
    k.sphere(a, 0.0118, pts[0][0], 0, pts[0][2], { scale: [1, 0.9, 1], n: 6, n2: 4 });
    for (let i = 1; i < 6; i += lite ? 9 : 2) { const t = 0.2 + i * 0.6, rr = 0.024 - i * 0.0012; k.torus(b, 0.0122 * (1 - (i / 6) * 0.62), 0.0012, Math.cos(t) * rr, 0, Math.sin(t) * rr, { rot: [0, -t, 0], n: 3, n2: 6, scale: [1, 0.9, 1] }); }
    const e = pts[6], d = 3.8 + H; for (const f of [-0.45, 0.45]) leaf(k, b, 0.0095, 0.006, e[0] + Math.sin(-d + f + Math.PI) * 0.008, 0, e[2] + Math.cos(-d + f + Math.PI) * 0.008, [0, -d + f + Math.PI, 0], { n: 5, n2: 3 });
  }, s);
}
const shrimps = (k, a, b, lite) => { shrimp(k, -0.04, -0.022, 0.2, a, b, 1.25, lite); shrimp(k, 0.036, -0.03, 2.4, a, b, 1.25, lite); shrimp(k, 0.004, 0.04, 4.3, a, b, 1.25, lite); };
const FILLET = spline([[-0.086, -0.028], [-0.02, -0.04], [0.06, -0.036], [0.09, -0.006], [0.07, 0.03], [0, 0.04], [-0.07, 0.034], [-0.094, 0.004]]);
function salmon(k, y, th, top) {
  k.extrude('#ee8560', FILLET, th, 0, y, 0, { rot: [H, 0, 0], bevel: Math.min(0.006, th * 0.3), curve: 3, smooth: true, mat: 'gloss' });
  if (top) for (let i = 0; i < 6; i++) for (const s of [-1, 1]) k.box('#f8c6ae', 0.0028, 0.002, 0.03, -0.062 + i * 0.026 + 0.004, y + th / 2, s * 0.014, { rot: [0, s * 0.42, 0], r: 0 });
  else k.extrude('#8b959b', FILLET, 0.003, 0, y - th / 2, 0, { rot: [H, 0, 0], curve: 2, scale: 0.985, mat: 'metal' });
}
const bacon = (k, n = 3, seg = 8) => { for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * 0.036, ph = i * 1.3; ribbon(k, '#ab473f', 0.165, 0.012, 0.004, 2.2, 0, 0, z - 0.008, { ph, seg }); ribbon(k, '#f1dccd', 0.165, 0.006, 0.004, 2.2, 0, 0, z + 0.001, { ph, seg }); ribbon(k, '#b9554a', 0.165, 0.008, 0.004, 2.2, 0, 0, z + 0.008, { ph, seg }); } };
const eggWhite = (k, r = 0.07) => blob(k, '#fbf7ee', r, 0, 0.004, 0, { scale: [1, 0.09, 0.92], n: 28, n2: 4, f: (x, y, z) => 0.1 * Math.sin(Math.atan2(z, x) * 3 + 0.6) + 0.05 * Math.cos(Math.atan2(z, x) * 4 + 1), mat: 'gloss' });
const yolk = (k, r = 0.024) => k.sphere('#f0ab2e', r, 0.006, r * 0.4, -0.004, { scale: [1, 0.6, 1], n: 14, n2: 7, mat: 'gloss' });
function corn(k, half) {
  for (let ring = 0; ring < 9; ring++) for (let i = 0; i < 9; i++) {
    const a = ((i + (ring % 2) / 2) / 9) * TAU; if (half != null && (Math.sin(a) > 0) !== half) continue;
    const r = 0.0215 - Math.max(0, ring - 5) * 0.003 - (ring === 0 ? 0.003 : 0);
    k.sphere((ring * 2 + i) % 3 ? '#eebf38' : '#f4cf58', 0.0105, -0.074 + ring * 0.0185, 0.031 + Math.sin(a) * r, Math.cos(a) * r, { scale: [1, 1, 1], n: 5, n2: 3 });
  }
}
const pepper = (k, c, x, z, a) => k.at(x, 0.017, z, [0, a, 0], () => {
  lathe(k, c, [[0, -0.05], [0.006, -0.046], [0.012, -0.03], [0.0165, 0], [0.017, 0.022], [0.013, 0.04], [0.005, 0.047], [0, 0.048]], 0, 0, 0, { lie: true, n: 10, mat: 'gloss' });
  k.cyl('#6f9a45', 0.0075, 0.009, 0.006, 0.049, 0, 0, { rot: [0, 0, H], n: 8 }); tube(k, '#6f9a45', [[0.05, 0, 0], [0.062, 0.004, 0], [0.07, 0.012, 0.002]], 0.003, 0, 0, 0, { seg: 4, n: 5 });
});
/** Citrusschijfje: halve maan met schil en vruchtvlees. */
const citrus = (k, rind, flesh, r = 0.026) => { k.add(new THREE.CylinderGeometry(r, r, 0.014, 10, 1, false, 0, Math.PI), rind, 0, 0, 0, { smooth: true }); k.add(new THREE.CylinderGeometry(r * 0.84, r * 0.84, 0.0156, 10, 1, false, 0, Math.PI), flesh, 0, 0, -0.0008, { mat: 'gloss' }); };
/** Halve vrucht met het snijvlak omhoog. */
function cutHalf(k, skin, rim, flesh, r, x, z, o = {}) {
  const s = o.scale ?? [1, 0.9, 1];
  k.at(x, r * s[1], z, [0, o.rot ?? 0, 0], () => { dome(k, skin, r, 0, 0, 0, { under: true, n: 14, n2: 6, mat: o.mat }); k.cyl(rim, r, r, 0.002, 0, 0, 0, { n: 14 }); k.cyl(flesh, r * 0.86, r * 0.86, 0.0026, 0, 0.0004, 0, { n: 14, mat: 'gloss' }); o.top?.(k); }, s);
}
const MUSH = (() => { const s = new THREE.Shape(); s.moveTo(-0.021, 0.012); s.absarc(0, 0.012, 0.021, Math.PI, 0, true); s.lineTo(0.007, 0.012); s.lineTo(0.008, -0.012); s.lineTo(-0.008, -0.012); s.lineTo(-0.007, 0.012); return s; })();
const strawberry = (k, x, z, rot, s = 1) => k.at(x, 0, z, [0, rot, 0], () => {
  lathe(k, '#c9303a', [[0, 0], [0.008, 0.003], [0.017, 0.016], [0.021, 0.03], [0.018, 0.04], [0.008, 0.045], [0, 0.045]], 0, 0, 0, { n: 10, mat: 'gloss' });
  for (let i = 0; i < 5; i++) { const a = i * 1.257; petal(k, '#4f8f3c', 0.007, 0.005, 0, 0.0462, 0, a, -0.25); }
  for (let i = 0; i < (s < 0.9 ? 0 : 7); i++) { const a = i * 2.4, y = 0.012 + (i % 3) * 0.01, rr = 0.014 + (y - 0.012) * 0.33; k.add(new THREE.TetrahedronGeometry(0.002), '#f0d68a', Math.cos(a) * rr, y, Math.sin(a) * rr); }
}, s);
const sprig = (k, c1, c2, n, r) => { for (let i = 0; i < n; i++) { const a = i * 2.4 + r() * 0.5, l = 0.03 + r() * 0.035, hh = 0.075 + r() * 0.03, x = Math.cos(a) * l, z = Math.sin(a) * l; tube(k, '#6fa04c', [[0, 0.004, 0], [x * 0.3, hh * 0.55, z * 0.3], [x, hh, z]], 0.0018, 0, 0, 0, { seg: 4, n: 4 }); for (let j = 0; j < 4; j++) petal(k, (i + j) % 2 ? c1 : c2, 0.009, 0.008, x, hh, z, a + (j - 1.5) * 1.3, 0.15 + (j % 2) * 0.5); } };

/* ---------- catalogus ---------- */

export default {
  /* --- bodems --- */
  tortilla: {
    raw: (k) => { for (let i = 0; i < 6; i++) k.cyl(i % 2 ? '#ead29c' : '#e2c486', 0.088, 0.088, 0.0055, (i % 3 - 1) * 0.004, 0.004 + i * 0.0068, (i % 2) * 0.004, { n: 24, scale: [1, 1, 0.97], rot: [0, i * 1.1, 0] }); for (let i = 0; i < 8; i++) k.cyl(i % 2 ? '#c9a064' : '#b88a4c', 0.008 + (i % 3) * 0.003, 0.008, 0.0012, Math.cos(i * 2.2) * (0.03 + (i % 3) * 0.014), 0.0412, Math.sin(i * 2.2) * (0.03 + (i % 2) * 0.02), { n: 8 }); },
    pile: (k) => { for (let i = 0; i < 3; i++) k.cyl(i % 2 ? '#ead29c' : '#e2c486', 0.075, 0.075, 0.0055, 0, 0.004 + i * 0.0068, 0, { n: 20, rot: [0, i, 0] }); for (let i = 0; i < 6; i++) k.cyl('#c39a5c', 0.009, 0.008, 0.0012, Math.cos(i * 2.2) * (0.026 + (i % 3) * 0.012), 0.0208, Math.sin(i * 2.2) * 0.04, { n: 7 }); },
  },
  pizzabodem: {
    raw: (k) => { lathe(k, '#e8d2a2', [[0, 0.006], [0.066, 0.006], [0.072, 0.014], [0.08, 0.017], [0.087, 0.014], [0.09, 0.007], [0.087, 0.001], [0, 0]], 0, 0, 0, { n: 28 }); for (let i = 0; i < 7; i++) k.cyl('#f8f1e0', 0.008 + (i % 3) * 0.004, 0.008, 0.001, Math.cos(i * 2.4) * (0.02 + (i % 3) * 0.016), 0.0066, Math.sin(i * 2.4) * (0.02 + (i % 3) * 0.016), { n: 8 }); },
    pile: (k) => lathe(k, '#e8d2a2', [[0, 0.005], [0.055, 0.005], [0.06, 0.012], [0.067, 0.0145], [0.073, 0.012], [0.075, 0.006], [0.072, 0.001], [0, 0]], 0, 0, 0, { n: 24 }),
  },
  broodje: {
    raw: (k) => bun(k, 1),
    pile: (k) => bun(k, 0.74),
  },
  pasta: {
    raw: (k) => { for (let i = 0; i < 19; i++) { const a = i * 2.4, d = Math.sqrt(i / 19) * 0.0125; k.cyl(i % 3 ? '#ead28e' : '#dfc276', 0.0026, 0.0026, 0.168 + (i % 4) * 0.003, 0, 0.0155 + Math.sin(a) * d, Math.cos(a) * d, { rot: [0, 0, H], n: 5 }); } k.cyl('#f4efe6', 0.0162, 0.0162, 0.034, 0, 0.0155, 0, { rot: [0, 0, H], n: 12 }); k.cyl('#a8372c', 0.0166, 0.0166, 0.008, 0, 0.0155, 0, { rot: [0, 0, H], n: 12 }); },
    pile: (k, r) => { for (let i = 0; i < 11; i++) { const a = r() * TAU, d = r() * 0.022; k.torus(i % 2 ? '#f0d88c' : '#e5c672', 0.013 + r() * 0.02, 0.0042, Math.cos(a) * d, 0.007 + i * 0.0026, Math.sin(a) * d, { rot: [H + (r() - 0.5) * 0.7, (r() - 0.5) * 0.7, 0], scale: [1, 0.7 + r() * 0.3, 1], n: 4, n2: 10 }); } },
  },
  rijst: {
    raw: (k) => { lathe(k, '#cdb992', [[0, 0], [0.05, 0], [0.061, 0.012], [0.063, 0.06], [0.054, 0.093], [0.033, 0.108], [0.036, 0.118], [0.046, 0.128], [0.04, 0.126], [0, 0.122]], 0, 0, 0, { n: 16, fade: 0.18 }); k.torus('#8a6a42', 0.034, 0.003, 0, 0.109, 0, { rot: [H, 0, 0], n: 5, n2: 14 }); k.cyl('#f6f3e8', 0.039, 0.039, 0.002, 0, 0.126, 0, { n: 14 }); k.cyl('#8e3b2e', 0.0636, 0.0626, 0.03, 0, 0.05, 0, { n: 16, open: true }); k.cyl('#f1ead8', 0.064, 0.063, 0.012, 0, 0.05, 0, { n: 16, open: true }); },
    pile: (k, r) => { dome(k, '#f5f2e8', 0.05, 0, 0, 0, { scale: [1, 0.56, 1], n: 14, n2: 4 }); for (let i = 0; i < 22; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 0.046; k.sphere(i % 3 ? '#fdfbf4' : '#e9e4d4', 0.0032, Math.cos(a) * d, 0.028 * Math.sqrt(1 - (d / 0.05) ** 2) + 0.001, Math.sin(a) * d, { scale: [2.3, 1, 1], rot: [0, r() * TAU, 0], n: 4, n2: 3 }); } },
  },
  friet: {
    raw: (k) => { const r = rnd(4); k.box('#b08a5c', 0.1, 0.006, 0.07, 0, 0.003, 0, { r: 0.002 }); for (const sgn of [-1, 1]) { k.box('#c29a68', 0.1, 0.03, 0.005, 0, 0.018, sgn * 0.036, { r: 0, rot: [sgn * 0.2, 0, 0] }); k.box('#b89060', 0.005, 0.03, 0.07, sgn * 0.051, 0.018, 0, { r: 0, rot: [0, 0, -sgn * 0.2] }); } for (let i = 0; i < 16; i++) k.box(i % 3 ? '#efe0a8' : '#e6d290', 0.07 + r() * 0.022, 0.0105, 0.0105, (r() - 0.5) * 0.012, 0.012 + Math.floor(i / 5) * 0.0105 + r() * 0.003, ((i % 5) - 2) * 0.0125 + (r() - 0.5) * 0.004, { rot: [r() * 0.4, (r() - 0.5) * 0.3, (r() - 0.5) * 0.12], r: 0 }); },
    pile: (k, r) => { for (let i = 0; i < 13; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 0.028; k.box(r.pick(['#e2b048', '#d59c32', '#ebc264']), 0.046 + r() * 0.03, 0.009, 0.009, Math.cos(a) * d, 0.006 + i * 0.0024, Math.sin(a) * d, { rot: [(r() - 0.5) * 0.5, r() * TAU, (r() - 0.5) * 0.5], r: 0 }); } },
  },

  /* --- grill --- */
  rund: {
    cooked: [0.44, 0.32, 0.24],
    raw: (k) => steak(k, 0.015, 0.03, true),
    half: (k, b) => steak(k, b ? 0.0225 : 0.0075, 0.015, b),
    pile: (k, r) => scatter(k, r, 8, (x, y, z, a) => k.at(x, y, z, [r() * 0.4, a, 0], () => { k.box(r() < 0.5 ? '#5f3120' : '#74401f', 0.044, 0.012, 0.015, 0, 0, 0, { r: 0 }); k.box('#b0605a', 0.0445, 0.006, 0.0105, 0, 0, 0, { r: 0 }); })),
  },
  kip: {
    cooked: [0.8, 0.62, 0.34],
    raw: chicken,
    half: split(chicken, 0.048),
    pile: (k, r) => scatter(k, r, 6, (x, y, z, a) => k.at(x, y, z, [r() * 0.3, a, 0], () => { k.box(r() < 0.5 ? '#dfaa62' : '#d0924a', 0.036, 0.016, 0.02, 0, 0, 0, { r: 0.005 }); for (const s of [-1, 1]) k.box('#6e4322', 0.004, 0.003, 0.0195, s * 0.008, 0.0072, 0, { r: 0 }); }), 0.04),
  },
  burger: {
    cooked: [0.42, 0.32, 0.26],
    raw: (k) => { patty(k); for (let i = 0; i < 9; i++) k.rock('#e3bcb0', 0.0035, Math.cos(i * 2.4) * (0.015 + (i % 4) * 0.011), 0.0235, Math.sin(i * 2.4) * (0.015 + (i % 4) * 0.011), { scale: [1, 0.3, 1] }); },
    half: split((k) => patty(k), 0.024),
    pile: (k) => { patty(k, '#5c3222', 0.8); for (let i = -2; i <= 2; i++) k.box('#2f1a12', 0.004, 0.002, 0.1 * Math.cos(i * 0.4) , i * 0.02, 0.0245, 0, { r: 0 }); },
  },
  worst: {
    cooked: [0.62, 0.5, 0.36],
    raw: (k) => sausages(k),
    half: split((k) => sausages(k), 0.031),
    pile: (k, r) => scatter(k, r, 8, (x, y, z, a) => k.at(x, y, z, [0.5 + r() * 0.5, a, 0], () => { k.cyl('#7a3f26', 0.0145, 0.0145, 0.008, 0, 0, 0, { n: 9 }); k.cyl('#c98a6a', 0.0125, 0.0125, 0.0088, 0, 0, 0, { n: 9 }); }), 0.04),
  },
  garnalen: {
    cooked: [1, 0.66, 0.5],
    raw: (k) => shrimps(k, '#d9b6aa', '#c7a59c'),
    half: (k, b) => split((kk) => shrimps(kk, '#e2bdb0', '#d0aca2', !b), 0.028)(k, b),
    pile: (k, r) => { for (let i = 0; i < 3; i++) shrimp(k, Math.cos(i * 2.1 + 0.4) * 0.026, Math.sin(i * 2.1 + 0.4) * 0.026, r() * TAU, '#ef8a5a', '#f7c4a4', 0.95); },
  },
  zalm: {
    cooked: [0.92, 0.74, 0.58],
    raw: (k) => { salmon(k, 0.016, 0.026, true); k.extrude('#8b959b', FILLET, 0.003, 0, 0.003, 0, { rot: [H, 0, 0], curve: 2, scale: 0.985, mat: 'metal' }); },
    half: (k, b) => salmon(k, b ? 0.02 : 0.0085, 0.013, b),
    pile: (k, r) => scatter(k, r, 5, (x, y, z, a) => k.at(x, y, z, [r() * 0.25, a, 0], () => { k.box(r() < 0.5 ? '#ee9a78' : '#e88a66', 0.034, 0.016, 0.024, 0, 0, 0, { r: 0.005, mat: 'gloss' }); for (const s of [-1, 0, 1]) k.box('#f9d3c0', 0.0025, 0.002, 0.022, s * 0.009, 0.0078, 0, { r: 0 }); k.box('#c9703c', 0.03, 0.002, 0.02, 0, -0.0078, 0, { r: 0 }); }), 0.036),
  },
  bacon: {
    cooked: [0.6, 0.48, 0.36],
    raw: (k) => bacon(k),
    half: split((k) => bacon(k, 3, 6), 0.012),
    pile: (k, r) => scatter(k, r, 5, (x, y, z, a) => k.at(x, y - 0.008, z, [0, a, (r() - 0.5) * 0.3], () => { ribbon(k, '#7e2f22', 0.05, 0.011, 0.004, 1.5, 0, 0, -0.004, { seg: 5, ph: a }); ribbon(k, '#d9a868', 0.05, 0.006, 0.004, 1.5, 0, 0, 0.0045, { seg: 5, ph: a }); }), 0.03),
  },
  ei: {
    cooked: [1, 0.94, 0.82],
    raw: (k) => { for (const [x, z, a, c] of [[-0.026, 0.008, 0.3, '#e6c9a6'], [0.03, -0.012, -0.9, '#f1e4d0']]) blob(k, c, 0.027, x, 0.027, z, { scale: [1.3, 1, 1], rot: [0, a, 0], n: 14, n2: 9, f: (px) => -0.1 * px, mat: 'gloss' }); },
    half: (k, b) => (b ? yolk(k) : eggWhite(k)),
    pile: (k) => { eggWhite(k, 0.052); yolk(k, 0.02); },
  },
  tofu: {
    cooked: [0.94, 0.74, 0.44],
    raw: (k) => { k.box('#efe7d2', 0.1, 0.044, 0.066, 0, 0.022, 0, { r: 0.006, seg: 2 }); },
    half: (k, b) => k.box('#efe7d2', 0.1, 0.022, 0.066, 0, b ? 0.033 : 0.011, 0, { r: 0.005 }),
    pile: (k, r) => scatter(k, r, 6, (x, y, z, a) => k.at(x, y, z, [0, a, 0], () => { k.box('#f2ead6', 0.023, 0.02, 0.023, 0, 0, 0, { r: 0.004 }); k.box('#d7a556', 0.0195, 0.002, 0.0195, 0, 0.0094, 0, { r: 0 }); }), 0.04),
  },
  mais: {
    cooked: [0.86, 0.64, 0.38],
    raw: (k) => { corn(k); k.cyl('#c9c08a', 0.012, 0.016, 0.012, -0.093, 0.032, 0, { rot: [0, 0, H], n: 8 }); for (const s of [-1, 0, 1]) leaf(k, s ? '#8fae5a' : '#a3bd6c', 0.02, 0.05, -0.1 + Math.abs(s) * 0.012, s ? 0.022 : 0.008, s * 0.03, [0, H - s * 0.75, s * 0.5]); },
    half: (k, b) => corn(k, b),
    pile: (k, r) => scatter(k, r, 24, (x, y, z, a) => k.box(r() < 0.75 ? '#f0c53e' : '#d99e2e', 0.013, 0.011, 0.012, x, y, z, { rot: [a, a, 0], r: 0 })),
  },

  /* --- koken --- */
  aardappel: {
    raw: (k) => { for (const [x, z, s, a, c] of [[-0.032, 0.012, 1, 0.3, '#c8a66c'], [0.04, 0.02, 0.85, 1.4, '#bf9a5e'], [0.012, -0.04, 0.9, 2.5, '#d0b078']]) { blob(k, c, 0.036 * s, x, 0.029 * s, z, { scale: [1.25, 0.8, 0.95], rot: [0, a, 0], n: 12, n2: 8, f: bump(0.07, 1.8, a), fade: 0.15 }); for (let i = 0; i < 3; i++) k.rock('#8e6c3c', 0.0022, x + Math.cos(a + i * 2) * 0.02 * s, 0.05 * s, z + Math.sin(a + i * 2) * 0.015 * s, { scale: [1, 0.4, 1] }); } },
    pile: (k, r) => { scatter(k, r, 7, (x, y, z, a) => blob(k, r() < 0.5 ? '#ecd98e' : '#e3cb78', 0.017, x, y + 0.002, z, { scale: [1.2, 0.85, 0.95], rot: [r(), a, 0], n: 7, n2: 5, f: bump(0.1, 2, a) }), 0.036); scatter(k, r, 6, (x, y, z) => k.rock('#5f9440', 0.003, x, y + 0.016, z, { scale: [1, 0.4, 1] }), 0.03); },
  },

  /* --- snijden --- */
  avocado: {
    raw: (k) => {
      blob(k, '#3d4f2a', 0.04, -0.03, 0.038, -0.012, { scale: [1, 0.95, 1.3], rot: [0, 0.5, 0], n: 14, n2: 9, f: (x, y, z) => -0.16 * Math.max(0, z) + 0.006 * Math.sin(x * 5) * Math.sin(y * 5 + z * 4), fade: 0.2 });
      cutHalf(k, '#3d4f2a', '#7f9a3e', '#d6dd8a', 0.038, 0.045, 0.02, { scale: [1, 0.85, 1.25], rot: -0.4, top: () => k.sphere('#7a4a26', 0.016, 0, 0.001, 0.006, { scale: [1, 0.7, 1], n: 10, n2: 6, mat: 'gloss' }) });
    },
    pile: (k, r) => scatter(k, r, 6, (x, y, z, a) => k.at(x, y - 0.004, z, [H + (r() - 0.5) * 0.5, 0, a], () => { k.torus(r() < 0.5 ? '#cfd97e' : '#c2d06a', 0.024, 0.008, 0, 0, 0, { arc: 2.5, n: 4, n2: 6, scale: [1, 1, 0.7] }); k.torus('#55702f', 0.0305, 0.0028, 0, 0, 0, { arc: 2.5, n: 4, n2: 6 }); }), 0.034),
  },
  tomaat: {
    raw: (k) => { blob(k, '#cf3b2c', 0.046, 0, 0.04, 0, { scale: [1.05, 0.86, 1.05], n: 16, n2: 10, f: (x, y, z) => lobes(5, 0.035)(x, y, z) - 0.1 * Math.max(0, y - 0.75), mat: 'gloss' }); for (let i = 0; i < 5; i++) petal(k, '#3f7f36', 0.011, 0.0055, 0, 0.0795, 0, i * 1.257, -0.12); k.cyl('#4a7a34', 0.0028, 0.004, 0.016, 0, 0.085, 0, { n: 5, rot: [0.2, 0, 0] }); },
    pile: (k, r) => scatter(k, r, 9, (x, y, z, a) => k.at(x, y, z, [r() * 0.7, a, r() * 0.5], () => { wedge(k, r() < 0.6 ? '#d4412f' : '#c2302a', 0.024, 0.013, 1.15, 0, 0, 0, { n: 4, mat: 'gloss' }); wedge(k, '#e88a5c', 0.014, 0.0136, 1.0, 0.0015, 0, 0.0015, { n: 2, mat: 'gloss' }); }), 0.04),
  },
  ui: {
    raw: (k) => { lathe(k, '#8f2f5e', [[0, 0.002], [0.012, 0.002], [0.034, 0.014], [0.045, 0.038], [0.04, 0.062], [0.022, 0.08], [0.008, 0.09], [0.004, 0.104], [0, 0.106]], 0, 0, 0, { n: 16, mat: 'gloss' }); k.cyl('#c9a58c', 0.0045, 0.008, 0.02, 0, 0.098, 0, { n: 7 }); for (let i = 0; i < 6; i++) k.cyl('#d9c8a8', 0.0008, 0.0008, 0.012, Math.cos(i) * 0.006, 0.002, Math.sin(i) * 0.006, { n: 3, rot: [Math.sin(i) * 1.2, 0, -Math.cos(i) * 1.2] }); for (let i = 0; i < 6; i++) tube(k, '#a84a78', [[Math.cos(i * 1.05) * 0.013, 0.004, Math.sin(i * 1.05) * 0.013], [Math.cos(i * 1.05) * 0.0456, 0.038, Math.sin(i * 1.05) * 0.0456], [Math.cos(i * 1.05) * 0.023, 0.08, Math.sin(i * 1.05) * 0.023]], 0.0012, 0, 0, 0, { seg: 6, n: 3 }); },
    pile: (k, r) => scatter(k, r, 9, (x, y, z, a) => k.torus(r() < 0.55 ? '#a8457c' : '#e8c4d8', 0.014 + r() * 0.011, 0.0034, x, y, z, { n: 4, n2: 10, rot: [H + (r() - 0.5) * 0.6, 0, a] }), 0.036),
  },
  jalapeno: {
    raw: (k) => { pepper(k, '#3f7f35', -0.004, 0.02, 0.2); pepper(k, '#4a8a3c', 0.004, -0.02, -0.25); },
    pile: (k, r) => scatter(k, r, 9, (x, y, z, a) => k.at(x, y, z, [r() * 0.6, a, 0], () => { k.torus('#3f8a38', 0.0125, 0.004, 0, 0, 0, { rot: [H, 0, 0], n: 4, n2: 9 }); k.cyl('#cfdc9e', 0.0105, 0.0105, 0.004, 0, 0, 0, { n: 7 }); k.rock('#f0e6b8', 0.0022, 0.004, 0.0024, 0.002); }), 0.042),
  },
  limoen: {
    raw: (k) => { blob(k, '#7fb23a', 0.038, 0, 0.036, 0, { scale: [1.16, 0.95, 0.95], n: 14, n2: 9, f: (x) => 0.07 * Math.max(0, Math.abs(x) - 0.75), mat: 'gloss' }); k.sphere('#5f8a2c', 0.004, 0.0465, 0.036, 0, { n: 6, n2: 4 }); },
    pile: (k, r) => scatter(k, r, 4, (x, y, z, a) => k.at(x, y + 0.004, z, [r() * 0.4, a, 0.3], () => citrus(k, '#6fa530', '#d3e58c')), 0.032),
  },
  koriander: {
    raw: (k) => { const r = rnd(5); sprig(k, '#5aa348', '#48903e', 8, r); k.torus('#b8442f', 0.011, 0.003, 0, 0.022, 0, { rot: [H, 0, 0], n: 4, n2: 9 }); },
    pile: (k, r) => scatter(k, r, 15, (x, y, z, a) => k.rock(r() < 0.5 ? '#58a548' : '#3f8a3c', 0.0115, x, y + 0.004, z, { scale: [1.2, 0.3, 1], rot: [r(), a, 0] })),
  },
  sla: {
    raw: (k) => { k.sphere('#cfe09a', 0.04, 0, 0.04, 0, { n: 10, n2: 7 }); for (let i = 0; i < 11; i++) { const a = i * 2.4, t = 0.25 + (i / 11) * 0.75, d = 0.022 + t * 0.03; k.sphere(['#86b356', '#9cc566', '#74a44a', '#b3d47c'][i % 4], 0.044, Math.cos(a) * d, 0.036 + (1 - t) * 0.018, Math.sin(a) * d, { scale: [1, 1 + (1 - t) * 0.2, 0.3], rot: [0, -a + H, 0], n: 8, n2: 6, fade: 0.25 }); } },
    pile: (k, r) => scatter(k, r, 11, (x, y, z, a) => k.rock(r.pick(['#8fbd5c', '#a5cd70', '#78aa4c', '#c4dd94']), 0.02, x, y, z, { scale: [1.3, 0.22, 0.9], rot: [(r() - 0.5) * 0.9, a, (r() - 0.5) * 0.9], detail: 1, smooth: false }), 0.04),
  },
  komkommer: {
    raw: (k) => { lathe(k, '#3d6e36', [[0, -0.088], [0.009, -0.085], [0.0165, -0.07], [0.0185, -0.03], [0.0185, 0.03], [0.0165, 0.07], [0.009, 0.085], [0, 0.088]], 0, 0.0185, 0, { lie: true, n: 12, mat: 'gloss', rot: [0, 0.15, 0] }); for (let i = 0; i < 6; i++) tube(k, '#57874a', [[-0.07, 0, 0], [0, 0, 0], [0.07, 0, 0]].map(([x]) => [x, 0.0185 + Math.cos(i * 1.05) * 0.0188 * (Math.abs(x) > 0.05 ? 0.89 : 1), Math.sin(i * 1.05) * 0.0188 * (Math.abs(x) > 0.05 ? 0.89 : 1)]), 0.0011, 0, 0, 0, { seg: 4, n: 3, rot: [0, 0.15, 0] }); },
    pile: (k, r) => scatter(k, r, 8, (x, y, z, a) => k.at(x, y - 0.004, z, [(r() - 0.5) * 0.7, a, (r() - 0.5) * 0.5], () => { k.cyl('#3f7038', 0.0185, 0.0185, 0.0045, 0, 0, 0, { n: 10 }); k.cyl('#cfe2a6', 0.0165, 0.0165, 0.0052, 0, 0, 0, { n: 10, mat: 'gloss' }); k.cyl('#e4eec4', 0.008, 0.008, 0.0056, 0, 0, 0, { n: 6 }); }), 0.04),
  },
  paprika: {
    raw: (k) => { blob(k, '#c2342a', 0.043, 0, 0.052, 0, { scale: [0.95, 1.4, 0.95], n: 18, n2: 11, f: (x, y, z) => lobes(4, 0.1)(x, y, z) + 0.08 * Math.cos(4 * Math.atan2(z, x)) * y * y + 0.07 * y + 0.5 * y * y * (1 - y * y) - 0.35 * Math.max(0, y - 0.8) - 0.3 * Math.max(0, -y - 0.86), mat: 'gloss' }); k.cyl('#4f7f38', 0.011, 0.017, 0.007, 0, 0.106, 0, { n: 8 }); tube(k, '#4f7f38', [[0, 0.104, 0], [0.001, 0.122, 0], [0.01, 0.134, 0.002]], 0.0055, 0, 0, 0, { seg: 4, n: 6 }); },
    pile: (k, r) => scatter(k, r, 8, (x, y, z, a) => k.torus(r.pick(['#cf3c2c', '#bd2e26', '#dc5038']), 0.022 + r() * 0.008, 0.0048, x, y, z, { arc: 1.7, n: 4, n2: 6, scale: [1, 1, 0.6], rot: [H + (r() - 0.5) * 0.5, 0, a], mat: 'gloss' }), 0.03),
  },
  champignon: {
    raw: (k) => { for (const [x, z, s, t] of [[-0.03, 0.012, 1, 0.12], [0.034, 0.02, 0.82, -0.2], [0.006, -0.036, 0.9, 0.25]]) k.at(x, 0, z, [t, x * 30, t * 0.6], () => { k.cyl('#f1e9dc', 0.011, 0.013, 0.03, 0, 0.015, 0, { n: 10 }); dome(k, '#d9c5ac', 0.034, 0, 0.022, 0, { scale: [1, 0.72, 1], n: 14, n2: 5, fade: 0.2 }); k.cyl('#8a6f58', 0.031, 0.02, 0.006, 0, 0.0215, 0, { n: 14 }); }, s); },
    pile: (k, r) => scatter(k, r, 8, (x, y, z, a) => k.at(x, y - 0.004, z, [-H + (r() - 0.5) * 0.8, 0, a], () => { k.extrude(r() < 0.5 ? '#efe6d6' : '#e4d8c2', MUSH, 0.004, 0, 0, 0, { curve: 5 }); k.box('#b89e80', 0.03, 0.003, 0.0042, 0, 0.0125, 0, { r: 0 }); }), 0.036),
  },
  ananas: {
    raw: (k) => {
      k.sphere('#b98a30', 0.047, 0, 0.06, 0, { scale: [1, 1.26, 1], n: 14, n2: 9, fade: 0.25 });
      for (let j = 0; j < 7; j++) { const lat = -1.05 + j * 0.35, n = j === 0 || j === 6 ? 6 : 9; for (let i = 0; i < n; i++) { const a = ((i + (j % 2) / 2) / n) * TAU, rr = Math.cos(lat) * 0.047; k.add(new THREE.OctahedronGeometry(0.0115), (i + j) % 2 ? '#d2a43c' : '#c4932f', Math.cos(a) * rr, 0.06 + Math.sin(lat) * 0.059, Math.sin(a) * rr, { rot: [0, -a, lat], scale: [0.5, 1, 1] }); } }
      for (let i = 0; i < 11; i++) { const a = i * 2.4, t = i / 11; k.cyl(i % 2 ? '#4f7a3a' : '#628c44', 0.0005, 0.008, 0.05 + t * 0.03, Math.cos(a) * (1 - t) * 0.022, 0.135 + t * 0.022, Math.sin(a) * (1 - t) * 0.022, { n: 4, rot: [Math.sin(a) * (1 - t) * 0.9, 0, -Math.cos(a) * (1 - t) * 0.9], scale: [1, 1, 0.4] }); }
    },
    pile: (k, r) => scatter(k, r, 8, (x, y, z, a) => k.at(x, y, z, [r() * 0.6, a, r() * 0.4], () => { wedge(k, r() < 0.5 ? '#f2c626' : '#e6b216', 0.03, 0.02, 0.85, -0.012, 0, -0.012, { n: 3, mat: 'gloss' }); }), 0.038),
  },
  basilicum: {
    raw: (k) => { tube(k, '#5f9a48', [[0, 0, 0.004], [0.002, 0.03, 0], [0, 0.06, 0]], 0.003, 0, 0, 0, { seg: 4, n: 5 }); for (let i = 0; i < 11; i++) { const a = i * 2.4, t = i / 11; petal(k, i % 3 ? '#3c8a3c' : '#55a24a', 0.027 - t * 0.012, 0.02 - t * 0.008, 0, 0.022 + t * 0.045, 0, a, 0.25 + t * 0.75, { mat: 'gloss', n: 7, n2: 5 }); } },
    pile: (k, r) => scatter(k, r, 7, (x, y, z, a) => leaf(k, r() < 0.5 ? '#3f8a3e' : '#56a04a', 0.02, 0.013, x, y, z, [(r() - 0.5) * 0.7, a, (r() - 0.5) * 0.5], { mat: 'gloss' }), 0.036),
  },

  /* --- direct te gebruiken --- */
  bonen: {
    raw: (k) => { tin(k, 0.045, 0.108, '#7a2f2a', '#efe6d2'); for (let i = 0; i < 5; i++) { const a = i * 0.34 - 0.68; k.sphere('#46242c', 0.0085, Math.sin(a) * 0.0468, 0.054, Math.cos(a) * 0.0468, { scale: [1.3, 0.85, 0.4], rot: [0, a, 0], n: 7, n2: 4 }); } },
    pile: (k, r) => scatter(k, r, 20, (x, y, z, a) => k.sphere(r() < 0.6 ? '#40212a' : '#58303a', 0.0105, x, y, z, { scale: [1.45, 0.85, 0.9], rot: [0, a, 0], n: 7, n2: 4, mat: 'gloss' })),
  },
  kaas: {
    raw: (k) => { const arc = 1.25; k.at(-0.036, 0, -0.05, [0, 0, 0], () => { wedge(k, '#ecc45c', 0.1, 0.05, arc, 0, 0.027, 0, { n: 8 }); k.add(new THREE.CylinderGeometry(0.1015, 0.1015, 0.054, 8, 1, true, 0, arc), '#c9762e', 0, 0.027, 0, { smooth: true }); for (const [d, t, s] of [[0.05, 0.4, 0.009], [0.075, 0.9, 0.007], [0.08, 0.3, 0.006], [0.03, 0.8, 0.005]]) k.sphere('#d2a640', s, Math.sin(t) * d, 0.052, Math.cos(t) * d, { scale: [1, 0.12, 1], n: 8, n2: 4 }); for (const [d, y, s] of [[0.04, 0.034, 0.008], [0.072, 0.02, 0.01], [0.062, 0.042, 0.006]]) { k.sphere('#c99c3c', s, 0.0003, y, d, { scale: [0.15, 1, 1], n: 8, n2: 5 }); k.sphere('#c99c3c', s * 0.9, Math.sin(arc) * (d + 0.004) + 0.0003, y - 0.006, Math.cos(arc) * (d + 0.004), { scale: [0.15, 1, 1], rot: [0, arc, 0], n: 8, n2: 5 }); } }); },
    pile: (k, r) => scatter(k, r, 26, (x, y, z, a) => k.box(r() < 0.6 ? '#efc85e' : '#e2b246', 0.02 + r() * 0.012, 0.003, 0.0034, x, y, z, { rot: [(r() - 0.5) * 0.8, a, (r() - 0.5) * 0.8], r: 0 }), 0.04),
  },
  mozzarella: {
    raw: (k) => { blob(k, '#f8f5ec', 0.042, -0.012, 0.035, 0, { scale: [1, 0.84, 1], n: 14, n2: 9, f: bump(0.025, 1.4), mat: 'gloss' }); blob(k, '#f6f2e6', 0.022, 0.048, 0.019, 0.022, { scale: [1, 0.86, 1], n: 10, n2: 7, f: bump(0.03, 1.4, 2), mat: 'gloss' }); },
    pile: (k, r) => scatter(k, r, 5, (x, y, z, a) => blob(k, r() < 0.5 ? '#f9f6ee' : '#f1ede0', 0.02, x, y - 0.002, z, { scale: [1.1, 0.4, 0.95], rot: [(r() - 0.5) * 0.4, a, 0], n: 11, n2: 6, f: bump(0.08, 1.6, a), mat: 'gloss' }), 0.034),
  },
  olijven: {
    raw: (k) => { for (let i = 0; i < 14; i++) { const a = i * 2.4, l = Math.floor(i / 5); k.sphere(i % 3 ? '#3a3a26' : '#55582e', 0.0115, Math.cos(a) * 0.022, 0.016 + l * 0.021, Math.sin(a) * 0.022, { scale: [1, 1.2, 1], n: 7, n2: 5, mat: 'gloss' }); } lathe(k, '#a3ad6a', [[0, 0.004], [0.036, 0.004], [0.037, 0.07], [0, 0.07]], 0, 0, 0, { n: 16, mat: 'glass' }); lathe(k, '#ffffff', [[0, 0], [0.038, 0], [0.041, 0.006], [0.041, 0.074], [0.035, 0.084], [0.035, 0.09]], 0, 0, 0, { n: 16, mat: 'glass' }); k.cyl('#2f3a2a', 0.037, 0.037, 0.012, 0, 0.094, 0, { n: 16, mat: 'gloss' }); k.cyl('#e9e2cc', 0.0416, 0.0416, 0.026, 0, 0.04, 0, { n: 16, open: true }); },
    pile: (k, r) => scatter(k, r, 10, (x, y, z, a) => k.torus(r() < 0.6 ? '#2e2c22' : '#4a4a2a', 0.0085, 0.0046, x, y, z, { rot: [H + (r() - 0.5) * 0.8, 0, a], n: 5, n2: 9, mat: 'gloss' }), 0.04),
  },
  tomatensaus: {
    raw: (k) => { jar(k, 0.04, 0.115, '#a8301f', '#c9ccd0'); k.cyl('#f1ead8', 0.0406, 0.0406, 0.04, 0, 0.05, 0, { n: 16, open: true }); k.cyl('#b83a2a', 0.041, 0.041, 0.012, 0, 0.05, 0, { n: 16, open: true }); },
    pile: (k, r) => { puddle(k, '#a82c1c', 0.05, 0, 0.004, 0, { ph: r() * 6 }); scatter(k, r, 7, (x, y, z) => k.rock(r() < 0.5 ? '#8a2418' : '#4f7a38', 0.003, x, 0.0125, z, { scale: [1, 0.3, 1] }), 0.032); },
  },
  pesto: {
    raw: (k) => { jar(k, 0.036, 0.085, '#6a8f3a', '#b79a4a'); k.cyl('#efe8d4', 0.0366, 0.0366, 0.026, 0, 0.036, 0, { n: 16, open: true }); k.cyl('#3f7a3a', 0.037, 0.037, 0.008, 0, 0.036, 0, { n: 16, open: true }); },
    pile: (k, r) => { puddle(k, '#6f9440', 0.046, 0, 0.004, 0, { ph: r() * 6, mat: 'matte' }); scatter(k, r, 12, (x, y, z) => k.rock(r.pick(['#4f7a30', '#8fb054', '#e6dcae']), 0.0035, x, 0.012, z, { scale: [1, 0.4, 1] }), 0.034); },
  },
  bbqsaus: {
    raw: (k) => { squeeze(k, '#5a2418', '#2a2220', 0.15, 0.028, '#e9dcc0'); k.cyl('#a8452c', 0.0292, 0.0292, 0.012, 0, 0.051, 0, { n: 14, open: true }); },
    pile: (k, r) => drizzle(k, '#5e281a', r),
  },
  knoflooksaus: {
    raw: (k) => { squeeze(k, '#f3eee0', '#f3eee0', 0.15, 0.028, '#7f9a5a'); k.cyl('#f3eee0', 0.0292, 0.0292, 0.012, 0, 0.051, 0, { n: 14, open: true }); },
    pile: (k, r) => drizzle(k, '#f4efe0', r),
  },
  sriracha: {
    raw: (k) => { squeeze(k, '#c2331f', '#3f8a44', 0.16, 0.026); for (let i = 0; i < 3; i++) k.cyl('#f4efe6', 0.0265, 0.0265, 0.004, 0, 0.04 + i * 0.012, 0, { n: 14, open: true }); },
    pile: (k, r) => drizzle(k, '#c2301c', r, 11, 0.026),
  },

  /* --- alleen voor drankjes --- */
  ijs: {
    raw: (k) => { const r = rnd(3); k.cyl('#b9c0c6', 0.058, 0.044, 0.05, 0, 0.025, 0, { n: 18, mat: 'metal', open: true }); k.cyl('#aab1b8', 0.044, 0.044, 0.004, 0, 0.002, 0, { n: 18, mat: 'metal' }); k.cyl('#cfe3ec', 0.054, 0.054, 0.002, 0, 0.04, 0, { n: 18, mat: 'gloss' }); for (let i = 0; i < 9; i++) { const a = i * 2.4, d = i < 6 ? 0.03 : 0.012; k.box(i % 2 ? '#e4f1f6' : '#d3e7ef', 0.024, 0.024, 0.024, Math.cos(a) * d, i < 6 ? 0.046 : 0.064, Math.sin(a) * d, { rot: [r(), r() * 3, r()], r: 0.005, mat: 'gloss' }); } },
    pile: (k, r) => scatter(k, r, 4, (x, y, z, a) => k.box('#e0eff5', 0.022, 0.022, 0.022, x, 0.012, z, { rot: [0, a, 0], r: 0.005, mat: 'gloss' }), 0.03),
  },
  melk: {
    raw: (k) => { k.box('#f7f6f1', 0.062, 0.115, 0.062, 0, 0.0575, 0, { r: 0.003 }); k.extrude('#f7f6f1', [[-0.031, 0], [0.031, 0], [0.004, 0.03], [-0.004, 0.03]], 0.062, 0, 0.115, 0, {}); k.box('#ecebe4', 0.01, 0.016, 0.062, 0, 0.15, 0, { r: 0 }); k.box('#3f6ea8', 0.0626, 0.03, 0.0626, 0, 0.04, 0, { r: 0 }); k.cyl('#3f6ea8', 0.009, 0.009, 0.008, 0.016, 0.133, 0.012, { n: 10, rot: [0, 0, -0.84] }); },
    pile: (k, r) => puddle(k, '#fbfaf5', 0.04, 0, 0.004, 0, { ph: r() * 6 }),
  },
  banaan: {
    raw: (k) => { for (const [z, c, t] of [[-0.016, '#ecd166', -0.25], [0.014, '#e4c552', 0.2]]) k.at(0, 0.02, z, [H + t, 0, 0], () => k.at(0, -0.075, 0, [0, 0, H - 0.8], () => { k.torus(c, 0.085, 0.0165, 0, 0, 0, { arc: 1.6, n: 6, n2: 12 }); k.sphere(c, 0.0165, 0.085, 0, 0, { scale: [1, 1.5, 1], n: 6, n2: 5 }); k.sphere(c, 0.0165, Math.cos(1.6) * 0.085, Math.sin(1.6) * 0.085, 0, { scale: [1.4, 1, 1], n: 6, n2: 5 }); k.cyl('#6a5230', 0.004, 0.006, 0.014, 0.087, -0.026, 0, { n: 6 }); k.sphere('#5a4428', 0.006, Math.cos(1.73) * 0.086, Math.sin(1.73) * 0.086, 0, { n: 6, n2: 4 }); })); },
    pile: (k, r) => scatter(k, r, 7, (x, y, z, a) => k.at(x, y - 0.004, z, [(r() - 0.5) * 0.6, a, (r() - 0.5) * 0.4], () => { k.cyl('#f4e9c0', 0.015, 0.015, 0.007, 0, 0, 0, { n: 9 }); k.cyl('#e0c890', 0.005, 0.005, 0.0076, 0, 0, 0, { n: 6 }); }), 0.036),
  },
  aardbei: {
    raw: (k) => { strawberry(k, -0.028, 0.012, 0, 1.1); strawberry(k, 0.03, 0.016, 2, 0.92); strawberry(k, 0.004, -0.032, 4, 1); },
    pile: (k, r) => scatter(k, r, 3, (x, y, z, a) => strawberry(k, x, z, a, 0.7), 0.028),
  },
  mango: {
    raw: (k) => { const f = (x, y, z) => 0.12 * x * y - 0.08 * Math.max(0, x); blob(k, '#eda02e', 0.045, 0, 0.042, 0, { scale: [1.32, 0.92, 0.95], n: 16, n2: 10, f, mat: 'gloss', fade: 0.12 }); blob(k, '#cf5a34', 0.0452, -0.006, 0.044, -0.004, { scale: [1.12, 0.86, 0.9], n: 14, n2: 8, f, mat: 'gloss' }); blob(k, '#9aa83e', 0.03, 0.036, 0.04, 0.006, { scale: [1, 0.92, 1.06], n: 10, n2: 7, f, mat: 'gloss' }); k.cyl('#5f4a2c', 0.003, 0.004, 0.008, -0.058, 0.05, 0, { n: 5, rot: [0, 0, 0.9] }); },
    pile: (k, r) => scatter(k, r, 5, (x, y, z, a) => k.box(r() < 0.5 ? '#f2aa32' : '#eb9a28', 0.022, 0.019, 0.022, x, y, z, { rot: [r() * 0.5, a, 0], r: 0.004, mat: 'gloss' }), 0.036),
  },
  sinaasappel: {
    raw: (k) => { blob(k, '#ec8a24', 0.042, -0.026, 0.042, -0.01, { n: 16, n2: 10, f: (x, y, z) => 0.008 * Math.sin(x * 14) * Math.sin(y * 14 + z * 12) - 0.05 * Math.max(0, Math.abs(y) - 0.8), mat: 'gloss' }); k.rock('#4f7a34', 0.004, -0.026, 0.083, -0.01, { scale: [1, 0.5, 1] }); cutHalf(k, '#ec8a24', '#f6dcae', '#f29a2e', 0.04, 0.05, 0.026, { scale: [1, 0.8, 1], rot: 0.4, mat: 'gloss', top: () => { for (let i = 0; i < 4; i++) k.box('#f8dcb0', 0.066, 0.0008, 0.0016, 0, 0.002, 0, { rot: [0, i * 0.785, 0], r: 0 }); k.cyl('#f8e6c4', 0.004, 0.004, 0.0034, 0, 0.0006, 0, { n: 6 }); } }); },
    pile: (k, r) => scatter(k, r, 4, (x, y, z, a) => k.at(x, y + 0.004, z, [r() * 0.4, a, 0.3], () => citrus(k, '#e88820', '#f6b450', 0.03)), 0.032),
  },
  munt: {
    raw: (k) => { const r = rnd(11); lathe(k, '#b5694a', [[0, 0], [0.03, 0], [0.04, 0.05], [0.043, 0.052], [0.043, 0.06], [0.037, 0.06], [0.036, 0.054], [0, 0.054]], 0, 0, 0, { n: 16, fade: 0.15 }); k.cyl('#4a3626', 0.036, 0.036, 0.002, 0, 0.055, 0, { n: 14 }); for (let i = 0; i < 7; i++) { const a = i * 2.4, d = i ? 0.02 : 0, hh = 0.05 + r() * 0.035, lx = Math.cos(a) * d, lz = Math.sin(a) * d, ox = Math.cos(a) * 0.012 * (i ? 1 : 0), oz = Math.sin(a) * 0.012 * (i ? 1 : 0); tube(k, '#5a8f4a', [[lx, 0.055, lz], [lx + ox * 0.5, 0.055 + hh * 0.5, lz + oz * 0.5], [lx + ox, 0.055 + hh, lz + oz]], 0.0018, 0, 0, 0, { seg: 3, n: 4 }); for (let j = 0; j < 3; j++) for (const s of [-1, 1]) { const t = 0.4 + j * 0.3, b = a + j * H + (s > 0 ? 0 : Math.PI); petal(k, (i + j) % 2 ? '#3f9a56' : '#58ae66', 0.0085 - j * 0.0012, 0.0085 - j * 0.001, lx + ox * t, 0.055 + hh * t, lz + oz * t, b, 0.3); } } },
    pile: (k, r) => scatter(k, r, 7, (x, y, z, a) => leaf(k, r() < 0.5 ? '#46a05a' : '#5fb46c', 0.014, 0.01, x, y, z, [(r() - 0.5) * 0.7, a, (r() - 0.5) * 0.5]), 0.034),
  },
  siroop: {
    raw: (k) => { bottle(k, { r: 0.026, h: 0.15, neck: 0.009, sh: 0.5, shl: 0.26, liquid: '#e4c98a', level: 0.72, cap: '#c9ccd0', capH: 0.01, label: '#f4efe2', lw: 0.24, ly: 0.28, band: '#b8863a' }); k.cyl('#c9ccd0', 0.0025, 0.004, 0.03, 0.004, 0.172, 0, { n: 6, mat: 'metal', rot: [0, 0, -0.35] }); },
    pile: (k, r) => puddle(k, '#e6cf96', 0.036, 0, 0.004, 0, { ph: r() * 6 }),
  },
  kokosmelk: {
    raw: (k) => { k.at(0, 0.047, 0, [0.22, 0, 0.12], () => { blob(k, '#6a4a30', 0.05, 0, 0, 0, { n: 16, n2: 9, f: (x, y, z) => (y > 0.02 ? -2 : 0.02 * Math.sin(x * 16 + z * 5) * Math.sin(y * 15 + z * 13)) }); dome(k, '#6a4a30', 0.05, 0, 0, 0, { under: true, n: 16, n2: 6 }); k.torus('#f6f2e8', 0.0445, 0.0058, 0, 0, 0, { rot: [H, 0, 0], n: 6, n2: 18 }); k.cyl('#fbf9f2', 0.041, 0.041, 0.002, 0, -0.006, 0, { n: 16, mat: 'gloss' }); }); },
    pile: (k, r) => puddle(k, '#f8f5ec', 0.04, 0, 0.004, 0, { ph: r() * 6 }),
  },
  koffie: {
    raw: (k) => { lathe(k, '#f3f1ea', [[0, 0.003], [0.03, 0.003], [0.05, 0.008], [0.056, 0.012], [0.055, 0.014], [0.03, 0.008], [0, 0.008]], 0, 0, 0, { n: 20, mat: 'gloss' }); lathe(k, '#f3f1ea', [[0, 0.008], [0.02, 0.008], [0.03, 0.03], [0.034, 0.056], [0.031, 0.056], [0.0305, 0.05], [0, 0.05]], 0, 0, 0, { n: 18, mat: 'gloss' }); k.cyl('#3a2218', 0.0305, 0.0305, 0.001, 0, 0.051, 0, { n: 18, mat: 'gloss' }); k.torus('#c9a070', 0.022, 0.006, 0, 0.0512, 0, { rot: [H, 0, 0], n: 3, n2: 14, scale: [1, 1, 0.05] }); k.torus('#f3f1ea', 0.012, 0.0032, 0.038, 0.034, 0, { n: 5, n2: 10, arc: Math.PI * 1.1, rot: [0, 0, -1.7] }); for (const [x, z, a] of [[0.045, 0.03, 0.4], [-0.04, 0.038, 1.6]]) { k.sphere('#4a2c1c', 0.0055, x, 0.0165, z, { scale: [1.35, 0.8, 1], rot: [0, a, 0], n: 7, n2: 5, mat: 'gloss' }); } },
    pile: (k, r) => puddle(k, '#4a2f22', 0.036, 0, 0.004, 0, { ph: r() * 6 }),
  },
  bruiswater: {
    raw: (k) => bottle(k, { r: 0.03, h: 0.165, neck: 0.011, sh: 0.5, shl: 0.3, glass: '#3f7a5a', cap: '#d9dcdf', label: '#eef2f4', lw: 0.2, ly: 0.3, band: '#3f6ea8' }),
    pile: (k, r) => puddle(k, '#e8f3f6', 0.036, 0, 0.004, 0, { ph: r() * 6 }),
  },
  rum: {
    raw: (k) => bottle(k, { r: 0.034, h: 0.14, neck: 0.012, sh: 0.56, shl: 0.2, liquid: '#a8642c', level: 0.7, cap: '#2a2220', capH: 0.02, capMat: 'gloss', label: '#e6d8b8', lw: 0.3, ly: 0.3, band: '#2a2622' }),
    pile: (k, r) => puddle(k, '#b8763a', 0.036, 0, 0.004, 0, { ph: r() * 6 }),
  },
  tequila: {
    raw: (k) => { bottle(k, { r: 0.031, h: 0.15, neck: 0.012, sh: 0.6, shl: 0.14, liquid: '#e6d28e', level: 0.68, cap: '#b98a52', capH: 0.022, capMat: 'matte', label: '#f1ead8', lw: 0.26, ly: 0.32, band: '#3f7a4a', n: 6 }); k.sphere('#b98a52', 0.014, 0, 0.176, 0, { n: 8, n2: 6 }); },
    pile: (k, r) => puddle(k, '#e9dca6', 0.036, 0, 0.004, 0, { ph: r() * 6 }),
  },
  wodka: {
    raw: (k) => bottle(k, { r: 0.027, h: 0.175, neck: 0.011, sh: 0.6, shl: 0.16, liquid: '#e6eef2', level: 0.78, cap: '#c9ccd0', capH: 0.018, label: '#3f5f9a', lw: 0.22, ly: 0.34, band: '#d9dcdf' }),
    pile: (k, r) => puddle(k, '#eef2f4', 0.036, 0, 0.004, 0, { ph: r() * 6 }),
  },

  /* --- kant-en-klare drankjes --- */
  $drinks: {
    cola: { kind: 'blik', fill: '#3a1f16', model: (k) => can(k, '#9a2a26', '#efe9dc') },
    water: { kind: 'fles', fill: '#cfe6f0', model: (k) => { bottle(k, { r: 0.029, h: 0.16, neck: 0.012, sh: 0.6, shl: 0.2, liquid: '#d3e8f2', level: 0.86, cap: '#3f6ea8', capH: 0.014, capMat: 'gloss', label: '#3f6ea8', lw: 0.18, ly: 0.4, band: '#eef2f4' }); for (const y of [0.02, 0.032, 0.044]) k.torus('#ffffff', 0.0292, 0.0014, 0, y, 0, { rot: [H, 0, 0], n: 4, n2: 14, mat: 'glass' }); } },
    bier: { kind: 'fles', fill: '#d9a531', model: (k) => { bottle(k, { r: 0.028, h: 0.17, neck: 0.0105, sh: 0.46, shl: 0.3, glass: '#5a3418', cap: '#c9a23a', capH: 0.008, label: '#efe6cf', lw: 0.2, ly: 0.26, band: '#a8372c' }); k.cyl('#efe6cf', 0.0125, 0.014, 0.022, 0, 0.14, 0, { n: 12, open: true }); } },
    ijsthee: { kind: 'beker', fill: '#b8742c', top: (k) => k.at(0.026, 0.146, 0.006, [0, 0.3, 1.25], () => citrus(k, '#e6c23a', '#f4e08a', 0.022)), model: (k) => cup(k, '#b8742c', (kk) => kk.at(0.026, 0.146, 0.006, [0, 0.3, 1.25], () => citrus(kk, '#e6c23a', '#f4e08a', 0.022))) },
    limonada: { kind: 'beker', fill: '#d3e07a', top: (k) => limoTop(k), model: (k) => cup(k, '#d3e07a', limoTop) },
  },
};

function limoTop(k) { k.at(0.026, 0.146, 0.006, [0, 0.3, 1.25], () => citrus(k, '#6fa530', '#d3e58c', 0.022)); for (const s of [-1, 1]) leaf(k, '#46a05a', 0.011, 0.008, -0.004 + s * 0.008, 0.138, -0.016, [-0.5, s * 0.8, 0]); }
/** Frisdrankblikje (33 cl, op schaal). */
function can(k, body, band) {
  lathe(k, '#c5cacf', [[0, 0.003], [0.022, 0.003], [0.026, 0], [0.03, 0.008], [0.03, 0.108], [0.026, 0.118], [0.0265, 0.121], [0.024, 0.1195], [0, 0.1195]], 0, 0, 0, { n: 18, mat: 'metal' });
  k.cyl(body, 0.0304, 0.0304, 0.098, 0, 0.058, 0, { n: 18, open: true, mat: 'gloss' });
  k.cyl(band, 0.0307, 0.0307, 0.016, 0, 0.066, 0, { n: 18, open: true, mat: 'gloss' });
  k.cyl('#9aa0a6', 0.006, 0.006, 0.0012, 0.004, 0.1202, 0, { n: 8, scale: [1.6, 1, 1], mat: 'metal' });
}
/** Broodje: lichte onderkant, glanzende kap met sesam. */
function bun(k, s) {
  k.at(0, 0, 0, [0, 0, 0], () => {
    lathe(k, '#d9a862', [[0, 0], [0.058, 0], [0.069, 0.008], [0.07, 0.022], [0.066, 0.026], [0, 0.026]], 0, 0, 0, { n: 20 });
    k.cyl('#f0dcae', 0.066, 0.066, 0.003, 0, 0.0265, 0, { n: 20 });
    dome(k, '#b97a3a', 0.072, 0, 0.028, 0, { scale: [1, 0.56, 1], n: 20, n2: 6, mat: 'gloss' });
    for (let i = 0; i < 16; i++) { const a = i * 2.4, d = 0.008 + Math.sqrt(i / 16) * 0.05; k.sphere('#f3e4bc', 0.0032, Math.cos(a) * d, 0.028 + 0.0403 * Math.sqrt(1 - (d / 0.072) ** 2), Math.sin(a) * d, { scale: [1.6, 0.6, 1], rot: [0, a * 1.7, 0], n: 5, n2: 3 }); }
  }, s);
}
/** Vaste willekeur voor rauwe modellen (die geen rng meekrijgen). */
function rnd(seed) { let a = seed; return () => { a = (a * 16807 + 11) % 2147483647; return (a % 10007) / 10007; }; }
