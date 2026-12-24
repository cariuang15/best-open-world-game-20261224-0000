// The task chain and conversations: who needs what, where the route leads,
// and what happens when the keeper arrives. Pure state transitions —
// main.js calls in, render.js shows the result.

import { DIALOG, QUESTS } from './config.js';
import { sfx } from './audio.js';

export function currentQuest(state) {
  return QUESTS[state.quest] || null;
}

export function setBanner(state, text, sub = '') {
  state.banner = { text, sub, life: 4.2 };
}

export function advanceQuest(state, bannerText, bannerSub) {
  state.quest = Math.min(QUESTS.length - 1, state.quest + 1);
  const quest = currentQuest(state);
  setBanner(state, bannerText || quest.title, bannerSub || quest.task);
  sfx.quest();
}

export function openDialog(state, npc) {
  const lines = dialogFor(state, npc);
  state.dialog = { npcId: npc.id, name: npc.name, lines, index: 0 };
  sfx.talk();
}

export function dialogFor(state, npc) {
  if (npc.id === 'mara') {
    if (state.quest === 0) return DIALOG.mara;
    if (state.quest >= 6 && !state.festivalShown) {
      return [
        'Keeper Mara: Look at them burn — Gullrock, Ember, Chapel. The whole sea can find its way home.',
        'The festival is yours, keeper. Dance, then sail wherever the chart calls you.',
      ];
    }
    return ['Keeper Mara: The chart (M) never lies. Follow the gold route, and mind the crabs.'];
  }
  if (npc.id === 'tomas') {
    if (state.quest === 2) {
      return [`Fisher Tomas: ${state.shells} of 3 star shells so far. They shine pink on the Verdant shore.`];
    }
    if (state.quest === 3) {
      return [
        'Fisher Tomas: Three star shells! A fair trade — here is the ember crystal.',
        'Carry it east to Ember Isle and light the beacon. The crabs guard it, after their fashion.',
      ];
    }
    if (state.quest > 3) return ['Fisher Tomas: The crystal glows warmer the nearer the beacon. Sail safe.'];
    return DIALOG.tomas;
  }
  return DIALOG[npc.id] || [`${npc.name}: Fair winds, keeper.`];
}

// Called when a dialog closes: story beats land here, once.
export function closeDialog(state) {
  const npcId = state.dialog ? state.dialog.npcId : null;
  state.dialog = null;
  if (npcId === 'mara' && state.quest === 0) {
    state.hasOil = true;
    advanceQuest(state, 'Lantern oil received', 'Sail north to Gullrock — board your boat at the harbour (E)');
  } else if (npcId === 'mara' && state.quest >= 6 && !state.festivalShown) {
    state.festivalShown = true;
    state.festival = true;
    state.quest = 7;
    sfx.festival();
    spawnFireworks(state);
  } else if (npcId === 'tomas' && state.quest === 3) {
    state.hasCrystal = true;
    advanceQuest(state, 'Ember crystal received', 'Sail east to Ember Isle and light the second beacon');
  }
}

export function lightBeacon(state, landmark) {
  state.beaconsLit.add(landmark.id);
  sfx.beacon();
  burst(state, landmark.x, landmark.y - 170, '#ffd34d', 42);
  burst(state, landmark.x, landmark.y - 170, '#fff3d6', 26);
  if (landmark.id === 'beacon-gull' && state.quest === 1) {
    advanceQuest(state, 'Gullrock Beacon lit', 'Now gather 3 star shells on Verdant Cay, to the east');
  } else if (landmark.id === 'beacon-ember' && state.quest === 4) {
    advanceQuest(state, 'Ember Beacon lit', 'Sail south to the Sunken Chapel for the third light');
  } else if (landmark.id === 'beacon-chapel' && state.quest === 5) {
    advanceQuest(state, 'Chapel Beacon lit', 'All three burn — return to Port Saffron for the festival');
  } else {
    setBanner(state, `${landmark.name} lit`, `${state.beaconsLit.size} of 3 beacons burning`);
  }
}

export function collectPickup(state, pickup) {
  pickup.taken = true;
  if (pickup.kind === 'coin') {
    state.coins += 1;
    sfx.coin();
    burst(state, pickup.x, pickup.y, '#ffd34d', 14);
  } else {
    state.shells += 1;
    sfx.pickup();
    burst(state, pickup.x, pickup.y, '#ffb7d5', 16);
    if (state.quest === 2) {
      if (state.shells >= 3) {
        advanceQuest(state, 'Three star shells', 'Bring them to Fisher Tomas on the west shore');
      } else {
        setBanner(state, `Star shell ${state.shells} of 3`, 'They shine pink along the Verdant shore');
      }
    }
  }
}

export function burst(state, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 170;
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 70,
      life: 0.7 + Math.random() * 0.8, size: 2 + Math.random() * 3.6, color, gravity: 150,
    });
  }
}

export function spawnFireworks(state) {
  const colours = ['#ffd34d', '#e86a92', '#4fc3c7', '#7ac74f', '#b388e8'];
  for (let i = 0; i < 7; i++) {
    burst(
      state,
      state.player.x + (Math.random() - 0.5) * 900,
      state.player.y - 320 - Math.random() * 220,
      colours[i % colours.length],
      46,
    );
  }
}
