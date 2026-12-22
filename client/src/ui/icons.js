const s = (body, vb = 24) => `<svg viewBox="0 0 ${vb} ${vb}" width="1em" height="1em" aria-hidden="true">${body}</svg>`;
const cloud = (c, y = 0) => `<path d="M6 ${17 + y}h11a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 ${8.4 + y} 4.4 4.4 0 0 0 6 ${17 + y}z" fill="${c}"/>`;
const rays = (c) => Array.from({ length: 8 }, (_, i) => `<rect x="11" y="1" width="2" height="4" rx="1" fill="${c}" transform="rotate(${i * 45} 12 12)"/>`).join('');
export const ICON = {
  zonnig: s(`<circle cx="12" cy="12" r="5" fill="#f5a623"/>${rays('#f5a623')}`),
  hitte: s(`<circle cx="12" cy="12" r="5.6" fill="#d8432f"/>${rays('#f5a623')}<path d="M9.5 14c1-1.2 0-2 .8-3.2M13.5 14c1-1.2 0-2 .8-3.2" stroke="#ffd27a" stroke-width="1.5" fill="none" stroke-linecap="round"/>`),
  bewolkt: s(`<circle cx="16" cy="8" r="4" fill="#f5a623"/>${cloud('#a9b4c4', 1)}`),
  regen: s(`${cloud('#8494ab', -2)}<path d="M8 17.5l-1 3M12.5 17.5l-1 3M17 17.5l-1 3" stroke="#2f6fd0" stroke-width="2" stroke-linecap="round"/>`),
  star: s('<path d="M12 2l3 6.6 7 .8-5.2 4.8 1.5 7L12 17.6 5.700 21.200l1.500-7L2 9.400l7-.8z" fill="#f5a623"/>'),
  check: s('<path d="M4 13l5 5L20 6" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>'),
  cart: s('<path d="M2 4h3l2.600 11h10.500L21 7H6.500" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linejoin="round" stroke-linecap="round"/><circle cx="9" cy="19.500" r="1.900" fill="currentColor"/><circle cx="17" cy="19.500" r="1.900" fill="currentColor"/>'),
  heart: s('<path d="M12 21S3 15 3 8.700A4.700 4.700 0 0 1 12 6.500 4.700 4.700 0 0 1 21 8.700C21 15 12 21 12 21z" fill="#d8432f"/>'),
  music: s('<path d="M9 18V5l11-2v13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><circle cx="6" cy="18" r="3" fill="currentColor"/><circle cx="17" cy="16" r="3" fill="currentColor"/>'),
  musicOff: s('<g opacity=".5"><path d="M9 18V5l11-2v13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><circle cx="6" cy="18" r="3" fill="currentColor"/><circle cx="17" cy="16" r="3" fill="currentColor"/></g><path d="M3 3l18 18" stroke="#ff8a73" stroke-width="3" stroke-linecap="round"/>'),
  trophy: s('<path d="M7 3h10v6a5 5 0 0 1-10 0zM7 5H3c0 4 1.500 6 4.500 6M17 5h4c0 4-1.500 6-4.500 6" fill="#f5a623" stroke="#f5a623" stroke-width="1.500"/><path d="M10.500 14h3v4h3v3h-9v-3h3z" fill="#c97f12"/>'),
};
