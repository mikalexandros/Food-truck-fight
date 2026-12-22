import * as THREE from 'three';
import { h } from './dom.js';
import { ICON, pic, starRow } from './icons.js';
import { euro, DAYS, PHASES, SIDES, PACKS, MIXERS } from '@shared/config.js';
import { sum } from '@shared/game/pay.js';
import { stars, dishQuality, isCold } from '@shared/game/quality.js';
import { freshLeft, doneness, bakeState } from '@shared/game/kitchen.js';
import { sameSet, needsBake, formOf, defaultDrinkName } from '@shared/game/recipes.js';

const comma = (n) => n.toFixed(1).replace('.', ',');
import { KINDS } from '@shared/game/customers.js';
import { onPath } from '@shared/layout.js';

const VERB = { grill: ['grillen', 'Gegrild'], boil: ['koken', 'Gekookt'], fry: ['frituren', 'Gefrituurd'] };

/** Alles wat tijdens het spelen in beeld staat. Leest de spelstand, wijzigt niets. */
export class Hud {
  constructor(root, session, country, icons) {
    Object.assign(this, { session, country, icons });
    const side = (s) => { const e = { who: h('div.who'), money: h('div.money'), pt: h('span.pt', { title: 'Gewonnen festivals' }), grade: h('span.grade', { title: 'Gemiddeld cijfer van klanten' }), ok: h('span.ok', { title: 'Is klaar', html: ICON.check }) }; e.root = h(`div.score.${s}`, h('i'), h('div.grow', h('div.line', e.who, e.ok), h('div.line.sub', e.money, e.grade, e.pt))); return e; };
    this.score = { red: side('red'), blue: side('blue') };
    this.pName = h('div.n'); this.pLabel = h('div.l'); this.pTime = h('div.t', { role: 'timer' }); this.pBox = h('div.phase', h('div', this.pLabel, this.pName), this.pTime);
    this.promptText = h('span'); this.barFill = h('i'); this.barMark = h('b'); this.barZone = h('u'); this.bar = h('div.bar', this.barZone, this.barFill, this.barMark); this.prompt = h('div.prompt', { hidden: true }, this.promptText, this.bar);
    this.tickets = h('div.tickets', { 'aria-label': 'Bestellingen' }); this.held = h('div.held', { hidden: true }); this.tip = h('div.tip', { hidden: true }); this.cross = h('div.crosshair', { hidden: true }); this.bubbles = h('div.bubbles'); this.reviews = h('div.reviews', { 'aria-live': 'polite' }); this.toasts = h('div.toasts', { 'aria-live': 'polite' });
    this.root = h('div.hud', h('div.hud-top', this.score.red.root, this.pBox, this.score.blue.root), this.bubbles, this.tickets, this.held, this.tip, this.cross, this.prompt, this.reviews, this.toasts);
    root.append(this.root); this.map = new Map(); this.v = new THREE.Vector3();
  }

  /** Korte melding bovenin. `text` mag tekst of een lijst met tekst en elementen zijn. */
  toast(text, kind = '', secs = 3.4) { const el = h(`div.toast${kind ? `.${kind}` : ''}`, h('i'), h('span', text)); this.toasts.replaceChildren(el); clearTimeout(this.toastT); this.toastT = setTimeout(() => el.remove(), secs * 1000); }
  /** Vaste regel onderin: tekst of [toets, uitleg]-paren. */
  setTip(parts) { this.tip.hidden = !parts; this.tip.replaceChildren(...(parts ?? []).map((x) => (Array.isArray(x) ? h('span', h('kbd', x[0]), x[1]) : h('span', x)))); }

  /** Nieuw cijfer voor jouw truck, rechtsboven in beeld. */
  review(e) {
    const el = h(`div.review${e.grade >= 8 ? '.top' : e.grade < 6 ? '.low' : ''}`, h('b', e.grade), h('div', h('strong', e.name), h('span', e.text), e.tip ? h('em', `+${euro(e.tip)} fooi`) : null));
    this.reviews.prepend(el); while (this.reviews.children.length > 3) this.reviews.lastChild.remove(); setTimeout(() => el.remove(), 7000);
  }

  refresh() {
    const { store, side } = this.session, m = store.meta;
    for (const s of SIDES) { const p = store.p[s], e = this.score[s]; if (!p) continue; e.who.textContent = `${p.name || '…'}${s === side ? ' (jij)' : ''}`; e.grade.innerHTML = ICON.star; e.grade.append(comma(p.grade)); e.money.textContent = p.money == null ? 'saldo geheim' : euro(p.money); e.money.classList.toggle('secret', p.money == null); e.pt.textContent = `${p.points} ${p.points === 1 ? 'punt' : 'punten'}`; e.root.classList.toggle('ready', !!p.ready); }
    this.pLabel.textContent = m.day ? `Dag ${m.day} van ${DAYS}` : 'Truck tegen Truck'; this.pName.textContent = PHASES[m.phase].name; this.pBox.dataset.phase = m.phase;
    this.#tickets(); this.#held();
  }

  #drinkIcon(d) { try { return d.id ? this.icons[d.id] : this.icons.drink(d.ings, d.m); } catch { return null; } }
  #dishIcon(ings, pack) { try { return this.icons.dish(ings, pack); } catch { return null; } }

  #tickets() {
    const { store, side } = this.session, c = this.country, mine = [...store.c.values()].filter((x) => x.side === side && x.st !== 'leave');
    const list = mine.filter((x) => x.order).sort((a, b) => a.slot - b.slot); this.pats = [];
    const key = JSON.stringify([list, mine.length, store.meta.phase]); if (key === this.tKey) return; this.tKey = key;
    const ing = (i, done, sm) => h(`span.ing${done ? '.done' : ''}${sm ? '.sm' : ''}`, { title: c.ingredients[i].name }, pic(this.icons[i], c.ingredients[i].name));
    const money = (rows) => h('table', rows.filter(Boolean).map(([a, b, cls]) => h(`tr${cls ? `.${cls}` : ''}`, h('td', a), h('td', b))));
    this.tickets.replaceChildren(...list.map((x) => {
      const o = x.order, fill = h('i'), dk = o.drink; this.pats.push([fill, x]);
      let body;
      if (x.st === 'order') body = [h(`div.line${o.got.dish ? '.got' : ''}`, h('div.ings', o.dish.ings.map((i) => ing(i, o.got.dish))), o.got.dish && h('span.tick', { html: ICON.check })),
        o.dish.without && h('div.wish', `Zonder ${c.ingredients[o.dish.without].article}`),
        dk && h(`div.drink${o.got.drink ? '.got' : ''}`, h('div.dn', pic(this.#drinkIcon(dk)), h('b', dk.name), dk.ings && h('span.how', { html: ICON[dk.m] }, MIXERS[dk.m]), o.got.drink && h('span.tick', { html: ICON.check })), dk.ings && h('div.ings', dk.ings.map((i) => ing(i, o.got.drink, true))))];
      else if (x.st === 'pay') body = money([['Totaal', euro(o.total), 'tot'], [x.cash.length ? 'Ligt klaar' : 'Naar de kassa', x.cash.length ? euro(sum(x.cash)) : '']]);
      else body = money([['Totaal', euro(o.total), 'tot'], ['Betaald', euro(x.paid)], ['Wisselgeld', euro(Math.max(0, x.paid - o.total)), 'due'], x.given ? ['Al terug', euro(x.given)] : null]);
      const title = x.st === 'change' ? (x.short ? 'Te weinig terug' : 'Wisselgeld geven') : x.st === 'pay' ? 'Afrekenen' : o.dish.name;
      return h(`article.ticket.${x.st}${x.short ? '.short' : ''}`, h('header', h('span.no', x.slot + 1), h('h3', title), x.st === 'order' && h('span.amt', euro(o.total))), h('div.who', `${x.who.name} · ${KINDS[x.who.kind].name}`), body, h('div.pat', fill));
    }), ...(mine.length > list.length ? [h('div.queue', `${mine.length - list.length} in de rij`)] : []));
  }

  #held() {
    const { store, side } = this.session, k = store.k[side], x = k?.held; this.held.hidden = !x; if (!x) return;
    const c = this.country, n = (id) => (c.ingredients[id] ?? c.drinks[id] ?? PACKS[id])?.name ?? id, now = this.session.now(); let src = this.icons[x.ing ?? x.id], t, sub, tone = '';
    if (x.k === 'unit') {
      const d = c.ingredients[x.ing], st = d.done ? doneness(d, x.cook ?? [0, 0]) : null, v = VERB[d.prep]; t = n(x.ing);
      if (d.food === false) sub = 'Voor de blender of shaker';
      else if (d.prep === 'none') sub = 'Kan in een vakje';
      else if (d.prep === 'cut') sub = x.cut ? 'Gesneden: kan in een vakje' : d.drink ? 'Snijden, of heel in de blender of shaker' : 'Eerst snijden';
      else if (st === 'burnt') { sub = 'Verbrand: weggooien'; tone = 'bad'; }
      else sub = st === 'done' ? `${v[1]}: kan in een vakje` : (x.cook?.[0] ?? 0) + (x.cook?.[1] ?? 0) > 0 ? 'Nog niet gaar' : `Eerst ${v[0]}`;
    }
    else if (x.k === 'portion') { t = `Portie ${n(x.ing).toLowerCase()}`; sub = 'Leg op een gerecht'; }
    else if (x.k === 'batch') { t = `Bedorven ${n(x.ing).toLowerCase()}`; sub = 'Weggooien'; tone = 'bad'; }
    else if (x.k === 'dish') {
      src = this.#dishIcon(x.ings, x.pack); const wish = [...store.c.values()].find((q) => q.side === side && q.order?.dish.without && sameSet(q.order.dish.ings, x.ings))?.order.dish;
      const r = store.p[side].recipes.find((q) => sameSet(q.ings, x.ings)) ?? (wish && { name: `${wish.name} zonder ${c.ingredients[wish.without].article}` }), bake = needsBake(c, x.ings) ? bakeState(x, now) : null;
      t = x.spoiled ? 'Bedorven gerecht' : r ? r.name : `${formOf(c, x.ings)} in de maak`; tone = x.spoiled || bake === 'burnt' ? 'bad' : '';
      sub = x.spoiled ? 'Weggooien' : bake === 'burnt' ? 'Verbrand: weggooien' : bake === 'raw' ? (x.baked ? 'Nog niet gaar: terug in de oven' : 'Moet nog in de oven') : isCold(x, now) ? 'Koud geworden' : [starRow(stars(dishQuality(x, now))), ` ${bake ? 'gebakken · ' : ''}${x.pack ? PACKS[x.pack].short.toLowerCase() : 'zonder bakje'}`];
    }
    else if (x.k === 'pack') { t = n(x.id); sub = 'Zet op een onderlegger'; }
    else if (x.k === 'drink' && x.ings) { src = this.#drinkIcon(x); t = store.p[side].drinks.find((q) => q.m === x.m && sameSet(q.ings, x.ings))?.name ?? defaultDrinkName(c, x.ings, x.m); sub = `Vers uit de ${MIXERS[x.m]} · geef aan de klant`; }
    else if (x.k === 'drink') { t = n(x.id); sub = 'Geef aan de klant'; }
    else { src = null; t = euro(sum(x.coins)); sub = x.k === 'cash' ? 'Stop in de kassa' : 'Wisselgeld in je hand'; }
    this.heldItem = x; this.held.className = `held${tone ? ` ${tone}` : ''}`; this.held.replaceChildren(...[src && h('img', { src, alt: '' }), h('div', h('b', t), h('small', sub))].filter(Boolean));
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
    for (const [el, c] of this.pats ?? []) { const v = Math.max(0, Math.min(1, (c.until - Math.max(now, c.arrive ?? 0)) / c.wait)); el.style.width = `${v * 100}%`; el.style.background = v > 0.5 ? 'var(--good)' : v > 0.25 ? '#c58a12' : 'var(--bad)'; }
    // tekstballonnen boven klanten
    const seen = new Set();
    for (const c of this.session.store.c.values()) {
      if (!c.say || now - c.sayAt > (c.mood === 'tekort' ? 25 : 3.8)) continue;
      const p = onPath(c.path, c.t0, c.speed, now); this.v.set(p.x, 2.25, p.z); const dist = this.v.distanceTo(camera.position); this.v.project(camera);
      if (this.v.z > 1 || Math.abs(this.v.x) > 1.1 || dist > 26) continue;
      let el = this.map.get(c.id); const key = c.say;
      if (!el || el.key !== key) { el?.remove(); el = c.say === '♥' ? h('div.bubble.good.heart', { html: ICON.heart }) : h(`div.bubble${c.mood && c.mood !== 'blij' ? '.bad' : '.good'}`, c.say); el.key = key; this.map.set(c.id, el); this.bubbles.append(el); }
      seen.add(c.id); el.style.transform = `translate(${Math.max(118, Math.min(innerWidth - 118, ((this.v.x + 1) / 2) * innerWidth))}px, ${((1 - this.v.y) / 2) * innerHeight}px) translate(-50%, -100%) scale(${Math.max(0.6, Math.min(1.1, 7 / dist))})`;
    }
    for (const [id, el] of this.map) if (!seen.has(id)) { el.remove(); this.map.delete(id); }
  }
}
export { freshLeft };
