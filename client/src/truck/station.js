import * as THREE from 'three';
import { buildTruck, DIM, binPos, font } from './model.js';
import { TRUCKS, FLOOR, COUNTER, SLOT_X, toLocal, toWorld } from '@shared/layout.js';
import { COINS, CHOPS, PACKS, BAKE, MIX_MIN, MIX_MAX, MIX_TIME, MIX_SERVINGS, MIXERS, euro } from '@shared/config.js';
import { cookTimes, doneness, freshLeft, bakedTime, bakeState, mixReady } from '@shared/game/kitchen.js';
import { chopPos, CHOP_ZONE, perfectUntil, grillQuality, isCold } from '@shared/game/quality.js';
import { needsBake, defaultDrinkName } from '@shared/game/recipes.js';
import { sum } from '@shared/game/pay.js';
import * as FOOD from '../food/models.js';
import { model } from '../core/kit.js';

const { rawModel, drinkModel, binFill, dishModel, packModel, itemModel, grillModel, cookColor, moneyModel, moneyPile } = FOOD;
/** Gaar product; valt terug op het rauwe model zolang het eten-model dat nog niet levert. */
const cookedModel = (id) => FOOD.cookedModel?.(id) ?? rawModel(id);
const mixColor = (ings, country) => FOOD.mixColor?.(ings) ?? ings.reduce((c, i) => c.add(new THREE.Color(country.ingredients[i].color).multiplyScalar(1 / ings.length)), new THREE.Color(0, 0, 0));

const INNER = { x0: -2.9, x1: 1.5, z0: -0.46, z1: 0.52 }, DOOR = { x0: -4.6, x1: -2.8, z0: -0.17, z1: 0.17 };
const HULL = { x0: -3.42, x1: 4.05, z0: -1.72, z1: 2.0 };
const inside = (r, x, z) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const COLD = ['vlees', 'groente', 'zuivel', 'fruit'], NF = DIM.fridge.cols * DIM.fridge.rows, NR = DIM.rack.cols * DIM.rack.rows;
const INK = '#1b1c1f', PAPER = '#f7f6f3', RAIL = '#2b2d31';
const BURNT = new THREE.MeshStandardMaterial({ color: '#16110e', roughness: 0.95 }), SPOILED = new THREE.MeshStandardMaterial({ color: '#6f8a3a', roughness: 0.9 });
const BAR = { ok: 'var(--good)', wait: 'var(--gold)', late: 'var(--rose)', burnt: '#1b1c1f' };

/**
 * Eén foodtruck in de wereld: tekent de keukenstand die van de server komt en vertelt
 * welke dingen de speler kan aanraken. Beslist zelf niets over de spelregels.
 */
export class Station {
  constructor(side, scene, country) {
    this.side = side; this.country = country;
    this.root = buildTruck(side); this.root.position.set(TRUCKS[side].x, 0, TRUCKS[side].z); this.root.rotation.y = TRUCKS[side].yaw;
    scene.add(this.root); this.parts = this.root.userData.parts;
    this.products = [...Object.keys(country.ingredients), ...Object.keys(country.drinks)];
    this.cells = Array(NF + NR).fill(null); this.slots = new Map();
    this.#labels(); this.#coins(); this.#bubbles();
    this.knife = model((k) => { k.box('#dfe5ea', 0.17, 0.034, 0.004, 0.085, 0.017, 0, { mat: 'metal', r: 0.001 }); k.box('#1d1e21', 0.1, 0.024, 0.016, -0.05, 0.02, 0, { r: 0.006 }); });
    this.knife.position.set(DIM.board.x + 0.2, COUNTER + 0.04, DIM.board.z + 0.05); this.knife.rotation.set(Math.PI / 2, 0, 1.3); this.root.add(this.knife);
    this.chopT = 0; this.time = 0;
    // Etiketten opnieuw tekenen zodra het lettertype er is.
    document.fonts?.load(font(20)).then(() => { this.stockKey = this.menuKey = this.tillKey = this.binKey = this.lapKey = null; if (this.store) this.sync(this.store); });
  }

  /* ---------- etiketten: voorraadvakken, bakjes en bakjesrek ---------- */
  #labels() {
    const sheet = (cols, rows, cw, ch) => { const c = document.createElement('canvas'); c.width = cols * cw; c.height = rows * ch; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { c, t, cols, rows, cw, ch, mat: new THREE.MeshBasicMaterial({ map: t }) }; };
    /** Vlak dat één rij of één cel uit het etikettenvel toont. */
    const strip = (s, w, h, u0, u1, row) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < 4; i++) { uv.setX(i, uv.getX(i) > 0.5 ? u1 : u0); uv.setY(i, 1 - (row + (uv.getY(i) > 0.5 ? 0 : 1)) / s.rows); } return new THREE.Mesh(g, s.mat); };
    const F = DIM.fridge, R = DIM.rack, P = DIM.packs;
    this.fridgeL = sheet(F.cols, F.rows, 300, 76); this.rackL = sheet(R.cols, R.rows, 300, 76); this.binL = sheet(6, 2, 256, 66); this.packL = sheet(3, 1, 256, 72);
    for (let r = 0; r < F.rows; r++) { const m = strip(this.fridgeL, F.cell * F.cols, 0.07, 0, 1, r); m.position.set(F.x, F.y0 + (F.rows - 1 - r) * F.step - 0.042, F.z + 0.286); this.root.add(m); }
    for (let r = 0; r < R.rows; r++) { const m = strip(this.rackL, R.cell * R.cols, 0.07, 0, 1, r); m.position.set(R.x - 0.154, R.y0 + (R.rows - 1 - r) * R.step - 0.042, 0); m.rotation.y = -Math.PI / 2; this.root.add(m); }
    const pm = strip(this.packL, 0.76, 0.064, 0, 1, 0); pm.position.set(-1.6, P.y - 0.045, P.z + 0.184); this.root.add(pm);
    for (let i = 0; i < 12; i++) { const [x, z] = binPos(i), m = strip(this.binL, 0.242, 0.062, (i % 6) / 6, (i % 6 + 1) / 6, i < 6 ? 0 : 1); m.position.set(x, COUNTER + 0.0762, z - 0.1328); m.rotation.set(-0.75, Math.PI, 0, 'YXZ'); this.root.add(m); }
  }
  /** Eén etiket: naam links, aantal rechts. */
  #tag(g, x, y, w, h, name, n, color) {
    g.fillStyle = RAIL; g.fillRect(x, y, w, h); if (name == null) return;
    g.globalAlpha = n ? 1 : 0.45; g.fillStyle = PAPER; g.beginPath(); g.roundRect(x + 4, y + 5, w - 8, h - 10, 6); g.fill();
    if (color) { g.fillStyle = color; g.fillRect(x + 4, y + 5, 7, h - 10); }
    g.fillStyle = INK; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = font(h * 0.46); g.fillText(name, x + 20, y + h / 2 + 1, w - 78);
    g.textAlign = 'right'; g.font = font(h * 0.48, 700); g.fillText(String(n), x + w - 14, y + h / 2 + 1); g.globalAlpha = 1;
  }
  #sheet(s, cells) { const g = s.c.getContext('2d'); cells.forEach((c, i) => this.#tag(g, (i % s.cols) * s.cw, Math.floor(i / s.cols) * s.ch, s.cw, s.ch, c?.name, c?.n, c?.color)); s.t.needsUpdate = true; }
  def(id) { return this.country.ingredients[id] ?? this.country.drinks[id]; }

  /** Elk product met voorraad krijgt een vast vak: gekoeld in de koelkast, de rest op het droge schap. */
  #assign(stock, h) {
    const hid = h?.k === 'unit' ? h.ing : h?.k === 'drink' ? h.id : null, want = (id) => (stock[id] ?? 0) > 0 || id === hid;
    this.cells.forEach((id, i) => { if (id && !want(id)) this.cells[i] = null; });
    for (const id of this.products) {
      if (!want(id) || this.cells.includes(id)) continue;
      const cold = !!this.country.drinks[id] || COLD.includes(this.country.ingredients[id].cat), all = this.cells.map((_, i) => i), order = cold ? all : [...all.slice(NF), ...all.slice(0, NF)];
      const i = order.find((j) => !this.cells[j]); if (i != null) this.cells[i] = id;
    }
  }
  #drawStock(stock) {
    const cell = (id) => (id ? { name: this.def(id).name, n: stock[id] ?? 0, color: this.def(id).color } : null);
    this.#sheet(this.fridgeL, this.cells.slice(0, NF).map(cell)); this.#sheet(this.rackL, this.cells.slice(NF).map(cell));
    this.#sheet(this.packL, Object.entries(PACKS).map(([id, d]) => ({ name: d.short, n: stock[id] ?? 0 })));
  }
  cellPos(i) {
    const F = DIM.fridge, R = DIM.rack, j = i - NF;
    return i < NF ? [F.x + ((i % F.cols) - 1) * F.cell, F.y0 + (F.rows - 1 - Math.floor(i / F.cols)) * F.step + 0.006, F.z + 0.15] : [R.x - 0.02, R.y0 + (R.rows - 1 - Math.floor(j / R.cols)) * R.step + 0.006, ((j % R.cols) - 1) * R.cell];
  }

  /* ---------- geldlade en kookbellen ---------- */
  coinPos(i) { return i < 4 ? [-0.19 + i * 0.127, 0.085] : [-0.17 + (i - 4) * 0.17, -0.1]; }
  #coins() {
    COINS.forEach((v, i) => {
      const [x, z] = this.coinPos(i);
      for (let j = 0; j < (v >= 500 ? 4 : 6); j++) { const m = moneyModel(v); m.position.set(-x, -0.018 + j * (v >= 500 ? 0.0032 : 0.0066), z); m.rotation.y = Math.PI + (v >= 500 ? Math.PI / 2 : j * 0.2); m.scale.setScalar(v >= 500 ? 1.3 : 1.5); this.parts.drawer.add(m); }
    });
  }
  #bubbles() {
    const geo = new THREE.SphereGeometry(0.011, 8, 6), mat = new THREE.MeshStandardMaterial({ color: '#f4fbff', roughness: 0.15, transparent: true, opacity: 0.8 }), oil = new THREE.MeshStandardMaterial({ color: '#f1d27a', roughness: 0.2, transparent: true, opacity: 0.85 });
    const make = (x, y, z, rx, rz, m) => { const g = new THREE.Group(); for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(geo, m), a = i * 2.4, r = 0.25 + ((i * 37) % 10) / 13; b.position.set(Math.cos(a) * rx * r, 0, Math.sin(a) * rz * r); g.add(b); } g.position.set(x, y, z); g.visible = false; this.root.add(g); return g; };
    this.potBub = DIM.pots.xs.map((x) => make(x, DIM.pots.y + 0.165, DIM.pots.z, 0.1, 0.1, mat));
    this.fryBub = DIM.fryer.xs.map((x) => make(x, COUNTER + 0.207, DIM.fryer.z + 0.01, 0.08, 0.16, oil));
  }
  #boil(g, on, t) { g.visible = on; if (on) g.children.forEach((b, i) => { const p = (t * (1.3 + (i % 3) * 0.5) + i * 0.37) % 1; b.scale.setScalar(0.3 + p * 1.1); b.position.y = p * 0.006; b.visible = p < 0.85; }); }

  /** Zet een model op een plek; alleen opnieuw opbouwen als `key` verandert. */
  put(slot, key, make, pos, rot = 0, parent = this.root) {
    const old = this.slots.get(slot);
    if (old?.key === key) return old.obj;
    if (old?.obj) old.obj.removeFromParent();
    if (key == null) { this.slots.delete(slot); return null; }
    const obj = make(); obj.position.set(...pos); obj.rotation.y = rot; parent.add(obj);
    this.slots.set(slot, { key, obj }); return obj;
  }
  obj(slot) { return this.slots.get(slot)?.obj; }
  dish(d, opts) { return dishModel(d.ings, d.spoiled, d.pack, opts ?? { baked: d.baked ?? 0, burnt: !!d.burnt }); }

  sync(store) {
    const p = store.p[this.side], k = store.k[this.side]; if (!p || !k) return;
    this.p = p; this.k = k; this.store = store;
    const h = k.held;
    this.#assign(p.stock, h);
    const s = JSON.stringify([p.stock, this.cells]); if (s !== this.stockKey) { this.stockKey = s; this.#drawStock(p.stock); }
    const m = JSON.stringify([p.recipes, p.drinks, p.drinkPrices]); if (m !== this.menuKey) { this.menuKey = m; this.root.userData.drawMenu(p, this.country); }
    const t = JSON.stringify(k.till); if (t !== this.tillKey) { this.tillKey = t; this.root.userData.drawTill(k.till); }
    const l = JSON.stringify([p.money, p.recipes?.length, p.drinks?.length]); if (l !== this.lapKey) { this.lapKey = l; this.root.userData.drawLaptop(p.money == null ? null : { money: p.money, recipes: p.recipes?.length ?? 0, drinks: p.drinks?.length ?? 0 }); }
    const bk = JSON.stringify(k.bins.map((b) => b && [b.ing, b.n])); if (bk !== this.binKey) { this.binKey = bk; this.#sheet(this.binL, k.bins.map((b) => (b ? { name: this.def(b.ing).name, n: b.n, color: this.def(b.ing).color } : null))); }
    // voorraad: hoogstens drie stuks zichtbaar per vak
    this.cells.forEach((id, i) => {
      const n = id ? Math.min(3, p.stock[id] ?? 0) : 0;
      this.put(`f${i}`, n ? `${id}:${n}` : null, () => { const g = new THREE.Group(); for (let j = 0; j < n; j++) { const o = this.country.drinks[id] ? drinkModel(id) : rawModel(id); o.position.set((j - (n - 1) / 2) * 0.085, 0, -j * 0.06); o.scale.setScalar(0.9); g.add(o); } return g; }, this.cellPos(i), i < NF ? 0 : -Math.PI / 2);
    });
    k.bins.forEach((b, i) => { const [x, z] = binPos(i); this.put(`b${i}`, b ? `${b.ing}:${Math.min(3, Math.ceil(b.n / 3))}` : null, () => binFill(b.ing, b.n), [x, COUNTER + 0.012, z]); });
    k.grill.forEach((it, i) => this.put(`g${i}`, it ? `${it.ing}:${it.t}` : null, () => grillModel(it.ing), this.grillPos(i)));
    k.plates.forEach((pl, i) => this.put(`p${i}`, pl ? JSON.stringify([pl.ings, pl.spoiled, pl.pack, pl.baked, pl.burnt]) : null, () => this.dish(pl), [DIM.plates.xs[i], COUNTER + 0.016, DIM.plates.z], Math.PI / 2));
    Object.keys(PACKS).forEach((id, i) => { const n = Math.min(8, p.stock[id] ?? 0); this.put(`pk${i}`, n || null, () => { const g = new THREE.Group(); for (let j = 0; j < n; j++) { const o = packModel(id); o.position.y = j * 0.017; g.add(o); } return g; }, [DIM.packs.xs[i], DIM.packs.y, DIM.packs.z + 0.03], Math.PI / 2); });
    k.spots.forEach((it, i) => this.put(`s${i}`, it ? JSON.stringify(it) : null, () => itemModel(it), [DIM.spots.xs[i], COUNTER + 0.008, DIM.spots.z]));
    const b = k.board; this.put('board', b ? `${b.ing}:${b.t}:${b.chops}` : null, () => { if (b.cut) return itemModel(b); const g = new THREE.Group(), o = rawModel(b.ing), q = 1 - b.chops / CHOPS; o.scale.set(0.35 + 0.65 * q, 1, 1); o.position.x = 0.05 * (1 - q); g.add(o); if (b.chops) { const c = itemModel({ ...b, cut: true }); c.scale.setScalar(0.35 + (b.chops / CHOPS) * 0.55); c.position.x = -0.1; g.add(c); } return g; }, [DIM.board.x - 0.02, COUNTER + 0.034, DIM.board.z]);
    // blender en shaker: losse ingrediënten zolang er nog gevuld wordt
    for (const mm of Object.keys(MIXERS)) {
      const x = k.mixers?.[mm], D = mm === 'blend' ? DIM.blender : DIM.shaker, sc = mm === 'blend' ? 0.5 : 0.34;
      this.put(`mx${mm}`, x?.st === 'fill' ? x.ings.join() : null, () => { const g = new THREE.Group(); x.ings.forEach((id, j) => { const o = rawModel(id); o.scale.setScalar(sc); o.position.set(((j % 2) - 0.5) * sc * 0.07, j * sc * 0.09, (((j + 1) % 2) - 0.5) * sc * 0.05); o.rotation.set(j * 0.8, j * 1.9, 0.5); g.add(o); }); return g; }, [D.x, COUNTER + (mm === 'blend' ? 0.15 : 0.012), D.z]);
    }
    for (let i = 0; i < 3; i++) { const c = this.customerAt(i); this.put(`cash${i}`, c?.st === 'pay' && c.cash?.length ? c.id : null, () => { const g = new THREE.Group(); g.add(model((q) => q.box('#1d1e21', 0.34, 0.01, 0.27, 0, 0.004, 0, { r: 0.004 }))); const pile = moneyPile(c.cash); pile.position.y = 0.012; pile.scale.setScalar(1.5); g.add(pile); return g; }, [SLOT_X[i], DIM.window.y0 + 0.018, 1.62], Math.PI); }
  }
  grillPos(i) { const G = DIM.grill; return [G.xs[i % 3], G.y, G.zs[Math.floor(i / 3)]]; }
  customerAt(slot) { for (const c of this.store?.c.values() ?? []) if (c.side === this.side && c.slot === slot && c.st !== 'leave') return c; return null; }
  #burn(o, on) { if (!o || !!o.userData.burnt === on) return; o.userData.burnt = on; o.traverse((m) => { if (m.isMesh) { m.userData.m0 ??= m.material; m.material = on ? BURNT : m.userData.m0; } }); }

  /** Per frame: kleur van het vlees, kokend water, frituur, ovengloed, mixers, rook en scharnieren. */
  update(dt, now, smoke) {
    if (!this.k) return;
    const k = this.k, P = this.parts, C = this.country, t = (this.time += dt);
    this.root.userData.animate(dt, { hatch: this.p.hatch, fridge: k.fridge, till: !!k.till || k.held?.k === 'change' });
    const puff = (x, y, z, dark, size) => { const [wx, wz] = toWorld(this.side, x, z); smoke.emit(wx, y, wz, dark, size); };
    let sizzling = 0; this.burning = false;
    k.grill.forEach((it, i) => {
      const o = this.obj(`g${i}`); if (!it || !o) return;
      const d = C.ingredients[it.ing], c = cookTimes(it, now), st = doneness(d, c);
      // Kant a ligt eerst onder. Na het omdraaien ligt hij boven.
      cookColor(o.userData.mats[0], c[0], d, it.ing); cookColor(o.userData.mats[1], c[1], d, it.ing);
      const target = it.side === 1 ? Math.PI : 0; o.rotation.x += (target - o.rotation.x) * Math.min(1, dt * 9);
      o.position.y = DIM.grill.y + Math.max(0, Math.sin(o.rotation.x)) * 0.13 + (o.rotation.x / Math.PI) * 0.042;
      sizzling += st === 'burnt' ? 0.6 : 1; if (st === 'burnt') this.burning = true;
      const heat = c[it.side] / d.done, rate = st === 'burnt' ? 9 : 1.6 + heat * 1.8;
      if (Math.random() < rate * dt) { const [x, , z] = this.grillPos(i); puff(x + (Math.random() - 0.5) * 0.1, COUNTER + 0.14, z, st === 'burnt' ? 0.9 : 0.25, 0.09); }
    });
    // pannen: het water borrelt en dampt zodra er iets in zit
    (k.pots ?? []).forEach((it, i) => {
      const x = DIM.pots.xs[i], st = it ? doneness(C.ingredients[it.ing], cookTimes(it, now)) : null;
      const o = this.put(`pot${i}`, it ? `${it.ing}:${it.t}:${st === 'raw'}` : null, () => { const m = st === 'raw' ? rawModel(it.ing) : cookedModel(it.ing); m.scale.setScalar(0.85); return m; }, [x, DIM.pots.y + 0.16, DIM.pots.z], i * 1.3);
      this.#burn(o, st === 'burnt'); this.#boil(this.potBub[i], !!it, t); P.water[i].position.y = DIM.pots.y + 0.1605 + (it ? Math.abs(Math.sin(t * 9 + i)) * 0.0012 : 0);
      if (o) o.position.y = DIM.pots.y + 0.158 + Math.sin(t * 2.3 + i) * 0.004;
      if (it && Math.random() < dt * 5) puff(x + (Math.random() - 0.5) * 0.12, COUNTER + 0.26, DIM.pots.z, st === 'burnt' ? 0.5 : 0.04, 0.07);
    });
    // frituur: de mand zakt in de olie
    (k.fryer ?? []).forEach((it, i) => {
      const x = DIM.fryer.xs[i], b = P.baskets[i], st = it ? doneness(C.ingredients[it.ing], cookTimes(it, now)) : null, down = it ? 1 : 0;
      b.userData.k = (b.userData.k ?? 0) + (down - (b.userData.k ?? 0)) * Math.min(1, dt * 8);
      b.position.y = DIM.fryer.y + 0.13 - b.userData.k * 0.145; b.position.z = DIM.fryer.z - (1 - b.userData.k) * 0.1; b.rotation.x = -(1 - b.userData.k) * 0.22;
      const o = this.put(`fry${i}`, it ? `${it.ing}:${it.t}:${st === 'raw'}` : null, () => { const m = st === 'raw' ? rawModel(it.ing) : cookedModel(it.ing); m.scale.setScalar(0.8); return m; }, [0, 0.006, 0], 0, b);
      this.#burn(o, st === 'burnt'); this.#boil(this.fryBub[i], !!it && b.userData.k > 0.7, t * 1.7);
      if (it) { sizzling += 0.7; if (st === 'burnt') this.burning = true; if (Math.random() < dt * (st === 'burnt' ? 8 : 2.5)) puff(x, COUNTER + 0.3, DIM.fryer.z, st === 'burnt' ? 0.85 : 0.12, 0.07); }
    });
    // oven: het element gloeit zolang er iets in staat
    (k.oven ?? []).forEach((it, i) => {
      const y = DIM.oven.ys[i], st = it ? bakeState(it, now) : null, g = P.ovenGlow[i];
      this.put(`ov${i}`, it ? JSON.stringify([it.ings, it.pack, it.spoiled, st]) : null, () => this.dish(it, { baked: st === 'raw' ? 0 : Math.max(BAKE.done, bakedTime(it, now)), burnt: st === 'burnt' }), [DIM.oven.x, y, DIM.oven.z - 0.02], Math.PI / 2);
      g.userData.k = (g.userData.k ?? 0) + ((it ? 1 : 0) - (g.userData.k ?? 0)) * Math.min(1, dt * 2.5);
      const v = g.userData.k * (0.9 + Math.sin(t * 7 + i * 2) * 0.06); g.userData.mats[0].color.setRGB(v * 1.05, v * 0.3, v * 0.04); g.userData.mats[1].color.setRGB(v * 0.2, v * 0.06, v * 0.01);
      if (st === 'burnt') { this.burning = true; if (Math.random() < dt * 7) puff(DIM.oven.x, y + 0.12, DIM.oven.z + 0.25, 0.9, 0.09); }
    });
    // blender draait, shaker wordt geschud
    for (const m of Object.keys(MIXERS)) {
      const x = k.mixers?.[m], run = !!x && x.st === 'run' && now - x.on < MIX_TIME, wet = !!x && x.st !== 'fill', liq = m === 'blend' ? P.blendLiquid : P.shakeLiquid;
      liq.visible = wet; if (wet) { const key = x.ings.join(); if (liq.userData.key !== key) { liq.userData.key = key; liq.material.color.copy(mixColor(x.ings, C)); } liq.scale.y += ((run ? 1 : Math.max(0.2, x.n / MIX_SERVINGS)) * (m === 'blend' ? 0.9 : 0.95) - liq.scale.y) * Math.min(1, dt * 6); }
      if (m === 'blend') { const B = DIM.blender; P.jug.position.set(B.x + (run ? Math.sin(t * 71) * 0.0025 : 0), COUNTER + 0.115, B.z + (run ? Math.cos(t * 63) * 0.0025 : 0)); if (run) liq.rotation.y += dt * 30; liq.scale.x = liq.scale.z = run ? 1 - Math.abs(Math.sin(t * 23)) * 0.04 : 1; }
      else { const S = DIM.shaker, kk = (P.shaker.userData.k = (P.shaker.userData.k ?? 0) + ((run ? 1 : 0) - (P.shaker.userData.k ?? 0)) * Math.min(1, dt * 10)), on = run || kk > 0.05; P.shaker.position.set(S.x, COUNTER + kk * (0.2 + Math.sin(t * 26) * 0.06), S.z - kk * 0.12); P.shaker.rotation.set(kk * (0.9 + Math.sin(t * 26) * 0.35), 0, kk * Math.sin(t * 13) * 0.2); P.tin.position.set(on ? 0 : 0.105, on ? 0.31 : 0, on ? 0 : 0.03); P.tin.rotation.x = on ? Math.PI : 0; }
    }
    // damp van verse gerechten
    k.plates.forEach((pl, i) => { if (pl?.t != null && pl.ings.length && !isCold(pl, now) && Math.random() < dt * 2.2) puff(DIM.plates.xs[i], COUNTER + 0.1, DIM.plates.z, 0.1, 0.045); });
    this.sizzling = Math.min(1, sizzling / 3);
    if (sizzling && Math.random() < dt * (3 + sizzling * 2.4)) puff(0.1, 3.5, -1.0, this.burning ? 0.75 : 0.18, 0.24);
    // bedorven bakjes krijgen een groene waas
    k.bins.forEach((b, i) => { const o = this.obj(`b${i}`); if (!o) return; const bad = !!b && freshLeft(b, now) <= 0; if (!!o.userData.bad !== bad) { o.userData.bad = bad; o.traverse((m) => { if (m.isMesh) { m.userData.m0 ??= m.material; m.material = bad ? SPOILED : m.userData.m0; } }); } });
    if (this.chopT > 0) this.chopT -= dt;
    this.knife.visible = this.chopT <= 0;
  }

  /* ---------- botsing en vloerhoogte ---------- */
  collide(p, r = 0.28) {
    const [x, z] = toLocal(this.side, p.x, p.z);
    if (!inside({ x0: HULL.x0 - r, x1: HULL.x1 + r, z0: HULL.z0 - r, z1: HULL.z1 + r }, x, z) || inside(INNER, x, z) || inside(DOOR, x, z)) return;
    const near = (q) => [clamp(x, q.x0, q.x1), clamp(z, q.z0, q.z1)];
    const opts = [near(INNER), near(DOOR), [HULL.x0 - r, z], [HULL.x1 + r, z], [x, HULL.z0 - r], [x, HULL.z1 + r]];
    // Wie binnen staat (vloer hoog) mag niet door de wand naar buiten schieten.
    const list = p.y > FLOOR * 0.6 ? opts.slice(0, 2) : opts;
    const best = list.reduce((a, b) => (Math.hypot(b[0] - x, b[1] - z) < Math.hypot(a[0] - x, a[1] - z) ? b : a));
    [p.x, p.z] = toWorld(this.side, ...best);
  }
  floorAt(wx, wz) { const [x, z] = toLocal(this.side, wx, wz); if (Math.abs(z) > 1.45 || x > 2 || x < -3.95) return 0; if (x > -3.12) return FLOOR; return Math.abs(z) < 0.5 ? FLOOR * clamp((x + 3.95) / 0.7, 0, 1) : 0; }

  /* ---------- aanraakbare dingen ---------- */
  /** Lijst van doelen: middelpunt `c`, afmeting `s` (truck-coördinaten), tekst en bijbehorende actie. */
  targets(now) {
    const { k, p, country } = this, phase = this.store.meta.phase, h = k.held, out = [], cook = phase === 'prep' || phase === 'sell';
    const add = (id, c, s, text, msg, extra) => { if (text) out.push({ id, c, s, text, msg, ...extra }); };
    const def = (id) => this.def(id), name = (id) => def(id).name, low = (id) => name(id).toLowerCase(), money = h && ['cash', 'change'].includes(h.k);
    const D = DIM, F = D.fridge, R = D.rack, C = COUNTER;
    if (!cook) return out;
    add('laptop', [D.laptop.x, C + 0.16, D.laptop.z + 0.04], [0.46, 0.34, 0.4], 'Laptop openen', null, { panel: true });
    if (phase === 'sell') {
      if (!p.hatch) add('hatch', [(D.window.x0 + D.window.x1) / 2, 1.9, 1.5], [D.window.x1 - D.window.x0, 0.85, 0.1], 'Luik openen', { a: 'hatch' });
      add('lever', [D.lever.x, D.lever.y + 0.1, D.lever.z - 0.04], [0.16, 0.5, 0.2], p.hatch ? 'Luik sluiten' : 'Luik openen', { a: 'hatch' });
    }
    // voorraad: koelkast en droog schap gaan samen open
    if (!k.fridge) {
      add('fridge', [F.x, 1.4, F.z + 0.36], [F.w, 1.9, 0.12], 'Koelkast en voorraad openen', { a: 'fridge' });
      add('rack', [R.x - 0.17, FLOOR + 1.4, 0], [0.1, 1.2, 0.96], 'Voorraadschap en koelkast openen', { a: 'fridge' });
    } else {
      const hid = h?.k === 'drink' ? h.id : h?.k === 'unit' && !h.cut && !(h.cook[0] + h.cook[1]) ? h.ing : null;
      this.cells.forEach((id, i) => {
        if (!id) return; const [x, y, z] = this.cellPos(i), n = p.stock[id] ?? 0, fr = i < NF;
        add(`f${id}`, [x - (fr ? 0 : 0.02), y + 0.1, z + (fr ? 0.02 : 0)], fr ? [F.cell - 0.02, 0.26, 0.3] : [0.3, 0.26, R.cell - 0.02], hid === id ? `${name(id)} terugzetten` : h ? null : n ? `${name(id)} pakken (${n})` : `${name(id)} is op`, { a: 'take', id });
      });
      add('door', [F.x - F.w / 2 - 0.06, 1.4, F.z + 0.85], [0.14, 1.8, 0.95], 'Voorraad sluiten', { a: 'fridge' });
      add('door2', [F.x, 2.36, F.z + 0.2], [F.w, 0.2, 0.3], 'Voorraad sluiten', { a: 'fridge' });
      add('rack2', [R.x - 0.1, FLOOR + 2.07, 0], [0.2, 0.16, 0.98], 'Voorraad sluiten', { a: 'fridge' });
    }
    // snijplank
    const b = k.board, canCut = h?.k === 'unit' && def(h.ing).prep === 'cut' && !h.cut;
    add('board', [D.board.x, C + 0.07, D.board.z], [0.52, 0.2, 0.4], h ? (canCut && !b ? `${name(h.ing)} op de snijplank leggen` : null) : b ? (b.cut ? `Gesneden ${low(b.ing)} pakken` : `${name(b.ing)} snijden: klik in het groene vlak (${b.chops}/${CHOPS})`) : 'Snijplank: leg hier iets om te snijden', { a: 'board', at: now }, { anim: !h && b && !b.cut ? 'chop' : null, bar: b && !b.cut && !h ? { v: 0, color: BAR.wait, zone: CHOP_ZONE, pin: chopPos(now - b.on) } : null });
    /** Balk voor alles wat gaart: groen vlak is perfect. */
    const heat = (d, t2, st) => ({ v: Math.min(1, t2 / d.burn), zone: [d.done / d.burn, perfectUntil(d) / d.burn], pin: Math.min(1, t2 / d.burn), color: st === 'burnt' ? BAR.burnt : t2 > perfectUntil(d) ? BAR.late : t2 >= d.done ? BAR.ok : BAR.wait });
    // grill
    k.grill.forEach((it, i) => {
      const [x, y, z] = this.grillPos(i), can = h?.k === 'unit' && def(h.ing).prep === 'grill';
      let text = null, bar = null, anim = null;
      if (it) {
        const d = def(it.ing), c = cookTimes(it, now), st = doneness(d, c), t2 = c[it.side]; bar = heat(d, t2, st);
        if (!h) { text = st === 'burnt' ? `Verbrand: haal ${d.article} van de grill` : it.side === 0 ? (t2 > perfectUntil(d) ? `Snel omdraaien, ${d.article} wordt te bruin!` : t2 >= d.done ? `Perfect! ${d.name} omdraaien` : `${d.name} omdraaien (nog rauw)`) : st === 'done' ? `${grillQuality(d, c) >= 0.99 ? 'Perfect! ' : ''}${d.name} van de grill halen` : `${d.name} pakken (nog niet gaar)`; anim = it.side === 0 && st !== 'burnt' ? 'flip' : null; } else text = `${d.name} op het vuur`;
      } else if (can) text = `${name(h.ing)} op de grill leggen`; else if (!h) text = 'Grill: leg hier iets om te grillen';
      add(`g${i}`, [x, y + 0.04, z], [0.35, 0.12, 0.28], text, { a: 'grill', i }, { bar, anim });
    });
    // kookpannen en frituurmanden
    const boilFry = (list, st, want, pos, size, W) => (list ?? []).forEach((it, i) => {
      const can = h?.k === 'unit' && def(h.ing).prep === want; let text = null, bar = null;
      if (it) {
        const d = def(it.ing), c = cookTimes(it, now), s2 = doneness(d, c); bar = heat(d, c[0], s2);
        text = h ? `${d.name} ${W.busy}` : s2 === 'burnt' ? `${W.burnt}: haal ${d.article} ${W.out}` : s2 === 'done' ? `${grillQuality(d, c) >= 0.99 ? 'Perfect! ' : ''}${d.name} ${W.out} halen` : `${d.name} ${W.out} halen (nog niet gaar)`;
      } else if (can) text = `${name(h.ing)} ${W.put}`; else if (!h) text = W.idle;
      add(`${st}${i}`, pos(i), size, text, { a: 'cook', st, i }, { bar, anim: it && !h ? 'stir' : null });
    });
    boilFry(k.pots, 'pot', 'boil', (i) => [D.pots.xs[i], D.pots.y + 0.09, D.pots.z], [0.3, 0.22, 0.32], { busy: 'staat te koken', burnt: 'Verkookt', out: 'uit de pan', put: 'in de pan koken', idle: 'Kookpan: voor pasta, rijst en aardappelen' });
    boilFry(k.fryer, 'fryer', 'fry', (i) => [D.fryer.xs[i], C + 0.27, D.fryer.z + 0.06], [0.2, 0.22, 0.5], { busy: 'ligt in de frituur', burnt: 'Verbrand', out: 'uit de frituur', put: 'in de frituur doen', idle: 'Frituur: voor friet' });
    // oven
    (k.oven ?? []).forEach((it, i) => {
      let text = null, bar = null;
      if (it) { const t2 = bakedTime(it, now), st = bakeState(it, now); bar = heat(BAKE, t2, st); text = h ? 'Deze oven is bezet' : st === 'burnt' ? 'Verbrand: haal het gerecht uit de oven' : st === 'done' ? `${t2 <= perfectUntil(BAKE) ? 'Perfect! ' : ''}Gerecht uit de oven halen` : 'Gerecht uit de oven halen (nog rauw)'; }
      else if (h?.k === 'dish') text = needsBake(country, h.ings) ? (h.burnt ? null : 'In de oven zetten') : null; else if (!h) text = 'Oven: bak hier je pizza af';
      add(`ov${i}`, [D.oven.x, D.oven.ys[i] + 0.09, D.oven.z + 0.04], [0.52, 0.19, 0.62], text, { a: 'oven', i }, { bar });
    });
    // blender en shaker
    for (const [m, word] of Object.entries(MIXERS)) {
      const x = k.mixers?.[m], P = m === 'blend' ? D.blender : D.shaker, W = word[0].toUpperCase() + word.slice(1), dump = x ? { a: 'mixDump', m } : null, tip = ' · rechtsklik: leeggooien'; let text = null, bar = null;
      if (h) { if (h.k === 'unit' && def(h.ing).drink && !h.cut && (!x || (x.st === 'fill' && x.ings.length < MIX_MAX && !x.ings.includes(h.ing)))) text = `${name(h.ing)} in de ${word} doen`; }
      else if (!x) text = `${W}: doe er ${MIX_MIN} tot ${MIX_MAX} ingrediënten in`;
      else if (x.st === 'fill') text = (x.ings.length < MIX_MIN ? `${W}: nog minstens ${MIX_MIN - x.ings.length} ingrediënt erbij` : `${defaultDrinkName(country, x.ings, m)} ${m === 'blend' ? 'blenden' : 'schudden'}`) + tip;
      else if (!mixReady(x, now)) { text = m === 'blend' ? 'De blender draait…' : 'Schudden…'; bar = { v: clamp((now - x.on) / MIX_TIME, 0, 1), color: BAR.wait }; }
      else text = `Glas ${defaultDrinkName(country, x.ings, m)} inschenken (nog ${x.n})${tip}`;
      add(`mix${m}`, m === 'blend' ? [P.x, C + 0.2, P.z] : [P.x + 0.03, C + 0.11, P.z], m === 'blend' ? [0.2, 0.42, 0.22] : [0.2, 0.24, 0.2], text, { a: 'mix', m }, { bar, alt: !h ? dump : null, anim: !h && x?.st === 'fill' && x.ings.length >= MIX_MIN ? 'blend' : null });
    }
    // bakjes: een vakje hoort bij wat erin zit
    k.bins.forEach((bin, i) => {
      const [x, z] = binPos(i), left = bin ? freshLeft(bin, now) : 0; let text = null;
      if (h) { if ((h.k === 'unit' || h.k === 'portion') && def(h.ing).food !== false && (!bin || bin.ing === h.ing)) text = `${name(h.ing)} in het bakje doen`; }
      else if (!bin) text = 'Leeg bakje: doe hier een klaargemaakt ingrediënt in';
      else text = left <= 0 ? `${name(bin.ing)} is bedorven: pak het en gooi het weg` : `Portie ${low(bin.ing)} pakken (${bin.n})`;
      add(`b${i}`, [x, C + 0.05, z], [0.27, 0.13, 0.24], text, { a: 'bin', i }, { bar: bin && !h ? { v: clamp(left / def(bin.ing).life, 0, 1), color: left > 30 ? BAR.ok : BAR.late, label: 'Versheid' } : null });
    });
    // opbouwplekken, vrije plekken, bakjesrek en afval
    k.plates.forEach((pl, i) => add(`p${i}`, [D.plates.xs[i], C + 0.08, D.plates.z], [0.25, 0.2, 0.32], h ? (h.k === 'portion' ? `${name(h.ing)} toevoegen` : h.k === 'dish' && !pl ? 'Gerecht neerzetten' : h.k === 'pack' && !pl?.pack ? 'Bakje neerzetten' : null) : pl ? (pl.ings.length ? (needsBake(country, pl.ings) && bakeState(pl) === 'raw' ? 'Gerecht pakken (moet nog in de oven)' : isCold(pl, now) ? 'Gerecht pakken (koud geworden)' : 'Gerecht pakken') : 'Leeg bakje pakken') : 'Zet hier een bakje en bouw het gerecht op', { a: 'plate', i }));
    k.spots.forEach((it, i) => add(`s${i}`, [D.spots.xs[i], C + 0.08, D.spots.z], [0.26, 0.2, 0.3], h ? (!it && !money ? 'Hier neerzetten' : null) : it ? 'Oppakken' : 'Vrije plek', { a: 'spot', i }));
    Object.entries(PACKS).forEach(([id, d], i) => { const n = p.stock[id] ?? 0; add(`pk${id}`, [D.packs.xs[i], D.packs.y + 0.09, D.packs.z + 0.02], [0.23, 0.2, 0.36], h ? (h.k === 'pack' && h.id === id ? 'Bakje terugzetten' : null) : n ? `${d.name} pakken (${n})` : `${d.name}: op`, { a: 'pack', id }); });
    add('trash', [D.trash.x - 0.02, FLOOR + 0.34, D.trash.z], [0.44, 0.66, 0.44], h && !money ? 'Weggooien' : !h ? 'Afvalbak' : null, h ? { a: 'trash' } : null);
    if (phase !== 'sell') return out;
    // kassa
    const open = !!k.till || h?.k === 'change';
    add('till', [D.till.x, C + 0.25, D.till.z + 0.1], [0.54, 0.5, 0.32], h?.k === 'cash' ? `${euro(sum(h.coins))} in de kassa doen` : h?.k === 'change' ? 'Alles terugleggen' : 'Kassa', h ? { a: 'till' } : null);
    if (open && (!h || h.k === 'change')) COINS.forEach((v, i) => { const [x, z] = this.coinPos(i); add(`c${v}`, [D.till.x - x, C + 0.05, D.till.z - 0.4 + z], [v >= 500 ? 0.122 : 0.16, 0.12, v >= 500 ? 0.18 : 0.16], `${v >= 500 ? 'Biljet' : 'Munt'} van ${euro(v)}`, { a: 'coin', v }, { alt: h?.coins?.includes(v) ? { a: 'coinBack', v } : null }); });
    // klanten aan het loket
    if (p.hatch) for (let i = 0; i < 3; i++) {
      const c = this.customerAt(i); if (!c || now < c.arrive - 0.4) continue; let text;
      if (c.st === 'order') {
        const o = c.order, want = [!o.got?.dish && `${o.dish.name}${o.dish.without ? ` zonder ${def(o.dish.without).article}` : ''}`, o.drink && !o.got?.drink && o.drink.name].filter(Boolean).join(' + ');
        text = h?.k === 'dish' ? 'Gerecht geven' : h?.k === 'drink' ? `${h.id ? name(h.id) : defaultDrinkName(country, h.ings, h.m)} geven` : `${c.who.name} wil${o.got?.dish || (o.drink && o.got?.drink) ? ' nog' : ''}: ${want}`;
      } else if (c.st === 'pay') text = c.cash.length ? `${euro(sum(c.cash))} aannemen` : 'Stop het geld in de kassa';
      else text = h?.k === 'change' ? `${euro(sum(h.coins))} wisselgeld geven` : 'Klant wacht op wisselgeld';
      add(`k${i}`, [SLOT_X[i], 1.7, 2.02], [0.9, 1.15, 1.1], text, c.st === 'order' && !h ? null : { a: 'serve', slot: i });
    }
    return out;
  }
}

/** Straal tegen as-uitgelijnde blokken; geeft het dichtstbijzijnde doel. */
export function pickTarget(list, o, d, reach) {
  let best = null, dist = reach;
  for (const t of list) {
    let lo = 0, hi = dist, hit = true;
    for (let a = 0; a < 3; a++) {
      const min = t.c[a] - t.s[a] / 2, max = t.c[a] + t.s[a] / 2;
      if (Math.abs(d[a]) < 1e-7) { if (o[a] < min || o[a] > max) { hit = false; break; } continue; }
      let t1 = (min - o[a]) / d[a], t2 = (max - o[a]) / d[a]; if (t1 > t2) [t1, t2] = [t2, t1];
      lo = Math.max(lo, t1); hi = Math.min(hi, t2); if (lo > hi) { hit = false; break; }
    }
    if (hit && lo < dist) { dist = lo; best = t; }
  }
  return best && { ...best, dist };
}
