// Terrain maths and seeded scatter: where the land is, how high it rises,
// and where every tree, palm, rock and tuft stands. Deterministic per seed,
// so the map, the minimap and the ground always agree.

import { ISLANDS, WORLD } from './config.js';

export function mulberry(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Wobbled rim factor for an island at an angle: the coastline's character.
export function rimFactor(island, angle) {
  const s = island.seed;
  return 1
    + 0.10 * Math.sin(angle * 3 + s)
    + 0.06 * Math.sin(angle * 5 + s * 1.7)
    + 0.04 * Math.sin(angle * 8 + s * 0.6);
}

// Normalised distance to an island centre: <1 is land, ~1 is the shoreline.
export function islandDist(island, x, y) {
  const dx = (x - island.x) / island.rx;
  const dy = (y - island.y) / island.ry;
  const d = Math.hypot(dx, dy);
  if (d === 0) return 0;
  return d / rimFactor(island, Math.atan2(dy, dx));
}

export function nearestIsland(x, y) {
  let best = null;
  let bestD = Infinity;
  for (const island of ISLANDS) {
    const d = islandDist(island, x, y);
    if (d < bestD) { bestD = d; best = island; }
  }
  return { island: best, d: bestD };
}

export function isLand(x, y) {
  return nearestIsland(x, y).d < 1;
}

// Elevation 0 (sea) to 1 (island heart); drives colour bands and cliffs.
export function elevation(x, y) {
  const { d } = nearestIsland(x, y);
  return Math.max(0, Math.min(1, (1 - d) * 1.6));
}

export function islandPath(ctx, island, scale = 1) {
  ctx.beginPath();
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const r = rimFactor(island, a) * scale;
    const px = island.x + Math.cos(a) * island.rx * r;
    const py = island.y + Math.sin(a) * island.ry * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

// Seeded scatter, placed once: trees on green islands, palms on sand,
// pines and boulders on rock, black stone and embers on the volcano.
export function scatterWorld() {
  const items = [];
  for (const island of ISLANDS) {
    const rnd = mulberry(island.seed * 7919);
    const density = island.kind === 'forest' ? 150 : island.kind === 'village' ? 55 : 80;
    for (let i = 0; i < density; i++) {
      const a = rnd() * Math.PI * 2;
      const rr = Math.sqrt(rnd()) * 0.88;
      const x = island.x + Math.cos(a) * island.rx * rr;
      const y = island.y + Math.sin(a) * island.ry * rr;
      if (!isLand(x, y)) continue;
      const roll = rnd();
      let kind = 'tree';
      if (island.kind === 'atoll') kind = roll < 0.75 ? 'palm' : 'tuft';
      else if (island.kind === 'rock') kind = roll < 0.45 ? 'pine' : roll < 0.8 ? 'rock' : 'tuft';
      else if (island.kind === 'volcano') kind = roll < 0.4 ? 'emberrock' : roll < 0.7 ? 'pine' : 'rock';
      else if (island.kind === 'ruins') kind = roll < 0.4 ? 'pillar' : roll < 0.75 ? 'tree' : 'tuft';
      else kind = roll < 0.72 ? 'tree' : roll < 0.88 ? 'tuft' : 'flower';
      items.push({ kind, x, y, s: 0.75 + rnd() * 0.7, hue: rnd(), island: island.id });
    }
    // Shore dressing: foam stones and shells along the waterline.
    for (let i = 0; i < 26; i++) {
      const a = rnd() * Math.PI * 2;
      const r = rimFactor(island, a) * (0.97 + rnd() * 0.05);
      items.push({
        kind: rnd() < 0.5 ? 'shore-rock' : 'shore-shell',
        x: island.x + Math.cos(a) * island.rx * r,
        y: island.y + Math.sin(a) * island.ry * r,
        s: 0.6 + rnd() * 0.8, hue: rnd(), island: island.id,
      });
    }
  }
  items.sort((a, b) => a.y - b.y);
  return items;
}

// A walkable point near (x, y): used when stepping off the boat.
export function findShore(x, y) {
  for (let r = 30; r < 420; r += 26) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (isLand(px, py) && elevation(px, py) > 0.08) return { x: px, y: py };
    }
  }
  return null;
}

export function clampToWorld(p, margin = 60) {
  p.x = Math.max(margin, Math.min(WORLD.w - margin, p.x));
  p.y = Math.max(margin, Math.min(WORLD.h - margin, p.y));
}

export function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function compassName(angle) {
  const names = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
  const idx = Math.round(((angle * 180) / Math.PI) / 45);
  return names[((idx % 8) + 8) % 8];
}
