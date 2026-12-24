// HUD for Emberfall Vale: quest panel, minimap with the route line, health
// and stamina, inventory, dialogue box, the full map overlay, title and
// victory screens. Designed to read at a glance in a screenshot.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, LANDMARKS, ROADS, RIVER, LAKE, PALETTE, clamp } from './config.js';
import { biomeAt } from './world.js';
import { QUESTS, currentQuest, questSummary } from './quests.js';

export function panel(ctx, x, y, w, h, radius = 14) {
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,182,76,0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function bar(ctx, x, y, w, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 15, 7);
  ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0.01) {
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, (w - 4) * clamp(frac, 0, 1), 11, 5);
    ctx.fill();
  }
  ctx.fillStyle = '#fff6e0';
  ctx.font = 'bold 11.5px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 8, y + 12);
}

// ---------- quest panel (top left) ----------

function drawQuestPanel(ctx, state) {
  const q = currentQuest(state);
  const x = 18;
  const y = 16;
  const w = 372;
  ctx.font = '600 16.5px system-ui, sans-serif';
  const briefLines = wrapText(ctx, questSummary(state), w - 36);
  const h = 108 + briefLines.length * 21;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(q ? `QUEST ${state.questIndex + 1} OF ${QUESTS.length}  ·  THE LANTERN ROAD` : 'THE LANTERN ROAD', x + 18, y + 27);
  ctx.fillStyle = '#fff6e0';
  ctx.font = 'bold 23px system-ui, sans-serif';
  ctx.fillText(q ? q.title : 'The Vale Is Lit', x + 18, y + 56);
  ctx.font = '600 16.5px system-ui, sans-serif';
  ctx.fillStyle = '#e8e3d5';
  briefLines.forEach((line, i) => ctx.fillText(line, x + 18, y + 84 + i * 21));
  if (q) {
    const d = Math.round(Math.hypot(state.player.x - q.target.x, state.player.y - q.target.y) / 10);
    ctx.fillStyle = PALETTE.route;
    ctx.font = 'bold 14.5px system-ui, sans-serif';
    ctx.fillText(`◆ ${q.place} — ${d} m  ·  follow the yellow route`, x + 18, y + h - 12);
  }
}

// ---------- minimap (top right) ----------

const MINI = { x: VIEW_W - 292, y: 16, w: 274, h: 198 };

function miniPoint(x, y) {
  return {
    x: MINI.x + (x / WORLD_W) * MINI.w,
    y: MINI.y + (y / WORLD_H) * MINI.h,
  };
}

const MINI_BIOME = {
  grass: '#7cb45e', meadow: '#93c46a', drygrass: '#b5b06a', pinefloor: '#4e7d4a',
  sand: '#e6cf9a', rock: '#9a958c', snow: '#f2f5f7', water: '#3d8fd1', road: '#c9a877',
};

function drawMiniTerrain(ctx, x, y, w, h, cell) {
  for (let gy = 0; gy < h; gy += cell) {
    for (let gx = 0; gx < w; gx += cell) {
      const wx = ((gx + cell / 2) / w) * WORLD_W;
      const wy = ((gy + cell / 2) / h) * WORLD_H;
      ctx.fillStyle = MINI_BIOME[biomeAt(wx, wy)] || '#7cb45e';
      ctx.fillRect(x + gx, y + gy, cell + 0.5, cell + 0.5);
    }
  }
}

function drawMapFeatures(ctx, project, opts) {
  const { route, labels, labelSize } = opts;
  // Lake + river.
  const lakeC = project(LAKE.x, LAKE.y);
  const lakeRx = (LAKE.rx / WORLD_W) * opts.w;
  const lakeRy = (LAKE.ry / WORLD_H) * opts.h;
  ctx.fillStyle = PALETTE.water;
  ctx.beginPath();
  ctx.ellipse(lakeC.x, lakeC.y, lakeRx, lakeRy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.water;
  ctx.lineWidth = Math.max(2, opts.w * 0.0045);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  RIVER.forEach(([x, y], i) => {
    const p = project(x, y);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();
  // Roads.
  ctx.strokeStyle = '#e8dcc0';
  ctx.lineWidth = Math.max(2, opts.w * 0.005);
  for (const road of ROADS) {
    ctx.beginPath();
    road.forEach(([x, y], i) => {
      const p = project(x, y);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
  }
  // Quest route.
  if (route && route.length > 1) {
    ctx.strokeStyle = PALETTE.route;
    ctx.lineWidth = Math.max(3, opts.w * 0.007);
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    route.forEach((pt, i) => {
      const p = project(pt.x, pt.y);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Landmarks.
  ctx.textAlign = 'center';
  for (const lm of LANDMARKS) {
    const p = project(lm.x, lm.y);
    ctx.fillStyle = '#1c2436';
    ctx.beginPath();
    ctx.arc(p.x, p.y, labelSize * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff6e0';
    ctx.beginPath();
    ctx.arc(p.x, p.y, labelSize * 0.2, 0, Math.PI * 2);
    ctx.fill();
    if (labels) {
      ctx.font = `bold ${labelSize}px system-ui, sans-serif`;
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(24,30,48,0.85)';
      ctx.strokeText(lm.name, p.x, p.y - labelSize * 0.55);
      ctx.fillStyle = '#fff6e0';
      ctx.fillText(lm.name, p.x, p.y - labelSize * 0.55);
    }
  }
}

function drawMinimap(ctx, state) {
  panel(ctx, MINI.x - 8, MINI.y - 8, MINI.w + 16, MINI.h + 44, 14);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(MINI.x, MINI.y, MINI.w, MINI.h, 8);
  ctx.clip();
  drawMiniTerrain(ctx, MINI.x, MINI.y, MINI.w, MINI.h, 7);
  drawMapFeatures(ctx, miniPoint, { route: state.route, labels: false, labelSize: 11, w: MINI.w, h: MINI.h });
  // Cart marker.
  const cart = miniPoint(state.cart.x, state.cart.y);
  ctx.fillStyle = '#8a6238';
  ctx.strokeStyle = '#fff6e0';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(cart.x - 6, cart.y - 4.5, 12, 9, 2.5);
  ctx.fill();
  ctx.stroke();
  // Quest target diamond.
  const q = currentQuest(state);
  if (q) {
    const t = miniPoint(q.target.x, q.target.y);
    const pulse = 6.5 + Math.sin(state.time * 4) * 1.8;
    ctx.fillStyle = PALETTE.gold;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(t.x, t.y - pulse);
    ctx.lineTo(t.x + pulse, t.y);
    ctx.lineTo(t.x, t.y + pulse);
    ctx.lineTo(t.x - pulse, t.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // Player arrow.
  const p = miniPoint(state.player.x, state.player.y);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(state.player.angle);
  ctx.fillStyle = '#ef476f';
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-6, -6);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = '#fff6e0';
  ctx.font = 'bold 13.5px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('EMBERFALL VALE', MINI.x + 2, MINI.y + MINI.h + 24);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('M — full map', MINI.x + MINI.w - 2, MINI.y + MINI.h + 24);
}

// ---------- status cluster (bottom left) ----------

function drawStatus(ctx, state) {
  const x = 18;
  const y = VIEW_H - 128;
  panel(ctx, x, y, 300, 112);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff6e0';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(state.player.inCart ? 'Wren  ·  driving the cart' : 'Wren the Courier', x + 16, y + 28);
  bar(ctx, x + 16, y + 40, 196, state.player.health / 100, PALETTE.heart, 'HEALTH');
  bar(ctx, x + 16, y + 62, 196, state.player.stamina / 100, PALETTE.stamina, 'STAMINA');
  // Clock + weather.
  const hour = Math.floor(state.timeOfDay * 24);
  const minute = Math.floor((state.timeOfDay * 24 - hour) * 60);
  const clock = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(clock, x + 284, y + 28);
  ctx.fillStyle = '#e8e3d5';
  ctx.font = '600 13.5px system-ui, sans-serif';
  ctx.fillText(state.raining ? 'rain' : state.darkness > 0.5 ? 'night' : 'clear', x + 284, y + 48);
  // Inventory row.
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffb84d';
  ctx.fillText(`● embers ${state.motesHeld}`, x + 16, y + 100);
  ctx.fillStyle = state.inventory.lantern ? '#ffd98a' : 'rgba(232,227,213,0.4)';
  ctx.fillText('● lantern', x + 128, y + 100);
  ctx.fillStyle = state.inventory.emberKey ? '#f2c14e' : 'rgba(232,227,213,0.4)';
  ctx.fillText('● key', x + 228, y + 100);
  // Score, top centre.
  ctx.textAlign = 'center';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(24,30,48,0.8)';
  const scoreText = `Score ${state.score}   ·   Places found ${state.discovered.size}/${LANDMARKS.length}`;
  ctx.strokeText(scoreText, VIEW_W / 2, 34);
  ctx.fillStyle = '#fff6e0';
  ctx.fillText(scoreText, VIEW_W / 2, 34);
}

function drawPromptAndToast(ctx, state) {
  if (state.prompt) {
    ctx.font = 'bold 18px system-ui, sans-serif';
    const w = ctx.measureText(state.prompt).width + 40;
    panel(ctx, VIEW_W / 2 - w / 2, VIEW_H - 74, w, 42, 12);
    ctx.fillStyle = '#fff6e0';
    ctx.textAlign = 'center';
    ctx.fillText(state.prompt, VIEW_W / 2, VIEW_H - 47);
  }
  if (state.toastT > 0 && state.toast) {
    ctx.font = 'bold 19px system-ui, sans-serif';
    const w = ctx.measureText(state.toast).width + 44;
    const alpha = clamp(state.toastT, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    panel(ctx, VIEW_W / 2 - w / 2, 52, w, 44, 12);
    ctx.fillStyle = PALETTE.gold;
    ctx.textAlign = 'center';
    ctx.fillText(state.toast, VIEW_W / 2, 80);
    ctx.restore();
  }
  // Controls hint, bottom right.
  ctx.font = '600 13.5px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = 'rgba(24,30,48,0.75)';
  const hint = 'WASD move · SHIFT run · E talk · F cart · M map · H help · click = pin';
  ctx.strokeText(hint, VIEW_W - 18, VIEW_H - 16);
  ctx.fillStyle = 'rgba(255,246,224,0.92)';
  ctx.fillText(hint, VIEW_W - 18, VIEW_H - 16);
}

// ---------- dialogue ----------

function drawDialogue(ctx, state) {
  if (!state.dialogue) return;
  const line = state.dialogue.lines[state.dialogue.index];
  const x = 336;
  const w = VIEW_W - 336 - 120;
  const y = VIEW_H - 168;
  panel(ctx, x, y, w, 128, 16);
  ctx.font = '600 20px system-ui, sans-serif';
  const lines = wrapText(ctx, line, w - 48);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff6e0';
  lines.slice(0, 3).forEach((l, i) => ctx.fillText(l, x + 24, y + 42 + i * 27));
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'right';
  const more = state.dialogue.index + 1 < state.dialogue.lines.length;
  ctx.fillText(more ? 'E / SPACE — continue ▸' : 'E / SPACE — close', x + w - 22, y + 108);
}

// ---------- full map overlay ----------

function drawFullMap(ctx, state) {
  ctx.fillStyle = 'rgba(13,17,30,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const x = 90;
  const y = 56;
  const w = VIEW_W - 180;
  const h = VIEW_H - 150;
  panel(ctx, x - 14, y - 44, w + 28, h + 92, 18);
  ctx.fillStyle = '#fff6e0';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Map of Emberfall Vale', x, y - 12);
  ctx.textAlign = 'right';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('M / ESC — close', x + w, y - 12);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.clip();
  drawMiniTerrain(ctx, x, y, w, h, 9);
  const project = (wx, wy) => ({ x: x + (wx / WORLD_W) * w, y: y + (wy / WORLD_H) * h });
  drawMapFeatures(ctx, project, { route: state.route, labels: true, labelSize: 16.5, w, h });
  // Motes still out there.
  ctx.fillStyle = '#ff8a3d';
  for (const mote of state.world.motes) {
    if (mote.taken) continue;
    const p = project(mote.x, mote.y);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Cart + player.
  const cart = project(state.cart.x, state.cart.y);
  ctx.fillStyle = '#8a6238';
  ctx.strokeStyle = '#fff6e0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cart.x - 10, cart.y - 7, 20, 14, 4);
  ctx.fill();
  ctx.stroke();
  const p = project(state.player.x, state.player.y);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(state.player.angle);
  ctx.fillStyle = '#ef476f';
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(15, 0);
  ctx.lineTo(-10, -10);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(24,30,48,0.85)';
  ctx.strokeText('YOU', p.x, p.y - 20);
  ctx.fillStyle = '#fff';
  ctx.fillText('YOU', p.x, p.y - 20);
  ctx.restore();

  // Legend + current task under the map.
  ctx.textAlign = 'left';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillStyle = '#e8e3d5';
  const q = currentQuest(state);
  ctx.fillText(
    q ? `Task: ${q.title} (${q.place})` : 'Task: enjoy the lit vale. Free-roam!',
    x, y + h + 32,
  );
  ctx.fillStyle = PALETTE.route;
  ctx.fillText('- - quest route', x + w - 400, y + h + 32);
  ctx.fillStyle = '#ff8a3d';
  ctx.fillText('● ember-mote', x + w - 268, y + h + 32);
  ctx.fillStyle = '#e8dcc0';
  ctx.fillText('— road', x + w - 128, y + h + 32);
}

// ---------- title / help / victory ----------

function drawTitle(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, 'rgba(16,22,52,0.30)');
  grad.addColorStop(0.55, 'rgba(16,22,52,0.08)');
  grad.addColorStop(1, 'rgba(16,22,52,0.55)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.textAlign = 'center';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(24,30,48,0.85)';
  ctx.strokeText('Emberfall Vale', VIEW_W / 2, 168);
  ctx.fillStyle = '#fff6e0';
  ctx.fillText('Emberfall Vale', VIEW_W / 2, 168);
  ctx.font = 'italic 600 30px Georgia, serif';
  ctx.lineWidth = 6;
  ctx.strokeText('— The Lantern Road —', VIEW_W / 2, 216);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('— The Lantern Road —', VIEW_W / 2, 216);

  const lines = [
    'The valley lantern has gone dark. You are Wren, courier of Brindleford.',
    'Cross the whole vale — forest, market, ruins, lake and Frostpeak —',
    'on foot or by cart, gather the embers, and relight it.',
  ];
  ctx.font = '600 20px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(24,30,48,0.8)';
    ctx.strokeText(line, VIEW_W / 2, 272 + i * 30);
    ctx.fillStyle = '#fff6e0';
    ctx.fillText(line, VIEW_W / 2, 272 + i * 30);
  });

  const pulse = 0.75 + Math.sin(state.time * 3.2) * 0.25;
  ctx.save();
  ctx.globalAlpha = pulse;
  panel(ctx, VIEW_W / 2 - 230, 392, 460, 62, 16);
  ctx.fillStyle = '#fff6e0';
  ctx.font = 'bold 27px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to begin', VIEW_W / 2, 432);
  ctx.restore();

  ctx.font = '600 17px system-ui, sans-serif';
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = 'rgba(24,30,48,0.8)';
  const controls = 'WASD / arrows — move & drive    SHIFT — run    E — talk    F — cart    M — map    H — help';
  ctx.strokeText(controls, VIEW_W / 2, VIEW_H - 42);
  ctx.fillStyle = 'rgba(255,246,224,0.95)';
  ctx.fillText(controls, VIEW_W / 2, VIEW_H - 42);
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(13,17,30,0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const x = VIEW_W / 2 - 330;
  const y = 110;
  panel(ctx, x, y, 660, 500, 18);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff6e0';
  ctx.font = 'bold 32px system-ui, sans-serif';
  ctx.fillText('How to play', x + 36, y + 56);
  const rows = [
    ['WASD / arrows', 'Walk. In the cart: W/S drive, A/D steer.'],
    ['SHIFT', 'Run (drains stamina; apples restore it).'],
    ['E', 'Talk to townsfolk, read signs, advance dialogue.'],
    ['F', 'Climb into / hop out of Maren’s cart.'],
    ['M', 'Full map of the vale with your route.'],
    ['Mouse click', 'Drop a personal waypoint pin.'],
    ['H', 'This help.  P pauses.'],
    ['', ''],
    ['Goal', 'Follow the yellow route through 6 quests:'],
    ['', 'gather ember-motes, earn the storm-lantern and'],
    ['', 'ember-key, claim the First Ember on Frostpeak,'],
    ['', 'and relight the valley lantern at the shrine.'],
    ['', ''],
    ['Score', 'Quests, discoveries and motes all add up.'],
    ['', 'After the ending, free-roam the lit vale.'],
  ];
  ctx.font = '600 18.5px system-ui, sans-serif';
  rows.forEach(([key, text], i) => {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 18.5px system-ui, sans-serif';
    ctx.fillText(key, x + 36, y + 104 + i * 27);
    ctx.fillStyle = '#e8e3d5';
    ctx.font = '600 18.5px system-ui, sans-serif';
    ctx.fillText(text, x + 220, y + 104 + i * 27);
  });
}

function drawVictory(ctx, state) {
  ctx.fillStyle = 'rgba(16,22,52,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Firework-ish ember bursts.
  for (let b = 0; b < 5; b++) {
    const bx = 220 + b * 210;
    const by = 150 + (b % 2) * 90;
    const phase = (state.time * 0.55 + b * 0.37) % 1;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const r = phase * 92;
      ctx.fillStyle = ['#ffd166', '#ff8a3d', '#ef476f', '#7bd88f'][i % 4];
      ctx.globalAlpha = 1 - phase;
      ctx.beginPath();
      ctx.arc(bx + Math.cos(a) * r, by + Math.sin(a) * r, 4.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.font = 'bold 72px Georgia, serif';
  ctx.lineWidth = 9;
  ctx.strokeStyle = 'rgba(24,30,48,0.88)';
  ctx.strokeText('The Vale Is Lit!', VIEW_W / 2, 300);
  ctx.fillStyle = '#fff6e0';
  ctx.fillText('The Vale Is Lit!', VIEW_W / 2, 300);
  ctx.font = '600 23px system-ui, sans-serif';
  const mins = Math.floor(state.playTime / 60);
  const secs = Math.floor(state.playTime % 60);
  const summary = `Final score ${state.score}  ·  embers gathered ${state.motesTotal}  ·  places found ${state.discovered.size}/${LANDMARKS.length}  ·  time ${mins}:${String(secs).padStart(2, '0')}`;
  ctx.lineWidth = 5;
  ctx.strokeText(summary, VIEW_W / 2, 356);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(summary, VIEW_W / 2, 356);
  panel(ctx, VIEW_W / 2 - 300, 396, 600, 58, 14);
  ctx.fillStyle = '#fff6e0';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('ENTER — keep exploring      R — play again', VIEW_W / 2, 433);
}

export function drawHud(ctx, state) {
  if (state.mode === 'title') {
    drawTitle(ctx, state);
    return;
  }
  drawQuestPanel(ctx, state);
  drawMinimap(ctx, state);
  drawStatus(ctx, state);
  drawPromptAndToast(ctx, state);
  drawDialogue(ctx, state);
  if (state.mode === 'map') drawFullMap(ctx, state);
  if (state.mode === 'help') drawHelp(ctx);
  if (state.mode === 'won') drawVictory(ctx, state);
  if (state.mode === 'paused') {
    ctx.fillStyle = 'rgba(13,17,30,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff6e0';
    ctx.font = 'bold 54px Georgia, serif';
    ctx.fillText('Paused', VIEW_W / 2, VIEW_H / 2);
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText('P or ESC to resume', VIEW_W / 2, VIEW_H / 2 + 44);
  }
}
