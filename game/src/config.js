// Emberfall Vale — shared constants, palette and the named places of the vale.
// Everything in this game is original: the valley, its towns, people and story
// were invented for this entry.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// The vale is one continuous map, roughly 4.5 screens wide and 3.3 tall.
// You can walk it end to end, or take the road by cart.
export const WORLD_W = 3600;
export const WORLD_H = 2600;

export const TILE = 60; // terrain is painted in 60px cells

export const PALETTE = {
  ink: '#1c2436',
  paper: '#fff6e0',
  panel: 'rgba(24,30,48,0.88)',
  panelEdge: '#e8b64c',
  gold: '#f2c14e',
  ember: '#ff8a3d',
  route: '#ffe45e',
  heart: '#ef476f',
  stamina: '#7bd88f',
  water: '#3d8fd1',
  deepWater: '#2b6ea8',
};

// Named landmarks. `kind` decides how the place is drawn and what is there:
// town (houses + people), tower, shrine, market, docks, ruins, camp, peak.
export const LANDMARKS = [
  { id: 'brindleford', name: 'Brindleford', kind: 'town',   x: 520,  y: 2050, blurb: 'A mill town on the lower road. Your journey starts here.' },
  { id: 'lantern-market', name: 'Lantern Market', kind: 'market', x: 1420, y: 1760, blurb: 'Stalls, carts and gossip under strings of paper lanterns.' },
  { id: 'sable-pine', name: 'Sable Pine Forest', kind: 'forest', x: 820, y: 980, blurb: 'Dark pines where ember-motes drift between the trunks.' },
  { id: 'mirror-lake', name: 'Mirror Lake', kind: 'lake', x: 2380, y: 1980, blurb: 'Still water that doubles the sky. The docks smell of tar and tea.' },
  { id: 'gullwatch', name: 'Gullwatch Docks', kind: 'docks', x: 2620, y: 1720, blurb: 'Fishing boats, crates of salt, and one very opinionated gull.' },
  { id: 'ashen-ruins', name: 'Ashen Ruins', kind: 'ruins', x: 1960, y: 1080, blurb: 'Broken arches of the old road-keepers. Something glints here.' },
  { id: 'windmill-hill', name: 'Windmill Hill', kind: 'windmill', x: 1180, y: 520, blurb: 'Old Tam grinds grain and tells taller tales every year.' },
  { id: 'ember-shrine', name: 'Ember Shrine', kind: 'shrine', x: 2980, y: 760, blurb: 'Where the valley lantern is relit each winter.' },
  { id: 'frostpeak', name: 'Frostpeak', kind: 'peak', x: 3300, y: 320, blurb: 'The white shoulder of the vale. Cold, quiet, worth it.' },
  { id: 'wayfarer-camp', name: "Wayfarer's Camp", kind: 'camp', x: 1620, y: 1380, blurb: 'A fire, two tents, and travellers swapping road news.' },
];

// The road network: polylines the cart loves and the route line follows.
// Each road is a list of [x, y] waypoints.
export const ROADS = [
  // The Lantern Road: Brindleford -> market -> camp -> ruins -> shrine
  [[520, 2050], [900, 1960], [1420, 1760], [1620, 1500], [1620, 1380], [1800, 1220], [1960, 1080], [2400, 940], [2980, 760]],
  // Lake road: market -> north shore of Mirror Lake -> Gullwatch Docks
  [[1420, 1760], [1850, 1720], [2250, 1660], [2620, 1720]],
  // North track: Brindleford -> forest edge -> windmill -> ruins
  [[520, 2050], [640, 1560], [820, 1100], [1180, 640], [1180, 520], [1560, 760], [1960, 1080]],
  // Shrine climb: shrine -> Frostpeak
  [[2980, 760], [3160, 520], [3300, 360]],
];

// The river winds from Frostpeak down to Mirror Lake.
export const RIVER = [
  [3300, 420], [3050, 700], [2820, 980], [2700, 1300], [2620, 1620], [2480, 1900], [2380, 2050],
];

export const LAKE = { x: 2380, y: 2080, rx: 430, ry: 300 };

// Bridges where the roads cross the river.
export const BRIDGES = [
  // Where the lake road crosses the river into Gullwatch Docks.
  { x: 2580, y: 1710, angle: 0.16 },
];

export function landmarkById(id) {
  return LANDMARKS.find((l) => l.id === id) || null;
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dist(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.hypot(dx, dy);
}

// Deterministic PRNG so the vale is the same every visit (and in screenshots).
export function makeRng(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
