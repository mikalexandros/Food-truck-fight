import './ui/base.css';
import './ui/start.css';
import './ui/hud.css';
import { View } from './core/renderer.js';
import { AudioEngine } from './core/audio.js';
import './core/sounds.js';
import { Sky } from './world/sky.js';
import { Festival } from './world/festival.js';
import { Controller } from './player/controller.js';
import { h } from './ui/dom.js';
import { Play } from './play.js';
import { LocalSession } from './net/local.js';

const params = new URLSearchParams(location.search);

async function boot() {
  await Promise.all([document.fonts.load('40px "Lilita One"'), document.fonts.load('700 20px "Nunito Variable"')]);
  const canvas = document.getElementById('view'), ui = document.getElementById('ui');
  const view = new View(canvas, params.get('q') ?? 'auto');
  const sky = new Sky(view), festival = new Festival(view, sky), audio = new AudioEngine();
  const me = new Controller(view.camera, canvas);
  me.collide = (p) => festival.collide(p);
  let play = null;
  const begin = () => { audio.start(); start.remove(); const session = new LocalSession(params.get('kant') ?? 'red'); play = new Play({ view, festival, me, audio, ui }, session); if (import.meta.env.DEV) window.__ttt.play = play; };
  const start = h('section.start', h('h1.logo', h('span.red', 'Truck'), h('span.vs', 'tegen'), h('span.blue', 'Truck')),
    h('p.lead', 'Kook, reken af en verdien meer dan de truck aan de overkant.'), h('div', h('button.btn', { onclick: begin }, 'Naar je truck')));
  ui.append(start);
  let last = performance.now(), time = 0;
  view.renderer.setAnimationLoop((now) => {
    const dt = Math.min((now - last) / 1000, 0.25); last = now; time += dt;
    play?.session.update?.(dt); me.update(dt); play?.update(dt, time); festival.update(dt, time, me.pos); sky.update(dt, time);
    audio.listener = { x: me.pos.x, z: me.pos.z, yaw: me.yaw };
    view.render(dt);
  });
  if (import.meta.env.DEV) window.__ttt = { view, festival, me, audio, sky };
}
boot();
