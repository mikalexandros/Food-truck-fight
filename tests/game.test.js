import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../shared/game/game.js';
import { COUNTRIES } from '../shared/countries/index.js';
import { makeCoins, choosePayment, sum } from '../shared/game/pay.js';
import { rng } from '../shared/game/random.js';
import { tasteScore, classicOf, validIngredients, validMix, cocktailOf, costOf, needsBake, formOf, flavourOf, defaultName } from '../shared/game/recipes.js';
import { chopHit, grillQuality } from '../shared/game/quality.js';
import { makeReview } from '../shared/game/reviews.js';
import { eventFor } from '../shared/game/privacy.js';
import { binOf, cookTimes, doneness, mixReady, bakeState } from '../shared/game/kitchen.js';
import * as C from '../shared/config.js';

const ASADA = ['tortilla', 'rund', 'ui', 'koriander', 'limoen'], MARGHERITA = ['pizzabodem', 'tomatensaus', 'mozzarella', 'basilicum'];
const MOJITO = ['rum', 'limoen', 'munt', 'bruiswater'];
const STOCK = { tortilla: 4, rund: 10, ui: 4, koriander: 4, limoen: 4, limonada: 10 };
const run = (g, s) => { for (let t = 0; t < s; t += 0.1) g.tick(0.1); };
/** Spel dat klaarstaat in de gewenste fase; `cart` en `ings` bepalen voorraad en gerecht van rood. */
function setup(phase = 'prep', { seed = 5, cart = STOCK, ings = ASADA } = {}) {
  const events = [], g = new Game({ seed, onEvent: (e) => events.push(e) });
  g.join('red', 'Rood'); g.join('blue', 'Blauw');
  const ok = (side, a) => assert.equal(g.act(side, a), null, JSON.stringify(a));
  const both = () => { for (const s of C.SIDES) ok(s, { a: 'ready' }); };
  both(); assert.equal(g.meta.phase, 'prep');
  if (phase === 'empty') return { g, events, ok, both };
  ok('red', { a: 'buy', cart });
  ok('red', { a: 'recipe', ings, price: 700 }); ok('blue', { a: 'recipe', ings: ['tortilla', 'bonen'], price: 700 });
  if (phase === 'prep') return { g, events, ok, both };
  both(); assert.equal(g.meta.phase, 'sell'); ok('red', { a: 'hatch' }); return { g, events, ok, both };
}
/** Maak bezoekers makkelijk, zodat een test niet van hun smaak afhangt. */
function easy(g, extra = {}) { const o = g.customers.person.bind(g.customers); g.customers.person = () => ({ ...o(), need: 0, budget: 3, hates: [], ...extra }); }
/** Wacht op de eerste klant van rood die aan het loket staat. */
function firstOrder(g) { let c; for (let i = 0; i < 900 && !c; i++) { run(g, 0.1); c = g.customers.list.find((x) => x.side === 'red' && x.st === 'order'); } assert.ok(c, 'er komt een klant'); c.until += 500; run(g, 6); return c; }
const K = (g) => g.kitchens.red;
const free = (l) => l.findIndex((x) => !x);
/** Haal één stuk uit de koelkast, maak het klaar en doe het in een vakje. */
function fill(g, ok, id) {
  const d = g.country.ingredients[id]; if (!K(g).fridge) ok('red', { a: 'fridge' });
  ok('red', { a: 'take', id });
  if (d.prep === 'cut') { ok('red', { a: 'board' }); for (let i = 0; i < C.CHOPS; i++) ok('red', { a: 'board' }); ok('red', { a: 'board' }); }
  if (d.prep === 'grill') { ok('red', { a: 'grill', i: 0 }); run(g, d.done + 0.3); ok('red', { a: 'grill', i: 0 }); run(g, d.done + 0.3); ok('red', { a: 'grill', i: 0 }); }
  if (d.prep === 'boil' || d.prep === 'fry') { const st = d.prep === 'boil' ? 'pot' : 'fryer'; ok('red', { a: 'cook', st, i: 0 }); run(g, d.done + 0.3); ok('red', { a: 'cook', st, i: 0 }); }
  ok('red', { a: 'bin', i: binOf(K(g), id) >= 0 ? binOf(K(g), id) : free(K(g).bins) });
}
/** Bouw een gerecht op schaaltje 0 en pak het op (nog niet gebakken). */
function build(g, ok, ings) { for (const id of ings) { if (binOf(K(g), id) < 0) fill(g, ok, id); ok('red', { a: 'bin', i: binOf(K(g), id) }); ok('red', { a: 'plate', i: 0 }); } ok('red', { a: 'plate', i: 0 }); }
function bake(g, ok, secs = C.BAKE.done + 1) { ok('red', { a: 'oven', i: 0 }); run(g, secs); ok('red', { a: 'oven', i: 0 }); }
const cook = (g, ok, ings) => { build(g, ok, ings); if (needsBake(g.country, ings)) bake(g, ok); };

test('je begint meteen in de truck: inkopen, validatie en voorraadplekken', () => {
  const { g, ok } = setup('empty');
  assert.equal(g.players.red.money, 50000); assert.equal(g.meta.length, 270); assert.ok(!('hints' in C.PHASES) && !('shop' in C.PHASES));
  assert.ok(g.day.hints.length && g.day.region && g.day.prices.pasta && g.day.weather === null);
  ok('red', { a: 'buy', cart: { tortilla: 2 } });
  assert.equal(g.players.red.money, 50000 - 2 * g.day.prices.tortilla); assert.equal(g.players.red.stock.tortilla, 2);
  for (const cart of [{ tortilla: -3 }, { tortilla: 1.5 }, { __proto__x: 1 }, { constructor: 1 }, { tortilla: 999 }, {}, null, { rund: '2' }, [1, 2], 'tortilla', 7]) assert.ok(g.act('red', { a: 'buy', cart }), JSON.stringify(cart));
  assert.match(g.act('red', { a: 'ready' }), /minstens één gerecht/); assert.match(g.act('red', { a: 'hatch' }), /verkoop/);
  assert.ok(g.act('red', { a: 'toString' })); assert.ok(g.act('red', null)); assert.ok(g.act('groen', { a: 'ready' })); assert.ok(g.act('red', { a: 'hints' }));
  // Voorraad: hoogstens STORE_SLOTS verschillende producten; bakjes tellen niet mee.
  const ids = Object.keys(g.country.ingredients).filter((i) => i !== 'tortilla');
  ok('red', { a: 'buy', cart: Object.fromEntries(ids.slice(0, C.STORE_SLOTS - 1).map((i) => [i, 1])) });
  const money = g.players.red.money;
  assert.match(g.act('red', { a: 'buy', cart: { [ids[C.STORE_SLOTS]]: 1, tortilla: 1 } }), /24 verschillende/); assert.equal(g.players.red.money, money);
  assert.match(g.act('red', { a: 'buy', cart: { cola: 1 } }), /24 verschillende/);
  ok('red', { a: 'buy', cart: { tortilla: 1, karton: 5, luxe: 1 } });
  g.players.red.stock[ids[0]] = 0; ok('red', { a: 'buy', cart: { cola: 1 } }); // een lege plek mag opnieuw gebruikt worden
});

test('vlees: rauw, gaar na omdraaien, verbrand', () => {
  const { g, ok } = setup();
  ok('red', { a: 'fridge' }); ok('red', { a: 'take', id: 'rund' });
  assert.match(g.act('red', { a: 'bin', i: 0 }), /niet gaar/);
  ok('red', { a: 'grill', i: 2 }); run(g, 9); ok('red', { a: 'grill', i: 2 }); run(g, 9); ok('red', { a: 'grill', i: 2 }); ok('red', { a: 'bin', i: 0 });
  assert.deepEqual([K(g).bins[0].ing, K(g).bins[0].n], ['rund', 3]);
  ok('red', { a: 'take', id: 'rund' }); ok('red', { a: 'grill', i: 0 }); run(g, 18); ok('red', { a: 'grill', i: 0 });
  assert.match(g.act('red', { a: 'bin', i: 0 }), /Verbrand/); ok('red', { a: 'trash' }); assert.equal(g.players.red.stats.wasted, 1);
});

test('vakjes zijn dynamisch: een vakje hoort bij wat erin zit', () => {
  const { g, ok } = setup('prep', { cart: { ...STOCK, bonen: 4, kaas: 2, rum: 1 } });
  assert.equal(K(g).bins.length, C.BIN_SLOTS); ok('red', { a: 'fridge' });
  for (const i of [-1, 12, 1.5, '3', null, undefined, {}]) assert.match(g.act('red', { a: 'bin', i }), /Ongeldige plek/);
  assert.match(g.act('red', { a: 'bin', i: 3 }), /leeg/);
  ok('red', { a: 'take', id: 'bonen' }); ok('red', { a: 'bin', i: 7 }); assert.deepEqual([K(g).bins[7].ing, K(g).bins[7].n], ['bonen', 4]);
  ok('red', { a: 'take', id: 'bonen' }); ok('red', { a: 'bin', i: 2 }); assert.equal(K(g).bins[7].n, 8); assert.equal(K(g).bins[2], null, 'gaat naar het vakje waar het al in zit');
  ok('red', { a: 'take', id: 'kaas' }); assert.match(g.act('red', { a: 'bin', i: 7 }), /zit al bonen/); ok('red', { a: 'bin', i: 0 });
  ok('red', { a: 'take', id: 'bonen' }); ok('red', { a: 'bin', i: 7 }); ok('red', { a: 'take', id: 'bonen' }); assert.match(g.act('red', { a: 'bin', i: 7 }), /vol/); ok('red', { a: 'take', id: 'bonen' });
  ok('red', { a: 'take', id: 'rum' }); assert.match(g.act('red', { a: 'bin', i: 5 }), /blender of de shaker/); ok('red', { a: 'take', id: 'rum' });
  for (let n = 0; n < 12; n++) { ok('red', { a: 'bin', i: 7 }); assert.equal(K(g).held.k, 'portion'); ok('red', { a: 'trash' }); }
  assert.equal(K(g).bins[7], null, 'leeg vakje komt vrij'); ok('red', { a: 'bin', i: 0 }); ok('red', { a: 'bin', i: 7 }); assert.equal(K(g).bins[0].n, 4, 'een portie gaat terug naar zijn eigen vakje');
});

test('koken in de pan en bakken in de frituur', () => {
  const { g, ok, events } = setup('prep', { cart: { ...STOCK, pasta: 3, friet: 3, aardappel: 1 } }); const d = g.country.ingredients;
  ok('red', { a: 'fridge' }); ok('red', { a: 'take', id: 'pasta' });
  assert.match(g.act('red', { a: 'bin', i: 0 }), /kook het eerst/); assert.match(g.act('red', { a: 'cook', st: 'fryer', i: 0 }), /frituur/); assert.match(g.act('red', { a: 'grill', i: 0 }), /grill/);
  for (const m of [{ st: 'oven', i: 0 }, { st: 'pot', i: 2 }, { st: 'pot', i: '0' }, { st: ['pot'], i: 0 }, {}]) assert.ok(g.act('red', { a: 'cook', ...m }), JSON.stringify(m));
  ok('red', { a: 'cook', st: 'pot', i: 1 }); assert.ok(events.some((e) => e.type === 'cookOn' && e.st === 'pot'));
  ok('red', { a: 'take', id: 'pasta' }); assert.match(g.act('red', { a: 'cook', st: 'pot', i: 1 }), /bezet/); ok('red', { a: 'take', id: 'pasta' });
  run(g, 3); assert.equal(doneness(d.pasta, cookTimes(K(g).pots[1], g.now)), 'raw'); ok('red', { a: 'cook', st: 'pot', i: 1 }); assert.match(g.act('red', { a: 'bin', i: 0 }), /niet gaar/);
  ok('red', { a: 'cook', st: 'pot', i: 0 }); run(g, d.pasta.done - 2.5); assert.equal(doneness(d.pasta, cookTimes(K(g).pots[0], g.now)), 'done'); ok('red', { a: 'cook', st: 'pot', i: 0 });
  assert.ok(events.some((e) => e.type === 'cooked' && e.st === 'pot' && e.q === 1)); ok('red', { a: 'bin', i: 4 }); assert.equal(K(g).bins[4].n, d.pasta.portions);
  ok('red', { a: 'take', id: 'friet' }); assert.match(g.act('red', { a: 'cook', st: 'pot', i: 0 }), /pan/); ok('red', { a: 'cook', st: 'fryer', i: 1 }); run(g, d.friet.burn + 1); ok('red', { a: 'cook', st: 'fryer', i: 1 });
  assert.match(g.act('red', { a: 'bin', i: 5 }), /Verbrand/); ok('red', { a: 'trash' });
  ok('red', { a: 'take', id: 'aardappel' }); ok('red', { a: 'cook', st: 'pot', i: 0 }); run(g, d.aardappel.burn + 1); ok('red', { a: 'cook', st: 'pot', i: 0 }); assert.match(g.act('red', { a: 'bin', i: 5 }), /Verkookt/);
});

test('bederf buiten de koelkast', () => {
  // Tijdens het voorbereiden bederft er niets: de klok gaat pas lopen als de verkoop begint.
  const { g, ok, both } = setup(); fill(g, ok, 'koriander'); run(g, 112);
  ok('red', { a: 'bin', i: 0 }); assert.equal(K(g).held.k, 'portion'); ok('red', { a: 'bin', i: 0 });
  both(); assert.equal(g.meta.phase, 'sell'); run(g, 60); ok('red', { a: 'bin', i: 0 }); assert.equal(K(g).held.k, 'portion'); ok('red', { a: 'bin', i: 0 }); run(g, 60);
  ok('red', { a: 'bin', i: 0 }); assert.equal(K(g).held.k, 'batch'); assert.equal(K(g).bins[0], null); ok('red', { a: 'trash' });
});

test('volledige verkoop met wisselgeld', () => {
  const { g, ok, events } = setup('sell'); easy(g); const c = firstOrder(g);
  cook(g, ok, c.order.dish.ings); ok('red', { a: 'serve', slot: c.slot });
  if (c.order.drink) { assert.equal(c.order.drink.id, 'limonada'); assert.equal(c.order.total, 700 + c.order.drink.price); ok('red', { a: 'take', id: c.order.drink.id }); ok('red', { a: 'serve', slot: c.slot }); }
  assert.equal(c.st, 'pay'); c.cash = [2000]; const before = g.players.red.money, total = c.order.total;
  ok('red', { a: 'serve', slot: c.slot }); assert.ok(g.act('red', { a: 'serve', slot: c.slot }), 'geld maar één keer pakken'); assert.ok(g.act('red', { a: 'trash' }));
  ok('red', { a: 'till' }); assert.equal(g.players.red.money, before + 2000); assert.equal(c.st, 'change');
  ok('red', { a: 'coin', v: 100 }); ok('red', { a: 'serve', slot: c.slot }); assert.equal(c.mood, 'tekort'); assert.ok(events.some((e) => e.type === 'short'));
  for (const v of makeCoins(2000 - total - 100)) ok('red', { a: 'coin', v }); ok('red', { a: 'serve', slot: c.slot });
  assert.equal(g.players.red.money, before + total); assert.equal(c.st, 'eat'); assert.equal(g.players.red.stats.served, 1);
  run(g, 40); assert.equal(g.reviews.length >= 1, true, 'de klant geeft daarna een cijfer'); assert.equal(g.reviews.at(-1).side, 'red'); assert.equal(g.players.red.marks[0], g.reviews.at(-1).grade);
});

test('kritische klanten lopen door als ze niets lekker vinden', () => {
  const { g } = setup('sell', { ings: ['tortilla', 'rund', 'jalapeno', 'sriracha', 'ui'] }); g.region = g.country.regions.find((x) => x.name === 'Gezinnen');
  run(g, 120); // taco diablo: veel te pittig voor gezinnen
  assert.equal(g.customers.list.filter((c) => c.order).length, 0); assert.ok(g.players.red.stats.lost > 3);
});

test('pizza moet de oven in: rauw en verbrand worden geweigerd', () => {
  const { g, ok, events } = setup('sell', { cart: { pizzabodem: 4, tomatensaus: 2, mozzarella: 2, basilicum: 2, karton: 4, rund: 1 }, ings: MARGHERITA }); easy(g, { thirst: false }); const c = firstOrder(g), want = c.order.dish.ings;
  build(g, ok, want); assert.match(g.act('red', { a: 'serve', slot: c.slot }), /rauw/); assert.equal(c.say, 'Die is nog rauw!'); assert.equal(c.wrong, 1); assert.ok(events.some((e) => e.type === 'reject' && e.raw));
  for (const i of [2, -1, '0', null]) assert.match(g.act('red', { a: 'oven', i }), /Ongeldige plek/);
  ok('red', { a: 'oven', i: 0 }); assert.ok(events.some((e) => e.type === 'ovenOn')); assert.match(g.act('red', { a: 'oven', i: 1 }), /Zet eerst/);
  run(g, 4); assert.equal(bakeState(K(g).oven[0], g.now), 'raw'); ok('red', { a: 'oven', i: 0 }); assert.ok(K(g).held.baked >= 4 && !K(g).held.burnt); assert.match(g.act('red', { a: 'serve', slot: c.slot }), /rauw/);
  ok('red', { a: 'oven', i: 1 }); run(g, C.BAKE.done - 3); assert.equal(bakeState(K(g).oven[1], g.now), 'done'); ok('red', { a: 'oven', i: 1 }); assert.ok(events.some((e) => e.type === 'baked' && e.q === 1));
  ok('red', { a: 'spot', i: 0 });
  // Een tweede pizza blijft te lang staan.
  build(g, ok, want); bake(g, ok, C.BAKE.burn + 1); assert.equal(K(g).held.burnt, true); assert.match(g.act('red', { a: 'oven', i: 0 }), /verbrand/); assert.match(g.act('red', { a: 'serve', slot: c.slot }), /verbrand/); ok('red', { a: 'trash' });
  ok('red', { a: 'spot', i: 0 }); ok('red', { a: 'serve', slot: c.slot }); assert.equal(c.st, 'pay'); assert.ok(c.meal.baked >= C.BAKE.done);
  // Wat niet gebakken hoeft mag de oven niet in.
  fill(g, ok, 'rund'); ok('red', { a: 'bin', i: binOf(K(g), 'rund') }); assert.match(g.act('red', { a: 'oven', i: 0 }), /opgemaakt gerecht/); ok('red', { a: 'plate', i: 0 }); ok('red', { a: 'plate', i: 0 }); assert.match(g.act('red', { a: 'oven', i: 0 }), /hoeft niet/);
});

test('blender en shaker: vullen, mixen, inschenken, weggooien', () => {
  const { g, ok, events } = setup('prep', { cart: { ...STOCK, rum: 2, munt: 2, bruiswater: 2, siroop: 1, ijs: 1, banaan: 1, melk: 1, kaas: 1 } }); ok('red', { a: 'fridge' });
  const add = (id, m) => { ok('red', { a: 'take', id }); ok('red', { a: 'mix', m }); };
  for (const m of ['oven', 'constructor', null, 3, ['blend']]) { assert.match(g.act('red', { a: 'mix', m }), /Onbekend apparaat/); assert.match(g.act('red', { a: 'mixDump', m }), /Onbekend apparaat/); }
  assert.match(g.act('red', { a: 'mix', m: 'shake' }), /Doe eerst/); assert.match(g.act('red', { a: 'mixDump', m: 'shake' }), /al leeg/);
  ok('red', { a: 'take', id: 'kaas' }); assert.match(g.act('red', { a: 'mix', m: 'blend' }), /hoort niet in de blender/); ok('red', { a: 'take', id: 'kaas' });
  add('rum', 'shake'); assert.deepEqual(K(g).mixers.shake, { ings: ['rum'], st: 'fill', on: null, n: C.MIX_SERVINGS }); assert.match(g.act('red', { a: 'mix', m: 'shake' }), /minstens 2/);
  ok('red', { a: 'take', id: 'rum' }); assert.match(g.act('red', { a: 'mix', m: 'shake' }), /zit al rum/); ok('red', { a: 'take', id: 'rum' });
  add('limoen', 'shake'); add('munt', 'shake'); add('bruiswater', 'shake'); ok('red', { a: 'take', id: 'siroop' }); assert.match(g.act('red', { a: 'mix', m: 'shake' }), /vol/); ok('red', { a: 'take', id: 'siroop' });
  ok('red', { a: 'mix', m: 'shake' }); assert.equal(K(g).mixers.shake.st, 'run'); assert.match(g.act('red', { a: 'mix', m: 'shake' }), /schudden/); assert.ok(!mixReady(K(g).mixers.shake, g.now));
  ok('red', { a: 'take', id: 'ijs' }); assert.match(g.act('red', { a: 'mix', m: 'shake' }), /eerst leeg/); ok('red', { a: 'take', id: 'ijs' }); add('banaan', 'blend'); add('melk', 'blend'); ok('red', { a: 'mix', m: 'blend' });
  run(g, C.MIX_TIME + 0.1); assert.ok(mixReady(K(g).mixers.shake, g.now));
  for (let n = C.MIX_SERVINGS; n > 0; n--) { ok('red', { a: 'mix', m: 'shake' }); assert.deepEqual(K(g).held, { k: 'drink', ings: MOJITO, m: 'shake', q: 1 }); assert.equal(K(g).mixers.shake?.n ?? 0, n - 1); if (n > 1) ok('red', { a: 'trash' }); }
  assert.equal(K(g).mixers.shake, null); assert.match(g.act('red', { a: 'take', id: 'rum' }), /handen vol/); ok('red', { a: 'spot', i: 0 }); assert.equal(K(g).spots[0].m, 'shake');
  const w = g.players.red.stats.wasted; ok('red', { a: 'mixDump', m: 'blend' }); assert.equal(K(g).mixers.blend, null); assert.equal(g.players.red.stats.wasted, w + 1);
  for (const t of ['mixAdd', 'mixStart', 'pour']) assert.ok(events.some((e) => e.type === t && e.m === 'shake'), t);
});

test('eigen drankrecepten: validatie, klant bestelt een cocktail en krijgt hem', () => {
  const { g, ok } = setup('prep', { cart: { tortilla: 4, rund: 10, ui: 4, koriander: 4, limoen: 6, rum: 2, munt: 2, bruiswater: 2, banaan: 1, melk: 1, karton: 4 } }); const p = g.players.red;
  for (const m of [{ ings: MOJITO, m: 'oven', price: 600 }, { ings: ['rum'], m: 'shake', price: 600 }, { ings: ['rum', 'rum'], m: 'shake', price: 600 }, { ings: ['rum', 'kaas'], m: 'shake', price: 600 }, { ings: ['rum', 'constructor'], m: 'shake', price: 600 }, { ings: 'rumlimoen', m: 'shake', price: 600 }, { ings: { length: 2, 0: 'rum', 1: 'munt' }, m: 'shake', price: 600 }, { ings: MOJITO, m: 'shake', price: 615 }, { ings: MOJITO, m: 'shake', price: '600' }, { ings: [...MOJITO, 'ijs'], m: 'shake', price: 600 }, { id: 9, ings: MOJITO, m: 'shake', price: 600 }])
    assert.ok(g.act('red', { a: 'drink', ...m }), JSON.stringify(m));
  ok('red', { a: 'drink', ings: MOJITO, m: 'shake', price: 650 }); assert.deepEqual(p.drinks, [{ id: 1, name: 'Mojito', ings: MOJITO, m: 'shake', price: 650, classic: true, soldOut: false }]);
  assert.match(g.act('red', { a: 'drink', ings: [...MOJITO].reverse(), m: 'shake', price: 500 }), /staat al/);
  ok('red', { a: 'drink', ings: ['banaan', 'melk'], m: 'blend', price: 400, name: '  Bananen<b>dröm</b>!  ' }); assert.equal(p.drinks[1].name, 'Bananenbdrömb!'); assert.equal(p.drinks[1].classic, false);
  ok('red', { a: 'drink', id: 2, ings: ['banaan', 'melk'], m: 'blend', price: 450 }); assert.equal(p.drinks[1].price, 450); assert.equal(p.drinks[1].name, 'Smoothie banaan & melk');
  ok('red', { a: 'soldOut', id: 2, drink: true }); assert.equal(p.drinks[1].soldOut, true); assert.ok(g.act('red', { a: 'soldOut', id: 7, drink: true })); assert.ok(g.act('red', { a: 'delDrink', id: 7 }));
  ok('red', { a: 'drink', ings: ['rum', 'munt'], m: 'shake', price: 500 }); ok('red', { a: 'drink', ings: ['rum', 'munt'], m: 'blend', price: 500 }); assert.match(g.act('red', { a: 'drink', ings: ['rum', 'limoen'], m: 'shake', price: 500 }), /plek voor 4/);
  ok('red', { a: 'delDrink', id: 3 }); ok('red', { a: 'delDrink', id: 4 }); assert.equal(p.drinks.length, 2);
  for (const s of C.SIDES) ok(s, { a: 'ready' }); ok('red', { a: 'hatch' }); easy(g, { thirst: true });
  const c = firstOrder(g); assert.deepEqual(c.order.drink, { mix: 1, name: 'Mojito', price: 650, ings: MOJITO, m: 'shake' }); assert.equal(c.order.total, 1350);
  ok('red', { a: 'drinkPrice', id: 'cola', price: 300 }); ok('red', { a: 'drink', id: 1, ings: MOJITO, m: 'shake', price: 700 }); assert.equal(c.order.total, 1350, 'de bestelling houdt de oude prijs');
  cook(g, ok, c.order.dish.ings); ok('red', { a: 'serve', slot: c.slot });
  for (const id of ['rum', 'munt']) { ok('red', { a: 'take', id }); ok('red', { a: 'mix', m: 'shake' }); } ok('red', { a: 'mix', m: 'shake' }); run(g, C.MIX_TIME + 0.1); ok('red', { a: 'mix', m: 'shake' });
  assert.match(g.act('red', { a: 'serve', slot: c.slot }), /wil Mojito/); ok('red', { a: 'trash' }); ok('red', { a: 'mixDump', m: 'shake' });
  for (const id of MOJITO) { ok('red', { a: 'take', id }); ok('red', { a: 'mix', m: 'shake' }); } ok('red', { a: 'mix', m: 'shake' }); run(g, C.MIX_TIME + 0.1); ok('red', { a: 'mix', m: 'shake' });
  ok('red', { a: 'serve', slot: c.slot }); assert.equal(c.st, 'pay'); assert.equal(sum(c.cash) >= 1350, true);
  // Alleen aanbieden wat te maken is: rum is op, maar er zitten nog twee glazen in de shaker.
  const who = g.customers.person(); assert.equal(p.stock.rum, 0); g.customers.list = [c]; assert.equal(g.customers.pickDrink(who, 'red').mix, 1);
  g.customers.list.push({ side: 'red', plan: { drink: { mix: 1 }, got: { drink: false } } }, { side: 'red', plan: { drink: { mix: 1 }, got: { drink: false } } }); assert.equal(g.customers.pickDrink(who, 'red'), null, 'de laatste twee glazen zijn al beloofd'); g.customers.list = [c];
  ok('red', { a: 'mixDump', m: 'shake' }); assert.equal(g.customers.pickDrink(who, 'red'), null);
  p.stock.cola = 2; assert.equal(g.customers.pickDrink(who, 'red').id, 'cola');
  const mark = (drink) => makeReview(rng(1), { taste: 0.6, dish: { q: 0.9, pack: 'karton', t: 5 }, now: 10, patience: 0.7, wrong: 0, kind: 'gewoon', drink }).grade;
  assert.ok(mark(1) >= mark(undefined));
});

test('inkopen tijdens de verkoop kost een spoedtoeslag', () => {
  const { g, ok, events } = setup('sell'); const p = g.players.red, before = p.money, price = g.day.prices.kip;
  assert.equal(C.rushPrice(400), 500); assert.equal(C.rushPrice(90), 115); assert.equal(C.rushPrice(price) % 5, 0);
  ok('red', { a: 'buy', cart: { kip: 2, karton: 3 } }); assert.equal(p.money, before - 2 * C.rushPrice(price) - 3 * C.rushPrice(g.day.prices.karton)); assert.equal(p.stock.kip, 2);
  assert.ok(C.rushPrice(price) > price); assert.equal(events.findLast((e) => e.type === 'delivery').rush, true); assert.equal(events.find((e) => e.type === 'delivery').rush, false);
  assert.ok(g.act('red', { a: 'buy', cart: { kip: -1 } })); p.money = 100; assert.match(g.act('red', { a: 'buy', cart: { kip: 1 } }), /niet genoeg geld/);
});

test('het menu is ook tijdens de verkoop aan te passen', () => {
  const { g, ok } = setup('sell'); easy(g); const p = g.players.red, c = firstOrder(g), order = structuredClone(c.order);
  ok('red', { a: 'recipe', id: 1, ings: ['tortilla', 'rund', 'ui'], price: 950, name: 'Nieuwe taco' }); assert.deepEqual([p.recipes[0].name, p.recipes[0].price, p.recipes[0].id], ['Nieuwe taco', 950, 1]);
  assert.deepEqual(c.order, order, 'wie al besteld heeft houdt zijn eigen gerecht en prijs');
  ok('red', { a: 'recipe', ings: ['broodje', 'burger', 'kaas', 'sla', 'tomaat'], price: 800 }); assert.deepEqual([p.recipes[1].name, p.recipes[1].classic], ['Cheeseburger', true]);
  ok('red', { a: 'drinkPrice', id: 'limonada', price: 300 }); assert.equal(p.drinkPrices.limonada, 300); assert.ok(g.act('red', { a: 'drinkPrice', id: 'toString', price: 300 })); assert.ok(g.act('red', { a: 'drinkPrice', id: ['cola'], price: 300 }));
  ok('red', { a: 'soldOut', id: 2 }); assert.equal(p.recipes[1].soldOut, true); ok('red', { a: 'delRecipe', id: 1 }); assert.deepEqual(p.recipes.map((r) => r.id), [2]); assert.ok(g.act('red', { a: 'delRecipe', id: 1 }));
  cook(g, ok, order.dish.ings); ok('red', { a: 'serve', slot: c.slot }); assert.equal(c.order.got.dish, true, 'het oude gerecht wordt nog gewoon geserveerd');
  assert.match(g.act('red', { a: 'ready' }), /kan nu niet/);
  for (const m of [{ ings: ['tortilla', 'broodje', 'rund'], price: 700 }, { ings: ['tortilla'], price: 700 }, { ings: ['rund', 'rum'], price: 700 }, { ings: ['rund', 'ijs'], price: 700 }, { ings: ['rund', 'toString'], price: 700 }, { ings: ['rund', 'kip'], price: 705 }, { ings: 'rundkip', price: 700 }, { id: 99, ings: ['rund', 'kip'], price: 700 }, { ings: [['rund'], 'kip'], price: 700 }]) assert.ok(g.act('red', { a: 'recipe', ...m }), JSON.stringify(m));
});

test('bakjes, snijden op het juiste moment en kwaliteit bepalen het cijfer', () => {
  const { g, ok } = setup('prep', { cart: { luxe: 2, ui: 1, kaas: 1, tortilla: 1, broodje: 1 } });
  assert.ok(g.act('red', { a: 'pack', id: 'constructor' })); ok('red', { a: 'pack', id: 'luxe' }); assert.equal(g.players.red.stock.luxe, 1); ok('red', { a: 'plate', i: 0 });
  ok('red', { a: 'fridge' }); ok('red', { a: 'take', id: 'ui' }); ok('red', { a: 'board' }); const on = K(g).board.on;
  for (let i = 0; i < C.CHOPS; i++) { while (!chopHit(g.now - on)) g.tick(0.02); ok('red', { a: 'board', at: 1e9 }); }
  ok('red', { a: 'board' }); assert.equal(K(g).held.q, 1); ok('red', { a: 'bin', i: 0 }); ok('red', { a: 'bin', i: 0 }); ok('red', { a: 'plate', i: 0 });
  // Hoogstens één bodem per gerecht.
  for (const id of ['tortilla', 'broodje']) { ok('red', { a: 'take', id }); ok('red', { a: 'bin', i: free(K(g).bins) }); }
  ok('red', { a: 'bin', i: binOf(K(g), 'tortilla') }); ok('red', { a: 'plate', i: 0 }); ok('red', { a: 'bin', i: binOf(K(g), 'broodje') }); assert.match(g.act('red', { a: 'plate', i: 0 }), /al een bodem/); ok('red', { a: 'trash' });
  ok('red', { a: 'plate', i: 0 }); assert.deepEqual([K(g).held.pack, K(g).held.q, K(g).held.ings], ['luxe', 1, ['ui', 'tortilla']]);
  const d = g.country.ingredients.rund; assert.equal(grillQuality(d, [d.done, d.done]), 1); assert.ok(grillQuality(d, [d.burn, d.burn]) < 0.5);
  const mark = (dish, x = {}) => makeReview(rng(1), { taste: 0.9, dish, now: 10, patience: 0.8, wrong: 0, kind: 'gewoon', ...x }).grade;
  assert.ok(mark({ q: 1, pack: 'luxe', t: 5 }) > mark({ q: 1, pack: null, t: 5 })); assert.ok(mark({ q: 1, pack: 'karton', t: 5 }) > mark({ q: 0.3, pack: 'karton', t: -90 }));
});

test('geld van de tegenstander wordt nooit meegestuurd', () => {
  const { g } = setup('sell'); easy(g); run(g, 60); const p = g.players.red; p.money = 77123; p.stats.revenue = 77124; p.days.push({ profit: 77125, revenue: 77126, served: 2 });
  g.kitchens.red.held = { k: 'cash', cust: 1, coins: [77127] }; g.kitchens.red.till = { total: 77128, paid: 77129 }; g.meta.result = { winner: 'red', profit: { red: 77130, blue: 5 } };
  for (const c of g.customers.list) if (c.side === 'red') Object.assign(c, { paid: 77131, cash: [77132] });
  assert.ok(!/771\d\d/.test(JSON.stringify(g.sections('blue')))); assert.equal(g.sections('red')['p:red'].money, 77123); assert.equal(g.players.red.money, 77123);
  assert.ok(g.customers.list.some((c) => c.side === 'red' && c.order)); for (const [k, v] of Object.entries(g.sections('blue'))) if (k.startsWith('c:') && v.side === 'red') assert.equal(v.order, null);
  for (const v of Object.values(g.sections('red'))) for (const secret of ['person', 'plan', 'taste', 'drinkQ', 'review']) assert.ok(!v || !(secret in v));
  assert.deepEqual(eventFor('blue', { type: 'delivery', side: 'red', total: 5, rush: true }), { type: 'delivery', side: 'red', rush: true });
});

test('betalingen kloppen altijd', () => { const r = rng(2); for (let i = 0; i < 4000; i++) { const t = 50 * (4 + Math.floor(r() * 50)), p = choosePayment(t, r); assert.ok(sum(p) >= t && p.every((c) => C.COINS.includes(c))); } });

test('de catalogus is compleet en in balans', () => {
  assert.deepEqual(Object.keys(COUNTRIES), ['streetfood']); const c = COUNTRIES.streetfood, I = c.ingredients, ids = Object.keys(I);
  const by = (f) => ids.filter((i) => f(I[i])).sort(), list = (s) => s.split(' ').sort();
  assert.deepEqual(by((d) => d.base), list('tortilla pizzabodem broodje pasta rijst friet')); assert.deepEqual(by((d) => d.bake), ['pizzabodem']);
  assert.deepEqual(by((d) => d.prep === 'grill'), list('rund kip burger worst garnalen zalm bacon ei tofu mais')); assert.deepEqual(by((d) => d.prep === 'boil'), list('pasta rijst aardappel')); assert.deepEqual(by((d) => d.prep === 'fry'), ['friet']);
  assert.deepEqual(by((d) => d.prep === 'cut'), list('avocado tomaat ui jalapeno limoen koriander sla komkommer paprika champignon ananas basilicum'));
  assert.deepEqual(by((d) => d.prep === 'none' && d.food !== false && !d.base), list('bonen kaas mozzarella olijven tomatensaus pesto bbqsaus knoflooksaus sriracha'));
  assert.deepEqual(by((d) => d.food === false), list('ijs melk banaan aardbei mango sinaasappel munt siroop kokosmelk koffie bruiswater rum tequila wodka')); assert.deepEqual(by((d) => d.alcohol), list('rum tequila wodka'));
  assert.deepEqual(by((d) => d.drink && d.food !== false), ['ananas', 'limoen']); assert.deepEqual(Object.keys(c.drinks).sort(), list('cola water bier ijsthee limonada'));
  for (const d of Object.values(I)) {
    assert.ok(d.name && d.article && /^#[0-9a-f]{6}$/.test(d.color) && Number.isInteger(d.price) && d.price % 5 === 0 && d.portions >= 1 && d.life > 0, d.name);
    assert.ok(['bodem', 'vlees', 'groente', 'zuivel', 'saus', 'fruit', 'bar'].includes(d.cat) && ['none', 'cut', 'grill', 'boil', 'fry'].includes(d.prep), d.name);
    assert.equal(['grill', 'boil', 'fry'].includes(d.prep), d.done > 0 && d.burn > d.done, d.name); if (d.food === false) assert.ok(d.drink && d.prep === 'none', d.name);
    for (const [f, v] of Object.entries(d.taste)) assert.ok(f in c.flavours && v > 0 && v <= 3, d.name);
  }
  assert.ok(c.classics.length >= 40 && c.cocktails.length >= 12 && c.regions.length >= 6);
  for (const x of c.classics) { assert.ok(validIngredients(c, x.ings) && classicOf(c, x.ings) === x, x.name); const cost = costOf(c, x.ings); assert.ok(cost < 450, `${x.name} kost ${cost}`); }
  for (const form of ['Taco', 'Pizza', 'Broodje', 'Pasta', 'Rijstbowl', 'Friet', 'Bowl']) assert.ok(c.classics.filter((x) => formOf(c, x.ings) === form).length >= 4, form);
  for (const x of c.cocktails) { assert.ok(validMix(c, x.ings) && cocktailOf(c, x.ings, x.m) === x, x.name); assert.ok(costOf(c, x.ings) < 400, x.name); }
  assert.ok(c.cocktails.some((x) => x.m === 'blend') && c.cocktails.some((x) => x.m === 'shake') && c.cocktails.some((x) => !x.ings.some((i) => I[i].alcohol)));
  assert.equal(flavourOf(c, ['tortilla', 'rund']).hartig, 3, 'een bodem zonder smaak telt niet mee'); assert.equal(defaultName(c, ['pasta', 'kip', 'sla']), 'Pasta kip & sla'); assert.equal(defaultName(c, ['kip', 'sla']), 'Bowl kip & sla');
  for (const r of c.regions) {
    assert.ok(r.hints.length >= 2 && r.name); for (const i of [...r.loves, ...r.hates]) assert.ok(ids.includes(i) && I[i].food !== false);
    const good = c.classics.filter((x) => tasteScore(c, x.ings, r) > 0.7), bad = tasteScore(c, ['tortilla', r.hates[0]], r);
    assert.ok(good.length >= 5 && bad < 0.45, `${r.name}: ${good.length} / ${bad}`);
  }
});

test('driedaags festival: winnaar krijgt een punt, sponsor vult aan', () => {
  const { g, both } = setup('sell'); g.players.red.money = 20000; g.players.blue.money = 61000; const seen = new Set();
  for (let i = 0; i < 40 && g.meta.phase !== 'festend'; i++) { seen.add(g.meta.phase); if (g.meta.phase === 'sell') run(g, C.PHASES.sell.time + 5); else both(); }
  assert.deepEqual([...seen].sort(), ['dayend', 'prep', 'sell']); assert.equal(g.players.red.recipes.length, 1, 'het menu blijft tussen de dagen staan');
  assert.equal(g.meta.phase, 'festend'); assert.equal(g.meta.result.winner, 'blue'); assert.equal(g.players.blue.points, 1); assert.equal(g.players.red.days.length, 3);
  const blue = g.players.blue.money; both(); assert.equal(g.meta.day, 1); assert.equal(g.meta.phase, 'prep'); assert.equal(g.players.red.money, 30000); assert.equal(g.players.blue.money, blue); assert.equal(g.players.blue.points, 1);
  assert.equal(g.players.red.recipes.length, 0); run(g, C.PHASES.prep.time + 1); assert.equal(g.meta.phase, 'sell', 'de tijd loopt ook zonder menu door');
});

test('bots spelen hele festivals: goed menu wint, geld klopt', async () => {
  const { playFestival } = await import('./bot.js'); let wins = 0, profit = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const { g } = playFestival(seed, {}, { menu: 'slecht' }); assert.equal(g.meta.phase, 'festend'); if (g.meta.result.winner === 'red') wins++; profit += g.meta.result.profit.red;
    for (const s of C.SIDES) { const p = g.players[s], days = p.days.reduce((a, d) => a + d.revenue - d.bought, 0); assert.equal(p.money - p.startMoney, days, 'saldo = omzet - inkoop'); assert.ok(p.money >= 0 && Number.isInteger(p.money)); }
  }
  assert.ok(wins >= 10, `goed menu wint ${wins} van 12`); assert.ok(profit > 0, 'een goed gerecht levert winst op');
});

test('bots met een cocktail op de kaart verkopen gemixte drankjes zonder fouten', async () => {
  const { playFestival } = await import('./bot.js'); let mixed = 0;
  for (let seed = 1; seed <= 4; seed++) {
    let n = 0; const { g, bots } = playFestival(seed, { mix: { ings: MOJITO, m: 'shake' } }, {}); assert.equal(g.meta.phase, 'festend');
    const bad = bots[0].refused.filter((r) => /mix|drink/.test(r)); assert.deepEqual(bad, []);
    n = g.players.red.stock.rum; mixed += 4 * 3 - n; assert.equal(g.players.red.drinks[0].name, 'Mojito');
  }
  assert.ok(mixed > 0, 'er is rum gebruikt');
});
