# AGENTS.md

Instructions for AI agents and people working in this repository.

## Git: always push to main

- **Always commit to `main` and push to `origin main`.** No feature branches and no pull requests, unless the owner asks for one.
- Run `npm run build` before you push. Every push to `main` deploys to GitHub Pages.
- If the push is rejected, run `git pull --rebase origin main` and push again. Never force-push.
- The title screen shows the latest commit's date and subject as "Last update". Write the subject so that a player understands it.
- After pushing, check the deploy: `gh run watch` or `gh run list --limit 1`.

Live site: <https://krugou.github.io/thehuntfortheredcoffeemachine2/>

## Commands

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies |
| `npm run dev` | Dev server on <http://localhost:3334> |
| `npm run dev:vr` | HTTPS dev server on the local network, for testing on a headset |
| `npm run build` | Production build into `dist/` |
| `npm run assets [path]` | Rebuild `public/models` from a checkout of the original game |

## Layout

- `src/game/game.js`: game state, floors, items, shots, HUD
- `src/game/world.js`: loads a floor, collision (BVH), kickable doors, the boss arena
- `src/game/nav.js`: walkable grid and pathfinding. Everything is placed on this grid, so it is always reachable
- `src/game/rooms.js`: room numbers, names and shapes, read from the original's floor plan drawings
- `src/game/traced.js`, `walls.js`: floors 2 and 5 are built from walls and doors traced from the drawings (floor 6 gets its missing partitions the same way). To change a wall, edit its line in `traced.js`; the plan, routes and furniture follow
- `src/game/specials.js`: what the special rooms do, the side job, room signs. `plan.js`: draws the floor plan
- `src/game/dressing.js`: floors, furniture, posters, neon, crime scene and guide lines for each room, drawn in code and placed from the seed. `Nav.tryClose` refuses furniture that would cut off part of a floor
- `src/game/lift.js`, `transit.js`: the lift cab, the ride between floors, and the climb. `stairwell.js`: stairwells D and E as they stand on each floor
- `src/game/roof.js`: the roof beside floor 6 and its ventilation room. `cut.js`: cuts doorways (`holes` in `traced.js`) into the original wall models
- `src/game/actors.js`, `boss.js`: the machine, mimics, chairs, printers and the final boss
- `src/game/recipes.js`, `ghost.js`: the upgrade that every beaten machine drops, and the player's best run on a hunt, kept in local storage
- `src/game/player.js`, `input.js`: movement; keyboard and mouse, touch, gamepad and WebXR
- `src/game/text.js`: the script, floor twists and power-up names. Tone: film noir detective story. The detective narrates in the past tense (`CASE`), the machine taunts (`TAUNTS`). Goals and tips stay plain, so players know what to do
- `tools/bot.js`: plays the whole game by itself. `tools/look.js`: puts the camera in a room. `tools/runs.js`: several hunts, by lift or stairs. `tools/reach.js`: every room and stairwell can be walked to. `tools/climbs.js`: every climb, and lift 4. `tools/sheet.js`: contact sheets of every room, the floor from above, and a flicker finder; use it after changing walls, floors or decals. `tools/overlap.js`: finds text that covers other text on a phone. `tools/extras.js`: printers, recipes and streaks on every floor. `tools/stage.js`, `tools/transit.js`: jump to a floor, a ride or a climb

## Rules of thumb

- The game must stay fully playable with only a keyboard and mouse. VR, touch and gamepad are extras.
- Keep asset paths relative (`./models/…`). The site is served from a sub-path.
- Use the seeded `rng` for anything that decides a floor's layout. The same seed must give everyone the same hunt.
- Flashing and shaking effects must respect the "Reduce shaking and swaying" setting (`player.calm`).
- After gameplay changes, run the bot in the dev server's console:
  `const {runBot} = await import('/tools/bot.js'); await runBot(hunt)`
