/**
 * Mexico. Alles wat dit festival uniek maakt staat in dit bestand:
 * ingrediënten, drankjes, klassieke gerechten, streken met smaakvoorkeuren en het weer.
 *
 * Prijzen zijn in eurocenten. Smaken lopen van 0 tot 3.
 * prep: 'cut' = snijden, 'grill' = grillen, 'none' = direct klaar.
 * life: seconden houdbaar buiten de koelkast.
 */
export default {
  id: 'mexico',
  name: 'Mexico',
  festival: 'Fiesta México',
  flag: ['#0b7a4b', '#fff6e6', '#cf3a33'],
  /** Ingrediënt dat als bodem dient; zonder bodem wordt het een kom. */
  base: 'tortilla',
  forms: { base: 'Taco', plain: 'Bowl' },

  flavours: {
    hartig: { name: 'Hartig', color: '#b5532f' },
    pittig: { name: 'Pittig', color: '#d8342f' },
    fris: { name: 'Fris', color: '#3fa34d' },
    romig: { name: 'Romig', color: '#e8b13a' },
    zoet: { name: 'Zoet', color: '#e2578c' },
  },

  ingredients: {
    tortilla: { name: 'Tortilla', article: 'tortilla', price: 120, portions: 6, prep: 'none', life: 260, taste: {}, color: '#edc77e' },
    rund: { name: 'Rundvlees', article: 'rundvlees', price: 420, portions: 3, prep: 'grill', done: 8, burn: 17, life: 90, main: true, taste: { hartig: 3 }, color: '#a8372f' },
    kip: { name: 'Kip', article: 'kip', price: 330, portions: 3, prep: 'grill', done: 7, burn: 15, life: 80, main: true, taste: { hartig: 2, romig: 0.5 }, color: '#f0b99a' },
    mais: { name: 'Maïs', article: 'maïs', price: 160, portions: 3, prep: 'grill', done: 6, burn: 14, life: 170, main: true, taste: { zoet: 2.5, romig: 0.5 }, color: '#f7c531' },
    bonen: { name: 'Zwarte bonen', article: 'bonen', price: 150, portions: 4, prep: 'none', life: 170, main: true, taste: { hartig: 1.5, romig: 1.5 }, color: '#4a2733' },
    avocado: { name: 'Avocado', article: 'avocado', price: 220, portions: 3, prep: 'cut', life: 110, taste: { romig: 3, fris: 0.5 }, color: '#8fb84a' },
    tomaat: { name: 'Tomaat', article: 'tomaat', price: 90, portions: 3, prep: 'cut', life: 140, taste: { fris: 2, zoet: 1 }, color: '#df3f2e' },
    ui: { name: 'Rode ui', article: 'ui', price: 70, portions: 4, prep: 'cut', life: 200, taste: { pittig: 1, hartig: 0.5, zoet: 0.5 }, color: '#a83a72' },
    jalapeno: { name: 'Jalapeño', article: 'jalapeño', price: 110, portions: 4, prep: 'cut', life: 200, taste: { pittig: 3 }, color: '#3f8f3a' },
    limoen: { name: 'Limoen', article: 'limoen', price: 80, portions: 4, prep: 'cut', life: 200, taste: { fris: 3 }, color: '#8ecb3c' },
    kaas: { name: 'Queso fresco', article: 'kaas', price: 220, portions: 4, prep: 'none', life: 120, taste: { romig: 2.5, hartig: 1 }, color: '#fff1cf' },
    koriander: { name: 'Koriander', article: 'koriander', price: 90, portions: 4, prep: 'cut', life: 110, taste: { fris: 2.5 }, color: '#4fae4a' },
  },

  drinks: {
    limonada: { name: 'Limonada', price: 70, color: '#b9dd5a', taste: { fris: 3, zoet: 1 }, defaultPrice: 250 },
    jamaica: { name: 'Agua de jamaica', price: 80, color: '#c2264f', taste: { fris: 2, zoet: 2 }, defaultPrice: 300 },
    horchata: { name: 'Horchata', price: 90, color: '#f5e6cc', taste: { romig: 3, zoet: 2 }, defaultPrice: 300 },
  },

  /** Herkenbare combinaties: klanten waarderen ze extra. */
  classics: [
    { name: 'Taco carne asada', ings: ['tortilla', 'rund', 'ui', 'koriander', 'limoen'] },
    { name: 'Taco de pollo', ings: ['tortilla', 'kip', 'avocado', 'tomaat', 'limoen'] },
    { name: 'Taco de frijoles', ings: ['tortilla', 'bonen', 'kaas', 'jalapeno', 'koriander'] },
    { name: 'Taco diablo', ings: ['tortilla', 'rund', 'jalapeno', 'ui', 'kaas'] },
    { name: 'Taco de elote', ings: ['tortilla', 'mais', 'kaas', 'limoen', 'jalapeno'] },
    { name: 'Esquites', ings: ['mais', 'kaas', 'limoen', 'jalapeno', 'koriander'] },
    { name: 'Guacamole bowl', ings: ['avocado', 'tomaat', 'ui', 'limoen', 'koriander'] },
    { name: 'Burrito bowl', ings: ['kip', 'bonen', 'mais', 'avocado', 'tomaat'] },
    { name: 'Quesadilla de pollo', ings: ['tortilla', 'kip', 'kaas'] },
    { name: 'Quesadilla de elote', ings: ['tortilla', 'mais', 'kaas'] },
    { name: 'Taco campesino', ings: ['tortilla', 'kip', 'ui', 'kaas', 'koriander', 'limoen'] },
    { name: 'Taco tropical', ings: ['tortilla', 'kip', 'mais', 'tomaat', 'limoen'] },
    { name: 'Taco al fuego', ings: ['tortilla', 'kip', 'jalapeno', 'ui', 'limoen'] },
    { name: 'Taco surf', ings: ['tortilla', 'avocado', 'tomaat', 'koriander', 'limoen'] },
    { name: 'Taco ranchero', ings: ['tortilla', 'rund', 'bonen', 'kaas', 'tomaat'] },
    { name: 'Taco del jardín', ings: ['tortilla', 'mais', 'bonen', 'avocado', 'koriander'] },
    { name: 'Taco supremo', ings: ['tortilla', 'rund', 'avocado', 'kaas', 'tomaat', 'jalapeno'] },
    { name: 'Chili con carne', ings: ['rund', 'bonen', 'tomaat', 'ui', 'jalapeno'] },
    { name: 'Elote loco', ings: ['mais', 'kaas', 'jalapeno', 'limoen'] },
    { name: 'Pico de gallo', ings: ['tomaat', 'ui', 'koriander', 'limoen', 'jalapeno'] },
    { name: 'Ensalada Baja', ings: ['avocado', 'mais', 'tomaat', 'koriander', 'limoen'] },
    { name: 'Pollo verde bowl', ings: ['kip', 'avocado', 'koriander', 'limoen'] },
    { name: 'Fiesta bowl', ings: ['rund', 'bonen', 'mais', 'kaas', 'avocado', 'tomaat'] },
  ],

  /** Voornamen van bezoekers. */
  names: ['Rosa', 'Diego', 'Lupita', 'Mateo', 'Carmen', 'Pablo', 'Elena', 'Chucho', 'Frida', 'Santiago', 'Paloma', 'Ramón', 'Marisol', 'Tomás', 'Inés', 'Javier', 'Sofía', 'Ernesto', 'Lola', 'Hugo'],

  /** Iedere festivaldag komen de bezoekers vooral uit één streek. */
  regions: [
    { name: 'Jalisco', prefs: { hartig: 3, pittig: 1.5, fris: 1 }, loves: ['rund', 'ui'], hates: ['mais'],
      hints: ['In Jalisco draait alles om vlees van het vuur.', 'Een beetje pit mag, zoet laten ze liever staan.'] },
    { name: 'Yucatán', prefs: { fris: 3, hartig: 1, zoet: 1.5 }, loves: ['limoen', 'kip'], hates: ['kaas'],
      hints: ['Yucateken houden van citrus en frisse kruiden.', 'Zware, romige gerechten vallen vandaag slecht.'] },
    { name: 'Oaxaca', prefs: { romig: 3, hartig: 1.5, pittig: 1 }, loves: ['kaas', 'bonen'], hates: ['tomaat'],
      hints: ['Oaxaca is beroemd om zijn kaas en bonen.', 'Romig en vullend wint het vandaag van licht en fris.'] },
    { name: 'Puebla', prefs: { pittig: 3, hartig: 2, zoet: 0.5 }, loves: ['jalapeno', 'rund'], hates: ['avocado'],
      hints: ['Bezoekers uit Puebla willen vuur op hun tong.', 'Hoe pittiger, hoe beter. Romig dempt de smaak.'] },
    { name: 'Veracruz', prefs: { zoet: 2.5, fris: 2, romig: 0.5 }, loves: ['mais', 'koriander'], hates: ['rund'],
      hints: ['Aan de kust van Veracruz eten ze licht en zoet.', 'Zoete maïs en verse kruiden doen het goed.'] },
    { name: 'Baja California', prefs: { fris: 2.5, romig: 2, pittig: 0.5 }, loves: ['avocado', 'limoen'], hates: ['bonen'],
      hints: ['Surfers uit Baja leven op avocado en limoen.', 'Fris én romig tegelijk is de sleutel.'] },
  ],

  /** chance = kans dat iemand drinken wil, crowd = drukte, patience = geduld, shift = extra smaakvoorkeur. */
  weather: {
    zonnig: { name: 'Zonnig', chance: 0.6, crowd: 1, patience: 1, shift: { fris: 0.4 }, hint: 'Lekker weer: genoeg bezoekers en een gezonde dorst.' },
    hitte: { name: 'Hitte', chance: 0.92, crowd: 1.05, patience: 0.9, shift: { fris: 1.2, hartig: -0.4 }, hint: 'Bloedheet. Bijna iedereen wil iets te drinken.' },
    bewolkt: { name: 'Bewolkt', chance: 0.42, crowd: 0.95, patience: 1.1, shift: {}, hint: 'Rustig weer. Bezoekers hebben wat meer geduld.' },
    regen: { name: 'Regen', chance: 0.25, crowd: 0.78, patience: 0.85, shift: { hartig: 0.9, pittig: 0.6, fris: -0.6 }, hint: 'Minder bezoekers en weinig dorst, wel trek in iets warms.' },
  },
};
