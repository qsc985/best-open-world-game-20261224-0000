// Emberfall Vale — The Lantern Road.
// A complete open-world game in plain canvas: one continuous valley with
// towns, forest, lake, ruins and a snowy peak; a six-quest story chain; a
// cart you can drive anywhere; a minimap and full map with a live route
// line; day/night, rain, townsfolk, collectibles and a proper ending.
//
// Controls: WASD/arrows move & drive, SHIFT run, E talk, F cart, M map,
// H help, P pause, mouse click drops a waypoint pin.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, LANDMARKS, clamp, dist } from './config.js';
import { createWorld, findRoute } from './world.js';
import { createPlayer, createCart, updatePlayer, updateNpcs, toggleCart, nearCart } from './player.js';
import { QUESTS, currentQuest, updateQuests, completeQuest, updateDiscovery } from './quests.js';
import { createKeys, attachInput, screenToWorld } from './input.js';
import { drawWorld } from './render.js';
import { drawHud } from './hud.js';
import { wakeAudio, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function freshState() {
  return {
    mode: 'title', // title | play | map | help | paused | won
    time: 0,
    playTime: 0,
    timeOfDay: 0.36, // morning
    darkness: 0,
    duskGlow: 0,
    raining: false,
    world: createWorld(),
    landmarks: LANDMARKS,
    player: createPlayer(),
    cart: createCart(),
    camera: { x: 640, y: 2140 },
    view: { w: VIEW_W, h: VIEW_H },
    keys: createKeys(),
    mouse: { x: VIEW_W / 2, y: VIEW_H / 2, clicked: false },
    questIndex: 0,
    motesHeld: 0,
    motesTotal: 0,
    inventory: { lantern: false, emberKey: false, firstEmber: false },
    discovered: new Set(['brindleford']),
    score: 0,
    route: null,
    routeTimer: 0,
    waypoint: null,
    dialogue: null,
    toast: '',
    toastT: 0,
    prompt: '',
    lanternLit: false,
    won: false,
    pendingWin: false,
  };
}

let state = freshState();
attachInput(state, canvas);

// ---------- helpers ----------

function refreshRoute() {
  const q = currentQuest(state);
  if (!q) {
    state.route = null;
    return;
  }
  state.route = findRoute(state.player.x, state.player.y, q.target.x, q.target.y);
}

function nearestNpc(maxDist = 100) {
  let best = null;
  let bd = maxDist;
  for (const npc of state.world.npcs) {
    const d = dist(state.player.x, state.player.y, npc.x, npc.y);
    if (d < bd) { bd = d; best = npc; }
  }
  return best;
}

function advanceDialogue() {
  if (!state.dialogue) return false;
  state.dialogue.index += 1;
  sfx('talk');
  if (state.dialogue.index >= state.dialogue.lines.length) {
    state.dialogue = null;
    if (state.pendingWin) {
      state.pendingWin = false;
      state.mode = 'won';
      sfx('win');
    }
  }
  return true;
}

// E: talk to whoever is near; quest givers advance the chain.
function interact() {
  if (advanceDialogue()) return;
  const npc = nearestNpc(110);
  if (!npc) return;
  const q = currentQuest(state);
  if (q && (q.kind === 'talk' || q.kind === 'light') && q.npc === npc.name) {
    if (q.kind === 'light' && state.motesHeld < 4) {
      state.dialogue = { lines: ['Brother Fen: Not yet, Wren — the lantern needs at least 4 ember-motes. The pines and ruins still glint with them.'], index: 0 };
      return;
    }
    const id = completeQuest(state, q);
    if (id === 'relight') state.pendingWin = true;
    sfx(id === 'relight' ? 'win' : 'quest');
    refreshRoute();
    return;
  }
  state.dialogue = { lines: npc.lines, index: 0 };
  sfx('talk');
}

function handlePressed() {
  const pressed = state.keys.pressed;
  if (pressed.size === 0 && !state.mouse.clicked) return;
  wakeAudio();

  if (state.mode === 'title') {
    if (pressed.has('Enter') || pressed.has('Space') || state.mouse.clicked) {
      state.mode = 'play';
      state.toast = 'Find Maren the Miller in Brindleford.';
      state.toastT = 4;
      refreshRoute();
      sfx('quest');
    }
  } else if (state.mode === 'won') {
    if (pressed.has('Enter')) state.mode = 'play'; // free-roam the lit vale
    if (pressed.has('KeyR')) {
      const keys = state.keys;
      state = freshState();
      state.keys = keys;
      attachInput(state, canvas);
      state.mode = 'play';
      refreshRoute();
    }
  } else if (state.mode === 'map') {
    if (pressed.has('KeyM') || pressed.has('Escape')) state.mode = 'play';
  } else if (state.mode === 'help') {
    if (pressed.has('KeyH') || pressed.has('Escape') || pressed.has('Enter')) state.mode = 'play';
  } else if (state.mode === 'paused') {
    if (pressed.has('KeyP') || pressed.has('Escape')) state.mode = 'play';
  } else if (state.mode === 'play') {
    if (pressed.has('KeyE') || pressed.has('Space')) interact();
    if (pressed.has('KeyF') && !state.dialogue) {
      if (toggleCart(state)) sfx('cart');
    }
    if (pressed.has('KeyM')) state.mode = 'map';
    if (pressed.has('KeyH')) state.mode = 'help';
    if (pressed.has('KeyP') || pressed.has('Escape')) state.mode = 'paused';
    if (state.mouse.clicked && !state.dialogue) {
      const w = screenToWorld(state, state.mouse.x, state.mouse.y);
      state.waypoint = { x: clamp(w.x, 20, WORLD_W - 20), y: clamp(w.y, 20, WORLD_H - 20) };
      sfx('pin');
    }
  }
  pressed.clear();
  state.mouse.clicked = false;
}

function updatePickups() {
  const p = state.player;
  const reach = p.inCart ? 64 : 46;
  for (const mote of state.world.motes) {
    if (!mote.taken && dist(p.x, p.y, mote.x, mote.y) < reach) {
      mote.taken = true;
      state.motesHeld += 1;
      state.motesTotal += 1;
      state.score += 60;
      state.toast = `Ember-mote gathered (${state.motesHeld} in your satchel)`;
      state.toastT = 2.6;
      sfx('mote');
    }
  }
  for (const apple of state.world.apples) {
    if (!apple.taken && dist(p.x, p.y, apple.x, apple.y) < reach) {
      apple.taken = true;
      p.stamina = clamp(p.stamina + 45, 0, 100);
      p.health = clamp(p.health + 12, 0, 100);
      state.score += 15;
      state.toast = 'A crisp vale-apple. Stamina restored.';
      state.toastT = 2.2;
      sfx('apple');
    }
  }
}

function updatePrompt() {
  state.prompt = '';
  if (state.mode !== 'play' || state.dialogue) return;
  const npc = nearestNpc(110);
  if (npc) {
    const q = currentQuest(state);
    state.prompt = q && q.npc === npc.name ? `E — talk to ${npc.name}  ◆ quest` : `E — talk to ${npc.name}`;
  } else if (nearCart(state)) {
    state.prompt = 'F — climb into the cart (drive the whole vale)';
  } else if (state.player.inCart) {
    state.prompt = 'W/S drive · A/D steer · F hop out';
  }
}

function updateSky(dt) {
  // A full day lasts eight minutes of play.
  state.timeOfDay = (state.timeOfDay + dt / 480) % 1;
  const t = state.timeOfDay;
  // Darkness: 0 by day, 1 deep night, smooth shoulders at dawn/dusk.
  const sun = Math.sin((t - 0.25) * Math.PI * 2); // peaks at noon (t=0.5)
  state.darkness = clamp(0.55 - sun * 0.85, 0, 1);
  state.duskGlow = clamp(1 - Math.abs(sun) * 3.2, 0, 1) * (t > 0.5 ? 1 : 0.55);
  // Rain showers roll through roughly every two and a half minutes.
  const cycle = state.playTime % 160;
  state.raining = cycle > 118 && cycle < 146 && state.mode === 'play';
}

function update(dt) {
  state.time += dt;
  handlePressed();

  if (state.mode === 'play') {
    state.playTime += dt;
    if (!state.dialogue) updatePlayer(state, dt);
    updateNpcs(state, dt);
    updatePickups();
    const completed = updateQuests(state, dt);
    if (completed) {
      sfx('quest');
      refreshRoute();
    }
    const before = state.discovered.size;
    updateDiscovery(state);
    if (state.discovered.size > before) sfx('discover');
    state.routeTimer -= dt;
    if (state.routeTimer <= 0) {
      state.routeTimer = 0.45;
      refreshRoute();
    }
    updatePrompt();
  }

  if (state.toastT > 0) state.toastT -= dt;
  updateSky(state.mode === 'play' || state.mode === 'title' ? dt : 0);

  // Camera glides after Wren (or the cart), clamped to the vale.
  const focus = state.mode === 'title'
    ? { x: 1420 + Math.sin(state.time * 0.07) * 520, y: 1500 + Math.cos(state.time * 0.05) * 330 }
    : state.player;
  const tx = clamp(focus.x, VIEW_W / 2, WORLD_W - VIEW_W / 2);
  const ty = clamp(focus.y, VIEW_H / 2, WORLD_H - VIEW_H / 2);
  const k = state.mode === 'title' ? 1 : 1 - Math.pow(0.0015, dt);
  state.camera.x += (tx - state.camera.x) * k;
  state.camera.y += (ty - state.camera.y) * k;
}

function frame(now) {
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000 || 0.016);
  frame.last = now;
  update(dt);
  drawWorld(ctx, state);
  drawHud(ctx, state);
  requestAnimationFrame(frame);
}

// ---------- screenshot staging (?shot=cover|map|town|drive) ----------
// Deterministic scenes rendered by the game's own draw code, used to take
// the entry screenshots in a headless browser. Normal play ignores this.

function stageShot(name) {
  state.mode = 'play';
  state.discovered = new Set(['brindleford', 'lantern-market', 'sable-pine', 'wayfarer-camp']);
  if (name === 'cover') {
    // On foot beside the cart at Lantern Market, route to Pella on screen.
    state.questIndex = 2;
    state.motesHeld = 4;
    state.motesTotal = 4;
    state.score = 640;
    state.player.x = 1310;
    state.player.y = 1862;
    state.player.dir = 1;
    state.player.walkPhase = 2.2;
    state.player.moving = true;
    state.cart.x = 1458;
    state.cart.y = 1924;
    state.cart.angle = -0.16;
    state.timeOfDay = 0.4;
    state.toast = 'Discovered: Lantern Market';
    state.toastT = 3;
    state.prompt = 'F — climb into the cart (drive the whole vale)';
  } else if (name === 'map') {
    state.questIndex = 3;
    state.motesHeld = 5;
    state.motesTotal = 5;
    state.inventory.lantern = true;
    state.score = 1180;
    state.player.x = 1620;
    state.player.y = 1380;
    state.cart.x = 1560;
    state.cart.y = 1470;
    state.cart.angle = 0.8;
    state.timeOfDay = 0.44;
    state.mode = 'map';
  } else if (name === 'town') {
    state.questIndex = 0;
    state.score = 40;
    state.player.x = 492;
    state.player.y = 2112;
    state.player.dir = -1;
    state.cart.x = 648;
    state.cart.y = 2026;
    state.cart.angle = -0.35;
    state.timeOfDay = 0.37;
    const maren = state.world.npcs[0];
    maren.x = 438;
    maren.y = 2096;
    maren.tx = maren.x;
    maren.ty = maren.y;
    state.dialogue = { lines: QUESTS[0].dialogue, index: 1 };
  } else if (name === 'drive') {
    // Driving the lake road at dusk, shrine route ahead.
    state.questIndex = 5;
    state.motesHeld = 7;
    state.motesTotal = 9;
    state.inventory.lantern = true;
    state.inventory.emberKey = true;
    state.inventory.firstEmber = true;
    state.score = 2360;
    state.discovered = new Set(LANDMARKS.map((l) => l.id).slice(0, 8));
    state.cart.x = 2090;
    state.cart.y = 1686;
    state.cart.angle = -0.1;
    state.cart.speed = 430;
    state.player.inCart = true;
    state.player.x = state.cart.x;
    state.player.y = state.cart.y;
    state.player.angle = state.cart.angle;
    state.timeOfDay = 0.728;
    state.prompt = 'W/S drive · A/D steer · F hop out';
  } else {
    return;
  }
  state.camera.x = clamp(state.player.x, VIEW_W / 2, WORLD_W - VIEW_W / 2);
  state.camera.y = clamp(state.player.y, VIEW_H / 2, WORLD_H - VIEW_H / 2);
  state.time = 12.5;
  updateSky(0);
  state.raining = false;
  refreshRoute();
  // Freeze the staged scene: draw once, no loop, so the screenshot is exact.
  drawWorld(ctx, state);
  drawHud(ctx, state);
}

const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) {
  stageShot(shot);
} else {
  refreshRoute();
  requestAnimationFrame(frame);
}
