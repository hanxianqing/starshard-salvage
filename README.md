# starshard-salvage

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/hanxianqing/starshard-salvage/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/hanxianqing/starshard-salvage/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

Starshard Salvage — an original arcade shooter for the make.fun best-arcade-game bounty. Pilot the salvage skiff *Kestrel*: shoot the void creatures, catch the falling starshards, and graze danger to fill the DARE meter — a full meter earns a bomb.

## Run it

```sh
Serve game/ with any static server and open game/index.html in desktop Chrome. No build step, no network requests, all sound synthesised in code.
```

## How to play

- **Arrows / WASD or mouse** — fly the skiff (the mouse steers toward the pointer)
- **Space / Z / mouse hold** — fire
- **P** — pause · **R** — instant restart · **M** — mute

## The game

- 12 hand-shaped waves, then endless loops that get harder: 5 enemy types (Mote, Dart, Weaver, Splitter, Bulwark) with distinct behaviours, plus boss fights on waves 5 (Gorge Maw), 10 (Twin Maw) and 12 (The Hollow Star).
- Risk-reward scoring: kills build a combo multiplier up to x5, lost when you are hit; near misses pay bonus points and fill DARE.
- 5 power-ups: Spread Shot, Rapid Fire, Shield, Magnet, Bomb. Extra life at 20,000 / 50,000 / 100,000 points.
- Score across the top, lives counted in the top-left corner, wave number top-right; game over shows the final score.

`?seed=N` fixes the spawn pattern; `?shot=action|boss|title|end&seed=N` stages a deterministic screenshot scene.

## Hand in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
