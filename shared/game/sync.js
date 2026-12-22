/** Verschil tussen de laatst verstuurde en de huidige spelstand, per sectie. `null` = verwijderd. */
export function diff(sent, sections) {
  const out = {};
  for (const [k, v] of Object.entries(sections)) { const s = JSON.stringify(v); if (sent.get(k) !== s) { sent.set(k, s); out[k] = v; } }
  for (const k of sent.keys()) if (!(k in sections)) { sent.delete(k); out[k] = null; }
  return Object.keys(out).length ? out : null;
}
export const newStore = () => ({ meta: { phase: 'lobby', ends: 0, length: 0, day: 0, festival: 0, country: 'streetfood' }, day: null, reviews: [], p: {}, k: {}, c: new Map() });
/** Verwerk een verschil in de lokale kopie van de spelstand. */
export function apply(store, patch) {
  for (const [key, v] of Object.entries(patch)) {
    const [kind, id] = key.split(':');
    if (id == null) store[kind] = v;
    else if (kind === 'c') { if (v) store.c.set(Number(id), v); else store.c.delete(Number(id)); }
    else store[kind][id] = v;
  }
}
