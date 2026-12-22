import * as THREE from 'three';

/**
 * 3D-vormen voor de Mexicaanse ingrediënten. Per ingrediënt:
 *   raw(k)      het hele product (koelkast, hand, snijplank)
 *   pile(k, r)  een portie klaargemaakt (bakje, gerecht)
 *   half(k, b)  bovenste of onderste helft op de grill
 *   cooked      kleurfactor [r,g,b] als het gaar is
 * Alle maten in meters rond de oorsprong, onderkant op y = 0.
 */
const TAU = Math.PI * 2;
const scatter = (k, r, n, fn, spread = 0.045) => { for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * spread; fn(Math.cos(a) * d, 0.012 + r() * 0.022, Math.sin(a) * d, r() * TAU); } };

function steak(k, dark, fat, b) {
  const pts = [[-0.085, -0.03], [-0.05, -0.062], [0.03, -0.055], [0.088, -0.02], [0.078, 0.035], [0.01, 0.06], [-0.06, 0.048]];
  k.extrude(dark, pts, 0.017, 0, b ? 0.026 : 0.009, 0, { rot: [Math.PI / 2, 0, 0], bevel: 0.004 });
  if (b) { k.box(fat, 0.07, 0.004, 0.009, -0.01, 0.036, 0.012, { rot: [0, 0.5, 0], r: 0 }); k.box(fat, 0.05, 0.004, 0.007, 0.03, 0.036, -0.02, { rot: [0, -0.4, 0], r: 0 }); }
}
const chickenHalf = (k, b) => { k.sphere('#efb594', 0.062, -0.015, 0.021, 0, { scale: [1.35, b ? 0.5 : 0.3, 0.95], n: 10 }); if (b) k.sphere('#f6c6a8', 0.03, 0.055, 0.028, 0.008, { scale: [1.5, 0.6, 0.9] }); };
function corn(k, half) {
  for (let ring = 0; ring < 11; ring++) for (let i = 0; i < 10; i++) {
    const a = ((i + (ring % 2) / 2) / 10) * TAU; if (half != null && (Math.sin(a) > 0) !== half) continue;
    const r = 0.03 - Math.max(0, ring - 7) * 0.005;
    k.box(ring % 3 ? '#f7c531' : '#ffd95a', 0.0155, 0.015, 0.0165, -0.085 + ring * 0.0155, 0.032 + Math.sin(a) * r, Math.cos(a) * r, { rot: [-a, 0, 0], r: 0.004 });
  }
}

export default {
  tortilla: {
    raw: (k) => { for (let i = 0; i < 6; i++) { k.cyl(i % 2 ? '#edc77e' : '#e4b865', 0.088, 0.088, 0.007, (i % 3 - 1) * 0.004, 0.005 + i * 0.0085, (i % 2) * 0.004, { n: 18 }); } for (let i = 0; i < 6; i++) k.cyl('#c98f45', 0.012, 0.012, 0.002, Math.cos(i * 2.2) * 0.05, 0.052, Math.sin(i * 2.2) * 0.045, { n: 7 }); },
    pile: (k) => { for (let i = 0; i < 4; i++) k.cyl(i % 2 ? '#edc77e' : '#e4b865', 0.075, 0.075, 0.007, 0, 0.006 + i * 0.009, 0, { n: 16 }); },
  },
  rund: {
    cooked: [0.3, 0.6, 0.3],
    raw: (k) => { steak(k, '#a8372f', '#f2cfc0', false); steak(k, '#b8433a', '#f2cfc0', true); },
    half: (k, b) => steak(k, b ? '#c85248' : '#b8433a', '#f2cfc0', b),
    pile: (k, r) => scatter(k, r, 9, (x, y, z, a) => k.box(r() < 0.5 ? '#6e3420' : '#8a4529', 0.042, 0.013, 0.015, x, y, z, { rot: [r() * 0.5, a, 0], r: 0.003 })),
  },
  kip: {
    cooked: [0.6, 0.46, 0.2],
    raw: (k) => { chickenHalf(k, false); chickenHalf(k, true); },
    half: chickenHalf,
    pile: (k, r) => scatter(k, r, 9, (x, y, z, a) => k.box(r() < 0.5 ? '#e0a55c' : '#c9843f', 0.034, 0.016, 0.018, x, y, z, { rot: [r() * 0.4, a, 0], r: 0.005 })),
  },
  mais: {
    cooked: [0.72, 0.45, 0.3],
    raw: (k) => { corn(k); for (const s of [-1, 0, 1]) k.sphere('#7fb04a', 0.034, -0.085, 0.03 + Math.abs(s) * -0.006, s * 0.02, { scale: [1.5, 0.45, 0.6], rot: [0, s * 0.4, 0.2] }); },
    half: (k, b) => corn(k, b),
    pile: (k, r) => scatter(k, r, 26, (x, y, z, a) => k.box(r() < 0.8 ? '#f9cb3a' : '#d9952a', 0.013, 0.012, 0.012, x, y, z, { rot: [a, a, 0], r: 0.004 })),
  },
  bonen: {
    raw: (k) => { k.cyl('#c9d0d8', 0.048, 0.048, 0.115, 0, 0.0575, 0, { n: 18, mat: 'metal' }); k.cyl('#c9452f', 0.0488, 0.0488, 0.085, 0, 0.0575, 0, { n: 18 }); k.cyl('#fff0d6', 0.0493, 0.0493, 0.032, 0, 0.06, 0, { n: 18 }); for (let i = 0; i < 5; i++) { const a = i * 0.36 - 0.7; k.sphere('#3a1f2a', 0.009, Math.sin(a) * 0.05, 0.06, Math.cos(a) * 0.05, { scale: [1, 0.8, 0.5], n: 6 }); } },
    pile: (k, r) => scatter(k, r, 22, (x, y, z, a) => k.sphere(r() < 0.6 ? '#3a1f2a' : '#54303a', 0.0105, x, y, z, { scale: [1.4, 0.85, 0.9], rot: [0, a, 0], n: 6, n2: 4, mat: 'gloss' })),
  },
  avocado: {
    raw: (k) => { k.sphere('#3f5a2c', 0.045, 0, 0.045, 0.01, { scale: [1, 0.96, 1.12], n: 12 }); k.sphere('#48662f', 0.03, 0, 0.047, -0.04, { scale: [0.95, 0.95, 1.2], n: 10 }); k.cyl('#7a5a36', 0.005, 0.006, 0.012, 0, 0.05, -0.078, { rot: [Math.PI / 2, 0, 0], n: 5 }); },
    pile: (k, r) => scatter(k, r, 7, (x, y, z, a) => k.torus(r() < 0.5 ? '#b9d268' : '#a5c553', 0.024, 0.0085, x, y, z, { arc: 2.6, n: 5, n2: 7, rot: [Math.PI / 2 + r() * 0.3, 0, a] }), 0.035),
  },
  tomaat: {
    raw: (k) => { k.sphere('#df3f2e', 0.046, 0, 0.04, 0, { scale: [1.05, 0.88, 1.05], n: 12, mat: 'gloss' }); for (let i = 0; i < 5; i++) k.box('#3f8f3a', 0.028, 0.003, 0.009, Math.cos(i * 1.257) * 0.015, 0.081, Math.sin(i * 1.257) * 0.015, { rot: [0, -i * 1.257, -0.25], r: 0 }); k.cyl('#3f8f3a', 0.003, 0.004, 0.016, 0, 0.088, 0, { n: 5 }); },
    pile: (k, r) => scatter(k, r, 11, (x, y, z, a) => k.box(r() < 0.6 ? '#e2472f' : '#c9302a', 0.02, 0.014, 0.018, x, y, z, { rot: [a, a, 0], r: 0.003, mat: 'gloss' })),
  },
  ui: {
    raw: (k) => { k.sphere('#9c2f66', 0.045, 0, 0.042, 0, { scale: [1, 0.93, 1], n: 12, mat: 'gloss' }); k.cyl('#c98a9a', 0.004, 0.014, 0.03, 0, 0.09, 0, { n: 7 }); k.cyl('#e8d0b0', 0.01, 0.006, 0.008, 0, 0.002, 0, { n: 7 }); },
    pile: (k, r) => scatter(k, r, 9, (x, y, z, a) => k.torus(r() < 0.5 ? '#b8478a' : '#e6b3cf', 0.016 + r() * 0.01, 0.0035, x, y, z, { n: 4, n2: 9, rot: [Math.PI / 2 + r() * 0.5, 0, a] }), 0.038),
  },
  jalapeno: {
    raw: (k) => { for (const [x, z, a] of [[-0.02, 0.012, 0.2], [0.02, -0.015, -0.25]]) k.at(x, 0.018, z, [0, a, 0], () => { k.cyl('#3f8f3a', 0.017, 0.012, 0.06, 0.01, 0, 0, { rot: [0, 0, Math.PI / 2], n: 9, mat: 'gloss' }); k.sphere('#3f8f3a', 0.017, -0.02, 0, 0, { n: 9, mat: 'gloss' }); k.sphere('#358033', 0.012, 0.042, -0.002, 0, { scale: [1.7, 1, 1], n: 8, mat: 'gloss' }); k.cyl('#6fae4a', 0.003, 0.005, 0.022, -0.045, 0.004, 0, { rot: [0, 0, 1.3], n: 5 }); }); },
    pile: (k, r) => scatter(k, r, 9, (x, y, z, a) => { k.at(x, y, z, [r() * 0.6, a, 0], () => { k.torus('#3f9a3a', 0.0125, 0.0042, 0, 0, 0, { rot: [Math.PI / 2, 0, 0], n: 4, n2: 9 }); k.cyl('#cfe0a0', 0.01, 0.01, 0.004, 0, 0, 0, { n: 7 }); }); }, 0.042),
  },
  limoen: {
    raw: (k) => { k.sphere('#83c033', 0.038, 0, 0.036, 0, { scale: [1.18, 0.95, 0.95], n: 11, mat: 'gloss' }); k.sphere('#76b02c', 0.01, 0.046, 0.036, 0, { n: 6 }); },
    pile: (k, r) => scatter(k, r, 4, (x, y, z, a) => k.at(x, y + 0.004, z, [r() * 0.4, a, 0.3], () => { k.add(new THREE.CylinderGeometry(0.026, 0.026, 0.014, 10, 1, false, 0, Math.PI), '#79b52e', 0, 0, 0); k.add(new THREE.CylinderGeometry(0.022, 0.022, 0.0155, 10, 1, false, 0, Math.PI), '#d5ec8a', 0, 0, -0.001); }), 0.032),
  },
  kaas: {
    raw: (k) => { k.add(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 18, 1, false, 0.5, TAU - 1), '#fff4da', 0, 0.026, 0); k.cyl('#f2deb0', 0.076, 0.076, 0.01, 0, 0.005, 0, { n: 18 }); k.box('#fff9ec', 0.05, 0.03, 0.03, 0.02, 0.018, 0.085, { r: 0.004, rot: [0, 0.4, 0] }); },
    pile: (k, r) => scatter(k, r, 16, (x, y, z, a) => k.rock(r() < 0.6 ? '#fff6e2' : '#f6e6c2', 0.0095, x, y + 0.004, z, { rot: [a, a, 0] })),
  },
  koriander: {
    raw: (k) => { for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU, t = 0.05 + (i % 3) * 0.012; k.cyl('#6fb04a', 0.002, 0.002, 0.08, Math.cos(a) * 0.012, 0.04, Math.sin(a) * 0.012, { n: 4, rot: [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35] }); for (let j = 0; j < 3; j++) k.rock(j % 2 ? '#4fae4a' : '#3f9540', 0.016, Math.cos(a + j * 0.3) * (t * 0.75), 0.078 + j * 0.011, Math.sin(a + j * 0.3) * (t * 0.75), { scale: [1, 0.5, 1] }); } k.torus('#d8432f', 0.014, 0.004, 0, 0.03, 0, { rot: [Math.PI / 2, 0, 0], n: 4, n2: 9 }); },
    pile: (k, r) => scatter(k, r, 16, (x, y, z, a) => k.rock(r() < 0.5 ? '#4fae4a' : '#3a8f3c', 0.0115, x, y + 0.004, z, { scale: [1.2, 0.35, 1], rot: [r(), a, 0] })),
  },
  $drinks: {
    limonada: { fill: '#cfe66a', top: (k) => k.cyl('#8ecb3c', 0.02, 0.02, 0.005, 0.022, 0.152, 0, { rot: [0, 0, 1.2], n: 12 }) },
    jamaica: { fill: '#c2264f', top: (k) => k.rock('#e2578c', 0.013, -0.012, 0.142, 0.01, { scale: [1, 0.5, 1] }) },
    horchata: { fill: '#f7ead2', top: (k) => k.cyl('#8a4a26', 0.005, 0.005, 0.08, 0.015, 0.155, -0.01, { rot: [0.3, 0, -0.3], n: 6 }) },
  },
};
