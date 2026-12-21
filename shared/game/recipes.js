import { RECIPE_MIN, RECIPE_MAX } from '../config.js';

const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);

/** Smaakprofiel van een lijst ingrediënten: gemiddelde per smaak. */
export function flavourOf(country, ings) {
  const out = Object.fromEntries(Object.keys(country.flavours).map((f) => [f, 0]));
  const list = ings.filter((i) => i !== country.base);
  for (const i of list) for (const [f, v] of Object.entries(country.ingredients[i].taste)) out[f] += v;
  for (const f in out) out[f] /= list.length || 1;
  return out;
}

export function classicOf(country, ings) {
  return country.classics.find((c) => c.ings.length === ings.length && c.ings.every((i) => ings.includes(i))) ?? null;
}

export function defaultName(country, ings) {
  const classic = classicOf(country, ings);
  if (classic) return classic.name;
  const form = ings.includes(country.base) ? country.forms.base : country.forms.plain;
  const rest = ings.filter((i) => i !== country.base).sort((a, b) => (country.ingredients[b].main ? 1 : 0) - (country.ingredients[a].main ? 1 : 0));
  return rest.length ? `${form} ${rest.slice(0, 2).map((i) => country.ingredients[i].article).join(' & ')}` : form;
}

/** Inkoopkosten per portie. */
export const costOf = (country, ings) => ings.reduce((s, i) => s + country.ingredients[i].price / country.ingredients[i].portions, 0);

export function validIngredients(country, ings) {
  return Array.isArray(ings) && ings.length >= RECIPE_MIN && ings.length <= RECIPE_MAX
    && new Set(ings).size === ings.length && ings.every((i) => has(country.ingredients, i))
    && ings.some((i) => i !== country.base);
}

/**
 * Hoe lekker vindt iemand dit gerecht, van 0 tot 1?
 * Smaakmatch telt het zwaarst; favorieten, afkeer, balans en klassiekers sturen bij.
 */
export function tasteScore(country, ings, person) {
  const f = flavourOf(country, ings);
  let dot = 0, a = 0, b = 0;
  for (const k in f) { const p = Math.max(0, person.prefs[k] ?? 0); dot += f[k] * p; a += f[k] ** 2; b += p ** 2; }
  let s = a && b ? dot / Math.sqrt(a * b) : 0;
  s = s * 0.82;
  s += Math.min(2, ings.filter((i) => person.loves.includes(i)).length) * 0.09;
  s -= ings.filter((i) => person.hates.includes(i)).length * 0.16;
  const rest = ings.filter((i) => i !== country.base);
  if (!rest.some((i) => country.ingredients[i].main) && !classicOf(country, ings)) s -= 0.2; // geen echte vulling
  if (rest.length < 2) s -= 0.16;                                                            // te kaal
  if (classicOf(country, ings)) s += 0.1;
  return Math.max(0, Math.min(1, s));
}
