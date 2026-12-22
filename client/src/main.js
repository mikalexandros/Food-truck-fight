import './ui/base.css';
import './ui/start.css';
import './ui/hud.css';
import './ui/panels.css';
import { View } from './core/renderer.js';
import { AudioEngine } from './core/audio.js';
import './core/sounds.js';
import { Sky } from './world/sky.js';
import { Festival } from './world/festival.js';
import { Controller } from './player/controller.js';
import { startScreen } from './ui/start.js';
import { musicButton } from './ui/music.js';
import { Play } from './play.js';

const params = new URLSearchParams(location.search);

async function boot() {
  await Promise.all(['400', '600', '700'].map((w) => document.fonts.load(`${w} 16px "Inter Variable"`))).catch(() => {});
  const canvas = document.getElementById('view'), ui = document.getElementById('ui');
  const view = new View(canvas, params.get('q') ?? 'auto');
  const sky = new Sky(view), festival = new Festival(view, sky, sessionStorage.getItem('ttt.country') ?? 'streetfood'), audio = new AudioEngine();
  const me = new Controller(view.camera, canvas);
  me.collide = (p) => festival.collide(p);
  // Browsers staan geluid pas toe na een klik of toets, ook na een herlaadbeurt.
  for (const n of ['pointerdown', 'keydown']) document.addEventListener(n, () => audio.start());
  if (import.meta.env.DEV) window.__ttt = { view, festival, me, audio, sky };
  let play = null;
  const enter = (session) => { start.root.remove(); play = new Play({ view, festival, me, audio, ui }, session); if (import.meta.env.DEV) window.__ttt.play = play; };
  const start = startScreen({ code: params.get('kamer'), audio, enter });
  ui.append(start.root, musicButton(audio));
  if (import.meta.env.DEV && params.has('solo')) { const { LocalSession } = await import('./net/local.js'); enter(new LocalSession(params.get('solo') || 'red')); }
  let last = performance.now(), time = 0;
  view.renderer.setAnimationLoop((now) => {
    const dt = Math.min((now - last) / 1000, 0.25); last = now; time += dt;
    play?.session.update?.(dt); me.update(dt); play?.update(dt, time); festival.update(dt, time, me.pos); sky.update(dt, time);
    audio.listener = { x: me.pos.x, z: me.pos.z, yaw: me.yaw };
    view.render(dt);
  });
}
boot();
