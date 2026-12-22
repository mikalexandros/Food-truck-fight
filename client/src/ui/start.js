import { h } from './dom.js';
import { OnlineSession } from '../net/online.js';

/** Startscherm: naam kiezen, kamer maken of meedoen. Na een herlaadbeurt keer je vanzelf terug naar je plek. */
export function startScreen({ code, audio, enter }) {
  const invited = /^[A-Za-z]{4}$/.test(code ?? '') ? code.toUpperCase() : null;
  const name = h('input.field', { type: 'text', maxlength: 14, placeholder: 'Jouw naam', value: localStorage.getItem('ttt.name') ?? '', autocomplete: 'nickname', spellcheck: 'false' });
  const codeIn = h('input.field', { type: 'text', maxlength: 4, placeholder: 'Kamercode', 'aria-label': 'Kamercode', autocomplete: 'off', spellcheck: 'false' });
  const status = h('div.status', { role: 'status' }), make = h('button.btn.accent.lg', { type: invited ? 'button' : 'submit' }, invited ? `Doe mee met kamer ${invited}` : 'Maak een kamer'), join = h('button.btn.ghost', { type: 'button' }, 'Doe mee');
  const say = (t, bad) => { status.textContent = t; status.classList.toggle('bad', !!bad); };
  const go = async (hello) => {
    if (make.disabled) return;
    if (navigator.userActivation?.hasBeenActive ?? true) audio.start(); localStorage.setItem('ttt.name', name.value.trim()); make.disabled = join.disabled = true; say('Verbinden…');
    try { const s = await OnlineSession.open({ name: name.value.trim(), ...hello }, say); history.replaceState(null, '', `${location.pathname}?${new URLSearchParams({ ...Object.fromEntries(new URLSearchParams(location.search)), kamer: s.code })}`); enter(s); } catch (e) { sessionStorage.removeItem('ttt.seat'); say(e.message, true); make.disabled = join.disabled = false; fresh.hidden = !invited; }
  };
  const fresh = h('button.btn.ghost', { type: 'button', hidden: true, onclick: () => { location.href = location.pathname; } }, 'Maak zelf een kamer');
  const main = () => go(invited ? { t: 'join', code: invited } : { t: 'create' });
  const joinCode = () => { const c = codeIn.value.trim(); if (!/^[A-Za-z]{4}$/.test(c)) return say('Een kamercode heeft 4 letters.', true); go({ t: 'join', code: c }); };
  if (invited) make.addEventListener('click', main);
  join.addEventListener('click', joinCode); codeIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); joinCode(); } });
  const root = h('section.start', h('div.card', h('h1.wordmark', h('span.mark', { 'aria-hidden': 'true' }, h('i'), h('i')), h('span', 'Truck ', h('em', 'tegen'), ' Truck')),
    h('p.lead', 'Run je eigen foodtruck. Kook, reken af en verdien in drie dagen meer dan de truck aan de overkant.'),
    h('form', { onsubmit: (e) => { e.preventDefault(); main(); } }, h('label', 'Jouw naam', name), make, !invited && [h('div.sep', 'of doe mee met een code'), h('div.or', codeIn, join)], status, fresh),
    h('div.facts', h('div', h('b', '2 spelers'), 'online duel'), h('div', h('b', '3 dagen'), 'per festival'), h('div', h('b', '€500'), 'startgeld'))));
  try { const seat = JSON.parse(sessionStorage.getItem('ttt.seat')); if (seat && (!invited || seat.code === invited)) go({ t: 'join', ...seat }); } catch { /* geen bewaarde plek */ }
  return { root };
}
