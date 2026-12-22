import { RECIPE_MIN, RECIPE_MAX, MIX_MIN, MIX_MAX, MIXERS } from '../config.js';

const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
export const sameSet = (a, b) => a.length === b.length && a.every((i) => b.includes(i));

/** Bodems: tortilla, pizzabodem, broodje, pasta, rijst, friet. Een gerecht heeft er hoogstens één. */
export const isBase = (country, i) => !!country.ingredients[i]?.base;
export const baseOf = (country, ings) => ings.find((i) => isBase(country, i)) ?? null;
/** Naam van de vorm: 'Taco', 'Pizza', ... of 'Bowl' zonder bodem. */
export const formOf = (country, ings) => { const b = baseOf(country, ings); return b ? country.ingredients[b].base : country.forms.plain; };
/** Moet dit gerecht in de oven? */
export const needsBake = (country, ings) => ings.some((i) => country.ingredients[i]?.bake);
/** Een bodem zonder eigen smaak telt niet mee in het smaakprofiel. */
const tasteless = (d) => d.base && !Object.keys(d.taste).length;

/** Smaakprofiel van een lijst ingrediënten: gemiddelde per smaak. */
export function flavourOf(country, ings) {
  const out = Object.fromEntries(Object.keys(country.flavours).map((f) => [f, 0]));
  const list = ings.filter((i) => !tasteless(country.ingredients[i]));
  for (const i of list) for (const [f, v] of Object.entries(country.ingredients[i].taste)) out[f] += v;
  for (const f in out) out[f] /= list.length || 1;
  return out;
}

export function classicOf(country, ings) {
  return country.classics.find((c) => sameSet(c.ings, ings)) ?? null;
}

export function defaultName(country, ings) {
  const classic = classicOf(country, ings);
  if (classic) return classic.name;
  const form = formOf(country, ings);
  const rest = ings.filter((i) => !isBase(country, i)).sort((a, b) => (country.ingredients[b].main ? 1 : 0) - (country.ingredients[a].main ? 1 : 0));
  return rest.length ? `${form} ${rest.slice(0, 2).map((i) => country.ingredients[i].article).join(' & ')}` : form;
}

/** Inkoopkosten per portie (gerecht) of per glas (drankje: één stuk van elk geeft `servings` glazen). */
export const costOf = (country, ings) => ings.reduce((s, i) => s + country.ingredients[i].price / country.ingredients[i].portions, 0);

export function validIngredients(country, ings) {
  return Array.isArray(ings) && ings.length >= RECIPE_MIN && ings.length <= RECIPE_MAX
    && new Set(ings).size === ings.length && ings.every((i) => has(country.ingredients, i) && country.ingredients[i].food !== false)
    && ings.filter((i) => isBase(country, i)).length <= 1 && ings.some((i) => !isBase(country, i));
}

/**
 * Hoe lekker vindt iemand dit gerecht, van 0 tot 1?
 * Smaakmatch telt het zwaarst; favorieten, afkeer, balans en klassiekers sturen bij.
 */
export function tasteScore(country, ings, person) {
  const f = flavourOf(country, ings), classic = classicOf(country, ings);
  let dot = 0, a = 0, b = 0;
  for (const k in f) { const p = Math.max(0, person.prefs[k] ?? 0); dot += f[k] * p; a += f[k] ** 2; b += p ** 2; }
  let s = a && b ? dot / Math.sqrt(a * b) : 0;
  s = s * 0.82;
  s += Math.min(2, ings.filter((i) => person.loves.includes(i)).length) * 0.09;
  s -= ings.filter((i) => person.hates.includes(i)).length * 0.16;
  const rest = ings.filter((i) => !isBase(country, i));
  if (!rest.some((i) => country.ingredients[i].main) && !classic) s -= 0.2; // geen echte vulling
  if (rest.length < 2 && !classic) s -= 0.16;                               // te kaal
  if (classic) s += 0.1;
  return Math.max(0, Math.min(1, s));
}

/* ---------- drankjes uit blender en shaker ---------- */
export const validMethod = (m) => has(MIXERS, m);
export function validMix(country, ings) {
  return Array.isArray(ings) && ings.length >= MIX_MIN && ings.length <= MIX_MAX
    && new Set(ings).size === ings.length && ings.every((i) => has(country.ingredients, i) && country.ingredients[i].drink === true);
}
export function cocktailOf(country, ings, m) {
  return country.cocktails.find((c) => c.m === m && sameSet(c.ings, ings)) ?? null;
}
export function defaultDrinkName(country, ings, m) {
  const known = cocktailOf(country, ings, m);
  if (known) return known.name;
  const form = ings.some((i) => country.ingredients[i].alcohol) ? 'Cocktail' : m === 'blend' ? 'Smoothie' : 'Mocktail';
  return `${form} ${ings.filter((i) => i !== 'ijs').slice(0, 2).map((i) => country.ingredients[i].article).join(' & ')}`.trim();
}
/** Hoeveel trek iemand in een drankje heeft: smaak maal voorkeur, opgeteld. */
export const drinkAppeal = (taste, prefs) => Object.entries(taste).reduce((s, [f, v]) => s + v * Math.max(0, prefs[f] ?? 0), 0);
/** Wat een gemixt drankje een bezoeker met budget 1 hoogstens waard is (centen). */
export const mixWorth = (country, ings, m) => (cocktailOf(country, ings, m) ? 780 : 540);
