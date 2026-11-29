# rivetfall

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/SSudhanshu0078/rivetfall/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/SSudhanshu0078/rivetfall/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

**Rivetfall** is a 2D physics sandbox about building things and watching them hold, fly or fall
apart. Bolt timber, steel, road deck, rope and springs between joints; add wheels, motors,
balloons, thrusters and hydraulic pistons; drop crates, stone, boulders, bombs and TNT. Press Space and the yard
runs: every beam carries a real load, glows as it nears its strength, and snaps when it passes it.

![The Free Yard: a rocket buggy jumping off the ledge, a balloon sky-crane, a piston catapult and a chimney blown apart in mid-fall](screenshots/1-yard-chimney-down.jpg)

## Contracts

| Contract | Kind | The job |
| --- | --- | --- |
| Brackwater Gorge | Bridge | Bridge the gorge so the Ridley & Sons truck crosses with its crate |
| Kestrel Mesa | Flight | Fly a cargo box over a canyon on balloons and thrusters and land it on a pad |
| Old Mill Chimney | Demolition | Fell a stone chimney into the rubble yard without hitting the signal house |
| Scree Hill Rally | Vehicle | Build a car round the driver's seat and drive it to the summit |
| Free Yard | Sandbox | No goal, no budget, every tool, and spawning works while it runs; its sample is a piston catapult |

Each paid contract has a budget and three stars (finish it, finish it cheaply, finish it well),
and a foreman's **Sample** design that wins it.

## Controls

| | |
| --- | --- |
| Drag from a joint | build a beam (click-click to chain; Shift places off the grid) |
| `1`–`9`, `0`, `Q E B F T G Del` | pick a tool |
| `Space` / `R` | run or stop / retry |
| `A` `D` (arrows) | drive motor wheels |
| `W` / `S` | fire thrusters / vent balloons |
| `H` | pistons out / in |
| `X` | detonate TNT |
| `V` `M` `N` | stress view, slow motion, sound |
| Right-drag, wheel | pan, zoom |
| `Ctrl+Z` / `Ctrl+Y` | undo / redo |

## How it works

The simulation is written from scratch in `game/src/physics/`: point masses joined by links,
stepped with small-step XPBD (20 sub-steps a frame). A link's force comes straight from its XPBD
multiplier, so the stress you see is the load the solver carries. Contacts treat nodes as circles,
links as capsules and terrain as solid polygons, with Coulomb friction. A piston is a link whose rest length the solver walks out to 1.7 times and back
a little every sub-step, speeding up and slowing down like a ram, so it can throw a catapult arm
without hammering its own frame apart. The stress view (`V`) colours every member by the share of
its strength it carries. Blasts push, shatter
nearby blocks and break mortar, so a chimney falls toward the side you cut; each one throws a
flash, a rising fireball, a shock ring and a dust ring. Anything moving fast leaves a short speed
streak (`render/motionTrails.js`), drawn from the live node velocities. Sound is synthesised
with Web Audio; there are no image or audio files.

## Run it

```sh
node serve.ts    # then open http://localhost:8080
```

`node tools/contract-check.mjs` runs every contract headlessly with its sample design and
prints the result; `node tools/physics-check.mjs` checks the engine; `node tools/shoot.mjs`
retakes the screenshots in headless Chrome.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
