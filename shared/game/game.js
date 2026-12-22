import { COUNTRIES, FESTIVAL_TOUR } from '../countries/index.js';
import * as C from '../config.js';
import { rng } from './random.js';
import { Refuse, refuse } from './refuse.js';
import { validIngredients, defaultName, classicOf } from './recipes.js';
import { newKitchen, KITCHEN_ACTIONS, clearKitchen } from './kitchen.js';
import { maskFor } from './privacy.js';
import { averageGrade } from './reviews.js';
import { Customers, CUSTOMER_ACTIONS } from './customers.js';

/**
 * De volledige spelstand en alle spelregels. Kent geen netwerk en geen 3D.
 * De server voert `act` en `tick` uit; clients krijgen alleen `sections()` en events te zien.
 */
export class Game {
  constructor({ seed = (Math.random() * 2 ** 31) | 0, onEvent = () => {} } = {}) {
    this.rng = rng(seed);
    this.onEvent = onEvent;
    this.now = 0;
    this.meta = { phase: 'lobby', ends: 0, length: 0, day: 0, festival: 0, country: FESTIVAL_TOUR[0], result: null };
    this.day = null;
    this.reviews = []; // nieuwste eerst, zichtbaar op de zuil
    this.players = {}; this.kitchens = {};
    for (const s of C.SIDES) {
      this.players[s] = { name: '', joined: false, ready: false, money: C.START_MONEY, startMoney: C.START_MONEY, points: 0, stock: {}, recipes: [], drinkPrices: {}, marks: [], grade: 7, hatch: false, stats: newStats(), days: [], sponsor: 0 };
      this.kitchens[s] = newKitchen();
    }
    this.customers = new Customers(this);
  }

  get country() { return COUNTRIES[this.meta.country]; }
  emit(type, data = {}) { this.onEvent({ type, ...data }); }

  join(side, name) { const p = this.players[side]; p.name = name; p.joined = true; }

  /* ---------- fases ---------- */
  setPhase(phase) {
    this.meta.phase = phase;
    this.meta.length = C.PHASES[phase].time;
    this.meta.ends = this.meta.length ? this.now + this.meta.length : 0;
    for (const s of C.SIDES) this.players[s].ready = false;
    this.emit('phase', { phase });
  }

  startFestival() {
    const m = this.meta;
    m.country = FESTIVAL_TOUR[m.festival % FESTIVAL_TOUR.length];
    m.festival++; m.day = 0; m.result = null;
    this.regions = this.rng.shuffle(this.country.regions).slice(0, C.DAYS);
    for (const s of C.SIDES) {
      const p = this.players[s];
      p.sponsor = Math.max(0, C.SPONSOR_MIN - p.money);
      p.money += p.sponsor;
      Object.assign(p, { startMoney: p.money, stock: {}, recipes: [], marks: [], grade: 7, days: [] });
      p.drinkPrices = Object.fromEntries(Object.entries(this.country.drinks).map(([id, d]) => [id, d.defaultPrice]));
      if (p.sponsor) this.emit('sponsor', { side: s, amount: p.sponsor });
    }
    this.reviews = [];
    this.startDay();
  }

  startDay() {
    const m = this.meta, c = this.country, r = this.rng;
    m.day++;
    const region = this.regions[m.day - 1], kinds = Object.keys(c.weather);
    const forecast = r.pick(kinds), sure = Math.round(r.range(65, 90) / 5) * 5;
    this.actualWeather = r() * 100 < sure ? forecast : r.pick(kinds.filter((k) => k !== forecast));
    const prices = {};
    for (const [id, x] of [...Object.entries(c.ingredients), ...Object.entries(c.drinks)]) prices[id] = Math.round((x.price * r.range(0.85, 1.2)) / 5) * 5;
    for (const [id, x] of Object.entries(C.PACKS)) prices[id] = x.price;
    this.region = region;
    this.day = { region: region.name, forecast, sure, weather: null, hints: region.hints, prefs: region.prefs, loves: region.loves.slice(0, 1), prices };
    for (const s of C.SIDES) { const p = this.players[s]; p.stats = { ...newStats(), start: p.money }; p.hatch = false; p.recipes.forEach((x) => { x.soldOut = false; }); clearKitchen(this.kitchens[s]); }
    this.setPhase('hints');
  }

  next() {
    const { phase, day } = this.meta;
    if (phase === 'lobby' || phase === 'festend') this.startFestival();
    else if (phase === 'hints') this.setPhase('shop');
    else if (phase === 'shop') this.setPhase('prep');
    else if (phase === 'prep') { this.day.weather = this.actualWeather; this.setPhase('sell'); this.customers.open(); }
    else if (phase === 'sell') this.endDay();
    else if (phase === 'dayend') { if (day < C.DAYS) this.startDay(); else this.endFestival(); }
  }

  endDay() {
    this.customers.close();
    for (const s of C.SIDES) {
      const p = this.players[s];
      p.hatch = false; p.stats.end = p.money;
      p.days.push({ ...p.stats, profit: p.money - p.stats.start });
      clearKitchen(this.kitchens[s]);
    }
    this.setPhase('dayend');
  }

  endFestival() {
    const profit = Object.fromEntries(C.SIDES.map((s) => [s, this.players[s].money - this.players[s].startMoney]));
    const winner = profit.red === profit.blue ? null : profit.red > profit.blue ? 'red' : 'blue';
    if (winner) this.players[winner].points++;
    this.meta.result = { profit, winner };
    this.setPhase('festend');
  }

  tick(dt) {
    this.now += dt;
    const m = this.meta;
    if (m.phase === 'sell') this.customers.tick();
    if (m.phase === 'sell' && this.now > m.ends - C.LAST_CALL && this.customers.empty) this.next();
    else if (m.ends && this.now >= m.ends) this.next();
  }

  /* ---------- acties ---------- */
  /** Voer een actie van een speler uit. Geeft `null` terug of een foutmelding voor die speler. */
  act(side, msg) {
    const fn = msg && typeof msg.a === 'string' && Object.hasOwn(ACTIONS, msg.a) ? ACTIONS[msg.a] : null;
    if (!fn || !C.SIDES.includes(side)) return 'Onbekende actie';
    try { fn(this, side, msg); return null; } catch (e) { if (e instanceof Refuse) return e.message; throw e; }
  }

  /** Een klant plakt een cijfer op de zuil. Bij een 9 of 10 krijgt de truck fooi. */
  addReview(side, { name, grade, text, dish }) {
    const p = this.players[side], tip = grade >= 9 && dish ? (grade === 10 ? 150 : 100) : 0;
    p.marks.push(grade); p.grade = averageGrade(p.marks);
    p.stats.marks++; p.stats.gradeSum += grade; p.money += tip; p.stats.revenue += tip; p.stats.tips += tip;
    this.reviews = [{ side, name, grade, text, dish, day: this.meta.day }, ...this.reviews].slice(0, 16);
    this.emit('review', { side, name, grade, text, tip });
  }

  /** Spelstand voor speler `viewer` (geld van de ander is verborgen) in losse stukken, zodat alleen gewijzigde stukken verstuurd hoeven te worden. */
  sections(viewer) {
    const out = { meta: this.meta, day: this.day, reviews: this.reviews };
    for (const s of C.SIDES) { out[`p:${s}`] = this.players[s]; out[`k:${s}`] = this.kitchens[s]; }
    for (const c of this.customers.list) out[`c:${c.id}`] = this.customers.view(c);
    return maskFor(viewer, out);
  }
}

function newStats() { return { start: 0, end: 0, revenue: 0, bought: 0, served: 0, lost: 0, angry: 0, wasted: 0, overpaid: 0, tips: 0, marks: 0, gradeSum: 0 }; }

const inPhase = (g, ...list) => { if (!list.includes(g.meta.phase)) refuse('Dat kan nu niet'); };
const cleanPrice = (v) => { if (!Number.isInteger(v) || v < C.PRICE_MIN || v > C.PRICE_MAX || v % C.PRICE_STEP) refuse('Ongeldige prijs'); return v; };

const ACTIONS = {
  ready(g, side) {
    inPhase(g, 'lobby', 'hints', 'shop', 'prep', 'dayend', 'festend');
    const p = g.players[side];
    if (g.meta.phase === 'prep' && !p.ready && !p.recipes.length) refuse('Maak eerst minstens één gerecht');
    p.ready = !p.ready;
    if (C.SIDES.every((s) => g.players[s].joined && g.players[s].ready)) g.next();
  },

  buy(g, side, { cart }) {
    inPhase(g, 'shop');
    if (!cart || typeof cart !== 'object') refuse('Leeg winkelmandje');
    const p = g.players[side], prices = g.day.prices;
    let total = 0;
    const lines = Object.entries(cart).filter(([, n]) => n !== 0);
    if (!lines.length) refuse('Leeg winkelmandje');
    for (const [id, n] of lines) {
      if (!Object.hasOwn(prices, id) || !Number.isInteger(n) || n < 1) refuse('Ongeldige bestelling');
      if ((p.stock[id] ?? 0) + n > C.STOCK_MAX) refuse(`Meer past er niet (maximaal ${C.STOCK_MAX} per product)`);
      total += prices[id] * n;
    }
    if (total > p.money) refuse('Je hebt niet genoeg geld');
    p.money -= total; p.stats.bought += total;
    for (const [id, n] of lines) p.stock[id] = (p.stock[id] ?? 0) + n;
    g.emit('delivery', { side, total });
  },

  recipe(g, side, { id, name, ings, price }) {
    inPhase(g, 'prep');
    const p = g.players[side], c = g.country;
    if (!validIngredients(c, ings)) refuse(`Kies ${C.RECIPE_MIN} tot ${C.RECIPE_MAX} verschillende ingrediënten`);
    cleanPrice(price);
    const clean = typeof name === 'string' ? name.replace(/[^\p{L}\p{N} &'!.,-]/gu, '').trim().slice(0, 26) : '';
    const old = p.recipes.find((r) => r.id === id);
    if (p.recipes.some((r) => r !== old && r.ings.length === ings.length && r.ings.every((i) => ings.includes(i)))) refuse('Dit gerecht staat al op je menu');
    if (!old && p.recipes.length >= C.MAX_RECIPES) refuse(`Je menu heeft plek voor ${C.MAX_RECIPES} gerechten`);
    const data = { name: clean || defaultName(c, ings), ings: [...ings], price, soldOut: false, classic: !!classicOf(c, ings) };
    if (old) Object.assign(old, data);
    else p.recipes.push({ id: 1 + Math.max(0, ...p.recipes.map((r) => r.id)), ...data });
    g.emit('menu', { side });
  },
  delRecipe(g, side, { id }) { inPhase(g, 'prep'); const p = g.players[side]; p.recipes = p.recipes.filter((r) => r.id !== id); if (!p.recipes.length) p.ready = false; },
  drinkPrice(g, side, { id, price }) { inPhase(g, 'prep'); if (!Object.hasOwn(g.country.drinks, String(id))) refuse('Onbekend drankje'); g.players[side].drinkPrices[id] = cleanPrice(price); },
  soldOut(g, side, { id }) { inPhase(g, 'sell'); const r = g.players[side].recipes.find((x) => x.id === id) ?? refuse('Onbekend gerecht'); r.soldOut = !r.soldOut; },

  hatch(g, side) {
    if (g.meta.phase !== 'sell') refuse('Het luik gaat open als de verkoop begint');
    const p = g.players[side]; p.hatch = !p.hatch; g.emit('hatch', { side, open: p.hatch });
  },
  ...KITCHEN_ACTIONS,
  ...CUSTOMER_ACTIONS,
};
