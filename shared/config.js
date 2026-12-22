/** Spelregels en balans op één plek. Bedragen in centen, tijden in seconden. */
export const START_MONEY = 50000;
export const SPONSOR_MIN = 30000;
export const DAYS = 3;
export const SIDES = ['red', 'blue'];
export const other = (side) => (side === 'red' ? 'blue' : 'red');

/** Spelfases met tijdslimiet. Zijn beide spelers klaar, dan gaat het eerder door. */
export const PHASES = {
  lobby: { name: 'Wachten', time: 0 },
  prep: { name: 'Voorbereiden', time: 270 },
  sell: { name: 'Verkopen', time: 240 },
  dayend: { name: 'Dagresultaat', time: 40 },
  festend: { name: 'Eindstand', time: 0 },
};
export const LAST_CALL = 40;        // laatste seconden van de verkoop: geen nieuwe klanten
export const MAX_RECIPES = 6;
export const RECIPE_MIN = 2;
export const RECIPE_MAX = 6;
export const PRICE_MIN = 100;
export const PRICE_MAX = 2500;
export const PRICE_STEP = 50;
export const STOCK_MAX = 40;        // per product
export const STORE_SLOTS = 24;      // verschillende producten in de voorraad (bakjes tellen niet mee)
export const RUSH = 1.25;           // spoedtoeslag op inkopen tijdens de verkoop
/** Inkoopprijs met spoedtoeslag, afgerond op 5 cent. */
export const rushPrice = (cents) => Math.round((cents * RUSH) / 5) * 5;
export const BIN_SLOTS = 12;        // vakjes voor klaargemaakte ingrediënten
export const BIN_MAX = 12;          // porties per vakje
export const POTS = 2;              // kookpannen
export const FRYERS = 2;            // frituurmanden
export const OVENS = 2;
export const BAKE = { done: 9, burn: 22 }; // seconden in de oven
export const MAX_DRINKS = 4;        // eigen drankrecepten op het menu
export const MIX_MIN = 2;
export const MIX_MAX = 4;
export const MIX_TIME = 3;          // seconden blenden of schudden
export const MIX_SERVINGS = 3;      // glazen per keer mixen
export const MIXERS = { blend: 'blender', shake: 'shaker' };
export const CHOPS = 5;             // sneden per ingrediënt
export const GRILL_SLOTS = 6;
export const PLATES = 2;
export const SPOTS = 3;
export const QUEUE_MAX = 4;         // wachtenden achter de drie loketplekken
/** Bakjes om gerechten in te serveren. `bonus` telt mee in het cijfer van de klant; zonder bakje krijgt hij een servet. */
export const PACKS = {
  karton: { name: 'Kartonnen bakje', short: 'Karton', price: 20, bonus: 0, info: 'Simpel en goedkoop' },
  palm: { name: 'Palmblad bakje', short: 'Palmblad', price: 45, bonus: 0.6, info: 'Netter: hoger cijfer' },
  luxe: { name: 'Bamboe schaaltje', short: 'Bamboe', price: 90, bonus: 1.2, info: 'Het mooist: beste cijfers' },
};
export const COINS = [5000, 2000, 1000, 500, 200, 100, 50];

export const euro = (cents) => `€${(cents / 100).toFixed(2).replace('.', ',')}`;
