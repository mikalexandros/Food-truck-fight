import * as THREE from 'three';
import { FONT } from './decor.js';
import { BOARD } from '@shared/layout.js';

const TEAM = { red: ['#b3382c', 'Rood'], blue: ['#2f5fa8', 'Blauw'] }, INK = '#1b1c1f', PAPER = '#efede8', MUTED = '#6b6e75', LINE = '#e2e0da';
const gradeColor = (n) => (n >= 8 ? '#2e7d4f' : n >= 6 ? '#b7791f' : '#b83a2e');
export const comma = (n) => n.toFixed(1).replace('.', ',');
const W = 1024, H = 1100;

/** Recensiezuil midden op het plein: een strak informatiebord met twee kanten, zodat beide trucks de cijfers zien. */
export class ReviewBoard {
  /** @param {import('../core/kit.js').Kit} k bouwdoos van het vaste decor; de kast wordt daarin meegebouwd */
  constructor(theme, k) {
    const g = (this.root = new THREE.Group()); g.position.set(BOARD.x, 0, BOARD.z);
    k.at(BOARD.x, 0, BOARD.z, () => {
      // betonnen voet, donker geanodiseerde kast, smalle luifel met ledlijn
      k.box('#a9a6a0', 0.62, 0.16, 2.5, 0, 0.08, 0, { r: 0.03, mat: 'stone' });
      k.box('#232427', 0.2, 1.02, 2.32, 0, 0.66, 0, { r: 0.02, mat: 'paint' });
      k.box('#232427', 0.12, 2.36, 2.2, 0, 2.28, 0, { r: 0.015, mat: 'paint' });
      for (const s of [-1, 1]) k.box('#2e2f33', 0.2, 2.46, 0.07, 0, 2.3, s * 1.125, { r: 0.015, mat: 'paint' });
      k.box(theme.accent, 0.205, 0.05, 2.32, 0, 1.085, 0, { r: 0.008 });
      k.box('#2e2f33', 0.5, 0.06, 2.5, 0, 3.52, 0, { r: 0.015, mat: 'paint' });
      for (const s of [-1, 1]) k.box('#fff2d8', 0.02, 0.012, 2.1, s * 0.2, 3.486, 0, { r: 0, glow: 2.2 });
    });
    this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H;
    this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 16;
    // Het scherm geeft zelf licht, zodat het ook bij regen en in de schaduw leesbaar blijft.
    const mat = new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.55, emissive: 0xffffff, emissiveMap: this.tex, emissiveIntensity: 0.14 });
    for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.08, 2.234), mat); m.position.set(s * 0.0625, 2.28, 0); m.rotation.y = s * Math.PI / 2; g.add(m); }
    this.sync({ reviews: [], p: {} });
  }

  sync(store) {
    const key = JSON.stringify([store.reviews, store.p.red?.grade, store.p.blue?.grade, store.p.red?.name, store.p.blue?.name]); if (key === this.key) return; this.key = key;
    const c = this.canvas.getContext('2d'), font = (px, w = 600) => { c.font = FONT(px, w); };
    c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillStyle = PAPER; c.fillRect(0, 0, W, H);
    // kop
    c.fillStyle = INK; c.fillRect(0, 0, W, 132); c.fillStyle = PAPER; font(74, 700); c.fillText('Recensies', 44, 70);
    c.textAlign = 'right'; c.fillStyle = 'rgba(247,246,243,.62)'; font(36, 500); c.fillText('cijfer per truck', W - 44, 74); c.textAlign = 'left';
    // twee scorekaarten
    ['red', 'blue'].forEach((s, i) => {
      const x = 36 + i * 484, y = 158, w = 468, h = 236, p = store.p[s];
      c.fillStyle = '#fff'; c.beginPath(); c.roundRect(x, y, w, h, 14); c.fill(); c.strokeStyle = LINE; c.lineWidth = 2; c.stroke();
      c.fillStyle = TEAM[s][0]; c.beginPath(); c.roundRect(x, y, 16, h, [14, 0, 0, 14]); c.fill();
      c.fillStyle = TEAM[s][0]; font(40, 700); c.fillText(`Truck ${TEAM[s][1]}`, x + 44, y + 56, 220);
      c.fillStyle = MUTED; font(34, 500); c.fillText(p?.name ?? 'nog niet open', x + 44, y + 172, 200);
      c.textAlign = 'right'; c.fillStyle = INK; font(158, 700); c.fillText(comma(p?.grade ?? 7), x + w - 28, y + h / 2 + 10); c.textAlign = 'left';
    });
    const list = store.reviews ?? [];
    if (!list.length) { c.fillStyle = MUTED; c.textAlign = 'center'; font(52, 600); c.fillText('Nog geen cijfers binnen', W / 2, 700); font(40, 400); c.fillText('De eerste bezoekers zijn onderweg.', W / 2, 772); c.textAlign = 'left'; }
    list.slice(0, 5).forEach((r, i) => {
      const y = 420 + i * 134, h = 122;
      c.fillStyle = '#fff'; c.beginPath(); c.roundRect(36, y, W - 72, h, 12); c.fill(); c.strokeStyle = LINE; c.lineWidth = 2; c.stroke();
      c.fillStyle = TEAM[r.side]?.[0] ?? MUTED; c.beginPath(); c.roundRect(36, y, 14, h, [12, 0, 0, 12]); c.fill();
      c.fillStyle = gradeColor(r.grade); c.beginPath(); c.roundRect(72, y + 19, 96, 84, 12); c.fill();
      c.fillStyle = '#fff'; c.textAlign = 'center'; font(62, 700); c.fillText(String(r.grade), 120, y + 64); c.textAlign = 'left';
      c.fillStyle = INK; font(41, 600); c.fillText(r.dish ? `${r.name} · ${r.dish}` : r.name, 196, y + 39, W - 250);
      c.fillStyle = '#4a4d54'; font(37, 500); c.fillText(r.text, 196, y + 87, W - 250);
    });
    this.tex.needsUpdate = true;
  }
}
