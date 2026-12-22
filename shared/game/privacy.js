import { other } from '../config.js';

const MONEY_STATS = ['start', 'end', 'revenue', 'bought', 'overpaid', 'profit', 'tips'];
const strip = (o) => (o ? Object.fromEntries(Object.entries(o).filter(([k]) => !MONEY_STATS.includes(k))) : o);

/** Spelstand zoals één speler hem mag zien: alles over het geld van de ander blijft weg. */
export function maskFor(side, sections) {
  if (!side) return sections;
  const o = other(side), out = { ...sections }, p = sections[`p:${o}`], k = sections[`k:${o}`];
  out[`p:${o}`] = { ...p, money: null, startMoney: null, sponsor: null, stock: Object.fromEntries(Object.entries(p.stock).map(([id, n]) => [id, Math.min(n, 3)])), stats: strip(p.stats), days: p.days.map(strip) };
  const h = k.held;
  out[`k:${o}`] = { ...k, till: k.till ? {} : null, held: h && (h.k === 'cash' || h.k === 'change') ? { k: h.k, coins: [] } : h };
  if (sections.meta.result) out.meta = { ...sections.meta, result: { ...sections.meta.result, profit: { [side]: sections.meta.result.profit[side] } } };
  for (const key in out) if (key.startsWith('c:') && out[key].side === o) out[key] = { ...out[key], order: null, cash: null, paid: 0, given: 0 };
  return out;
}
/** Idem voor gebeurtenissen: bedragen gaan alleen naar de eigenaar. */
export function eventFor(side, e) {
  if (!e.side || e.side === side) return e;
  const { total, amount, extra, missing, tip, ...rest } = e; return rest;
}
