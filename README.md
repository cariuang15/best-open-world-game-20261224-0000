# Tidebound — The Lantern Archipelago

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/cariuang15/best-open-world-game-20261224-0000/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/cariuang15/best-open-world-game-20261224-0000/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

A complete open world game in plain canvas, built for the make.fun bounty
**best-open-world-game-20261224-0000**. One open sea, six named islands and
three dark beacons: walk the villages and ruins on foot, sail between
islands in your own boat, follow the dotted gold route on the chart, talk to
the islanders, gather star shells, dodge pinching crabs, and relight every
beacon before the festival. No libraries, no network, no external assets —
all art is drawn in code and every sound is synthesised with WebAudio.

## Play

```sh
node serve.ts          # then open http://localhost:8080
```

Or open `game/index.html` in any modern browser.

| Control | Keys |
| --- | --- |
| Walk / sail | WASD or arrow keys, or click / tap a destination |
| Talk, board, step ashore, light a beacon | E or Space |
| Sprint / catch the wind | Shift |
| Chart (full map with route and landmarks) | M |
| Handbook | H |
| Pause | P or Esc |
| Mute | N |

Touch: left-side stick to move, on-screen E and MAP buttons.

## The world

- **Port Saffron** — harbour village where Keeper Mara gives you the lantern oil
- **Gullrock** — pine-and-boulder island with the first beacon
- **Verdant Cay** — forest, windmill, cottages and star shells
- **Ember Isle** — Mount Cinder, lava cracks, crabs and the second beacon
- **Sunken Chapel** — drowned arch, broken pillars and the third beacon
- **Palm Atoll** — market stalls, bunting and spice traders
- Plus Pearl Islet, Turtleback and Widow Skerry to discover

A day–night cycle, passing squalls, gulls, a compass, a minimap chart and a
full-screen chart with the route to your current task keep the whole
archipelago readable at a glance. The task chain crosses the entire map:
oil, first light, three shells, an ember crystal, second light, third
light, and the festival of lights — then free roam for every coin and shell.

## How it works

- `game/src/config.js` — islands, landmarks, islanders, the task chain, pickups
- `game/src/world.js` — coastline maths, elevation, seeded scatter, shore finding
- `game/src/quests.js` — dialog, task transitions, beacon lighting, rewards
- `game/src/render.js` — sea, islands, landmarks, keeper, boat, chart, HUD
- `game/src/input.js` — keyboard, click-to-travel and touch stick
- `game/src/audio.js` — synthesised waves, gulls, pickups and the beacon chord
- `game/src/main.js` — game loop, walking, sailing, crabs, weather, camera
  (zoomed out under sail so landmarks frame the distance), and deterministic
  `?shot=cover|village|map|night` staging for `screenshots/` (see `shots.json`)

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored make.fun library.
