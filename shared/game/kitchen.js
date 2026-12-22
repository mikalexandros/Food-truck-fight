import * as C from '../config.js';
import { refuse } from './refuse.js';
import { chopHit, grillQuality, round2 } from './quality.js';

/**
 * Keuken van één truck. Tijdsafhankelijke zaken worden als tijdstempel bewaard
 * (`t` = moment waarop de klok begon te lopen), zodat de stand alleen verandert als er iets gebeurt.
 *
 * In de hand (`held`):
 *   {k:'unit', ing, fresh, t, cut, cook:[a,b]}   ingrediënt uit de koelkast
 *   {k:'portion', ing, fresh, t}                 portie uit een bakje
 *   {k:'batch', ing, n}                          bedorven inhoud van een bakje
 *   {k:'pack', id}                               leeg bakje
 *   {k:'dish', ings, spoiled, q, pack, t}        gerecht: q = kookkwaliteit, pack = bakje of null (servet), t = klaar sinds
 *   {k:'drink', id}                              drankje
 *   {k:'cash', cust, coins} / {k:'change', coins}
 */
export function newKitchen() {
  return { held: null, fridge: false, board: null, grill: Array(C.GRILL_SLOTS).fill(null), bins: {}, plates: Array(C.PLATES).fill(null), spots: Array(C.SPOTS).fill(null), till: null };
}
export function clearKitchen(k) { Object.assign(k, newKitchen()); }

/** Resterende versheid in seconden. */
export const freshLeft = (item, now) => item.fresh - (now - item.t);
/** Gaartijd per kant [a,b] van iets op de grill. */
export function cookTimes(item, now) {
  const c = [...item.cook];
  if (item.side != null) c[item.side] += now - item.on;
  return c;
}
/** 'raw' | 'done' | 'burnt' */
export function doneness(def, cook) {
  if (cook.some((s) => s > def.burn)) return 'burnt';
  return cook.every((s) => s >= def.done) ? 'done' : 'raw';
}

const kitchenOpen = (g) => { if (!['prep', 'sell'].includes(g.meta.phase)) refuse('De keuken is nu dicht'); };
const slot = (list, i) => (Number.isInteger(i) && i >= 0 && i < list.length ? i : refuse('Ongeldige plek'));
const def = (g, ing) => g.country.ingredients[ing];
const act = (fn) => (g, side, msg) => { kitchenOpen(g); fn(g, g.kitchens[side], msg, side); };

export const KITCHEN_ACTIONS = {
  fridge: act((g, k, m, side) => { k.fridge = !k.fridge; g.emit('fridge', { side, open: k.fridge }); }),

  /** Pak iets uit de open koelkast, of zet het onaangebroken terug. */
  take: act((g, k, { id }, side) => {
    const p = g.players[side], c = g.country;
    if (!k.fridge) refuse('Doe eerst de koelkast open');
    const isDrink = Object.hasOwn(c.drinks, String(id));
    if (!isDrink && !Object.hasOwn(c.ingredients, String(id))) refuse('Onbekend product');
    const h = k.held;
    if (h) {
      const same = (h.k === 'drink' && h.id === id) || (h.k === 'unit' && h.ing === id && !h.cut && h.cook[0] + h.cook[1] === 0);
      if (!same) refuse('Je hebt je handen vol');
      if (h.k === 'unit' && freshLeft(h, g.now) <= 0) refuse('Dit is bedorven, gooi het weg');
      p.stock[id] = (p.stock[id] ?? 0) + 1; k.held = null; g.emit('put', { side }); return;
    }
    if (!(p.stock[id] > 0)) refuse('Dit is op');
    p.stock[id]--;
    k.held = isDrink ? { k: 'drink', id } : { k: 'unit', ing: id, fresh: def(g, id).life, t: g.now, cut: false, cook: [0, 0] };
    g.emit('pick', { side });
  }),

  /** Snijplank: neerleggen, snijden, oppakken. */
  board: act((g, k, m, side) => {
    const h = k.held, b = k.board;
    if (h) {
      if (h.k !== 'unit') refuse('Dit hoort niet op de snijplank');
      if (def(g, h.ing).prep !== 'cut') refuse(`${def(g, h.ing).name} hoef je niet te snijden`);
      if (h.cut) refuse('Dit is al gesneden');
      if (b) refuse('De snijplank is bezet');
      k.board = { ...h, chops: 0, hits: 0, on: g.now }; k.held = null; g.emit('put', { side }); return;
    }
    if (!b) refuse('Leg eerst iets op de snijplank');
    if (!b.cut) {
      // Snijd op het juiste moment voor nette plakjes. Een beetje netwerkvertraging mag.
      const at = Number.isFinite(m.at) && Math.abs(m.at - g.now) < 0.4 ? m.at : g.now, hit = chopHit(at - b.on);
      b.chops++; if (hit) b.hits++;
      if (b.chops >= C.CHOPS) { b.cut = true; b.q = round2(0.4 + 0.6 * (b.hits / C.CHOPS)); }
      g.emit('chop', { side, done: b.cut, hit, q: b.q }); return;
    }
    const { chops, hits, on, ...item } = b; k.held = item; k.board = null; g.emit('pick', { side });
  }),

  /** Grill: neerleggen, één keer omdraaien, eraf halen. */
  grill: act((g, k, { i }, side) => {
    slot(k.grill, i);
    const h = k.held, it = k.grill[i];
    if (h) {
      if (h.k !== 'unit' || def(g, h.ing).prep !== 'grill') refuse('Dit hoort niet op de grill');
      if (it) refuse('Die plek is bezet');
      if (freshLeft(h, g.now) <= 0) refuse('Dit is bedorven, gooi het weg');
      // Leg een half gegaard stuk weer op de kant die nog niet klaar is.
      const side0 = h.cook[0] >= def(g, h.ing).done && h.cook[1] < def(g, h.ing).done ? 1 : 0;
      k.grill[i] = { ...h, side: side0, on: g.now }; k.held = null; g.emit('grillOn', { side }); return;
    }
    if (!it) refuse('Pak eerst iets voor op de grill');
    const cook = cookTimes(it, g.now);
    if (it.side === 0 && doneness(def(g, it.ing), cook) !== 'burnt') { Object.assign(it, { cook, side: 1, on: g.now }); g.emit('flip', { side }); return; }
    const { side: _s, on: _o, ...item } = it;
    k.held = { ...item, cook }; k.grill[i] = null; g.emit('pick', { side });
    if (doneness(def(g, it.ing), cook) === 'done') g.emit('grilled', { side, q: round2(grillQuality(def(g, it.ing), cook)) });
  }),

  /** Bakjes: vul met klaargemaakt ingrediënt of pak een portie. */
  bin: act((g, k, { ing }, side) => {
    if (!Object.hasOwn(g.country.ingredients, String(ing))) refuse('Onbekend bakje');
    const d = def(g, ing), h = k.held, bin = k.bins[ing];
    if (h) {
      if (h.k !== 'unit' && h.k !== 'portion') refuse('Je hebt je handen vol');
      if (h.ing !== ing) refuse(`Dit is het bakje voor ${d.article}`);
      if (freshLeft(h, g.now) <= 0) refuse('Dit is bedorven, gooi het weg');
      let n = 1, q = h.q ?? 1;
      if (h.k === 'unit') {
        n = d.portions;
        if (d.prep === 'cut' && !h.cut) refuse('Snijd dit eerst op de snijplank');
        if (d.prep === 'grill') { const s = doneness(d, h.cook); if (s === 'raw') refuse('Dit is nog niet gaar'); if (s === 'burnt') refuse('Verbrand! Gooi het weg'); q = grillQuality(d, h.cook); }
      }
      const left = bin ? freshLeft(bin, g.now) : 0;
      if (bin && left <= 0) refuse('Gooi eerst de bedorven inhoud weg');
      if ((bin?.n ?? 0) + n > C.BIN_MAX) refuse('Dit bakje zit vol');
      const total = (bin?.n ?? 0) + n;
      k.bins[ing] = { n: total, fresh: ((bin?.n ?? 0) * left + n * freshLeft(h, g.now)) / total, t: g.now, q: round2(((bin?.n ?? 0) * (bin?.q ?? 1) + n * q) / total) };
      k.held = null; g.emit('put', { side }); return;
    }
    if (!bin) refuse(`Er zit nog geen ${d.article} in dit bakje`);
    const left = freshLeft(bin, g.now);
    if (left <= 0) { k.held = { k: 'batch', ing, n: bin.n }; delete k.bins[ing]; g.emit('pick', { side }); return; }
    k.held = { k: 'portion', ing, fresh: left, t: g.now, q: bin.q };
    if (--bin.n <= 0) delete k.bins[ing];
    g.emit('pick', { side });
  }),

  /** Opbouwen: portie op een schaaltje leggen, of het gerecht oppakken. */
  plate: act((g, k, { i }, side) => {
    slot(k.plates, i);
    const h = k.held, pl = k.plates[i];
    if (h?.k === 'pack') {
      if (pl?.pack) refuse('Hier staat al een bakje');
      k.plates[i] = pl ? { ...pl, pack: h.id } : { ings: [], spoiled: false, q: 1, pack: h.id, t: null };
      k.held = null; g.emit('put', { side }); return;
    }
    if (h?.k === 'portion') {
      if (pl?.ings.includes(h.ing)) refuse(`Er ligt al ${def(g, h.ing).article} op`);
      if (pl && pl.ings.length >= C.RECIPE_MAX) refuse('Dit gerecht is vol');
      const spoiled = freshLeft(h, g.now) <= 0;
      const old = pl?.ings.length ?? 0;
      k.plates[i] = { ings: [...(pl?.ings ?? []), h.ing], spoiled: !!pl?.spoiled || spoiled, q: round2(((pl?.q ?? 1) * old + (h.q ?? 1)) / (old + 1)), pack: pl?.pack ?? null, t: pl?.t ?? g.now };
      k.held = null; g.emit('build', { side }); return;
    }
    if (h?.k === 'dish' && !pl) { const { k: _k, ...dish } = h; k.plates[i] = dish; k.held = null; g.emit('put', { side }); return; }
    if (h) refuse(h.k === 'unit' ? 'Doe dit eerst in het juiste bakje' : 'Dit kan hier niet');
    if (!pl) refuse('Pak een portie uit een bakje om te beginnen');
    k.held = pl.ings.length ? { k: 'dish', ...pl } : { k: 'pack', id: pl.pack }; k.plates[i] = null; g.emit('pick', { side });
  }),

  /** Bakjesrek: pak een leeg bakje of zet het terug. */
  pack: act((g, k, { id }, side) => {
    if (!Object.hasOwn(C.PACKS, String(id))) refuse('Onbekend bakje');
    const p = g.players[side], h = k.held;
    if (h) { if (h.k !== 'pack' || h.id !== id) refuse('Je hebt je handen vol'); p.stock[id] = (p.stock[id] ?? 0) + 1; k.held = null; g.emit('put', { side }); return; }
    if (!(p.stock[id] > 0)) refuse('Deze bakjes zijn op');
    p.stock[id]--; k.held = { k: 'pack', id }; g.emit('pick', { side });
  }),

  /** Vrije plek op het werkblad. */
  spot: act((g, k, { i }, side) => {
    slot(k.spots, i);
    if (k.held && k.spots[i]) refuse('Die plek is bezet');
    if (!k.held && !k.spots[i]) refuse('Hier kun je iets neerzetten');
    if (k.held && ['cash', 'change'].includes(k.held.k)) refuse('Geld hoort in de kassa');
    [k.held, k.spots[i]] = [k.spots[i], k.held];
    g.emit(k.held ? 'pick' : 'put', { side });
  }),

  trash: act((g, k, m, side) => {
    if (!k.held) refuse('Je hebt niets om weg te gooien');
    if (['cash', 'change'].includes(k.held.k)) refuse('Geld gooi je niet weg!');
    k.held = null; g.players[side].stats.wasted++; g.emit('trash', { side });
  }),

  /** Kassa: stop ontvangen geld erin, of leg het wisselgeld terug. */
  till: act((g, k, m, side) => {
    const h = k.held;
    if (h?.k === 'change') { k.held = null; g.emit('coin', { side }); return; }
    if (h?.k !== 'cash') refuse('Pak eerst het geld van een klant');
    g.customers.deposit(side, k, h);
  }),
  /** Pak een biljet of munt uit de la. */
  coin: act((g, k, { v }, side) => {
    if (!C.COINS.includes(v)) refuse('Onbekende munt');
    if (!k.till) refuse('De kassa is dicht');
    if (k.held && k.held.k !== 'change') refuse('Je hebt je handen vol');
    const coins = k.held?.coins ?? [];
    if (coins.length >= 14) refuse('Meer past er niet in je hand');
    k.held = { k: 'change', coins: [...coins, v].sort((a, b) => b - a) }; g.emit('coin', { side });
  }),
  /** Leg één muntstuk terug. */
  coinBack: act((g, k, { v }, side) => {
    if (k.held?.k !== 'change') refuse('Je hebt geen wisselgeld');
    const i = k.held.coins.indexOf(v); if (i < 0) refuse('Die heb je niet');
    const coins = k.held.coins.filter((_, j) => j !== i); k.held = coins.length ? { k: 'change', coins } : null; g.emit('coin', { side });
  }),
};
