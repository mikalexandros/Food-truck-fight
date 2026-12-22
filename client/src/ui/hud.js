import * as THREE from 'three';
import { h } from './dom.js';
import { ICON } from './icons.js';
import { euro, DAYS, PHASES, SIDES, PACKS } from '@shared/config.js';
import { sum } from '@shared/game/pay.js';
import { stars, dishQuality, isCold } from '@shared/game/quality.js';
import { comma } from '../world/reviewboard.js';
import { freshLeft } from '@shared/game/kitchen.js';
import { KINDS } from '@shared/game/customers.js';
import { onPath } from '@shared/layout.js';

/** Alles wat tijdens het spelen in beeld staat. Leest de spelstand, wijzigt niets. */
export class Hud {
  constructor(root, session, country, icons) {
    Object.assign(this, { session, country, icons });
    const side = (s) => { const e = { who: h('div.who'), money: h('div.money'), pt: h('div.pt', { title: 'Gewonnen festivals' }), stars: h('span.stars', { title: 'Gemiddeld cijfer van klanten' }) }; e.root = h(`div.score.${s}`, h('div', h('div.line', e.who, e.stars), e.money), h('span.ok', { html: ICON.check }), e.pt); return e; };
    this.score = { red: side('red'), blue: side('blue') };
    this.pName = h('div.n'); this.pLabel = h('div.l'); this.pTime = h('div.t'); this.pBox = h('div.phase', this.pLabel, this.pName, this.pTime);
    this.promptText = h('span'); this.barFill = h('i'); this.barMark = h('b'); this.barZone = h('u'); this.bar = h('div.bar', this.barZone, this.barFill, this.barMark); this.prompt = h('div.prompt', { hidden: true }, this.promptText, this.bar);
    this.tickets = h('div.tickets'); this.held = h('div.held', { hidden: true }); this.tip = h('div.tip', { hidden: true }); this.cross = h('div.crosshair', { hidden: true }); this.bubbles = h('div'); this.reviews = h('div.reviews', { 'aria-live': 'polite' }); this.toasts = h('div', { 'aria-live': 'polite' });
    this.root = h('div', h('div.hud-top', this.score.red.root, this.pBox, this.score.blue.root), this.tickets, this.held, this.tip, this.cross, this.prompt, this.bubbles, this.reviews, this.toasts);
    root.append(this.root); this.map = new Map(); this.v = new THREE.Vector3();
  }

  toast(text, kind = '') { this.toasts.replaceChildren(h(`div.toast${kind ? `.${kind}` : ''}`, text)); }

  /** Nieuw cijfer voor jouw truck, rechtsboven in beeld. */
  review(e) {
    const el = h(`div.review${e.grade >= 8 ? '.top' : e.grade < 6 ? '.low' : ''}`, h('b', e.grade), h('div', h('strong', e.name), h('span', e.text), e.tip ? h('em', `+${euro(e.tip)} fooi`) : null));
    this.reviews.prepend(el); while (this.reviews.children.length > 3) this.reviews.lastChild.remove(); setTimeout(() => el.remove(), 7000);
  }

  refresh() {
    const { store, side } = this.session, m = store.meta;
    for (const s of SIDES) { const p = store.p[s], e = this.score[s]; if (!p) continue; e.who.textContent = `${p.name || '…'}${s === side ? ' (jij)' : ''}`; e.stars.innerHTML = ICON.star; e.stars.append(comma(p.grade)); e.money.textContent = p.money == null ? '€ geheim' : euro(p.money); e.money.classList.toggle('secret', p.money == null); e.pt.textContent = p.points; e.root.classList.toggle('ready', p.ready); }
    this.pLabel.textContent = m.day ? `Dag ${m.day} van ${DAYS}` : 'Truck tegen Truck'; this.pName.textContent = PHASES[m.phase].name;
    this.#tickets(); this.#held();
  }

  #tickets() {
    const { store, side } = this.session, c = this.country, mine = [...store.c.values()].filter((x) => x.side === side && x.st !== 'leave');
    const list = mine.filter((x) => x.order).sort((a, b) => a.slot - b.slot); this.pats = [];
    const key = JSON.stringify([list, mine.length, store.meta.phase]); if (key === this.tKey) return; this.tKey = key;
    this.tickets.replaceChildren(...list.map((x) => {
      const o = x.order, fill = h('i'); this.pats.push([fill, x]);
      let body;
      if (x.st === 'order') body = h('div.ings', o.dish.ings.map((i) => h('img', { class: o.got.dish ? 'done' : '', src: this.icons[i], alt: c.ingredients[i].name })), o.drink && [h('span.plus', '+'), h('img', { class: o.got.drink ? 'done' : '', src: this.icons[o.drink], alt: c.drinks[o.drink].name })]);
      else if (x.st === 'pay') body = h('table', h('tr', h('td', 'Totaal'), h('td', euro(o.total))), h('tr', h('td', x.cash.length ? 'Ligt klaar' : 'Naar de kassa'), h('td', x.cash.length ? euro(sum(x.cash)) : '')));
      else body = h('table', h('tr', h('td', 'Totaal'), h('td', euro(o.total))), h('tr', h('td', 'Betaald'), h('td', euro(x.paid))), x.given ? h('tr', h('td', 'Al terug'), h('td', euro(x.given))) : null);
      return h(`div.ticket.${x.st}${x.short ? '.short' : ''}`, h('h3', h('span', x.slot + 1), x.st === 'change' ? (x.short ? 'Te weinig terug!' : 'Wisselgeld geven') : x.st === 'pay' ? 'Betalen' : o.dish.name), h('div.who', `${x.who.name} · ${KINDS[x.who.kind].name}`), x.st === 'order' && o.dish.without && h('div.wish', `Zonder ${c.ingredients[o.dish.without].article}!`), body, h('div.pat', fill));
    }), ...(mine.length > list.length ? [h('div.queue', `${mine.length - list.length} in de rij`)] : []));
  }

  #held() {
    const { store, side } = this.session, k = store.k[side], x = k?.held; this.held.hidden = !x; if (!x) return;
    const c = this.country, n = (id) => (c.ingredients[id] ?? c.drinks[id] ?? PACKS[id]).name; let src = this.icons[x.ing ?? x.id], t, sub;
    if (x.k === 'unit') { const d = c.ingredients[x.ing]; t = n(x.ing); sub = x.cut || d.prep === 'none' ? 'Kan in het bakje' : d.prep === 'cut' ? 'Eerst snijden' : x.cook[0] + x.cook[1] ? 'Van de grill' : 'Eerst grillen'; }
    else if (x.k === 'portion') { t = `Portie ${n(x.ing).toLowerCase()}`; sub = 'Leg op een gerecht'; }
    else if (x.k === 'batch') { t = `Bedorven ${n(x.ing).toLowerCase()}`; sub = 'Weggooien'; }
    else if (x.k === 'dish') { src = this.icons.dish(x.ings, x.pack); const same = (q) => q.ings.length === x.ings.length && q.ings.every((i) => x.ings.includes(i)), wish = [...store.c.values()].find((q) => q.side === side && q.order?.dish.without && same(q.order.dish))?.order.dish;
      const r = store.p[side].recipes.find(same) ?? (wish && { name: `${wish.name} zonder ${c.ingredients[wish.without].article}` }); t = x.spoiled ? 'Bedorven gerecht' : r ? r.name : 'Onbekend gerecht'; sub = x.spoiled ? 'Weggooien' : isCold(x, this.session.now()) ? 'Koud geworden' : `${'★'.repeat(stars(dishQuality(x, this.session.now())))} ${x.pack ? PACKS[x.pack].short.toLowerCase() : 'zonder bakje'}`; }
    else if (x.k === 'pack') { t = n(x.id); sub = 'Zet op een onderlegger'; }
    else if (x.k === 'drink') { t = n(x.id); sub = 'Geef aan de klant'; }
    else { src = null; t = euro(sum(x.coins)); sub = x.k === 'cash' ? 'Stop in de kassa' : 'Wisselgeld in je hand'; }
    this.heldItem = x; this.held.replaceChildren(...[src && h('img', { src, alt: '' }), h('div', t, h('small', sub))].filter(Boolean));
  }

  showPrompt(t) {
    this.prompt.hidden = !t; this.cross.classList.toggle('hot', !!t?.msg || !!t?.panel); if (!t) return;
    this.promptText.textContent = t.text; this.bar.style.display = t.bar ? '' : 'none';
    this.bar.classList.toggle('timing', !!t.bar?.zone); this.barZone.style.display = t.bar?.zone ? '' : 'none'; if (t.bar?.zone) { const [a, b] = t.bar.zone; this.barZone.style.left = `${a * 100}%`; this.barZone.style.width = `${(b - a) * 100}%`; t.bar.mark = t.bar.pin; }
    if (t.bar) { this.barFill.style.width = `${t.bar.v * 100}%`; this.barFill.style.background = t.bar.color; this.barMark.style.display = t.bar.mark ? '' : 'none'; if (t.bar.mark) this.barMark.style.left = `${t.bar.mark * 100}%`; }
  }

  frame(now, camera) {
    const m = this.session.store.meta, left = Math.max(0, m.ends - now);
    this.pTime.textContent = m.ends ? `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}` : ''; this.pBox.classList.toggle('late', !!m.ends && left < 15);
    for (const [el, c] of this.pats ?? []) { const v = Math.max(0, Math.min(1, (c.until - Math.max(now, c.arrive ?? 0)) / c.wait)); el.style.width = `${v * 100}%`; el.style.background = v > 0.5 ? 'var(--good)' : v > 0.25 ? 'var(--gold)' : 'var(--rose)'; }
    // tekstballonnen boven klanten
    const seen = new Set();
    for (const c of this.session.store.c.values()) {
      if (!c.say || now - c.sayAt > (c.mood === 'tekort' ? 25 : 3.8)) continue;
      const p = onPath(c.path, c.t0, c.speed, now); this.v.set(p.x, 2.25, p.z); const dist = this.v.distanceTo(camera.position); this.v.project(camera);
      if (this.v.z > 1 || Math.abs(this.v.x) > 1.1 || dist > 26) continue;
      let el = this.map.get(c.id); const key = c.say;
      if (!el || el.key !== key) { el?.remove(); el = c.say === '♥' ? h('div.bubble.good', { html: ICON.heart }) : h(`div.bubble${c.mood && c.mood !== 'blij' ? '.bad' : '.good'}`, c.say); el.key = key; this.map.set(c.id, el); this.bubbles.append(el); }
      seen.add(c.id); el.style.transform = `translate(${((this.v.x + 1) / 2) * innerWidth}px, ${((1 - this.v.y) / 2) * innerHeight}px) translate(-50%, -100%) scale(${Math.max(0.6, Math.min(1.1, 7 / dist))})`;
    }
    for (const [id, el] of this.map) if (!seen.has(id)) { el.remove(); this.map.delete(id); }
  }
}
export { freshLeft };
