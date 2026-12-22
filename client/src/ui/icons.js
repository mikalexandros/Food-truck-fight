import { h } from './dom.js';

/** Lijniconen op een raster van 24, lijndikte 1.75, kleur volgt de tekst. */
const s = (body) => `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const rays = Array.from({ length: 8 }, (_, i) => `<path d="M12 2.5v2" transform="rotate(${i * 45} 12 12)"/>`).join('');
const cloud = '<path d="M7 18.500h10a4 4 0 0 0 .500-7.970A5.500 5.500 0 0 0 7.100 9.600 4.500 4.500 0 0 0 7 18.500z"/>';
const notes = '<path d="M9 18V5.500l10-2V16"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>';
export const ICON = {
  zonnig: s(`<circle cx="12" cy="12" r="4"/>${rays}`),
  hitte: s(`<circle cx="12" cy="12" r="4"/>${rays}<path d="M12 10v4"/>`),
  bewolkt: s(cloud),
  regen: s('<path d="M7 15.500h10a4 4 0 0 0 .500-7.970A5.500 5.500 0 0 0 7.100 6.600 4.500 4.500 0 0 0 7 15.500z"/><path d="M8.500 18.500l-.8 2.500M12.500 18.500l-.8 2.500M16.500 18.500l-.8 2.500"/>'),
  star: '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true"><path d="M12 2.800l2.800 5.900 6.400.8-4.700 4.400 1.200 6.300L12 17.100l-5.700 3.100 1.200-6.300L2.800 9.500l6.400-.8z"/></svg>',
  check: s('<path d="M5 12.500l4.500 4.500L19 7"/>'),
  cart: s('<path d="M3 4h2.500l2.300 10.500h9.700L19.500 7H6.200"/><circle cx="9" cy="18.500" r="1.300"/><circle cx="16.500" cy="18.500" r="1.300"/>'),
  heart: s('<path d="M12 20s-7.500-4.600-7.500-10.200A4.200 4.200 0 0 1 12 7.300a4.200 4.200 0 0 1 7.500 2.500C19.500 15.400 12 20 12 20z"/>'),
  music: s(notes),
  musicOff: s(`<g opacity=".45">${notes}</g><path d="M4 4l16 16"/>`),
  trophy: s('<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.500c0 3 1.300 4.500 3.700 4.500M16 6h3.500c0 3-1.300 4.500-3.700 4.500M12 13v4M8.500 20h7M9.500 17h5"/>'),
  laptop: s('<rect x="4.500" y="5" width="15" height="10.500" rx="1.500"/><path d="M2.500 19h19"/>'),
  close: s('<path d="M6 6l12 12M18 6L6 18"/>'),
  search: s('<circle cx="11" cy="11" r="6"/><path d="M15.500 15.500L20 20"/>'),
  plus: s('<path d="M12 5.500v13M5.500 12h13"/>'),
  minus: s('<path d="M5.500 12h13"/>'),
  trash: s('<path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l.8 12.500h9.400L17.500 7M10 10.500v6M14 10.500v6"/>'),
  blend: s('<path d="M7 3.500h10l-1.200 10H8.200zM9 3.500V2M8.200 13.500L6.500 20.500h11l-1.700-7M10.500 17h3"/>'),
  shake: s('<path d="M8 8.500h8l-1 12H9zM8.500 8.500l1-3.500h5l1 3.500M10.500 5V3h3v2"/>'),
  glass: s('<path d="M7 4h10l-1.200 16H8.200zM7.400 9h9.200"/>'),
  users: s('<circle cx="9" cy="8.500" r="3"/><path d="M3.500 19.500a5.500 5.500 0 0 1 11 0M15.500 5.800a3 3 0 0 1 0 5.400M17 14.300a5.500 5.500 0 0 1 3.500 5.200"/>'),
  store: s('<path d="M4 9.500l1.500-5h13l1.500 5M5 9.500V20h14V9.500M4 9.500h16M10 20v-5.500h4V20"/>'),
  book: s('<path d="M5 4.500h10.500A2.500 2.500 0 0 1 18 7v13H7.500A2.500 2.500 0 0 1 5 17.500zM5 17.500A2.500 2.500 0 0 1 7.500 15H18M9 8.500h5"/>'),
  today: s('<rect x="4" y="5.500" width="16" height="14.500" rx="2"/><path d="M4 10h16M8.500 3.500v4M15.500 3.500v4"/>'),
  alert: s('<path d="M12 4l9 15.500H3zM12 10v4.500M12 17.300v.2"/>'),
  bolt: s('<path d="M13 3L5.500 13.500h5.500L10 21l8-11h-5.500z"/>'),
  mouse: s('<rect x="7" y="3" width="10" height="18" rx="5"/><path d="M12 7v3.500"/>'),
};
export const icon = (n, cls = '') => h(`span.ico${cls ? `.${cls}` : ''}`, { html: ICON[n] ?? '' });
/** Eén tot drie sterren als nette rij icoontjes. */
export const starRow = (n, of = 3) => h('span.starrow', { 'aria-label': `${n} van ${of} sterren` }, Array.from({ length: of }, (_, i) => h(`span.ico${i < n ? '' : '.off'}`, { html: ICON.star })));
/** Plaatje van een product; zolang er geen plaatje is een rustig leeg vakje. */
export const pic = (src, alt = '') => (src ? h('img', { src, alt, draggable: 'false' }) : h('span.nopic', { 'aria-hidden': 'true' }));
