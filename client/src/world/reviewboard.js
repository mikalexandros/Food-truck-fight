import * as THREE from 'three';
import { model } from '../core/kit.js';
import { BOARD } from '@shared/layout.js';

const TEAM = { red: ['#d8432f', 'El Rojo'], blue: ['#2f6fd0', 'La Azul'] }, INK = '#2b1730', CREAM = '#fff3dc';
const gradeColor = (n) => (n >= 8 ? '#2f8f4a' : n >= 6 ? '#e0962a' : '#c0392b');
export const comma = (n) => n.toFixed(1).replace('.', ',');

/** Recensiezuil midden op het plein: beide trucks zien vanuit hun raam de cijfers binnenkomen. */
export class ReviewBoard {
  constructor(theme) {
    const g = (this.root = new THREE.Group()); g.position.set(BOARD.x, 0, BOARD.z);
    g.add(model((k) => {
      k.cyl('#e9c79a', 1.15, 1.25, 0.14, 0, 0.07, 0, { n: 24 }); k.cyl('#c9552f', 0.98, 1.05, 0.12, 0, 0.19, 0, { n: 24 });
      for (const s of [-1, 1]) {
        k.cyl('#7d4a30', 0.075, 0.09, 3.7, 0, 1.95, s * 1.12, { n: 10 }); k.sphere('#f5a623', 0.13, 0, 3.86, s * 1.12, { mat: 'gloss' });
        for (let i = 0; i < 5; i++) k.cyl(theme.flags[i], 0.1, 0.1, 0.1, 0, 0.5 + i * 0.1, s * 1.12, { n: 10 });
        // plankje met pennen, bloempot
        k.box('#a9683f', 0.34, 0.05, 1.7, s * 0.3, 1.02, 0); for (let i = 0; i < 4; i++) k.cyl(theme.flags[i], 0.014, 0.014, 0.15, s * 0.36, 1.09, -0.62 + i * 0.05, { n: 6, rot: [0.2 * i, 0, 0.3] });
        k.cyl('#c9552f', 0.2, 0.15, 0.3, s * 0.62, 0.4, 1.0, { n: 12 }); for (let i = 0; i < 11; i++) k.rock(i % 3 ? theme.flags[i % 6] : '#3f8f4a', 0.1, s * 0.62 + Math.cos(i * 2.4) * 0.15, 0.62 + (i % 3) * 0.09, 1.0 + Math.sin(i * 2.4) * 0.15);
      }
      k.box('#8a5535', 0.12, 2.36, 2.2, 0, 2.28, 0, { r: 0.03 });
      // pannendakje met lampjes
      for (const s of [-1, 1]) { k.at(s * 0.3, 3.62, 0, [0, 0, -s * 0.5], () => { k.box('#c9552f', 0.74, 0.07, 2.7, 0, 0, 0); for (let i = 0; i < 12; i++) k.cyl(i % 2 ? '#d86a3c' : '#c9552f', 0.09, 0.09, 0.74, 0, 0.04, -1.24 + i * 0.225, { rot: [0, 0, Math.PI / 2], n: 8 }); }); for (let i = 0; i < 9; i++) k.sphere('#ffcf7d', 0.045, s * 0.6, 3.4, -1.2 + i * 0.3, { glow: 2.5, n: 7, n2: 5 }); }
      k.cyl('#a9452a', 0.09, 0.09, 2.75, 0, 3.82, 0, { rot: [Math.PI / 2, 0, 0], n: 10 });
    }));
    this.canvas = document.createElement('canvas'); this.canvas.width = 1024; this.canvas.height = 1100;
    this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    const mat = new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.8, emissive: 0xffffff, emissiveMap: this.tex, emissiveIntensity: 0.22 });
    for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.08, 2.234), mat); m.position.set(s * 0.066, 2.28, 0); m.rotation.y = s * Math.PI / 2; g.add(m); }
  }

  sync(store) {
    const key = JSON.stringify([store.reviews, store.p.red?.grade, store.p.blue?.grade, store.p.red?.name, store.p.blue?.name]); if (key === this.key) return; this.key = key;
    const c = this.canvas.getContext('2d'), title = (px) => { c.font = `${px}px "Lilita One"`; };
    c.fillStyle = CREAM; c.fillRect(0, 0, 1024, 1100); c.fillStyle = INK; c.fillRect(0, 0, 1024, 130); c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillStyle = '#ffd27a'; title(84); c.fillText('★ Recensies ★', 512, 70);
    ['red', 'blue'].forEach((s, i) => {
      const x = 30 + i * 492, p = store.p[s]; c.fillStyle = TEAM[s][0]; c.beginPath(); c.roundRect(x, 154, 472, 232, 34); c.fill(); c.fillStyle = CREAM; title(48); c.fillText(TEAM[s][1], x + 236, 196, 430); title(142); c.fillText(comma(p?.grade ?? 7), x + 236, 300);
    });
    c.textAlign = 'left'; const list = store.reviews ?? [];
    if (!list.length) { c.fillStyle = 'rgba(43,23,48,.6)'; c.textAlign = 'center'; title(50); c.fillText('Nog geen cijfers', 512, 660); c.fillText('Wie krijgt de eerste 10?', 512, 730); }
    list.slice(0, 5).forEach((r, i) => {
      const y = 412 + i * 135; c.fillStyle = i % 2 ? '#ffe9c4' : '#fbdfb0'; c.beginPath(); c.roundRect(30, y, 964, 122, 26); c.fill(); c.fillStyle = TEAM[r.side][0]; c.beginPath(); c.roundRect(30, y, 22, 122, [26, 0, 0, 26]); c.fill();
      c.fillStyle = gradeColor(r.grade); c.beginPath(); c.arc(122, y + 61, 48, 0, 7); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; title(62); c.fillText(String(r.grade), 122, y + 64); c.textAlign = 'left';
      c.fillStyle = INK; title(42); c.fillText(r.dish ? `${r.name} over ${r.dish}` : r.name, 194, y + 38, 780); c.font = '700 37px "Nunito Variable"'; c.fillText(r.text, 194, y + 87, 780);
    });
    this.tex.needsUpdate = true;
  }
}
