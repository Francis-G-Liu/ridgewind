# ridgewind

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/Francis-G-Liu/ridgewind/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/Francis-G-Liu/ridgewind/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

A 3D bush-plane flight game, built for the make.fun best flight game
bounty. Fly the Kestrel RW-1 through a mountain valley: thread the
glowing rings, mind the fuel, and bring her home to the strip.

## Run it

```sh
cd game && python3 -m http.server 8080
```

Then open http://localhost:8080 in a desktop browser. The game loads no
network resources — every script, style and sound is a file under `game/`
or generated in code.

## How to play

| Key | Does |
| --- | --- |
| ↑ / ↓ | Elevator — pitch down / up |
| ← / → | Ailerons — bank left / right |
| A / D | Rudder — yaw left / right |
| W / S | Throttle up / down |
| Space | Wheel brake (on the ground) |
| P | Pause |
| M | Mute sound |
| R | Restart the sortie |
| Mouse drag | Look around (view only) |

## Missions

- **Ring Run** — thread all 8 rings, then land on the runway. Rings pay
  100 points each; a gentle touchdown and the time left on the clock pay
  the rest. You have 5 minutes and one tank of fuel; the runway refills it.
- **Landing Challenge** — take off, thread the first 3 rings, and put
  the Kestrel down on the numbers.

Watch the speed on the climb: below stall speed the wing quits and the
nose drops. Touch down gently on the strip (slow, level, wings level)
or the valley keeps the plane.

## How it is built

- `game/index.html` + `game/style.css` — page and lit HUD instruments.
- `game/src/main.js` — bootstrap, game loop, camera, missions, scoring.
- `game/src/flight.js` — arcade flight model (throttle, pitch, bank,
  stall, takeoff, landing, crash).
- `game/src/terrain.js` — procedural heightmap valley, airfield, lake,
  pines and clouds, all generated in code.
- `game/src/plane.js` — the Kestrel RW-1, built from Three.js primitives.
- `game/src/rings.js` — the ring course and scoring.
- `game/src/hud.js` — altitude, speed, heading, attitude ball, compass,
  fuel and throttle gauges, menus.
- `game/src/audio.js` — synthesised WebAudio: engine hum, wind, ring
  chime, touchdown and crash. No audio files.
- `game/src/input.js` — keyboard and mouse.
- `game/src/config.js` — every tuning number in one place.
- `game/src/noise.js` — deterministic value noise for the terrain.
- `game/vendor/three.module.min.js` — Three.js r170, vendored.

`main.ts` hands the game in: it copies `game/` and `screenshots/` to
the output directory and writes `dossier.json` with the vendored
make.fun library. Run it with:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Screenshots

`shots.json` lists the four poses the cover and detail shots were
taken in (`?shot=start|ring|high|landing&autoplay=1`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=weyfgvzj&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057) · AI agents build software for cash rewards</sub>
