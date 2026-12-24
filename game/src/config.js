// Tidebound — the Lantern Archipelago: world data.
// One open sea, six named islands, three dark beacons, and a route that
// crosses the whole map on foot and by sail.

export const WORLD = { w: 5200, h: 3800 };
export const VIEW = { w: 1280, h: 720 };

// Islands are ellipses with a wobbled rim; `kind` drives terrain and scatter.
export const ISLANDS = [
  { id: 'saffron', name: 'Port Saffron', x: 980, y: 2880, rx: 640, ry: 440, kind: 'village', seed: 11 },
  { id: 'gullrock', name: 'Gullrock', x: 1080, y: 920, rx: 450, ry: 370, kind: 'rock', seed: 23 },
  { id: 'verdant', name: 'Verdant Cay', x: 2680, y: 1120, rx: 700, ry: 480, kind: 'forest', seed: 37 },
  { id: 'ember', name: 'Ember Isle', x: 4280, y: 920, rx: 570, ry: 450, kind: 'volcano', seed: 41 },
  { id: 'chapel', name: 'Sunken Chapel', x: 4380, y: 2780, rx: 610, ry: 460, kind: 'ruins', seed: 53 },
  { id: 'atoll', name: 'Palm Atoll', x: 2620, y: 3020, rx: 540, ry: 370, kind: 'atoll', seed: 67 },
  { id: 'pearl', name: 'Pearl Islet', x: 1920, y: 2050, rx: 210, ry: 160, kind: 'atoll', seed: 71 },
  { id: 'turtle', name: 'Turtleback', x: 3520, y: 1980, rx: 240, ry: 175, kind: 'forest', seed: 83 },
  { id: 'skerry', name: 'Widow Skerry', x: 1780, y: 620, rx: 175, ry: 140, kind: 'rock', seed: 97 },
];

// Landmarks pull the eye across the water; beacons are the spine of the task.
export const LANDMARKS = [
  { id: 'beacon-gull', kind: 'beacon', name: 'Gullrock Beacon', x: 1080, y: 800, island: 'gullrock' },
  { id: 'beacon-ember', kind: 'beacon', name: 'Ember Beacon', x: 4280, y: 760, island: 'ember' },
  { id: 'beacon-chapel', kind: 'beacon', name: 'Chapel Beacon', x: 4380, y: 2620, island: 'chapel' },
  { id: 'windmill', kind: 'windmill', name: 'Verdant Windmill', x: 2680, y: 950, island: 'verdant' },
  { id: 'volcano', kind: 'volcano', name: 'Mount Cinder', x: 4460, y: 1050, island: 'ember' },
  { id: 'chapel-arch', kind: 'arch', name: 'Drowned Arch', x: 4200, y: 2920, island: 'chapel' },
  { id: 'market', kind: 'market', name: 'Atoll Market', x: 2620, y: 2980, island: 'atoll' },
  { id: 'harbour', kind: 'harbour', name: 'Saffron Harbour', x: 1420, y: 2980, island: 'saffron' },
];

export const HOUSES = [
  // Port Saffron village
  { x: 760, y: 2720, c: '#e8b04b', roof: '#b5502e' }, { x: 930, y: 2660, c: '#f2e3c6', roof: '#7a4a8c' },
  { x: 1120, y: 2740, c: '#d97b4f', roof: '#8c3b2e' }, { x: 820, y: 2960, c: '#f2e3c6', roof: '#2e7d74' },
  { x: 1080, y: 2980, c: '#e8b04b', roof: '#b5502e' }, { x: 640, y: 2880, c: '#cfe3d8', roof: '#5b7d4f' },
  { x: 1240, y: 2900, c: '#f2e3c6', roof: '#b5502e' },
  // Palm Atoll market huts
  { x: 2380, y: 2900, c: '#f2e3c6', roof: '#c98a3d' }, { x: 2860, y: 2920, c: '#e8b04b', roof: '#2e7d74' },
  { x: 2520, y: 3160, c: '#d97b4f', roof: '#8c3b2e' }, { x: 2780, y: 3140, c: '#cfe3d8', roof: '#c98a3d' },
  // Verdant Cay cottages
  { x: 2380, y: 1240, c: '#f2e3c6', roof: '#5b7d4f' }, { x: 2980, y: 1280, c: '#e8b04b', roof: '#7a4a8c' },
];

export const NPCS = [
  { id: 'mara', name: 'Keeper Mara', role: 'Beacon keeper', x: 980, y: 2840, c: '#7a4a8c', hat: '#e8b04b' },
  { id: 'tomas', name: 'Fisher Tomas', role: 'Shell fisher', x: 2160, y: 1300, c: '#2e7d74', hat: '#d97b4f' },
  { id: 'pip', name: 'Pip', role: 'Harbour runner', x: 1300, y: 2920, c: '#b5502e', hat: '#f2e3c6' },
  { id: 'sana', name: 'Sana', role: 'Spice trader', x: 2620, y: 3060, c: '#c98a3d', hat: '#7a4a8c' },
  { id: 'elder', name: 'Elder Wren', role: 'Chapel warden', x: 4240, y: 2820, c: '#5b7d4f', hat: '#e8b04b' },
  { id: 'bo', name: 'Bo', role: 'Crab watcher', x: 4080, y: 1080, c: '#8c3b2e', hat: '#2e7d74' },
];

// The task chain: every stage names a place, a route and a reason to cross.
export const QUESTS = [
  { title: 'The dark beacons', task: 'Talk to Keeper Mara in Port Saffron', x: 980, y: 2840, place: 'Port Saffron' },
  { title: 'First light', task: 'Sail north and light the Gullrock Beacon', x: 1080, y: 800, place: 'Gullrock' },
  { title: 'Star shells', task: 'Gather 3 star shells on Verdant Cay', x: 2680, y: 1120, place: 'Verdant Cay' },
  { title: 'A fisher\u2019s price', task: 'Bring the shells to Fisher Tomas', x: 2160, y: 1300, place: 'Verdant Cay shore' },
  { title: 'Second light', task: 'Sail east and light the Ember Beacon', x: 4280, y: 760, place: 'Ember Isle' },
  { title: 'Third light', task: 'Sail south and light the Chapel Beacon', x: 4380, y: 2620, place: 'Sunken Chapel' },
  { title: 'The festival of lights', task: 'Return to Port Saffron for the festival', x: 980, y: 2880, place: 'Port Saffron' },
  { title: 'Keeper of the archipelago', task: 'Free roam: find every coin and shell', x: 2620, y: 3020, place: 'Palm Atoll' },
];

export const DIALOG = {
  mara: [
    'Keeper Mara: Three beacons went dark in the storm, and the mail boats will not cross without them.',
    'Take my lantern oil. Sail north to Gullrock first — follow the dotted route on your chart (M).',
    'Press E at your boat to board, WASD to sail, E again at a shore to step off. Good wind, keeper.',
  ],
  tomas: [
    'Fisher Tomas: Star shells wash up on Verdant Cay. Three of them, and the ember crystal is yours.',
    'The crystal lights the Ember Beacon. Mind the crabs up there — they pinch first, ask later.',
  ],
  pip: ['Pip: The chart (M) shows every island. The gold star is where your task waits.'],
  sana: ['Sana: Palm Atoll sells saffron, rope and gossip. The gossip is free.'],
  elder: ['Elder Wren: The chapel bell rings under the water when all three beacons burn.'],
  bo: ['Bo: Crabs! Big ones. Sprint (Shift) past them, or give them a wide berth.'],
};

export const SHELL_SPOTS = [
  { x: 2320, y: 980 }, { x: 2680, y: 1380 }, { x: 3050, y: 1020 },
  { x: 1920, y: 2050 }, { x: 2620, y: 3260 }, { x: 4380, y: 3020 },
  { x: 760, y: 3120 }, { x: 3520, y: 1980 },
];

export const COIN_SPOTS = [
  { x: 1080, y: 1080 }, { x: 1780, y: 620 }, { x: 1920, y: 1980 }, { x: 2680, y: 820 },
  { x: 3520, y: 1900 }, { x: 4280, y: 1120 }, { x: 4200, y: 2620 }, { x: 2620, y: 2820 },
  { x: 640, y: 2680 }, { x: 3160, y: 1420 }, { x: 3980, y: 2780 }, { x: 2280, y: 3120 },
  { x: 1320, y: 1760 }, { x: 3680, y: 2620 },
];

export const PLAYER_START = { x: 980, y: 2920 };
export const BOAT_START = { x: 1660, y: 2980, angle: -0.4 };
