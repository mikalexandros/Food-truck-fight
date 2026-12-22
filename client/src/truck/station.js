import * as THREE from 'three';
import { buildTruck, DIM, binPos } from './model.js';
import { TRUCKS, FLOOR, COUNTER, SLOT_X, toLocal, toWorld } from '@shared/layout.js';
import { COINS, CHOPS, PACKS, euro } from '@shared/config.js';
import { cookTimes, doneness, freshLeft } from '@shared/game/kitchen.js';
import { chopPos, CHOP_ZONE, perfectUntil, grillQuality, isCold } from '@shared/game/quality.js';
import { sum } from '@shared/game/pay.js';
import { rawModel, drinkModel, binFill, dishModel, packModel, itemModel, grillModel, cookColor, moneyModel, moneyPile } from '../food/models.js';
import { model, canvasTexture } from '../core/kit.js';
import { MATERIALS } from '../core/materials.js';

const INNER = { x0: -2.9, x1: 1.68, z0: -0.46, z1: 0.52 }, DOOR = { x0: -4.6, x1: -2.8, z0: -0.17, z1: 0.17 };
const HULL = { x0: -3.42, x1: 4.05, z0: -1.72, z1: 2.0 };
const inside = (r, x, z) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * Eén foodtruck in de wereld: tekent de keukenstand die van de server komt en vertelt
 * welke dingen de speler kan aanraken. Beslist zelf niets over de spelregels.
 */
export class Station {
  constructor(side, scene, country) {
    this.side = side; this.country = country;
    this.root = buildTruck(side); this.root.position.set(TRUCKS[side].x, 0, TRUCKS[side].z); this.root.rotation.y = TRUCKS[side].yaw;
    scene.add(this.root);
    this.ings = Object.keys(country.ingredients); this.drinks = Object.keys(country.drinks); this.products = [...this.ings, ...this.drinks];
    this.slots = new Map();
    this.#labels(); this.#coins();
    this.knife = model((k) => { k.box('#dfe5ea', 0.17, 0.034, 0.004, 0.085, 0.017, 0, { mat: 'metal', r: 0.001 }); k.box('#4a2a22', 0.1, 0.024, 0.016, -0.05, 0.02, 0, { r: 0.006 }); });
    this.knife.position.set(DIM.board.x + 0.2, COUNTER + 0.045, DIM.board.z + 0.05); this.knife.rotation.set(Math.PI / 2, 0, 1.3); this.root.add(this.knife);
    this.chopT = 0; this.warn = new Map();
  }

  /* ---------- naamlabels: koelkastschappen en bakjes ---------- */
  #labels() {
    const c = (this.fridgeCanvas = document.createElement('canvas')); c.width = 768; c.height = 5 * 72;
    this.fridgeTex = new THREE.CanvasTexture(c); this.fridgeTex.colorSpace = THREE.SRGBColorSpace; this.fridgeTex.anisotropy = 8;
    const F = DIM.fridge, mat = new THREE.MeshBasicMaterial({ map: this.fridgeTex });
    for (let r = 0; r < 5; r++) {
      const g = new THREE.PlaneGeometry(F.cell * 3, 0.093), uv = g.attributes.uv;
      for (let i = 0; i < 4; i++) uv.setY(i, 1 - (r + (uv.getY(i) > 0.5 ? 0 : 1)) / 5);
      const m = new THREE.Mesh(g, mat); m.position.set(F.x, F.y0 + (4 - r) * F.step - 0.03, F.z + 0.287); this.root.add(m);
    }
    // etiketten van het bakjesrek
    this.packCanvas = document.createElement('canvas'); this.packCanvas.width = 768; this.packCanvas.height = 110; this.packTex = new THREE.CanvasTexture(this.packCanvas); this.packTex.colorSpace = THREE.SRGBColorSpace;
    const P = DIM.packs, pm = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.106), new THREE.MeshBasicMaterial({ map: this.packTex })); pm.position.set(1.6, P.y - 0.055, P.z + 0.228); this.root.add(pm);
    this.ings.forEach((id, i) => {
      const [x, z] = binPos(i), row2 = i >= 6;
      const t = canvasTexture(256, 56, (g) => { g.fillStyle = '#fff3dc'; g.beginPath(); g.roundRect(0, 0, 256, 56, 14); g.fill(); g.fillStyle = this.country.ingredients[id].color; g.fillRect(0, 46, 256, 10); g.fillStyle = '#2b1730'; g.font = '34px "Lilita One"'; g.textAlign = 'center'; g.fillText(this.country.ingredients[id].name, 128, 37, 240); });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.236, 0.046), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
      m.position.set(x, COUNTER + 0.07, z - 0.122); m.rotation.set(-0.75, Math.PI, 0, 'YXZ'); this.root.add(m); void row2;
    });
  }
  #drawStock(stock) {
    const q = this.packCanvas.getContext('2d'); q.fillStyle = '#7a4630'; q.fillRect(0, 0, 768, 110);
    Object.entries(PACKS).forEach(([id, d], i) => { const n = stock[id] ?? 0; q.globalAlpha = n ? 1 : 0.5; q.fillStyle = '#fff3dc'; q.beginPath(); q.roundRect(i * 256 + 8, 8, 240, 94, 18); q.fill(); q.fillStyle = '#2b1730'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = '40px "Lilita One"'; q.fillText(d.short, i * 256 + 128, 36, 220); q.fillStyle = '#d8432f'; q.fillText(`${n}×`, i * 256 + 128, 80); q.globalAlpha = 1; });
    this.packTex.needsUpdate = true;
    const g = this.fridgeCanvas.getContext('2d'); g.fillStyle = '#1f5f6e'; g.fillRect(0, 0, 768, 360);
    this.products.forEach((id, i) => {
      const x = (i % 3) * 256, y = Math.floor(i / 3) * 72, n = stock[id] ?? 0, d = this.country.ingredients[id] ?? this.country.drinks[id];
      g.globalAlpha = n ? 1 : 0.42; g.fillStyle = '#fff3dc'; g.beginPath(); g.roundRect(x + 6, y + 7, 244, 58, 14); g.fill(); g.fillStyle = '#2b1730'; g.textBaseline = 'middle'; g.font = '30px "Lilita One"'; g.textAlign = 'left'; g.fillText(d.name, x + 18, y + 38, 168);
      g.fillStyle = n ? '#d8432f' : '#8d8794'; g.beginPath(); g.roundRect(x + 194, y + 13, 50, 46, 12); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(String(n), x + 219, y + 38); g.globalAlpha = 1;
    });
    this.fridgeTex.needsUpdate = true;
  }
  cellPos(i) { const F = DIM.fridge; return [F.x + ((i % 3) - 1) * F.cell, F.y0 + (4 - Math.floor(i / 3)) * F.step + 0.01, F.z + 0.13]; }

  /* ---------- geldlade ---------- */
  coinPos(i) { return i < 4 ? [-0.225 + i * 0.15, 0.085] : [-0.2 + (i - 4) * 0.2, -0.1]; }
  #coins() {
    const drawer = this.root.userData.parts.drawer;
    COINS.forEach((v, i) => {
      const [x, z] = this.coinPos(i);
      for (let j = 0; j < (v >= 500 ? 4 : 6); j++) { const m = moneyModel(v); m.position.set(-x, -0.018 + j * (v >= 500 ? 0.0032 : 0.0066), z); m.rotation.y = Math.PI + (v >= 500 ? Math.PI / 2 : j * 0.2); m.scale.setScalar(v >= 500 ? 1.45 : 1.6); drawer.add(m); }
    });
  }

  /** Zet een model op een plek; alleen opnieuw opbouwen als `key` verandert. */
  put(slot, key, make, pos, rot = 0) {
    const old = this.slots.get(slot);
    if (old?.key === key) return old.obj;
    if (old?.obj) this.root.remove(old.obj);
    if (key == null) { this.slots.delete(slot); return null; }
    const obj = make(); obj.position.set(...pos); obj.rotation.y = rot; this.root.add(obj);
    this.slots.set(slot, { key, obj }); return obj;
  }
  obj(slot) { return this.slots.get(slot)?.obj; }

  sync(store) {
    const p = store.p[this.side], k = store.k[this.side]; if (!p || !k) return;
    this.p = p; this.k = k; this.store = store;
    const s = JSON.stringify(p.stock); if (s !== this.stockKey) { this.stockKey = s; this.#drawStock(p.stock); }
    const m = JSON.stringify([p.recipes, p.drinkPrices]); if (m !== this.menuKey) { this.menuKey = m; this.root.userData.drawMenu(p, this.country); }
    const t = JSON.stringify(k.till); if (t !== this.tillKey) { this.tillKey = t; this.root.userData.drawTill(k.till); }
    this.products.forEach((id, i) => { const n = Math.min(3, p.stock[id] ?? 0), [x, y, z] = this.cellPos(i); this.put(`f${i}`, n || null, () => { const g = new THREE.Group(); for (let j = 0; j < n; j++) { const o = this.country.drinks[id] ? drinkModel(id) : rawModel(id); o.position.set((j - (n - 1) / 2) * 0.095, 0, -j * 0.07); o.scale.setScalar(0.92); g.add(o); } return g; }, [x, y, z]); });
    this.ings.forEach((id, i) => { const b = k.bins[id], [x, z] = binPos(i); this.put(`b${i}`, b ? Math.min(3, Math.ceil(b.n / 3)) : null, () => binFill(id, b.n), [x, COUNTER + 0.012, z]); });
    k.grill.forEach((it, i) => { const [x, y, z] = this.grillPos(i); this.put(`g${i}`, it ? `${it.ing}:${it.t}` : null, () => grillModel(it.ing), [x, y, z]); });
    k.plates.forEach((pl, i) => this.put(`p${i}`, pl ? `${pl.ings.join()}${pl.spoiled}${pl.pack}` : null, () => dishModel(pl.ings, pl.spoiled, pl.pack), [DIM.plates.xs[i], COUNTER + 0.018, DIM.plates.z], Math.PI / 2));
    Object.keys(PACKS).forEach((id, i) => { const n = Math.min(8, p.stock[id] ?? 0); this.put(`pk${i}`, n || null, () => { const g = new THREE.Group(); for (let j = 0; j < n; j++) { const o = packModel(id); o.position.y = j * 0.017; o.rotation.y = Math.PI / 2; g.add(o); } return g; }, [DIM.packs.xs[i], DIM.packs.y, DIM.packs.z + 0.05]); });
    k.spots.forEach((it, i) => this.put(`s${i}`, it ? JSON.stringify(it) : null, () => itemModel(it), [DIM.spots.xs[i], COUNTER + 0.012, DIM.spots.z]));
    const b = k.board; this.put('board', b ? `${b.ing}:${b.t}:${b.chops}` : null, () => { if (b.cut) return itemModel(b); const g = new THREE.Group(), o = rawModel(b.ing), q = 1 - b.chops / CHOPS; o.scale.set(0.35 + 0.65 * q, 1, 1); o.position.x = 0.05 * (1 - q); g.add(o); if (b.chops) { const c = itemModel({ ...b, cut: true }); c.scale.setScalar(0.35 + (b.chops / CHOPS) * 0.55); c.position.x = -0.1; g.add(c); } return g; }, [DIM.board.x - 0.02, COUNTER + 0.037, DIM.board.z]);
    for (let i = 0; i < 3; i++) { const c = this.customerAt(i); this.put(`cash${i}`, c?.st === 'pay' && c.cash?.length ? c.id : null, () => { const g = new THREE.Group(); g.add(model((q) => q.box('#5a1f35', 0.34, 0.012, 0.27, 0, 0.004, 0))); const pile = moneyPile(c.cash); pile.position.y = 0.012; pile.scale.setScalar(1.5); g.add(pile); return g; }, [SLOT_X[i], DIM.window.y0 + 0.018, 1.62], Math.PI); }
  }
  grillPos(i) { const G = DIM.grill; return [G.xs[i % 3], G.y, G.zs[Math.floor(i / 3)]]; }
  customerAt(slot) { for (const c of this.store?.c.values() ?? []) if (c.side === this.side && c.slot === slot && c.st !== 'leave') return c; return null; }

  /** Per frame: kleur van het vlees, omdraaien, bedorven waren, rook en scharnieren. */
  update(dt, now, smoke) {
    if (!this.k) return;
    this.root.userData.animate(dt, { hatch: this.p.hatch, fridge: this.k.fridge, till: !!this.k.till || this.k.held?.k === 'change' });
    let sizzling = 0; this.burning = false;
    this.k.grill.forEach((it, i) => {
      const o = this.obj(`g${i}`); if (!it || !o) return;
      const d = this.country.ingredients[it.ing], c = cookTimes(it, now), st = doneness(d, c);
      // Kant a ligt eerst onder. Na het omdraaien ligt hij boven.
      cookColor(o.userData.mats[0], c[0], d, it.ing); cookColor(o.userData.mats[1], c[1], d, it.ing);
      const target = it.side === 1 ? Math.PI : 0; o.rotation.x += (target - o.rotation.x) * Math.min(1, dt * 9);
      const air = Math.sin((o.rotation.x / Math.PI) * Math.PI); o.position.y = DIM.grill.y + Math.max(0, air) * 0.13 + (o.rotation.x / Math.PI) * 0.042;
      sizzling += st === 'burnt' ? 0.6 : 1; if (st === 'burnt') this.burning = true;
      const heat = c[it.side] / d.done, rate = st === 'burnt' ? 9 : 1.6 + heat * 1.8;
      if (Math.random() < rate * dt) { const [x, , z] = this.grillPos(i), [wx, wz] = toWorld(this.side, x + (Math.random() - 0.5) * 0.1, z); smoke.emit(wx, COUNTER + 0.08, wz, st === 'burnt' ? 0.9 : 0.25, 0.09); }
    });
    // damp van verse gerechten
    this.k.plates.forEach((pl, i) => { if (pl?.t != null && !isCold(pl, now) && Math.random() < dt * 2.2) { const [wx, wz] = toWorld(this.side, DIM.plates.xs[i], DIM.plates.z); smoke.emit(wx, COUNTER + 0.1, wz, 0.1, 0.045); } });
    this.sizzling = Math.min(1, sizzling / 3);
    if (sizzling && Math.random() < dt * (3 + sizzling * 2.4)) { const [x, z] = toWorld(this.side, -0.05, -1.0); smoke.emit(x, 3.5, z, this.burning ? 0.75 : 0.18, 0.24); }
    // bedorven bakjes krijgen een groene waas
    this.ings.forEach((id, i) => { const b = this.k.bins[id], o = this.obj(`b${i}`); if (!o) return; const bad = !!b && freshLeft(b, now) <= 0; if (o.userData.bad !== bad) { o.userData.bad = bad; o.traverse((m) => { if (m.isMesh) m.material = bad ? SPOILED : MATERIALS.matte; }); } });
    if (this.chopT > 0) { this.chopT -= dt; }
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
    const name = (id) => (country.ingredients[id] ?? country.drinks[id]).name;
    const D = DIM, F = D.fridge;
    add('tablet', [D.tablet.x, D.tablet.y, D.tablet.z], [0.12, 0.56, 0.8], phase === 'prep' ? 'Menukaart maken' : phase === 'shop' ? 'Groothandel openen' : phase === 'sell' ? 'Menukaart bekijken' : null, null, { panel: true });
    if (!cook) return out;
    if (phase === 'sell') {
      if (!p.hatch) add('hatch', [(D.window.x0 + D.window.x1) / 2, 1.85, 1.5], [4, 0.95, 0.1], 'Luik openen', { a: 'hatch' });
      add('lever', [D.lever.x, D.lever.y + 0.1, D.lever.z - 0.04], [0.16, 0.5, 0.2], p.hatch ? 'Luik sluiten' : 'Luik openen', { a: 'hatch' });
    }
    // koelkast
    if (!k.fridge) add('fridge', [F.x, 1.4, F.z + 0.36], [F.w, 1.95, 0.12], 'Koelkast openen', { a: 'fridge' });
    else {
      this.products.forEach((id, i) => {
        const [x, y, z] = this.cellPos(i), n = p.stock[id] ?? 0, back = h && ((h.k === 'drink' && h.id === id) || (h.k === 'unit' && h.ing === id && !h.cut && !(h.cook[0] + h.cook[1])));
        add(`f${id}`, [x, y + 0.08, z], [F.cell - 0.02, 0.24, 0.26], back ? `${name(id)} terugzetten` : h ? null : n ? `${name(id)} pakken` : `${name(id)} is op`, { a: 'take', id });
      });
      add('door', [F.x - F.w / 2 - 0.06, 1.4, F.z + 0.9], [0.14, 1.95, 1.05], 'Koelkast sluiten', { a: 'fridge' });
      add('door2', [F.x, 2.38, F.z + 0.2], [F.w, 0.16, 0.3], 'Koelkast sluiten', { a: 'fridge' });
    }
    // snijplank
    const b = k.board, canCut = h?.k === 'unit' && country.ingredients[h.ing].prep === 'cut' && !h.cut;
    add('board', [D.board.x, COUNTER + 0.07, D.board.z], [0.54, 0.2, 0.42], h ? (canCut && !b ? `${name(h.ing)} op de snijplank leggen` : null) : b ? (b.cut ? `Gesneden ${name(b.ing).toLowerCase()} pakken` : `${name(b.ing)} snijden: klik in het groene vlak (${b.chops}/${CHOPS})`) : 'Snijplank: leg hier iets om te snijden', { a: 'board', at: now }, { anim: !h && b && !b.cut ? 'chop' : null, bar: b && !b.cut && !h ? { v: 0, color: 'var(--gold)', zone: CHOP_ZONE, pin: chopPos(now - b.on) } : null });
    // grill
    k.grill.forEach((it, i) => {
      const [x, y, z] = this.grillPos(i), can = h?.k === 'unit' && country.ingredients[h.ing].prep === 'grill';
      let text = null, bar = null, anim = null;
      if (it) {
        const d = country.ingredients[it.ing], c = cookTimes(it, now), st = doneness(d, c), t = c[it.side];
        bar = { v: Math.min(1, t / d.burn), zone: [d.done / d.burn, perfectUntil(d) / d.burn], pin: Math.min(1, t / d.burn), color: st === 'burnt' ? '#2b1730' : t > perfectUntil(d) ? 'var(--rose)' : t >= d.done ? 'var(--good)' : 'var(--gold)' };
        if (!h) { text = st === 'burnt' ? `Verbrand: haal ${d.article} van de grill` : it.side === 0 ? (t > perfectUntil(d) ? `Snel omdraaien, ${d.article} wordt te bruin!` : t >= d.done ? `Perfect! ${d.name} omdraaien` : `${d.name} omdraaien (nog rauw)`) : st === 'done' ? `${grillQuality(d, c) >= 0.99 ? 'Perfect! ' : ''}${d.name} van de grill halen` : `${d.name} pakken (nog niet gaar)`; anim = it.side === 0 && st !== 'burnt' ? 'flip' : null; } else text = `${d.name} op het vuur`;
      } else if (can) text = `${name(h.ing)} op de grill leggen`; else if (!h) text = 'Grill: leg hier vlees of maïs';
      add(`g${i}`, [x, y + 0.04, z], [0.35, 0.12, 0.28], text, { a: 'grill', i }, { bar, anim });
    });
    // bakjes
    this.ings.forEach((id, i) => {
      const [x, z] = binPos(i), bin = k.bins[id], left = bin ? freshLeft(bin, now) : 0, d = country.ingredients[id]; let text = null;
      if (h) text = (h.k === 'unit' || h.k === 'portion') && h.ing === id ? `${d.name} in het bakje doen` : null;
      else if (!bin) text = `Leeg bakje voor ${d.article}`;
      else text = left <= 0 ? `${d.name} is bedorven: pak het en gooi het weg` : `Portie ${d.name.toLowerCase()} pakken (${bin.n})`;
      add(`b${i}`, [x, COUNTER + 0.05, z], [0.27, 0.13, 0.24], text, { a: 'bin', ing: id }, { bar: bin && !h ? { v: clamp(left / d.life, 0, 1), color: left > 30 ? 'var(--good)' : 'var(--rose)', label: 'Versheid' } : null });
    });
    // borden en vrije plekken
    k.plates.forEach((pl, i) => add(`p${i}`, [D.plates.xs[i], COUNTER + 0.08, D.plates.z], [0.24, 0.2, 0.32], h ? (h.k === 'portion' ? `${name(h.ing)} toevoegen` : h.k === 'dish' && !pl ? 'Gerecht neerzetten' : h.k === 'pack' && !pl?.pack ? 'Bakje neerzetten' : null) : pl ? (pl.ings.length ? (isCold(pl, now) ? 'Gerecht pakken (koud geworden)' : 'Gerecht pakken') : 'Leeg bakje pakken') : 'Zet hier een bakje en bouw het gerecht op', { a: 'plate', i }));
    k.spots.forEach((it, i) => add(`s${i}`, [D.spots.xs[i], COUNTER + 0.07, D.spots.z], [0.27, 0.18, 0.3], h ? (!it && !['cash', 'change'].includes(h.k) ? 'Hier neerzetten' : null) : it ? 'Oppakken' : 'Vrije plek', { a: 'spot', i }));
    Object.entries(PACKS).forEach(([id, d], i) => { const n = p.stock[id] ?? 0; add(`pk${id}`, [D.packs.xs[i], D.packs.y + 0.08, D.packs.z + 0.04], [0.23, 0.3, 0.44], h ? (h.k === 'pack' && h.id === id ? 'Bakje terugzetten' : null) : n ? `${d.name} pakken (${n})` : `${d.name}: op`, { a: 'pack', id }); });
    add('trash', [D.trash.x, FLOOR + 0.35, D.trash.z], [0.48, 0.75, 0.48], h && !['cash', 'change'].includes(h.k) ? 'Weggooien' : !h ? 'Afvalbak' : null, h ? { a: 'trash' } : null);
    if (phase !== 'sell') return out;
    // kassa
    const open = !!k.till || h?.k === 'change';
    add('till', [D.till.x, COUNTER + 0.27, D.till.z + 0.1], [0.62, 0.55, 0.32], h?.k === 'cash' ? `${euro(sum(h.coins))} in de kassa doen` : h?.k === 'change' ? 'Alles terugleggen' : 'Kassa', h ? { a: 'till' } : null);
    if (open && (!h || h.k === 'change')) COINS.forEach((v, i) => { const [x, z] = this.coinPos(i); add(`c${v}`, [D.till.x - x, COUNTER + 0.05, D.till.z - 0.4 + z], [v >= 500 ? 0.145 : 0.19, 0.12, v >= 500 ? 0.18 : 0.16], `${v >= 500 ? 'Biljet' : 'Munt'} van ${euro(v)}`, { a: 'coin', v }, { alt: h?.coins?.includes(v) ? { a: 'coinBack', v } : null }); });
    // klanten aan het loket
    if (p.hatch) for (let i = 0; i < 3; i++) {
      const c = this.customerAt(i); if (!c || now < c.arrive - 0.4) continue; let text;
      if (c.st === 'order') text = h?.k === 'dish' || h?.k === 'drink' ? `${h.k === 'dish' ? 'Gerecht' : name(h.id)} geven` : `${c.who.name} wil: ${c.order.dish.name}${c.order.dish.without ? ` zonder ${country.ingredients[c.order.dish.without].article}` : ''}${c.order.drink ? ` + ${name(c.order.drink)}` : ''}`;
      else if (c.st === 'pay') text = c.cash.length ? `${euro(sum(c.cash))} aannemen` : 'Stop het geld in de kassa';
      else text = h?.k === 'change' ? `${euro(sum(h.coins))} wisselgeld geven` : 'Klant wacht op wisselgeld';
      add(`k${i}`, [SLOT_X[i], 1.7, 2.02], [0.9, 1.15, 1.1], text, c.st === 'order' && !h ? null : { a: 'serve', slot: i });
    }
    return out;
  }
}
const SPOILED = MATERIALS.matte.clone(); SPOILED.color.set('#6f8a3a');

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
