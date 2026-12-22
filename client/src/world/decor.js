import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Kit, model, canvasTexture } from '../core/kit.js';
import { makeRng } from '../core/rng.js';

/** Alle vaste aankleding van het festivalplein. Kleuren en teksten komen uit het thema. */

export const FONT = (px, w = 600) => `${w} ${px}px "Inter Variable", Inter, system-ui, sans-serif`;
const STEEL = '#3b3e42', ALU = '#b9bdc1', WOOD = '#9c7a56', WOOD_D = '#755940', CONCRETE = '#aaa69f';
const shade = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
const speckle = (g, w, h, rng, n, a, size = 1.6) => {
  for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rng() < 0.5 ? '0,0,0' : '255,255,255'},${rng() * a})`; g.fillRect(rng() * w, rng() * h, rng.range(0.6, size), rng.range(0.6, size)); }
};

/* ---------- grond ---------- */

/** Klinkers in halfsteens verband; geeft een naadloze kleur- en hoogtetegel van 3,36 m. */
function pavingTiles(theme) {
  const S = 1024, bw = 64, bh = 32, rng = makeRng(7);
  const bricks = [];
  for (let r = 0; r < S / bh; r++) for (let c = 0; c < S / bw; c++) bricks.push([c * bw + (r % 2) * bw / 2, r * bh, rng.pick(theme.ground.stones), rng()]);
  const each = (g, fn) => { for (const b of bricks) for (const dx of [0, -S]) fn(b[0] + dx, b[1], b[2], b[3]); };
  const color = canvasTexture(S, S, (g) => {
    g.fillStyle = theme.ground.joint; g.fillRect(0, 0, S, S);
    each(g, (x, y, c, v) => {
      g.fillStyle = shade(c, 0.9 + v * 0.2); g.beginPath(); g.roundRect(x + 1.5, y + 1.5, bw - 3, bh - 3, 3); g.fill();
      g.fillStyle = `rgba(255,240,225,${0.05 + v * 0.05})`; g.fillRect(x + 3, y + 3, bw - 6, 2);       // afgesleten rand
      g.fillStyle = 'rgba(30,18,12,.10)'; g.fillRect(x + 3, y + bh - 5, bw - 6, 2);
    });
    speckle(g, S, S, rng, 26000, 0.10);
  }, { repeat: 46 / 3.36, anisotropy: 16 });
  const height = canvasTexture(S, S, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
    each(g, (x, y, c, v) => { const l = 150 + Math.round(v * 70); g.fillStyle = `rgb(${l},${l},${l})`; g.beginPath(); g.roundRect(x + 2, y + 2, bw - 4, bh - 4, 4); g.fill(); });
    speckle(g, S, S, rng, 12000, 0.08);
  }, { repeat: 46 / 3.36, data: true, anisotropy: 8 });
  return { color, height };
}

function noiseTile(size, colors, rng, repeat, draw) {
  return canvasTexture(size, size, (g) => {
    g.fillStyle = colors[0]; g.fillRect(0, 0, size, size);
    for (let i = 0; i < 520; i++) { g.fillStyle = rng.pick(colors); g.globalAlpha = 0.16; const x = rng() * size, y = rng() * size, r = rng.range(10, 60); for (const dx of [0, size, -size]) for (const dy of [0, size, -size]) { g.beginPath(); g.ellipse(x + dx, y + dy, r, r * rng.range(0.5, 1), 0, 0, 7); g.fill(); } }
    g.globalAlpha = 1; draw?.(g); speckle(g, size, size, rng, size * 22, 0.13);
  }, { repeat, anisotropy: 8 });
}

/** @param {'low'|'auto'|'high'} quality reliëf in de klinkers alleen bij `high` */
export function buildGround(far, theme, quality) {
  const group = new THREE.Group(), R = 23, m = R * 2, rng = makeRng(11);
  const { color, height } = pavingTiles(theme);
  const paving = new THREE.MeshStandardMaterial({ map: color, bumpMap: quality === 'high' ? height : null, bumpScale: 1.4, roughness: 0.9, envMapIntensity: 0.6 });
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(R, 96), paving);
  plaza.rotation.x = -Math.PI / 2; plaza.receiveShadow = true;

  // Eén grote kaart over de klinkers heen (in de shader gemengd): natuurstenen rand, slijtage, vlekken, putdeksels.
  const S = 2048, s = S / m;
  const marks = canvasTexture(S, S, (g) => {
    g.translate(S / 2, S / 2);
    for (const [r0, r1, len] of [[21.55, 22.2, 0.42], [22.2, 23.02, 0.42], [1.5, 1.95, 0.3]]) {
      // de kleine ring ligt rond de recensiezuil
      const [cx, cy] = len < 0.4 ? [0, -3.6 * s] : [0, 0], n = Math.round((Math.PI * 2 * (r0 + r1) / 2) / len);
      g.fillStyle = '#6a665f'; g.beginPath(); g.arc(cx, cy, r1 * s, 0, 7); g.arc(cx, cy, r0 * s, 0, 7, true); g.fill();
      for (let i = 0; i < n; i++) {
        const a0 = (i + (r0 * 7 % 1)) / n * Math.PI * 2, a1 = a0 + Math.PI * 2 / n - 0.03 / r0;
        g.fillStyle = shade(rng.pick(theme.ground.band), rng.range(0.92, 1.06));
        g.beginPath(); g.arc(cx, cy, (r1 - 0.025) * s, a0, a1); g.arc(cx, cy, (r0 + 0.025) * s, a1, a0, true); g.closePath(); g.fill();
      }
    }
    // looplijnen: iets lichter waar veel gelopen wordt, donkerder langs de randen
    const soft = (x, y, rx, ry, c) => { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, c); gr.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); g.save(); g.translate(x * s, y * s); g.scale(rx * s, ry * s); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); };
    soft(0, 9, 5, 15, 'rgba(235,225,210,.10)'); soft(0, 2, 12, 6, 'rgba(235,225,210,.08)');
    for (let i = 0; i < 150; i++) { const a = rng() * 7, r = Math.sqrt(rng()) * 21; soft(Math.cos(a) * r, Math.sin(a) * r, rng.range(0.3, 1.8), rng.range(0.3, 1.2), `rgba(${rng() < 0.75 ? '26,18,12' : '230,220,205'},${rng.range(0.04, 0.13).toFixed(3)})`); }
    // vetvlekken en druppels bij de trucks (canvas-x/y = wereld-x/z)
    for (const x of [-8.2, 8.2]) for (let i = 0; i < 16; i++) soft(x + rng.range(-2.6, 2.6) * 1.6, rng.range(-4.5, 4.5), rng.range(0.15, 0.7), rng.range(0.15, 0.6), `rgba(20,14,10,${rng.range(0.06, 0.16).toFixed(3)})`);
    // putdeksels en afvoergoot
    for (const [x, y] of [[-4.4, -9.2], [5.8, 10.6], [14.2, -1.4]]) {
      g.save(); g.translate(x * s, y * s); g.fillStyle = '#3e3d3b'; g.beginPath(); g.arc(0, 0, 0.36 * s, 0, 7); g.fill(); g.strokeStyle = '#5b5955'; g.lineWidth = 1.5;
      for (let r = 0.08; r < 0.34; r += 0.07) { g.beginPath(); g.arc(0, 0, r * s, 0, 7); g.stroke(); }
      for (let i = 0; i < 8; i++) { g.rotate(Math.PI / 4); g.beginPath(); g.moveTo(0.06 * s, 0); g.lineTo(0.32 * s, 0); g.stroke(); } g.restore();
    }
    // gevallen blad onder de bomen
    for (const [x, y] of [[-15.2, -13.6], [15.2, -13.6], [-16.2, 13.2], [16.2, 13.2]]) for (let i = 0; i < 70; i++) { const a = rng() * 7, r = 1.2 + rng() * 2.6; g.save(); g.translate((x + Math.cos(a) * r) * s, (y + Math.sin(a) * r) * s); g.rotate(rng() * 7); g.fillStyle = rng.pick(['#8a7a3a', '#6f7a3a', '#9a6a34', '#7a5a30']); g.globalAlpha = 0.75; g.beginPath(); g.ellipse(0, 0, 3.2, 1.5, 0, 0, 7); g.fill(); g.restore(); }
  }, { anisotropy: 16 });
  paving.onBeforeCompile = (sh) => {
    sh.uniforms.uMarks = { value: marks };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vMarks;').replace('#include <uv_vertex>', '#include <uv_vertex>\n vMarks = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uMarks; varying vec2 vMarks;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n { vec4 mk = texture2D(uMarks, vMarks); diffuseColor.rgb = mix(diffuseColor.rgb, mk.rgb * diffuse, mk.a); }');
  };

  // Plassen: alleen zichtbaar als het regent; spiegelen de lucht.
  const pud = canvasTexture(512, 512, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); g.filter = 'blur(5px)'; g.fillStyle = '#fff';
    for (let i = 0; i < 46; i++) { const a = rng() * 7, r = Math.sqrt(rng()) * 215, x = 256 + Math.cos(a) * r, y = 256 + Math.sin(a) * r; for (let j = 0; j < 4; j++) { g.beginPath(); g.ellipse(x + rng.range(-9, 9), y + rng.range(-9, 9), rng.range(4, 15), rng.range(3, 10), rng() * 3, 0, 7); g.fill(); } }
  }, { data: true });
  const puddleMat = new THREE.MeshStandardMaterial({ color: 0x858c95, roughness: 0.04, metalness: 0.92, alphaMap: pud, transparent: true, opacity: 0, depthWrite: false, envMapIntensity: 1.6, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const puddles = new THREE.Mesh(new THREE.CircleGeometry(R - 1.6, 48), puddleMat);
  puddles.rotation.x = -Math.PI / 2; puddles.position.y = 0.008; puddles.renderOrder = 2; puddles.visible = false; puddles.receiveShadow = true;

  // Park eromheen: gras, een ringweg met stoep, en het pad naar de ingang.
  const grassMat = new THREE.MeshStandardMaterial({ map: noiseTile(512, theme.ground.grass, rng, 60, (g) => { for (let i = 0; i < 9000; i++) { g.strokeStyle = `rgba(${rng() < 0.5 ? '30,50,16' : '150,175,90'},${rng() * 0.35})`; const x = rng() * 512, y = rng() * 512; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rng.range(-2, 2), y - rng.range(2, 6)); g.stroke(); } }), roughness: 1, envMapIntensity: 0.35 });
  const flat = (geo, mat, y) => { const mesh = new THREE.Mesh(geo, mat); mesh.rotation.x = -Math.PI / 2; mesh.position.y = y; mesh.receiveShadow = true; group.add(mesh); return mesh; };
  flat(new THREE.CircleGeometry(240, 72), grassMat, -0.05);
  const asphalt = new THREE.MeshStandardMaterial({ map: noiseTile(512, ['#4a4b4d', '#434446', '#515254', '#3d3e40'], rng, 48), roughness: 0.92, envMapIntensity: 0.5 });
  flat(new THREE.RingGeometry(42, 49.5, 96), asphalt, -0.03);
  const walk = new THREE.MeshStandardMaterial({ map: noiseTile(512, ['#aaa59c', '#a09b92', '#b3aea5', '#96918a'], rng, 90, (g) => { g.strokeStyle = 'rgba(60,55,50,.5)'; g.lineWidth = 1.5; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, 512); g.moveTo(0, i * 128); g.lineTo(512, i * 128); g.stroke(); } }), roughness: 0.95, envMapIntensity: 0.45 });
  flat(new THREE.RingGeometry(39.6, 42, 96), walk, -0.02); flat(new THREE.RingGeometry(49.5, 52, 96), walk, -0.02);
  // pad van de ringweg naar de poort (zuidkant, +z)
  const path = flat(new THREE.PlaneGeometry(5.2, 18), paving, -0.012); path.position.z = 31.6;
  // uv's buiten 0..1: de klinkers herhalen, de vlekkenkaart is daar leeg
  { const uv = path.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 1.5 + uv.getX(i) * 5.2 / m, 1.5 + uv.getY(i) * 18 / m); }
  group.add(plaza, puddles);

  // opstaande rand van natuursteen, open bij de ingang
  { const k = far;
    const n = 96;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.125) continue; // ingang
      k.box(i % 3 ? '#a6a39c' : '#9a978f', 1.5, 0.16, 0.3, Math.cos(a) * 23.15, 0.05, Math.sin(a) * 23.15, { rot: [0, -a + Math.PI / 2, 0], r: 0.03, mat: 'stone' });
    }
  }

  /** @param {number} w natheid 0..1: donkere, glimmende klinkers en plassen */
  group.userData.setWet = (w) => {
    paving.roughness = 0.9 - w * 0.52; paving.color.setScalar(1 - w * 0.36); paving.envMapIntensity = 0.6 + w * 0.7;
    asphalt.roughness = 0.92 - w * 0.55; asphalt.color.setScalar(1 - w * 0.3); walk.color.setScalar(1 - w * 0.25); grassMat.color.setScalar(1 - w * 0.18);
    puddleMat.opacity = w * 0.62; puddles.visible = w > 0.03;
  };
  return group;
}

/* ---------- bomen en groen ---------- */

const _v = new THREE.Vector3();
/** Bladerdek: een bol met oneffenheden, zacht gearceerd. */
function blob(k, color, r, x, y, z, detail, rng, squash = 0.82) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, n = g.attributes.normal, seed = rng() * 50;
  for (let i = 0; i < p.count; i++) {
    _v.fromBufferAttribute(p, i);
    const d = 1 + 0.13 * Math.sin(_v.x * 4.1 + seed) * Math.sin(_v.y * 3.7 + seed * 1.7) + 0.09 * Math.sin(_v.z * 6.3 + _v.x * 3.1 + seed * 0.6) + (detail > 1 ? 0.05 * Math.sin(_v.x * 13 + _v.y * 11 + seed) * Math.sin(_v.z * 12 + seed) : 0);
    n.setXYZ(i, _v.x, _v.y * 1.1 + 0.15, _v.z); p.setXYZ(i, _v.x * d, _v.y * d * squash, _v.z * d);
  }
  n.needsUpdate = true; g.normalizeNormals();
  k.add(g, color, x, y, z, { scale: r, smooth: true, fade: 0.3, mat: 'leaf' });
}

/** Loofboom: stam met een paar takken en een kroon van bladbollen. `h` = totale hoogte. */
export function tree(k, rng, x, z, h = 7, detail = 2) {
  const bark = shade('#5b4a3c', rng.range(0.85, 1.1)), th = h * 0.5, lean = rng.range(-0.05, 0.05), r0 = h * 0.03;
  k.at(x, 0, z, [lean, rng() * 6, lean], () => {
    k.cyl(bark, r0 * 0.7, r0 * 1.25, th, 0, th / 2, 0, { n: 9, fade: 0.2 });
    k.cyl(bark, r0 * 1.3, r0 * 1.9, 0.25, 0, 0.1, 0, { n: 9 });
    const cr = h * 0.27, greens = ['#425a2e', '#4a6332', '#3b5229', '#526a38', '#47603a'];
    for (let i = 0; i < 6; i++) {
      const a = i * 1.13 + rng(), d = cr * rng.range(0.5, 0.85), ty = th + rng.range(0.2, 0.9) * cr;
      k.tube(bark, [[0, th * 0.72, 0], [Math.cos(a) * d * 0.5, th * 0.95, Math.sin(a) * d * 0.5], [Math.cos(a) * d, ty, Math.sin(a) * d]], r0 * 0.34, { n: 5, seg: 5 });
      blob(k, shade(rng.pick(greens), rng.range(0.9, 1.08)), cr * rng.range(0.55, 0.74), Math.cos(a) * d * 1.05, ty + cr * 0.15, Math.sin(a) * d * 1.05, detail, rng);
    }
    blob(k, rng.pick(greens), cr * 0.95, 0, th + cr * 0.75, 0, detail, rng);
    blob(k, shade(rng.pick(greens), 1.1), cr * 0.7, rng.range(-0.3, 0.3) * cr, th + cr * 1.45, rng.range(-0.3, 0.3) * cr, detail, rng);
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + rng(); blob(k, shade(rng.pick(greens), 1.06), cr * 0.5, Math.cos(a) * cr * 0.6, th + cr * 1.15, Math.sin(a) * cr * 0.6, detail, rng); }
  });
}

/** Het park rond het plein: bomen, hagen, lantaarns en bankjes. Staat buiten het loopgebied. */
export function buildPark(k, theme, low) {
  const rng = makeRng(23);
  {
    // haag direct achter de stoeprand, open bij de ingang en achter het podium
    const n = 54;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, x = Math.cos(a) * 24.5, z = Math.sin(a) * 24.5;
      if (Math.abs(x) < 4.6 && z > 0) continue;
      if (Math.abs(x) < 11.5 && z < 0) continue;
      k.box(shade('#4d6339', rng.range(0.9, 1.1)), 2.95, rng.range(0.95, 1.1), 0.9, x, 0.5, z, { rot: [0, -a + Math.PI / 2, 0], r: 0.3, seg: 3, fade: 0.25, mat: 'leaf' });
    }
    // bomen in het gras
    for (let i = 0; i < (low ? 22 : 38); i++) {
      const ring = i % 3, a = (i / 38) * Math.PI * 2 * 3.03 + rng.range(-0.06, 0.06), r = [27.5, 32.5, 37][ring] + rng.range(-1, 1), x = Math.cos(a) * r, z = Math.sin(a) * r;
      if ((Math.abs(x) < 5.5 && z > 0) || (Math.abs(x) < 11 && z < -20 && ring === 0)) continue;
      tree(k, rng, x, z, rng.range(7.5, 11.5), low ? 1 : 2);
    }
    // lantaarns langs de stoep en het toegangspad
    const lamp = (x, z) => { k.cyl(STEEL, 0.06, 0.085, 4.4, x, 2.2, z, { n: 10, mat: 'metal' }); k.cyl(STEEL, 0.13, 0.15, 0.3, x, 0.15, z, { n: 10, mat: 'metal' }); k.cyl(STEEL, 0.24, 0.1, 0.12, x, 4.46, z, { n: 14, mat: 'metal' }); k.sphere('#fff3d6', 0.13, x, 4.36, z, { glow: 1.25, n: 10, n2: 6 }); };
    for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * Math.PI * 2; if (Math.abs(Math.cos(a) * 40.6) > 5) lamp(Math.cos(a) * 40.6, Math.sin(a) * 40.6); }
    for (const z of [27.5, 33.5]) for (const s of [-1, 1]) lamp(s * 3.3, z);
    // parkbankjes langs het pad
    for (const s of [-1, 1]) for (const z of [30.5, 36]) k.at(s * 3.6, 0, z, [0, -s * Math.PI / 2, 0], () => bench(k, 1.7));
  }
}

function bench(k, w) {
  for (const s of [-1, 1]) { k.box(STEEL, 0.05, 0.44, 0.44, s * (w / 2 - 0.15), 0.22, 0, { mat: 'metal', r: 0.01 }); k.box(STEEL, 0.05, 0.42, 0.05, s * (w / 2 - 0.15), 0.64, -0.2, { mat: 'metal', r: 0.01, rot: [-0.18, 0, 0] }); }
  for (let i = 0; i < 4; i++) k.box(i % 2 ? WOOD : shade(WOOD, 0.93), w, 0.035, 0.095, 0, 0.46, -0.16 + i * 0.108, { mat: 'wood', r: 0.012 });
  for (let i = 0; i < 2; i++) k.box(WOOD, w, 0.095, 0.03, 0, 0.62 + i * 0.13, -0.235 - i * 0.025, { mat: 'wood', r: 0.012, rot: [-0.18, 0, 0] });
}

/* ---------- stad ---------- */

/** Geveltegel: 4 traveeën × 4 verdiepingen. Lichte muur (wordt per gebouw gekleurd) met ramen. */
function facadeTexture(kind, rng) {
  return canvasTexture(512, 512, (g) => {
    g.fillStyle = kind === 'glass' ? '#c9d0d6' : '#e9e6e0'; g.fillRect(0, 0, 512, 512);
    if (kind === 'brick') { g.strokeStyle = 'rgba(60,40,30,.16)'; g.lineWidth = 1; for (let y = 0; y < 512; y += 6) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); } }
    for (let f = 0; f < 4; f++) for (let b = 0; b < 4; b++) {
      const x = b * 128, y = f * 128;
      if (kind === 'glass') { const gr = g.createLinearGradient(0, y, 0, y + 128); gr.addColorStop(0, '#5f7488'); gr.addColorStop(1, '#3a4a5a'); g.fillStyle = gr; g.fillRect(x + 4, y + 6, 120, 100); g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(x + 4, y + 6, 120, 30 + rng() * 30); continue; }
      const w = kind === 'stucco' ? 50 : 58, h = 78, wx = x + (128 - w) / 2, wy = y + 22;
      g.fillStyle = '#f4f2ee'; g.fillRect(wx - 5, wy - 5, w + 10, h + 10);                                  // kozijn
      const gr = g.createLinearGradient(0, wy, 0, wy + h); gr.addColorStop(0, '#465666'); gr.addColorStop(1, '#27303a'); g.fillStyle = gr; g.fillRect(wx, wy, w, h);
      if (rng() < 0.35) { g.fillStyle = 'rgba(230,222,205,.5)'; g.fillRect(wx, wy, w, h * rng.range(0.25, 0.7)); } // gordijn
      g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.moveTo(wx, wy); g.lineTo(wx + w * 0.7, wy); g.lineTo(wx, wy + h * 0.6); g.fill();
      g.fillStyle = '#f4f2ee'; g.fillRect(wx + w / 2 - 1.5, wy, 3, h); g.fillRect(wx, wy + h * 0.38, w, 3);
      g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(wx - 7, wy + h + 5, w + 14, 4);                           // schaduw onder de dorpel
      g.fillStyle = '#d9d6cf'; g.fillRect(wx - 8, wy + h + 1, w + 16, 5);
    }
    speckle(g, 512, 512, rng, 5000, 0.05, 3);
  }, { repeat: 1, anisotropy: 4 });
}

/** Gebouwen rond het park en een paar torens in de verte. */
export function buildSkyline(kit, theme) {
  const rng = makeRng(41), group = new THREE.Group();
  const kinds = ['brick', 'stucco', 'glass'], walls = { brick: [], stucco: [], glass: [] }, col = new THREE.Color();
  const building = (kind, tint, x, z, yaw, w, d, h) => {
    const bays = Math.max(1, Math.round(w / 3.3)) / 4, baysD = Math.max(1, Math.round(d / 3.3)) / 4, floors = Math.max(1, Math.round(h / 3.2)) / 4;
    const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, nrm = g.attributes.normal;
    for (let i = 0; i < uv.count; i++) { const side = Math.abs(nrm.getX(i)) > 0.5; uv.setXY(i, uv.getX(i) * (side ? baysD : bays), Math.abs(nrm.getY(i)) > 0.5 ? 0 : uv.getY(i) * floors); }
    col.set(tint); const c = new Float32Array(uv.count * 3); for (let i = 0; i < uv.count; i++) c.set([col.r, col.g, col.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, h / 2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(1, 1, 1)));
    walls[kind].push(g);
    kit.at(x, h, z, [0, yaw, 0], () => {
      kit.box('#4a4744', w + 0.3, 0.35, d + 0.3, 0, 0.1, 0, { r: 0.04 });
      if (kind !== 'glass' && rng() < 0.6) kit.box('#6b6763', 1.1, rng.range(0.9, 1.6), 0.9, rng.range(-w / 3, w / 3), 0.8, rng.range(-d / 4, d / 4), { r: 0.03 });
      if (rng() < 0.45) kit.box('#8a8782', rng.range(1.5, 3), 0.8, 1.6, rng.range(-w / 4, w / 4), 0.6, rng.range(-d / 4, d / 4), { r: 0.05 });
    });
  };
  // aaneengesloten straatwand rond de ringweg
  let a = 0.06;
  while (a < Math.PI * 2 - 0.1) {
    const w = rng.range(9, 16), r = 60 + rng.range(-1.5, 2.5), h = rng.range(12.5, 22), da = (w + 0.4) / r;
    if (a + da > Math.PI * 2) break;
    const m = a + da / 2;
    building(rng() < 0.6 ? 'brick' : 'stucco', rng.pick(theme.houses), Math.cos(m) * (r + 6), Math.sin(m) * (r + 6), -m + Math.PI / 2, w, 12, h);
    a += da;
  }
  // torens verderop
  for (let i = 0; i < 9; i++) { const m = i * 0.71 + rng.range(-0.1, 0.1), r = rng.range(96, 150); building(rng() < 0.7 ? 'glass' : 'stucco', rng.pick(theme.towers), Math.cos(m) * r, Math.sin(m) * r, rng() * 3, rng.range(16, 24), rng.range(14, 20), rng.range(34, 72)); }
  for (const kind of kinds) {
    if (!walls[kind].length) continue;
    const tex = facadeTexture(kind, rng); tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    const mesh = new THREE.Mesh(mergeGeometries(walls[kind]), new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: kind === 'glass' ? 0.35 : 0.92, metalness: kind === 'glass' ? 0.3 : 0, envMapIntensity: kind === 'glass' ? 1 : 0.5 }));
    group.add(mesh);
  }

  return group;
}

/* ---------- podium ---------- */

/** Vakwerkligger van aluminium langs de x-as, lengte `w`. */
function truss(k, w, s = 0.3) {
  for (const [y, z] of [[s / 2, s / 2], [s / 2, -s / 2], [-s / 2, s / 2], [-s / 2, -s / 2]]) k.cyl(ALU, 0.024, 0.024, w, 0, y, z, { rot: [0, 0, Math.PI / 2], n: 6, mat: 'metal' });
  const n = Math.max(2, Math.round(w / (s * 1.6)));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * (w / n), d = w / n, len = Math.hypot(d, s), ang = Math.atan2(s, d) * (i % 2 ? 1 : -1);
    k.cyl(ALU, 0.011, 0.011, len, x, 0, s / 2, { rot: [0, 0, Math.PI / 2 + ang], n: 5, mat: 'metal' });
    k.cyl(ALU, 0.011, 0.011, len, x, 0, -s / 2, { rot: [0, 0, Math.PI / 2 - ang], n: 5, mat: 'metal' });
    k.cyl(ALU, 0.011, 0.011, len, x, s / 2, 0, { rot: [Math.PI / 2, 0, Math.PI / 2 + ang], n: 5, mat: 'metal' });
  }
}
const mast = (k, x, z, h) => k.at(x, h / 2, z, [0, 0, Math.PI / 2], () => truss(k, h));

function speaker(k, x, y, z, w = 0.75, h = 1.0) {
  k.box('#19191b', w, h, 0.7, x, y + h / 2, z, { r: 0.03, mat: 'plastic' });
  k.box('#0c0c0d', w - 0.1, h - 0.1, 0.02, x, y + h / 2, z + 0.35, { r: 0.005 });
  k.cyl('#222326', 0.24, 0.24, 0.03, x, y + h * 0.36, z + 0.36, { rot: [Math.PI / 2, 0, 0], n: 18, mat: 'rubber' });
  k.cyl('#2b2c30', 0.1, 0.1, 0.03, x, y + h * 0.78, z + 0.36, { rot: [Math.PI / 2, 0, 0], n: 12, mat: 'rubber' });
}

export function buildStage(k, theme) {
  const Z0 = -24.6, Z1 = -18.3, W = 7.6, H = 1.25, TOP = 6.4;
  {
    // podiumvloer met zwarte rok
    k.box('#2a2a2c', W * 2, 0.08, Z1 - Z0, 0, H - 0.04, (Z0 + Z1) / 2, { r: 0.01, mat: 'rubber' });
    k.box('#141415', W * 2 - 0.06, H - 0.08, Z1 - Z0 - 0.06, 0, (H - 0.08) / 2, (Z0 + Z1) / 2, { r: 0.01, mat: 'fabric' });
    k.box(ALU, W * 2 + 0.04, 0.05, 0.05, 0, H - 0.02, Z1 + 0.01, { r: 0.008, mat: 'metal' });
    // trap opzij
    for (let i = 0; i < 5; i++) k.box('#2a2a2c', 1.1, 0.04, 0.3, W + 0.6, (i + 1) * (H / 6), Z1 - 1.0 - i * 0.3 + 0.9, { r: 0.008, mat: 'rubber' });
    k.box('#141415', 1.1, H * 0.8, 1.5, W + 0.6, H * 0.4, Z1 - 0.95, { r: 0.01 });
    // overkapping: vier masten, liggers rondom, zwart dak dat naar achteren afloopt
    for (const x of [-W + 0.2, W - 0.2]) for (const z of [Z0 + 0.2, Z1 - 0.2]) mast(k, x, z, TOP);
    for (const z of [Z0 + 0.2, Z1 - 0.2]) k.at(0, TOP - 0.15, z, () => truss(k, W * 2 - 0.4));
    k.at(0, TOP - 0.75, (Z0 + Z1) / 2 + 0.6, () => truss(k, W * 2 - 0.4));
    for (const x of [-W + 0.2, W - 0.2]) k.at(x, TOP - 0.15, (Z0 + Z1) / 2, [0, Math.PI / 2, 0], () => truss(k, Z1 - Z0 - 0.4));
    k.at(0, TOP + 0.22, (Z0 + Z1) / 2, [0.07, 0, 0], () => k.box('#1d1e21', W * 2 + 0.8, 0.06, Z1 - Z0 + 1.2, 0, 0, 0, { r: 0.02, mat: 'fabric' }));
    // zijdoeken (gaas) en achterwand
    for (const s of [-1, 1]) k.box('#202124', 0.04, TOP - H - 0.5, Z1 - Z0 - 1.6, s * (W - 0.2), H + (TOP - H - 0.5) / 2, (Z0 + Z1) / 2 - 0.5, { r: 0.005, mat: 'fabric' });
    k.box('#17181a', W * 2 - 0.5, TOP - H - 0.4, 0.06, 0, H + (TOP - H - 0.4) / 2, Z0 + 0.28, { r: 0.005, mat: 'fabric' });
    // geluid: hangende line-arrays en subs op de grond
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) k.at(s * (W + 0.95), TOP - 0.9 - i * 0.46, Z1 - 0.3, [0.05 + i * 0.045, 0, 0], () => { k.box('#19191b', 1.05, 0.42, 0.6, 0, 0, 0, { r: 0.03, mat: 'plastic' }); k.box('#0c0c0d', 0.95, 0.33, 0.02, 0, 0, 0.3, { r: 0.004 }); });
      k.cyl(ALU, 0.03, 0.03, 1.5, s * (W + 0.45), TOP - 0.4, Z1 - 0.3, { rot: [0, 0, Math.PI / 2], n: 6, mat: 'metal' });
      speaker(k, s * (W + 0.95), 0, Z1 - 0.2, 1.1, 0.75); speaker(k, s * (W + 0.95), 0.76, Z1 - 0.2, 1.1, 0.75);
    }
    // monitors, drumstel, versterkers, microfoons
    for (const x of [-3.6, -1.2, 1.2, 3.6]) k.at(x, H, Z1 - 0.55, [-0.6, Math.PI, 0], () => k.box('#19191b', 0.62, 0.34, 0.42, 0, 0.2, 0, { r: 0.03, mat: 'plastic' }));
    k.at(4.3, H, Z0 + 1.7, () => {
      k.box('#3a3a3d', 2.3, 0.22, 1.9, 0, 0.11, 0, { r: 0.01, mat: 'rubber' });
      k.cyl('#7c2a26', 0.3, 0.3, 0.42, 0, 0.58, 0.45, { rot: [Math.PI / 2, 0, 0], n: 20, mat: 'gloss' }); k.cyl('#e9e4d8', 0.3, 0.3, 0.012, 0, 0.58, 0.665, { rot: [Math.PI / 2, 0, 0], n: 20 });
      for (const [x, y, r] of [[-0.42, 0.78, 0.17], [0.45, 0.7, 0.21], [-0.12, 0.98, 0.14], [0.2, 0.98, 0.15]]) { k.cyl('#7c2a26', r, r, 0.2, x, y, 0.1, { n: 16, mat: 'gloss' }); k.cyl('#e9e4d8', r, r, 0.012, x, y + 0.105, 0.1, { n: 16 }); }
      for (const [x, y] of [[-0.75, 1.2], [0.8, 1.25], [0.55, 1.05]]) { k.cyl(ALU, 0.008, 0.008, y - 0.2, x, 0.2 + (y - 0.2) / 2, -0.05, { n: 5, mat: 'metal' }); k.cyl('#c9a64a', 0.22, 0.22, 0.008, x, y, -0.05, { n: 18, mat: 'metal', rot: [0.12, 0, 0.08] }); }
    });
    for (const x of [-5.6, -2.2]) { k.box('#1c1c1e', 0.7, 0.62, 0.34, x, H + 0.31, Z0 + 0.9, { r: 0.02, mat: 'plastic' }); k.box('#4a4335', 0.62, 0.4, 0.01, x, H + 0.27, Z0 + 1.075, { r: 0.004, mat: 'fabric' }); }
    for (const x of [-3.2, -1, 1.2]) { k.cyl('#1b1b1d', 0.14, 0.15, 0.02, x, H + 0.01, Z1 - 1.75, { n: 12, mat: 'metal' }); k.cyl('#1b1b1d', 0.011, 0.011, 1.45, x, H + 0.73, Z1 - 1.75, { n: 6, mat: 'metal' }); k.cyl('#2b2b2e', 0.022, 0.018, 0.14, x, H + 1.47, Z1 - 1.72, { n: 8, rot: [1.1, 0, 0], mat: 'metal' }); }
    // spots aan de voorste ligger
    for (let i = 0; i < 10; i++) {
      const x = -W + 1.2 + i * ((W * 2 - 2.4) / 9), c = ['#fff1d0', '#ffd9a0', '#fff1d0', '#ffc27a'][i % 4];
      k.at(x, TOP - 0.52, Z1 - 0.2, [0.55, 0, 0], () => { k.cyl('#17171a', 0.11, 0.09, 0.24, 0, 0, 0, { rot: [Math.PI / 2, 0, 0], n: 12, mat: 'plastic' }); k.cyl(c, 0.085, 0.085, 0.012, 0, 0, 0.125, { rot: [Math.PI / 2, 0, 0], n: 12, glow: 2.4 }); });
    }
    // dranghekken voor het podium
    for (let i = 0; i < 7; i++) fence(k, -6.9 + i * 2.3, Z1 + 0.75, 0);
  }
  // spandoek op de achterwand
  const tex = canvasTexture(2048, 512, (c, w, h) => {
    c.fillStyle = '#1b1c1f'; c.fillRect(0, 0, w, h);
    c.fillStyle = theme.accent; c.fillRect(120, 150, 10, 212);
    c.textBaseline = 'middle'; c.fillStyle = '#f7f6f3'; c.font = FONT(168, 700); c.letterSpacing = '6px'; c.fillText(theme.stageText, 176, 218, w - 300);
    c.fillStyle = 'rgba(247,246,243,.62)'; c.font = FONT(64, 500); c.letterSpacing = '10px'; c.fillText(`${theme.sub.toUpperCase()}  ·  LIVE OP HET PLEIN`, 180, 338, w - 300);
  });
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(11.2, 2.8), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.12 }));
  banner.position.set(0, 4.05, Z0 + 0.33); 
  return banner;
}

/** Dranghek van 2,2 m. */
function fence(k, x, z, yaw) {
  k.at(x, 0, z, [0, yaw, 0], () => {
    for (const y of [0.22, 1.05]) k.cyl(ALU, 0.018, 0.018, 2.2, 0, y, 0, { rot: [0, 0, Math.PI / 2], n: 6, mat: 'metal' });
    for (let i = 0; i < 15; i++) k.cyl(ALU, i % 14 ? 0.008 : 0.018, i % 14 ? 0.008 : 0.018, 0.83, -1.1 + i * (2.2 / 14), 0.635, 0, { n: 5, mat: 'metal' });
    for (const s of [-1, 1]) k.box(ALU, 0.04, 0.02, 0.5, s * 0.95, 0.02, 0, { r: 0.005, mat: 'metal' });
  });
}

/* ---------- kraampjes ---------- */

function crate(k, x, y, z, w = 0.5, d = 0.36, h = 0.24, yaw = 0) {
  k.at(x, y, z, [0, yaw, 0], () => {
    k.box(WOOD_D, w, 0.02, d, 0, 0.01, 0, { r: 0.004, mat: 'wood' });
    for (const s of [-1, 1]) { for (let i = 0; i < 2; i++) { k.box(WOOD, w, h * 0.36, 0.015, 0, h * (0.22 + i * 0.52), s * d / 2, { r: 0.004, mat: 'wood' }); k.box(shade(WOOD, 0.94), 0.015, h * 0.36, d, s * w / 2, h * (0.22 + i * 0.52), 0, { r: 0.004, mat: 'wood' }); } }
  });
}

function display(k, show, rng) {
  const y = 0.96, spread = (n, fn) => { for (let i = 0; i < n; i++) fn(-1.05 + (i + 0.5) * (2.1 / n), i); };
  if (show === 'fruit' || show === 'kruiden') {
    const cols = show === 'fruit' ? ['#d88a2a', '#c23a2a', '#9ab23a', '#e0c13a'] : ['#b5553f', '#d2a24a', '#6f6a3a', '#8a3a2a'];
    spread(4, (x, i) => { crate(k, x, y, 0.05, 0.46, 0.4, 0.2); for (let j = 0; j < 12; j++) k.sphere(shade(cols[i], rng.range(0.88, 1.08)), show === 'fruit' ? 0.052 : 0.04, x + rng.range(-0.16, 0.16), y + 0.17 + rng() * 0.07, 0.05 + rng.range(-0.13, 0.13), { n: 8, n2: 6, mat: show === 'fruit' ? 'gloss' : 'matte' }); });
  } else if (show === 'brood') {
    spread(3, (x, i) => { crate(k, x, y, 0, 0.6, 0.42, 0.16); for (let j = 0; j < 5; j++) k.sphere(shade('#b98244', rng.range(0.85, 1.1)), 0.09, x + rng.range(-0.18, 0.18), y + 0.16 + (i === 1 ? j * 0.02 : 0), rng.range(-0.1, 0.1), { scale: [1.6, 0.75, 1], n: 10, n2: 7, rot: [0, rng() * 3, 0] }); });
  } else if (show === 'kaas') {
    spread(5, (x, i) => { if (i % 2) for (let j = 0; j < 3; j++) k.cyl('#1f3a2c', 0.036, 0.04, 0.24, x + (j - 1) * 0.1, y + 0.12, 0.05, { n: 10, mat: 'gloss' }); else for (let j = 0; j < 2; j++) k.cyl(j ? '#d9a93a' : '#c98f2e', 0.17, 0.17, 0.09, x, y + 0.045 + j * 0.09, 0, { n: 20, mat: 'plastic' }); });
  } else if (show === 'bloemen') {
    spread(5, (x) => { k.cyl('#5d6a70', 0.11, 0.085, 0.3, x, y + 0.15, 0, { n: 14, mat: 'metal' }); const c = rng.pick(['#d98a8a', '#e6d27a', '#c86a9a', '#e9e3d6', '#d2703a']); for (let j = 0; j < 9; j++) { const a = j * 2.4, r = 0.03 + (j % 3) * 0.035; k.cyl('#4f7a3a', 0.006, 0.006, 0.26, x + Math.cos(a) * r * 0.6, y + 0.36, Math.sin(a) * r * 0.6, { n: 4 }); k.sphere(shade(c, rng.range(0.9, 1.1)), 0.04, x + Math.cos(a) * r, y + 0.5 + (j % 2) * 0.03, Math.sin(a) * r, { n: 7, n2: 5 }); } });
  } else if (show === 'tap' || show === 'koffie') {
    const tap = show === 'tap';
    k.box(tap ? '#2a2b2e' : '#c9ccd0', tap ? 0.5 : 0.7, tap ? 0.14 : 0.42, 0.34, -0.5, y + (tap ? 0.07 : 0.21), -0.05, { r: 0.03, mat: 'metal' });
    if (tap) for (let i = 0; i < 3; i++) { k.cyl(ALU, 0.018, 0.018, 0.32, -0.66 + i * 0.16, y + 0.3, -0.05, { n: 8, mat: 'metal' }); k.box('#1b1c1f', 0.03, 0.11, 0.03, -0.66 + i * 0.16, y + 0.5, 0, { r: 0.008, mat: 'plastic' }); }
    else { k.box('#1b1c1f', 0.62, 0.06, 0.3, -0.5, y + 0.14, 0.03, { r: 0.01 }); for (let i = 0; i < 2; i++) k.cyl('#1b1c1f', 0.03, 0.03, 0.05, -0.62 + i * 0.24, y + 0.2, 0.1, { n: 8, mat: 'metal' }); }
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3 + (i % 2); j++) k.cyl(tap ? '#d9e1e4' : '#e9e3d6', 0.04, 0.03, 0.1, 0.25 + i * 0.13, y + 0.05 + j * 0.03, 0.05, { n: 10, mat: tap ? 'glass' : 'matte' });
    k.cyl(tap ? '#8a8d90' : '#6a4a2e', 0.2, 0.2, 0.3, 0.92, y + 0.15, -0.1, { n: 16, mat: tap ? 'metal' : 'wood' });
  } else {
    // ijs: vitrine met bakken
    k.box('#e9e6e0', 1.9, 0.26, 0.5, 0, y + 0.13, 0, { r: 0.03, mat: 'plastic' }); k.box('#d9e6ea', 1.84, 0.2, 0.44, 0, y + 0.36, 0, { r: 0.04, mat: 'glass' });
    spread(6, (x, i) => k.box(['#e9d9b8', '#6a4a36', '#d98a94', '#a8c486', '#e6c15a', '#f0ead8'][i], 0.26, 0.05, 0.34, x * 0.82, y + 0.27, 0, { r: 0.02 }));
  }
}

/** Marktkramen: stalen frame, schuin doek, houten blad met uitstalling. De naamborden delen één textuur. */
export function buildStalls(k, theme, places) {
  places.forEach(([x, z, yaw], i) => k.at(x, 0, z, [0, yaw, 0], () => {
    const rng = makeRng(300 + i), info = theme.stalls[i % theme.stalls.length], cloth = theme.canvas[i % theme.canvas.length];
    for (const px of [-1.35, 1.35]) for (const pz of [-0.85, 0.85]) { k.cyl(STEEL, 0.022, 0.022, pz > 0 ? 2.25 : 2.6, px, pz > 0 ? 1.125 : 1.3, pz, { n: 8, mat: 'metal' }); k.cyl(STEEL, 0.07, 0.08, 0.03, px, 0.015, pz, { n: 10, mat: 'metal' }); }
    // doek: achter hoger dan voor, met een korte volant
    k.at(0, 2.44, 0, [-0.2, 0, 0], () => { k.box(cloth, 3.05, 0.025, 2.15, 0, 0, 0, { r: 0.01, mat: 'fabric' }); for (const px of [-1.35, 0, 1.35]) k.cyl(STEEL, 0.016, 0.016, 2.0, px, -0.03, 0, { rot: [Math.PI / 2, 0, 0], n: 6, mat: 'metal' }); });
    k.box(shade(cloth, 0.93), 3.05, 0.2, 0.02, 0, 2.13, 1.06, { r: 0.008, mat: 'fabric' });
    k.box('#c9c4b8', 2.72, 1.5, 0.02, 0, 1.78, -0.86, { r: 0.008, mat: 'fabric' });
    // toonbank met houten front
    k.box(WOOD, 2.6, 0.05, 0.75, 0, 0.935, 0.05, { r: 0.012, mat: 'wood' });
    for (let j = 0; j < 9; j++) k.box(shade(WOOD, j % 2 ? 0.9 : 0.82), 0.275, 0.88, 0.022, -1.14 + j * 0.285, 0.47, 0.42, { r: 0.006, mat: 'wood' });
    for (const px of [-1.25, 1.25]) k.box(WOOD_D, 0.05, 0.92, 0.7, px, 0.46, 0.05, { r: 0.01, mat: 'wood' });
    display(k, info.show, rng);
    // voorraad naast de kraam
    crate(k, -1.75, 0, 0.3, 0.5, 0.36, 0.26, 0.2); crate(k, -1.74, 0.27, 0.32, 0.5, 0.36, 0.26, -0.1);
    if (i % 2) { k.cyl('#8a8d90', 0.2, 0.2, 0.52, 1.8, 0.26, 0.1, { n: 16, mat: 'metal' }); for (const y of [0.1, 0.42]) k.torus('#75787b', 0.2, 0.012, 1.8, y, 0.1, { rot: [Math.PI / 2, 0, 0] }); }
  }));
  const n = places.length, tex = canvasTexture(1024, 256 * n, (c, w) => {
    c.fillStyle = '#1b1c1f'; c.fillRect(0, 0, w, 256 * n); c.textBaseline = 'middle'; c.textAlign = 'center';
    places.forEach((_, i) => {
      const info = theme.stalls[i % theme.stalls.length], y = i * 256;
      c.fillStyle = '#f7f6f3'; c.font = FONT(112, 700); c.letterSpacing = '0px'; c.fillText(info.name, w / 2, y + 104, w - 80);
      c.fillStyle = 'rgba(247,246,243,.6)'; c.font = FONT(46, 500); c.letterSpacing = '4px'; c.fillText(info.sub, w / 2, y + 198, w - 80);
    });
  });
  const signs = places.map(([x, z, yaw], i) => {
    const g = new THREE.PlaneGeometry(1.9, 0.475), uv = g.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setY(j, 1 - (i + 1 - uv.getY(j)) / n);
    return g.applyMatrix4(new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z).multiply(new THREE.Matrix4().makeTranslation(0, 1.92, -0.845)));
  });
  return new THREE.Mesh(mergeGeometries(signs), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
}

/* ---------- los meubilair ---------- */

function picnicTable(k, parasol, cloth) {
  const L = 1.9;
  k.box(WOOD, L, 0.045, 0.78, 0, 0.75, 0, { r: 0.012, mat: 'wood' });
  for (let i = -2; i <= 2; i++) k.box(shade(WOOD, 0.8), L - 0.02, 0.006, 0.008, 0, 0.774, i * 0.155);
  for (const s of [-1, 1]) {
    k.box(shade(WOOD, 0.95), L, 0.04, 0.27, 0, 0.45, s * 0.66, { r: 0.012, mat: 'wood' });
    for (const x of [-0.7, 0.7]) {
      k.box(STEEL, 0.045, 0.045, 1.5, x, 0.41, 0, { r: 0.008, mat: 'metal' });
      k.box(STEEL, 0.045, 0.86, 0.045, x, 0.38, s * 0.3, { r: 0.008, mat: 'metal', rot: [s * 0.36, 0, 0] });
    }
  }
  if (parasol) {
    k.cyl(ALU, 0.022, 0.022, 2.75, 0, 1.375, 0, { n: 8, mat: 'metal' });
    k.add(new THREE.ConeGeometry(1.5, 0.52, 8, 1, true), cloth, 0, 2.5, 0, { mat: 'fabric', rot: [0, Math.PI / 8, 0] });
    k.add(new THREE.ConeGeometry(1.5, 0.52, 8, 1, true), shade(cloth, 0.78), 0, 2.495, 0, { mat: 'fabric', rot: [0, Math.PI / 8, 0], scale: [-0.995, 1, 0.995] });
    k.sphere(ALU, 0.035, 0, 2.78, 0, { mat: 'metal', n: 8, n2: 6 });
  }
}

function standingTable(k, rng) {
  k.cyl(STEEL, 0.25, 0.27, 0.02, 0, 0.01, 0, { n: 20, mat: 'metal' });
  k.cyl(STEEL, 0.03, 0.03, 1.08, 0, 0.55, 0, { n: 10, mat: 'metal' });
  k.cyl(WOOD, 0.36, 0.36, 0.035, 0, 1.1, 0, { n: 28, mat: 'wood' });
  // wat er op blijft staan: een paar bekers en een servethouder
  for (let i = 0; i < 2; i++) { const a = rng() * 7; k.cyl(i ? '#e9e3d6' : '#c9a66a', 0.035, 0.027, 0.1, Math.cos(a) * 0.18, 1.168, Math.sin(a) * 0.18, { n: 10 }); }
  k.box('#2a2b2e', 0.09, 0.07, 0.04, 0.02, 1.153, -0.02, { r: 0.006, mat: 'metal', rot: [0, rng() * 3, 0] });
}

function bin(k) {
  k.cyl('#2f3b33', 0.24, 0.22, 0.82, 0, 0.45, 0, { n: 18, mat: 'paint' });
  k.cyl('#252d28', 0.26, 0.26, 0.05, 0, 0.885, 0, { n: 18, mat: 'paint' });
  k.cyl('#0d0e0e', 0.17, 0.17, 0.012, 0, 0.912, 0, { n: 14 });
  k.cyl('#1b1c1f', 0.2, 0.2, 0.04, 0, 0.02, 0, { n: 14, mat: 'rubber' });
}

/** Boom in een ronde bak met zitrand. */
function planter(k, rng) {
  k.cyl('#5a4a40', 1.02, 0.96, 0.5, 0, 0.25, 0, { n: 36, mat: 'paint' });       // cortenstaal
  k.cyl('#3a2f26', 0.97, 0.97, 0.02, 0, 0.47, 0, { n: 32 });
  k.torus(WOOD, 1.13, 0.085, 0, 0.5, 0, { rot: [Math.PI / 2, 0, 0], n: 8, n2: 40, scale: [1, 1, 0.5], mat: 'wood' });
  for (let i = 0; i < 16; i++) { const a = rng() * 7, r = rng() * 0.8; k.sphere(shade('#55733a', rng.range(0.85, 1.1)), rng.range(0.1, 0.2), Math.cos(a) * r, 0.5, Math.sin(a) * r, { n: 7, n2: 5, scale: [1, 0.7, 1], mat: 'leaf' }); }
  tree(k, rng, 0, 0, rng.range(6.6, 7.6), 2);
}

/** Vast meubilair op het plein. `solids` zijn botscirkels [x, z, straal]. */
export function buildProps(k, theme) {
  const rng = makeRng(77), solids = [];
  {
    const put = (x, z, yaw, r, fn) => { k.at(x, 0, z, [0, yaw, 0], fn); if (r) solids.push([x, z, r]); };
    // bomen in bakken op de vier hoeken
    for (const [x, z] of [[-15.2, -13.6], [15.2, -13.6], [-16.2, 13.2], [16.2, 13.2]]) put(x, z, rng() * 6, 1.3, () => planter(k, rng));
    // picknicktafels, sommige met parasol
    [[-13.6, 11.2, 0.5, 1], [-12.3, 15.3, -0.25, 0], [13.6, 11.2, -0.5, 0], [12.3, 15.3, 0.25, 1], [-14.4, -10.3, -0.7, 1], [14.4, -10.3, 0.7, 0]]
      .forEach(([x, z, yaw, par], i) => put(x, z, yaw, 1.05, () => picnicTable(k, par, theme.canvas[[0, 0, 0, 3, 1, 0][i]])));
    // statafels: op de plekken waar groepjes staan te praten (zie crowd.js)
    for (const [x, z] of [[-11, 11.6], [11.2, 12], [-15.5, 4], [15.5, -4.2], [-15.4, -4.6], [15.6, 4.4], [4.6, 13.6], [-4.8, 14]]) put(x, z, 0, 0.38, () => standingTable(k, rng));
    // afvalbakken bij de lichtmasten
    for (const [x, z] of [[-12, 7], [12, 7], [-12, -11.9], [12, -11.9], [-7.1, 15.2], [7.1, 15.2], [-12, -3.3], [12, -3.3]]) put(x, z, 0, 0.3, () => bin(k));
    // dranghekken die het publiek naar de ingang leiden
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) fence(k, s * (4.3 + i * 2.25), 22.35 - i * 0.28, s * -0.12);
  }
  return solids;
}

/* ---------- lichtsnoeren, vlaggetjes, poort ---------- */

export const POLES = [[-11.2, -11.2], [11.2, -11.2], [-11.2, 6.2], [11.2, 6.2], [-6.2, 14.5], [6.2, 14.5], [-11.2, -2.5], [11.2, -2.5]];
const POLE_H = 5.6;

/** Lichtsnoeren tussen masten over het plein; langs de ingang een enkele rij ingetogen vlaggetjes. */
/** @param k bouwdoos voor de masten (met schaduw) @param wires bouwdoos voor snoeren en vlaggetjes (zonder schaduw) */
export function buildLights(k, wires, theme) {
  const rng = makeRng(5);
  {
    for (const [x, z] of POLES) {
      k.cyl(STEEL, 0.05, 0.075, POLE_H, x, POLE_H / 2, z, { n: 12, mat: 'metal' });
      k.cyl(STEEL, 0.2, 0.24, 0.1, x, 0.05, z, { n: 16, mat: 'metal' }); k.cyl(STEEL, 0.1, 0.13, 0.5, x, 0.3, z, { n: 12, mat: 'metal' });
      k.sphere(STEEL, 0.07, x, POLE_H + 0.02, z, { mat: 'metal', n: 10, n2: 6 });
    }
    const span = (a, b, sag, bulbs = true, y0 = POLE_H - 0.12, y1 = POLE_H - 0.12) => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(6, Math.round(len / 0.62)), pts = [];
      const at = (t) => [a[0] + (b[0] - a[0]) * t, y0 + (y1 - y0) * t - sag * 4 * t * (1 - t), a[1] + (b[1] - a[1]) * t];
      for (let i = 0; i <= 12; i++) pts.push(at(i / 12));
      wires.tube('#1c1d1f', pts, 0.011, { n: 4, seg: 24 });
      if (bulbs) for (let i = 1; i < n; i++) { const [x, y, z] = at(i / n); wires.cyl('#1c1d1f', 0.014, 0.014, 0.04, x, y - 0.025, z, { n: 5 }); wires.sphere('#ffdca8', 0.038, x, y - 0.075, z, { glow: 2.1, n: 7, n2: 5 }); }
      return at;
    };
    const P = POLES;
    // overspanningen: hoog genoeg om ruim boven de trucks en de zuil te blijven
    span(P[0], P[1], 0.75); span(P[6], P[7], 0.6); span(P[2], P[3], 0.75); span(P[4], P[5], 0.5);
    span(P[2], P[5], 0.7); span(P[3], P[4], 0.7); span(P[0], P[7], 0.7); span(P[1], P[6], 0.7);
    for (const [i, j] of [[0, 6], [6, 2], [2, 4], [1, 7], [7, 3], [3, 5]]) span(P[i], P[j], 0.35);
    // naar het podium
    span(P[0], [-7.4, -18.5], 0.3, true, POLE_H - 0.12, 6.2); span(P[1], [7.4, -18.5], 0.3, true, POLE_H - 0.12, 6.2);
    // vlaggetjes: één lijn tussen de voorste masten en de poort
    for (const s of [-1, 1]) {
      const at = span(P[s < 0 ? 4 : 5], [s * 3.3, 22.7], 0.45, false, POLE_H - 0.5, 4.5);
      for (let i = 1; i < 20; i++) { const [x, y, z] = at(i / 20), c = theme.flags[i % theme.flags.length]; wires.extrude(c, [[-0.13, 0], [0.13, 0], [0, -0.3]], 0.004, x, y - 0.012, z, { mat: 'fabric', rot: [rng.range(-0.12, 0.12), Math.atan2(s * 3.3 - P[s < 0 ? 4 : 5][0], 22.7 - 14.5) + Math.PI / 2, 0] }); }
    }
  }
}

/** Toegangspoort aan de zuidkant: twee vakwerkmasten met een spandoek. */
export function buildGate(k, theme) {
  const Z = 22.9, X = 3.3, H = 4.9;
  {
    for (const s of [-1, 1]) { mast(k, s * X, Z, H); k.box('#2a2b2e', 0.8, 0.06, 0.8, s * X, 0.03, Z, { r: 0.01, mat: 'metal' }); k.box(CONCRETE, 0.5, 0.3, 0.5, s * X, 0.2, Z + 0.55, { r: 0.03, mat: 'stone' }); }
    k.at(0, H - 0.15, Z, () => truss(k, X * 2 + 0.3)); k.at(0, H - 1.35, Z, () => truss(k, X * 2 - 0.3));
  }
  const tex = canvasTexture(2048, 320, (c, w, h) => {
    c.fillStyle = '#f7f6f3'; c.fillRect(0, 0, w, h); c.fillStyle = theme.accent; c.fillRect(0, 0, 36, h);
    c.textBaseline = 'middle'; c.fillStyle = '#1b1c1f'; c.font = FONT(170, 700); c.fillText(theme.title, 110, 132, 1500);
    c.fillStyle = 'rgba(27,28,31,.6)'; c.font = FONT(58, 500); c.letterSpacing = '8px'; c.fillText(`${theme.sub.toUpperCase()}  ·  WELKOM`, 114, 256, 1400);
    c.textAlign = 'right'; c.fillStyle = theme.accent; c.font = FONT(58, 600); c.fillText('2 TRUCKS  ·  1 WINNAAR', w - 80, 256, 700);
  });
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide });
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(X * 2 - 0.5, (X * 2 - 0.5) * 320 / 2048), mat);
  banner.position.set(0, H - 0.75, Z - 0.17); banner.rotation.y = Math.PI; banner.castShadow = true; 
  return banner;
}

/* ---------- instrumenten voor de band ---------- */

export function guitar(bass) {
  return model((k) => { const c = bass ? '#1f2a36' : '#8a3a22'; k.at(0, 0, 0, [0, 0, -0.75], () => { k.cyl(c, 0.2, 0.2, 0.05, -0.1, 0, 0, { rot: [Math.PI / 2, 0, 0], n: 18, mat: 'gloss', scale: [1.25, 1, 1] }); k.cyl(c, 0.14, 0.14, 0.05, 0.14, 0, 0, { rot: [Math.PI / 2, 0, 0], n: 16, mat: 'gloss' }); k.box('#2a2019', bass ? 0.74 : 0.6, 0.045, 0.03, 0.5, 0, 0.01, { r: 0.008, mat: 'wood' }); k.box(c, 0.16, 0.07, 0.025, bass ? 0.92 : 0.84, 0, 0.005, { r: 0.01, mat: 'gloss' }); k.box('#d9d6cf', 0.1, 0.11, 0.012, -0.02, 0, 0.03, { r: 0.004, mat: 'plastic' }); }); });
}
export function keyboard() {
  return model((k) => { k.box('#1b1c1f', 1.25, 0.07, 0.34, 0, 0.92, 0, { r: 0.012, mat: 'plastic' }); k.box('#ecebe7', 1.15, 0.012, 0.13, 0, 0.958, 0.09, { r: 0.002, mat: 'plastic' }); for (const s of [-1, 1]) { k.cyl('#2a2b2e', 0.014, 0.014, 1.15, s * 0.3, 0.46, 0, { n: 6, rot: [0.5, 0, 0], mat: 'metal' }); k.cyl('#2a2b2e', 0.014, 0.014, 1.15, s * 0.3, 0.46, 0, { n: 6, rot: [-0.5, 0, 0], mat: 'metal' }); } });
}
export { Kit };
