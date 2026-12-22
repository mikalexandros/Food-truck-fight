import { dishQuality, isCold } from './quality.js';
import { PACKS } from '../config.js';

const LINES = {
  top: ['Hier kom ik voor terug!', 'Beste hap van het festival!', 'Hemels. Meer zeg ik niet.', 'Mijn oma zou jaloers zijn.'],
  goed: ['Lekker gegeten.', 'Prima hap, vriendelijke truck.', 'Smaakte goed!'],
  matig: ['Gaat wel, niet bijzonder.', 'Kon beter.', 'Mwah.'],
  slecht: ['Zonde van mijn geld.', 'Hier kom ik niet meer.'],
  wachten: ['Eindeloos gewacht en niks gekregen!'], wisselgeld: ['Ze gaven te weinig geld terug!'],
  koud: ['Het was koud toen ik het kreeg.'], kwaliteit: ['Slordig gesneden of te lang op het vuur.'],
  servet: ['Geen bakje! Alles droop op mijn schoen.'], traag: ['Lekker, maar wat duurde dat lang.'], fout: ['Eerst kreeg ik het verkeerde gerecht.'],
};

/** Rapportcijfer (1 tot 10) met uitleg, op basis van smaak, kookkunst, bakje, wachttijd en wisselgeld. */
export function makeReview(rng, { failed, taste, dish, now, patience, short, wrong, kind, drink }) {
  if (failed) return { grade: failed === 'wisselgeld' ? 2 : 3, text: rng.pick(LINES[failed]) };
  const q = dishQuality(dish, now), pack = PACKS[dish.pack];
  let n = 3.3 + 2.8 * taste + 2 * q + 0.9 * patience + (pack ? pack.bonus : -1.4);
  if (drink != null) n += 0.4 * drink; // een vers gemixt drankje erbij
  if (short) n -= 1.5;
  n -= wrong * 0.8;
  if (kind === 'gezellig') n += 0.4; if (kind === 'fijnproever') n -= 0.4;
  const grade = Math.max(1, Math.min(10, Math.round(n)));
  // Noem het grootste minpunt, zodat de speler weet wat beter kan.
  const flaws = [[short ? 1.5 : 0, 'wisselgeld'], [wrong * 0.8, 'fout'], [isCold(dish, now) ? 1 : 0, 'koud'], [pack ? 0 : 1.4, 'servet'], [(1 - q) * 2, 'kwaliteit'], [(1 - patience) * 0.9, 'traag']].sort((a, b) => b[0] - a[0]);
  const key = grade < 9 && flaws[0][0] > 0.6 ? flaws[0][1] : grade >= 9 ? 'top' : grade >= 7 ? 'goed' : grade >= 5 ? 'matig' : 'slecht';
  return { grade, text: rng.pick(LINES[key]) };
}

/** Gemiddeld cijfer over de laatste recensies; een nieuwe truck begint rond de 7. */
export function averageGrade(marks) { const m = marks.slice(-14); return Math.round(((7 * 3 + m.reduce((a, b) => a + b, 0)) / (3 + m.length)) * 10) / 10; }
