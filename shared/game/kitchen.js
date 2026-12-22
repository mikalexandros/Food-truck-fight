import * as C from '../config.js';
import { refuse } from './refuse.js';
import { chopHit, grillQuality, round2 } from './quality.js';
import { needsBake } from './recipes.js';

/**
 * Keuken van één truck. Tijdsafhankelijke zaken worden als tijdstempel bewaard
 * (`t` = moment waarop de klok begon te lopen), zodat de stand alleen verandert als er iets gebeurt.
 *
 * In de hand (`held`):
 *   {k:'unit', ing, fresh, t, cut, cook:[a,b]}   ingrediënt uit de koelkast
 *   {k:'portion', ing, fresh, t, q}              portie uit een vakje
 *   {k:'batch', ing, n}                          bedorven inhoud van een vakje
 *   {k:'pack', id}                               leeg bakje
 *   {k:'dish', ings, spoiled, q, pack, t, baked?, burnt?}  gerecht: q = kookkwaliteit, pack = bakje of null (servet), t = klaar sinds, baked = seconden in de oven
 *   {k:'drink', id}                              kant-en-klaar drankje
 *   {k:'drink', ings, m, q}                      gemixt drankje (m = 'blend' | 'shake')
 *   {k:'cash', cust, coins} / {k:'change', coins}
 *
 * Werkplekken:
 *   bins[i]   null | {ing, n, fresh, t, q}       een vakje hoort bij wat erin zit
 *   pots[i], fryer[i]   null | unit + {on}       koken en frituren: beide "kanten" garen tegelijk
 *   oven[i]   null | dish + {on}
 *   mixers.blend / mixers.shake   null | {ings, st:'fill'|'run'|'done', on, n}
 */
export function newKitchen() {
  const row = (n) => Array(n).fill(null);
  return { held: null, fridge: false, board: null, grill: row(C.GRILL_SLOTS), bins: row(C.BIN_SLOTS), pots: row(C.POTS), fryer: row(C.FRYERS), oven: row(C.OVENS), mixers: { blend: null, shake: null }, plates: row(C.PLATES), spots: row(C.SPOTS), till: null };
}
export function clearKitchen(k) { Object.assign(k, newKitchen()); }

/** Resterende versheid in seconden. Tijdens het voorbereiden staat de klok stil (`t` ligt dan in de toekomst). */
export const freshLeft = (item, now) => Math.min(item.fresh, item.fresh - (now - item.t));
/** Begin van de versheidsklok: tijdens het voorbereiden bederft er niets, de klok gaat lopen als de verkoop begint. */
const freshFrom = (g) => (g.meta.phase === 'prep' ? Math.max(g.now, g.meta.ends) : g.now);
/** De verkoop begint: alles wat klaarstaat begint nu pas te verouderen. */
export function startFreshness(k, now) {
  for (const x of [k.held, k.board, ...k.grill, ...k.bins, ...k.pots, ...k.fryer, ...k.spots]) if (x && x.fresh != null && x.t > now) x.t = now;
}
/** Gaartijd per kant [a,b] van iets op de grill (één kant tegelijk) of in pan/frituur (beide tegelijk). */
export function cookTimes(item, now) {
  const c = [...item.cook];
  if (item.side != null) c[item.side] += now - item.on;
  else if (item.on != null && item.chops == null) { c[0] += now - item.on; c[1] += now - item.on; }
  return c;
}
/** Seconden dat een gerecht in de oven heeft gestaan (ook terwijl het er nog in staat). */
export const bakedTime = (dish, now) => (dish.baked ?? 0) + (dish.on != null ? now - dish.on : 0);
/** 'raw' | 'done' | 'burnt' voor een gerecht dat de oven in moet. */
export const bakeState = (dish, now = 0) => { const t = bakedTime(dish, now); return dish.burnt || t > C.BAKE.burn ? 'burnt' : t >= C.BAKE.done ? 'done' : 'raw'; };
/** Kwaliteit (0..1) van het afbakken. */
export const bakeQuality = (dish) => grillQuality(C.BAKE, [dish.baked ?? 0]);
/** Is de blender of shaker klaar met draaien? */
export const mixReady = (x, now) => !!x && (x.st === 'done' || (x.st === 'run' && now - x.on >= C.MIX_TIME));
/** Index van het vakje met dit ingrediënt, of -1. */
export const binOf = (k, ing) => k.bins.findIndex((b) => b?.ing === ing);
/** 'raw' | 'done' | 'burnt' */
export function doneness(def, cook) {
  if (cook.some((s) => s > def.burn)) return 'burnt';
  return cook.every((s) => s >= def.done) ? 'done' : 'raw';
}

const kitchenOpen = (g) => { if (!['prep', 'sell'].includes(g.meta.phase)) refuse('De keuken is nu dicht'); };
const slot = (list, i) => (Number.isInteger(i) && i >= 0 && i < list.length ? i : refuse('Ongeldige plek'));
const def = (g, ing) => g.country.ingredients[ing];
const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
const rotten = (g, h) => { if (freshLeft(h, g.now) <= 0) refuse('Dit is bedorven, gooi het weg'); };
/** Is dit klaar voor een vakje? Geeft de kwaliteit terug. */
function cookedQ(d, h) {
  if (d.prep === 'cut' && !h.cut) refuse('Snijd dit eerst op de snijplank');
  if (['grill', 'boil', 'fry'].includes(d.prep)) {
    const s = doneness(d, h.cook);
    if (s === 'raw') refuse(d.prep === 'grill' ? 'Dit is nog niet gaar: leg het op de grill' : d.prep === 'boil' ? 'Dit is nog niet gaar: kook het eerst in de pan' : 'Dit is nog niet gaar: bak het eerst in de frituur');
    if (s === 'burnt') refuse(d.prep === 'boil' ? 'Verkookt! Gooi het weg' : 'Verbrand! Gooi het weg');
    return grillQuality(d, h.cook);
  }
  return h.q ?? 1;
}
const act = (fn) => (g, side, msg) => { kitchenOpen(g); fn(g, g.kitchens[side], msg, side); };

export const KITCHEN_ACTIONS = {
  fridge: act((g, k, m, side) => { k.fridge = !k.fridge; g.emit('fridge', { side, open: k.fridge }); }),

  /** Pak iets uit de open koelkast, of zet het onaangebroken terug. */
  take: act((g, k, { id }, side) => {
    const p = g.players[side], c = g.country;
    if (!k.fridge) refuse('Doe eerst de koelkast open');
    const isDrink = has(c.drinks, id);
    if (!isDrink && !has(c.ingredients, id)) refuse('Onbekend product');
    const h = k.held;
    if (h) {
      const same = (h.k === 'drink' && h.id === id) || (h.k === 'unit' && h.ing === id && !h.cut && h.cook[0] + h.cook[1] === 0);
      if (!same) refuse('Je hebt je handen vol');
      if (h.k === 'unit' && freshLeft(h, g.now) <= 0) refuse('Dit is bedorven, gooi het weg');
      p.stock[id] = (p.stock[id] ?? 0) + 1; k.held = null; g.emit('put', { side }); return;
    }
    if (!(p.stock[id] > 0)) refuse('Dit is op');
    p.stock[id]--;
    k.held = isDrink ? { k: 'drink', id } : { k: 'unit', ing: id, fresh: def(g, id).life, t: freshFrom(g), cut: false, cook: [0, 0] };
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
      rotten(g, h);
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

  /** Vakjes: vul met een klaargemaakt ingrediënt of pak een portie. Een vakje hoort bij wat erin zit. */
  bin: act((g, k, { i }, side) => {
    slot(k.bins, i);
    const h = k.held;
    if (h) {
      if (h.k !== 'unit' && h.k !== 'portion') refuse('Je hebt je handen vol');
      const d = def(g, h.ing);
      if (d.food === false) refuse(`${d.name} gaat in de blender of de shaker`);
      rotten(g, h);
      const unit = h.k === 'unit', n = unit ? d.portions : 1, q = unit ? cookedQ(d, h) : h.q ?? 1;
      let j = binOf(k, h.ing);
      if (j < 0) { if (k.bins[i]) refuse(`In dit vakje zit al ${def(g, k.bins[i].ing).article}`); j = i; }
      const bin = k.bins[j], left = bin ? freshLeft(bin, g.now) : 0, old = bin?.n ?? 0;
      if (bin && left <= 0) refuse('Gooi eerst de bedorven inhoud weg');
      if (old + n > C.BIN_MAX) refuse('Dit vakje zit vol');
      k.bins[j] = { ing: h.ing, n: old + n, fresh: (old * left + n * freshLeft(h, g.now)) / (old + n), t: freshFrom(g), q: round2((old * (bin?.q ?? 1) + n * q) / (old + n)) };
      k.held = null; g.emit('put', { side }); return;
    }
    const bin = k.bins[i];
    if (!bin) refuse('Dit vakje is leeg');
    const left = freshLeft(bin, g.now);
    if (left <= 0) { k.held = { k: 'batch', ing: bin.ing, n: bin.n }; k.bins[i] = null; g.emit('pick', { side }); return; }
    k.held = { k: 'portion', ing: bin.ing, fresh: left, t: freshFrom(g), q: bin.q };
    if (--bin.n <= 0) k.bins[i] = null;
    g.emit('pick', { side });
  }),

  /** Kookpan of frituur: erin doen, eruit halen als het gaar is. */
  cook: act((g, k, { st, i }, side) => {
    const list = st === 'pot' ? k.pots : st === 'fryer' ? k.fryer : refuse('Onbekend toestel'), want = st === 'pot' ? 'boil' : 'fry';
    slot(list, i);
    const h = k.held, it = list[i];
    if (h) {
      if (h.k !== 'unit' || def(g, h.ing).prep !== want) refuse(st === 'pot' ? 'Dit hoort niet in de pan' : 'Dit hoort niet in de frituur');
      if (it) refuse(st === 'pot' ? 'Deze pan is bezet' : 'Deze mand is bezet');
      rotten(g, h);
      list[i] = { ...h, on: g.now }; k.held = null; g.emit('cookOn', { side, st }); return;
    }
    if (!it) refuse(st === 'pot' ? 'Pak eerst iets om te koken' : 'Pak eerst iets om te frituren');
    const cook = cookTimes(it, g.now).map(round2), { on: _o, ...item } = it;
    k.held = { ...item, cook }; list[i] = null; g.emit('pick', { side });
    if (doneness(def(g, it.ing), cook) === 'done') g.emit('cooked', { side, st, q: round2(grillQuality(def(g, it.ing), cook)) });
  }),

  /** Oven: een gerecht met een bodem die gebakken moet worden erin of eruit. */
  oven: act((g, k, { i }, side) => {
    slot(k.oven, i);
    const h = k.held, it = k.oven[i];
    if (h) {
      if (h.k !== 'dish') refuse('Alleen een opgemaakt gerecht kan de oven in');
      if (!needsBake(g.country, h.ings)) refuse('Dit gerecht hoeft niet in de oven');
      if (h.burnt) refuse('Dit is al verbrand, gooi het weg');
      if (it) refuse('Deze oven is bezet');
      const { k: _k, ...dish } = h;
      k.oven[i] = { ...dish, on: g.now }; k.held = null; g.emit('ovenOn', { side }); return;
    }
    if (!it) refuse('Zet eerst een gerecht in de oven');
    const { on: _o, ...dish } = it, baked = round2(bakedTime(it, g.now));
    k.held = { k: 'dish', ...dish, baked, t: g.now, ...(baked > C.BAKE.burn ? { burnt: true } : {}) }; k.oven[i] = null;
    g.emit('pick', { side });
    if (bakeState(k.held) === 'done') g.emit('baked', { side, q: round2(bakeQuality(k.held)) });
  }),

  /** Blender en shaker: ingrediënten erbij, aanzetten, glazen inschenken. */
  mix: act((g, k, { m }, side) => {
    if (!has(C.MIXERS, m)) refuse('Onbekend apparaat');
    const h = k.held, x = k.mixers[m], name = C.MIXERS[m];
    if (h) {
      if (h.k !== 'unit') refuse(`Dit kan niet in de ${name}`);
      const d = def(g, h.ing);
      if (!d.drink) refuse(`${d.name} hoort niet in de ${name}`);
      rotten(g, h);
      if (x && x.st !== 'fill') refuse(`Schenk de ${name} eerst leeg`);
      if (x?.ings.includes(h.ing)) refuse(`Er zit al ${d.article} in`);
      if (x && x.ings.length >= C.MIX_MAX) refuse(`De ${name} zit vol`);
      k.mixers[m] = { ings: [...(x?.ings ?? []), h.ing], st: 'fill', on: null, n: C.MIX_SERVINGS };
      k.held = null; g.emit('mixAdd', { side, m }); return;
    }
    if (!x) refuse(`Doe eerst ingrediënten in de ${name}`);
    if (x.st === 'fill') {
      if (x.ings.length < C.MIX_MIN) refuse(`Doe er minstens ${C.MIX_MIN} ingrediënten in`);
      x.st = 'run'; x.on = g.now; g.emit('mixStart', { side, m }); return;
    }
    if (!mixReady(x, g.now)) refuse(m === 'blend' ? 'De blender draait nog' : 'Nog even schudden');
    x.st = 'done';
    k.held = { k: 'drink', ings: [...x.ings], m, q: 1 };
    if (--x.n <= 0) k.mixers[m] = null;
    g.emit('pour', { side, m });
  }),
  /** Gooi de inhoud van de blender of shaker weg. */
  mixDump: act((g, k, { m }, side) => {
    if (!has(C.MIXERS, m)) refuse('Onbekend apparaat');
    if (!k.mixers[m]) refuse(`De ${C.MIXERS[m]} is al leeg`);
    k.mixers[m] = null; g.players[side].stats.wasted++; g.emit('trash', { side });
  }),

  /** Opbouwen: portie op een schaaltje leggen, of het gerecht oppakken. */
  plate: act((g, k, { i }, side) => {
    slot(k.plates, i);
    const h = k.held, pl = k.plates[i];
    if (h?.k === 'pack') {
      if (pl?.pack) refuse('Hier staat al een bakje');
      if (pl?.burnt) refuse('Dit is verbrand, gooi het weg');
      k.plates[i] = pl ? { ...pl, pack: h.id } : { ings: [], spoiled: false, q: 1, pack: h.id, t: null };
      k.held = null; g.emit('put', { side }); return;
    }
    if (h?.k === 'portion') {
      if (pl?.ings.includes(h.ing)) refuse(`Er ligt al ${def(g, h.ing).article} op`);
      if (pl && pl.ings.length >= C.RECIPE_MAX) refuse('Dit gerecht is vol');
      if (def(g, h.ing).base && pl?.ings.some((x) => def(g, x).base)) refuse('Er ligt al een bodem');
      if (pl?.burnt) refuse('Dit is verbrand, gooi het weg');
      const spoiled = freshLeft(h, g.now) <= 0;
      const old = pl?.ings.length ?? 0;
      k.plates[i] = { ...pl, ings: [...(pl?.ings ?? []), h.ing], spoiled: !!pl?.spoiled || spoiled, q: round2(((pl?.q ?? 1) * old + (h.q ?? 1)) / (old + 1)), pack: pl?.pack ?? null, t: pl?.t ?? g.now };
      k.held = null; g.emit('build', { side }); return;
    }
    if (h?.k === 'dish' && !pl) { const { k: _k, ...dish } = h; k.plates[i] = dish; k.held = null; g.emit('put', { side }); return; }
    if (h) refuse(h.k === 'unit' ? 'Doe dit eerst in een vakje' : 'Dit kan hier niet');
    if (!pl) refuse('Pak een portie uit een vakje om te beginnen');
    k.held = pl.ings.length ? { k: 'dish', ...pl } : { k: 'pack', id: pl.pack }; k.plates[i] = null; g.emit('pick', { side });
  }),

  /** Bakjesrek: pak een leeg bakje of zet het terug. */
  pack: act((g, k, { id }, side) => {
    if (!has(C.PACKS, id)) refuse('Onbekend bakje');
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
