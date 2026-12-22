import { COINS } from '../config.js';

/** Zo min mogelijk biljetten en munten voor een bedrag. */
export function makeCoins(cents) {
  const out = [];
  for (const c of COINS) while (cents >= c) { out.push(c); cents -= c; }
  return out;
}
export const sum = (coins) => coins.reduce((a, b) => a + b, 0);

/** Waarmee betaalt een klant? Soms gepast, vaak met een rond biljet. */
export function choosePayment(total, r) {
  if (r() < 0.2) return makeCoins(total);
  const options = [];
  for (const note of [500, 1000, 2000, 5000]) if (note > total) options.push([note]);
  const up5 = Math.ceil(total / 500) * 500, up1 = Math.ceil(total / 100) * 100;
  if (up5 > total) options.push(makeCoins(up5), makeCoins(up5));
  if (up1 > total) options.push(makeCoins(up1));
  options.sort((a, b) => sum(a) - sum(b));
  return options.length ? options[Math.min(options.length - 1, Math.floor(r() ** 1.6 * options.length))] : makeCoins(total);
}
