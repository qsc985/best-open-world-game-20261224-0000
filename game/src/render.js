// Rendering Emberfall Vale: terrain, river and roads, buildings, trees,
// townsfolk, Wren and the cart. Plain canvas 2D, painterly flat shapes with
// soft shadows — every sprite is drawn from code, no image files.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, TILE, LANDMARKS, ROADS, RIVER, LAKE, BRIDGES, PALETTE, clamp } from './config.js';
import { biomeAt } from './world.js';
import { currentQuest } from './quests.js';

const BIOME_COLORS = {
  grass: ['#7cb45e', '#74ac57'],
  meadow: ['#93c46a', '#8abc62'],
  drygrass: ['#b5b06a', '#aba35f'],
  pinefloor: ['#4e7d4a', '#477347'],
  sand: ['#e6cf9a', '#dec48d'],
  rock: ['#9a958c', '#8f8a81'],
  snow: ['#f2f5f7', '#e6edf2'],
  water: ['#3d8fd1', '#3790cc'],
  road: ['#c9a877', '#c2a06e'],
};

function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

export function worldToScreen(state, x, y) {
  return { x: x - state.camera.x + VIEW_W / 2, y: y - state.camera.y + VIEW_H / 2 };
}

function onScreen(sx, sy, pad = 140) {
  return sx > -pad && sx < VIEW_W + pad && sy > -pad && sy < VIEW_H + pad;
}

// ---------- terrain & water & roads ----------

function drawTerrain(ctx, state) {
  const left = state.camera.x - VIEW_W / 2;
  const top = state.camera.y - VIEW_H / 2;
  const x0 = Math.floor(left / TILE) * TILE;
  const y0 = Math.floor(top / TILE) * TILE;
  for (let wy = y0; wy < top + VIEW_H + TILE; wy += TILE) {
    for (let wx = x0; wx < left + VIEW_W + TILE; wx += TILE) {
      const biome = biomeAt(wx + TILE / 2, wy + TILE / 2);
      const colors = BIOME_COLORS[biome] || BIOME_COLORS.grass;
      const variant = hash2(wx / TILE, wy / TILE) > 0.5 ? 0 : 1;
      ctx.fillStyle = colors[variant];
      ctx.fillRect(wx - left - 1, wy - top - 1, TILE + 2, TILE + 2);
      // Sparse texture flecks so big fields do not look flat.
      const fleck = hash2(wx / TILE + 40, wy / TILE - 17);
      if (fleck > 0.72 && biome !== 'water' && biome !== 'road') {
        ctx.fillStyle = 'rgba(255,255,255,0.10)';
        ctx.fillRect(wx - left + 10 + fleck * 30, wy - top + 14 + fleck * 26, 9, 4);
      }
    }
  }
}

function strokePolyline(ctx, state, line, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  line.forEach(([x, y], i) => {
    const s = worldToScreen(state, x, y);
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  });
  ctx.stroke();
}

function drawWaterAndRoads(ctx, state) {
  // Mirror Lake.
  const lake = worldToScreen(state, LAKE.x, LAKE.y);
  ctx.fillStyle = PALETTE.water;
  ctx.beginPath();
  ctx.ellipse(lake.x, lake.y, LAKE.rx, LAKE.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.deepWater;
  ctx.beginPath();
  ctx.ellipse(lake.x, lake.y + 16, LAKE.rx * 0.78, LAKE.ry * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  // Sun glitter on the lake.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 7; i++) {
    const gx = lake.x - 260 + ((i * 137 + Math.floor(state.time * 22)) % 520);
    const gy = lake.y - 150 + i * 44;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + 34, gy);
    ctx.stroke();
  }

  // River.
  strokePolyline(ctx, state, RIVER, 84, '#cbb98d');
  strokePolyline(ctx, state, RIVER, 68, PALETTE.water);
  strokePolyline(ctx, state, RIVER, 34, PALETTE.deepWater);

  // Roads: dark edge, dirt body, pale centre dashes.
  for (const road of ROADS) strokePolyline(ctx, state, road, 62, '#a9835a');
  for (const road of ROADS) strokePolyline(ctx, state, road, 52, '#c9a877');
  ctx.setLineDash([16, 22]);
  for (const road of ROADS) strokePolyline(ctx, state, road, 5, 'rgba(255,246,224,0.55)');
  ctx.setLineDash([]);

  // Bridges.
  for (const b of BRIDGES) {
    const s = worldToScreen(state, b.x, b.y);
    if (!onScreen(s.x, s.y, 220)) continue;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(b.angle);
    ctx.fillStyle = '#8a6238';
    ctx.fillRect(-86, -34, 172, 68);
    ctx.fillStyle = '#a87c4a';
    for (let i = -4; i <= 4; i++) ctx.fillRect(i * 19 - 7, -34, 13, 68);
    ctx.fillStyle = '#6e4d2a';
    ctx.fillRect(-86, -40, 172, 8);
    ctx.fillRect(-86, 32, 172, 8);
    ctx.restore();
  }
}

// The quest route, dashed on the ground so you can follow it in-world.
function drawRouteLine(ctx, state) {
  if (!state.route || state.route.length < 2) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,228,94,0.9)';
  ctx.lineWidth = 6;
  ctx.setLineDash([18, 16]);
  ctx.lineDashOffset = -state.time * 46;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  state.route.forEach((p, i) => {
    const s = worldToScreen(state, p.x, p.y);
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  });
  ctx.stroke();
  ctx.restore();

  // Bouncing marker over the quest target.
  const q = currentQuest(state);
  if (q) {
    const s = worldToScreen(state, q.target.x, q.target.y);
    if (onScreen(s.x, s.y, 60)) {
      const bob = Math.sin(state.time * 3.4) * 7;
      ctx.fillStyle = PALETTE.gold;
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - 66 + bob);
      ctx.lineTo(s.x + 17, s.y - 96 + bob);
      ctx.lineTo(s.x - 17, s.y - 96 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.ink;
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', s.x, s.y - 76 + bob);
    }
  }
  // Personal waypoint pin (mouse click).
  if (state.waypoint) {
    const s = worldToScreen(state, state.waypoint.x, state.waypoint.y);
    if (onScreen(s.x, s.y, 60)) {
      ctx.fillStyle = '#ef476f';
      ctx.beginPath();
      ctx.arc(s.x, s.y - 26, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(s.x - 8, s.y - 18);
      ctx.lineTo(s.x + 8, s.y - 18);
      ctx.lineTo(s.x, s.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(s.x, s.y - 26, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// ---------- scenery sprites ----------

function shadow(ctx, x, y, rx, ry = rx * 0.32) {
  ctx.fillStyle = 'rgba(28,36,54,0.22)';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPine(ctx, x, y, s, tone) {
  shadow(ctx, x, y + 4, 26 * s);
  ctx.fillStyle = '#6e4d2a';
  ctx.fillRect(x - 4 * s, y - 18 * s, 8 * s, 22 * s);
  const greens = ['#2e5d3a', '#356b42', '#2a5434'];
  for (let i = 0; i < 3; i++) {
    const w = (44 - i * 10) * s;
    const baseY = y - 12 * s - i * 26 * s;
    ctx.fillStyle = greens[(i + Math.floor(tone * 3)) % 3];
    ctx.beginPath();
    ctx.moveTo(x - w / 2, baseY);
    ctx.lineTo(x + w / 2, baseY);
    ctx.lineTo(x, baseY - 44 * s);
    ctx.closePath();
    ctx.fill();
  }
}

function drawRoundTree(ctx, x, y, s, tone) {
  shadow(ctx, x, y + 4, 30 * s);
  ctx.fillStyle = '#7a5636';
  ctx.fillRect(x - 5 * s, y - 26 * s, 10 * s, 30 * s);
  const greens = tone > 0.82 ? ['#d98a3d', '#c9742f'] : ['#4e8c4a', '#5da354', '#478245'];
  const blobs = [[0, -58, 34], [-24, -40, 24], [24, -42, 25], [0, -34, 26]];
  blobs.forEach(([dx, dy, r], i) => {
    ctx.fillStyle = greens[i % greens.length];
    ctx.beginPath();
    ctx.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.arc(x - 12 * s, y - 66 * s, 13 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawProp(ctx, state, prop) {
  const s = worldToScreen(state, prop.x, prop.y);
  if (!onScreen(s.x, s.y)) return;
  const k = prop.s;
  switch (prop.kind) {
    case 'pine': drawPine(ctx, s.x, s.y, k, prop.tone); break;
    case 'tree': drawRoundTree(ctx, s.x, s.y, k, prop.tone); break;
    case 'rock': {
      shadow(ctx, s.x, s.y + 3, 22 * k);
      ctx.fillStyle = '#8f8a81';
      ctx.beginPath();
      ctx.moveTo(s.x - 22 * k, s.y + 4 * k);
      ctx.lineTo(s.x - 12 * k, s.y - 18 * k);
      ctx.lineTo(s.x + 6 * k, s.y - 24 * k);
      ctx.lineTo(s.x + 22 * k, s.y - 6 * k);
      ctx.lineTo(s.x + 16 * k, s.y + 5 * k);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#a8a29a';
      ctx.beginPath();
      ctx.moveTo(s.x - 12 * k, s.y - 18 * k);
      ctx.lineTo(s.x + 6 * k, s.y - 24 * k);
      ctx.lineTo(s.x + 4 * k, s.y - 6 * k);
      ctx.lineTo(s.x - 8 * k, s.y - 4 * k);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'flowers': {
      const cols = ['#ef476f', '#ffd166', '#ffffff', '#c77dff'];
      for (let i = 0; i < 5; i++) {
        const fx = s.x + Math.sin(prop.tone * 40 + i * 2.4) * 16 * k;
        const fy = s.y + Math.cos(prop.tone * 31 + i * 1.9) * 8 * k;
        ctx.fillStyle = cols[(i + Math.floor(prop.tone * 4)) % 4];
        ctx.beginPath();
        ctx.arc(fx, fy, 3.4 * k, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'tuft': {
      ctx.strokeStyle = 'rgba(46,93,58,0.75)';
      ctx.lineWidth = 2.4;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(s.x + i * 6 * k, s.y);
        ctx.lineTo(s.x + i * 9 * k, s.y - 13 * k);
        ctx.stroke();
      }
      break;
    }
    case 'lantern': {
      shadow(ctx, s.x, s.y + 2, 10);
      ctx.fillStyle = '#4a3a28';
      ctx.fillRect(s.x - 2.5, s.y - 52, 5, 54);
      ctx.fillRect(s.x - 13, s.y - 54, 26, 5);
      const glow = 0.55 + Math.sin(state.time * 2.6 + prop.tone * 9) * 0.14;
      const grad = ctx.createRadialGradient(s.x, s.y - 40, 2, s.x, s.y - 40, 42);
      grad.addColorStop(0, `rgba(255,196,86,${0.5 * glow + state.darkness * 0.4})`);
      grad.addColorStop(1, 'rgba(255,196,86,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(s.x, s.y - 40, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffb84d';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y - 40, 9, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8a5a1e';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      break;
    }
    default: break;
  }
}

function drawHouse(ctx, x, y, b) {
  const { w, h } = b;
  shadow(ctx, x, y + h * 0.34, w * 0.58, 16);
  ctx.fillStyle = b.wall;
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.strokeStyle = 'rgba(90,64,40,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - w / 2, y - h / 2, w, h);
  // Roof with ridge shading.
  ctx.fillStyle = b.roof;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 10, y - h / 2 + 6);
  ctx.lineTo(x, y - h / 2 - h * 0.52);
  ctx.lineTo(x + w / 2 + 10, y - h / 2 + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.moveTo(x, y - h / 2 - h * 0.52);
  ctx.lineTo(x + w / 2 + 10, y - h / 2 + 6);
  ctx.lineTo(x, y - h / 2 + 6);
  ctx.closePath();
  ctx.fill();
  // Door and glowing windows.
  ctx.fillStyle = '#6e4d2a';
  ctx.fillRect(x - 11, y + h / 2 - 36, 22, 36);
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(x - w / 2 + 12, y - 8, 16, 16);
  ctx.fillRect(x + w / 2 - 28, y - 8, 16, 16);
  ctx.strokeStyle = '#6e4d2a';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - w / 2 + 12, y - 8, 16, 16);
  ctx.strokeRect(x + w / 2 - 28, y - 8, 16, 16);
  // Chimney with a lazy smoke curl.
  ctx.fillStyle = '#9a958c';
  ctx.fillRect(x + w * 0.24, y - h / 2 - h * 0.4, 14, 26);
}

function drawBuilding(ctx, state, b) {
  const s = worldToScreen(state, b.x, b.y);
  if (!onScreen(s.x, s.y, 260)) return;
  switch (b.kind) {
    case 'house': drawHouse(ctx, s.x, s.y, b); break;
    case 'mill': {
      drawHouse(ctx, s.x, s.y, { ...b, roof: '#8c5a2b', wall: '#e9d8b4' });
      // Waterwheel.
      ctx.save();
      ctx.translate(s.x + b.w / 2 + 16, s.y + 18);
      ctx.rotate(state.time * 0.7);
      ctx.strokeStyle = '#6e4d2a';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 34, Math.sin(a) * 34);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case 'stall': {
      shadow(ctx, s.x, s.y + 34, 58, 15);
      ctx.fillStyle = '#a87c4a';
      ctx.fillRect(s.x - 48, s.y - 6, 96, 42);
      ctx.fillStyle = '#8a6238';
      ctx.fillRect(s.x - 48, s.y + 22, 96, 14);
      // Striped awning.
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 === 0 ? b.roof : '#fff6e0';
        ctx.beginPath();
        ctx.moveTo(s.x - 58 + i * 19.4, s.y - 8);
        ctx.lineTo(s.x - 48 + i * 19.4, s.y - 52);
        ctx.lineTo(s.x - 28.6 + i * 19.4, s.y - 52);
        ctx.lineTo(s.x - 38.6 + i * 19.4, s.y - 8);
        ctx.closePath();
        ctx.fill();
      }
      // Goods: fruit piles.
      const goods = ['#ef476f', '#ffd166', '#7bd88f', '#ff8a3d'];
      goods.forEach((c, i) => {
        ctx.fillStyle = c;
        for (let k = 0; k < 4; k++) {
          ctx.beginPath();
          ctx.arc(s.x - 34 + i * 22 + (k % 2) * 9, s.y + 8 - Math.floor(k / 2) * 8, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      break;
    }
    case 'boat': {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(b.angle || 0);
      ctx.fillStyle = '#7a5636';
      ctx.beginPath();
      ctx.moveTo(-46, 0);
      ctx.lineTo(-30, -15);
      ctx.lineTo(30, -15);
      ctx.lineTo(46, 0);
      ctx.lineTo(30, 15);
      ctx.lineTo(-30, 15);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#a87c4a';
      ctx.fillRect(-28, -9, 56, 18);
      ctx.fillStyle = '#fff6e0';
      ctx.beginPath();
      ctx.moveTo(2, -8);
      ctx.lineTo(2, -52);
      ctx.lineTo(30, -8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'windmill': {
      shadow(ctx, s.x, s.y + 66, 52, 16);
      ctx.fillStyle = '#e9d8b4';
      ctx.beginPath();
      ctx.moveTo(s.x - 42, s.y + 70);
      ctx.lineTo(s.x - 26, s.y - 58);
      ctx.lineTo(s.x + 26, s.y - 58);
      ctx.lineTo(s.x + 42, s.y + 70);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#8c5a2b';
      ctx.beginPath();
      ctx.moveTo(s.x - 34, s.y - 56);
      ctx.lineTo(s.x, s.y - 96);
      ctx.lineTo(s.x + 34, s.y - 56);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#6e4d2a';
      ctx.fillRect(s.x - 12, s.y + 30, 24, 40);
      // Sails turning in the hill wind.
      ctx.save();
      ctx.translate(s.x, s.y - 62);
      ctx.rotate(state.time * 0.55);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillStyle = 'rgba(255,246,224,0.95)';
        ctx.fillRect(4, -9, 78, 17);
        ctx.strokeStyle = '#8a6238';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(4, -9, 78, 17);
      }
      ctx.fillStyle = '#6e4d2a';
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'shrine': {
      shadow(ctx, s.x, s.y + 58, 84, 18);
      // Stone platform and pillars.
      ctx.fillStyle = '#b9b2a4';
      ctx.fillRect(s.x - 78, s.y + 34, 156, 26);
      ctx.fillStyle = '#cfc8b8';
      ctx.fillRect(s.x - 64, s.y + 16, 128, 20);
      for (const dx of [-56, 56]) {
        ctx.fillStyle = '#e4ddcc';
        ctx.fillRect(s.x + dx - 10, s.y - 62, 20, 80);
        ctx.fillStyle = '#b5523c';
        ctx.fillRect(s.x + dx - 14, s.y - 70, 28, 10);
      }
      // Curved roof.
      ctx.fillStyle = '#a03d55';
      ctx.beginPath();
      ctx.moveTo(s.x - 88, s.y - 62);
      ctx.quadraticCurveTo(s.x, s.y - 118, s.x + 88, s.y - 62);
      ctx.quadraticCurveTo(s.x, s.y - 84, s.x - 88, s.y - 62);
      ctx.closePath();
      ctx.fill();
      // The valley lantern itself.
      const lit = state.lanternLit;
      const pulse = 0.75 + Math.sin(state.time * 2.2) * 0.25;
      if (lit) {
        const grad = ctx.createRadialGradient(s.x, s.y - 8, 4, s.x, s.y - 8, 190);
        grad.addColorStop(0, `rgba(255,190,80,${0.55 * pulse})`);
        grad.addColorStop(1, 'rgba(255,190,80,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(s.x, s.y - 8, 190, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = lit ? '#ffb84d' : '#8f8a81';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y - 8, 26, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6e4d2a';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - 42);
      ctx.lineTo(s.x, s.y - 62);
      ctx.stroke();
      break;
    }
    case 'ruin-arch': {
      shadow(ctx, s.x, s.y + 44, b.w * 0.55, 15);
      ctx.fillStyle = '#b9b2a4';
      ctx.fillRect(s.x - b.w / 2, s.y - b.h / 2, 22, b.h);
      ctx.fillRect(s.x + b.w / 2 - 22, s.y - b.h / 2, 22, b.h);
      ctx.beginPath();
      ctx.arc(s.x, s.y - b.h / 2 + 8, b.w / 2, Math.PI, 0);
      ctx.lineTo(s.x + b.w / 2 - 22, s.y - b.h / 2 + 8);
      ctx.arc(s.x, s.y - b.h / 2 + 8, b.w / 2 - 22, 0, Math.PI, true);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(78,140,74,0.8)';
      ctx.beginPath();
      ctx.arc(s.x - b.w / 3, s.y - b.h / 2 - 6, 15, 0, Math.PI * 2);
      ctx.arc(s.x + b.w / 4, s.y - b.h / 2 - 14, 12, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'ruin-pillar': {
      shadow(ctx, s.x, s.y + b.h / 2, 22, 8);
      ctx.fillStyle = '#cfc8b8';
      ctx.fillRect(s.x - 15, s.y - b.h / 2, 30, b.h);
      ctx.fillStyle = '#b9b2a4';
      ctx.fillRect(s.x - 19, s.y - b.h / 2 - 8, 38, 12);
      ctx.strokeStyle = 'rgba(90,84,70,0.5)';
      ctx.lineWidth = 2;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(s.x - 15, s.y - b.h / 2 + (b.h / 4) * i);
        ctx.lineTo(s.x + 15, s.y - b.h / 2 + (b.h / 4) * i);
        ctx.stroke();
      }
      break;
    }
    case 'tent': {
      shadow(ctx, s.x, s.y + 34, 52, 14);
      ctx.fillStyle = b.roof;
      ctx.beginPath();
      ctx.moveTo(s.x - 50, s.y + 34);
      ctx.lineTo(s.x, s.y - 40);
      ctx.lineTo(s.x + 50, s.y + 34);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - 40);
      ctx.lineTo(s.x + 50, s.y + 34);
      ctx.lineTo(s.x, s.y + 34);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3a2c1c';
      ctx.beginPath();
      ctx.moveTo(s.x - 14, s.y + 34);
      ctx.lineTo(s.x, s.y - 6);
      ctx.lineTo(s.x + 14, s.y + 34);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'campfire': {
      const flicker = 1 + Math.sin(state.time * 11) * 0.12 + Math.sin(state.time * 23) * 0.07;
      const grad = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, 86);
      grad.addColorStop(0, 'rgba(255,160,60,0.5)');
      grad.addColorStop(1, 'rgba(255,160,60,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 86, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6e4d2a';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(s.x - 20, s.y + 10);
      ctx.lineTo(s.x + 20, s.y - 4);
      ctx.moveTo(s.x - 18, s.y - 6);
      ctx.lineTo(s.x + 18, s.y + 10);
      ctx.stroke();
      ctx.fillStyle = '#ff8a3d';
      ctx.beginPath();
      ctx.moveTo(s.x - 13, s.y + 6);
      ctx.quadraticCurveTo(s.x, s.y - 40 * flicker, s.x + 13, s.y + 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(s.x - 7, s.y + 6);
      ctx.quadraticCurveTo(s.x, s.y - 24 * flicker, s.x + 7, s.y + 6);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'peak-flag': {
      ctx.fillStyle = '#5a4a38';
      ctx.fillRect(s.x - 3, s.y - 84, 6, 92);
      ctx.fillStyle = '#ef476f';
      ctx.beginPath();
      ctx.moveTo(s.x + 3, s.y - 84);
      ctx.lineTo(s.x + 44 + Math.sin(state.time * 5) * 4, s.y - 72);
      ctx.lineTo(s.x + 3, s.y - 58);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'signpost': {
      ctx.fillStyle = '#6e4d2a';
      ctx.fillRect(s.x - 3, s.y - 56, 6, 60);
      ctx.fillStyle = '#a87c4a';
      ctx.fillRect(s.x - 4, s.y - 58, 52, 15);
      ctx.fillRect(s.x - 46, s.y - 40, 48, 15);
      ctx.fillStyle = '#fff6e0';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('MARKET →', s.x + 2, s.y - 47);
      ctx.fillText('← TOWN', s.x - 42, s.y - 29);
      break;
    }
    default: break;
  }
}

// ---------- people & cart ----------

export function drawPerson(ctx, x, y, opts) {
  const { dir = 1, phase = 0, moving = false, coat = '#3f7fbf', skin = '#f2c49b', hat = null, scale = 1 } = opts;
  const bob = moving ? Math.abs(Math.sin(phase)) * 3.4 : Math.sin(phase * 0.4) * 0.8;
  const legSwing = moving ? Math.sin(phase) * 9 : 0;
  shadow(ctx, x, y + 3, 17 * scale, 6 * scale);
  ctx.save();
  ctx.translate(x, y - bob * scale);
  ctx.scale(dir * scale, scale);
  // Legs and boots.
  ctx.strokeStyle = '#3a4058';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(legSwing, 0);
  ctx.moveTo(0, -16);
  ctx.lineTo(-legSwing, 0);
  ctx.stroke();
  // Coat body with a belt.
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-11, -14);
  ctx.lineTo(-9, -42);
  ctx.quadraticCurveTo(0, -48, 9, -42);
  ctx.lineTo(11, -14);
  ctx.quadraticCurveTo(0, -9, -11, -14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(-10, -24, 20, 5);
  // Arm swinging opposite the legs.
  ctx.strokeStyle = coat;
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(4, -40);
  ctx.lineTo(4 - legSwing * 0.8, -22);
  ctx.stroke();
  // Head, hair, face.
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(1, -54, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a3220';
  ctx.beginPath();
  ctx.arc(-1, -58, 10, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();
  ctx.fillRect(-11, -58, 5, 16);
  ctx.fillStyle = '#1c2436';
  ctx.beginPath();
  ctx.arc(6.5, -53, 1.7, 0, Math.PI * 2);
  ctx.fill();
  if (hat === 'cap') {
    ctx.fillStyle = '#c94f6d';
    ctx.beginPath();
    ctx.arc(0, -60, 11, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(4, -62, 14, 4);
  } else if (hat === 'scarf') {
    ctx.fillStyle = '#f2c14e';
    ctx.fillRect(-9, -46, 19, 7);
    ctx.fillRect(-13, -44, 6, 16);
  }
  ctx.restore();
}

function drawCart(ctx, state) {
  const cart = state.cart;
  const s = worldToScreen(state, cart.x, cart.y);
  if (!onScreen(s.x, s.y, 200)) return;
  shadow(ctx, s.x, s.y + 16, 58, 17);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(cart.angle);
  // Dust puffs when rolling fast.
  if (Math.abs(cart.speed) > 240) {
    ctx.fillStyle = 'rgba(220,200,160,0.45)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(-56 - i * 22, (i % 2 ? 12 : -12), 9 + i * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Bed and rails.
  ctx.fillStyle = '#8a6238';
  ctx.fillRect(-46, -27, 92, 54);
  ctx.fillStyle = '#a87c4a';
  ctx.fillRect(-42, -23, 84, 46);
  ctx.strokeStyle = '#6e4d2a';
  ctx.lineWidth = 3;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(-42, i * 15);
    ctx.lineTo(42, i * 15);
    ctx.stroke();
  }
  // Cargo: crates, sacks and the spare lantern.
  ctx.fillStyle = '#c96f3b';
  ctx.fillRect(-38, -20, 26, 24);
  ctx.strokeStyle = '#8a4a24';
  ctx.strokeRect(-38, -20, 26, 24);
  ctx.fillStyle = '#e6cf9a';
  ctx.beginPath();
  ctx.ellipse(-24, 14, 14, 10, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffb84d';
  ctx.beginPath();
  ctx.ellipse(30, -14, 7, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Driver bench.
  ctx.fillStyle = '#6e4d2a';
  ctx.fillRect(24, -24, 18, 48);
  // Wheels seen from above: dark tyres along the sides, pale hubs, and
  // spoke ticks that march along as the cart rolls.
  for (const wy of [-31, 31]) {
    ctx.fillStyle = '#4a3a28';
    ctx.beginPath();
    ctx.roundRect(-26, wy - 7, 40, 14, 7);
    ctx.fill();
    ctx.fillStyle = '#c9a877';
    for (let i = 0; i < 3; i++) {
      const tickX = -20 + ((i * 14 + (cart.wheelPhase * 8) % 14) % 42);
      ctx.fillRect(tickX, wy - 7, 4, 14);
    }
    ctx.fillStyle = '#8a6238';
    ctx.beginPath();
    ctx.arc(-6, wy, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Shafts where a pony would be (Maren's pony is on holiday; the cart is
  // enchanted just enough — it is that kind of valley).
  ctx.strokeStyle = '#6e4d2a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(46, -16);
  ctx.lineTo(84, -8);
  ctx.moveTo(46, 16);
  ctx.lineTo(84, 8);
  ctx.stroke();
  ctx.restore();

  // Wren at the reins.
  if (state.player.inCart) {
    const seat = worldToScreen(
      state,
      cart.x + Math.cos(cart.angle) * 30,
      cart.y + Math.sin(cart.angle) * 30,
    );
    drawPerson(ctx, seat.x, seat.y + 8, {
      dir: Math.cos(cart.angle) >= 0 ? 1 : -1,
      phase: state.time * 2,
      moving: false,
      coat: '#c94f6d',
      hat: 'scarf',
      scale: 0.96,
    });
  }
}

function drawCollectibles(ctx, state) {
  for (const mote of state.world.motes) {
    if (mote.taken) continue;
    const s = worldToScreen(state, mote.x, mote.y);
    if (!onScreen(s.x, s.y, 80)) continue;
    const hover = Math.sin(state.time * 2.4 + mote.phase) * 6;
    const grad = ctx.createRadialGradient(s.x, s.y - 22 + hover, 2, s.x, s.y - 22 + hover, 40);
    grad.addColorStop(0, 'rgba(255,150,60,0.75)');
    grad.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(s.x, s.y - 22 + hover, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffcf7d';
    ctx.beginPath();
    ctx.arc(s.x, s.y - 22 + hover, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath();
    ctx.arc(s.x - 2.5, s.y - 25 + hover, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const apple of state.world.apples) {
    if (apple.taken) continue;
    const s = worldToScreen(state, apple.x, apple.y);
    if (!onScreen(s.x, s.y, 60)) continue;
    ctx.fillStyle = '#d93b3b';
    ctx.beginPath();
    ctx.arc(s.x, s.y - 6, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4e8c4a';
    ctx.beginPath();
    ctx.ellipse(s.x + 4, s.y - 14, 5, 2.6, -0.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLandmarkLabels(ctx, state) {
  ctx.textAlign = 'center';
  for (const lm of LANDMARKS) {
    const s = worldToScreen(state, lm.x, lm.y);
    if (!onScreen(s.x, s.y, 60)) continue;
    const d = Math.hypot(state.player.x - lm.x, state.player.y - lm.y);
    if (d > 780) continue;
    const alpha = clamp(1.25 - d / 780, 0, 1);
    ctx.font = 'bold 21px system-ui, sans-serif';
    const w = ctx.measureText(lm.name).width + 26;
    ctx.fillStyle = `rgba(24,30,48,${0.72 * alpha})`;
    ctx.beginPath();
    ctx.roundRect(s.x - w / 2, s.y - 128, w, 32, 9);
    ctx.fill();
    ctx.fillStyle = `rgba(255,246,224,${alpha})`;
    ctx.fillText(lm.name, s.x, s.y - 105);
  }
}

// ---------- weather & light ----------

function drawWeatherAndLight(ctx, state) {
  // Day cycle: darkness peaks at midnight; dawn/dusk tint warm.
  if (state.darkness > 0.02) {
    ctx.fillStyle = `rgba(16,22,52,${state.darkness * 0.52})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Wren's lantern pool of light.
    const p = worldToScreen(state, state.player.x, state.player.y);
    const radius = state.inventory.lantern ? 300 : 185;
    const grad = ctx.createRadialGradient(p.x, p.y - 30, 10, p.x, p.y - 30, radius);
    grad.addColorStop(0, `rgba(255,205,110,${0.34 * state.darkness})`);
    grad.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 30, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  if (state.duskGlow > 0.02) {
    ctx.fillStyle = `rgba(255,140,66,${state.duskGlow * 0.13})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (state.raining) {
    ctx.strokeStyle = 'rgba(190,220,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const rx = ((i * 173 + state.time * 620) % (VIEW_W + 120)) - 60;
      const ry = ((i * 271 + state.time * 940) % (VIEW_H + 80)) - 40;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 7, ry + 20);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(70,90,130,0.16)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

// ---------- the whole frame ----------

export function drawWorld(ctx, state) {
  drawTerrain(ctx, state);
  drawWaterAndRoads(ctx, state);
  drawRouteLine(ctx, state);

  // Y-sorted draw list so people walk behind roofs and in front of trunks.
  const items = [];
  for (const prop of state.world.props) items.push({ y: prop.y, draw: () => drawProp(ctx, state, prop) });
  for (const b of state.world.buildings) items.push({ y: b.y + (b.h || 0) * 0.3, draw: () => drawBuilding(ctx, state, b) });
  for (const npc of state.world.npcs) {
    items.push({
      y: npc.y,
      draw: () => {
        const s = worldToScreen(state, npc.x, npc.y);
        if (!onScreen(s.x, s.y)) return;
        drawPerson(ctx, s.x, s.y, {
          dir: npc.dir,
          phase: npc.walkPhase,
          moving: Math.hypot(npc.tx - npc.x, npc.ty - npc.y) > 8,
          coat: npc.color,
          hat: npc.name === 'Pella' ? 'cap' : null,
        });
        // Name tag when close.
        if (Math.hypot(state.player.x - npc.x, state.player.y - npc.y) < 300) {
          ctx.font = 'bold 14.5px system-ui, sans-serif';
          ctx.textAlign = 'center';
          const w = ctx.measureText(npc.name).width + 16;
          ctx.fillStyle = 'rgba(24,30,48,0.68)';
          ctx.beginPath();
          ctx.roundRect(s.x - w / 2, s.y - 96, w, 23, 7);
          ctx.fill();
          ctx.fillStyle = '#fff6e0';
          ctx.fillText(npc.name, s.x, s.y - 79.5);
        }
      },
    });
  }
  items.push({ y: state.cart.y, draw: () => drawCart(ctx, state) });
  if (!state.player.inCart) {
    items.push({
      y: state.player.y,
      draw: () => {
        const s = worldToScreen(state, state.player.x, state.player.y);
        drawPerson(ctx, s.x, s.y, {
          dir: state.player.dir,
          phase: state.player.walkPhase,
          moving: state.player.moving,
          coat: '#c94f6d',
          hat: 'scarf',
          scale: 1.06,
        });
        // Satchel glow grows with the motes inside.
        if (state.motesHeld > 0) {
          const grad = ctx.createRadialGradient(s.x - 14, s.y - 26, 1, s.x - 14, s.y - 26, 26);
          grad.addColorStop(0, 'rgba(255,170,70,0.8)');
          grad.addColorStop(1, 'rgba(255,170,70,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(s.x - 14, s.y - 26, 26, 0, Math.PI * 2);
          ctx.fill();
        }
      },
    });
  }
  items.sort((a, b) => a.y - b.y);
  for (const item of items) item.draw();

  drawCollectibles(ctx, state);
  drawLandmarkLabels(ctx, state);
  drawWeatherAndLight(ctx, state);
}

export { WORLD_W, WORLD_H };
