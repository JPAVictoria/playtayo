# PlayTayo

Build a two-player, split-screen climbing game for the web, played on one desktop keyboard and hosted on Vercel. You are starting from scratch.

## Design is yours
Create your own visual design: art style, colors, typography, characters, level look, menus, HUD, animation and sound. The only limits are that it is 2D (not 3D), readable in a half-width view, and original, with no copied game art or characters.

Before building, show me your design direction and a short build plan, and wait for my OK.

## Tech stack

| Part | Choice |
|---|---|
| Build tool | Vite |
| UI | React, JavaScript |
| Game | HTML5 Canvas 2D |
| Styling | Plain CSS |
| Sound | Web Audio API |
| Saved best time | `localStorage` |
| Hosting | Vercel |
| Visitor counter | Vercel Function and Upstash Redis |
| Analytics | Vercel Web Analytics |

Don't add Tailwind, TypeScript, Phaser or other libraries unless I ask.

Keep per-frame game values out of React state, run one game loop, and clean it up properly (React Strict Mode runs effects twice in development). Use a fixed physics timestep.

## Game rules
The numbers here are starting points for tuning.

**Controls**

| Action | Player 1 (left) | Player 2 (right) |
|---|---|---|
| Move | A / D | Left / Right |
| Jump, ready up | W | Up |
| Throw acorn if holding one, else drop through a branch | S | Down |

P or Esc pauses, M returns to the menu, R or Enter rematches.

**Flow:** title, mode, character select, match (about 1-2 minutes), winner screen, rematch.

**Animals:** Frog (jumps highest), Cat (wall-jumps off the edges of its view), Bunny (double jump), Monkey (climbs vines by holding jump). Players also pick a color and a hat.

**The climb:** two animals go up a giant tree with branches, moving logs and slippery leaves. Both players get the same layout, and every platform must be reachable by every animal.

**Modes**
- Time Race: fixed course, first to the nest wins, falling only costs time, best time is saved
- Last One Standing: endless tree, water rises and speeds up without trailing far behind the leader, branches shrink, first to get wet loses

**Sabotage:** players collect acorns (hold up to 2). A thrown acorn shows a warning over the rival, then drops on them, and can be dodged. A hit briefly stuns and knocks them off the branch, followed by short immunity.

## Build order
1. Movement and split screen
2. Time Race
3. Acorn sabotage
4. Last One Standing
5. All animals, customization, art and sound
6. Deploy (project name `playtayo`, Vite preset, output `dist`). Ask me first.
7. Visitor counter and analytics

## Visitor counter
Show "Visitors: N" on the title screen. It counts browsers, not unique people.

- I add the Upstash Redis database from the Vercel Marketplace, which sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`
- `api/visits.js` calls Redis over its REST API with `fetch`: `POST` increments `visits`, `GET` reads it, both return `{ count }`
- The app sends `POST` only if this browser has no `localStorage` flag, otherwise `GET`
- Hide the count if the request fails; the game must never wait on it
- Keep the token in environment variables, never in client code or git

I also turn on Vercel Web Analytics in the dashboard; add it using the current docs for Vite and React.

## How to work with me
- Keep it simple. This is a small personal project.
- Run the game in a browser and check it before saying something works.
