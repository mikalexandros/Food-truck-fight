/** Aankleding van het Streetfood Festival: een stadsplein in een park. Een nieuw festival krijgt een eigen bestand als dit. */
export default {
  id: 'streetfood',
  title: 'Streetfood Festival',
  sub: 'Stadspark',
  stageText: 'STREETFOOD FESTIVAL',
  accent: '#c8553a',
  /** ingetogen vlaggetjes en doeken */
  flags: ['#a04e3b', '#c2963f', '#66805b', '#33495f', '#d6d0c3'],
  canvas: ['#d2ccbf', '#33475a', '#8f4a3a', '#5f7556', '#d2ccbf', '#3a3d42', '#33475a', '#8f4a3a'],
  /** kraampjes rond het plein: naam op het bord en soort uitstalling */
  stalls: [
    { name: 'Koffiebar', sub: 'espresso · filter', show: 'koffie' }, { name: 'Gelato', sub: 'ambachtelijk ijs', show: 'ijs' },
    { name: 'Bakkerij', sub: 'desem · zoet', show: 'brood' }, { name: 'Sapbar', sub: 'vers geperst', show: 'fruit' },
    { name: 'Kaas & Wijn', sub: 'van de boer', show: 'kaas' }, { name: 'Bloemen', sub: 'per bos', show: 'bloemen' },
    { name: 'Tap', sub: 'lokaal bier', show: 'tap' }, { name: 'Kruiden', sub: 'specerijen · thee', show: 'kruiden' },
  ],
  /** gevels in de stad: baksteen, zandsteen, stuc, grijs */
  houses: ['#8a7366', '#75635a', '#b0a590', '#c4c1b9', '#9b9ea0', '#9e8f78', '#806c64', '#bab3a4', '#6c6661'],
  towers: ['#8fa3b5', '#a9b4bd', '#7d8f9f'],
  ground: {
    joint: '#544a42',
    stones: ['#8f7468', '#80685e', '#998073', '#76625a', '#877064', '#695a53', '#93796c', '#7d6f68'],
    band: ['#a7a59f', '#99978f', '#b3b1aa', '#8e8c86'],
    grass: ['#5a6a45', '#627149', '#515f3f', '#69734f'],
  },
};
