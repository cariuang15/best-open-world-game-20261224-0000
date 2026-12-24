// Tidebound — the Lantern Archipelago. An open world in one canvas:
// walk six islands, sail the sea between them, follow the chart's gold
// route, talk, gather, dodge crabs, and relight the three beacons.

import {
  ISLANDS, LANDMARKS, NPCS, QUESTS, SHELL_SPOTS, COIN_SPOTS,
  PLAYER_START, BOAT_START, VIEW,
} from './config.js';
import { scatterWorld, isLand, elevation, findShore, clampToWorld, nearestIsland } from './world.js';
import { initInput, input, moveVector, wasPressed, endFrame } from './input.js';
import { initAudio, setMuted, isMuted, sfx } from './audio.js';
import { drawWorld, drawHud, drawTitle } from './render.js';
import {
  currentQuest, setBanner, openDialog, closeDialog, lightBeacon, collectPickup, burst,
} from './quests.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function freshState() {
  return {
    time: 0,
    dayT: 0.70, // golden hour: the archipelago at its best
    title: true,
    paused: false,
    mapOpen: false,
    festival: false,
    festivalShown: false,
    quest: 0,
    hearts: 5,
    coins: 0,
    shells: 0,
    stamina: 1,
    hasOil: false,
    hasCrystal: false,
    beaconsLit: new Set(),
    dialog: null,
    banner: null,
    prompt: null,
    rain: 0,
    weatherTimer: 50,
    gullTimer: 6,
    discovered: new Set(['saffron']),
    scatter: scatterWorld(),
    particles: [],
    birds: makeBirds(),
    crabs: makeCrabs(),
    pickups: [
      ...SHELL_SPOTS.map((p) => ({ ...p, kind: 'shell', taken: false })),
      ...COIN_SPOTS.map((p) => ({ ...p, kind: 'coin', taken: false })),
    ],
    player: {
      x: PLAYER_START.x, y: PLAYER_START.y, vx: 0, vy: 0,
      angle: -Math.PI / 2, walkPhase: 0, moving: false, mode: 'foot', invuln: 0,
    },
    boat: { x: BOAT_START.x, y: BOAT_START.y, vx: 0, vy: 0, angle: BOAT_START.angle, speed: 0 },
    camera: { x: PLAYER_START.x, y: PLAYER_START.y },
    zoom: 0.88,
    shotMode: false,
    swimming: false,
    touchSeen: false,
    stickView: null,
    touchButtons: [],
    waypoint: null,
  };
}

function makeBirds() {
  const birds = [];
  for (const island of ISLANDS.slice(0, 6)) {
    for (let i = 0; i < 4; i++) {
      birds.push({
        cx: island.x, cy: island.y - 160, r: 260 + i * 90,
        a: i * 1.7 + island.seed, speed: 0.05 + i * 0.012,
        x: island.x, y: island.y, phase: i * 2.1,
      });
    }
  }
  return birds;
}

function makeCrabs() {
  const homes = [
    { x: 4140, y: 900 }, { x: 4420, y: 860 }, { x: 4280, y: 1060 },
    { x: 4260, y: 2680 }, { x: 4520, y: 2860 }, { x: 2860, y: 1240 },
  ];
  return homes.map((h, i) => ({
    ...h, homeX: h.x, homeY: h.y, vx: 0, vy: 0,
    phase: i * 1.9, wanderA: i * 2.4, pinchCd: 0,
  }));
}

let state = freshState();

// Deterministic staging for screenshots: ?shot=cover|village|map|night
function stageShot(name) {
  state.title = false;
  if (name === 'cover') {
    state.quest = 1;
    state.hasOil = true;
    state.coins = 2;
    state.dayT = 0.72;
    state.zoom = 0.68;
    state.player.mode = 'boat';
    state.boat.x = 1620; state.boat.y = 1260;
    state.boat.angle = Math.atan2(800 - 1260, 1080 - 1620);
    state.boat.speed = 270;
    state.boat.vx = Math.cos(state.boat.angle) * 270;
    state.boat.vy = Math.sin(state.boat.angle) * 270;
    state.player.x = state.boat.x; state.player.y = state.boat.y;
    state.player.moving = true;
    state.camera.x = 1440; state.camera.y = 1020;
    setBanner(state, 'Gullrock ahead', 'Sail in and light the first beacon');
    state.banner.life = 99;
  } else if (name === 'village') {
    state.dayT = 0.56;
    state.player.x = 980; state.player.y = 2930;
    state.player.angle = -Math.PI / 2;
    state.camera.x = 980; state.camera.y = 2870;
    openDialog(state, NPCS[0]);
  } else if (name === 'map') {
    state.quest = 4;
    state.hasOil = true;
    state.hasCrystal = true;
    state.shells = 3;
    state.coins = 6;
    state.beaconsLit.add('beacon-gull');
    state.dayT = 0.64;
    state.player.mode = 'boat';
    state.boat.x = 2980; state.boat.y = 1560;
    state.boat.angle = -0.5;
    state.player.x = state.boat.x; state.player.y = state.boat.y;
    state.camera.x = state.boat.x; state.camera.y = state.boat.y;
    state.mapOpen = true;
  } else if (name === 'night') {
    state.quest = 6;
    state.hasOil = true;
    state.hasCrystal = true;
    state.shells = 5;
    state.coins = 11;
    state.beaconsLit.add('beacon-gull');
    state.beaconsLit.add('beacon-ember');
    state.beaconsLit.add('beacon-chapel');
    state.dayT = 0.90;
    state.player.x = 4380; state.player.y = 2920;
    state.player.angle = -Math.PI / 2;
    state.camera.x = 4640; state.camera.y = 2800;
    state.discovered.add('chapel');
    setBanner(state, 'Chapel Beacon lit', 'All three burn — return to Port Saffron');
    state.banner.life = 99;
    burst(state, 4380, 2450, '#ffd34d', 30);
  } else if (name === 'title') {
    state.title = true;
    state.camera.x = 1500; state.camera.y = 2200;
  }
}

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) { stageShot(shot); state.shotMode = true; }

initInput(canvas, () => {
  initAudio();
  if (state.title && !shot) startGame();
});
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') state.touchSeen = true;
});
input.touchButtons = [];

function startGame() {
  state.title = false;
  setBanner(state, 'Port Saffron', 'Talk to Keeper Mara — follow the gold star');
  sfx.quest();
}

function focusPoint() {
  return state.player.mode === 'boat' ? state.boat : state.player;
}

function nearestNpc() {
  let best = null;
  let bestD = 110;
  for (const npc of NPCS) {
    const d = Math.hypot(state.player.x - npc.x, state.player.y - npc.y);
    if (d < bestD) { bestD = d; best = npc; }
  }
  return best;
}

function nearestBeacon() {
  let best = null;
  let bestD = 130;
  for (const lm of LANDMARKS) {
    if (lm.kind !== 'beacon') continue;
    const d = Math.hypot(state.player.x - lm.x, state.player.y - lm.y);
    if (d < bestD) { bestD = d; best = lm; }
  }
  return best;
}

function interact() {
  if (state.festival) { state.festival = false; return; }
  if (state.dialog) {
    if (state.dialog.index < state.dialog.lines.length - 1) {
      state.dialog.index += 1;
      sfx.talk();
    } else closeDialog(state);
    return;
  }
  if (state.player.mode === 'boat') {
    const shore = findShore(state.boat.x, state.boat.y);
    if (shore && Math.hypot(shore.x - state.boat.x, shore.y - state.boat.y) < 300) {
      state.player.mode = 'foot';
      state.player.x = shore.x;
      state.player.y = shore.y;
      state.boat.vx = 0; state.boat.vy = 0; state.boat.speed = 0;
      sfx.splash();
      discoverIsland();
    } else {
      setBanner(state, 'Too far from shore', 'Sail closer to land, then press E to step off');
    }
    return;
  }
  const beacon = nearestBeacon();
  if (beacon && !state.beaconsLit.has(beacon.id)) {
    if (beacon.id === 'beacon-gull' && !state.hasOil) {
      setBanner(state, 'The lamp is dry', 'Keeper Mara in Port Saffron has the lantern oil');
      return;
    }
    if (beacon.id === 'beacon-ember' && !state.hasCrystal) {
      setBanner(state, 'The lamp needs an ember crystal', 'Fisher Tomas trades one for 3 star shells');
      return;
    }
    lightBeacon(state, beacon);
    return;
  }
  const npc = nearestNpc();
  if (npc) { openDialog(state, npc); return; }
  if (Math.hypot(state.player.x - state.boat.x, state.player.y - state.boat.y) < 170) {
    state.player.mode = 'boat';
    state.player.x = state.boat.x;
    state.player.y = state.boat.y;
    sfx.board();
    setBanner(state, 'Under sail', 'WASD or click to steer — follow the dotted gold route');
  }
}

function discoverIsland() {
  const { island, d } = nearestIsland(state.player.x, state.player.y);
  if (d < 1 && !state.discovered.has(island.id)) {
    state.discovered.add(island.id);
    setBanner(state, island.name, 'A new island on your chart');
    sfx.quest();
  }
}

function updatePrompt() {
  state.prompt = null;
  if (state.title || state.dialog || state.mapOpen || state.festival) return;
  if (state.player.mode === 'boat') {
    const shore = findShore(state.boat.x, state.boat.y);
    if (shore && Math.hypot(shore.x - state.boat.x, shore.y - state.boat.y) < 300) {
      state.prompt = 'E — step ashore';
    }
    return;
  }
  const beacon = nearestBeacon();
  if (beacon && !state.beaconsLit.has(beacon.id)) {
    state.prompt = `E — light the ${beacon.name}`;
    return;
  }
  const npc = nearestNpc();
  if (npc) { state.prompt = `E — talk to ${npc.name}`; return; }
  if (Math.hypot(state.player.x - state.boat.x, state.player.y - state.boat.y) < 170) {
    state.prompt = 'E — board your boat';
  }
}

function steerVector() {
  const mv = moveVector();
  if (mv.moving) {
    state.waypoint = null;
    return mv;
  }
  if (input.waypoint && input.waypoint.fresh) {
    input.waypoint.fresh = false;
    if (!state.title && !state.mapOpen && !state.dialog) {
      state.waypoint = {
        x: state.camera.x + (input.waypoint.sx - VIEW.w / 2) / state.zoom,
        y: state.camera.y + (input.waypoint.sy - VIEW.h / 2) / state.zoom,
      };
    }
  }
  if (state.waypoint) {
    const focus = focusPoint();
    const dx = state.waypoint.x - focus.x;
    const dy = state.waypoint.y - focus.y;
    const d = Math.hypot(dx, dy);
    if (d < 42) { state.waypoint = null; return { dx: 0, dy: 0, moving: false }; }
    return { dx: dx / d, dy: dy / d, moving: true };
  }
  return mv;
}

function updateFoot(dt) {
  const p = state.player;
  const mv = steerVector();
  const sprint = (input.keys.has('shift')) && state.stamina > 0.02;
  state.swimming = !isLand(p.x, p.y);
  let speed = sprint ? 305 : 195;
  if (state.swimming) speed *= 0.46;
  if (sprint && mv.moving) state.stamina = Math.max(0, state.stamina - dt * 0.32);
  else state.stamina = Math.min(1, state.stamina + dt * 0.22);
  const accel = 9;
  p.vx += (mv.dx * speed - p.vx) * Math.min(1, accel * dt);
  p.vy += (mv.dy * speed - p.vy) * Math.min(1, accel * dt);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  clampToWorld(p);
  p.moving = Math.hypot(p.vx, p.vy) > 26;
  if (p.moving) {
    p.angle = Math.atan2(p.vy, p.vx);
    p.walkPhase += dt * (sprint ? 13 : 9.5);
    if (state.swimming && Math.random() < dt * 6) {
      state.particles.push({
        x: p.x + (Math.random() - 0.5) * 30, y: p.y + 10,
        vx: 0, vy: 12, life: 0.6, size: 3, color: 'rgba(255,255,255,0.9)', gravity: 0,
      });
    }
  }
  discoverIsland();
}

function updateBoat(dt) {
  const boat = state.boat;
  const mv = steerVector();
  const wind = input.keys.has('shift') && state.stamina > 0.02;
  if (wind && mv.moving) state.stamina = Math.max(0, state.stamina - dt * 0.25);
  else state.stamina = Math.min(1, state.stamina + dt * 0.2);
  const topSpeed = wind ? 470 : 335;
  const shallow = nearestIsland(boat.x, boat.y).d < 1.12;
  const target = mv.moving ? topSpeed * (shallow ? 0.55 : 1) : 0;
  const accel = mv.moving ? 1.5 : 0.9;
  boat.vx += (mv.dx * target - boat.vx) * Math.min(1, accel * dt);
  boat.vy += (mv.dy * target - boat.vy) * Math.min(1, accel * dt);
  // Land stops the hull: try the full move, then slide along each axis.
  const nx = boat.x + boat.vx * dt;
  const ny = boat.y + boat.vy * dt;
  if (elevation(nx, ny) < 0.04) {
    boat.x = nx; boat.y = ny;
  } else if (elevation(nx, boat.y) < 0.04) {
    boat.x = nx; boat.vy *= 0.4;
  } else if (elevation(boat.x, ny) < 0.04) {
    boat.y = ny; boat.vx *= 0.4;
  } else {
    boat.vx *= 0.5; boat.vy *= 0.5;
  }
  clampToWorld(boat, 90);
  boat.speed = Math.hypot(boat.vx, boat.vy);
  if (boat.speed > 24) {
    const want = Math.atan2(boat.vy, boat.vx);
    let diff = want - boat.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    boat.angle += diff * Math.min(1, dt * 3.2);
  }
  state.player.x = boat.x;
  state.player.y = boat.y;
  state.player.angle = boat.angle;
  state.player.moving = boat.speed > 30;
  state.player.walkPhase += dt * 4;
  if (boat.speed > 90 && Math.random() < dt * 26) {
    state.particles.push({
      x: boat.x - Math.cos(boat.angle) * 52 + (Math.random() - 0.5) * 22,
      y: boat.y - Math.sin(boat.angle) * 52 + (Math.random() - 0.5) * 22,
      vx: -boat.vx * 0.12, vy: -boat.vy * 0.12,
      life: 0.9, size: 3.4, color: 'rgba(255,255,255,0.85)', gravity: 0,
    });
  }
  discoverIsland();
}

function updateCrabs(dt) {
  const p = state.player;
  for (const crab of state.crabs) {
    crab.pinchCd = Math.max(0, crab.pinchCd - dt);
    const dPlayer = Math.hypot(p.x - crab.x, p.y - crab.y);
    let tx;
    let ty;
    let speed = 46;
    if (p.mode === 'foot' && dPlayer < 240) {
      tx = p.x; ty = p.y; speed = 118;
    } else {
      crab.wanderA += dt * 0.5;
      tx = crab.homeX + Math.cos(crab.wanderA + crab.phase) * 120;
      ty = crab.homeY + Math.sin(crab.wanderA * 1.3 + crab.phase) * 90;
    }
    const dx = tx - crab.x;
    const dy = ty - crab.y;
    const d = Math.hypot(dx, dy) || 1;
    crab.vx += ((dx / d) * speed - crab.vx) * Math.min(1, dt * 3);
    crab.vy += ((dy / d) * speed - crab.vy) * Math.min(1, dt * 3);
    crab.x += crab.vx * dt;
    crab.y += crab.vy * dt;
    if (p.mode === 'foot' && dPlayer < 52 && crab.pinchCd <= 0 && p.invuln <= 0) {
      crab.pinchCd = 1.4;
      p.invuln = 1.3;
      state.hearts -= 1;
      sfx.pinch();
      burst(state, p.x, p.y - 20, '#e84a5f', 12);
      const push = Math.atan2(p.y - crab.y, p.x - crab.x);
      p.vx += Math.cos(push) * 330;
      p.vy += Math.sin(push) * 330;
      if (state.hearts <= 0) {
        state.hearts = 5;
        p.x = PLAYER_START.x;
        p.y = PLAYER_START.y;
        setBanner(state, 'Washed up in Port Saffron', 'The crabs win this round — sail again, keeper');
      } else {
        setBanner(state, 'Pinched!', 'Sprint (Shift) past the crabs, or give them room');
      }
    }
  }
}

function updateAmbient(dt) {
  state.dayT = (state.dayT + dt / 300) % 1;
  state.weatherTimer -= dt;
  if (state.weatherTimer <= 0) {
    state.weatherTimer = 45 + Math.random() * 55;
    state.rainTarget = Math.random() < 0.3 ? 0.85 : 0;
    if (state.rainTarget > 0) setBanner(state, 'A squall rolls in', 'Rain over the archipelago — the beacons matter now');
  }
  state.rain += ((state.rainTarget || 0) - state.rain) * Math.min(1, dt * 0.5);
  state.gullTimer -= dt;
  if (state.gullTimer <= 0) {
    state.gullTimer = 7 + Math.random() * 9;
    if (!state.title) sfx.gull();
  }
  for (const bird of state.birds) {
    bird.a += dt * bird.speed;
    bird.x = bird.cx + Math.cos(bird.a) * bird.r;
    bird.y = bird.cy + Math.sin(bird.a) * bird.r * 0.55;
  }
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.gravity || 0) * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.banner) {
    state.banner.life -= dt;
    if (state.banner.life <= 0) state.banner = null;
  }
  // Chimney smoke over the village.
  if (Math.random() < dt * 3) {
    state.particles.push({
      x: 760 + Math.random() * 480, y: 2620 + Math.random() * 300,
      vx: 14, vy: -34, life: 1.6, size: 5, color: 'rgba(240,240,245,0.5)', gravity: -8,
    });
  }
  // Volcano smoke.
  if (Math.random() < dt * 5) {
    state.particles.push({
      x: 4462 + (Math.random() - 0.5) * 40, y: 880,
      vx: 22, vy: -52, life: 2.2, size: 7, color: 'rgba(90,80,85,0.45)', gravity: -6,
    });
  }
}

function updatePickups() {
  for (const pickup of state.pickups) {
    if (pickup.taken) continue;
    if (state.player.mode === 'boat' && pickup.kind !== 'coin') continue;
    const reach = state.player.mode === 'boat' ? 78 : 46;
    if (Math.hypot(state.player.x - pickup.x, state.player.y - pickup.y) < reach) {
      collectPickup(state, pickup);
    }
  }
}

function update(dt) {
  state.time += dt;
  if (state.shotMode) {
    for (const bird of state.birds) {
      bird.a += dt * bird.speed;
      bird.x = bird.cx + Math.cos(bird.a) * bird.r;
      bird.y = bird.cy + Math.sin(bird.a) * bird.r * 0.55;
    }
    for (const p of state.particles) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    state.particles = state.particles.filter((p) => p.life > 0);
    updatePrompt();
    return;
  }
  if (state.title) {
    // Slow pan across the sea behind the title.
    state.camera.x = 1500 + Math.sin(state.time * 0.05) * 520;
    state.camera.y = 2150 + Math.cos(state.time * 0.04) * 420;
    state.player.moving = false;
    updateAmbient(dt);
    return;
  }
  if (wasPressed('m')) state.mapOpen = !state.mapOpen;
  if (wasPressed('escape')) {
    if (state.mapOpen) state.mapOpen = false;
    else state.paused = !state.paused;
  }
  if (wasPressed('p')) state.paused = !state.paused;
  if (wasPressed('h')) {
    setBanner(state, 'Keeper\u2019s handbook', 'WASD move · E interact · M chart · Shift sprint · click to travel');
  }
  if (state.paused) return;
  if (wasPressed('e') || wasPressed(' ')) interact();
  if (!state.mapOpen && !state.dialog && !state.festival) {
    if (state.player.mode === 'boat') updateBoat(dt);
    else updateFoot(dt);
    updateCrabs(dt);
    updatePickups();
  }
  state.player.invuln = Math.max(0, state.player.invuln - dt);
  updateAmbient(dt);
  updatePrompt();
  // Camera follows with lookahead, so the horizon and landmarks lead.
  const focus = focusPoint();
  const lookX = focus.x + (focus.vx || 0) * 0.42;
  const lookY = focus.y + (focus.vy || 0) * 0.42;
  state.camera.x += (lookX - state.camera.x) * Math.min(1, dt * 3.4);
  state.camera.y += (lookY - state.camera.y) * Math.min(1, dt * 3.4);
  const targetZoom = state.player.mode === 'boat' ? 0.68 : 0.88;
  state.zoom += (targetZoom - state.zoom) * Math.min(1, dt * 2.2);
  state.stickView = input.stick.active ? input.stick : null;
  input.touchButtons = state.touchButtons || [];
}

function draw() {
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  drawWorld(ctx, state);
  if (state.title) drawTitle(ctx, state);
  else drawHud(ctx, state);
  if (state.paused && !state.title) {
    ctx.fillStyle = 'rgba(10,16,34,0.55)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.fillStyle = '#ffe9b8';
    ctx.font = '700 44px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Paused', VIEW.w / 2, VIEW.h / 2);
    ctx.font = '18px Georgia, serif';
    ctx.fillStyle = '#d9e4f5';
    ctx.fillText('P or Esc to resume · M chart · H handbook', VIEW.w / 2, VIEW.h / 2 + 42);
    ctx.textAlign = 'left';
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (wasPressed('enter') && state.title) { initAudio(); startGame(); }
  if (wasPressed('n')) setMuted(!isMuted());
  update(dt);
  draw();
  endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Small handle for automated play-testing in a headless browser.
window.__tidebound = {
  get state() { return state; },
  quest: () => currentQuest(state),
  stage: stageShot,
  interact,
};
