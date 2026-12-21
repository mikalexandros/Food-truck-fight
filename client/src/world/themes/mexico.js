/** Aankleding van het Mexicaanse festivalplein. Een nieuw land krijgt een eigen bestand als dit. */
export default {
  gateText: '¡Fiesta México!',
  stageText: '¡VIVA MÉXICO!',
  accent: '#d8432f',
  flags: ['#e2578c', '#f5a623', '#0f9c8c', '#d8432f', '#8a4bb0', '#57a34a'],
  houses: ['#e8825a', '#f0b44e', '#4fa79b', '#d9607f', '#e9c79a', '#7f8fc9', '#d6694a', '#93b56b'],
  doors: ['#1f6b7a', '#7a2f3a', '#2f5f46', '#8a4a2a', '#3a4a8a'],
  mountains: ['#8f5a68', '#7d5270', '#a36a62', '#6f5078'],
  // geparkeerd langs de rand van het plein; `solid` is de botsstraal voor voertuigen op het plein zelf
  vehicles: [
    { model: 'truck-yellow', x: 26.2, z: -2.6, yaw: -0.35 }, { model: 'truck-purple', x: -26.4, z: 3, yaw: 2.9 },
    { model: 'truck-red', x: -20.2, z: -20, yaw: 0.75 }, { model: 'truck-green', x: 20.6, z: -20.2, yaw: 2.3 },
    { model: 'motorcycle', x: 6.3, z: 19.6, yaw: 1.9, scale: 0.95, solid: 0.8 },
  ],
  ground: {
    joint: '#7a4a38', land: '#c78f5e',
    stones: ['#d08a62', '#c67c56', '#d99870', '#bd7350', '#cf9068', '#dba27a'],
    band: ['#2f8f86', '#f0d9b0', '#d9a03c', '#f0d9b0'],
    mosaic: ['#1f5f6e', '#f0dcb4', '#e8a030', '#c9452f'],
  },
};
