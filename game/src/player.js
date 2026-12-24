// Wren the courier and Maren's cart: walking, running, stamina, swimming
// refusal, and driving. The world can be crossed on foot or by vehicle —
// the cart is much faster on roads and merely brisk across fields.

import { clamp, dist } from './config.js';
import { collide, isWater, roadDistance } from './world.js';

export function createPlayer() {
  return {
    x: 520,
    y: 2140,
    vx: 0,
    vy: 0,
    dir: 1,          // facing left/right for the sprite
    angle: -Math.PI / 2,
    walkPhase: 0,
    moving: false,
    running: false,
    health: 100,
    stamina: 100,
    inCart: false,
  };
}

export function createCart() {
  return {
    x: 640,
    y: 2030,
    angle: -0.35,
    speed: 0,
    wheelPhase: 0,
  };
}

const WALK_SPEED = 215;
const RUN_SPEED = 330;
const CART_ROAD_SPEED = 560;
const CART_FIELD_SPEED = 300;

// One physics step. `keys` is the input state from input.js.
export function updatePlayer(state, dt) {
  const p = state.player;
  const keys = state.keys;

  if (p.inCart) {
    updateCart(state, dt);
    p.x = state.cart.x;
    p.y = state.cart.y;
    p.angle = state.cart.angle;
    p.moving = Math.abs(state.cart.speed) > 12;
    p.stamina = clamp(p.stamina + 14 * dt, 0, 100);
    return;
  }

  let mx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  let my = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  const len = Math.hypot(mx, my);
  p.moving = len > 0;
  p.running = p.moving && keys.run && p.stamina > 1;

  if (p.moving) {
    mx /= len;
    my /= len;
    const onRoad = roadDistance(p.x, p.y) < 34;
    let speed = p.running ? RUN_SPEED : WALK_SPEED;
    if (onRoad) speed *= 1.12; // good boots, good road
    const nx = p.x + mx * speed * dt;
    const ny = p.y + my * speed * dt;
    // Water is a wall: try sliding along the bank instead of stopping dead.
    if (!isWater(nx, ny)) { p.x = nx; p.y = ny; }
    else if (!isWater(nx, p.y)) { p.x = nx; }
    else if (!isWater(p.x, ny)) { p.y = ny; }
    const fixed = collide(state.world, p.x, p.y, 16);
    p.x = fixed.x;
    p.y = fixed.y;
    p.angle = Math.atan2(my, mx);
    if (mx !== 0) p.dir = mx > 0 ? 1 : -1;
    p.walkPhase += dt * (p.running ? 13 : 9);
    if (p.running) p.stamina = clamp(p.stamina - 17 * dt, 0, 100);
    else p.stamina = clamp(p.stamina + 7 * dt, 0, 100);
  } else {
    p.stamina = clamp(p.stamina + 16 * dt, 0, 100);
  }

  // Health slowly returns; there are no monsters in the vale, only weather,
  // thorns and the occasional undignified tumble off a rock.
  p.health = clamp(p.health + 1.6 * dt, 0, 100);
}

function updateCart(state, dt) {
  const cart = state.cart;
  const keys = state.keys;
  const onRoad = roadDistance(cart.x, cart.y) < 40;
  const topSpeed = onRoad ? CART_ROAD_SPEED : CART_FIELD_SPEED;

  if (keys.up) cart.speed += 430 * dt;
  else if (keys.down) cart.speed -= 380 * dt;
  else cart.speed -= cart.speed * 1.7 * dt; // rolling friction
  cart.speed = clamp(cart.speed, -190, topSpeed);

  const steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (Math.abs(cart.speed) > 6) {
    cart.angle += steer * 2.15 * dt * Math.sign(cart.speed) * clamp(Math.abs(cart.speed) / 220, 0.35, 1);
  }

  const nx = cart.x + Math.cos(cart.angle) * cart.speed * dt;
  const ny = cart.y + Math.sin(cart.angle) * cart.speed * dt;
  if (!isWater(nx, ny)) {
    cart.x = nx;
    cart.y = ny;
  } else {
    cart.speed *= 0.25; // carts do not swim
  }
  const fixed = collide(state.world, cart.x, cart.y, 26);
  cart.x = fixed.x;
  cart.y = fixed.y;
  cart.wheelPhase += (cart.speed * dt) / 17;
}

// F toggles riding, when close enough to the cart.
export function toggleCart(state) {
  const p = state.player;
  if (p.inCart) {
    p.inCart = false;
    p.x = state.cart.x + Math.cos(state.cart.angle + Math.PI / 2) * 52;
    p.y = state.cart.y + Math.sin(state.cart.angle + Math.PI / 2) * 52;
    const fixed = collide(state.world, p.x, p.y, 16);
    p.x = fixed.x;
    p.y = fixed.y;
    state.toast = 'You hop out of the cart.';
    state.toastT = 2.2;
    return true;
  }
  if (dist(p.x, p.y, state.cart.x, state.cart.y) < 96) {
    p.inCart = true;
    state.toast = 'You climb into the cart. W/S drive, A/D steer, F to hop out.';
    state.toastT = 3.4;
    return true;
  }
  return false;
}

export function nearCart(state) {
  return !state.player.inCart && dist(state.player.x, state.player.y, state.cart.x, state.cart.y) < 96;
}

// Townsfolk amble around home and turn to face you when you are close.
export function updateNpcs(state, dt) {
  for (const npc of state.world.npcs) {
    const dPlayer = dist(npc.x, npc.y, state.player.x, state.player.y);
    if (dPlayer < 150) {
      npc.dir = state.player.x >= npc.x ? 1 : -1;
      continue;
    }
    npc.wanderT -= dt;
    if (npc.wanderT <= 0) {
      npc.wanderT = 3 + Math.random() * 5;
      npc.tx = npc.homeX + (Math.random() - 0.5) * 190;
      npc.ty = npc.homeY + (Math.random() - 0.5) * 150;
    }
    const dx = npc.tx - npc.x;
    const dy = npc.ty - npc.y;
    const d = Math.hypot(dx, dy);
    if (d > 8) {
      const sp = 42;
      const nx = npc.x + (dx / d) * sp * dt;
      const ny = npc.y + (dy / d) * sp * dt;
      if (!isWater(nx, ny)) { npc.x = nx; npc.y = ny; }
      npc.dir = dx >= 0 ? 1 : -1;
      npc.walkPhase += dt * 7;
    }
  }
}
