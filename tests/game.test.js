import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../shared/game/game.js';
import { COUNTRIES } from '../shared/countries/index.js';
import { makeCoins, choosePayment, sum } from '../shared/game/pay.js';
import { rng } from '../shared/game/random.js';
import { tasteScore, classicOf, validIngredients } from '../shared/game/recipes.js';
import { chopHit, grillQuality } from '../shared/game/quality.js';
import { makeReview } from '../shared/game/reviews.js';
import { eventFor } from '../shared/game/privacy.js';
import * as C from '../shared/config.js';

const ASADA = ['tortilla', 'rund', 'ui', 'koriander', 'limoen'];
const run = (g, s) => { for (let t = 0; t < s; t += 0.1) g.tick(0.1); };
/** Spel dat klaarstaat in de gewenste fase. */
function setup(phase = 'prep', seed = 5) {
  const events = [], g = new Game({ seed, onEvent: (e) => events.push(e) });
  g.join('red', 'Rood'); g.join('blue', 'Blauw');
  const ok = (side, a) => assert.equal(g.act(side, a), null, JSON.stringify(a));
  const both = () => { for (const s of C.SIDES) ok(s, { a: 'ready' }); };
  both(); if (phase === 'hints') return { g, events, ok, both };
  both(); if (phase === 'shop') return { g, events, ok, both };
  ok('red', { a: 'buy', cart: { tortilla: 4, rund: 10, ui: 4, koriander: 4, limoen: 4, limonada: 10 } }); both();
  ok('red', { a: 'recipe', ings: ASADA, price: 700 }); ok('blue', { a: 'recipe', ings: ['tortilla', 'bonen'], price: 700 });
  if (phase === 'prep') return { g, events, ok, both };
  both(); ok('red', { a: 'hatch' }); return { g, events, ok, both };
}
/** Maak bezoekers makkelijk, zodat een test niet van hun smaak afhangt. */
function easy(g) { const o = g.customers.person.bind(g.customers); g.customers.person = () => ({ ...o(), need: 0, budget: 3, hates: [] }); }
const K = (g) => g.kitchens.red;
function fill(g, ok, id) {
  const d = g.country.ingredients[id]; if (!K(g).fridge) ok('red', { a: 'fridge' });
  ok('red', { a: 'take', id });
  if (d.prep === 'cut') { ok('red', { a: 'board' }); for (let i = 0; i < C.CHOPS; i++) ok('red', { a: 'board' }); ok('red', { a: 'board' }); }
  if (d.prep === 'grill') { ok('red', { a: 'grill', i: 0 }); run(g, d.done + 0.3); ok('red', { a: 'grill', i: 0 }); run(g, d.done + 0.3); ok('red', { a: 'grill', i: 0 }); }
  ok('red', { a: 'bin', ing: id });
}
function cook(g, ok, ings) { for (const id of ings) { if (!K(g).bins[id]) fill(g, ok, id); ok('red', { a: 'bin', ing: id }); ok('red', { a: 'plate', i: 0 }); } ok('red', { a: 'plate', i: 0 }); }

test('startkapitaal, inkopen en validatie', () => {
  const { g, ok } = setup('shop');
  assert.equal(g.players.red.money, 50000);
  ok('red', { a: 'buy', cart: { tortilla: 2 } });
  assert.equal(g.players.red.money, 50000 - 2 * g.day.prices.tortilla); assert.equal(g.players.red.stock.tortilla, 2);
  for (const cart of [{ tortilla: -3 }, { tortilla: 1.5 }, { __proto__x: 1 }, { constructor: 1 }, { tortilla: 999 }, {}, null, { rund: '2' }]) assert.ok(g.act('red', { a: 'buy', cart }), JSON.stringify(cart));
  assert.ok(g.act('red', { a: 'recipe', ings: ASADA, price: 700 }), 'recepten pas bij voorbereiden');
  assert.ok(g.act('red', { a: 'toString' })); assert.ok(g.act('red', null)); assert.ok(g.act('groen', { a: 'ready' }));
});

test('vlees: rauw, gaar na omdraaien, verbrand', () => {
  const { g, ok } = setup();
  ok('red', { a: 'fridge' }); ok('red', { a: 'take', id: 'rund' });
  assert.match(g.act('red', { a: 'bin', ing: 'rund' }), /niet gaar/);
  ok('red', { a: 'grill', i: 2 }); run(g, 9); ok('red', { a: 'grill', i: 2 }); run(g, 9); ok('red', { a: 'grill', i: 2 }); ok('red', { a: 'bin', ing: 'rund' });
  assert.equal(K(g).bins.rund.n, 3);
  ok('red', { a: 'take', id: 'rund' }); ok('red', { a: 'grill', i: 0 }); run(g, 18); ok('red', { a: 'grill', i: 0 });
  assert.match(g.act('red', { a: 'bin', ing: 'rund' }), /Verbrand/); ok('red', { a: 'trash' }); assert.equal(g.players.red.stats.wasted, 1);
});

test('bederf buiten de koelkast', () => {
  const { g, ok } = setup(); fill(g, ok, 'koriander'); run(g, 112);
  ok('red', { a: 'bin', ing: 'koriander' }); assert.equal(K(g).held.k, 'batch'); assert.ok(!K(g).bins.koriander); ok('red', { a: 'trash' });
});

test('volledige verkoop met wisselgeld', () => {
  const { g, ok, events } = setup('sell'); let c; easy(g);
  for (let i = 0; i < 700 && !c; i++) { run(g, 0.1); c = g.customers.list.find((x) => x.side === 'red' && x.st === 'order'); }
  assert.ok(c, 'er komt een klant'); c.until += 500; run(g, 6);
  cook(g, ok, c.order.dish.ings); ok('red', { a: 'serve', slot: c.slot });
  if (c.order.drink) { ok('red', { a: 'take', id: c.order.drink }); ok('red', { a: 'serve', slot: c.slot }); }
  assert.equal(c.st, 'pay'); c.cash = [2000]; const before = g.players.red.money, total = c.order.total;
  ok('red', { a: 'serve', slot: c.slot }); assert.ok(g.act('red', { a: 'serve', slot: c.slot }), 'geld maar één keer pakken'); assert.ok(g.act('red', { a: 'trash' }));
  ok('red', { a: 'till' }); assert.equal(g.players.red.money, before + 2000); assert.equal(c.st, 'change');
  ok('red', { a: 'coin', v: 100 }); ok('red', { a: 'serve', slot: c.slot }); assert.equal(c.mood, 'tekort'); assert.ok(events.some((e) => e.type === 'short'));
  for (const v of makeCoins(2000 - total - 100)) ok('red', { a: 'coin', v }); ok('red', { a: 'serve', slot: c.slot });
  assert.equal(g.players.red.money, before + total); assert.equal(c.st, 'eat'); assert.equal(g.players.red.stats.served, 1);
  run(g, 40); assert.equal(g.reviews.length >= 1, true, 'de klant geeft daarna een cijfer'); assert.equal(g.reviews.at(-1).side, 'red'); assert.equal(g.players.red.marks[0], g.reviews.at(-1).grade);
});

test('kritische klanten lopen door als ze niets lekker vinden', () => {
  const { g, ok } = setup('sell'); const r = g.country.regions.find((x) => x.name === 'Veracruz'); g.region = r;
  run(g, 120); // taco carne asada: rundvlees valt in Veracruz slecht
  assert.equal(g.customers.list.filter((c) => c.order).length, 0); assert.ok(g.players.red.stats.lost > 3); void ok;
});

test('bakjes, snijden op het juiste moment en kwaliteit bepalen het cijfer', () => {
  const { g, ok, both } = setup('shop'); ok('red', { a: 'buy', cart: { luxe: 2, ui: 1, kaas: 1 } }); both();
  assert.ok(g.act('red', { a: 'pack', id: 'constructor' })); ok('red', { a: 'pack', id: 'luxe' }); assert.equal(g.players.red.stock.luxe, 1); ok('red', { a: 'plate', i: 0 });
  ok('red', { a: 'fridge' }); ok('red', { a: 'take', id: 'ui' }); ok('red', { a: 'board' }); const on = K(g).board.on;
  for (let i = 0; i < C.CHOPS; i++) { while (!chopHit(g.now - on)) g.tick(0.02); ok('red', { a: 'board', at: 1e9 }); }
  ok('red', { a: 'board' }); assert.equal(K(g).held.q, 1); ok('red', { a: 'bin', ing: 'ui' }); ok('red', { a: 'bin', ing: 'ui' }); ok('red', { a: 'plate', i: 0 }); ok('red', { a: 'plate', i: 0 });
  assert.deepEqual([K(g).held.pack, K(g).held.q], ['luxe', 1]);
  const d = g.country.ingredients.rund; assert.equal(grillQuality(d, [d.done, d.done]), 1); assert.ok(grillQuality(d, [d.burn, d.burn]) < 0.5);
  const mark = (dish, x = {}) => makeReview(rng(1), { taste: 0.9, dish, now: 10, patience: 0.8, wrong: 0, kind: 'gewoon', ...x }).grade;
  assert.ok(mark({ q: 1, pack: 'luxe', t: 5 }) > mark({ q: 1, pack: null, t: 5 })); assert.ok(mark({ q: 1, pack: 'karton', t: 5 }) > mark({ q: 0.3, pack: 'karton', t: -90 }));
});

test('geld van de tegenstander wordt nooit meegestuurd', () => {
  const { g } = setup('sell'); easy(g); run(g, 60); const p = g.players.red; p.money = 77123; p.stats.revenue = 77124; p.days.push({ profit: 77125, revenue: 77126, served: 2 });
  g.kitchens.red.held = { k: 'cash', cust: 1, coins: [77127] }; g.kitchens.red.till = { total: 77128, paid: 77129 }; g.meta.result = { winner: 'red', profit: { red: 77130, blue: 5 } };
  for (const c of g.customers.list) if (c.side === 'red') Object.assign(c, { paid: 77131, cash: [77132] });
  assert.ok(!/771\d\d/.test(JSON.stringify(g.sections('blue')))); assert.equal(g.sections('red')['p:red'].money, 77123); assert.equal(g.players.red.money, 77123);
  assert.deepEqual(eventFor('blue', { type: 'delivery', side: 'red', total: 5 }), { type: 'delivery', side: 'red' });
});

test('betalingen kloppen altijd', () => { const r = rng(2); for (let i = 0; i < 4000; i++) { const t = 50 * (4 + Math.floor(r() * 50)), p = choosePayment(t, r); assert.ok(sum(p) >= t && p.every((c) => C.COINS.includes(c))); } });

test('landbestanden zijn compleet', () => {
  for (const c of Object.values(COUNTRIES)) {
    const ids = Object.keys(c.ingredients); assert.equal(ids.length, 12);
    for (const x of c.classics) assert.ok(validIngredients(c, x.ings) && classicOf(c, x.ings));
    for (const r of c.regions) {
      for (const i of [...r.loves, ...r.hates]) assert.ok(ids.includes(i));
      const best = Math.max(...c.classics.map((x) => tasteScore(c, x.ings, r))), bad = tasteScore(c, [c.base, r.hates[0]], r);
      assert.ok(best > 0.62 && bad < 0.45, `${r.name}: ${best} / ${bad}`);
    }
  }
});

test('driedaags festival: winnaar krijgt een punt, sponsor vult aan', () => {
  const { g, both } = setup('sell'); g.players.red.money = 20000; g.players.blue.money = 61000;
  for (let i = 0; i < 40 && g.meta.phase !== 'festend'; i++) { if (g.meta.phase === 'sell') run(g, C.PHASES.sell.time + 5); else { for (const s of C.SIDES) if (!g.players[s].recipes.length && g.meta.phase === 'prep') g.act(s, { a: 'recipe', ings: ASADA, price: 700 }); both(); } }
  assert.equal(g.meta.phase, 'festend'); assert.equal(g.meta.result.winner, 'blue'); assert.equal(g.players.blue.points, 1); assert.equal(g.players.red.days.length, 3);
  const blue = g.players.blue.money; both(); assert.equal(g.meta.day, 1); assert.equal(g.players.red.money, 30000); assert.equal(g.players.blue.money, blue); assert.equal(g.players.blue.points, 1);
});

test('bots spelen hele festivals: goed menu wint, geld klopt', async () => {
  const { playFestival } = await import('./bot.js'); let wins = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const { g } = playFestival(seed, {}, { menu: 'slecht' }); assert.equal(g.meta.phase, 'festend'); if (g.meta.result.winner === 'red') wins++;
    for (const s of C.SIDES) { const p = g.players[s], days = p.days.reduce((a, d) => a + d.revenue - d.bought, 0); assert.equal(p.money - p.startMoney, days, 'saldo = omzet - inkoop'); assert.ok(p.money >= 0 && Number.isInteger(p.money)); }
  }
  assert.ok(wins >= 10, `goed menu wint ${wins} van 12`);
});
