import { h } from './dom.js';
import { ICON } from './icons.js';

/** Muziekknop linksboven, op elk scherm. Tijdens het lopen zit de muis vast; dan werkt de M-toets. */
export function musicButton(audio) {
  const el = h('button.music', { type: 'button', onclick: () => { toggle(); el.blur(); } });
  const show = () => { const t = audio.musicOn ? 'Muziek uitzetten (M)' : 'Muziek aanzetten (M)'; el.innerHTML = audio.musicOn ? ICON.music : ICON.musicOff; el.title = t; el.setAttribute('aria-label', t); };
  const toggle = () => { audio.setMusic(!audio.musicOn); show(); };
  document.addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && e.target.tagName !== 'INPUT') toggle(); });
  show();
  return el;
}
