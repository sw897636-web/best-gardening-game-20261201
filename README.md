# Copperpot Hollow — Make the best gardening game

[![competition](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/sw897636-web/best-gardening-game-20261201/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/sw897636-web/best-gardening-game-20261201/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)

A little garden game of planting, watering and harvest, built for the
[make.fun](https://make.fun/bounty/best-gardening-game-20261201-2200) bounty
"Make the best gardening game". Original art, sounds, names and code — no
libraries, no network requests, plain static files.

## Play

Serve it locally and open http://localhost:8080:

```
node serve.ts
```

Or open `game/index.html` directly from any static file server.

## How it plays

You tend six beds in Copperpot Hollow across 18 days and three seasons
(Spring, Summer, Autumn). Pick a seed (keys 1–4), click a bed to plant it,
water it with the can (W) every day so it grows, and harvest ripe crops for
coins. A crop pays double in its favourite season; rain waters every bed for
free. Reach 600 coins by the end of Day 18 to win the harvest feast.

Crops, all invented for this game:

- **Sunpear** — 2 days, loves Spring
- **Emberberry** — 3 days, loves Summer
- **Moonmelon** — 4 days, loves Autumn
- **Glimmeroot** — 5 days, loves Summer

Controls: mouse to click beds and shop rows, 1–4 seeds, W watering can,
Space end day, arrows + Enter to play keyboard-only, M mute, R restart after
the season ends.

## Layout

- `game/` — the playable game (plain HTML + ES modules, synthesized WebAudio
  sounds, no assets fetched over the network)
- `game/src/` — one job per file: `config` (crops, seasons, layout),
  `random` (seeded RNG), `state` (the rules), `seasons` (calendar, weather),
  `crops` (growth stages), `input` (mouse/keyboard, hit-testing), `audio`
  (synth SFX), `render` (all drawing), `shots` (deterministic screenshot
  states), `main` (boot + loop)
- `screenshots/` — real renders of the game's own code in a browser
- `main.ts` — Node 22 entrypoint: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see `LICENSE`.
