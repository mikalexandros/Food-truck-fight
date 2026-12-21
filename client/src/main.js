import './ui/base.css';
import './ui/start.css';
import { View } from './core/renderer.js';
import { AudioEngine } from './core/audio.js';
import { Sky } from './world/sky.js';
import { Festival } from './world/festival.js';
import { Controller } from './player/controller.js';
import { h } from './ui/dom.js';

const params = new URLSearchParams(location.search);

async function boot() {
  await Promise.all([document.fonts.load('40px "Lilita One"'), document.fonts.load('700 20px "Nunito Variable"')]);
  const canvas = document.getElementById('view'), ui = document.getElementById('ui');
  const view = new View(canvas, params.get('q') ?? 'auto');
  const sky = new Sky(view), festival = new Festival(view, sky), audio = new AudioEngine();
  const me = new Controller(view.camera, canvas);
  me.collide = (p) => festival.collide(p);
  me.onStep = () => audio.play('step');
  const cross = h('div.crosshair', { hidden: true });
  const start = h('section.start', h('h1.logo', h('span.red', 'Truck'), h('span.vs', 'tegen'), h('span.blue', 'Truck')),
    h('p.lead', 'De zon zakt, de band speelt en het plein loopt vol. Loop rond op het festival.'),
    h('div', h('button.btn', { onclick: () => { audio.start(); me.lock(); } }, 'Het plein op')),
    h('div.keys', h('span', h('kbd', 'W A S D'), 'lopen'), h('span', h('kbd', 'Muis'), 'kijken'), h('span', h('kbd', 'Shift'), 'rennen')));
  ui.append(cross, start);
  me.onLockChange = (on) => { me.enabled = on; start.hidden = on; start.style.display = on ? 'none' : ''; cross.hidden = !on; };
  let last = performance.now(), time = 0;
  view.renderer.setAnimationLoop((now) => {
    const dt = Math.min((now - last) / 1000, 0.25); last = now; time += dt;
    me.update(dt); festival.update(dt, time, me.pos); sky.update(dt, time);
    audio.listener = { x: me.pos.x, z: me.pos.z, yaw: me.yaw };
    view.render(dt);
  });
  if (import.meta.env.DEV) window.__ttt = { view, festival, me, audio, sky };
}
boot();
