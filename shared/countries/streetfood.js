/**
 * Streetfood Festival. Alles wat dit festival uniek maakt staat in dit bestand:
 * ingrediënten, drankjes, klassieke gerechten, cocktails, bezoekersgroepen en het weer.
 *
 * Prijzen zijn inkoopprijzen in eurocenten per stuk. Smaken lopen van 0 tot 3.
 * prep: 'cut' = snijden, 'grill' = grillen (twee kanten), 'boil' = koken, 'fry' = frituren, 'none' = direct klaar.
 * portions: porties per stuk. life: seconden houdbaar buiten de koelkast. done/burn: gaartijd in seconden.
 * base: dit is een bodem; de waarde is de naam van de vorm. bake: een gerecht hiermee moet in de oven.
 * food: false = alleen voor drankjes. drink: true = mag in blender of shaker.
 */
const I = (name, article, cat, price, portions, prep, life, taste, color, extra = {}) => ({ name, article, cat, price, portions, prep, life, taste, color, ...extra });
const bar = (name, article, price, life, taste, color, extra = {}) => I(name, article, 'bar', price, 3, 'none', life, taste, color, { food: false, drink: true, ...extra });

export default {
  id: 'streetfood',
  name: 'Streetfood',
  festival: 'Streetfood Festival',
  flag: ['#2c2f36', '#f2efe8', '#d9822b'],
  /** Zonder bodem wordt het een bowl. */
  forms: { plain: 'Bowl' },

  flavours: {
    hartig: { name: 'Hartig', color: '#9a5a3a' },
    pittig: { name: 'Pittig', color: '#b8402f' },
    fris: { name: 'Fris', color: '#4f8f56' },
    romig: { name: 'Romig', color: '#c9a04a' },
    zoet: { name: 'Zoet', color: '#b9628a' },
  },

  ingredients: {
    // Bodems
    tortilla: I('Tortilla', 'tortilla', 'bodem', 120, 6, 'none', 260, {}, '#e6c88a', { base: 'Taco' }),
    pizzabodem: I('Pizzabodem', 'pizzabodem', 'bodem', 180, 2, 'none', 240, {}, '#e9d3a6', { base: 'Pizza', bake: true }),
    broodje: I('Broodje', 'broodje', 'bodem', 150, 4, 'none', 220, {}, '#d49a55', { base: 'Broodje' }),
    pasta: I('Pasta', 'pasta', 'bodem', 140, 4, 'boil', 170, {}, '#ecd58c', { base: 'Pasta', done: 8, burn: 20 }),
    rijst: I('Rijst', 'rijst', 'bodem', 120, 5, 'boil', 190, {}, '#f3efe2', { base: 'Rijstbowl', done: 9, burn: 22 }),
    friet: I('Friet', 'friet', 'bodem', 160, 3, 'fry', 110, { hartig: 1.5 }, '#e3b54a', { base: 'Friet', done: 7, burn: 15 }),

    // Van de grill
    rund: I('Rundvlees', 'rundvlees', 'vlees', 420, 3, 'grill', 90, { hartig: 3 }, '#9c3b32', { main: true, done: 8, burn: 17 }),
    kip: I('Kip', 'kip', 'vlees', 330, 3, 'grill', 80, { hartig: 2, romig: 0.5 }, '#e8b79a', { main: true, done: 7, burn: 15 }),
    burger: I('Burger', 'burger', 'vlees', 360, 2, 'grill', 90, { hartig: 3, romig: 0.5 }, '#8a4a3a', { main: true, done: 8, burn: 17 }),
    worst: I('Worst', 'worst', 'vlees', 300, 3, 'grill', 110, { hartig: 2.5, pittig: 1 }, '#a8553c', { main: true, done: 7, burn: 16 }),
    garnalen: I('Garnalen', 'garnalen', 'vlees', 460, 3, 'grill', 70, { hartig: 1.5, fris: 1, zoet: 0.5 }, '#f0a48c', { main: true, done: 5, burn: 11 }),
    zalm: I('Zalm', 'zalm', 'vlees', 480, 3, 'grill', 70, { hartig: 1.5, romig: 1.5 }, '#ee8f6e', { main: true, done: 6, burn: 13 }),
    bacon: I('Bacon', 'bacon', 'vlees', 280, 4, 'grill', 120, { hartig: 2.5, zoet: 0.5 }, '#b5584a', { done: 5, burn: 11 }),
    ei: I('Ei', 'ei', 'zuivel', 110, 2, 'grill', 130, { romig: 2, hartig: 1 }, '#f6e7b8', { main: true, done: 5, burn: 12 }),
    tofu: I('Tofu', 'tofu', 'groente', 240, 3, 'grill', 130, { hartig: 1, romig: 1, fris: 0.5 }, '#efe6cf', { main: true, done: 6, burn: 15 }),
    mais: I('Maïs', 'maïs', 'groente', 160, 3, 'grill', 170, { zoet: 2.5, romig: 0.5 }, '#efc23a', { main: true, done: 6, burn: 14 }),

    // Uit de pan
    aardappel: I('Aardappel', 'aardappel', 'groente', 110, 4, 'boil', 190, { hartig: 1, romig: 1.5 }, '#d9bd7a', { main: true, done: 10, burn: 24 }),

    // Snijden
    avocado: I('Avocado', 'avocado', 'groente', 220, 3, 'cut', 110, { romig: 3, fris: 0.5 }, '#8aa84a'),
    tomaat: I('Tomaat', 'tomaat', 'groente', 90, 3, 'cut', 140, { fris: 2, zoet: 1 }, '#cf4032'),
    ui: I('Rode ui', 'ui', 'groente', 70, 4, 'cut', 200, { pittig: 1, hartig: 0.5, zoet: 0.5 }, '#9a3f6c'),
    jalapeno: I('Jalapeño', 'jalapeño', 'groente', 110, 4, 'cut', 200, { pittig: 3 }, '#4a8a3c'),
    limoen: I('Limoen', 'limoen', 'fruit', 80, 4, 'cut', 200, { fris: 3 }, '#8cbf3f', { drink: true }),
    koriander: I('Koriander', 'koriander', 'groente', 90, 4, 'cut', 110, { fris: 2.5 }, '#4f9c48'),
    sla: I('Sla', 'sla', 'groente', 80, 4, 'cut', 100, { fris: 2 }, '#86b858'),
    komkommer: I('Komkommer', 'komkommer', 'groente', 70, 4, 'cut', 130, { fris: 2.5 }, '#5f9a4e'),
    paprika: I('Paprika', 'paprika', 'groente', 100, 4, 'cut', 170, { zoet: 1.5, fris: 1 }, '#d2482e'),
    champignon: I('Champignons', 'champignons', 'groente', 130, 4, 'cut', 120, { hartig: 2, romig: 0.5 }, '#cdb79e', { main: true }),
    ananas: I('Ananas', 'ananas', 'fruit', 190, 4, 'cut', 150, { zoet: 3, fris: 1 }, '#e9c341', { drink: true }),
    basilicum: I('Basilicum', 'basilicum', 'groente', 90, 4, 'cut', 100, { fris: 2, zoet: 0.5 }, '#3f8f42'),

    // Direct klaar
    bonen: I('Zwarte bonen', 'bonen', 'groente', 150, 4, 'none', 170, { hartig: 1.5, romig: 1.5 }, '#46303a', { main: true }),
    kaas: I('Geraspte kaas', 'kaas', 'zuivel', 220, 4, 'none', 120, { romig: 2.5, hartig: 1 }, '#edc660'),
    mozzarella: I('Mozzarella', 'mozzarella', 'zuivel', 240, 4, 'none', 110, { romig: 3 }, '#f6f1e4'),
    olijven: I('Olijven', 'olijven', 'groente', 170, 4, 'none', 220, { hartig: 2, fris: 0.5 }, '#3d3a2c'),
    tomatensaus: I('Tomatensaus', 'tomatensaus', 'saus', 130, 6, 'none', 200, { hartig: 1.5, zoet: 1 }, '#b5382a'),
    pesto: I('Pesto', 'pesto', 'saus', 210, 6, 'none', 160, { fris: 1.5, romig: 1, hartig: 1 }, '#6f9440'),
    bbqsaus: I('Barbecuesaus', 'barbecuesaus', 'saus', 140, 6, 'none', 300, { zoet: 2, hartig: 1.5 }, '#6a2c20'),
    knoflooksaus: I('Knoflooksaus', 'knoflooksaus', 'saus', 130, 6, 'none', 160, { romig: 2.5, pittig: 0.5 }, '#f2ecd9'),
    sriracha: I('Sriracha', 'sriracha', 'saus', 150, 6, 'none', 300, { pittig: 3, zoet: 0.5 }, '#cf3a24'),

    // Alleen voor de bar: één stuk is genoeg voor één keer mixen
    ijs: bar('IJsblokjes', 'ijs', 60, 150, { fris: 1 }, '#dfeef5'),
    melk: bar('Melk', 'melk', 90, 200, { romig: 2 }, '#fbfaf5'),
    banaan: bar('Banaan', 'banaan', 80, 240, { zoet: 2, romig: 1 }, '#edd36a', { cat: 'fruit' }),
    aardbei: bar('Aardbeien', 'aardbei', 180, 160, { zoet: 2, fris: 1.5 }, '#d23b48', { cat: 'fruit' }),
    mango: bar('Mango', 'mango', 170, 200, { zoet: 2.5, fris: 1 }, '#f0a531', { cat: 'fruit' }),
    sinaasappel: bar('Sinaasappel', 'sinaasappel', 90, 260, { fris: 2, zoet: 1.5 }, '#ee8a27', { cat: 'fruit' }),
    munt: bar('Munt', 'munt', 90, 140, { fris: 3 }, '#4aa35a'),
    siroop: bar('Suikersiroop', 'siroop', 100, 400, { zoet: 3 }, '#ead9a8'),
    kokosmelk: bar('Kokosmelk', 'kokosmelk', 150, 260, { romig: 2.5, zoet: 1 }, '#f7f3ea'),
    koffie: bar('Koffie', 'koffie', 110, 300, { hartig: 1.5, romig: 0.5 }, '#4a2f22'),
    bruiswater: bar('Bruiswater', 'bruiswater', 60, 400, { fris: 2 }, '#e8f3f6'),
    rum: bar('Rum', 'rum', 380, 400, { zoet: 1.5, pittig: 1 }, '#b8763a', { alcohol: true }),
    tequila: bar('Tequila', 'tequila', 400, 400, { pittig: 1.5, fris: 1 }, '#e9dca6', { alcohol: true }),
    wodka: bar('Wodka', 'wodka', 360, 400, { pittig: 1, fris: 0.5 }, '#eef2f4', { alcohol: true }),
  },

  /** Kant-en-klare drankjes uit de koelkast. */
  drinks: {
    cola: { name: 'Cola', price: 80, color: '#3a1f16', taste: { zoet: 2.5, fris: 1 }, defaultPrice: 250 },
    water: { name: 'Water', price: 40, color: '#cfe6f0', taste: { fris: 2 }, defaultPrice: 150 },
    bier: { name: 'Bier', price: 110, color: '#d9a531', taste: { hartig: 1.5, fris: 1.5 }, defaultPrice: 350 },
    ijsthee: { name: 'IJsthee', price: 80, color: '#b8742c', taste: { fris: 2, zoet: 1.5 }, defaultPrice: 250 },
    limonada: { name: 'Limonade', price: 70, color: '#c8dc6a', taste: { fris: 3, zoet: 1 }, defaultPrice: 250 },
  },

  /** Herkenbare gerechten: klanten waarderen ze extra. */
  classics: [
    { name: 'Taco carne asada', ings: ['tortilla', 'rund', 'ui', 'koriander', 'limoen'] },
    { name: 'Taco de pollo', ings: ['tortilla', 'kip', 'avocado', 'tomaat', 'limoen'] },
    { name: 'Taco de frijoles', ings: ['tortilla', 'bonen', 'kaas', 'jalapeno', 'koriander'] },
    { name: 'Garnalentaco', ings: ['tortilla', 'garnalen', 'avocado', 'limoen', 'koriander'] },
    { name: 'Taco al pastor', ings: ['tortilla', 'bacon', 'ananas', 'ui', 'koriander'] },
    { name: 'Taco diablo', ings: ['tortilla', 'rund', 'jalapeno', 'sriracha', 'ui'] },
    { name: 'Vistaco', ings: ['tortilla', 'zalm', 'sla', 'limoen', 'knoflooksaus'] },
    { name: 'Quesadilla', ings: ['tortilla', 'kip', 'kaas'] },
    { name: 'Maïstaco', ings: ['tortilla', 'mais', 'kaas', 'limoen', 'jalapeno'] },

    { name: 'Pizza margherita', ings: ['pizzabodem', 'tomatensaus', 'mozzarella', 'basilicum'] },
    { name: 'Pizza salsiccia', ings: ['pizzabodem', 'tomatensaus', 'mozzarella', 'worst'] },
    { name: 'Pizza diavola', ings: ['pizzabodem', 'tomatensaus', 'mozzarella', 'worst', 'jalapeno'] },
    { name: 'Pizza hawaï', ings: ['pizzabodem', 'tomatensaus', 'kaas', 'bacon', 'ananas'] },
    { name: 'Pizza funghi', ings: ['pizzabodem', 'tomatensaus', 'mozzarella', 'champignon'] },
    { name: 'Pizza vegetariana', ings: ['pizzabodem', 'tomatensaus', 'mozzarella', 'paprika', 'champignon', 'olijven'] },
    { name: 'Pizza pollo pesto', ings: ['pizzabodem', 'pesto', 'mozzarella', 'kip', 'tomaat'] },
    { name: 'Pizza barbecue', ings: ['pizzabodem', 'bbqsaus', 'kaas', 'kip', 'ui'] },

    { name: 'Hamburger', ings: ['broodje', 'burger', 'sla', 'tomaat', 'ui'] },
    { name: 'Cheeseburger', ings: ['broodje', 'burger', 'kaas', 'sla', 'tomaat'] },
    { name: 'Baconburger', ings: ['broodje', 'burger', 'bacon', 'kaas', 'bbqsaus'] },
    { name: 'Hotdog', ings: ['broodje', 'worst', 'ui', 'bbqsaus'] },
    { name: 'Broodje kip', ings: ['broodje', 'kip', 'sla', 'komkommer', 'knoflooksaus'] },
    { name: 'Broodje zalm', ings: ['broodje', 'zalm', 'avocado', 'komkommer'] },
    { name: 'Broodje caprese', ings: ['broodje', 'mozzarella', 'tomaat', 'basilicum', 'pesto'] },
    { name: 'Broodje ei en bacon', ings: ['broodje', 'ei', 'bacon', 'tomaat'] },
    { name: 'Veggieburger', ings: ['broodje', 'tofu', 'avocado', 'sla', 'sriracha'] },

    { name: 'Pasta pesto', ings: ['pasta', 'pesto', 'mozzarella', 'tomaat', 'basilicum'] },
    { name: 'Pasta pomodoro', ings: ['pasta', 'tomatensaus', 'basilicum', 'kaas'] },
    { name: 'Pasta carbonara', ings: ['pasta', 'bacon', 'ei', 'kaas'] },
    { name: 'Pasta arrabbiata', ings: ['pasta', 'tomatensaus', 'jalapeno', 'ui', 'olijven'] },
    { name: 'Pasta gamberi', ings: ['pasta', 'garnalen', 'tomaat', 'basilicum', 'knoflooksaus'] },
    { name: 'Pasta funghi', ings: ['pasta', 'champignon', 'knoflooksaus', 'kaas'] },
    { name: 'Pasta bolognese', ings: ['pasta', 'rund', 'tomatensaus', 'ui', 'kaas'] },

    { name: 'Pokébowl', ings: ['rijst', 'zalm', 'avocado', 'komkommer', 'sriracha'] },
    { name: 'Burrito bowl', ings: ['rijst', 'kip', 'bonen', 'mais', 'avocado', 'tomaat'] },
    { name: 'Rijstbowl kip', ings: ['rijst', 'kip', 'paprika', 'ui', 'sriracha'] },
    { name: 'Garnalenrijst', ings: ['rijst', 'garnalen', 'paprika', 'limoen', 'koriander'] },
    { name: 'Tofubowl', ings: ['rijst', 'tofu', 'komkommer', 'avocado', 'sriracha'] },
    { name: 'Chili con carne', ings: ['rijst', 'rund', 'bonen', 'tomatensaus', 'jalapeno'] },
    { name: 'Gebakken rijst', ings: ['rijst', 'ei', 'bacon', 'ui', 'paprika'] },
    { name: 'Hawaïbowl', ings: ['rijst', 'kip', 'ananas', 'paprika'] },

    { name: 'Friet met knoflooksaus', ings: ['friet', 'knoflooksaus'] },
    { name: 'Friet speciaal', ings: ['friet', 'ui', 'bbqsaus', 'knoflooksaus'] },
    { name: 'Kapsalon', ings: ['friet', 'kip', 'kaas', 'sla', 'knoflooksaus', 'sriracha'] },
    { name: 'Loaded fries', ings: ['friet', 'bacon', 'kaas', 'jalapeno'] },
    { name: 'Chili cheese fries', ings: ['friet', 'rund', 'bonen', 'kaas'] },
    { name: 'Friet stoofvlees', ings: ['friet', 'rund', 'ui'] },

    { name: 'Guacamole', ings: ['avocado', 'tomaat', 'ui', 'limoen', 'koriander'] },
    { name: 'Griekse salade', ings: ['komkommer', 'tomaat', 'ui', 'olijven', 'kaas'] },
    { name: 'Caprese', ings: ['mozzarella', 'tomaat', 'basilicum'] },
    { name: 'Esquites', ings: ['mais', 'kaas', 'limoen', 'jalapeno', 'koriander'] },
    { name: 'Aardappelsalade', ings: ['aardappel', 'ei', 'ui', 'knoflooksaus'] },
    { name: 'Patatas bravas', ings: ['aardappel', 'sriracha', 'knoflooksaus'] },
    { name: 'Gepofte aardappel', ings: ['aardappel', 'bacon', 'kaas'] },
    { name: 'Boerenomelet', ings: ['ei', 'champignon', 'paprika', 'ui', 'kaas'] },
    { name: 'Zalmsalade', ings: ['zalm', 'sla', 'komkommer', 'avocado', 'limoen'] },
    { name: 'Kipsalade', ings: ['kip', 'sla', 'kaas', 'knoflooksaus'] },
    { name: 'Tropische salade', ings: ['garnalen', 'ananas', 'avocado', 'limoen'] },
  ],

  /** Bekende drankjes; m = 'blend' (blender) of 'shake' (shaker). Klanten betalen er meer voor. */
  cocktails: [
    { name: 'Margarita', ings: ['tequila', 'limoen', 'siroop', 'ijs'], m: 'shake' },
    { name: 'Mojito', ings: ['rum', 'limoen', 'munt', 'bruiswater'], m: 'shake' },
    { name: 'Daiquiri', ings: ['rum', 'limoen', 'siroop'], m: 'shake' },
    { name: 'Tequila sunrise', ings: ['tequila', 'sinaasappel', 'siroop'], m: 'shake' },
    { name: 'Screwdriver', ings: ['wodka', 'sinaasappel'], m: 'shake' },
    { name: 'Espresso martini', ings: ['wodka', 'koffie', 'siroop'], m: 'shake' },
    { name: 'White russian', ings: ['wodka', 'koffie', 'melk', 'ijs'], m: 'shake' },
    { name: 'Wodka lime', ings: ['wodka', 'limoen', 'bruiswater', 'ijs'], m: 'shake' },
    { name: 'Virgin mojito', ings: ['limoen', 'munt', 'bruiswater', 'siroop'], m: 'shake' },
    { name: 'Verse limonade', ings: ['limoen', 'siroop', 'bruiswater', 'ijs'], m: 'shake' },
    { name: 'IJskoffie', ings: ['koffie', 'melk', 'ijs', 'siroop'], m: 'shake' },
    { name: 'Piña colada', ings: ['rum', 'ananas', 'kokosmelk', 'ijs'], m: 'blend' },
    { name: 'Aardbeiendaiquiri', ings: ['rum', 'aardbei', 'limoen', 'ijs'], m: 'blend' },
    { name: 'Aardbei-banaansmoothie', ings: ['aardbei', 'banaan', 'melk'], m: 'blend' },
    { name: 'Tropische smoothie', ings: ['mango', 'ananas', 'kokosmelk'], m: 'blend' },
    { name: 'Sinaasappel-mangosap', ings: ['sinaasappel', 'mango', 'ijs'], m: 'blend' },
    { name: 'Bananenmilkshake', ings: ['banaan', 'melk', 'ijs'], m: 'blend' },
    { name: 'Aardbeienmilkshake', ings: ['aardbei', 'melk', 'ijs'], m: 'blend' },
    { name: 'Mango lassi', ings: ['mango', 'melk', 'siroop'], m: 'blend' },
  ],

  /** Voornamen van bezoekers. */
  names: ['Sanne', 'Daan', 'Emma', 'Milan', 'Fatima', 'Lucas', 'Yara', 'Jesse', 'Noor', 'Thijs', 'Aiko', 'Mateo', 'Lotte', 'Omar', 'Julia', 'Sem', 'Priya', 'Finn', 'Zoë', 'Ruben', 'Mila', 'Kofi', 'Eva', 'Bram'],

  /** Iedere festivaldag komt er vooral één soort bezoekers op af. */
  regions: [
    { name: 'Barbecueclub', prefs: { hartig: 3, pittig: 1, zoet: 1 }, loves: ['rund', 'bbqsaus'], hates: ['tofu'],
      hints: ['Een barbecueclub komt langs: alles draait om vlees van het vuur.', 'Hartig en stevig wint het vandaag van licht en fris.'] },
    { name: 'Strandgangers', prefs: { fris: 3, zoet: 1.5, hartig: 1 }, loves: ['limoen', 'garnalen'], hates: ['kaas'],
      hints: ['Er komen veel strandgangers: die willen iets lichts en fris.', 'Zware, romige gerechten blijven vandaag liggen.'] },
    { name: 'Studenten', prefs: { romig: 3, hartig: 2, pittig: 0.5 }, loves: ['kaas', 'knoflooksaus'], hates: ['olijven'],
      hints: ['Het is introductieweek: studenten willen romig en vullend.', 'Kaas en saus doen het goed, olijven niet.'] },
    { name: 'Pittige eters', prefs: { pittig: 3, hartig: 2, zoet: 0.5 }, loves: ['jalapeno', 'sriracha'], hates: ['mozzarella'],
      hints: ['De chiliclub houdt haar jaarlijkse uitje.', 'Hoe pittiger, hoe beter. Romig dempt de smaak.'] },
    { name: 'Gezinnen', prefs: { zoet: 2.5, romig: 1.5, hartig: 1 }, loves: ['mais', 'ananas'], hates: ['jalapeno'],
      hints: ['Het is familiedag: veel gezinnen met kinderen.', 'Zoet en zacht valt goed, pittig laten ze staan.'] },
    { name: 'Sporters', prefs: { fris: 2.5, romig: 2, pittig: 0.5 }, loves: ['avocado', 'zalm'], hates: ['bacon'],
      hints: ['Na de stadsloop komen de sporters eten.', 'Fris én romig tegelijk is de sleutel: denk aan avocado en vis.'] },
    { name: 'Foodbloggers', prefs: { hartig: 2, fris: 2, romig: 1.5 }, loves: ['basilicum', 'mozzarella'], hates: ['bbqsaus'],
      hints: ['Een groep foodbloggers komt proeven.', 'Ze zoeken balans: hartig met iets fris erbij. Zoete sauzen vinden ze niks.'] },
  ],

  /** chance = kans dat iemand drinken wil, crowd = drukte, patience = geduld, shift = extra smaakvoorkeur. */
  weather: {
    zonnig: { name: 'Zonnig', chance: 0.6, crowd: 1, patience: 1, shift: { fris: 0.4 }, hint: 'Lekker weer: genoeg bezoekers en een gezonde dorst.' },
    hitte: { name: 'Hitte', chance: 0.92, crowd: 1.05, patience: 0.9, shift: { fris: 1.2, hartig: -0.4 }, hint: 'Bloedheet. Bijna iedereen wil iets te drinken.' },
    bewolkt: { name: 'Bewolkt', chance: 0.42, crowd: 0.95, patience: 1.1, shift: {}, hint: 'Rustig weer. Bezoekers hebben wat meer geduld.' },
    regen: { name: 'Regen', chance: 0.25, crowd: 0.78, patience: 0.85, shift: { hartig: 0.9, pittig: 0.6, fris: -0.6 }, hint: 'Minder bezoekers en weinig dorst, wel trek in iets warms.' },
  },
};
