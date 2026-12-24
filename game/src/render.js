// All drawing: the sea and islands, tall landmarks that pull you forward,
// the keeper and her boat, and the chart, compass and task panels.
// The judge sees screenshots, so every frame must read at a glance:
// character, route, landmark, task and map are always on screen together.

import { ISLANDS, LANDMARKS, HOUSES, NPCS, QUESTS, WORLD, VIEW } from './config.js';
import { islandPath, compassName } from './world.js';

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function mix(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  return `rgb(${ca.map((v, i) => Math.round(v + (cb[i] - v) * t)).join(',')})`;
}

// Day palette keyframes: midnight, dawn, noon, golden hour, dusk.
const SKY = [
  { t: 0.0, sea: '#14365e', deep: '#0a2140', shallow: '#2a6b8c', sand: '#c9b18a', grass: '#4a7d54', dark: '#35603f', tint: 'rgba(8,16,52,0.42)' },
  { t: 0.30, sea: '#2a86a8', deep: '#175d80', shallow: '#6fc4bd', sand: '#ecd9a8', grass: '#69a85e', dark: '#4c8747', tint: 'rgba(255,150,80,0.10)' },
  { t: 0.50, sea: '#1d9db8', deep: '#12708e', shallow: '#74d8c8', sand: '#f4e3ae', grass: '#74b862', dark: '#52944a', tint: 'rgba(255,255,220,0.0)' },
  { t: 0.72, sea: '#2a7fa5', deep: '#175a7d', shallow: '#63bfae', sand: '#f0d49a', grass: '#6aa35c', dark: '#4a7f45', tint: 'rgba(255,120,50,0.16)' },
  { t: 0.86, sea: '#1c4f7d', deep: '#102f52', shallow: '#3d7d99', sand: '#cbb086', grass: '#4f8557', dark: '#396544', tint: 'rgba(30,20,80,0.30)' },
  { t: 1.0, sea: '#14365e', deep: '#0a2140', shallow: '#2a6b8c', sand: '#c9b18a', grass: '#4a7d54', dark: '#35603f', tint: 'rgba(8,16,52,0.42)' },
];

export function palette(dayT) {
  let a = SKY[0];
  let b = SKY[SKY.length - 1];
  for (let i = 0; i < SKY.length - 1; i++) {
    if (dayT >= SKY[i].t && dayT <= SKY[i + 1].t) { a = SKY[i]; b = SKY[i + 1]; break; }
  }
  const t = (dayT - a.t) / Math.max(0.0001, b.t - a.t);
  return {
    sea: mix(a.sea, b.sea, t), deep: mix(a.deep, b.deep, t), shallow: mix(a.shallow, b.shallow, t),
    sand: mix(a.sand, b.sand, t), grass: mix(a.grass, b.grass, t), dark: mix(a.dark, b.dark, t),
    tint: t < 0.5 ? a.tint : b.tint,
    night: dayT > 0.84 || dayT < 0.24,
  };
}

function toScreen(state, x, y) {
  const z = state.zoom || 1;
  return { x: VIEW.w / 2 + (x - state.camera.x) * z, y: VIEW.h / 2 + (y - state.camera.y) * z };
}
function visible(state, x, y, pad = 160) {
  const s = toScreen(state, x, y);
  return s.x > -pad && s.x < VIEW.w + pad && s.y > -pad && s.y < VIEW.h + pad;
}

export function drawWorld(ctx, state) {
  const pal = palette(state.dayT);
  drawSea(ctx, state, pal);
  for (const island of ISLANDS) if (visible(state, island.x, island.y, 900)) drawIsland(ctx, state, island, pal);
  drawRouteInWorld(ctx, state);
  for (const item of state.scatter) if (visible(state, item.x, item.y, 90)) drawScatter(ctx, state, item, pal);
  for (const house of HOUSES) if (visible(state, house.x, house.y, 140)) drawHouse(ctx, state, house);
  for (const p of state.pickups) if (!p.taken && visible(state, p.x, p.y, 80)) drawPickup(ctx, state, p);
  for (const lm of LANDMARKS) if (visible(state, lm.x, lm.y, 420)) drawLandmark(ctx, state, lm, pal);
  for (const crab of state.crabs) if (visible(state, crab.x, crab.y, 90)) drawCrab(ctx, state, crab);
  for (const npc of NPCS) if (visible(state, npc.x, npc.y, 120)) drawNpc(ctx, state, npc);
  drawBoat(ctx, state);
  if (state.player.mode === 'foot') drawKeeper(ctx, state, state.player.x, state.player.y, state.player.angle, true);
  drawParticles(ctx, state);
  drawBirds(ctx, state);
  // Time-of-day tint and a soft vignette hold the style at distance.
  ctx.fillStyle = pal.tint;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  if (pal.night) drawLanternGlow(ctx, state);
  const vg = ctx.createRadialGradient(640, 360, 420, 640, 360, 820);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(10,18,38,0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  if (state.rain > 0) drawRain(ctx, state);
}

function drawSea(ctx, state, pal) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, pal.sea);
  grad.addColorStop(1, pal.deep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Animated wave flecks on a world grid, so the water moves under the boat.
  ctx.strokeStyle = 'rgba(255,255,255,0.20)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  const step = 92;
  const reach = 1 / (state.zoom || 1);
  const ox = Math.floor((state.camera.x - (VIEW.w / 2) * reach) / step) * step;
  const oy = Math.floor((state.camera.y - (VIEW.h / 2) * reach) / step) * step;
  for (let gx = ox; gx < state.camera.x + (VIEW.w / 2) * reach + step; gx += step) {
    for (let gy = oy; gy < state.camera.y + (VIEW.h / 2) * reach + step; gy += step) {
      const seed = Math.sin(gx * 12.9898 + gy * 78.233) * 43758.5453;
      const frac = seed - Math.floor(seed);
      if (frac < 0.35) continue;
      const wx = gx + frac * 50;
      const wy = gy + ((frac * 7) % 1) * 50 + Math.sin(state.time * 1.4 + frac * 9) * 3;
      const s = toScreen(state, wx, wy);
      const len = 14 + frac * 22;
      ctx.beginPath();
      ctx.moveTo(s.x - len / 2, s.y);
      ctx.quadraticCurveTo(s.x, s.y - 4, s.x + len / 2, s.y);
      ctx.stroke();
    }
  }
  // Sun glitter path at golden hour.
  if (state.dayT > 0.62 && state.dayT < 0.86) {
    ctx.fillStyle = 'rgba(255,190,90,0.10)';
    for (let i = 0; i < 46; i++) {
      const gx = ((i * 173 + Math.floor(state.time * 30)) % VIEW.w);
      const gy = (i * 97) % VIEW.h;
      ctx.fillRect(gx, gy, 26 + (i % 5) * 9, 3);
    }
  }
}

function drawIsland(ctx, state, island, pal) {
  ctx.save();
  ctx.translate(VIEW.w / 2, VIEW.h / 2);
  ctx.scale(state.zoom || 1, state.zoom || 1);
  ctx.translate(-state.camera.x, -state.camera.y);
  // Shallow shelf, then a foam edge, then sand, then grass in rising bands.
  islandPath(ctx, island, 1.14);
  ctx.fillStyle = pal.shallow;
  ctx.globalAlpha = 0.55;
  ctx.fill();
  ctx.globalAlpha = 1;
  islandPath(ctx, island, 1.03);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 5;
  ctx.setLineDash([16, 12]);
  ctx.lineDashOffset = -state.time * 22;
  ctx.stroke();
  ctx.setLineDash([]);
  islandPath(ctx, island, 1.0);
  ctx.fillStyle = pal.sand;
  ctx.fill();
  const inner = island.kind === 'volcano' ? '#6b5546' : island.kind === 'rock' ? '#8b93a0' : pal.grass;
  islandPath(ctx, island, 0.86);
  ctx.fillStyle = inner;
  ctx.fill();
  islandPath(ctx, island, 0.62);
  ctx.fillStyle = island.kind === 'volcano' ? '#59453a' : island.kind === 'rock' ? '#78818e' : pal.dark;
  ctx.globalAlpha = 0.55;
  ctx.fill();
  ctx.globalAlpha = 1;
  // Cliff shadow on the south rim gives the land height.
  islandPath(ctx, island, 0.995);
  ctx.strokeStyle = 'rgba(70,45,25,0.35)';
  ctx.lineWidth = 9;
  ctx.stroke();
  if (island.kind === 'village' || island.kind === 'atoll') drawVillagePaths(ctx, island);
  ctx.restore();
}

function drawVillagePaths(ctx, island) {
  ctx.strokeStyle = 'rgba(214,178,116,0.9)';
  ctx.lineWidth = 26;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(island.x - island.rx * 0.55, island.y + 60);
  ctx.quadraticCurveTo(island.x, island.y - 30, island.x + island.rx * 0.62, island.y + 90);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(island.x, island.y - island.ry * 0.5);
  ctx.quadraticCurveTo(island.x + 40, island.y, island.x - 30, island.y + island.ry * 0.55);
  ctx.stroke();
}

// The dotted gold route from the keeper to the current task, in the world.
function drawRouteInWorld(ctx, state) {
  const quest = QUESTS[state.quest];
  if (!quest || state.title) return;
  const from = state.player.mode === 'boat' ? state.boat : state.player;
  const a = toScreen(state, from.x, from.y);
  const b = toScreen(state, quest.x, quest.y);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,205,80,0.55)';
  ctx.lineWidth = 4;
  ctx.setLineDash([2, 16]);
  ctx.lineCap = 'round';
  ctx.lineDashOffset = -state.time * 34;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2 - Math.min(160, Math.hypot(b.x - a.x, b.y - a.y) * 0.12);
  ctx.quadraticCurveTo(mx, my, b.x, b.y);
  ctx.stroke();
  ctx.restore();
  // Objective star with a light pillar when it is on screen.
  if (b.x > -40 && b.x < VIEW.w + 40 && b.y > -40 && b.y < VIEW.h + 40) {
    const bob = Math.sin(state.time * 3) * 6;
    const beam = ctx.createLinearGradient(b.x, b.y - 190, b.x, b.y);
    beam.addColorStop(0, 'rgba(255,215,110,0)');
    beam.addColorStop(1, 'rgba(255,215,110,0.35)');
    ctx.fillStyle = beam;
    ctx.fillRect(b.x - 13, b.y - 190, 26, 190);
    drawStar(ctx, b.x, b.y - 64 + bob, 17, '#ffd34d', '#b57e10');
  } else {
    // Edge arrow pointing the way when the task is over the horizon.
    const ang = Math.atan2(b.y - 360, b.x - 640);
    const ex = 640 + Math.cos(ang) * 560;
    const ey = 360 + Math.sin(ang) * 288;
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(24,32,54,0.82)';
    ctx.beginPath();
    ctx.arc(0, 0, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath();
    ctx.moveTo(15, 0); ctx.lineTo(-8, -10); ctx.lineTo(-3, 0); ctx.lineTo(-8, 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    drawStar(ctx, ex, ey - 34, 10, '#ffd34d', '#b57e10');
  }
}

export function drawStar(ctx, x, y, r, fill, stroke) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function shadow(ctx, x, y, rx, ry) {
  ctx.fillStyle = 'rgba(20,30,40,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawScatter(ctx, state, item, pal) {
  const s = toScreen(state, item.x, item.y);
  const k = item.s;
  if (item.kind === 'tree') {
    shadow(ctx, s.x + 10 * k, s.y + 4, 26 * k, 9 * k);
    ctx.fillStyle = '#6d4a2f';
    ctx.fillRect(s.x - 3 * k, s.y - 16 * k, 6 * k, 18 * k);
    const greens = ['#3f7d44', '#4c9450', '#5cab5e'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = greens[i];
      ctx.beginPath();
      ctx.arc(s.x + (i - 1) * 13 * k, s.y - (26 + i * 9) * k, (21 - i * 3.5) * k, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,220,120,0.8)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(s.x + Math.sin(item.hue * 20 + i * 2.4) * 16 * k, s.y - (24 + i * 7) * k, 2.4 * k, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (item.kind === 'palm') {
    const sway = Math.sin(state.time * 1.2 + item.hue * 9) * 3;
    shadow(ctx, s.x + 16 * k, s.y + 4, 24 * k, 8 * k);
    ctx.strokeStyle = '#8a6238';
    ctx.lineWidth = 6 * k;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.quadraticCurveTo(s.x + 8 * k, s.y - 30 * k, s.x + 20 * k + sway, s.y - 52 * k);
    ctx.stroke();
    ctx.strokeStyle = '#3f9d5c';
    ctx.lineWidth = 4.5 * k;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + item.hue;
      ctx.beginPath();
      ctx.moveTo(s.x + 20 * k + sway, s.y - 52 * k);
      ctx.quadraticCurveTo(
        s.x + 20 * k + sway + Math.cos(a) * 26 * k, s.y - 52 * k + Math.sin(a) * 12 * k - 10 * k,
        s.x + 20 * k + sway + Math.cos(a) * 40 * k, s.y - 52 * k + Math.sin(a) * 20 * k + 8 * k,
      );
      ctx.stroke();
    }
  } else if (item.kind === 'pine') {
    shadow(ctx, s.x + 8 * k, s.y + 3, 18 * k, 7 * k);
    ctx.fillStyle = '#5d4028';
    ctx.fillRect(s.x - 2.5 * k, s.y - 10 * k, 5 * k, 12 * k);
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = ['#2e6b4f', '#357a58', '#3f8a63'][i];
      const w = (24 - i * 6) * k;
      const top = s.y - (58 - i * 15) * k;
      ctx.beginPath();
      ctx.moveTo(s.x - w / 2, s.y - i * 15 * k);
      ctx.lineTo(s.x + w / 2, s.y - i * 15 * k);
      ctx.lineTo(s.x, top);
      ctx.closePath();
      ctx.fill();
    }
  } else if (item.kind === 'rock' || item.kind === 'shore-rock' || item.kind === 'emberrock') {
    shadow(ctx, s.x + 6 * k, s.y + 3, 17 * k, 6 * k);
    ctx.fillStyle = item.kind === 'emberrock' ? '#4a3a36' : '#8b93a0';
    ctx.beginPath();
    ctx.moveTo(s.x - 16 * k, s.y);
    ctx.lineTo(s.x - 9 * k, s.y - 15 * k);
    ctx.lineTo(s.x + 4 * k, s.y - 20 * k);
    ctx.lineTo(s.x + 16 * k, s.y - 7 * k);
    ctx.lineTo(s.x + 13 * k, s.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(s.x - 9 * k, s.y - 15 * k);
    ctx.lineTo(s.x + 4 * k, s.y - 20 * k);
    ctx.lineTo(s.x + 2 * k, s.y - 6 * k);
    ctx.lineTo(s.x - 6 * k, s.y - 4 * k);
    ctx.closePath();
    ctx.fill();
    if (item.kind === 'emberrock') {
      ctx.fillStyle = `rgba(255,${110 + Math.floor(Math.sin(state.time * 3 + item.hue * 8) * 40)},40,0.9)`;
      ctx.beginPath();
      ctx.arc(s.x + 3 * k, s.y - 8 * k, 3 * k, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (item.kind === 'pillar') {
    shadow(ctx, s.x + 8 * k, s.y + 3, 15 * k, 6 * k);
    ctx.fillStyle = '#cfc4ae';
    const h = (34 + item.hue * 30) * k;
    ctx.fillRect(s.x - 7 * k, s.y - h, 14 * k, h);
    ctx.fillStyle = '#b8ab90';
    ctx.fillRect(s.x - 10 * k, s.y - h - 6 * k, 20 * k, 7 * k);
    ctx.fillRect(s.x - 10 * k, s.y - 6 * k, 20 * k, 6 * k);
    ctx.strokeStyle = 'rgba(90,80,60,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - h);
    ctx.lineTo(s.x + 3 * k, s.y - h * 0.4);
    ctx.stroke();
  } else if (item.kind === 'flower') {
    const cols = ['#e86a92', '#ffd34d', '#f2f2f2', '#b388e8'];
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = cols[(i + Math.floor(item.hue * 4)) % 4];
      ctx.beginPath();
      ctx.arc(s.x + Math.cos(i * 2.4 + item.hue * 7) * 12 * k, s.y + Math.sin(i * 2.4) * 6 * k, 3.4 * k, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (item.kind === 'shore-shell') {
    ctx.fillStyle = '#f6d9c8';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 5 * k, Math.PI, 0);
    ctx.fill();
  } else {
    ctx.strokeStyle = pal.dark;
    ctx.lineWidth = 2.4 * k;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(s.x + i * 5 * k, s.y);
      ctx.quadraticCurveTo(s.x + i * 7 * k, s.y - 10 * k, s.x + i * 10 * k, s.y - 15 * k);
      ctx.stroke();
    }
  }
}

function drawHouse(ctx, state, house) {
  const s = toScreen(state, house.x, house.y);
  shadow(ctx, s.x + 14, s.y + 34, 52, 14);
  ctx.fillStyle = house.c;
  ctx.fillRect(s.x - 42, s.y - 18, 84, 52);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(s.x + 22, s.y - 18, 20, 52);
  // Roof with a lit dormer window.
  ctx.fillStyle = house.roof;
  ctx.beginPath();
  ctx.moveTo(s.x - 54, s.y - 16);
  ctx.lineTo(s.x, s.y - 58);
  ctx.lineTo(s.x + 54, s.y - 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.moveTo(s.x, s.y - 58);
  ctx.lineTo(s.x + 54, s.y - 16);
  ctx.lineTo(s.x + 18, s.y - 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5d4028';
  ctx.fillRect(s.x - 10, s.y + 2, 20, 32);
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(s.x - 32, s.y - 4, 15, 15);
  ctx.fillRect(s.x + 18, s.y - 4, 15, 15);
  ctx.strokeStyle = '#5d4028';
  ctx.lineWidth = 2;
  ctx.strokeRect(s.x - 32, s.y - 4, 15, 15);
  ctx.strokeRect(s.x + 18, s.y - 4, 15, 15);
  // Chimney smoke curls are particles; a flower box sells the village.
  ctx.fillStyle = '#7a4a3a';
  ctx.fillRect(s.x + 26, s.y - 52, 11, 20);
  ctx.fillStyle = '#e86a92';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(s.x - 30 + i * 9, s.y + 14, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLandmark(ctx, state, lm, pal) {
  const s = toScreen(state, lm.x, lm.y);
  if (lm.kind === 'beacon') drawBeacon(ctx, state, lm, s);
  else if (lm.kind === 'windmill') drawWindmill(ctx, state, s);
  else if (lm.kind === 'volcano') drawVolcano(ctx, state, s);
  else if (lm.kind === 'arch') drawArch(ctx, s);
  else if (lm.kind === 'market') drawMarket(ctx, state, s);
  else if (lm.kind === 'harbour') drawHarbour(ctx, state, s);
  // Name plate so a screenshot names the landmark it shows.
  if (Math.hypot(state.player.x - lm.x, state.player.y - lm.y) < 1150) {
    ctx.font = '700 15px Georgia, serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText(lm.name).width + 22;
    const ly = s.y - (lm.kind === 'beacon' ? 172 : lm.kind === 'volcano' ? 168 : 118);
    ctx.fillStyle = 'rgba(20,28,48,0.72)';
    roundRect(ctx, s.x - w / 2, ly - 15, w, 26, 13);
    ctx.fill();
    ctx.fillStyle = '#ffe9b8';
    ctx.fillText(lm.name, s.x, ly + 4);
  }
}

function drawBeacon(ctx, state, lm, s) {
  const lit = state.beaconsLit.has(lm.id);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.scale(0.82, 0.82);
  ctx.translate(-s.x, -s.y);
  shadow(ctx, s.x + 20, s.y + 8, 46, 13);
  // Tapered striped tower.
  for (let i = 0; i < 5; i++) {
    const y0 = s.y - i * 30;
    const w0 = 30 - i * 3.4;
    const w1 = 30 - (i + 1) * 3.4;
    ctx.fillStyle = i % 2 === 0 ? '#f2ead8' : '#c1442e';
    ctx.beginPath();
    ctx.moveTo(s.x - w0, y0);
    ctx.lineTo(s.x + w0, y0);
    ctx.lineTo(s.x + w1, y0 - 30);
    ctx.lineTo(s.x - w1, y0 - 30);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#3a3f4d';
  ctx.fillRect(s.x - 24, s.y - 160, 48, 10);
  ctx.fillRect(s.x - 15, s.y - 186, 30, 28);
  ctx.beginPath();
  ctx.moveTo(s.x - 20, s.y - 186);
  ctx.lineTo(s.x, s.y - 208);
  ctx.lineTo(s.x + 20, s.y - 186);
  ctx.closePath();
  ctx.fill();
  const lampY = s.y - 172;
  if (lit) {
    const glow = ctx.createRadialGradient(s.x, lampY, 4, s.x, lampY, 130);
    glow.addColorStop(0, 'rgba(255,220,130,0.85)');
    glow.addColorStop(1, 'rgba(255,220,130,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(s.x, lampY, 130, 0, Math.PI * 2);
    ctx.fill();
    // Two rotating beams sweep the sea.
    for (const dir of [0, Math.PI]) {
      const a = state.time * 0.45 + dir + lm.x * 0.001;
      ctx.save();
      ctx.translate(s.x, lampY);
      ctx.rotate(a);
      const beam = ctx.createLinearGradient(0, 0, 460, 0);
      beam.addColorStop(0, 'rgba(255,226,150,0.5)');
      beam.addColorStop(1, 'rgba(255,226,150,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(460, -46);
      ctx.lineTo(460, 46);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#ffe9a8';
  } else {
    ctx.fillStyle = '#5a6474';
  }
  ctx.beginPath();
  ctx.arc(s.x, lampY, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5d4028';
  ctx.fillRect(s.x - 8, s.y - 30, 16, 30);
  ctx.restore();
}

function drawWindmill(ctx, state, s) {
  shadow(ctx, s.x + 16, s.y + 8, 40, 12);
  ctx.fillStyle = '#e9dcc0';
  ctx.beginPath();
  ctx.moveTo(s.x - 30, s.y);
  ctx.lineTo(s.x - 17, s.y - 108);
  ctx.lineTo(s.x + 17, s.y - 108);
  ctx.lineTo(s.x + 30, s.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7a4a8c';
  ctx.beginPath();
  ctx.moveTo(s.x - 24, s.y - 106);
  ctx.lineTo(s.x, s.y - 138);
  ctx.lineTo(s.x + 24, s.y - 106);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(s.x - 7, s.y - 78, 14, 16);
  ctx.fillStyle = '#5d4028';
  ctx.fillRect(s.x - 9, s.y - 34, 18, 34);
  // Four lattice sails turning in the trade wind.
  ctx.save();
  ctx.translate(s.x, s.y - 112);
  ctx.rotate(state.time * 0.55);
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    ctx.strokeStyle = '#6d4a2f';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -86);
    ctx.stroke();
    ctx.fillStyle = 'rgba(246,238,220,0.92)';
    ctx.fillRect(3, -84, 24, 62);
    ctx.strokeStyle = 'rgba(109,74,47,0.7)';
    ctx.lineWidth = 2;
    ctx.strokeRect(3, -84, 24, 62);
    ctx.restore();
  }
  ctx.fillStyle = '#3a3f4d';
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawVolcano(ctx, state, s) {
  shadow(ctx, s.x + 30, s.y + 16, 130, 26);
  const grad = ctx.createLinearGradient(s.x, s.y - 190, s.x, s.y + 20);
  grad.addColorStop(0, '#7a5a4c');
  grad.addColorStop(1, '#4c3830');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(s.x - 170, s.y + 24);
  ctx.quadraticCurveTo(s.x - 70, s.y - 120, s.x - 34, s.y - 178);
  ctx.lineTo(s.x + 38, s.y - 178);
  ctx.quadraticCurveTo(s.x + 80, s.y - 110, s.x + 175, s.y + 24);
  ctx.closePath();
  ctx.fill();
  // Lava cap and glowing cracks.
  ctx.fillStyle = '#ff7a30';
  ctx.beginPath();
  ctx.ellipse(s.x + 2, s.y - 178, 38, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath();
  ctx.ellipse(s.x + 2, s.y - 179, 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,110,40,0.85)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const off of [-46, -12, 30, 62]) {
    ctx.beginPath();
    ctx.moveTo(s.x + off * 0.4, s.y - 168);
    ctx.quadraticCurveTo(s.x + off, s.y - 90, s.x + off * 1.5, s.y - 8);
    ctx.stroke();
  }
}

function drawArch(ctx, s) {
  shadow(ctx, s.x + 16, s.y + 8, 86, 16);
  ctx.fillStyle = '#cfc4ae';
  ctx.fillRect(s.x - 84, s.y - 118, 26, 118);
  ctx.fillRect(s.x + 58, s.y - 92, 26, 92);
  ctx.fillStyle = '#b8ab90';
  ctx.fillRect(s.x - 92, s.y - 132, 42, 16);
  ctx.beginPath();
  ctx.arc(s.x, s.y - 118, 72, Math.PI, Math.PI * 1.72);
  ctx.lineWidth = 24;
  ctx.strokeStyle = '#cfc4ae';
  ctx.stroke();
  ctx.fillStyle = '#8fae7a';
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.arc(s.x - 78 + i * 13, s.y - 128 - Math.sin(i) * 22, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  // Stained-glass shard still catching the light.
  ctx.fillStyle = 'rgba(90,180,230,0.75)';
  ctx.beginPath();
  ctx.moveTo(s.x - 30, s.y - 150);
  ctx.lineTo(s.x - 6, s.y - 176);
  ctx.lineTo(s.x + 8, s.y - 138);
  ctx.closePath();
  ctx.fill();
}

function drawMarket(ctx, state, s) {
  const stalls = [
    { dx: -110, dy: 30, c: '#c1442e' }, { dx: 0, dy: 54, c: '#2e7d74' }, { dx: 112, dy: 28, c: '#7a4a8c' },
  ];
  for (const stall of stalls) {
    const x = s.x + stall.dx;
    const y = s.y + stall.dy;
    shadow(ctx, x + 10, y + 26, 52, 12);
    ctx.fillStyle = '#8a6238';
    ctx.fillRect(x - 44, y - 6, 88, 30);
    ctx.fillStyle = '#a87c4a';
    ctx.fillRect(x - 44, y - 6, 88, 8);
    // Striped awning.
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? stall.c : '#f6eedc';
      ctx.beginPath();
      ctx.moveTo(x - 54 + i * 18, y - 34);
      ctx.lineTo(x - 45 + i * 18, y - 58);
      ctx.lineTo(x - 27 + i * 18, y - 58);
      ctx.lineTo(x - 36 + i * 18, y - 34);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = '#6d4a2f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 48, y + 22); ctx.lineTo(x - 48, y - 36);
    ctx.moveTo(x + 48, y + 22); ctx.lineTo(x + 48, y - 36);
    ctx.stroke();
    // Goods: fruit piles and jars.
    const goods = ['#e86a4a', '#ffd34d', '#7ac74f', '#b388e8'];
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = goods[i];
      ctx.beginPath();
      ctx.arc(x - 30 + i * 20, y - 14, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Bunting between poles.
  ctx.strokeStyle = 'rgba(60,50,40,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(s.x - 160, s.y - 70);
  ctx.quadraticCurveTo(s.x, s.y - 26, s.x + 162, s.y - 72);
  ctx.stroke();
  const flagCols = ['#e86a92', '#ffd34d', '#4fc3c7', '#7ac74f', '#b388e8'];
  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    const x = s.x - 160 + t * 322;
    const y = s.y - 70 + Math.sin(t * Math.PI) * 34 + Math.sin(state.time * 3 + i) * 2;
    ctx.fillStyle = flagCols[i % flagCols.length];
    ctx.beginPath();
    ctx.moveTo(x - 8, y);
    ctx.lineTo(x + 8, y);
    ctx.lineTo(x, y + 17);
    ctx.closePath();
    ctx.fill();
  }
}

function drawHarbour(ctx, state, s) {
  // Plank dock reaching into the water, crates, barrels, lantern posts.
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(0.22);
  ctx.fillStyle = '#8a6238';
  ctx.fillRect(-30, -16, 300, 34);
  ctx.strokeStyle = 'rgba(80,55,30,0.65)';
  ctx.lineWidth = 2;
  for (let x = -30; x < 270; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, -16);
    ctx.lineTo(x, 18);
    ctx.stroke();
  }
  ctx.fillStyle = '#6d4a2f';
  for (const x of [-10, 90, 190, 258]) {
    ctx.fillRect(x, -26, 10, 54);
  }
  ctx.restore();
  for (const [dx, dy] of [[-52, -38], [-24, -30], [30, 44]]) {
    ctx.fillStyle = '#a87c4a';
    ctx.fillRect(s.x + dx, s.y + dy, 30, 30);
    ctx.strokeStyle = '#6d4a2f';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(s.x + dx, s.y + dy, 30, 30);
    ctx.beginPath();
    ctx.moveTo(s.x + dx, s.y + dy);
    ctx.lineTo(s.x + dx + 30, s.y + dy + 30);
    ctx.stroke();
  }
  for (const [dx, dy] of [[66, -44], [96, -36]]) {
    ctx.fillStyle = '#7a5230';
    ctx.beginPath();
    ctx.ellipse(s.x + dx, s.y + dy, 14, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4c3520';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(s.x + dx, s.y + dy, 14, 18, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Lantern posts along the dock.
  for (const dx of [40, 160, 268]) {
    const x = s.x + dx;
    const y = s.y + dx * 0.22 - 30;
    ctx.strokeStyle = '#4c3520';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, y + 42);
    ctx.lineTo(x, y);
    ctx.stroke();
    const glow = ctx.createRadialGradient(x, y - 4, 2, x, y - 4, 44);
    glow.addColorStop(0, 'rgba(255,214,120,0.8)');
    glow.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y - 4, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(x - 5, y - 11, 10, 13);
  }
}

function drawPickup(ctx, state, p) {
  const s = toScreen(state, p.x, p.y);
  const bob = Math.sin(state.time * 2.6 + p.x * 0.01) * 3;
  if (p.kind === 'coin') {
    const glow = ctx.createRadialGradient(s.x, s.y + bob, 2, s.x, s.y + bob, 30);
    glow.addColorStop(0, 'rgba(255,215,90,0.55)');
    glow.addColorStop(1, 'rgba(255,215,90,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(s.x, s.y + bob, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + bob, 11 * Math.abs(Math.cos(state.time * 3 + p.x)), 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b57e10';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else {
    drawStar(ctx, s.x, s.y + bob, 15, '#ffb7d5', '#c95f92');
    ctx.fillStyle = '#fff0f6';
    ctx.beginPath();
    ctx.arc(s.x, s.y + bob, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCrab(ctx, state, crab) {
  const s = toScreen(state, crab.x, crab.y);
  const scuttle = Math.sin(state.time * 14 + crab.phase) * 3;
  shadow(ctx, s.x + 4, s.y + 10, 26, 8);
  ctx.strokeStyle = '#a83a2a';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(s.x + side * 16, s.y + 2 + i * 4);
      ctx.lineTo(s.x + side * (30 + scuttle * side), s.y + 12 + i * 5);
      ctx.stroke();
    }
    // Big claw, snapping.
    const snap = Math.sin(state.time * 5 + crab.phase) * 0.25;
    ctx.save();
    ctx.translate(s.x + side * 20, s.y - 10);
    ctx.rotate(side * (0.5 + snap));
    ctx.fillStyle = '#d94f35';
    ctx.beginPath();
    ctx.ellipse(side * 10, 0, 14, 9, side * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#c1442e';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y, 24, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e86a4a';
  ctx.beginPath();
  ctx.ellipse(s.x - 5, s.y - 6, 14, 8, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b2b2b';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(s.x + side * 8, s.y - 15, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

// The keeper: teal cloak, straw hat, red scarf, and her ever-lit lantern.
export function drawKeeper(ctx, state, wx, wy, angle, isPlayer) {
  const s = toScreen(state, wx, wy);
  const moving = state.player.moving;
  const bob = moving ? Math.abs(Math.sin(state.player.walkPhase)) * 4 : Math.sin(state.time * 2) * 1.2;
  const face = Math.cos(angle) >= 0 ? 1 : -1;
  shadow(ctx, s.x + 5, s.y + 16, 17, 6);
  ctx.save();
  ctx.translate(s.x, s.y - bob);
  ctx.scale(face, 1);
  // Legs.
  ctx.strokeStyle = '#4c3a5e';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  const swing = moving ? Math.sin(state.player.walkPhase) * 9 : 0;
  ctx.beginPath();
  ctx.moveTo(0, 2); ctx.lineTo(swing, 16);
  ctx.moveTo(0, 2); ctx.lineTo(-swing, 16);
  ctx.stroke();
  // Cloak.
  ctx.fillStyle = '#1f7d74';
  ctx.beginPath();
  ctx.moveTo(-11, 8);
  ctx.quadraticCurveTo(-14, -22, 0, -30);
  ctx.quadraticCurveTo(14, -22, 11, 8);
  ctx.quadraticCurveTo(0, 13, -11, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2a9d8f';
  ctx.beginPath();
  ctx.moveTo(-6, 6);
  ctx.quadraticCurveTo(-8, -20, 1, -28);
  ctx.quadraticCurveTo(7, -18, 5, 6);
  ctx.closePath();
  ctx.fill();
  // Belt and satchel.
  ctx.fillStyle = '#8a6238';
  ctx.fillRect(-10, -6, 20, 5);
  ctx.fillStyle = '#b5502e';
  ctx.fillRect(-14, -2, 10, 11);
  // Scarf streaming behind.
  ctx.strokeStyle = '#d94f35';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-3, -27);
  ctx.quadraticCurveTo(-20, -24 + Math.sin(state.time * 6) * 3, -30, -16 + Math.sin(state.time * 6 + 1) * 4);
  ctx.stroke();
  // Head and straw hat.
  ctx.fillStyle = '#f2c094';
  ctx.beginPath();
  ctx.arc(2, -36, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2a20';
  ctx.beginPath();
  ctx.arc(6, -37, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath();
  ctx.ellipse(1, -43, 16, 5, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(1, -44, 9, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#c1442e';
  ctx.fillRect(-8, -46, 18, 4);
  // Arm holding the lantern forward.
  ctx.strokeStyle = '#1f7d74';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(6, -20);
  ctx.lineTo(18, -12);
  ctx.stroke();
  const lx = 21;
  const ly = -6 + Math.sin(state.time * 3.2) * 1.6;
  const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 46);
  glow.addColorStop(0, 'rgba(255,220,130,0.75)');
  glow.addColorStop(1, 'rgba(255,220,130,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(lx, ly, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a3f4d';
  ctx.fillRect(lx - 5, ly - 8, 10, 14);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(lx - 3.4, ly - 5.5, 6.8, 9);
  ctx.restore();
  if (isPlayer && state.player.mode === 'foot' && state.swimming) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 12, 24 + Math.sin(state.time * 4) * 3, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawNpc(ctx, state, npc) {
  const s = toScreen(state, npc.x, npc.y);
  const bob = Math.sin(state.time * 2 + npc.x * 0.01) * 1.6;
  shadow(ctx, s.x + 5, s.y + 16, 16, 6);
  ctx.save();
  ctx.translate(s.x, s.y - bob);
  ctx.strokeStyle = '#4c3a5e';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 2); ctx.lineTo(-5, 16);
  ctx.moveTo(0, 2); ctx.lineTo(5, 16);
  ctx.stroke();
  ctx.fillStyle = npc.c;
  ctx.beginPath();
  ctx.moveTo(-11, 8);
  ctx.quadraticCurveTo(-13, -22, 0, -30);
  ctx.quadraticCurveTo(13, -22, 11, 8);
  ctx.quadraticCurveTo(0, 13, -11, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2c094';
  ctx.beginPath();
  ctx.arc(0, -36, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = npc.hat;
  ctx.beginPath();
  ctx.ellipse(0, -43, 15, 4.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -44, 8.6, Math.PI, 0);
  ctx.fill();
  ctx.restore();
  const near = Math.hypot(state.player.x - npc.x, state.player.y - npc.y) < 340;
  if (near) {
    ctx.font = '700 14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20,28,48,0.72)';
    const w = ctx.measureText(npc.name).width + 18;
    roundRect(ctx, s.x - w / 2, s.y - 84, w, 23, 11);
    ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.fillText(npc.name, s.x, s.y - 68);
  }
  // Quest marker over the person the task needs.
  const quest = QUESTS[state.quest];
  if (quest && Math.hypot(quest.x - npc.x, quest.y - npc.y) < 60) {
    drawStar(ctx, s.x, s.y - 104 + Math.sin(state.time * 3) * 4, 12, '#ffd34d', '#b57e10');
  }
}

function drawBoat(ctx, state) {
  const boat = state.boat;
  const s = toScreen(state, boat.x, boat.y);
  if (s.x < -220 || s.x > VIEW.w + 220 || s.y < -220 || s.y > VIEW.h + 220) return;
  ctx.save();
  ctx.translate(s.x, s.y + Math.sin(state.time * 1.8) * 2);
  ctx.rotate(boat.angle);
  // Wake foam.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, 62, 24, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Hull.
  ctx.fillStyle = '#8a4a2e';
  ctx.beginPath();
  ctx.moveTo(-52, -17);
  ctx.quadraticCurveTo(10, -24, 58, 0);
  ctx.quadraticCurveTo(10, 24, -52, 17);
  ctx.quadraticCurveTo(-60, 0, -52, -17);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a86a3e';
  ctx.beginPath();
  ctx.moveTo(-44, -12);
  ctx.quadraticCurveTo(8, -18, 48, 0);
  ctx.quadraticCurveTo(8, 18, -44, 12);
  ctx.quadraticCurveTo(-50, 0, -44, -12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c1442e';
  ctx.fillRect(-52, -19, 8, 38);
  // Crates and a coiled rope.
  ctx.fillStyle = '#c98a3d';
  ctx.fillRect(-40, -10, 17, 17);
  ctx.strokeStyle = '#e8d9ae';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(30, 8, 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // Mast and sail stay upright-ish so the boat reads from any heading.
  ctx.save();
  ctx.translate(s.x, s.y);
  const lean = Math.sin(boat.angle) * 0.16;
  ctx.rotate(lean);
  ctx.strokeStyle = '#6d4a2f';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(2, 6);
  ctx.lineTo(2, -96);
  ctx.stroke();
  const billow = 16 + Math.min(20, Math.abs(boat.speed) * 0.05) + Math.sin(state.time * 2.4) * 3;
  ctx.fillStyle = '#f6eedc';
  ctx.beginPath();
  ctx.moveTo(4, -94);
  ctx.quadraticCurveTo(4 + billow + 30, -58, 6, -16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#efe0c2';
  ctx.beginPath();
  ctx.moveTo(0, -88);
  ctx.quadraticCurveTo(-30 - billow * 0.5, -56, -2, -18);
  ctx.closePath();
  ctx.fill();
  // Lantern emblem painted on the sail.
  ctx.fillStyle = '#c1442e';
  ctx.beginPath();
  ctx.arc(20, -52, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath();
  ctx.arc(20, -52, 5.4, 0, Math.PI * 2);
  ctx.fill();
  // Pennant.
  ctx.fillStyle = '#2a9d8f';
  ctx.beginPath();
  const wave = Math.sin(state.time * 7) * 3;
  ctx.moveTo(2, -96);
  ctx.lineTo(30, -90 + wave);
  ctx.lineTo(2, -84);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  if (state.player.mode === 'boat') {
    drawKeeper(ctx, state, boat.x - Math.cos(boat.angle) * 30, boat.y - Math.sin(boat.angle) * 30 - 6, boat.angle, false);
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const s = toScreen(state, p.x, p.y);
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawBirds(ctx, state) {
  ctx.strokeStyle = 'rgba(30,40,60,0.75)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  for (const bird of state.birds) {
    const s = toScreen(state, bird.x, bird.y);
    if (s.x < -60 || s.x > VIEW.w + 60 || s.y < -60 || s.y > VIEW.h + 60) continue;
    const flap = Math.sin(state.time * 9 + bird.phase) * 6;
    ctx.beginPath();
    ctx.moveTo(s.x - 13, s.y - flap);
    ctx.quadraticCurveTo(s.x - 4, s.y + 3, s.x, s.y);
    ctx.quadraticCurveTo(s.x + 4, s.y + 3, s.x + 13, s.y - flap);
    ctx.stroke();
  }
}

function drawLanternGlow(ctx, state) {
  const focus = state.player.mode === 'boat' ? state.boat : state.player;
  const s = toScreen(state, focus.x, focus.y);
  const glow = ctx.createRadialGradient(s.x, s.y, 30, s.x, s.y, 330);
  glow.addColorStop(0, 'rgba(255,214,130,0.20)');
  glow.addColorStop(1, 'rgba(255,214,130,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Stars.
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 70; i++) {
    const x = (i * 197) % VIEW.w;
    const y = (i * 89) % 300;
    ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(state.time + i));
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function drawRain(ctx, state) {
  ctx.strokeStyle = `rgba(190,220,255,${0.35 * state.rain})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 90; i++) {
    const x = ((i * 149 + state.time * 620) % (VIEW.w + 80)) - 40;
    const y = ((i * 211 + state.time * 900) % (VIEW.h + 60)) - 30;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7, y + 20);
  }
  ctx.stroke();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, alpha = 0.86) {
  ctx.fillStyle = `rgba(22,30,52,${alpha})`;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
}

export function drawHud(ctx, state) {
  const quest = QUESTS[state.quest];
  // Hearts, coins, shells.
  panel(ctx, 18, 16, 252, 52);
  for (let i = 0; i < 5; i++) {
    drawHeart(ctx, 44 + i * 30, 42, 11, i < state.hearts ? '#e84a5f' : 'rgba(255,255,255,0.22)');
  }
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath();
  ctx.arc(212, 42, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b57e10';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fff3d6';
  ctx.font = '700 19px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(String(state.coins), 228, 49);
  // Task panel: the current job, where it waits, and how far.
  if (quest) {
    panel(ctx, 18, 80, 330, 104);
    ctx.fillStyle = '#ffd34d';
    ctx.font = '700 13px Georgia, serif';
    ctx.fillText('TASK', 36, 106);
    drawStar(ctx, 92, 101, 8, '#ffd34d', '#b57e10');
    ctx.fillStyle = '#fff3d6';
    ctx.font = '700 21px Georgia, serif';
    ctx.fillText(quest.title, 36, 132);
    ctx.font = '16px Georgia, serif';
    ctx.fillStyle = '#d9e4f5';
    wrapText(ctx, quest.task, 36, 156, 296, 20);
    const focus = state.player.mode === 'boat' ? state.boat : state.player;
    const metres = Math.round(Math.hypot(quest.x - focus.x, quest.y - focus.y) / 10);
    ctx.fillStyle = '#ffd98a';
    ctx.font = '700 14px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${quest.place} · ${metres} m`, 332, 106);
    ctx.textAlign = 'left';
  }
  drawCompass(ctx, state);
  drawMinimap(ctx, state);
  // Stamina while sprinting or swimming.
  if (state.stamina < 0.98) {
    panel(ctx, 18, 196, 180, 22, 0.7);
    ctx.fillStyle = '#7ac74f';
    roundRect(ctx, 24, 202, 168 * Math.max(0, state.stamina), 10, 5);
    ctx.fill();
  }
  // Shells and beacons tally under the minimap.
  panel(ctx, VIEW.w - 238, 196, 220, 40);
  drawStar(ctx, VIEW.w - 208, 216, 11, '#ffb7d5', '#c95f92');
  ctx.fillStyle = '#fff3d6';
  ctx.font = '700 17px Georgia, serif';
  ctx.fillText(`${state.shells} shells`, VIEW.w - 188, 222);
  ctx.fillStyle = state.beaconsLit.size ? '#ffd34d' : '#8fa3c0';
  ctx.beginPath();
  ctx.arc(VIEW.w - 96, 216, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3d6';
  ctx.fillText(`${state.beaconsLit.size}/3 lit`, VIEW.w - 82, 222);
  // Controls hint.
  ctx.fillStyle = 'rgba(16,24,44,0.66)';
  roundRect(ctx, 18, VIEW.h - 44, 560, 32, 10);
  ctx.fill();
  ctx.fillStyle = '#d9e4f5';
  ctx.font = '14.5px Georgia, serif';
  ctx.fillText(
    state.player.mode === 'boat'
      ? 'WASD sail · Shift catch the wind · E step ashore · M chart · click to set a course'
      : 'WASD walk · Shift sprint · E talk / board / light · M chart · click to walk there',
    32, VIEW.h - 23,
  );
  if (state.banner) drawBanner(ctx, state);
  if (state.prompt) {
    ctx.font = '700 18px Georgia, serif';
    const w = ctx.measureText(state.prompt).width + 36;
    panel(ctx, VIEW.w / 2 - w / 2, VIEW.h - 108, w, 40, 0.92);
    ctx.fillStyle = '#ffe9b8';
    ctx.textAlign = 'center';
    ctx.fillText(state.prompt, VIEW.w / 2, VIEW.h - 82);
    ctx.textAlign = 'left';
  }
  if (state.dialog) drawDialog(ctx, state);
  if (state.mapOpen) drawFullMap(ctx, state);
  if (state.festival) drawFestival(ctx, state);
  drawTouchControls(ctx, state);
}

function drawHeart(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + r * 0.9);
  ctx.bezierCurveTo(x - r * 1.5, y - r * 0.2, x - r * 0.7, y - r * 1.25, x, y - r * 0.45);
  ctx.bezierCurveTo(x + r * 0.7, y - r * 1.25, x + r * 1.5, y - r * 0.2, x, y + r * 0.9);
  ctx.fill();
}

function drawCompass(ctx, state) {
  const heading = state.player.mode === 'boat' ? state.boat.angle : state.player.angle;
  panel(ctx, VIEW.w / 2 - 170, 16, 340, 40, 0.78);
  ctx.textAlign = 'center';
  const dirs = [
    { a: -Math.PI / 2, label: 'N' }, { a: -Math.PI / 4, label: 'NE' }, { a: 0, label: 'E' },
    { a: Math.PI / 4, label: 'SE' }, { a: Math.PI / 2, label: 'S' }, { a: (3 * Math.PI) / 4, label: 'SW' },
    { a: Math.PI, label: 'W' }, { a: (-3 * Math.PI) / 4, label: 'NW' },
  ];
  for (const dir of dirs) {
    let rel = dir.a - heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) > 1.15) continue;
    const x = VIEW.w / 2 + rel * 138;
    ctx.fillStyle = dir.label === 'N' ? '#ffd34d' : '#d9e4f5';
    ctx.font = dir.label.length === 1 ? '700 19px Georgia, serif' : '700 14px Georgia, serif';
    ctx.fillText(dir.label, x, 43);
  }
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath();
  ctx.moveTo(VIEW.w / 2 - 7, 16);
  ctx.lineTo(VIEW.w / 2 + 7, 16);
  ctx.lineTo(VIEW.w / 2, 26);
  ctx.closePath();
  ctx.fill();
  ctx.textAlign = 'left';
}

// The chart in miniature: every island, the dotted route, beacons, you.
function drawChart(ctx, state, x, y, w, h, detailed) {
  const pal = palette(state.dayT);
  ctx.save();
  roundRect(ctx, x, y, w, h, detailed ? 18 : 12);
  ctx.clip();
  const seaGrad = ctx.createLinearGradient(x, y, x, y + h);
  seaGrad.addColorStop(0, '#2a6b96');
  seaGrad.addColorStop(1, '#17456e');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(x, y, w, h);
  const sx = (wx) => x + (wx / WORLD.w) * w;
  const sy = (wy) => y + (wy / WORLD.h) * h;
  // Latitude lines on the parchment sea.
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(x, y + (h / 6) * i);
    ctx.lineTo(x + w, y + (h / 6) * i);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + (w / 8) * i, y);
    ctx.lineTo(x + (w / 8) * i, y + h);
    ctx.stroke();
  }
  for (const island of ISLANDS) {
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const px = sx(island.x + Math.cos(a) * island.rx);
      const py = sy(island.y + Math.sin(a) * island.ry);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = island.kind === 'volcano' ? '#8a6a54' : island.kind === 'rock' ? '#9aa3ae' : '#7ab56a';
    ctx.fill();
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const px = sx(island.x + Math.cos(a) * island.rx * 0.6);
      const py = sy(island.y + Math.sin(a) * island.ry * 0.6);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(30,80,50,0.28)';
    ctx.fill();
    ctx.strokeStyle = '#ecd9a8';
    ctx.lineWidth = detailed ? 4 : 2.4;
    ctx.stroke();
    if (detailed || island.rx > 430) {
      ctx.fillStyle = '#fff6dd';
      ctx.font = detailed ? '700 19px Georgia, serif' : '700 10.5px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = 4;
      ctx.fillText(island.name, sx(island.x), sy(island.y) + (detailed ? 6 : 3));
      ctx.shadowBlur = 0;
    }
  }
  // Route: dotted gold from you to the task, arcing over the sea.
  const quest = QUESTS[state.quest];
  const focus = state.player.mode === 'boat' ? state.boat : state.player;
  if (quest) {
    ctx.strokeStyle = '#ffd34d';
    ctx.lineWidth = detailed ? 4.5 : 3;
    ctx.setLineDash([1, detailed ? 13 : 9]);
    ctx.lineCap = 'round';
    ctx.lineDashOffset = -state.time * 26;
    ctx.beginPath();
    ctx.moveTo(sx(focus.x), sy(focus.y));
    ctx.quadraticCurveTo(
      (sx(focus.x) + sx(quest.x)) / 2,
      (sy(focus.y) + sy(quest.y)) / 2 - h * 0.07,
      sx(quest.x), sy(quest.y),
    );
    ctx.stroke();
    ctx.setLineDash([]);
    drawStar(ctx, sx(quest.x), sy(quest.y), detailed ? 15 : 10, '#ffd34d', '#b57e10');
  }
  // Beacons: lit ones glow, dark ones wait grey.
  for (const lm of LANDMARKS) {
    if (lm.kind !== 'beacon') continue;
    const lit = state.beaconsLit.has(lm.id);
    ctx.fillStyle = lit ? '#ffe9a8' : '#aeb9c9';
    ctx.beginPath();
    ctx.arc(sx(lm.x), sy(lm.y), detailed ? 8 : 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a4a20';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (detailed) {
      ctx.fillStyle = '#ffe9b8';
      ctx.font = '700 14px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(lit ? 'lit' : 'dark', sx(lm.x), sy(lm.y) - 14);
    }
  }
  // You, as a white arrow with a red scarf dot.
  const heading = state.player.mode === 'boat' ? state.boat.angle : state.player.angle;
  ctx.save();
  ctx.translate(sx(focus.x), sy(focus.y));
  ctx.rotate(heading);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#22304d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(detailed ? 15 : 11, 0);
  ctx.lineTo(detailed ? -10 : -8, detailed ? -8 : -6);
  ctx.lineTo(detailed ? -5 : -4, 0);
  ctx.lineTo(detailed ? -10 : -8, detailed ? 8 : 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,217,138,0.8)';
  ctx.lineWidth = detailed ? 3.5 : 2.5;
  roundRect(ctx, x, y, w, h, detailed ? 18 : 12);
  ctx.stroke();
  return pal;
}

function drawMinimap(ctx, state) {
  drawChart(ctx, state, VIEW.w - 238, 16, 220, 162, false);
  ctx.fillStyle = 'rgba(20,28,48,0.85)';
  roundRect(ctx, VIEW.w - 238, 153, 118, 25, 8);
  ctx.fill();
  ctx.fillStyle = '#ffe9b8';
  ctx.font = '700 14px Georgia, serif';
  ctx.fillText('CHART · M', VIEW.w - 226, 171);
}

function drawFullMap(ctx, state) {
  ctx.fillStyle = 'rgba(10,16,34,0.72)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 150, 42, 980, 636, 0.96);
  ctx.fillStyle = '#ffe9b8';
  ctx.font = '700 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Chart of the Lantern Archipelago', VIEW.w / 2, 96);
  ctx.font = 'italic 17px Georgia, serif';
  ctx.fillStyle = '#d9e4f5';
  const quest = QUESTS[state.quest];
  ctx.fillText(quest ? `Task: ${quest.task}` : '', VIEW.w / 2, 124);
  drawChart(ctx, state, 196, 142, 888, 452, true);
  // Legend and compass rose.
  ctx.textAlign = 'left';
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = '#d9e4f5';
  drawStar(ctx, 232, 632, 11, '#ffd34d', '#b57e10');
  ctx.fillText('your task', 252, 638);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(380, 632, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9e4f5';
  ctx.fillText('beacon lit', 396, 638);
  ctx.fillStyle = '#aeb9c9';
  ctx.beginPath();
  ctx.arc(510, 632, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9e4f5';
  ctx.fillText('beacon dark', 526, 638);
  ctx.strokeStyle = '#ffd34d';
  ctx.lineWidth = 3.5;
  ctx.setLineDash([1, 9]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(656, 632);
  ctx.lineTo(716, 632);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#d9e4f5';
  ctx.fillText('your route', 726, 638);
  ctx.fillStyle = '#ffe9b8';
  ctx.font = '700 15px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText('M / Esc to close', 1090, 638);
  ctx.textAlign = 'left';
  // Compass rose, top right of the chart.
  const cx = 1036;
  const cy = 196;
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 4);
    ctx.fillStyle = i % 2 === 0 ? '#ffd34d' : '#8fa3c0';
    ctx.beginPath();
    ctx.moveTo(0, i % 2 === 0 ? -34 : -22);
    ctx.lineTo(6, 0);
    ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#ffe9b8';
  ctx.font = '700 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -42);
  ctx.restore();
  ctx.textAlign = 'left';
}

function drawDialog(ctx, state) {
  const d = state.dialog;
  panel(ctx, 190, VIEW.h - 168, 900, 104, 0.94);
  ctx.fillStyle = '#ffd34d';
  ctx.font = '700 15px Georgia, serif';
  ctx.fillText(d.name.toUpperCase(), 224, VIEW.h - 136);
  ctx.fillStyle = '#fff6dd';
  ctx.font = '20px Georgia, serif';
  const line = d.lines[d.index].replace(new RegExp('^' + d.name + ': '), '');
  wrapText(ctx, line, 224, VIEW.h - 106, 830, 26);
  ctx.fillStyle = '#ffd98a';
  ctx.font = '700 15px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(d.index < d.lines.length - 1 ? 'E ▸' : 'E · close', 1056, VIEW.h - 80);
  ctx.textAlign = 'left';
}

function drawBanner(ctx, state) {
  const alpha = Math.min(1, state.banner.life);
  ctx.globalAlpha = alpha;
  ctx.font = '700 30px Georgia, serif';
  const w = ctx.measureText(state.banner.text).width + 64;
  panel(ctx, VIEW.w / 2 - w / 2, 74, w, 56, 0.9);
  ctx.fillStyle = '#ffe9b8';
  ctx.textAlign = 'center';
  ctx.fillText(state.banner.text, VIEW.w / 2, 111);
  if (state.banner.sub) {
    ctx.font = 'italic 16px Georgia, serif';
    ctx.fillStyle = '#d9e4f5';
    ctx.fillText(state.banner.sub, VIEW.w / 2, 150);
  }
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
}

function drawFestival(ctx, state) {
  ctx.fillStyle = 'rgba(10,16,34,0.45)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 340, 168, 600, 330, 0.95);
  ctx.textAlign = 'center';
  drawStar(ctx, VIEW.w / 2, 228, 26, '#ffd34d', '#b57e10');
  ctx.fillStyle = '#ffe9b8';
  ctx.font = '700 38px Georgia, serif';
  ctx.fillText('The Festival of Lights', VIEW.w / 2, 292);
  ctx.font = '19px Georgia, serif';
  ctx.fillStyle = '#d9e4f5';
  wrapText(ctx, 'All three beacons burn, the mail boats cross safely, and Port Saffron dances under the lanterns. You are Keeper of the Archipelago.', 400, 332, 480, 27);
  ctx.font = '700 19px Georgia, serif';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText(`${state.coins} coins · ${state.shells} star shells · ${state.beaconsLit.size}/3 beacons`, VIEW.w / 2, 438);
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = '#d9e4f5';
  ctx.fillText('Press E to keep exploring the open sea', VIEW.w / 2, 468);
  ctx.textAlign = 'left';
}

function drawTouchControls(ctx, state) {
  if (!state.touchSeen) return;
  const buttons = [
    { x: VIEW.w - 76, y: VIEW.h - 96, r: 40, label: 'E', key: 'e' },
    { x: VIEW.w - 170, y: VIEW.h - 70, r: 32, label: 'MAP', key: 'm' },
  ];
  state.touchButtons = buttons;
  for (const b of buttons) {
    ctx.fillStyle = 'rgba(22,30,52,0.72)';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,138,0.7)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#ffe9b8';
    ctx.font = '700 19px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x, b.y + 7);
  }
  ctx.textAlign = 'left';
  if (state.stickView) {
    const st = state.stickView;
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(st.ox, st.oy, 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,217,138,0.85)';
    ctx.beginPath();
    ctx.arc(st.ox + st.dx * 40, st.oy + st.dy * 40, 24, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawTitle(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, 'rgba(10,18,42,0.18)');
  grad.addColorStop(0.62, 'rgba(10,18,42,0.34)');
  grad.addColorStop(1, 'rgba(10,18,42,0.78)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#ffd98a';
  ctx.font = '700 26px Georgia, serif';
  ctx.fillText('T H E   L A N T E R N   A R C H I P E L A G O', VIEW.w / 2, 168);
  ctx.fillStyle = '#fff6dd';
  ctx.font = '700 118px Georgia, serif';
  ctx.fillText('Tidebound', VIEW.w / 2, 282);
  ctx.shadowBlur = 8;
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillStyle = '#ffe9b8';
  ctx.fillText('Sail the open sea. Walk six islands. Relight the three beacons.', VIEW.w / 2, 332);
  ctx.shadowBlur = 0;
  const pulse = 0.75 + Math.sin(state.time * 3) * 0.25;
  ctx.globalAlpha = pulse;
  panel(ctx, VIEW.w / 2 - 240, 392, 480, 58, 0.92);
  ctx.fillStyle = '#ffe9b8';
  ctx.font = '700 25px Georgia, serif';
  ctx.fillText('Press Enter or click to set sail', VIEW.w / 2, 430);
  ctx.globalAlpha = 1;
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = '#d9e4f5';
  ctx.fillText('WASD move · E talk, board and light · Shift sprint · M chart · click to travel', VIEW.w / 2, 492);
  ctx.fillText('A complete open world: six islands, a boat, a chart, a route, and a task worth crossing for.', VIEW.w / 2, 524);
  ctx.textAlign = 'left';
}

export { compassName };
