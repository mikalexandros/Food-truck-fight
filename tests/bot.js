import { Game } from '../shared/game/game.js';
import * as C from '../shared/config.js';
import { makeCoins, sum } from '../shared/game/pay.js';
import { doneness, cookTimes, freshLeft } from '../shared/game/kitchen.js';
import { tasteScore } from '../shared/game/recipes.js';

/** Speelt met dezelfde acties als een mens: één handeling per `pace` seconden. */
export class Bot {
  constructor(game, side, { pace = 0.8, menu = 'slim', price = 900, stockFor = 20, pack = 'karton' } = {}) { Object.assign(this, { g: game, side, pace, menu, price, stockFor, pack, next: 0, refused: [] }); }
  act(a) { const e = this.g.act(this.side, a); if (e) this.refused.push(`${JSON.stringify(a)}: ${e}`); return !e; }
  get p() { return this.g.players[this.side]; } get k() { return this.g.kitchens[this.side]; }
  pick() { const c = this.g.country, d = this.g.day; const l = [...c.classics].sort((a, b) => tasteScore(c, b.ings, { prefs: d.prefs, loves: d.loves, hates: [] }) - tasteScore(c, a.ings, { prefs: d.prefs, loves: d.loves, hates: [] })); return (this.menu === 'slim' ? l.slice(0, 1) : l.slice(-1)).map((x) => x.ings); }
  step() {
    const g = this.g, ph = g.meta.phase, p = this.p, c = g.country; if (g.now < this.next) return; this.next = g.now + this.pace;
    if (ph === 'shop' && !p.ready) { const cart = {}; for (const ings of this.pick()) for (const i of ings) { const need = Math.ceil(this.stockFor / c.ingredients[i].portions) - (p.stock[i] ?? 0); if (need > 0) cart[i] = need; } for (const d in c.drinks) if ((p.stock[d] ?? 0) < 4) cart[d] = 4; if ((p.stock[this.pack] ?? 0) < 10) cart[this.pack] = 12; if (Object.keys(cart).length) this.act({ a: 'buy', cart }); return this.act({ a: 'ready' }); }
    if (ph === 'prep') { if (!this.set || this.set !== g.meta.day) { this.set = g.meta.day; for (const r of [...p.recipes]) this.act({ a: 'delRecipe', id: r.id }); for (const ings of this.pick()) this.act({ a: 'recipe', ings, price: this.price }); return; } if (!p.ready) { if (this.cook()) return; this.act({ a: 'ready' }); } return; }
    if (ph === 'sell') { if (!p.hatch) return this.act({ a: 'hatch' }); for (const r of p.recipes) { const out = r.ings.some((i) => !(p.stock[i] > 0) && (this.k.bins[i]?.n ?? 0) < 2 && this.k.held?.ing !== i && this.k.board?.ing !== i && !this.k.grill.some((x) => x?.ing === i)); if (out !== r.soldOut) return this.act({ a: 'soldOut', id: r.id }); } return this.serve() || this.cook(); }
    if (!p.ready && ph !== 'shop') this.act({ a: 'ready' });
  }
  serve() {
    const p0 = this.p, k = this.k, h = k.held, mine = this.g.customers.list.filter((x) => x.side === this.side && x.slot != null && x.st !== 'leave' && this.g.now >= x.arrive).sort((a, b) => a.until - b.until);
    if (h?.k === 'cash') return this.act({ a: 'till' });
    const ch = mine.find((x) => x.st === 'change'); if (h?.k === 'change') return ch ? this.act({ a: 'serve', slot: ch.slot }) : this.act({ a: 'till' });
    if (h?.k === 'pack') return this.act({ a: 'pack', id: h.id });
    if (h?.k === 'dish') { const x = mine.find((m) => m.st === 'order' && !m.order.got.dish && m.order.dish.ings.length === h.ings.length && m.order.dish.ings.every((i) => h.ings.includes(i))); return this.act(x && !h.spoiled ? { a: 'serve', slot: x.slot } : { a: 'trash' }); }
    if (h?.k === 'drink') { const x = mine.find((m) => m.st === 'order' && !m.order.got.drink && m.order.drink === h.id); return this.act(x ? { a: 'serve', slot: x.slot } : { a: 'take', id: h.id }); }
    if (h) return false;
    if (ch) { for (const v of makeCoins(ch.paid - ch.order.total - ch.given)) this.act({ a: 'coin', v }); this.next += 0.5 * sum([1]); return true; }
    const pay = mine.find((x) => x.st === 'pay' && x.cash.length); if (pay) return this.act({ a: 'serve', slot: pay.slot });
    const o = mine.find((x) => x.st === 'order'); if (!o) return false;
    if (o.order.got.dish && !o.order.got.drink) { if (!k.fridge) return this.act({ a: 'fridge' }); return this.p.stock[o.order.drink] > 0 && this.act({ a: 'take', id: o.order.drink }); }
    const pl = k.plates[0]; if (pl && !pl.ings.every((i) => o.order.dish.ings.includes(i))) { this.act({ a: 'plate', i: 0 }); return true; }
    const box = !pl && Object.keys(C.PACKS).find((i) => p0.stock[i] > 0); if (box && this.act({ a: 'pack', id: box })) return this.act({ a: 'plate', i: 0 });
    const miss = o.order.dish.ings.filter((i) => !pl?.ings.includes(i)); if (!miss.length) return this.act({ a: 'plate', i: 0 });
    const ready = miss.find((i) => k.bins[i] && freshLeft(k.bins[i], this.g.now) > 0); if (!ready) return false; this.want = 0; if (this.act({ a: 'bin', ing: ready })) { this.next += this.pace; return this.act({ a: 'plate', i: 0 }); } return true;
  }
  cook() {
    const { g, k, p } = this, c = g.country, h = k.held; if (!k.fridge) return this.act({ a: 'fridge' });
    if (h?.k === 'batch') return this.act({ a: 'trash' });
    if (h?.k === 'unit') { const d = c.ingredients[h.ing], room = (k.bins[h.ing]?.n ?? 0) + d.portions <= C.BIN_MAX; if (d.prep === 'cut' && !h.cut) return this.act({ a: 'board' }); if (d.prep === 'grill') { const s = doneness(d, h.cook); if (s === 'burnt') return this.act({ a: 'trash' }); if (s === 'raw') return this.act({ a: 'grill', i: k.grill.findIndex((x) => !x) }); } return this.act(room ? { a: 'bin', ing: h.ing } : { a: 'trash' }); }
    if (h) return false;
    for (const [i, x] of k.grill.entries()) if (x) { const d = c.ingredients[x.ing], t = cookTimes(x, g.now); if (t[x.side] >= d.done) return this.act({ a: 'grill', i }); }
    if (k.board) return this.act({ a: 'board' });
    for (const [i, b] of Object.entries(k.bins)) if (freshLeft(b, g.now) <= 0) return this.act({ a: 'bin', ing: i });
    for (const i of new Set(p.recipes.flatMap((r) => r.ings))) { const d = c.ingredients[i], grilling = k.grill.filter((x) => x?.ing === i).length * d.portions, have = (k.bins[i]?.n ?? 0) + grilling; if (have < 4 && p.stock[i] > 0) return this.act({ a: 'take', id: i }); }
    return false;
  }
}
export function playFestival(seed, a = {}, b = {}) {
  const g = new Game({ seed }), bots = [new Bot(g, 'red', a), new Bot(g, 'blue', b)]; g.join('red', 'A'); g.join('blue', 'B'); let n = 0;
  g.act('red', { a: 'ready' }); g.act('blue', { a: 'ready' });
  while (g.meta.phase !== 'festend' && n++ < 60000) { g.tick(0.05); bots.forEach((x) => x.step()); }
  return { g, bots };
}
if (typeof process !== 'undefined' && process.argv[1]?.endsWith('bot.js')) for (const [name, a, b] of [['slim v slim', {}, {}], ['slim v slecht menu', {}, { menu: 'slecht' }], ['goedkoop 600 v 900', { price: 600 }, {}], ['900 v 1250', {}, { price: 1250 }], ['snel v traag', { pace: 0.5 }, { pace: 1.3 }]]) for (const seed of [1, 2, 3]) {
  const { g, bots } = playFestival(seed, a, b), f = (s) => g.players[s].days.map((d) => `${(d.profit / 100).toFixed(0)}€/${d.served}h/${(d.gradeSum / (d.marks || 1)).toFixed(1)}c/${d.lost}w/${d.angry}b`).join(' '); console.log(name.padEnd(20), seed, '|', f('red'), '|', f('blue'), '|', g.meta.result?.winner, [...new Set(bots.flatMap((x) => x.refused.map((r) => r.replace(/\d+/g, '#'))))].slice(0, 3).join(' ; '));
}
