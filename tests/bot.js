import { Game } from '../shared/game/game.js';
import * as C from '../shared/config.js';
import { makeCoins } from '../shared/game/pay.js';
import { doneness, cookTimes, freshLeft, bakedTime, binOf, mixReady } from '../shared/game/kitchen.js';
import { tasteScore, needsBake, sameSet } from '../shared/game/recipes.js';

/** Speelt met dezelfde acties als een mens: één handeling per `pace` seconden. */
export class Bot {
  constructor(game, side, { pace = 0.8, menu = 'slim', price = 900, stockFor = 20, pack = 'karton', mix = null, mixPrice = 600 } = {}) { Object.assign(this, { g: game, side, pace, menu, price, stockFor, pack, mix, mixPrice, next: 0, refused: [] }); }
  act(a) { const e = this.g.act(this.side, a); if (e) this.refused.push(`${JSON.stringify(a)}: ${e}`); return !e; }
  get p() { return this.g.players[this.side]; } get k() { return this.g.kitchens[this.side]; }
  pick() { const c = this.g.country, d = this.g.day, who = { prefs: d.prefs, loves: d.loves, hates: [] }; const l = [...c.classics].sort((a, b) => tasteScore(c, b.ings, who) - tasteScore(c, a.ings, who)); return (this.menu === 'slim' ? l.slice(0, 1) : l.slice(-1)).map((x) => x.ings); }
  /** Inkooplijst voor het menu van vandaag. */
  cart() {
    const c = this.g.country, p = this.p, cart = {};
    for (const ings of this.pick()) for (const i of ings) { const need = Math.ceil(this.stockFor / c.ingredients[i].portions) - (p.stock[i] ?? 0); if (need > 0) cart[i] = need; }
    for (const d of ['cola', 'water', 'limonada']) if ((p.stock[d] ?? 0) < 4) cart[d] = 4;
    if (this.mix) for (const i of this.mix.ings) if ((p.stock[i] ?? 0) < 4) cart[i] = 4;
    if ((p.stock[this.pack] ?? 0) < 10) cart[this.pack] = 12;
    return cart;
  }
  step() {
    const g = this.g, ph = g.meta.phase, p = this.p; if (g.now < this.next) return; this.next = g.now + this.pace;
    if (ph === 'prep') {
      if (this.set !== `${g.meta.festival}.${g.meta.day}`) {
        this.set = `${g.meta.festival}.${g.meta.day}`; for (const r of [...p.recipes]) this.act({ a: 'delRecipe', id: r.id });
        for (const ings of this.pick()) this.act({ a: 'recipe', ings, price: this.price });
        if (this.mix && !p.drinks.length) this.act({ a: 'drink', ...this.mix, price: this.mixPrice });
        const cart = this.cart(); if (Object.keys(cart).length) this.act({ a: 'buy', cart }); return;
      }
      if (!p.ready) { if (this.cook()) return; this.act({ a: 'ready' }); } return;
    }
    if (ph === 'sell') {
      if (!p.hatch) return this.act({ a: 'hatch' });
      for (const r of p.recipes) { const out = r.ings.some((i) => !(p.stock[i] > 0) && (this.k.bins[binOf(this.k, i)]?.n ?? 0) < 2 && this.k.held?.ing !== i && this.k.board?.ing !== i && ![...this.k.grill, ...this.k.pots, ...this.k.fryer].some((x) => x?.ing === i)); if (out !== r.soldOut) return this.act({ a: 'soldOut', id: r.id }); }
      return this.serve() || this.cook();
    }
    if (!p.ready) this.act({ a: 'ready' });
  }
  wants(o, h) { return o.order.drink && !o.order.got.drink && (h.ings ? o.order.drink.mix != null && h.m === o.order.drink.m && sameSet(h.ings, o.order.drink.ings) : h.id === o.order.drink.id); }
  serve() {
    const g = this.g, c = g.country, p0 = this.p, k = this.k, h = k.held, mine = g.customers.list.filter((x) => x.side === this.side && x.slot != null && x.st !== 'leave' && g.now >= x.arrive).sort((a, b) => a.until - b.until);
    if (h?.k === 'cash') return this.act({ a: 'till' });
    const ch = mine.find((x) => x.st === 'change'); if (h?.k === 'change') return ch ? this.act({ a: 'serve', slot: ch.slot }) : this.act({ a: 'till' });
    if (h?.k === 'pack') return this.act({ a: 'pack', id: h.id });
    if (h?.k === 'dish') {
      if (needsBake(c, h.ings) && h.baked == null) { const i = k.oven.findIndex((x) => !x); return i < 0 ? true : this.act({ a: 'oven', i }); }
      const x = mine.find((m) => m.st === 'order' && !m.order.got.dish && sameSet(m.order.dish.ings, h.ings)); return this.act(x && !h.spoiled && !h.burnt ? { a: 'serve', slot: x.slot } : { a: 'trash' });
    }
    if (h?.k === 'drink') { const x = mine.find((m) => m.st === 'order' && this.wants(m, h)); return this.act(x ? { a: 'serve', slot: x.slot } : h.id ? { a: 'take', id: h.id } : { a: 'trash' }); }
    if (h) return false;
    if (ch) { for (const v of makeCoins(ch.paid - ch.order.total - ch.given)) this.act({ a: 'coin', v }); this.next += 0.5; return true; }
    const pay = mine.find((x) => x.st === 'pay' && x.cash.length); if (pay) return this.act({ a: 'serve', slot: pay.slot });
    const ov = k.oven.findIndex((x) => x && bakedTime(x, g.now) >= C.BAKE.done + 0.5); if (ov >= 0) return this.act({ a: 'oven', i: ov });
    const o = mine.find((x) => x.st === 'order'); if (!o) return false;
    if (o.order.got.dish && !o.order.got.drink) return this.pour(o.order.drink);
    if (k.oven.some((x) => x && sameSet(x.ings, o.order.dish.ings))) return o.order.drink && !o.order.got.drink ? this.pour(o.order.drink) : false;
    const pl = k.plates[0]; if (pl && !pl.ings.every((i) => o.order.dish.ings.includes(i))) { this.act({ a: 'plate', i: 0 }); return true; }
    const box = !pl && Object.keys(C.PACKS).find((i) => p0.stock[i] > 0); if (box && this.act({ a: 'pack', id: box })) return this.act({ a: 'plate', i: 0 });
    const miss = o.order.dish.ings.filter((i) => !pl?.ings.includes(i)); if (!miss.length) return this.act({ a: 'plate', i: 0 });
    const ready = miss.map((i) => binOf(k, i)).find((i) => i >= 0 && freshLeft(k.bins[i], g.now) > 0); if (ready == null) return false;
    if (this.act({ a: 'bin', i: ready })) { this.next += this.pace; return this.act({ a: 'plate', i: 0 }); } return true;
  }
  /** Drankje pakken of mixen voor een klant. */
  pour(d) {
    const k = this.k, p = this.p;
    if (d.mix == null) { if (!k.fridge) return this.act({ a: 'fridge' }); return p.stock[d.id] > 0 && this.act({ a: 'take', id: d.id }); }
    const x = k.mixers[d.m];
    if (x && !sameSet(x.ings, d.ings) && x.st !== 'fill') return this.act({ a: 'mixDump', m: d.m });
    if (x && x.st !== 'fill') return mixReady(x, this.g.now) ? this.act({ a: 'mix', m: d.m }) : true;
    const need = d.ings.find((i) => !x?.ings.includes(i)); if (!need) return this.act({ a: 'mix', m: d.m });
    if (!k.fridge) return this.act({ a: 'fridge' });
    if (!this.act({ a: 'take', id: need })) return false; this.next += this.pace; return this.act({ a: 'mix', m: d.m });
  }
  cook() {
    const { g, k, p } = this, c = g.country, h = k.held; if (!k.fridge) return this.act({ a: 'fridge' });
    if (h?.k === 'batch') return this.act({ a: 'trash' });
    if (h?.k === 'unit') {
      const d = c.ingredients[h.ing], at = binOf(k, h.ing), room = (k.bins[at]?.n ?? 0) + d.portions <= C.BIN_MAX, free = (l) => l.findIndex((x) => !x);
      if (d.prep === 'cut' && !h.cut) return this.act({ a: 'board' });
      if (['grill', 'boil', 'fry'].includes(d.prep)) { const s = doneness(d, h.cook); if (s === 'burnt') return this.act({ a: 'trash' }); if (s === 'raw') return this.act(d.prep === 'grill' ? { a: 'grill', i: free(k.grill) } : d.prep === 'boil' ? { a: 'cook', st: 'pot', i: free(k.pots) } : { a: 'cook', st: 'fryer', i: free(k.fryer) }); }
      const i = at >= 0 ? at : free(k.bins); return this.act(room && i >= 0 ? { a: 'bin', i } : { a: 'trash' });
    }
    if (h) return false;
    for (const [i, x] of k.grill.entries()) if (x) { const d = c.ingredients[x.ing], t = cookTimes(x, g.now); if (t[x.side] >= d.done) return this.act({ a: 'grill', i }); }
    for (const [st, l] of [['pot', k.pots], ['fryer', k.fryer]]) for (const [i, x] of l.entries()) if (x && cookTimes(x, g.now)[0] >= c.ingredients[x.ing].done) return this.act({ a: 'cook', st, i });
    if (k.board) return this.act({ a: 'board' });
    for (const [i, b] of k.bins.entries()) if (b && freshLeft(b, g.now) <= 0) return this.act({ a: 'bin', i });
    for (const i of new Set(p.recipes.flatMap((r) => r.ings))) {
      const d = c.ingredients[i], busy = [...k.grill, ...k.pots, ...k.fryer].filter((x) => x?.ing === i).length * d.portions, have = (k.bins[binOf(k, i)]?.n ?? 0) + busy;
      const full = d.prep === 'boil' ? k.pots.every(Boolean) : d.prep === 'fry' ? k.fryer.every(Boolean) : d.prep === 'grill' && k.grill.every(Boolean);
      if (have < 4 && p.stock[i] > 0 && !full) return this.act({ a: 'take', id: i });
    }
    return false;
  }
}
export function playFestival(seed, a = {}, b = {}) {
  const g = new Game({ seed }), bots = [new Bot(g, 'red', a), new Bot(g, 'blue', b)]; g.join('red', 'A'); g.join('blue', 'B'); let n = 0;
  g.act('red', { a: 'ready' }); g.act('blue', { a: 'ready' });
  while (g.meta.phase !== 'festend' && n++ < 80000) { g.tick(0.05); bots.forEach((x) => x.step()); }
  return { g, bots };
}
const MOJITO = { ings: ['rum', 'limoen', 'munt', 'bruiswater'], m: 'shake' };
if (typeof process !== 'undefined' && process.argv[1]?.endsWith('bot.js')) for (const [name, a, b] of [['slim v slim', {}, {}], ['slim v slecht menu', {}, { menu: 'slecht' }], ['goedkoop 600 v 900', { price: 600 }, {}], ['900 v 1250', {}, { price: 1250 }], ['snel v traag', { pace: 0.5 }, { pace: 1.3 }], ['mojito v zonder', { mix: MOJITO }, {}]]) for (const seed of [1, 2, 3]) {
  const { g, bots } = playFestival(seed, a, b), f = (s) => g.players[s].days.map((d) => `${(d.profit / 100).toFixed(0)}€/${d.served}h/${(d.gradeSum / (d.marks || 1)).toFixed(1)}c/${d.lost}w/${d.angry}b`).join(' '); console.log(name.padEnd(20), seed, '|', f('red'), '|', f('blue'), '|', g.meta.result?.winner, [...new Set(bots.flatMap((x) => x.refused.map((r) => r.replace(/\d+/g, '#'))))].slice(0, 3).join(' ; '));
}
