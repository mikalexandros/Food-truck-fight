import { h } from './dom.js';
import { ICON, icon, pic } from './icons.js';
import { euro, DAYS, MAX_RECIPES, RECIPE_MAX, RECIPE_MIN, PRICE_MIN, PRICE_MAX, PRICE_STEP, STOCK_MAX, STORE_SLOTS, SIDES, PACKS, PHASES, MAX_DRINKS, MIX_MIN, MIX_MAX, MIX_SERVINGS, MIXERS, RUSH, START_MONEY, rushPrice } from '@shared/config.js';
import { flavourOf, classicOf, defaultName, costOf, validIngredients, isBase, formOf, needsBake, validMix, cocktailOf, defaultDrinkName, mixWorth } from '@shared/game/recipes.js';

const comma = (n) => n.toFixed(1).replace('.', ',');
const signed = (v) => `${v < 0 ? '−' : '+'}${euro(Math.abs(v))}`;
const safe = (f) => { try { return f(); } catch { return null; } };
const dishPic = (ctx, ings, pack) => pic(ings.length ? safe(() => ctx.icons.dish(ings, pack)) : null);
const mixPic = (ctx, ings, m) => pic(ings.length ? safe(() => ctx.icons.drink(ings, m)) : null);
const row = (a, b) => h('tr', h('td', a), h('td', b));

/** Gewone dialoog voor lobby, resultaten, pauze en meldingen. */
function frame({ title, sub, right, small, cls = '' }, body, footer) {
  return h('div.shade', h(`section.dialog${small ? '.small' : ''}${cls}`, { role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('header', h('div', h('h2', title), sub && h('p', sub)), right && h('div.right', right)), h('div.body', body), footer && h('footer', footer)));
}
const readyButton = (ctx, text, cls = '.accent') => { const on = ctx.session.store.p[ctx.session.side].ready; return h(`button.btn${on ? '.wait' : cls}`, { type: 'button', 'aria-pressed': String(!!on), onclick: () => ctx.session.send({ a: 'ready' }) }, on ? 'Wachten op je rivaal…' : text); };
const stepper = (label, value, { dec, inc, canDec = true, canInc = true, cls = '' }) => h(`div.step${cls}`,
  h('button', { type: 'button', 'aria-label': `${label}: minder`, disabled: !canDec, onclick: dec }, icon('minus')), h('b', value),
  h('button', { type: 'button', 'aria-label': `${label}: meer`, disabled: !canInc, onclick: inc }, icon('plus')));
const seg = (label, opts, value, set) => h('div.seg', { role: 'group', 'aria-label': label }, opts.map(([v, t, ic]) => h(`button${v === value ? '.on' : ''}`, { type: 'button', 'aria-pressed': String(v === value), onclick: () => set(v) }, ic && icon(ic), t)));
const search = (ctx, key, placeholder) => h('div.search', icon('search'), h('input.field', { type: 'search', 'data-k': key, placeholder, 'aria-label': placeholder, value: ctx.draft[key] ?? '', autocomplete: 'off', spellcheck: 'false', oninput: (e) => { ctx.draft[key] = e.target.value; ctx.redraw(); } }));

/** Smaakbalken. Met `want` erbij worden beide op dezelfde schaal gebracht, want alleen de verhouding telt. */
function flavours(country, values, want) {
  const max = 3, len = (o) => Math.hypot(...Object.values(o));
  if (values && want && len(values)) { const k = len(want) / len(values); values = Object.fromEntries(Object.entries(values).map(([f, v]) => [f, v * k])); }
  return h('div.fl', Object.entries(country.flavours).map(([f, d]) => [h('span', d.name), h('div.b', h('i', { style: { width: `${Math.min(100, ((values?.[f] ?? 0) / max) * 100)}%`, background: d.color } }), want && h('u', { style: { left: `${Math.min(100, (Math.max(0, want[f] ?? 0) / max) * 100)}%` }, title: 'Zo sterk willen bezoekers dit' }))]));
}

/* ---------- lobby, meldingen, resultaten, pauze ---------- */
export function lobbyPanel(ctx) {
  const { store, side, code } = ctx.session, url = `${location.origin}${location.pathname}?kamer=${code}`, full = SIDES.every((s) => store.p[s].joined);
  const copy = async (e) => { const b = e.currentTarget; try { await navigator.clipboard.writeText(url); b.textContent = 'Gekopieerd'; } catch { b.parentNode.querySelector('input').select(); b.textContent = 'Druk Ctrl+C'; } };
  return frame({ title: full ? 'Jullie zijn compleet' : 'Nodig je rivaal uit', sub: full ? 'Klik allebei op klaar, dan begint dag 1.' : 'Stuur de link of geef de kamercode door.', right: [h('small', 'Kamercode'), h('span.code', code)], small: true },
    [!full && h('div.invite', h('input.field', { type: 'text', readonly: true, value: url, 'aria-label': 'Uitnodigingslink', onfocus: (e) => e.target.select() }), h('button.btn.ghost', { type: 'button', onclick: copy }, 'Kopieer link')),
      h('div.seats', SIDES.map((s) => { const p = store.p[s]; return h(`div.seat.${s}`, h('i'), h('div.grow', h('h3', p.joined ? p.name : 'Nog vrij'), h('p', s === 'red' ? 'Rode truck' : 'Blauwe truck', s === side ? ' · dat ben jij' : '')), !p.joined ? h('span.tag', 'Wacht op speler') : p.ready ? h('span.tag.good', icon('check'), 'Klaar') : h('span.tag', 'Nog niet klaar')); }))],
    [h('span.note', `Startgeld ${euro(START_MONEY).replace(',00', '')} · ${DAYS} dagen`), full ? readyButton(ctx, 'Ik ben klaar') : h('button.btn', { disabled: true }, 'Wacht op je rivaal')]);
}

/** Niet weg te klikken melding: tegenstander of verbinding weg, of het spel is gestopt. */
export function noticePanel({ title, sub, action }) { return frame({ title, sub, small: true }, h('p.muted', action ? 'Je kunt meteen een nieuwe kamer maken.' : 'Het spel staat stil en gaat vanzelf verder.'), action && [h('button.btn.accent', { type: 'button', onclick: action }, 'Naar het begin')]); }

const sideCard = (s, p, big, rows, extra) => h(`div.side.${s}`, h('div.top', h('i'), h('h3', p.name)), h('div.big', big), h('table', rows), extra);
export function dayPanel(ctx) {
  const { store } = ctx.session, last = store.meta.day >= DAYS;
  const avg = (d) => (d.marks ? comma(d.gradeSum / d.marks) : '–');
  const quotes = (s) => (store.reviews ?? []).filter((r) => r.side === s && r.day === store.meta.day).slice(0, 3).map((r) => h('div.quote', h('b', r.grade), h('span', `${r.name}: “${r.text}”`)));
  const col = (s) => { const p = store.p[s], d = p.days.at(-1), own = d.profit != null; return sideCard(s, p, own ? signed(d.profit) : 'Winst geheim', [row('Cijfer vandaag', avg(d)), own && [row('Omzet', euro(d.revenue)), row('Waarvan fooi', euro(d.tips)), row('Inkoop', `−${euro(d.bought)}`)], row('Klanten geholpen', d.served), row('Klanten weggelopen', d.lost), row('Boze klanten', d.angry), row('Weggegooid', d.wasted), own && row('Te veel wisselgeld', euro(d.overpaid))], quotes(s)); };
  return frame({ title: `Dag ${store.meta.day} zit erop`, sub: `Bezoekers: ${store.day.region} · ${ctx.country.weather[store.day.weather].name.toLowerCase()}`, right: [h('small', 'Festival'), `Dag ${store.meta.day} van ${DAYS}`] }, h('div.result', SIDES.map(col)), [h('span.note', 'Wat in de koelkast ligt, blijft goed voor morgen.'), readyButton(ctx, last ? 'Naar de eindstand' : 'Volgende dag')]);
}

export function festivalPanel(ctx) {
  const { store, side } = ctx.session, r = store.meta.result, w = r.winner;
  return frame({ title: !w ? 'Gelijkspel' : w === side ? 'Jij wint het festival' : `${store.p[w].name} wint het festival`, sub: w ? `De meeste winst na ${DAYS} dagen: 1 punt erbij.` : 'Jullie maakten precies evenveel winst. Niemand krijgt een punt.', right: h('span.trophy', { html: ICON.trophy }) },
    h('div.result', SIDES.map((s) => { const p = store.p[s], own = p.money != null; return sideCard(s, p, own ? signed(r.profit[s]) : 'Winst geheim', [p.days.map((d, i) => row(`Dag ${i + 1}`, own ? signed(d.profit) : `${d.served} klanten`)), own && row('Saldo', euro(p.money)), row('Cijfer', comma(p.grade)), row('Punten', p.points)], own && ctx.sponsorNote(p) && h('p.sponsor', ctx.sponsorNote(p))); })),
    [h('span.note', 'Je geld gaat mee naar het volgende festival.'), readyButton(ctx, 'Volgend festival')]);
}

/** Klein paneel zolang de muis niet vastzit: klik om (verder) te spelen, plus instellingen. */
export function pausePanel(ctx) {
  const range = (label, value, min, max, step, fn) => h('label.setting', h('span', label), h('input', { type: 'range', min, max, step, value, oninput: (e) => fn(Number(e.target.value)) }));
  const ph = ctx.session.store.meta.phase, playing = ph === 'prep' || ph === 'sell', key = (k, t) => h('span', h('kbd', k), t);
  return h('div.shade.clear', { onmousedown: (e) => { if (e.target === e.currentTarget) ctx.me.lock(); } }, h('section.dialog.pause', { role: 'dialog', 'aria-label': 'Klik om te spelen' },
    h('button.play', { type: 'button', onclick: () => ctx.me.lock() }, icon('mouse'), h('span', h('b', 'Klik om te spelen'), h('small', 'De muis bestuurt je blik. Het spel loopt door.'))),
    h('div.body', range('Geluid', ctx.audio.volume, 0, 1, 0.05, (v) => ctx.audio.setVolume(v)), range('Muissnelheid', ctx.me.sensitivity, 0.3, 2.5, 0.1, (v) => ctx.me.setSensitivity(v)),
      h('div.keys', key('W A S D', 'lopen'), key('Klik', 'pakken en doen'), key('Tab', 'laptop'), key('R', 'klaar'), key('Rechtsklik', 'munt terug'), key('Esc', 'muis vrij'))),
    h('footer', ctx.session.leave && h('button.btn.danger.sm', { type: 'button', onclick: (e) => { const b = e.currentTarget; if (b.dataset.sure) { ctx.session.leave(); location.href = location.pathname; } else { b.dataset.sure = '1'; b.textContent = 'Zeker weten? Stopt voor beiden'; } } }, 'Stoppen'),
      h('span.note'), playing && h('button.btn.ghost.sm', { type: 'button', onclick: ctx.openLaptop }, icon('laptop'), 'Laptop openen'))));
}

/* ---------- de laptop in de truck: één app met vier tabs ---------- */
const TABS = [['today', 'Vandaag', 'today'], ['shop', 'Groothandel', 'store'], ['menu', 'Menukaart', 'book'], ['bar', 'Drankkaart', 'glass']];
const CATS = [['bodem', 'Bodems'], ['vlees', 'Vlees en vis'], ['groente', 'Groente'], ['zuivel', 'Zuivel en ei'], ['saus', 'Sauzen'], ['fruit', 'Fruit'], ['bar', 'Bar'], ['drank', 'Kant-en-klaar'], ['bakje', 'Bakjes']];
const PREP = { cut: 'snijden', grill: 'grillen', boil: 'koken', fry: 'frituren', none: 'direct klaar' };
const catalogs = new WeakMap();
/** Alles wat de groothandel verkoopt, in één lijst. */
function catalog(c) {
  if (!catalogs.has(c)) catalogs.set(c, [
    ...Object.entries(c.ingredients).map(([id, d]) => ({ id, name: d.name, cat: d.cat, meta: d.food === false ? `${d.portions} glazen per stuk${d.alcohol ? ' · alcohol' : ''}` : `${d.portions} porties · ${PREP[d.prep]}${d.bake ? ' · oven' : ''}` })),
    ...Object.entries(c.drinks).map(([id, d]) => ({ id, name: d.name, cat: 'drank', meta: 'per stuk · koud uit de koelkast' })),
    ...Object.entries(PACKS).map(([id, d]) => ({ id, name: d.name, cat: 'bakje', meta: d.info }))]);
  return catalogs.get(c);
}
const nameOf = (c, id) => (c.ingredients[id] ?? c.drinks[id] ?? PACKS[id]).name;
const names = (c, ings) => ings.map((i) => c.ingredients[i].name).join(', ');
const copyOf = (r, auto) => ({ id: r.id, name: auto ? '' : r.name, ings: [...r.ings], price: r.price, m: r.m, auto });
const freshDish = () => ({ id: null, name: '', ings: [], price: 850, auto: true });
const freshMix = () => ({ id: null, name: '', ings: [], m: 'blend', price: 550, auto: true });
const addToCart = (ctx, ids) => { const cart = (ctx.draft.cart ??= {}); for (const id of ids) cart[id] = Math.max(1, cart[id] ?? 0); ctx.toast(`${ids.length} ${ids.length === 1 ? 'product' : 'producten'} in je mandje gezet`); ctx.draft.tab = 'shop'; ctx.draft.shopCat = 'cart'; ctx.redraw(); };

export function laptopPanel(ctx) {
  const { store, side } = ctx.session, p = store.p[side], d = ctx.draft, tab = (d.tab ??= 'today'), ph = store.meta.phase, sell = ph === 'sell';
  const go = (t) => { d.tab = t; ctx.sound('click'); ctx.redraw(); };
  const cartN = Object.values(d.cart ?? {}).reduce((a, b) => a + b, 0);
  const keys = (e) => { const i = TABS.findIndex((t) => t[0] === tab), n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (n) { e.preventDefault(); d.focusTab = true; go(TABS[(i + n + TABS.length) % TABS.length][0]); } };
  return h('div.shade', { onmousedown: (e) => { if (e.target === e.currentTarget) ctx.close(); } }, h('section.laptop', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Laptop: truckbeheer' }, h('div.screen',
    h('header.appbar', h('div.brand', h('span.mark', { 'aria-hidden': 'true' }, h('i'), h('i')), 'Truckbeheer'),
      h('nav', { role: 'tablist', 'aria-label': 'Onderdelen', onkeydown: keys }, TABS.map(([id, t, ic]) => h(`button${id === tab ? '.on' : ''}`, { type: 'button', role: 'tab', id: `tab-${id}`, 'aria-selected': String(id === tab), tabindex: id === tab ? 0 : -1, onclick: () => go(id) }, icon(ic), t, id === 'shop' && cartN ? h('span.badge', cartN) : null))),
      h('div.acct', h('div', h('small', 'Saldo'), h('b', euro(p.money))), h('button.iconbtn', { type: 'button', 'aria-label': 'Laptop sluiten (Esc)', title: 'Sluiten (Esc)', onclick: ctx.close }, icon('close')))),
    h(`main.app.t-${tab}`, { role: 'tabpanel', 'aria-labelledby': `tab-${tab}` }, { today: todayTab, shop: shopTab, menu: menuTab, bar: barTab }[tab](ctx)),
    h('footer.appfoot', h('span.state', h(`i.${ph}`), `Dag ${store.meta.day} · ${PHASES[ph].name}`), h('span.note', sell ? `De verkoop loopt. Bestellen kan, met ${Math.round((RUSH - 1) * 100)}% spoedtoeslag.` : p.recipes.length ? 'Wijzigen kan altijd, ook tijdens de verkoop.' : 'Zet minstens één gerecht op de menukaart.'),
      h('button.btn.ghost', { type: 'button', onclick: ctx.close }, 'Terug naar de truck', h('kbd', 'Esc')), !sell && h('span', { title: p.recipes.length ? null : 'Maak eerst een gerecht' }, readyButton(ctx, 'Klaar voor de verkoop'))))));
}

function todayTab(ctx) {
  const { store, side } = ctx.session, c = ctx.country, d = store.day, p = store.p[side], sell = store.meta.phase === 'sell', wid = sell && d.weather ? d.weather : d.forecast, w = c.weather[wid];
  const missing = [...new Set(p.recipes.flatMap((r) => r.ings))].filter((i) => !(p.stock[i] > 0)), packs = Object.keys(PACKS).reduce((s, id) => s + (p.stock[id] ?? 0), 0), cold = Object.keys(c.drinks).reduce((s, id) => s + (p.stock[id] ?? 0), 0);
  const check = (ok, title, sub, act) => h(`li${ok ? '.ok' : ''}`, icon(ok ? 'check' : 'alert'), h('div.grow', h('b', title), h('span', sub)), act);
  const to = (tab, text, extra) => h('button.btn.ghost.sm', { type: 'button', onclick: () => { Object.assign(ctx.draft, { tab }, extra); ctx.redraw(); } }, text);
  return h('div.dash', { 'data-s': 'today' },
    h('section.card.hero', h('div.eyebrow', `Dag ${store.meta.day} van ${DAYS} · ${c.festival}`), h('h2', `Bezoekers vandaag: ${d.region}`), h('ul.hints', d.hints.map((x) => h('li', x)))),
    h('section.card.weather', h('h3', sell ? 'Het weer' : 'Weersverwachting'), h('div.wx', h('span.ico', { html: ICON[wid] }), h('div', h('b', w.name), !sell && h('span.tag', `${d.sure}% zeker`))), h('p', w.hint), !sell && h('p.muted', 'Het weer kan nog omslaan.')),
    h('section.card', h('h3', 'Smaakvoorkeur'), flavours(c, d.prefs), h('p.muted', 'Hoe langer de balk, hoe liever ze het hebben.')),
    h('section.card', h('h3', 'Favoriet van vandaag'), d.loves.map((i) => h('div.loved', pic(ctx.icons[i]), h('div.grow', h('b', c.ingredients[i].name), h('span', p.stock[i] > 0 ? `${p.stock[i]} in huis` : 'Niet in huis')))), h('p.muted', 'Een gerecht met de favoriet scoort extra.')),
    h('section.card.wide', h('h3', sell ? 'Je truck' : 'Klaar voor de verkoop?'), h('ul.checks',
      check(p.recipes.length > 0, 'Menukaart', p.recipes.length ? `${p.recipes.length} van ${MAX_RECIPES} gerechten: ${p.recipes.map((r) => r.name).join(', ')}` : 'Nog geen gerecht. Zonder gerecht kun je niet open.', to('menu', 'Menukaart')),
      check(p.recipes.length > 0 && !missing.length, 'Voorraad', !p.recipes.length ? 'Koop in wat je voor je gerechten nodig hebt.' : missing.length ? `Niet in huis: ${names(c, missing)}` : 'Alles voor je gerechten is in huis.', missing.length ? h('button.btn.ghost.sm', { type: 'button', onclick: () => addToCart(ctx, missing) }, 'Zet in mandje') : to('shop', 'Groothandel')),
      check(packs > 0, 'Bakjes', packs ? `${packs} bakjes in huis.` : 'Zonder bakje krijgt je klant een servet: dat kost punten.', to('shop', 'Bakjes', { shopCat: 'bakje', shopQ: '' })),
      check(cold > 0 || p.drinks.length > 0, 'Drinken', `${cold} kant-en-klaar in de koelkast · ${p.drinks.length} eigen ${p.drinks.length === 1 ? 'drankje' : 'drankjes'} op de kaart.`, to('bar', 'Drankkaart')))));
}

function shopTab(ctx) {
  const { store, side } = ctx.session, c = ctx.country, p = store.p[side], d = ctx.draft, cart = (d.cart ??= {}), sell = store.meta.phase === 'sell';
  const price = (id) => (sell ? rushPrice(store.day.prices[id]) : store.day.prices[id]);
  const items = catalog(c), cat = d.shopCat ?? 'all', q = (d.shopQ ?? '').trim().toLowerCase();
  const inCat = (x, k) => k === 'all' || (k === 'own' ? p.stock[x.id] > 0 : k === 'cart' ? cart[x.id] > 0 : x.cat === k);
  const list = items.filter((x) => (q ? x.name.toLowerCase().includes(q) : inCat(x, cat)));
  const total = Object.entries(cart).reduce((s, [id, n]) => s + price(id) * n, 0), count = Object.values(cart).reduce((a, b) => a + b, 0);
  const kinds = new Set(Object.keys(p.stock).filter((id) => p.stock[id] > 0 && !PACKS[id])); for (const id in cart) if (!PACKS[id]) kinds.add(id);
  const over = kinds.size > STORE_SLOTS, poor = total > p.money;
  const set = (id, dn) => { const n = Math.max(0, Math.min(STOCK_MAX - (p.stock[id] ?? 0), (cart[id] ?? 0) + dn)); if (n) cart[id] = n; else delete cart[id]; ctx.sound('click'); ctx.redraw(); };
  const pick = (k) => { d.shopCat = k; d.shopQ = ''; ctx.redraw(); };
  const side_ = [['all', 'Alles'], ['own', 'Mijn voorraad'], ...CATS].map(([k, t]) => h(`button${!q && k === cat ? '.on' : ''}`, { type: 'button', 'aria-pressed': String(!q && k === cat), onclick: () => pick(k) }, t, h('span', items.filter((x) => inCat(x, k)).length)));
  const card = (x) => { const id = x.id, have = p.stock[id] ?? 0, n = cart[id] ?? 0; return h(`article.prod${n ? '.on' : ''}`, pic(ctx.icons[id]), h('div.grow', h('h4', x.name), h('div.meta', x.meta), have ? h('span.tag.good', `${have} in huis`) : null),
    h('div.buy', h('div.pr', euro(price(id))), stepper(x.name, n, { dec: (e) => set(id, e.shiftKey ? -5 : -1), inc: (e) => set(id, e.shiftKey ? 5 : 1), canDec: n > 0, canInc: have + n < STOCK_MAX }))); };
  return [
    h('aside.cats', { 'aria-label': 'Categorieën' }, search(ctx, 'shopQ', 'Zoek een product'), h('div.catlist', side_)),
    h('div.goods', { 'data-s': 'goods' }, sell && h('div.banner', icon('bolt'), h('span', h('b', 'Spoedbestelling. '), `Tijdens de verkoop betaal je ${Math.round((RUSH - 1) * 100)}% toeslag. De prijzen hieronder zijn inclusief.`)),
      h('div.listhead', h('h3', q ? `Resultaten voor “${d.shopQ.trim()}”` : cat === 'cart' ? 'In je mandje' : ([['all', 'Alle producten'], ['own', 'Mijn voorraad'], ...CATS].find((x) => x[0] === cat) ?? [0, 'Producten'])[1]), h('span.muted', `${list.length} ${list.length === 1 ? 'product' : 'producten'} · Shift + klik telt per 5`)),
      list.length ? h('div.grid', list.map(card)) : h('p.empty', cat === 'own' && !q ? 'Je hebt nog niets in huis.' : 'Niets gevonden.')),
    h('aside.cart', { 'aria-label': 'Winkelmandje' }, h('h3', icon('cart'), 'Winkelmandje', count ? h('span.muted', `${count} stuks`) : null),
      h('ul', { 'data-s': 'cart' }, count ? Object.entries(cart).map(([id, n]) => h('li', h('span.n', `${n}×`), h('span.grow', nameOf(c, id)), h('span.num', euro(n * price(id))), h('button.iconbtn', { type: 'button', 'aria-label': `${nameOf(c, id)} uit het mandje`, onclick: () => set(id, -n) }, icon('close')))) : h('li.none', 'Je mandje is leeg. Bestellingen liggen meteen in de koelkast.')),
      h(`div.slots${over ? '.over' : ''}`, h('div', h('span', 'Voorraadplekken'), h('b', `${kinds.size} / ${STORE_SLOTS}`)), h('div.meter', h('i', { style: { width: `${Math.min(100, (kinds.size / STORE_SLOTS) * 100)}%` } })), over && h('small', 'Te veel verschillende producten. Haal iets uit je mandje.')),
      h('div.sum', sell && h('div', h('span', 'Waarvan spoedtoeslag'), h('span', euro(total - Object.entries(cart).reduce((s, [id, n]) => s + store.day.prices[id] * n, 0)))), h('div.tot', h('span', 'Totaal'), h('span', euro(total))), h(`div${poor ? '.bad' : ''}`, h('span', 'Saldo daarna'), h('span', poor ? `−${euro(total - p.money)}` : euro(p.money - total)))),
      h('button.btn.accent.wide', { type: 'button', disabled: !count || poor || over, onclick: () => { ctx.onBought = () => { ctx.draft.cart = {}; if (ctx.draft.shopCat === 'cart') ctx.draft.shopCat = 'own'; }; ctx.session.send({ a: 'buy', cart: { ...cart } }); } }, poor ? 'Te weinig saldo' : sell ? 'Spoed bestellen' : 'Bestellen'))];
}

/** Gedeelde bouwstenen voor menukaart en drankkaart: keuzeknop, gekozen ingrediënten, prijs en marge. */
const pickButton = (ctx, id, on, toggle) => { const d = ctx.country.ingredients[id], n = ctx.session.store.p[ctx.session.side].stock[id] ?? 0; return h(`button.pick${on ? '.on' : ''}${n ? '' : '.none'}`, { type: 'button', 'aria-pressed': String(on), onclick: () => toggle(id) }, pic(ctx.icons[id]), h('span', d.name), h('small', n ? `${n} in huis` : 'niet in huis')); };
const chosen = (ctx, ings, toggle, empty) => h('div.chosen', ings.length ? ings.map((i) => h('button', { type: 'button', title: 'Weghalen', 'aria-label': `${ctx.country.ingredients[i].name} weghalen`, onclick: () => toggle(i) }, pic(ctx.icons[i]), ctx.country.ingredients[i].name, icon('close'))) : h('span.muted', empty));
function money(ctx, dr, cost, per, hint) {
  const step = (dn) => { dr.price = Math.max(PRICE_MIN, Math.min(PRICE_MAX, dr.price + dn)); ctx.sound('click'); ctx.redraw(); }, margin = dr.price - cost;
  return h('div.pricing', h('div', h('span', 'Verkoopprijs'), stepper('Prijs', euro(dr.price), { dec: (e) => step(e.shiftKey ? -200 : -PRICE_STEP), inc: (e) => step(e.shiftKey ? 200 : PRICE_STEP), canDec: dr.price > PRICE_MIN, canInc: dr.price < PRICE_MAX, cls: '.price' })),
    h('div', h('span', `Kostprijs ${per}`), h('b', dr.ings.length ? euro(Math.round(cost)) : '–')), h(`div${margin < 0 ? '.bad' : ''}`, h('span', 'Marge'), h('b', dr.ings.length ? `${signed(Math.round(margin))} (${Math.round((margin / dr.price) * 100)}%)` : '–')), hint && h('p.muted', hint));
}
const missingNote = (ctx, ings) => { const p = ctx.session.store.p[ctx.session.side], miss = ings.filter((i) => !(p.stock[i] > 0)); return miss.length ? h('div.note.warn', icon('alert'), h('span.grow', `Niet in huis: ${names(ctx.country, miss)}`), h('button.btn.ghost.sm', { type: 'button', onclick: () => addToCart(ctx, miss) }, 'Zet in mandje')) : null; };
/** Regel in de lijst links: kiezen om te bewerken, en een schakelaar voor uitverkocht. */
const listItem = (ctx, r, on, image, sub, load, drink) => h(`div.item${on ? '.on' : ''}${r.soldOut ? '.out' : ''}`, h('button.main', { type: 'button', 'aria-current': on ? 'true' : null, onclick: load }, image, h('span.grow', h('b', r.name), h('small', sub))),
  h(`button.sold${r.soldOut ? '.on' : ''}`, { type: 'button', 'aria-pressed': String(!!r.soldOut), title: r.soldOut ? 'Weer verkopen' : 'Op uitverkocht zetten', onclick: () => ctx.session.send({ a: 'soldOut', id: r.id, ...(drink ? { drink: true } : {}) }) }, r.soldOut ? 'Uitverkocht' : 'Te koop'));
const saveRow = (ctx, { saved, valid, why, onSave, onDel }) => h('div.actions', saved && h('button.btn.danger', { type: 'button', onclick: onDel }, icon('trash'), 'Verwijderen'), h('button.btn.accent.grow', { type: 'button', disabled: !valid, title: valid ? null : why, onclick: onSave }, saved ? 'Opslaan' : 'Op de kaart zetten'));

function menuTab(ctx) {
  const { store, side } = ctx.session, c = ctx.country, p = store.p[side], d = ctx.draft;
  if (d.recipe?.id != null && !p.recipes.some((r) => r.id === d.recipe.id)) d.recipe = null;
  const open = (r) => copyOf(r, r.name === defaultName(c, r.ings)), dr = (d.recipe ??= p.recipes[0] ? open(p.recipes[0]) : freshDish());
  const load = (r) => { d.recipe = r ? open(r) : freshDish(); ctx.sound('click'); ctx.redraw(); };
  const toggle = (id) => {
    const i = dr.ings.indexOf(id);
    if (i >= 0) dr.ings.splice(i, 1);
    else { const rest = isBase(c, id) ? dr.ings.filter((x) => !isBase(c, x)) : dr.ings; if (rest.length >= RECIPE_MAX) return ctx.toast(`Maximaal ${RECIPE_MAX} ingrediënten per gerecht`, 'bad'); dr.ings = isBase(c, id) ? [id, ...rest] : [...rest, id]; }
    ctx.sound('click'); ctx.redraw();
  };
  const valid = validIngredients(c, dr.ings), cost = dr.ings.length ? costOf(c, dr.ings) : 0, classic = valid && classicOf(c, dr.ings), saved = p.recipes.find((r) => r.id === dr.id);
  const why = dr.ings.length < RECIPE_MIN ? `Kies minstens ${RECIPE_MIN} ingrediënten` : 'Voeg iets toe naast de bodem';
  const mode = d.menuMode ?? 'ings', q = (d.menuQ ?? '').trim().toLowerCase(), food = Object.entries(c.ingredients).filter(([, x]) => x.food !== false);
  const groups = CATS.map(([k, t]) => [t, food.filter(([, x]) => x.cat === k && (!q || x.name.toLowerCase().includes(q))), k]).filter((g) => g[1].length);
  const book = c.classics.map((x) => ({ x, miss: x.ings.filter((i) => !(p.stock[i] > 0)).length, form: formOf(c, x.ings) })).filter(({ x, form }) => !q || `${x.name} ${form} ${names(c, x.ings)}`.toLowerCase().includes(q)).sort((a, b) => a.miss - b.miss);
  const save = () => { const n = p.recipes.length; ctx.onMenu = () => { const list = ctx.session.store.p[side].recipes, r = dr.id ? list.find((x) => x.id === dr.id) : list.length > n ? list.at(-1) : null; if (r) ctx.draft.recipe = open(r); ctx.toast(saved ? 'Gerecht bijgewerkt' : 'Staat op de menukaart', 'good'); }; ctx.session.send({ a: 'recipe', ...(dr.id != null ? { id: dr.id } : {}), name: dr.name, ings: dr.ings, price: dr.price }); };
  return [
    h('aside.list', h('div.listhead', h('h3', 'Gerechten'), h('span.muted', `${p.recipes.length} / ${MAX_RECIPES}`)), h('div.items', { 'data-s': 'dishes' },
      p.recipes.map((r) => listItem(ctx, r, r.id === dr.id, dishPic(ctx, r.ings), `${euro(r.price)} · marge ${euro(Math.round(r.price - costOf(c, r.ings)))}`, () => load(r))),
      !p.recipes.length && h('p.empty', 'Nog geen gerechten. Stel rechts je eerste gerecht samen.')),
    h('button.btn.ghost.wide', { type: 'button', disabled: p.recipes.length >= MAX_RECIPES, onclick: () => load(null) }, icon('plus'), 'Nieuw gerecht')),
    h('div.picker', h('div.tools', seg('Kiezen uit', [['ings', 'Ingrediënten'], ['book', `Receptenboek (${c.classics.length})`]], mode, (v) => { d.menuMode = v; d.menuQ = ''; ctx.redraw(); }), search(ctx, 'menuQ', mode === 'ings' ? 'Zoek een ingrediënt' : 'Zoek op naam, vorm of ingrediënt')),
      mode === 'ings' ? h('div.scroll', { 'data-s': 'menu-ings' }, groups.map(([t, list, k]) => h('section', h('h4', t, k === 'bodem' && h('span.muted', 'kies er hoogstens één · zonder bodem wordt het een bowl')), h('div.picks', list.map(([id]) => pickButton(ctx, id, dr.ings.includes(id), toggle))))), !groups.length && h('p.empty', 'Niets gevonden.'))
        : h('div.scroll', { 'data-s': 'menu-book' }, h('div.book', book.map(({ x, miss, form }) => h(`button${classic === x ? '.on' : ''}`, { type: 'button', onclick: () => { dr.ings = [...x.ings]; dr.name = ''; dr.auto = true; ctx.sound('click'); ctx.redraw(); } }, h('span.grow', h('b', x.name), h('small', names(c, x.ings))), h('span.tag', form), miss ? h('span.tag.warn', `${miss} niet in huis`) : h('span.tag.good', 'in huis')))), !book.length && h('p.empty', 'Geen klassieker gevonden.'))),
    h('aside.edit', { 'data-s': 'menu-edit' }, h('div.head', h('div.pic', dishPic(ctx, dr.ings)), h('div.grow', h('div.eyebrow', saved ? 'Gerecht bewerken' : 'Nieuw gerecht'), h('div.tags', h('span.tag', dr.ings.length ? formOf(c, dr.ings) : 'Kies ingrediënten'), classic && h('span.tag.accent', 'Klassieker'), needsBake(c, dr.ings) && h('span.tag.warn', 'Oven')))),
      h('label.lbl', 'Naam', h('input.field', { type: 'text', 'data-k': 'dishName', maxlength: 26, placeholder: valid ? defaultName(c, dr.ings) : 'Naam van je gerecht', value: dr.name, oninput: (e) => { dr.name = e.target.value; dr.auto = !dr.name; } })),
      h('div.lbl', h('span', 'Ingrediënten', h('span.muted', ` ${dr.ings.length} / ${RECIPE_MAX}`)), chosen(ctx, dr.ings, toggle, 'Kies links ingrediënten of pak een klassieker.')),
      missingNote(ctx, dr.ings),
      h('div.lbl', h('span', 'Smaak', h('span.muted', ' · het streepje is de vraag van vandaag')), flavours(c, dr.ings.length ? flavourOf(c, dr.ings) : null, store.day.prefs)),
      money(ctx, dr, cost, 'per portie'),
      saveRow(ctx, { saved, valid, why, onSave: save, onDel: () => { ctx.session.send({ a: 'delRecipe', id: dr.id }); d.recipe = null; } }))];
}

function barTab(ctx) {
  const { store, side } = ctx.session, c = ctx.country, p = store.p[side], d = ctx.draft;
  if (d.mix?.id != null && !p.drinks.some((r) => r.id === d.mix.id)) d.mix = null;
  const open = (r) => copyOf(r, r.name === defaultDrinkName(c, r.ings, r.m)), dr = (d.mix ??= p.drinks[0] ? open(p.drinks[0]) : freshMix());
  const load = (r) => { d.mix = r ? open(r) : freshMix(); ctx.sound('click'); ctx.redraw(); };
  const toggle = (id) => { const i = dr.ings.indexOf(id); if (i >= 0) dr.ings.splice(i, 1); else if (dr.ings.length >= MIX_MAX) return ctx.toast(`Maximaal ${MIX_MAX} ingrediënten per drankje`, 'bad'); else dr.ings.push(id); ctx.sound('click'); ctx.redraw(); };
  const valid = validMix(c, dr.ings), cost = dr.ings.length ? costOf(c, dr.ings) : 0, known = valid && cocktailOf(c, dr.ings, dr.m), saved = p.drinks.find((r) => r.id === dr.id);
  const mode = d.barMode ?? 'book', q = (d.barQ ?? '').trim().toLowerCase(), bar = Object.entries(c.ingredients).filter(([, x]) => x.drink && (!q || x.name.toLowerCase().includes(q)));
  const groups = [['Alcohol', bar.filter(([, x]) => x.alcohol)], ['Fruit', bar.filter(([, x]) => !x.alcohol && x.cat === 'fruit')], ['Overig', bar.filter(([, x]) => !x.alcohol && x.cat !== 'fruit')]].filter((g) => g[1].length);
  const book = c.cocktails.map((x) => ({ x, miss: x.ings.filter((i) => !(p.stock[i] > 0)).length })).filter(({ x }) => !q || `${x.name} ${MIXERS[x.m]} ${names(c, x.ings)}`.toLowerCase().includes(q)).sort((a, b) => a.miss - b.miss);
  const save = () => { const n = p.drinks.length; ctx.onMenu = () => { const list = ctx.session.store.p[side].drinks, r = dr.id ? list.find((x) => x.id === dr.id) : list.length > n ? list.at(-1) : null; if (r) ctx.draft.mix = open(r); ctx.toast(saved ? 'Drankje bijgewerkt' : 'Staat op de drankkaart', 'good'); }; ctx.session.send({ a: 'drink', ...(dr.id != null ? { id: dr.id } : {}), name: dr.name, ings: dr.ings, m: dr.m, price: dr.price }); };
  const ready = Object.entries(c.drinks).map(([id, x]) => { const v = p.drinkPrices[id], n = p.stock[id] ?? 0, go = (dn) => ctx.session.send({ a: 'drinkPrice', id, price: v + dn }); return h(`div.rtd${n ? '' : '.none'}`, pic(ctx.icons[id]), h('span.grow', h('b', x.name), h('small', n ? `${n} koud in huis` : 'niet in huis')), stepper(`Prijs ${x.name}`, euro(v), { dec: () => go(-PRICE_STEP), inc: () => go(PRICE_STEP), canDec: v > PRICE_MIN, canInc: v < PRICE_MAX, cls: '.price' })); });
  return [
    h('aside.list', { 'data-s': 'bar-list' }, h('div.listhead', h('h3', 'Kant-en-klaar'), h('span.muted', 'uit de koelkast')), h('div.items.flat', ready),
      h('div.listhead', h('h3', 'Eigen drankjes'), h('span.muted', `${p.drinks.length} / ${MAX_DRINKS}`)), h('div.items.flat',
        p.drinks.map((r) => listItem(ctx, r, r.id === dr.id, mixPic(ctx, r.ings, r.m), `${euro(r.price)} · ${MIXERS[r.m]}`, () => load(r), true)), !p.drinks.length && h('p.empty', 'Nog geen eigen drankjes.')),
      h('button.btn.ghost.wide', { type: 'button', disabled: p.drinks.length >= MAX_DRINKS, onclick: () => load(null) }, icon('plus'), 'Nieuw drankje')),
    h('div.picker', h('div.tools', seg('Kiezen uit', [['book', `Cocktailboek (${c.cocktails.length})`], ['ings', 'Eigen mix']], mode, (v) => { d.barMode = v; d.barQ = ''; ctx.redraw(); }), search(ctx, 'barQ', mode === 'ings' ? 'Zoek een ingrediënt' : 'Zoek op naam of ingrediënt')),
      mode === 'ings' ? h('div.scroll', { 'data-s': 'bar-ings' }, groups.map(([t, list]) => h('section', h('h4', t), h('div.picks', list.map(([id]) => pickButton(ctx, id, dr.ings.includes(id), toggle))))), !groups.length && h('p.empty', 'Niets gevonden.'))
        : h('div.scroll', { 'data-s': 'bar-book' }, h('div.book', book.map(({ x, miss }) => h(`button${known === x ? '.on' : ''}`, { type: 'button', onclick: () => { dr.ings = [...x.ings]; dr.m = x.m; dr.name = ''; dr.auto = true; ctx.sound('click'); ctx.redraw(); } }, h('span.grow', h('b', x.name), h('small', names(c, x.ings))), x.ings.some((i) => c.ingredients[i].alcohol) && h('span.tag', 'alcohol'), h('span.tag', icon(x.m), MIXERS[x.m]), miss ? h('span.tag.warn', `${miss} niet in huis`) : h('span.tag.good', 'in huis')))), !book.length && h('p.empty', 'Geen drankje gevonden.'))),
    h('aside.edit', { 'data-s': 'bar-edit' }, h('div.head', h('div.pic', mixPic(ctx, dr.ings, dr.m)), h('div.grow', h('div.eyebrow', saved ? 'Drankje bewerken' : 'Nieuw drankje'), h('div.tags', known ? h('span.tag.accent', 'Bekende cocktail') : h('span.tag', valid ? 'Eigen mix' : 'Kies ingrediënten'), dr.ings.some((i) => c.ingredients[i].alcohol) && h('span.tag', 'alcohol')))),
      h('div.lbl', h('span', 'Bereiding'), seg('Bereiding', [['blend', 'Blender', 'blend'], ['shake', 'Shaker', 'shake']], dr.m, (v) => { dr.m = v; ctx.sound('click'); ctx.redraw(); })),
      h('label.lbl', 'Naam', h('input.field', { type: 'text', 'data-k': 'mixName', maxlength: 26, placeholder: valid ? defaultDrinkName(c, dr.ings, dr.m) : 'Naam van je drankje', value: dr.name, oninput: (e) => { dr.name = e.target.value; dr.auto = !dr.name; } })),
      h('div.lbl', h('span', 'Ingrediënten', h('span.muted', ` ${dr.ings.length} / ${MIX_MAX}`)), chosen(ctx, dr.ings, toggle, 'Kies een cocktail uit het boek of maak je eigen mix.')),
      missingNote(ctx, dr.ings),
      money(ctx, dr, cost, 'per glas', valid ? `Eén stuk van elk geeft ${MIX_SERVINGS} glazen. Bezoekers betalen hiervoor ongeveer ${euro(mixWorth(c, dr.ings, dr.m))}.` : `Kies ${MIX_MIN} tot ${MIX_MAX} ingrediënten. Eén stuk van elk geeft ${MIX_SERVINGS} glazen.`),
      saveRow(ctx, { saved, valid, why: `Kies ${MIX_MIN} tot ${MIX_MAX} ingrediënten`, onSave: save, onDel: () => { ctx.session.send({ a: 'delDrink', id: dr.id }); d.mix = null; } }))];
}
