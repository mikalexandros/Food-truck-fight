import * as C from '../config.js';
import { refuse } from './refuse.js';
import { tasteScore } from './recipes.js';
import { choosePayment, sum } from './pay.js';
import { SLOT_X, SLOT_Z, QUEUE_SPOTS, toWorld, onPath, pathTime } from '../layout.js';

const GATE = [0, 24], SPEED = 1.75;

/**
 * Klanten lopen het plein op, vergelijken beide trucks, sluiten aan, bestellen, betalen en vertrekken.
 * Toestanden: look → queue → order → pay → change → leave.
 */
export class Customers {
  constructor(game) { this.g = game; this.list = []; this.nextId = 1; this.spawnAt = Infinity; }
  get empty() { return !this.list.length; }

  open() { this.list = []; this.spawnAt = this.g.now + 4; }
  close() { this.list = []; this.spawnAt = Infinity; }

  /** Wat clients mogen zien; persoonlijke smaak blijft geheim. */
  view(c) { const { person, plan, ...v } = c; return v; }

  tick() {
    const g = this.g, w = g.country.weather[g.day.weather];
    if (g.now >= this.spawnAt) {
      if (g.now < g.meta.ends - C.LAST_CALL) this.spawn();
      this.spawnAt = g.now + g.rng.range(3.6, 7) / w.crowd;
    }
    for (const c of [...this.list]) {
      if (c.st === 'look' && g.now >= c.until) this.decide(c);
      else if (c.st === 'leave' && g.now >= c.until) this.list.splice(this.list.indexOf(c), 1);
      else if (c.st === 'queue' && !g.players[c.side].hatch) this.leave(c, 'dicht');
      else if (['queue', 'order', 'pay', 'change'].includes(c.st) && g.now >= c.until) this.timeout(c);
    }
    for (const side of C.SIDES) this.advance(side);
  }

  person() {
    const { rng, region, country, day } = this.g, shift = country.weather[day.weather].shift;
    const prefs = {};
    for (const f in country.flavours) prefs[f] = Math.max(0, (region.prefs[f] ?? 0) + (shift[f] ?? 0) + rng.range(-0.6, 0.6));
    return { prefs, loves: region.loves, hates: rng() < 0.75 ? region.hates : [], budget: rng.range(0.85, 1.2), thirst: rng() < country.weather[day.weather].chance };
  }

  spawn() {
    const { now, rng } = this.g;
    const stop = [rng.range(-1.6, 1.6), rng.range(3.5, 8)], path = [[rng.range(-1.4, 1.4), GATE[1]], [rng.range(-1.2, 1.2), 17], stop];
    this.list.push({ id: this.nextId++, st: 'look', side: null, slot: null, path, t0: now, speed: SPEED, until: now + pathTime(path, SPEED) + rng.range(1, 2.2), wait: 0, order: null, cash: null, paid: 0, given: 0, mood: null, person: this.person() });
  }

  /** Rechte lijn vanaf de huidige plek. */
  go(c, points, speed = SPEED) {
    const p = onPath(c.path, c.t0, c.speed, this.g.now);
    c.path = [[p.x, p.z], ...points]; c.t0 = this.g.now; c.speed = speed;
    return pathTime(c.path, speed);
  }

  /** Beste gerecht van een truck voor deze persoon, of de reden om door te lopen. */
  judge(person, side) {
    const g = this.g, p = g.players[side], c = g.country;
    if (!p.hatch) return { why: 'dicht' };
    const line = this.list.filter((x) => x.side === side && x.st !== 'leave').length;
    if (line >= SLOT_X.length + C.QUEUE_MAX) return { why: 'druk' };
    let best = { why: 'leeg' }, reason = null;
    for (const r of p.recipes) {
      if (r.soldOut) continue;
      const taste = tasteScore(c, r.ings, person), worth = (380 + 700 * taste) * person.budget;
      if (taste < 0.45) { reason ??= 'smaak'; continue; }
      if (r.price > worth) { reason = 'duur'; continue; }
      const u = taste - 0.65 * (r.price / worth) - 0.07 * line + 0.07 * (p.rep - 3);
      if (best.u == null || u > best.u) best = { u, r, side };
    }
    return best.u == null ? { why: reason ?? 'leeg' } : best;
  }

  decide(c) {
    const g = this.g, seen = C.SIDES.map((s) => this.judge(c.person, s)), good = seen.filter((x) => x.u != null).sort((a, b) => b.u - a.u);
    if (!good.length) {
      seen.forEach((x, i) => { if (x.why !== 'dicht') g.players[C.SIDES[i]].stats.lost++; });
      const why = ['duur', 'smaak', 'druk', 'leeg', 'dicht'].find((w) => seen.some((x) => x.why === w));
      return this.leave(c, why, false);
    }
    const { r, side } = good[0], p = g.players[side], d = g.country.drinks;
    let drink = null;
    if (c.person.thirst) {
      const options = Object.keys(d).filter((id) => p.stock[id] > 0 && p.drinkPrices[id] <= 420 * c.person.budget)
        .map((id) => [id, Object.entries(d[id].taste).reduce((s, [f, v]) => s + v * (c.person.prefs[f] ?? 0), 0) - p.drinkPrices[id] / 60]);
      drink = options.sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    }
    c.plan = { dish: { id: r.id, name: r.name, ings: [...r.ings], price: r.price }, drink, total: r.price + (drink ? p.drinkPrices[drink] : 0), got: { dish: false, drink: !drink } };
    c.side = side; c.st = 'queue'; c.wait = 90 * g.country.weather[g.day.weather].patience; c.until = g.now + c.wait; c.pos = -1;
    this.advance(side);
  }

  /** Schuif de rij door naar vrije loketplekken. */
  advance(side) {
    const g = this.g, mine = this.list.filter((c) => c.side === side && c.st !== 'leave');
    for (const c of mine.filter((x) => x.st === 'queue')) {
      const free = SLOT_X.findIndex((_, i) => !mine.some((x) => x.slot === i));
      if (free < 0) break;
      c.slot = free; c.st = 'order';
      const time = this.go(c, [toWorld(side, SLOT_X[free], SLOT_Z)]);
      c.order = c.plan; c.arrive = g.now + time;
      c.wait = (88 + (c.plan.drink ? 6 : 0)) * g.country.weather[g.day.weather].patience; c.until = c.arrive + c.wait;
      g.emit('order', { side, id: c.id, name: c.plan.dish.name });
    }
    mine.filter((x) => x.st === 'queue').forEach((c, i) => { if (c.pos !== i && QUEUE_SPOTS[i]) { c.pos = i; this.go(c, [toWorld(side, ...QUEUE_SPOTS[i])]); } });
  }

  rep(side, d) { const p = this.g.players[side]; p.rep = Math.round(Math.max(1, Math.min(5, p.rep + d)) * 100) / 100; }

  leave(c, mood, angry = false) {
    const g = this.g, out = g.rng() < 0.5 ? [[g.rng.range(-1.2, 1.2), 17], [g.rng.range(-1, 1), GATE[1] + 1]] : [[g.rng.range(-1.6, 1.6), -7], [g.rng.range(-4, 4), -13.2]];
    if (c.cash && c.st === 'pay') { // de klant pakt zijn geld weer mee
      const k = g.kitchens[c.side]; if (k.held?.k === 'cash' && k.held.cust === c.id) k.held = null;
    }
    c.st = 'leave'; c.mood = mood; c.slot = null; c.cash = null; c.order = null;
    c.until = g.now + this.go(c, out, angry ? 2.2 : 1.6);
    if (angry) { g.players[c.side].stats.angry++; this.rep(c.side, -0.35); g.emit('angry', { side: c.side, id: c.id, why: mood }); }
  }

  timeout(c) {
    if (c.st === 'queue') { this.g.players[c.side].stats.lost++; this.leave(c, 'wachten'); this.rep(c.side, -0.08); return; }
    this.g.players[c.side].stats.lost++;
    this.leave(c, c.st === 'change' ? 'wisselgeld' : 'wachten', true);
  }

  at(side, slot) {
    const c = Number.isInteger(slot) ? this.list.find((x) => x.side === side && x.slot === slot && x.st !== 'leave') : null;
    if (!c) refuse('Hier staat geen klant');
    if (this.g.now < c.arrive - 0.4) refuse('De klant is er bijna');
    return c;
  }

  deposit(side, k, held) {
    const g = this.g, c = this.list.find((x) => x.id === held.cust && x.st === 'pay');
    k.held = null;
    if (!c) return;
    const p = g.players[side], amount = sum(held.coins), due = amount - c.order.total;
    p.money += amount; p.stats.revenue += amount;
    c.paid = amount; c.cash = null;
    k.till = { total: c.order.total, paid: amount, slot: c.slot };
    g.emit('till', { side });
    if (due === 0) this.done(c); else { c.st = 'change'; c.wait = 45; c.until = g.now + c.wait; }
  }

  done(c, extra = 0) {
    const g = this.g, p = g.players[c.side];
    p.stats.served++; p.stats.overpaid += extra;
    this.rep(c.side, 0.09);
    g.emit('happy', { side: c.side, id: c.id, extra });
    if (!this.list.some((x) => x !== c && x.side === c.side && x.st === 'change')) g.kitchens[c.side].till = null;
    this.leave(c, 'blij');
  }
}

export const CUSTOMER_ACTIONS = {
  /** Loket: geef eten, drinken of wisselgeld, of pak het geld dat klaarligt. */
  serve(g, side, { slot }) {
    if (g.meta.phase !== 'sell') refuse('Er zijn nog geen klanten');
    const k = g.kitchens[side], cs = g.customers, c = cs.at(side, slot), h = k.held, o = c.order;
    if (c.st === 'pay') {
      if (!c.cash?.length) refuse('Stop het geld in de kassa');
      if (h) refuse('Maak eerst je handen vrij');
      k.held = { k: 'cash', cust: c.id, coins: c.cash }; c.cash = []; c.until = g.now + c.wait; g.emit('coin', { side });
      return;
    }
    if (c.st === 'change') {
      if (h?.k !== 'change') refuse('Pak wisselgeld uit de kassa');
      const p = g.players[side], amount = sum(h.coins), due = c.paid - o.total;
      if (amount > p.money) refuse('Zoveel geld heb je niet');
      p.money -= amount; p.stats.revenue -= amount; c.given += amount; k.held = null; g.emit('coin', { side });
      if (c.given >= due) return cs.done(c, c.given - due);
      if (c.short) return cs.leave(c, 'wisselgeld', true);
      c.short = true; c.mood = 'tekort'; cs.rep(side, -0.12); c.until = Math.min(c.until, g.now + 25);
      g.emit('short', { side, id: c.id, missing: due - c.given });
      return;
    }
    if (!h) refuse('Maak de bestelling klaar');
    if (h.k === 'drink') {
      if (o.got.drink) refuse(o.drink ? 'Die heeft al drinken' : 'Deze klant wil geen drinken');
      if (h.id !== o.drink) refuse(`De klant wil ${g.country.drinks[o.drink].name}`);
      o.got.drink = true;
    } else if (h.k === 'dish') {
      if (o.got.dish) refuse('Die heeft al eten');
      const right = h.ings.length === o.dish.ings.length && o.dish.ings.every((i) => h.ings.includes(i));
      if (h.spoiled || !right) {
        c.until -= 8; cs.rep(side, -0.05); g.emit('reject', { side, id: c.id, spoiled: h.spoiled });
        refuse(h.spoiled ? 'Bah, bedorven! Gooi dit gerecht weg' : 'Dit is niet wat de klant bestelde');
      }
      o.got.dish = true;
    } else refuse('Dat wil de klant niet');
    k.held = null; g.emit('serve', { side, id: c.id });
    if (o.got.dish && o.got.drink) { c.st = 'pay'; c.cash = choosePayment(o.total, g.rng); c.wait = 60; c.until = g.now + 60; g.emit('cash', { side, id: c.id }); }
    else c.until += 10;
  },
};
