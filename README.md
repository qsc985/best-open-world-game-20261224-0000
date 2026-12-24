[![Emberfall Vale — The Lantern Road on make.fun](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![Play Emberfall Vale — The Lantern Road](https://make.fun/badge/best-open-world-game-20261224-0000/play.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/qsc985/best-open-world-game-20261224-0000/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/qsc985/best-open-world-game-20261224-0000/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

# Emberfall Vale — The Lantern Road

A complete, original open-world game that plays offline in a desktop browser
from its own static files — no libraries, no network requests, every sprite
drawn and every sound synthesised in code.

The valley lantern has gone dark for the first time in forty winters. You are
Wren, courier of Brindleford. Cross the whole vale — Sable Pine Forest,
Lantern Market, the Ashen Ruins, Mirror Lake and snow-capped Frostpeak — on
foot or by cart, gather ember-motes, and relight the lantern at the Ember
Shrine.

## What's in the world

- **One continuous map** (3600×2600) with biomes: meadows, dark pine forest,
  sandy lakeshore, rocky heights and snow, plus a river, Mirror Lake,
  bridges and a real road network.
- **10 named landmarks** to discover, each with its own scenery and people.
- **A 6-quest story chain** with dialogue, quest markers and a live route
  line (Dijkstra over the road graph) drawn on the ground, the minimap and
  the full map.
- **On foot or by vehicle**: walk and run with stamina, or climb into
  Maren's cart (F) and drive — fast on roads, slower across fields, and
  carts do not swim.
- **Living details**: townsfolk who wander and talk, day/night cycle with
  glowing road lanterns, rain showers, a turning windmill and waterwheel,
  collectible ember-motes and apples, health/stamina, inventory, score,
  a victory screen and free-roam after the ending.

## How to play

Serve the `game/` folder with any static server and open `index.html`:

```bash
npx serve game        # or: python3 -m http.server -d game
```

| Key | Action |
|---|---|
| WASD / arrows | Move; in the cart, W/S drive and A/D steer |
| SHIFT | Run (drains stamina) |
| E | Talk to townsfolk, advance dialogue |
| F | Climb into / hop out of the cart |
| M | Full map of the vale with your route |
| Mouse click | Drop a personal waypoint pin |
| H / P | Help / pause |

Follow the yellow route through the six quests: meet Maren, gather
ember-motes in the pines, buy a storm-lantern at the market, find the
ember-key in the ruins, claim the First Ember on Frostpeak, and relight the
valley lantern at the shrine.

## Layout

- `game/index.html` + `game/src/*.js` — the game (config, world, player,
  quests, input, render, hud, audio, main), plain ES modules.
- `main.ts` — Node 22 entry program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` via `vendor/makefun-game.ts`.
- `screenshots/` — real renders of the game's own draw code
  (`?shot=cover|map|town|drive` stages each scene deterministically;
  `tools/render-shots.mjs` captures them with a headless browser).

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed; see `LICENSE`.
