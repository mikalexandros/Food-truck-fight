import { h } from './dom.js';
import { ICON } from './icons.js';
import { euro, DAYS, MAX_RECIPES, RECIPE_MAX, RECIPE_MIN, PRICE_MIN, PRICE_MAX, PRICE_STEP, STOCK_MAX, SIDES, PACKS } from '@shared/config.js';
import { comma } from '../world/reviewboard.js';
import { flavourOf, classicOf, defaultName, costOf, validIngredients } from '@shared/game/recipes.js';

const icon = (n) => h('span', { html: ICON[n] ?? '' });
const img = (src, alt = '') => h('img', { src, alt, draggable: 'false' });

/** Schil om alle panelen. `ctx` bevat session, country, icons en `close()`. */
function frame({ title, sub, right, tone = '', small }, body, footer) {
  return h('div.shade', h(`section.panel${tone ? `.${tone}` : ''}${small ? '.small' : ''}`, { role: 'dialog', 'aria-label': title },
    h('header', h('div', h('h2', title), sub && h('p', sub)), right && h('div.right', right)), h('div.body', body), footer && h('footer', footer)));
}
const readyButton = (ctx, text) => { const on = ctx.session.store.p[ctx.session.side].ready; return h(`button.btn${on ? '.plain' : ''}`, { onclick: () => ctx.session.send({ a: 'ready' }) }, on ? 'Wachten op je rivaal…' : text); };

/** Smaakbalken. Met `want` erbij worden beide op dezelfde schaal gebracht, want alleen de verhouding telt. */
function flavours(country, values, want) {
  const max = 3, len = (o) => Math.hypot(...Object.values(o));
  if (values && want && len(values)) { const k = len(want) / len(values); values = Object.fromEntries(Object.entries(values).map(([f, v]) => [f, v * k])); }
  return h('div.fl', Object.entries(country.flavours).map(([f, d]) => [h('span', d.name), h('div.b', h('i', { style: { width: `${Math.min(100, ((values?.[f] ?? 0) / max) * 100)}%`, background: d.color } }), want && h('u', { style: { left: `${Math.min(100, ((want[f] ?? 0) / max) * 100)}%` }, title: 'Zo sterk willen bezoekers dit' }))]));
}

export function lobbyPanel(ctx) {
  const { store, side, code } = ctx.session, url = `${location.origin}${location.pathname}?kamer=${code}`, full = SIDES.every((s) => store.p[s].joined);
  const copy = async (e) => { const b = e.currentTarget; try { await navigator.clipboard.writeText(url); b.textContent = 'Gekopieerd!'; } catch { b.parentNode.querySelector('input').select(); b.textContent = 'Druk Ctrl+C'; } };
  return frame({ title: full ? 'Jullie zijn compleet' : 'Nodig je rivaal uit', sub: full ? 'Klik allebei op klaar, dan begint dag 1.' : 'Stuur de link of geef de kamercode door.', right: [h('small', 'Kamercode'), h('span.code', code)], small: true, tone: 'rose' },
    [!full && h('div.invite', h('input', { type: 'text', readonly: true, value: url, 'aria-label': 'Uitnodigingslink' }), h('button.btn.teal', { onclick: copy }, 'Kopieer link')),
      h('div.result', SIDES.map((s) => { const p = store.p[s]; return h(`div.side.${s}`, h('h3', p.joined ? p.name : 'Nog leeg'), h('p', !p.joined ? 'Wacht op een speler…' : p.ready ? 'Is klaar' : s === side ? 'Dat ben jij' : 'Maakt zich klaar')); }))],
    [h('span.note', 'Je begint met €500 en speelt 3 dagen.'), full ? readyButton(ctx, 'Ik ben klaar') : h('button.btn', { disabled: true }, 'Wacht op je rivaal')]);
}

/** Niet weg te klikken melding: tegenstander of verbinding weg, of het spel is gestopt. */
export function noticePanel({ title, sub, action }) { return frame({ title, sub, small: true, tone: 'ink' }, h('div.muted', { style: { 'font-size': '18px' } }, action ? 'Je kunt meteen een nieuwe kamer maken.' : 'Het spel staat stil en gaat vanzelf verder.'), action && [h('button.btn', { onclick: action }, 'Naar het begin')]); }

export function hintsPanel(ctx) {
  const { store } = ctx.session, d = store.day, c = ctx.country, w = c.weather[d.forecast];
  return frame({ title: `Dag ${store.meta.day}: bezoekers uit ${d.region}`, sub: 'Lees de hints. Je koopt zo meteen in voor vandaag.', right: [h('small', c.name), c.festival] },
    [h('div.hint-hero', h('div.flag', { 'aria-label': `Vlag van ${c.name}` }, c.flag.map((x) => h('i', { style: { background: x } }))),
      h('div.hint-box.grow', h('h3', `Verwacht: ${c.name}, ${d.region}`), h('ul', d.hints.map((x) => h('li', x))))),
    h('div.row', { style: { 'margin-top': '20px' } },
      h('div.hint-box.grow', h('div.row', h('span.big', { html: ICON[d.forecast] }), h('div', h('h3', `${w.name} (${d.sure}% kans)`), h('p', w.hint)))),
      h('div.hint-box.grow', h('h3', 'Smaakvoorkeur'), flavours(c, d.prefs)),
      h('div.hint-box', h('h3', 'Favoriet'), d.loves.map((i) => h('div.loved', img(ctx.icons[i]), h('span', c.ingredients[i].name)))))],
    [h('span.note', 'Het weer kan nog omslaan.'), readyButton(ctx, 'Naar de groothandel')]);
}

export function shopPanel(ctx) {
  const { store, side } = ctx.session, c = ctx.country, p = store.p[side], cart = (ctx.draft.cart ??= {}), prices = store.day.prices;
  const total = Object.entries(cart).reduce((s, [id, n]) => s + prices[id] * n, 0), count = Object.values(cart).reduce((a, b) => a + b, 0);
  const set = (id, d) => { const have = p.stock[id] ?? 0, n = Math.max(0, Math.min(STOCK_MAX - have, (cart[id] ?? 0) + d)); if (n) cart[id] = n; else delete cart[id]; ctx.sound('click'); ctx.redraw(); };
  const PREP = { cut: 'snijden', grill: 'grillen', none: 'direct klaar' };
  const card = (id, d, drink) => h(`article.ware${cart[id] ? '.on' : ''}`, p.stock[id] ? h('span.stock', `${p.stock[id]} op voorraad`) : null, img(ctx.icons[id]), h('h3', d.name), h('div.p', euro(prices[id])), h('div.m', PACKS[id] ? d.info : drink ? 'per beker' : `${d.portions} porties, ${PREP[d.prep]}`),
    h('div.step', h('button', { 'aria-label': `Minder ${d.name}`, disabled: !cart[id], onclick: (e) => set(id, e.shiftKey ? -5 : -1) }, '−'), h('b', cart[id] ?? 0), h('button', { 'aria-label': `Meer ${d.name}`, disabled: (p.stock[id] ?? 0) + (cart[id] ?? 0) >= STOCK_MAX, onclick: (e) => set(id, e.shiftKey ? 5 : 1) }, '+')));
  return frame({ title: 'Mercado Directo', sub: 'Jouw online groothandel. Bestellingen liggen meteen in de koelkast.', right: [h('small', 'Jouw saldo'), euro(p.money)] },
    h('div.shop', h('div', h('h3.shelf-title', 'Ingrediënten'), h('div.goods', Object.entries(c.ingredients).map(([id, d]) => card(id, d))), h('h3.shelf-title', 'Drinken'), h('div.goods', Object.entries(c.drinks).map(([id, d]) => card(id, d, true))), h('h3.shelf-title', 'Bakjes om het eten in te doen'), h('div.goods', Object.entries(PACKS).map(([id, d]) => card(id, d))), h('p.muted', 'Zonder bakje krijgt je klant een servet. Dat kost je punten op de recensiezuil.')),
      h('aside.cart', h('h3', icon('cart'), 'Winkelmandje'), count ? h('ul', Object.entries(cart).map(([id, n]) => h('li', h('span', `${n}× ${(c.ingredients[id] ?? c.drinks[id] ?? PACKS[id]).name}`), h('span', euro(n * prices[id]))))) : h('ul', h('li', 'Nog leeg. Shift + klik telt per 5.')),
        h('div.sum', h('div.tot', h('span', 'Totaal'), h('span', euro(total))), h('div', h('span', 'Daarna over'), h('span', euro(p.money - total)))),
        h('button.btn.teal', { disabled: !count || total > p.money, onclick: () => { ctx.onBought = () => { ctx.draft.cart = {}; }; ctx.session.send({ a: 'buy', cart: { ...cart } }); } }, total > p.money ? 'Te weinig geld' : 'Bestellen'))),
    [h('span.note', `Vandaag: bezoekers uit ${store.day.region}, ${c.weather[store.day.forecast].name.toLowerCase()} verwacht.`), readyButton(ctx, 'Klaar met inkopen')]);
}

export function menuPanel(ctx) {
  const { store, side } = ctx.session, c = ctx.country, p = store.p[side], sell = store.meta.phase === 'sell';
  const dr = (ctx.draft.recipe ??= p.recipes[0] ? { ...p.recipes[0], ings: [...p.recipes[0].ings], auto: false } : fresh());
  const load = (r) => { ctx.draft.recipe = r ? { ...r, ings: [...r.ings], auto: false } : fresh(); ctx.redraw(); };
  const drinks = [h('h3.shelf-title', 'Drinken'), Object.entries(c.drinks).map(([id, d]) => { const v = p.drinkPrices[id], go = (x) => ctx.session.send({ a: 'drinkPrice', id, price: v + x }); return h('div.drinkrow', img(ctx.icons[id]), h('div', d.name, h('div.muted', { style: { 'font-size': '13px' } }, `${p.stock[id] ?? 0} op voorraad`)), sell ? h('b', { style: { 'margin-left': 'auto' } }, euro(v)) : h('div.step', h('button', { 'aria-label': 'Goedkoper', disabled: v <= PRICE_MIN, onclick: () => go(-PRICE_STEP) }, '−'), h('b', euro(v)), h('button', { 'aria-label': 'Duurder', disabled: v >= PRICE_MAX, onclick: () => go(PRICE_STEP) }, '+'))); })];
  if (sell) return frame({ title: 'Jouw menukaart', sub: 'Iets op? Zet het op uitverkocht, dan bestelt niemand het meer.', small: true },
    [p.recipes.map((r) => h('div.dish-card', { style: { cursor: 'default' } }, img(ctx.icons.dish(r.ings)), h('div.grow', h('h3', r.name), h('div.muted', r.ings.map((i) => c.ingredients[i].name).join(', '))), h(`button.btn${r.soldOut ? '.teal' : '.plain'}`, { style: { 'font-size': '17px', padding: '12px 16px' }, onclick: () => ctx.session.send({ a: 'soldOut', id: r.id }) }, r.soldOut ? 'Weer verkopen' : 'Uitverkocht'))), drinks],
    [h('button.btn', { onclick: ctx.close }, 'Terug naar de truck')]);
  const toggle = (id) => { const i = dr.ings.indexOf(id); if (i >= 0) dr.ings.splice(i, 1); else if (dr.ings.length < RECIPE_MAX) dr.ings.push(id); else { ctx.toast(`Maximaal ${RECIPE_MAX} ingrediënten`, 'bad'); return; } ctx.sound('click'); if (dr.auto) dr.name = ''; ctx.redraw(); };
  const valid = validIngredients(c, dr.ings), cost = dr.ings.length ? costOf(c, dr.ings) : 0, classic = valid && classicOf(c, dr.ings), saved = p.recipes.find((r) => r.id === dr.id);
  const step = (d) => { dr.price = Math.max(PRICE_MIN, Math.min(PRICE_MAX, dr.price + d)); ctx.sound('click'); ctx.redraw(); };
  return frame({ title: 'Stel je menu samen', sub: `Bedenk ${RECIPE_MIN} tot ${RECIPE_MAX} ingrediënten per gerecht en kies je prijs.`, right: [h('small', 'Op je menu'), `${p.recipes.length} van ${MAX_RECIPES}`], tone: 'rose' },
    h('div.menu', h('div', h('h3.shelf-title', 'Menukaart'), p.recipes.map((r) => h(`button.dish-card${r.id === dr.id ? '.on' : ''}`, { onclick: () => load(r) }, img(ctx.icons.dish(r.ings)), h('div', h('h3', r.name), h('div.p', euro(r.price))))), p.recipes.length < MAX_RECIPES && h(`button.dish-card.empty${dr.id == null ? '.on' : ''}`, { onclick: () => load(null) }, 'Nieuw gerecht'), drinks),
      h('div', h('div.pick', Object.entries(c.ingredients).map(([id, d]) => { const n = (p.stock[id] ?? 0) * d.portions; return h(`button${dr.ings.includes(id) ? '.on' : ''}${n ? '' : '.none'}`, { 'aria-pressed': String(dr.ings.includes(id)), onclick: () => toggle(id) }, img(ctx.icons[id]), d.name, h('small', n ? `${n} porties` : 'niet in huis')); })),
        h('details.book', { open: ctx.draft.book, ontoggle: (e) => { ctx.draft.book = e.target.open; } }, h('summary', `Receptenboek: ${c.classics.length} klassiekers`), h('div.chips', c.classics.map((x) => { const miss = x.ings.filter((i) => !(p.stock[i] > 0)).length; return h(`button${classicOf(c, dr.ings) === x ? '.on' : ''}${miss ? '.none' : ''}`, { title: x.ings.map((i) => c.ingredients[i].name).join(', '), onclick: () => { dr.ings = [...x.ings]; dr.name = ''; dr.auto = true; ctx.sound('click'); ctx.redraw(); } }, x.name, miss ? h('small', `${miss} niet in huis`) : null); }))),
        h('div.builder', h('div.pic', dr.ings.length ? img(ctx.icons.dish(dr.ings), 'Voorbeeld van je gerecht') : h('span.muted', 'Kies ingrediënten'), classic && h('span.tag', 'Klassieker!')),
          h('div', h('input', { type: 'text', maxlength: 26, 'aria-label': 'Naam van het gerecht', placeholder: valid ? defaultName(c, dr.ings) : 'Naam van je gerecht', value: dr.name, oninput: (e) => { dr.name = e.target.value; dr.auto = !dr.name; } }),
            h('div.price', h('div.step', h('button', { 'aria-label': 'Goedkoper', onclick: (e) => step(e.shiftKey ? -200 : -PRICE_STEP) }, '−'), h('b', euro(dr.price)), h('button', { 'aria-label': 'Duurder', onclick: (e) => step(e.shiftKey ? 200 : PRICE_STEP) }, '+')), h('span.muted', `Kosten ${euro(Math.round(cost))} per stuk`)),
            h('div.row', { style: { 'margin-top': '14px', 'align-items': 'end' } }, h('div.grow', flavours(c, dr.ings.length ? flavourOf(c, dr.ings) : null, store.day.prefs), h('div.muted', { style: { 'font-size': '14px', 'margin-top': '6px' } }, 'Het streepje is wat bezoekers vandaag zoeken.')),
              h('div', { style: { display: 'grid', gap: '10px' } }, saved && h('button.btn.plain', { style: { 'font-size': '17px', padding: '12px 18px' }, onclick: () => { ctx.session.send({ a: 'delRecipe', id: dr.id }); ctx.draft.recipe = null; ctx.redraw(); } }, 'Verwijderen'),
                h('button.btn.teal', { disabled: !valid, onclick: () => { const n = p.recipes.length; ctx.onMenu = () => { const list = ctx.session.store.p[side].recipes; const r = dr.id ? list.find((x) => x.id === dr.id) : list.length > n ? list.at(-1) : null; if (r) ctx.draft.recipe = { ...r, ings: [...r.ings], auto: false }; ctx.toast('Staat op het menu', 'good'); }; ctx.session.send({ a: 'recipe', id: dr.id, name: dr.name, ings: dr.ings, price: dr.price }); } }, saved ? 'Opslaan' : 'Op het menu'))))))),
    [h('span.note', 'Tip: snijd en gril alvast wat voor het eerste uur.'), h('button.btn.plain', { onclick: ctx.close }, 'De keuken in'), readyButton(ctx, 'Klaar voor de verkoop')]);
}
const fresh = () => ({ id: null, name: '', ings: [], price: 850, auto: true });

export function dayPanel(ctx) {
  const { store } = ctx.session, last = store.meta.day >= DAYS;
  const avg = (d) => (d.marks ? comma(d.gradeSum / d.marks) : 'geen');
  const quotes = (s) => (store.reviews ?? []).filter((r) => r.side === s && r.day === store.meta.day).slice(0, 3).map((r) => h('div.quote', h('b', r.grade), h('span', `${r.name}: “${r.text}”`)));
  const col = (s) => { const p = store.p[s], d = p.days.at(-1), own = d.profit != null; return h(`div.side.${s}`, h('h3', p.name), h('div.big', own ? signed(d.profit) : 'Winst geheim'), h('table', row('Cijfer vandaag', avg(d)), own && [row('Omzet', euro(d.revenue)), row('Waarvan fooi', euro(d.tips)), row('Inkoop', `−${euro(d.bought)}`)], row('Klanten geholpen', d.served), row('Klanten weggelopen', d.lost), row('Boze klanten', d.angry), row('Weggegooid', d.wasted), own && row('Te veel wisselgeld', euro(d.overpaid))), quotes(s)); };
  return frame({ title: `Dag ${store.meta.day} zit erop`, sub: `Bezoekers uit ${store.day.region}, ${ctx.country.weather[store.day.weather].name.toLowerCase()}.`, right: [h('small', 'Festival'), `Dag ${store.meta.day} van ${DAYS}`] }, h('div.result', SIDES.map(col)), [h('span.note', 'Wat in de koelkast ligt, blijft goed voor morgen.'), readyButton(ctx, last ? 'Naar de eindstand' : 'Volgende dag')]);
}
const row = (a, b) => h('tr', h('td', a), h('td', b));
const signed = (v) => `${v < 0 ? '−' : '+'}${euro(Math.abs(v))}`;

export function festivalPanel(ctx) {
  const { store, side } = ctx.session, r = store.meta.result, w = r.winner;
  return frame({ title: !w ? 'Gelijkspel!' : w === side ? 'Jij wint het festival!' : `${store.p[w].name} wint het festival`, sub: w ? 'De meeste winst na 3 dagen, dus 1 punt erbij.' : 'Jullie maakten precies evenveel winst. Niemand krijgt een punt.', right: h('span', { html: ICON.trophy, style: { 'font-size': '54px' } }), tone: 'ink' },
    h('div.result', SIDES.map((s) => { const p = store.p[s], own = p.money != null; return h(`div.side.${s}`, h('h3', p.name), h('div.big', own ? signed(r.profit[s]) : 'Winst geheim'), h('table', p.days.map((d, i) => row(`Dag ${i + 1}`, own ? signed(d.profit) : `${d.served} klanten`)), own && row('Saldo', euro(p.money)), row('Cijfer', comma(p.grade)), row('Punten', p.points)), own && ctx.sponsorNote(p) && h('p', { style: { 'margin-top': '10px' } }, ctx.sponsorNote(p))); })),
    [h('span.note', 'Je geld gaat mee naar het volgende festival.'), readyButton(ctx, 'Volgend festival')]);
}

export function pausePanel(ctx) {
  const range = (label, value, min, max, step, fn) => h('label.setting', h('span', label), h('input', { type: 'range', min, max, step, value, oninput: (e) => fn(Number(e.target.value)) }));
  return frame({ title: ctx.pauseTitle ?? 'Klik om te spelen', sub: ctx.pauseSub ?? 'De muis bestuurt je blik. Het spel loopt door.', small: true, tone: 'ink' },
    [range('Geluid', ctx.audio.volume, 0, 1, 0.05, (v) => ctx.audio.setVolume(v)), range('Muissnelheid', ctx.me.sensitivity, 0.3, 2.5, 0.1, (v) => ctx.me.setSensitivity(v)),
      h('div.keys.dark', h('span', h('kbd', 'W A S D'), 'lopen'), h('span', h('kbd', 'Klik'), 'pakken en doen'), h('span', h('kbd', 'Rechts'), 'munt terugleggen'), h('span', h('kbd', 'Tab'), 'menukaart'), h('span', h('kbd', 'M'), 'muziek aan/uit'), h('span', h('kbd', 'Esc'), 'muis vrij'))],
    [ctx.session.leave && h('button.btn.plain', { style: { 'margin-right': 'auto' }, onclick: (e) => { const b = e.currentTarget; if (b.dataset.sure) { ctx.session.leave(); location.href = location.pathname; } else { b.dataset.sure = '1'; b.textContent = 'Zeker weten? Stop voor beiden'; } } }, 'Stoppen'), h('button.btn', { onclick: () => ctx.me.lock() }, 'Verder spelen')]);
}
