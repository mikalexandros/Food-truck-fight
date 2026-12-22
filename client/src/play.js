import * as THREE from 'three';
import { COUNTRIES } from '@shared/countries/index.js';
import { TRUCKS, FLOOR, toLocal, toWorld, onPath } from '@shared/layout.js';
import { other, euro, SPONSOR_MIN, DAYS, MIXERS } from '@shared/config.js';
import { Station, pickTarget } from './truck/station.js';
import { TEAM, DIM } from './truck/model.js';
import { Smoke } from './truck/smoke.js';
import { Hands } from './player/hands.js';
import { Hud } from './ui/hud.js';
import { stars } from '@shared/game/quality.js';
import { BOARD } from '@shared/layout.js';
import { useCountry, renderIcons, itemModel, dishModel } from './food/models.js';
import { laptopPanel, dayPanel, festivalPanel, pausePanel, lobbyPanel, noticePanel } from './ui/panels.js';
import { starRow } from './ui/icons.js';
import { randomLook, HAT } from './world/people.js';
import { turnTo } from './world/crowd.js';
import { makeRng } from './core/rng.js';

/** Alleen deze fases hebben een eigen scherm; in prep en sell sta je gewoon in je truck. */
const PANELS = { lobby: lobbyPanel, dayend: dayPanel, festend: festivalPanel };
const playing = (ph) => ph === 'prep' || ph === 'sell';
const REACH = 2.75;

/** Koppelt een sessie (spelstand) aan de 3D-wereld, de besturing en de UI. */
export class Play {
  constructor({ view, festival, me, audio, ui }, session) {
    Object.assign(this, { view, festival, me, audio, ui, session });
    this.country = COUNTRIES[session.store.meta.country]; useCountry(this.country);
    this.icons = renderIcons(this.country);
    this.stations = { red: new Station('red', view.scene, this.country), blue: new Station('blue', view.scene, this.country) };
    this.mine = this.stations[session.side]; this.smoke = new Smoke(view.scene); this.hands = new Hands(view.camera, session.side);
    this.hud = new Hud(ui, session, this.country, this.icons); this.guests = new Map();
    me.collide = (p) => { festival.collide(p); for (const s of Object.values(this.stations)) s.collide(p); };
    me.floorAt = (x, z) => Math.max(...Object.values(this.stations).map((s) => s.floorAt(x, z)));
    me.onStep = () => audio.play(me.pos.y > 0.2 ? 'stepMetal' : 'step');
    me.onLockChange = (on) => { me.enabled = on; if (on) this.closePanel(); else this.showPanel(this.want ?? this.#idle()); this.want = null; };
    me.onLockFail = () => { if (!this.panel) this.showPanel(this.#idle()); this.hud.toast('Klik nog een keer om te spelen'); };
    // tegenstander als figuur in zijn truck
    const os = other(session.side);
    this.rival = festival.people.add({ shirt: TEAM[os].main, pants: '#33426b', apron: true, hat: HAT.cap, skin: '#d29a70' });
    this.rivalItem = new THREE.Group(); view.scene.add(this.rivalItem); this.#resetRival();
    this.panel = null; this.panelEl = null; this.want = null; this.draft = {};
    this.ctx = { session, country: this.country, icons: this.icons, audio, me, draft: this.draft, sound: (n) => audio.play(n), toast: (...a) => this.hud.toast(...a), redraw: () => this.renderPanel(), close: () => this.closeLaptop(), openLaptop: () => this.openLaptop(), sponsorNote: (p) => (p.money < SPONSOR_MIN ? `Een sponsor vult dit saldo aan tot ${euro(SPONSOR_MIN)}.` : null) };
    session.on('change', (p) => this.changed(p)).on('event', (e) => this.event(e)).on('refuse', (t) => { this.ctx.onBought = this.ctx.onMenu = null; this.hud.toast(t, 'bad'); audio.play('nope'); });
    session.on('room', () => this.room());
    this.handlers = [['mousedown', (e) => this.click(e)], ['keydown', (e) => this.key(e)], ['contextmenu', (e) => e.preventDefault()]];
    for (const [n, f] of this.handlers) document.addEventListener(n, f);
    this.spawn(); this.changed(null); this.phase = null; if (this.session.store.p.red) this.phaseChanged();
  }

  /** Je begint in je truck, met je gezicht naar de laptop: daar regel je inkoop en menukaart. */
  spawn() { const s = this.session.side, [x, z] = toWorld(s, -1.75, 0.3), [lx, lz] = toWorld(s, DIM.laptop.x, DIM.laptop.z); Object.assign(this.me.pos, { x, y: FLOOR, z }); this.me.yaw = Math.atan2(x - lx, z - lz); this.me.pitch = -0.38; }
  #resetRival() { const s = other(this.session.side), [x, z] = toWorld(s, -0.4, 0.2); Object.assign(this.rival, { x, y: FLOOR, z, yaw: TRUCKS[s].yaw }); }

  /* ---------- spelstand ---------- */
  changed(patch) {
    const st = this.session.store; if (!st.p.red || !st.k.red) return;
    for (const s of Object.values(this.stations)) s.sync(st);
    this.festival.board.sync(st);
    this.hands.setHeld(st.k[this.session.side].held);
    const rh = st.k[other(this.session.side)].held, key = JSON.stringify(rh?.k === 'cash' || rh?.k === 'change' ? null : rh); if (key !== this.rivalKey) { this.rivalKey = key; this.rivalItem.clear(); if (rh && key !== 'null') this.rivalItem.add(itemModel(rh)); }
    if (st.day?.weather || st.day?.forecast) this.festival.setWeather(st.meta.phase === 'sell' ? st.day.weather : st.meta.phase === 'dayend' ? st.day.weather : 'zonnig');
    this.hud.refresh();
    if (patch && st.meta.phase !== this.phase) this.phaseChanged();
    else if (this.panelEl && this.panel !== 'pause' && patch && Object.keys(patch).some((k) => k.startsWith('p:') || k === 'day' || k === 'reviews')) this.renderPanel();
  }

  phaseChanged() {
    const st = this.session.store, m = st.meta, first = this.phase !== m.phase; this.phase = m.phase; if (!first) return;
    if (m.country !== this.country.id) { sessionStorage.setItem('ttt.country', m.country); location.reload(); return; } // nieuw land: wereld opnieuw opbouwen
    if (m.phase === 'dayend') this.festival.fireworks.start(9); if (m.phase === 'festend') this.festival.fireworks.start(40);
    if (m.phase === 'prep') { this.draft.cart = {}; this.draft.recipe = this.draft.mix = null; this.draft.tab = 'today'; }
    if (!playing(m.phase)) { this.hud.toasts.replaceChildren(); this.showPanel('phase'); this.me.unlock(); return; }
    // In prep en sell sta je meteen in je truck: alleen een korte melding, geen scherm.
    this.hud.toast(m.phase === 'prep' ? `Dag ${m.day} van ${DAYS} · bezoekers: ${st.day.region} · check je laptop` : 'De verkoop is begonnen · open je luik', '', 6);
    if (this.panel === 'laptop') return this.renderPanel();
    if (this.me.locked) return this.closePanel();
    this.showPanel('pause'); if (navigator.userActivation?.isActive) this.me.lock();
  }
  /** Wat er in beeld hoort als de muis vrij is. */
  #idle() { return PANELS[this.session.store.meta.phase] ? 'phase' : 'pause'; }

  /** Verbinding of tegenstander weg: spel staat stil met een duidelijke melding. */
  room() {
    const s = this.session, os = other(s.side), playing = s.store.meta.phase !== 'lobby'; let n = null;
    if (s.over) n = { title: 'Het spel is gestopt', sub: s.over, action: () => { location.href = location.pathname; } };
    else if (!s.connected) n = { title: 'Verbinding kwijt', sub: 'We proberen opnieuw te verbinden…' };
    else if (playing && !s.room.online[os]) n = { title: `Wachten op ${s.store.p[os].name}`, sub: `De verbinding viel weg. We houden de plek ${Math.round(s.room.hold / 60)} minuten vrij.` };
    this.notice?.remove(); this.notice = null; if (!n) return;
    this.me.unlock(); this.notice = noticePanel(n); this.notice.style.zIndex = 5; this.ui.append(this.notice);
  }

  /* ---------- panelen ---------- */
  showPanel(name) { this.panel = name; this.renderPanel(); }
  closePanel() { this.panelEl?.remove(); this.panelEl = null; this.panel = null; }
  /** Bouwt het zichtbare paneel opnieuw op en bewaart scrollstand en het veld waarin je typt. */
  renderPanel() {
    if (!this.panel) return;
    const phase = this.session.store.meta.phase, fn = this.panel === 'phase' ? PANELS[phase] : this.panel === 'laptop' && playing(phase) ? laptopPanel : pausePanel;
    const old = this.panelEl, act = document.activeElement, key = old?.contains(act) ? act.dataset?.k : null, sel = key && act.selectionStart != null ? [act.selectionStart, act.selectionEnd] : null;
    const same = old && old.dataset.name === this.panel, tops = new Map(); if (same) for (const x of old.querySelectorAll('[data-s]')) tops.set(x.dataset.s, x.scrollTop);
    const el = fn(this.ctx); el.dataset.name = this.panel; if (same) { el.style.animation = 'none'; el.firstElementChild.style.animation = 'none'; }
    if (old) old.replaceWith(el); else this.ui.append(el);
    this.panelEl = el; for (const x of el.querySelectorAll('[data-s]')) if (tops.get(x.dataset.s)) x.scrollTop = tops.get(x.dataset.s);
    if (key) { const i = el.querySelector(`[data-k="${key}"]`); i?.focus(); if (sel) try { i?.setSelectionRange(...sel); } catch { /* veld zonder selectie */ } }
    else if (!same || this.draft.focusTab) el.querySelector('[role=tab][aria-selected=true], [autofocus]')?.focus({ preventScroll: true });
    this.draft.focusTab = false;
  }
  openLaptop() { if (!playing(this.session.store.meta.phase)) return; this.audio.play('click'); if (this.me.locked) { this.want = 'laptop'; this.me.unlock(); } else this.showPanel('laptop'); }
  closeLaptop() { if (this.panel !== 'laptop') return; this.closePanel(); this.me.lock(); }

  key(e) {
    const ph = this.session.store.meta.phase;
    if (e.code === 'Escape' && this.panel === 'laptop') { e.preventDefault(); return this.closeLaptop(); }
    if (e.target.tagName === 'INPUT') return;
    if (e.code === 'Tab' && playing(ph) && (this.me.locked || this.panel === 'pause')) { e.preventDefault(); this.openLaptop(); }
    else if (e.code === 'KeyE' && !e.repeat && this.me.locked) this.use(false);
    else if (e.code === 'KeyR' && !e.repeat && this.me.locked && ph === 'prep') this.session.send({ a: 'ready' });
  }
  click(e) {
    if (this.me.locked) { e.preventDefault(); this.use(e.button === 2); }
    else if (!this.panel && !this.notice && e.target === this.view.renderer.domElement) this.me.lock(); // muis losgeraakt zonder paneel: klik pakt hem weer
  }

  use(alt) {
    const t = this.target; if (!t) return;
    if (t.panel) { this.openLaptop(); return; }
    const msg = alt ? t.alt : t.msg; if (!msg) return;
    const [wx, wz] = toWorld(this.session.side, t.c[0], t.c[2]); this.hands.play(t.anim, this.view.camera, new THREE.Vector3(wx, t.c[1], wz)); if (t.anim === 'chop') this.mine.chopT = 0.34;
    this.session.send(msg.a === 'board' ? { ...msg, at: this.session.now() } : msg);
  }

  /* ---------- gebeurtenissen: geluid en meldingen ---------- */
  event(e) {
    const mine = e.side === this.session.side, pos = e.side && !mine ? TRUCKS[e.side] : null, snd = (n) => this.audio.play(n, pos);
    const S = { pick: 'pick', put: 'put', chop: 'chop', grillOn: 'grillOn', flip: 'flip', build: 'build', trash: 'trash', coin: 'coin', till: 'till', serve: 'serve', happy: 'happy', angry: 'angry', reject: 'angry', short: 'angry', cash: 'cash', review: mine || e.grade >= 9 ? 'order' : null, fridge: e.open ? 'fridgeOpen' : 'fridgeClose', hatch: 'hatch', delivery: 'till', phase: 'phase', order: 'order',
      cookOn: 'cookOn', cooked: 'cooked', ovenOn: 'ovenOn', baked: 'baked', mixAdd: 'mixAdd', mixStart: e.m === 'shake' ? 'shake' : 'blend', pour: 'pour' };
    if (S[e.type]) snd(S[e.type]);
    if (!mine) return;
    const rated = (word, q) => this.hud.toast([q >= 0.99 ? `Perfect ${word}` : `${word[0].toUpperCase()}${word.slice(1)}`, starRow(stars(q))], q >= 0.85 ? 'good' : '');
    if (e.type === 'delivery') { this.ctx.onBought?.(); this.ctx.onBought = null; this.hud.toast(e.rush ? `Spoedbezorging van ${euro(e.total)} ligt in je koelkast` : `Bezorgd voor ${euro(e.total)} · alles ligt in je koelkast`, 'good'); this.renderPanel(); }
    if (e.type === 'menu') { this.ctx.onMenu?.(); this.ctx.onMenu = null; this.renderPanel(); }
    if (e.type === 'happy' && e.extra) this.hud.toast(`${euro(e.extra)} te veel teruggegeven`, 'bad');
    if (e.type === 'chop' && e.done) rated('gesneden', e.q);
    if (e.type === 'grilled') rated('gegrild', e.q);
    if (e.type === 'cooked') rated(e.st === 'fryer' ? 'gefrituurd' : 'gekookt', e.q);
    if (e.type === 'baked') rated('gebakken', e.q);
    if (e.type === 'mixStart') this.hud.toast(e.m === 'shake' ? 'Schudden…' : 'Blenden…');
    if (e.type === 'pour') this.hud.toast(`Ingeschonken uit de ${MIXERS[e.m] ?? 'mixer'}`);
    if (e.type === 'reject' && (e.raw || e.burnt || e.spoiled)) this.hud.toast(e.raw ? 'Geweigerd: nog niet gaar, eerst in de oven' : e.burnt ? 'Geweigerd: verbrand' : 'Geweigerd: bedorven', 'bad');
    if (e.type === 'review') this.hud.review(e);
    if (e.type === 'angry') this.hud.toast(e.why === 'wisselgeld' ? 'Boze klant: wisselgeld klopte niet' : 'Boze klant: het duurde te lang', 'bad');
    if (e.type === 'sponsor') this.hud.toast(`Je sponsor legt ${euro(e.amount)} bij`, 'good');
  }

  /* ---------- klanten ---------- */
  #guests(dt, now, t) {
    const seen = new Set();
    for (const c of this.session.store.c.values()) {
      seen.add(c.id); let g = this.guests.get(c.id);
      if (!g) { const look = randomLook(makeRng(c.id * 7919 + 13)); g = this.festival.people.add(look); if (!g) continue; g.base = look.scale; g.fresh = true; this.guests.set(c.id, g); }
      const p = onPath(c.path, c.t0, c.speed, now), dx = p.x - g.x, dz = p.z - g.z, d = Math.hypot(dx, dz);
      if (g.fresh || d > 4) { g.x = p.x; g.z = p.z; g.fresh = false; } else { const k = Math.min(1, dt * 14); g.x += dx * k; g.z += dz * k; }
      const face = p.done && c.face === 'board' ? Math.atan2(BOARD.x - g.x, BOARD.z - g.z) : p.done && c.face ? Math.atan2(TRUCKS[c.face].x - g.x, 0.0001) : p.done && c.side ? Math.atan2(TRUCKS[c.side].x - g.x, 0.0001) : p.done ? Math.sin(t * 0.5 + c.id) * 0.9 - (c.id % 2 ? 1.2 : -1.2) : p.yaw;
      if (face != null) turnTo(g, face, dt * 7);
      g.walk += ((p.done ? 0 : 1) - g.walk) * Math.min(1, dt * 8); g.phase += p.done ? 0 : dt * c.speed * 4.6;
      const late = ['queue', 'order', 'pay', 'change'].includes(c.st) && c.until - now < 14; const cross = c.mood === 'tekort' || late || ['wachten', 'wisselgeld'].includes(c.mood) ? 1 : 0;
      g.angry += (cross - g.angry) * Math.min(1, dt * 5); const eating = c.st === 'eat' && c.meal;
      g.up += ((eating ? 0.42 + (p.done ? Math.max(0, Math.sin(t * 5 + c.id)) * 0.16 : 0) : c.st === 'rate' && p.done && c.mood === 'blij' ? 0.7 : 0) - g.up) * Math.min(1, dt * 6);
      if (!!eating !== !!g.food) { if (eating) { g.food = dishModel(c.meal.ings, false, c.meal.pack, { baked: c.meal.baked }); g.food.scale.setScalar(1.5); this.view.scene.add(g.food); } else { this.view.scene.remove(g.food); g.food = null; } }
      if (g.food) { g.food.position.set(g.x + Math.sin(g.yaw) * 0.42, 1.24 + g.up * 0.25, g.z + Math.cos(g.yaw) * 0.42); g.food.rotation.y = g.yaw; }
      g.scale = g.base * Math.min(1, Math.max(0.01, c.st === 'leave' ? (c.until - now) * 1.6 : 1));
    }
    for (const [id, g] of this.guests) if (!seen.has(id)) { if (g.food) this.view.scene.remove(g.food); this.festival.people.remove(g); this.guests.delete(id); }
  }

  #rival(dt) {
    const pose = this.session.poses[other(this.session.side)], r = this.rival; if (pose) { const d = Math.hypot(pose.x - r.x, pose.z - r.z), k = Math.min(1, dt * 10); if (d > 5) { r.x = pose.x; r.z = pose.z; } r.x += (pose.x - r.x) * k; r.z += (pose.z - r.z) * k; r.y += (pose.y - r.y) * k; turnTo(r, pose.yaw + Math.PI, dt * 12); const w = Math.min(1, d * 6); r.walk += (w - r.walk) * k; r.phase += w * dt * 11; }
    const has = this.rivalItem.children.length > 0; r.up += ((has ? 0.6 : 0) - r.up) * Math.min(1, dt * 8); this.rivalItem.position.set(r.x + Math.sin(r.yaw) * 0.52, r.y + 1.3, r.z + Math.cos(r.yaw) * 0.52); this.rivalItem.rotation.y = r.yaw;
  }

  update(dt, t) {
    const now = this.session.now(), me = this.me, cam = this.view.camera, st = this.session.store;
    this.smoke.update(t); for (const s of Object.values(this.stations)) s.update(dt, now, this.smoke);
    this.#guests(dt, now, t); this.#rival(dt);
    this.target = null;
    if (me.locked && st.k.red) {
      const side = this.session.side, d = new THREE.Vector3(); cam.getWorldDirection(d);
      const [ox, oz] = toLocal(side, cam.position.x, cam.position.z), [ex, ez] = toLocal(side, cam.position.x + d.x, cam.position.z + d.z);
      if (Math.hypot(ox, oz) < 5) this.target = pickTarget(this.mine.targets(now), [ox, cam.position.y, oz], [ex - ox, d.y, ez - oz], REACH);
    }
    this.hud.showPrompt(this.target); this.hud.cross.hidden = !me.locked; this.hands.root.visible = me.locked;
    this.hands.update(dt, me.bob, me.moving, t); this.hud.frame(now, cam);
    this.#tip(st);
    for (const [s, x] of Object.entries(this.stations)) { this.audio.loop(`sizzle:${s}`, x.sizzling ?? 0, TRUCKS[s]); }
    this.audio.loop('rain', this.festival.weather === 'regen' ? 1 : 0);
    this.session.pose(me.pos, me.yaw);
  }
  #tip(st) {
    const p = st.p[this.session.side], ph = st.meta.phase; let text = null;
    if (this.me.locked && ph === 'prep') text = p.ready ? ['Je bent klaar. Wachten op je rivaal.'] : [['Tab', 'laptop'], ['R', 'klaar voor de verkoop']];
    else if (this.me.locked && ph === 'sell' && !p.hatch) text = ['Je luik is dicht. Kijk naar het luik en klik om te openen.'];
    const key = JSON.stringify(text); if (key !== this.tipText) { this.tipText = key; this.hud.setTip(text); }
  }
}
