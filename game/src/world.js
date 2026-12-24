// World generation for Emberfall Vale: terrain biomes, the river and lake,
// the road network (with real route-finding for the quest line), buildings,
// trees, townsfolk and collectibles. All deterministic from one seed.

import { WORLD_W, WORLD_H, LANDMARKS, ROADS, RIVER, LAKE, BRIDGES, makeRng, clamp, dist } from './config.js';

// ---------- geometry helpers ----------

export function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  t = clamp(t, 0, 1);
  const cx = ax + dx * t;
  const cy = ay + dy * t;
  return { d: Math.hypot(px - cx, py - cy), x: cx, y: cy, t };
}

export function distToPolyline(px, py, line) {
  let best = { d: Infinity, x: px, y: py };
  for (let i = 0; i + 1 < line.length; i++) {
    const r = distToSegment(px, py, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]);
    if (r.d < best.d) best = r;
  }
  return best;
}

export function roadDistance(x, y) {
  let best = Infinity;
  for (const road of ROADS) best = Math.min(best, distToPolyline(x, y, road).d);
  return best;
}

export function riverDistance(x, y) {
  return distToPolyline(x, y, RIVER).d;
}

export function inLake(x, y, pad = 0) {
  const dx = (x - LAKE.x) / (LAKE.rx + pad);
  const dy = (y - LAKE.y) / (LAKE.ry + pad);
  return dx * dx + dy * dy < 1;
}

export function onBridge(x, y) {
  return BRIDGES.some((b) => dist(x, y, b.x, b.y) < 95);
}

// Water blocks walking (and the cart) unless you are on a bridge.
export function isWater(x, y) {
  if (onBridge(x, y)) return false;
  if (inLake(x, y, -6)) return true;
  return riverDistance(x, y) < 34;
}

// ---------- terrain ----------

// Smooth value-noise from layered sines: cheap, deterministic, no tables.
function noise2(x, y) {
  return (
    Math.sin(x * 0.0041 + Math.sin(y * 0.0033) * 2.1) * 0.55 +
    Math.sin(y * 0.0052 + Math.sin(x * 0.0027) * 1.7) * 0.3 +
    Math.sin((x + y) * 0.0016) * 0.35
  ); // roughly -1.2 .. 1.2
}

export function elevationAt(x, y) {
  const peak = Math.max(0, 1 - dist(x, y, 3320, 300) / 1150);
  const north = clamp(1 - y / WORLD_H, 0, 1) * 0.35;
  return peak * peak * 1.5 + north + noise2(x, y) * 0.22;
}

// Returns a biome key for a world point; render.js maps keys to colours.
export function biomeAt(x, y) {
  if (inLake(x, y)) return 'water';
  if (riverDistance(x, y) < 40) return 'water';
  if (roadDistance(x, y) < 30) return 'road';
  const e = elevationAt(x, y);
  if (e > 1.02) return 'snow';
  if (e > 0.78) return 'rock';
  if (inLake(x, y, 70) || riverDistance(x, y) < 74) return 'sand';
  // Sable Pine Forest is a dark ellipse in the west-centre.
  const fx = (x - 820) / 560;
  const fy = (y - 980) / 520;
  if (fx * fx + fy * fy < 1) return 'pinefloor';
  const n = noise2(x * 1.7 + 900, y * 1.7);
  if (n > 0.62) return 'meadow';
  if (n < -0.55) return 'drygrass';
  return 'grass';
}

// ---------- route finding over the road graph ----------

// Nodes are every road waypoint; edges join neighbours along each road, and
// shared/nearby waypoints (junctions) are merged so roads connect.
function buildRoadGraph() {
  const nodes = [];
  const edges = [];
  const nodeAt = (x, y) => {
    for (let i = 0; i < nodes.length; i++) {
      if (dist(x, y, nodes[i].x, nodes[i].y) < 26) return i;
    }
    nodes.push({ x, y });
    edges.push([]);
    return nodes.length - 1;
  };
  for (const road of ROADS) {
    let prev = -1;
    for (const [x, y] of road) {
      const id = nodeAt(x, y);
      if (prev >= 0 && prev !== id) {
        const w = dist(nodes[prev].x, nodes[prev].y, nodes[id].x, nodes[id].y);
        edges[prev].push({ to: id, w });
        edges[id].push({ to: prev, w });
      }
      prev = id;
    }
  }
  return { nodes, edges };
}

const GRAPH = buildRoadGraph();

function nearestNode(x, y) {
  let best = 0;
  let bd = Infinity;
  GRAPH.nodes.forEach((n, i) => {
    const d = dist(x, y, n.x, n.y);
    if (d < bd) { bd = d; best = i; }
  });
  return best;
}

// A walkable route from (sx,sy) to (tx,ty): off-road to the nearest road,
// along the roads (Dijkstra), then off-road to the target. This is the
// dashed yellow line on the minimap, the full map and the ground itself.
export function findRoute(sx, sy, tx, ty) {
  const start = nearestNode(sx, sy);
  const goal = nearestNode(tx, ty);
  const dists = new Array(GRAPH.nodes.length).fill(Infinity);
  const prev = new Array(GRAPH.nodes.length).fill(-1);
  const done = new Array(GRAPH.nodes.length).fill(false);
  dists[start] = 0;
  for (;;) {
    let u = -1;
    let bd = Infinity;
    for (let i = 0; i < dists.length; i++) {
      if (!done[i] && dists[i] < bd) { bd = dists[i]; u = i; }
    }
    if (u < 0 || u === goal) break;
    done[u] = true;
    for (const e of GRAPH.edges[u]) {
      if (dists[u] + e.w < dists[e.to]) {
        dists[e.to] = dists[u] + e.w;
        prev[e.to] = u;
      }
    }
  }
  const chain = [];
  let cur = goal;
  while (cur >= 0) {
    chain.push({ x: GRAPH.nodes[cur].x, y: GRAPH.nodes[cur].y });
    if (cur === start) break;
    cur = prev[cur];
  }
  chain.reverse();
  return [{ x: sx, y: sy }, ...chain, { x: tx, y: ty }];
}

// ---------- the populated world ----------

const NPC_DEFS = [
  { name: 'Maren the Miller', home: 'brindleford', dx: -70, dy: 30, color: '#c94f6d', lines: ['Morning, Wren! The lantern road is long, but the cart makes it short.', 'Press F by the cart to ride. Roads are faster than fields, mind.'] },
  { name: 'Old Tam', home: 'windmill-hill', dx: 60, dy: 70, color: '#8a6d3b', lines: ['Windmill turns, grain grows, knees complain. In that order.', 'Ember-motes drift in Sable Pine. Pretty things. Warm, too.'] },
  { name: 'Pella', home: 'lantern-market', dx: -40, dy: -60, color: '#3f7fbf', lines: ['Lanterns! Ribbons! Second-hand maps, only slightly wrong!', 'The shrine keeper pays in gratitude. Spend it wisely.'] },
  { name: 'Brother Fen', home: 'ember-shrine', dx: 50, dy: 60, color: '#e8e3d5', lines: ['The vale lantern sleeps until winter. Bring me embers and we wake it early.', 'You carry the road well, Wren.'] },
  { name: 'Suki', home: 'gullwatch', dx: -60, dy: 40, color: '#2e8b74', lines: ['That gull stole my sandwich. Twice. It has a system.', 'Mirror Lake is calmest at dawn. Worth the walk.'] },
  { name: 'Rook', home: 'wayfarer-camp', dx: 70, dy: -30, color: '#6b4fa1', lines: ['Road news? Ruins glint, peak snows, market overcharges. Same as ever.', 'Rest by a fire and your legs forgive you.'] },
  { name: 'Ivo', home: 'brindleford', dx: 90, dy: -50, color: '#4a7c59', lines: ['I counted the lanterns on the road once. Lost count at the market.', 'Hold SHIFT to run, but watch your stamina bar.'] },
  { name: 'Hana', home: 'lantern-market', dx: 80, dy: 50, color: '#d97b29', lines: ['Fresh plums! One coin, or a story if the coin is shy.', 'Press M for the big map. The yellow line is your route.'] },
];

export function createWorld() {
  const rng = makeRng(20261224);
  const props = [];     // drawn scenery: trees, rocks, flowers, lanterns...
  const buildings = []; // houses, stalls, tents, special structures
  const colliders = []; // {x,y,r} circles that block movement
  const motes = [];     // collectible ember-motes
  const apples = [];    // collectible snacks (stamina)

  const clearOfRoadAndWater = (x, y, pad = 46) =>
    roadDistance(x, y) > pad && !isWater(x, y) && !inLake(x, y, 26);

  // Forests and scattered trees, denser inside Sable Pine.
  for (let i = 0; i < 2600; i++) {
    const x = 40 + rng() * (WORLD_W - 80);
    const y = 40 + rng() * (WORLD_H - 80);
    const biome = biomeAt(x, y);
    const inPine = biome === 'pinefloor';
    if (!inPine && rng() > 0.16) continue;
    if (biome === 'snow' || biome === 'water' || biome === 'road' || biome === 'sand') continue;
    if (!clearOfRoadAndWater(x, y, 52)) continue;
    if (LANDMARKS.some((l) => dist(x, y, l.x, l.y) < 150)) continue;
    const pine = inPine || elevationAt(x, y) > 0.55 || rng() < 0.3;
    const s = 0.8 + rng() * 0.55;
    props.push({ kind: pine ? 'pine' : 'tree', x, y, s, tone: rng() });
    colliders.push({ x, y: y + 6, r: 13 * s });
  }

  // Rocks, flowers and grass tufts for texture.
  for (let i = 0; i < 900; i++) {
    const x = 30 + rng() * (WORLD_W - 60);
    const y = 30 + rng() * (WORLD_H - 60);
    const biome = biomeAt(x, y);
    if (biome === 'water' || biome === 'road') continue;
    const roll = rng();
    if (roll < 0.16 && clearOfRoadAndWater(x, y, 40)) {
      const s = 0.6 + rng() * 0.9;
      props.push({ kind: 'rock', x, y, s, tone: rng() });
      colliders.push({ x, y, r: 14 * s });
    } else if (roll < 0.55) {
      props.push({ kind: 'flowers', x, y, s: 0.7 + rng() * 0.6, tone: rng() });
    } else {
      props.push({ kind: 'tuft', x, y, s: 0.7 + rng() * 0.7, tone: rng() });
    }
  }

  // Lanterns along the roads — the reason it is called the Lantern Road.
  for (const road of ROADS) {
    for (let i = 0; i + 1 < road.length; i++) {
      const [ax, ay] = road[i];
      const [bx, by] = road[i + 1];
      const len = dist(ax, ay, bx, by);
      const steps = Math.floor(len / 230);
      for (let k = 1; k <= steps; k++) {
        const t = k / (steps + 1);
        const x = ax + (bx - ax) * t;
        const y = ay + (by - ay) * t;
        const side = k % 2 === 0 ? 1 : -1;
        const nx = (-(by - ay) / len) * 42 * side;
        const ny = ((bx - ax) / len) * 42 * side;
        if (isWater(x + nx, y + ny)) continue;
        props.push({ kind: 'lantern', x: x + nx, y: y + ny, s: 1, tone: rng() });
        colliders.push({ x: x + nx, y: y + ny, r: 7 });
      }
    }
  }

  // Buildings per landmark.
  const addHouse = (x, y, w, h, roof, wall) => {
    buildings.push({ kind: 'house', x, y, w, h, roof, wall });
    colliders.push({ x, y: y + h * 0.18, r: Math.max(w, h) * 0.42 });
  };
  const roofs = ['#b5523c', '#8c5a2b', '#5d7a8c', '#a03d55', '#6d8c4f'];
  const walls = ['#f3e2c2', '#e9d8b4', '#f6ead2', '#e2cfa8'];

  // Brindleford: a ring of houses around the mill square.
  const brindle = LANDMARKS[0];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.35;
    const x = brindle.x + Math.cos(a) * 185;
    const y = brindle.y + Math.sin(a) * 150;
    if (roadDistance(x, y) < 70) continue;
    addHouse(x, y, 86 + rng() * 30, 70 + rng() * 22, roofs[i % roofs.length], walls[i % walls.length]);
  }
  buildings.push({ kind: 'mill', x: brindle.x - 210, y: brindle.y - 130, w: 92, h: 120 });
  colliders.push({ x: brindle.x - 210, y: brindle.y - 100, r: 46 });

  // Lantern Market: striped stalls in two rows.
  const market = LANDMARKS[1];
  for (let i = 0; i < 8; i++) {
    const x = market.x - 240 + (i % 4) * 155;
    const y = market.y - 120 + Math.floor(i / 4) * 215;
    if (roadDistance(x, y) < 66) continue;
    buildings.push({ kind: 'stall', x, y, w: 104, h: 76, roof: roofs[(i + 2) % roofs.length] });
    colliders.push({ x, y: y + 10, r: 44 });
  }

  // Gullwatch Docks: sheds and boats on the shore.
  const docks = LANDMARKS[4];
  for (let i = 0; i < 4; i++) {
    addHouse(docks.x - 160 + i * 105, docks.y - 130, 78, 62, '#5d7a8c', '#e9d8b4');
  }
  for (let i = 0; i < 3; i++) {
    buildings.push({ kind: 'boat', x: LAKE.x + 250 + i * 90, y: LAKE.y - 210 + i * 60, w: 92, h: 34, angle: 0.4 + i * 0.5 });
  }

  // Special structures.
  buildings.push({ kind: 'windmill', x: 1180, y: 470, w: 96, h: 150 });
  colliders.push({ x: 1180, y: 500, r: 44 });
  buildings.push({ kind: 'shrine', x: 2980, y: 700, w: 150, h: 130 });
  colliders.push({ x: 2980, y: 730, r: 58 });
  buildings.push({ kind: 'ruin-arch', x: 1900, y: 1010, w: 120, h: 110 });
  buildings.push({ kind: 'ruin-arch', x: 2030, y: 1140, w: 96, h: 88 });
  buildings.push({ kind: 'ruin-pillar', x: 1960, y: 950, w: 34, h: 90 });
  buildings.push({ kind: 'ruin-pillar', x: 1850, y: 1160, w: 34, h: 64 });
  colliders.push({ x: 1900, y: 1040, r: 40 }, { x: 2030, y: 1170, r: 34 });
  buildings.push({ kind: 'tent', x: 1540, y: 1310, w: 92, h: 72, roof: '#c96f3b' });
  buildings.push({ kind: 'tent', x: 1710, y: 1440, w: 92, h: 72, roof: '#5d8c6f' });
  buildings.push({ kind: 'campfire', x: 1620, y: 1380, w: 44, h: 44 });
  colliders.push({ x: 1540, y: 1330, r: 38 }, { x: 1710, y: 1460, r: 38 }, { x: 1620, y: 1380, r: 22 });
  buildings.push({ kind: 'peak-flag', x: 3300, y: 330, w: 30, h: 90 });
  buildings.push({ kind: 'signpost', x: 600, y: 1980, w: 16, h: 64 });

  // Ember-motes: the collectible the whole quest chain revolves around.
  const moteSpots = [
    [820, 900], [700, 1080], [950, 860], [760, 760], [1020, 1120], [640, 940],
    [1960, 1020], [1880, 1120], [2050, 980], [2980, 830], [3300, 400],
    [1420, 1620], [2620, 1600], [1180, 600], [1620, 1280], [520, 1900],
    [2400, 900], [900, 1500], [2100, 1500], [2900, 1200],
  ];
  moteSpots.forEach(([x, y], i) => motes.push({ id: i, x, y, taken: false, phase: rng() * 6.28 }));

  for (let i = 0; i < 26; i++) {
    const x = 120 + rng() * (WORLD_W - 240);
    const y = 120 + rng() * (WORLD_H - 240);
    if (!clearOfRoadAndWater(x, y, 30)) continue;
    apples.push({ id: i, x, y, taken: false });
  }

  // Townsfolk wander a little around their home landmark.
  const npcs = NPC_DEFS.map((def, i) => {
    const home = LANDMARKS.find((l) => l.id === def.home);
    return {
      ...def,
      x: home.x + def.dx,
      y: home.y + def.dy,
      homeX: home.x + def.dx,
      homeY: home.y + def.dy,
      dir: 1,
      walkPhase: rng() * 6.28,
      wanderT: 2 + rng() * 4,
      tx: home.x + def.dx,
      ty: home.y + def.dy,
      id: i,
    };
  });

  props.sort((a, b) => a.y - b.y);
  return { props, buildings, colliders, motes, apples, npcs };
}

// Push a circle out of every collider; returns corrected position.
export function collide(world, x, y, r) {
  for (const c of world.colliders) {
    const d = dist(x, y, c.x, c.y);
    const min = r + c.r;
    if (d > 0.001 && d < min) {
      x = c.x + ((x - c.x) / d) * min;
      y = c.y + ((y - c.y) / d) * min;
    }
  }
  return { x: clamp(x, 30, WORLD_W - 30), y: clamp(y, 30, WORLD_H - 30) };
}
