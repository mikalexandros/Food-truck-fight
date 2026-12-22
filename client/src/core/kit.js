import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MATERIALS } from './materials.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _c = new THREE.Color();

/**
 * Bouwdoos voor modellen. Vormen worden met een eigen kleur toegevoegd en
 * per materiaal samengevoegd tot één mesh, zodat een heel model maar een paar draw calls kost.
 */
export class Kit {
  constructor() {
    this.parts = new Map();
    this.stack = [new THREE.Matrix4()];
  }

  /** Voer `fn` uit met een verschoven/gedraaid assenstelsel. */
  at(x, y, z, rot, fn, scale = 1) {
    if (typeof rot === 'function') { scale = fn ?? 1; fn = rot; rot = [0, 0, 0]; }
    const s = Array.isArray(scale) ? new THREE.Vector3(...scale) : new THREE.Vector3(scale, scale, scale);
    const local = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(...rot)), s);
    this.stack.push(this.stack.at(-1).clone().multiply(local));
    fn(this);
    this.stack.pop();
    return this;
  }

  add(geometry, color, x = 0, y = 0, z = 0, o = {}) {
    let g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    g.morphAttributes = {};
    const s = o.scale ?? 1;
    _m.compose(
      new THREE.Vector3(x, y, z),
      _q.setFromEuler(_e.set(...(o.rot ?? [0, 0, 0]))),
      Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s),
    );
    g.applyMatrix4(_m.premultiply(this.stack.at(-1)));
    if (!o.smooth) g.computeVertexNormals();
    const n = g.attributes.position.count;
    const colors = new Float32Array(n * 3);
    _c.set(color).multiplyScalar(o.glow ?? 1);
    // `fade` maakt de onderkant donkerder: een goedkope vorm van ambient occlusion.
    let lo = 0, hi = 1;
    if (o.fade) { g.computeBoundingBox(); lo = g.boundingBox.min.y; hi = g.boundingBox.max.y; }
    for (let i = 0; i < n; i++) {
      const k = o.fade ? 1 - o.fade * (1 - (g.attributes.position.getY(i) - lo) / (hi - lo || 1)) : 1;
      colors[i * 3] = _c.r * k; colors[i * 3 + 1] = _c.g * k; colors[i * 3 + 2] = _c.b * k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const key = o.mat ?? (o.glow ? 'glow' : 'matte');
    if (!this.parts.has(key)) this.parts.set(key, []);
    this.parts.get(key).push(g);
    return this;
  }

  box(color, w, h, d, x, y, z, o = {}) {
    const r = o.r ?? Math.min(w, h, d) * 0.12;
    const g = r > 0.002 ? new RoundedBoxGeometry(w, h, d, o.seg ?? 1, Math.min(r, Math.min(w, h, d) * 0.49)) : new THREE.BoxGeometry(w, h, d);
    return this.add(g, color, x, y, z, { smooth: false, ...o });
  }
  cyl(color, rTop, rBottom, h, x, y, z, o = {}) {
    return this.add(new THREE.CylinderGeometry(rTop, rBottom, h, o.n ?? 16, 1, !!o.open), color, x, y, z, { smooth: true, ...o });
  }
  sphere(color, r, x, y, z, o = {}) {
    return this.add(new THREE.SphereGeometry(r, o.n ?? 14, o.n2 ?? 10), color, x, y, z, { smooth: true, ...o });
  }
  rock(color, r, x, y, z, o = {}) {
    return this.add(new THREE.IcosahedronGeometry(r, o.detail ?? 0), color, x, y, z, o);
  }
  torus(color, r, tube, x, y, z, o = {}) {
    return this.add(new THREE.TorusGeometry(r, tube, o.n ?? 8, o.n2 ?? 20, o.arc ?? Math.PI * 2), color, x, y, z, { smooth: true, ...o });
  }
  /** Buis langs een lijst punten [[x,y,z],...] (kabels, leuningen, takken). */
  tube(color, points, radius, o = {}) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', o.tension ?? 0.5);
    return this.add(new THREE.TubeGeometry(curve, o.seg ?? points.length * 4, radius, o.n ?? 6, false), color, 0, 0, 0, { smooth: true, ...o });
  }
  /** Omwentelingsvorm uit een profiel [[straal, hoogte],...] (potten, tonnen, schalen). */
  lathe(color, profile, x, y, z, o = {}) {
    return this.add(new THREE.LatheGeometry(profile.map((p) => new THREE.Vector2(...p)), o.n ?? 20), color, x, y, z, { smooth: true, ...o });
  }
  /** Vlakke vorm (lijst van [x,y]) met dikte, afgeschuind. */
  extrude(color, points, depth, x, y, z, o = {}) {
    const shape = points instanceof THREE.Shape ? points : new THREE.Shape(points.map((p) => new THREE.Vector2(...p)));
    const b = o.bevel ?? 0;
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: depth - 2 * b, curveSegments: o.curve ?? 6,
      bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 2,
    });
    g.translate(0, 0, -(depth - 2 * b) / 2);
    return this.add(g, color, x, y, z, o);
  }

  build({ cast = true, receive = true } = {}) {
    const group = new THREE.Group();
    for (const [key, list] of this.parts) {
      if (!MATERIALS[key]) throw new Error(`Onbekend materiaal: ${key}`);
      const mesh = new THREE.Mesh(mergeGeometries(list), MATERIALS[key]);
      mesh.castShadow = cast && key !== 'glow' && key !== 'glass';
      mesh.receiveShadow = receive && key !== 'glow' && key !== 'glass';
      if (key === 'glass') mesh.renderOrder = 2;
      group.add(mesh);
      list.forEach((g) => g.dispose());
    }
    this.parts.clear();
    return group;
  }
}

/** Kortere schrijfwijze: `model((k) => k.box(...))`. */
export function model(fn, opts) {
  const kit = new Kit();
  fn(kit);
  return kit.build(opts);
}

/** Textuur uit een canvas-tekenfunctie. */
export function canvasTexture(w, h, draw, o = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = o.anisotropy ?? 8;
  if (o.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; const r = [o.repeat].flat(); t.repeat.set(r[0], r[1] ?? r[0]); }
  if (o.data) t.colorSpace = THREE.NoColorSpace;
  return t;
}
