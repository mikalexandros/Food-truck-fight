/** Kookkwaliteit van 0 tot 1: hoe goed iets gesneden, gegrild en opgediend is. */
export const PERFECT = 0.4;        // deel tussen gaar en verbrand waarin iets perfect is
export const CHOP_PERIOD = 1.4;    // seconden voor één keer heen en weer
export const CHOP_ZONE = [0.32, 0.68];
export const COLD_AFTER = 45;      // seconden tot een gerecht koud wordt

/** Plek van het mes op de snijbalk (0..1); server en client rekenen hetzelfde uit. */
export function chopPos(since) { const p = (((since / CHOP_PERIOD) % 1) + 1) % 1; return p < 0.5 ? p * 2 : 2 - p * 2; }
export const chopHit = (since) => { const v = chopPos(since); return v >= CHOP_ZONE[0] && v <= CHOP_ZONE[1]; };

/** Tot wanneer (seconden per kant) het vlees perfect is. */
export const perfectUntil = (def) => def.done + (def.burn - def.done) * PERFECT;
export function grillQuality(def, cook) {
  const one = (t) => { const over = (t - def.done) / (def.burn - def.done); return over <= PERFECT ? 1 : Math.max(0.3, 1 - ((over - PERFECT) / (1 - PERFECT)) * 0.7); };
  return cook.reduce((s, t) => s + one(t), 0) / cook.length;
}
export const isCold = (dish, now) => dish.t != null && now - dish.t > COLD_AFTER;
export const dishQuality = (dish, now) => Math.max(0, (dish.q ?? 1) - (isCold(dish, now) ? 0.3 : 0));
export const round2 = (v) => Math.round(v * 100) / 100;
/** Sterren (1 tot 3) voor in beeld. */
export const stars = (q) => (q >= 0.85 ? 3 : q >= 0.6 ? 2 : 1);
