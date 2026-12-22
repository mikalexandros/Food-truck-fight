import * as C from '../config.js';
import { refuse } from './refuse.js';
import { tasteScore, flavourOf, isBase, needsBake, sameSet, drinkAppeal, mixWorth, cocktailOf } from './recipes.js';
import { bakeState, bakeQuality } from './kitchen.js';
import { makeReview } from './reviews.js';
import { choosePayment, sum } from './pay.js';
import { SLOT_X, SLOT_Z, QUEUE_SPOTS, MENU_SPOT, BOARD, toWorld, onPath, pathTime } from '../layout.js';

const GATE = [0, 24], SPEED = 1.9;
/** Soorten bezoekers: kieskeurig (extra smaakeis), geduld en budget. */
export const KINDS = {
  gewoon: { name: 'Festivalganger', weight: 4, picky: 0, patience: 1, budget: 1 },
  fijnproever: { name: 'Fijnproever', weight: 2, picky: 0.08, patience: 1.1, budget: 1.2 },
  haast: { name: 'Heeft haast', weight: 2, picky: -0.02, patience: 0.78, budget: 1.1 },
  zuinig: { name: 'Let op de prijs', weight: 2, picky: 0, patience: 1.05, budget: 0.86 },
  gezellig: { name: 'Gezelligheidsdier', weight: 2, picky: -0.03, patience: 1.25, budget: 1 },
};
const KIND_LIST = Object.entries(KINDS).flatMap(([k, d]) => Array(d.weight).fill(k));
const SAY = { dicht: 'Is er iets open?', duur: 'Veel te duur!', smaak: 'Niks voor mij…', druk: 'Wat een rij!', leeg: 'Niks te krijgen', wachten: 'Dit duurt te lang!', wisselgeld: 'Afzetter!' };
const WANT = { hartig: 'Ik zoek iets hartigers', pittig: 'Mag wel pittiger!', fris: 'Ik zoek iets frissers', romig: 'Ik zoek iets romigers', zoet: 'Ik heb trek in iets zoeters' };
const DELIGHT = ['Mmm, dat wil ik!', 'Dat ruikt heerlijk!', 'Precies waar ik trek in heb!'];

/**
 * Klanten lopen het plein op, lezen de menuborden en sluiten alleen aan als ze iets echt lekker vinden.
 * Daarna bestellen, betalen, opeten en een cijfer geven op de recensiezuil.
 * Toestanden: look → read → queue → order → pay → change → eat → rate → leave.
 */
export class Customers {
  constructor(game) { this.g = game; this.list = []; this.nextId = 1; this.spawnAt = Infinity; }
  get empty() { return !this.list.length; }

  open() { this.list = []; this.spawnAt = this.g.now + 1.5; }
  /** Einde van de dag: wie nog een cijfer wilde geven doet dat alsnog. */
  close() { for (const c of this.list) this.post(c); this.list = []; this.spawnAt = Infinity; }

  /** Wat clients mogen zien; persoonlijke smaak en oordeel blijven geheim. */
  view(c) { const { person, plan, seen, review, served, taste, drinkQ, ...v } = c; return v; }

  tick() {
    const g = this.g, w = g.country.weather[g.day.weather];
    if (g.now >= this.spawnAt) {
      if (g.now < g.meta.ends - C.LAST_CALL) this.spawn();
      this.spawnAt = g.now + g.rng.range(3.8, 7) / w.crowd;
    }
    for (const c of [...this.list]) {
      if (c.st === 'queue' && !g.players[c.side].hatch) { this.leave(c, 'dicht'); continue; }
      if (g.now < c.until) continue;
      if (c.st === 'look') this.choose(c);
      else if (c.st === 'read') this.judged(c);
      else if (c.st === 'eat') this.toBoard(c);
      else if (c.st === 'rate') { this.post(c); this.walkOff(c); }
      else if (c.st === 'leave') this.list.splice(this.list.indexOf(c), 1);
      else this.timeout(c);
    }
    for (const side of C.SIDES) this.advance(side);
  }

  person() {
    const { rng, region, country, day } = this.g, w = country.weather[day.weather], kind = rng.pick(KIND_LIST), K = KINDS[kind];
    const prefs = {};
    for (const f in country.flavours) prefs[f] = Math.max(0, (region.prefs[f] ?? 0) + (w.shift[f] ?? 0) + rng.range(-0.6, 0.6));
    return { kind, prefs, loves: region.loves, hates: rng() < 0.75 ? region.hates : [], budget: rng.range(0.9, 1.15) * K.budget, patience: K.patience * w.patience, need: rng.range(0.63, 0.79) + K.picky, thirst: rng() < w.chance };
  }

  say(c, text) { c.say = text; c.sayAt = this.g.now; }

  spawn() {
    const { now, rng, country } = this.g, person = this.person();
    const stop = [rng.range(-1.6, 1.6), rng.range(3.5, 8)], path = [[rng.range(-1.4, 1.4), GATE[1]], [rng.range(-1.2, 1.2), 17], stop];
    this.list.push({ id: this.nextId++, st: 'look', who: { name: rng.pick(country.names), kind: person.kind }, side: null, face: null, slot: null, path, t0: now, speed: SPEED, until: now + pathTime(path, SPEED) + rng.range(0.6, 1.4), wait: 0, order: null, cash: null, paid: 0, given: 0, mood: null, say: null, sayAt: 0, meal: null, wrong: 0, seen: {}, person });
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
    const line = this.list.filter((x) => x.side === side).length;
    if (line >= SLOT_X.length + C.QUEUE_MAX) return { why: 'druk' };
    // Een goede naam op de recensiezuil haalt twijfelaars over, een slechte jaagt ze weg.
    const need = person.need - Math.max(-0.12, Math.min(0.08, 0.035 * (p.grade - 7)));
    let best = { why: 'leeg' }, reason = null, near = null;
    for (const r of p.recipes) {
      if (r.soldOut) continue;
      const taste = tasteScore(c, r.ings, person), worth = (380 + 700 * taste) * person.budget;
      if (!near || taste > near.taste) near = { taste, ings: r.ings };
      if (taste < need) { reason ??= 'smaak'; continue; }
      if (r.price > worth) { reason = 'duur'; continue; }
      const u = taste - 0.65 * (r.price / worth) - 0.09 * line + 0.05 * (p.grade - 7);
      if (best.u == null || u > best.u) best = { u, r, side, taste };
    }
    return best.u == null ? { why: reason ?? 'leeg', near } : best;
  }

  /** Wat er mis is met het gerecht dat het dichtst in de buurt kwam. */
  complaint(person, near) {
    const c = this.g.country, hated = near?.ings.find((i) => person.hates.includes(i));
    if (hated) return `Ik lust geen ${c.ingredients[hated].article}`;
    if (!near) return SAY.smaak;
    const f = flavourOf(c, near.ings), max = (o) => Math.max(...Object.values(o)) || 1, a = max(f), b = max(person.prefs);
    const miss = Object.keys(f).map((k) => [k, person.prefs[k] / b - f[k] / a]).sort((x, y) => y[1] - x[1])[0];
    return miss[1] > 0.25 ? WANT[miss[0]] ?? SAY.smaak : SAY.smaak;
  }

  /** Kies welk menubord eerst gelezen wordt: meestal de truck met het beste cijfer. */
  choose(c) {
    const g = this.g, open = C.SIDES.filter((s) => g.players[s].hatch && !c.seen[s]);
    if (!open.length) return this.conclude(c);
    const pull = (s) => g.players[s].grade + g.rng.range(-1.6, 1.6);
    const side = open.length > 1 && pull('blue') > pull('red') ? 'blue' : open[0];
    c.st = 'read'; c.face = side;
    c.until = g.now + this.go(c, [toWorld(side, MENU_SPOT[0] + g.rng.range(-0.5, 0.5), MENU_SPOT[1] + g.rng.range(-0.4, 0.6))]) + g.rng.range(1.2, 2.2);
  }

  judged(c) {
    const j = (c.seen[c.face] = this.judge(c.person, c.face));
    if (j.u != null && j.u >= 0.44) return this.join(c, j);              // liefde op het eerste gezicht
    if (C.SIDES.some((s) => this.g.players[s].hatch && !c.seen[s])) {
      this.say(c, j.u != null ? 'Hmm, even verder kijken…' : j.why === 'smaak' ? this.complaint(c.person, j.near) : SAY[j.why]);
      return this.choose(c);
    }
    this.conclude(c);
  }

  /** Alles gezien: ga voor het beste gerecht, of loop door als niets lekker genoeg is. */
  conclude(c) {
    const g = this.g, sides = Object.keys(c.seen), now = sides.map((s) => this.judge(c.person, s)), good = now.filter((x) => x.u != null).sort((a, b) => b.u - a.u);
    if (good.length) return this.join(c, good[0]);
    now.forEach((x, i) => { if (x.why !== 'dicht') g.players[sides[i]].stats.lost++; });
    const last = now.find((x) => x.why === 'smaak') ?? now.find((x) => x.why !== 'dicht');
    this.leave(c, last?.why ?? 'dicht', false);
    if (last?.why === 'smaak') this.say(c, this.complaint(c.person, last.near));
  }

  join(c, { r, side, taste }) {
    const g = this.g, { person } = c;
    const drink = person.thirst ? this.pickDrink(person, side) : null;
    // Soms een speciale wens: één ingrediënt weglaten, liefst iets wat deze persoon niet lust.
    let ings = [...r.ings], without = null;
    if (ings.length >= 4) {
      const extra = ings.filter((i) => !isBase(g.country, i) && !g.country.ingredients[i].main), hated = extra.find((i) => person.hates.includes(i));
      without = hated ?? (extra.length && g.rng() < 0.16 ? g.rng.pick(extra) : null);
      if (without) ings = ings.filter((i) => i !== without);
    }
    c.taste = taste;
    c.plan = { dish: { id: r.id, name: r.name, ings, without, price: r.price }, drink, total: r.price + (drink ? drink.price : 0), got: { dish: false, drink: !drink } };
    c.side = side; c.st = 'queue'; c.wait = 90 * person.patience; c.until = g.now + c.wait; c.pos = -1;
    this.say(c, g.rng.pick(DELIGHT));
    this.advance(side);
  }

  /** Kan dit eigen drankrecept nu gemaakt worden (voorraad, of nog genoeg glazen in de blender/shaker)? */
  canMix(side, r) {
    const p = this.g.players[side], x = this.g.kitchens[side].mixers[r.m];
    if (r.ings.every((i) => p.stock[i] > 0)) return true;
    const promised = this.list.filter((c) => c.side === side && c.plan?.drink?.mix === r.id && !c.plan.got.drink).length;
    return !!x && sameSet(x.ings, r.ings) && x.n > promised;
  }

  /** Drankje dat deze persoon het liefst wil: kant-en-klaar of van de eigen kaart. Geeft `null` als niets past. */
  pickDrink(person, side) {
    const g = this.g, c = g.country, p = g.players[side], options = [];
    // Blikjes die al beloofd zijn tellen niet mee, anders wacht iemand op iets dat op is.
    const promised = (id) => this.list.filter((x) => x.side === side && x.plan?.drink?.id === id && !x.plan.got.drink).length;
    for (const [id, d] of Object.entries(c.drinks)) {
      const price = p.drinkPrices[id];
      if (p.stock[id] > promised(id) && price <= 420 * person.budget) options.push([{ id, name: d.name, price }, drinkAppeal(d.taste, person.prefs) - price / 60]);
    }
    for (const r of p.drinks) {
      if (r.soldOut || r.price > mixWorth(c, r.ings, r.m) * person.budget || !this.canMix(side, r)) continue;
      // Vers gemaakt is aantrekkelijker en mag meer kosten, zeker als het een bekend drankje is.
      const u = 1.25 * drinkAppeal(flavourOf(c, r.ings), person.prefs) + (cocktailOf(c, r.ings, r.m) ? 5 : 3) - r.price / 110;
      options.push([{ mix: r.id, name: r.name, price: r.price, ings: [...r.ings], m: r.m }, u]);
    }
    return options.sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  }

  /** Schuif de rij door naar vrije loketplekken. */
  advance(side) {
    const g = this.g, mine = this.list.filter((c) => c.side === side);
    for (const c of mine.filter((x) => x.st === 'queue')) {
      const free = SLOT_X.findIndex((_, i) => !mine.some((x) => x.slot === i));
      if (free < 0) break;
      c.slot = free; c.st = 'order';
      const time = this.go(c, [toWorld(side, SLOT_X[free], SLOT_Z)]);
      c.order = c.plan; c.arrive = g.now + time;
      c.wait = (105 + (c.plan.drink ? (c.plan.drink.mix ? 22 : 6) : 0) + (needsBake(g.country, c.plan.dish.ings) ? 14 : 0)) * c.person.patience; c.until = c.arrive + c.wait;
      g.emit('order', { side, id: c.id, name: c.plan.dish.name });
    }
    mine.filter((x) => x.st === 'queue').forEach((c, i) => { if (c.pos !== i && QUEUE_SPOTS[i]) { c.pos = i; this.go(c, [toWorld(side, ...QUEUE_SPOTS[i])]); } });
  }

  /** Loskoppelen van de truck: loket vrij, geld weg. */
  detach(c, mood) {
    if (c.cash && c.st === 'pay') { // de klant pakt zijn geld weer mee
      const k = this.g.kitchens[c.side]; if (k.held?.k === 'cash' && k.held.cust === c.id) k.held = null;
    }
    c.mood = mood; c.slot = null; c.cash = null; c.order = null; c.side = null; c.face = null;
  }
  walkOff(c, speed = 1.6) {
    const g = this.g, x = onPath(c.path, c.t0, c.speed, g.now).x, s = Math.sign(x) || 1;
    const out = g.rng() < 0.5 ? [[s * g.rng.range(0.4, 1.4), 17], [g.rng.range(-1, 1), GATE[1] + 1]] : [[s * g.rng.range(1.5, 2.4), -7], [g.rng.range(-4, 4), -13.2]];
    c.st = 'leave'; c.face = null; c.until = g.now + this.go(c, out, speed);
  }
  leave(c, mood) { this.detach(c, mood); this.walkOff(c); if (SAY[mood]) this.say(c, SAY[mood]); }

  /** Boze klant: geen eten, wel een vernietigend cijfer op de zuil. */
  storm(c, why) {
    const g = this.g, side = c.side; g.players[side].stats.angry++;
    c.review = { side, name: c.who.name, dish: null, ...makeReview(g.rng, { failed: why }) };
    this.detach(c, why); this.say(c, SAY[why]); g.emit('angry', { side, id: c.id, why }); this.toBoard(c, 2.4);
  }
  /** Loop naar de recensiezuil, aan de kant waar je vandaan komt. */
  toBoard(c, speed = SPEED) {
    const g = this.g, s = Math.sign(onPath(c.path, c.t0, c.speed, g.now).x) || 1;
    c.st = 'rate'; c.meal = null; c.face = 'board';
    c.until = g.now + this.go(c, [[BOARD.x + s * g.rng.range(1.55, 1.95), BOARD.z + g.rng.range(-0.8, 0.8)]], speed) + 2;
  }
  post(c) { const r = c.review; if (!r) return; c.review = null; this.g.addReview(r.side, r); this.say(c, `Ik geef een ${r.grade}!`); }

  timeout(c) {
    this.g.players[c.side].stats.lost++;
    if (c.st === 'queue') return this.leave(c, 'wachten');
    this.storm(c, c.st === 'change' ? 'wisselgeld' : 'wachten');
  }

  at(side, slot) {
    const c = Number.isInteger(slot) ? this.list.find((x) => x.side === side && x.slot === slot) : null;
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

  /** Betaald en tevreden: opeten op het plein en daarna een cijfer geven. */
  done(c, extra = 0) {
    const g = this.g, side = c.side, p = g.players[side];
    p.stats.served++; p.stats.overpaid += extra;
    g.emit('happy', { side, id: c.id, extra });
    if (!this.list.some((x) => x !== c && x.side === side && x.st === 'change')) g.kitchens[side].till = null;
    c.review = { side, name: c.who.name, dish: c.order.dish.name, ...makeReview(g.rng, { taste: c.taste, ...c.served, drink: c.drinkQ, short: c.short, wrong: c.wrong, kind: c.who.kind }) };
    this.detach(c, 'blij'); c.st = 'eat'; this.say(c, '♥');
    const s = side === 'red' ? -1 : 1;
    c.until = g.now + this.go(c, [[s * g.rng.range(2.8, 4), g.rng.range(-0.4, 5)]], 1.6) + g.rng.range(3, 5);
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
      if (c.short) return cs.storm(c, 'wisselgeld');
      c.short = true; c.mood = 'tekort'; cs.say(c, 'Ik krijg nog geld terug!'); c.until = Math.min(c.until, g.now + 25);
      g.emit('short', { side, id: c.id, missing: due - c.given });
      return;
    }
    if (!h) refuse('Maak de bestelling klaar');
    if (h.k === 'drink') {
      if (o.got.drink) refuse(o.drink ? 'Die heeft al drinken' : 'Deze klant wil geen drinken');
      const right = o.drink.mix != null ? Array.isArray(h.ings) && h.m === o.drink.m && sameSet(h.ings, o.drink.ings) : h.id === o.drink.id;
      if (!right) refuse(`De klant wil ${o.drink.name}`);
      o.got.drink = true; if (h.ings) c.drinkQ = h.q ?? 1;
    } else if (h.k === 'dish') {
      if (o.got.dish) refuse('Die heeft al eten');
      const right = sameSet(h.ings, o.dish.ings), bake = needsBake(g.country, h.ings) ? bakeState(h) : 'done';
      if (h.spoiled || !right || bake !== 'done') {
        const say = h.spoiled ? 'Bah!' : !right ? 'Dit bestelde ik niet' : bake === 'raw' ? 'Die is nog rauw!' : 'Die is verbrand!';
        c.until -= 8; c.wrong++; cs.say(c, say); g.emit('reject', { side, id: c.id, spoiled: h.spoiled, raw: right && bake === 'raw', burnt: right && bake === 'burnt' });
        refuse(h.spoiled ? 'Bah, bedorven! Gooi dit gerecht weg' : !right ? 'Dit is niet wat de klant bestelde' : bake === 'raw' ? 'Die is nog rauw! Zet hem eerst in de oven' : 'Die is verbrand! Gooi dit gerecht weg');
      }
      const q = h.baked != null ? Math.round((h.q ?? 1) * bakeQuality(h) * 100) / 100 : h.q;
      o.got.dish = true; c.meal = { ings: h.ings, pack: h.pack ?? null, ...(h.baked != null ? { baked: h.baked } : {}) };
      c.served = { dish: { q, pack: h.pack, t: h.t }, now: g.now, patience: Math.max(0, Math.min(1, (c.until - g.now) / c.wait)) };
    } else refuse('Dat wil de klant niet');
    k.held = null; g.emit('serve', { side, id: c.id });
    if (o.got.dish && o.got.drink) { c.st = 'pay'; c.cash = choosePayment(o.total, g.rng); c.wait = 60; c.until = g.now + 60; g.emit('cash', { side, id: c.id }); }
    else c.until += 10;
  },
};
