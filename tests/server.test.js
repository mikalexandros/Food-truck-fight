import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
process.env.HOLD_MS = '400';
const { startServer } = await import('../server/index.js');
const { newStore, apply } = await import('../shared/game/sync.js');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function client(port, hello) {
  const c = { store: newStore(), got: [], ws: new WebSocket(`ws://localhost:${port}/ws`) };
  c.ws.on('open', () => c.ws.send(JSON.stringify(hello)));
  c.ws.on('message', (d) => { const m = JSON.parse(d); c.got.push(m); if (m.t === 'welcome') Object.assign(c, m); if (m.t === 'state') { if (m.full) c.store = newStore(); apply(c.store, m.d); c.run = m.run; } });
  c.act = (a) => c.ws.send(JSON.stringify({ t: 'act', a }));
  c.until = async (f) => { for (let i = 0; i < 150; i++) { if (f(c)) return c; await wait(10); } throw new Error(`wacht op ${f}; kreeg ${JSON.stringify(c.got.slice(-3))}`); };
  return c;
}

test('twee spelers zien dezelfde stand zonder elkaars geld, derde wordt geweigerd', async (t) => {
  const s = await startServer(0); t.after(() => s.close());
  const a = await client(s.port, { t: 'create', name: 'Ana<script>' }).until((c) => c.code); assert.equal(a.side, 'red'); assert.match(a.code, /^[A-Z]{4}$/);
  const b = await client(s.port, { t: 'join', code: a.code.toLowerCase(), name: 'Bo' }).until((c) => c.code); assert.equal(b.side, 'blue');
  await client(s.port, { t: 'join', code: a.code }).until((c) => c.got.some((m) => m.t === 'error' && /vol/.test(m.m)));
  await client(s.port, { t: 'join', code: 'ZZZZ' }).until((c) => c.got.some((m) => m.t === 'error'));
  assert.equal(a.store.meta.country, 'streetfood');
  a.act({ a: 'ready' }); b.act({ a: 'ready' }); await a.until((c) => c.store.meta.phase === 'prep'); assert.equal(a.store.p.red.name, 'Anascript'); await b.until((c) => c.store.meta.phase === 'prep');
  assert.equal(a.store.k.red.bins.length, 12); assert.deepEqual(a.store.k.red.mixers, { blend: null, shake: null }); assert.ok(a.store.day.prices.pizzabodem > 0 && a.store.day.hints.length);
  a.act({ a: 'buy', cart: { rund: 2 } }); await b.until((c) => c.store.p.red.stock.rund === 2);
  for (const junk of ['{', 'null', '[]', '{"t":"act"}', '{"t":"act","a":{"a":"__proto__"}}', '{"t":"pose","p":[1]}', '{"t":"act","a":{"a":"bin","i":"0"}}', '{"t":"act","a":{"a":"mix","m":"constructor"}}', '{"t":"act","a":{"a":"drink","ings":{"length":2},"m":"blend","price":500}}', '{"t":"act","a":{"a":"cook","st":"__proto__","i":0}}']) a.ws.send(junk);
  a.act({ a: 'buy', cart: { rund: -5 } }); await a.until((c) => c.got.some((m) => m.t === 'refuse')); await wait(80);
  assert.deepEqual(a.store.meta, b.store.meta);
  assert.equal(b.store.p.red.money, null); assert.equal(a.store.p.blue.money, null); assert.ok(a.store.p.red.money < 50000); // geld van de ander is geheim
  assert.ok(!b.got.some((m) => m.t === 'ev' && m.e.type === 'delivery' && 'total' in m.e));
  a.act({ a: 'recipe', ings: ['tortilla', 'rund'], price: 700 }); a.act({ a: 'drink', ings: ['banaan', 'melk', 'ijs'], m: 'blend', price: 450 });
  await b.until((c) => c.store.p.red.recipes.length === 1 && c.store.p.red.drinks[0]?.name === 'Bananenmilkshake');
});

test('wegvallen pauzeert, terugkeren hervat, te lang weg stopt', async (t) => {
  const s = await startServer(0); t.after(() => s.close());
  const a = await client(s.port, { t: 'create', name: 'A' }).until((c) => c.code), b = await client(s.port, { t: 'join', code: a.code, name: 'B' }).until((c) => c.code);
  a.act({ a: 'ready' }); b.act({ a: 'ready' }); await a.until((c) => c.store.meta.phase === 'prep');
  b.ws.terminate(); await a.until((c) => c.got.at(-1).run === false || c.run === false);
  const game = s.rooms.get(a.code).game, frozen = game.now; await wait(120); assert.equal(game.now, frozen);
  const b2 = await client(s.port, { t: 'join', code: a.code, token: b.token }).until((c) => c.code); assert.equal(b2.side, 'blue'); assert.equal(b2.store.p.blue?.name ?? 'B', 'B'); await wait(120); assert.ok(game.now > frozen);
  b2.ws.terminate(); await a.until((c) => c.got.some((m) => m.t === 'closed')); await wait(80); assert.equal(s.rooms.map.size, 0);
});

test('statische bestanden blijven binnen dist', async (t) => {
  const s = await startServer(0); t.after(() => s.close());
  assert.equal((await fetch(`http://localhost:${s.port}/health`)).status, 200);
  for (const p of ['/..%2fpackage.json', '/%2e%2e/%2e%2e/etc/passwd', '/%00', '/%']) assert.ok((await fetch(`http://localhost:${s.port}${p}`)).status >= 400, p);
});
