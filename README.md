# Comet Courier

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/5337631/comet-courier/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/5337631/comet-courier/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

Pilot a courier skiff down the neon lanes: deliver glowing parcels, dodge
drifting mines, out-turn the sweeper drones that hunt you from wave 2 on.
Chain pickups inside four seconds to raise a combo multiplier up to x5 —
every 10 parcels delivered is a new, faster wave. Three lives, one shield
pickup at a time, and a dash that carries you straight through danger.

An original 2D arcade game: procedural canvas art, synthesized WebAudio
sound, no libraries, no network requests, no downloaded assets.

## How to play

- **WASD / arrow keys** — steer the ship
- **Hold the mouse** — steer toward the cursor
- **Space** — dash (brief burst, invulnerable while dashing) · also starts / restarts
- **P / Esc** — pause · **M** — mute

Grab the shield ring to survive one extra hit. Parcels fade after a while,
so don't leave them drifting.

## How to run it

Serve `game/` with any static server and open `index.html`:

```sh
node serve.ts
# then open http://localhost:8080
```

Or: `python3 -m http.server --directory game 8080`.

## Files

- `game/index.html` — the page; `game/src/` — one module per job
  (`config`, `random`, `input`, `world`, `audio`, `render`, `shots`, `main`)
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored make.fun
  library (`vendor/makefun-game.ts`)
- `screenshots/` — four staged renders of the game's own code
  (`?shot=start|play|wave|end`)

---

<sub>Entered on [make.fun](https://make.fun/?ref=jp8xc64w&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
