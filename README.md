# Aurora Night Rescue

[![make.fun](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/c/best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/ayangg88/best-flight-game-20261126-0057-v3-aurora/reward.svg)](https://make.fun/c/best-flight-game-20261126-0057)

A night flight over the high Arctic in a little STOL bush plane. The sun never
comes up this far north in winter, so you fly by searchlight and starlight:
green aurora borealis ripples across the sky, ice floes drift on the dark
water, and a small fishing village glows on the shore. Your runways are frozen
lakes, marked out with flares, and the wind off the ice never sits still.

Referral code: `ye9vf8mj`

## How to play

No install and no network needed. Either open `game/index.html` straight in a
browser, or serve the folder locally:

```sh
node serve.ts
```

then visit <http://localhost:8080>.

## Controls

| Key | Does what |
| --- | --- |
| W / S | Throttle up / down |
| Arrow Up / Down | Pitch |
| Arrow Left / Right | Bank |
| A / D | Rudder |
| Space | Brake |
| V | Swap chase and cockpit views |
| L | Searchlight on / off |
| P | Pause |
| M | Mute |
| R | Restart the flight |

## Missions

1. **Aurora Rescue** — Three researcher camps are stranded out on the ice.
   Drop supplies to each one with a slow pass: under 80 knots, below 150
   metres, searchlight on, or the drop will not count.
2. **Northern Lights Tour** — Thread the plane through 8 glowing rings hung
   in the sky beneath the aurora.
3. **Ice Runway Landing** — Bring the plane down on the flare-lit frozen
   lake strip while a crosswind pushes you sideways.

## Under the hood

Built on Three.js r160, vendored under `game/vendor/` so the game runs fully
offline. Engine hum, wind and radio chatter are procedural WebAudio, made up
on the fly rather than sampled. A glass HUD keeps altitude, speed and heading
in view, and the cockpit view carries a lit six-dial panel for night flying.
