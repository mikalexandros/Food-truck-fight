import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../shared/game/game.js';
import { COUNTRIES } from '../shared/countries/index.js';
import { makeCoins, choosePayment, sum } from '../shared/game/pay.js';
import { rng } from '../shared/game/random.js';
import { tasteScore, classicOf, validIngredients } from '../shared/game/recipes.js';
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
  const { g, ok, events } = setup('sell'); let c;
  for (let i = 0; i < 700 && !c; i++) { run(g, 0.1); c = g.customers.list.find((x) => x.side === 'red' && x.st === 'order'); }
  assert.ok(c, 'er komt een klant'); c.until += 500; run(g, 6);
  cook(g, ok, c.order.dish.ings); ok('red', { a: 'serve', slot: c.slot });
  if (c.order.drink) { ok('red', { a: 'take', id: c.order.drink }); ok('red', { a: 'serve', slot: c.slot }); }
  assert.equal(c.st, 'pay'); c.cash = [2000]; const before = g.players.red.money, total = c.order.total;
  ok('red', { a: 'serve', slot: c.slot }); assert.ok(g.act('red', { a: 'serve', slot: c.slot }), 'geld maar één keer pakken'); assert.ok(g.act('red', { a: 'trash' }));
  ok('red', { a: 'till' }); assert.equal(g.players.red.money, before + 2000); assert.equal(c.st, 'change');
  ok('red', { a: 'coin', v: 100 }); ok('red', { a: 'serve', slot: c.slot }); assert.equal(c.mood, 'tekort'); assert.ok(events.some((e) => e.type === 'short'));
  for (const v of makeCoins(2000 - total - 100)) ok('red', { a: 'coin', v }); ok('red', { a: 'serve', slot: c.slot });
  assert.equal(g.players.red.money, before + total); assert.equal(c.st, 'leave'); assert.equal(g.players.red.stats.served, 1);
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
  for (let i = 0; i < 40 && g.meta.phase !== 'festend'; i++) { if (g.meta.phase === 'sell') run(g, 215); else { for (const s of C.SIDES) if (!g.players[s].recipes.length && g.meta.phase === 'prep') g.act(s, { a: 'recipe', ings: ASADA, price: 700 }); both(); } }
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
