[![make.fun](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/c/best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/ayangg88/best-flight-game-20261126-0057-v3-aurora/reward.svg)](https://make.fun/c/best-flight-game-20261126-0057)

# Aurora Night Rescue

A STOL bush plane with a searchlight over snow and sea ice at night. Fly three
missions under a bright aurora borealis: rescue stranded researchers, tour
glowing rings, and land on a flare-lit frozen-lake runway in a crosswind.

Made for the make.fun **best flight game** bounty. Play it free in a desktop
browser — no install, no network, no account. Referral code: `ye9vf8mj`.

## How to play

Open `game/index.html` (or run `node serve.ts` and visit http://localhost:8080).

| Key | Action |
| --- | --- |
| W / S | Throttle up / down |
| ↑ / ↓ | Pitch up / down |
| ← / → | Bank left / right |
| A / D | Rudder |
| Space | Brake |
| V | Chase / cockpit view |
| L | Searchlight on / off |
| P | Pause |
| M | Mute |
| R | Restart |
| 1 / 2 / 3 | Choose mission |
| Enter | Start |

## Missions

1. **Aurora Rescue** — drop supplies to 3 stranded researcher camps. Slow pass
   below 80 kt, under 150 m, with the searchlight on. Watch the fuel gauge.
2. **Northern Lights Tour** — fly all 8 glowing rings under the aurora, in order.
3. **Ice Runway Landing** — land gently on the flare-lit North Ice Runway in a
   crosswind. Touch down under 70 kt, on the strip.

Fuel burns with throttle; refuel by stopping on either runway. Wind gusts push
the plane around — mind the crosswind on final. Stall below 45 kt and you sink;
come down too hard and you crash. Best completion times are saved locally.

## What is inside

- `game/src/config.js` — world layout, runways, camps, rings, wind, terrain maths
- `game/src/flight.js` — the pure flight model (throttle, pitch/bank, rudder, brake, stall)
- `game/src/world.js` — arctic night world: terrain, aurora shaders, village, floes, runways, rings, snow
- `game/src/plane.js` — the STOL bush plane: high wing, skis, propeller, searchlight
- `game/src/hud.js` — glass HUD and the six glowing cockpit dials
- `game/src/audio.js` — procedural WebAudio: engine drone, wind, chimes
- `game/src/input.js` — keyboard input
- `game/src/shots.js` — the four deterministic screenshot poses (`?shot=takeoff|cruise|village|cockpit`)
- `game/src/main.js` — game loop, cameras, missions, crash/landing, pause and title screens
- `game/vendor/three.module.min.js` — Three.js r160 (vendored library)

Screenshots in `screenshots/` are real renders of this game's own code.
