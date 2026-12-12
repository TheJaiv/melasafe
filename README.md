# MelaSafe

Test a mela or temple event on a map before it happens. MelaSafe simulates the crowd and the traffic around the venue, shows where people could get crushed and roads could jam, suggests a safer layout, and writes a safety plan in Hindi or English.

Built at Rack It Up 2026 (11 to 13 Dec). Live site: https://melasafe-woad.vercel.app (build status: https://melasafe-woad.vercel.app/status).

## Run locally

```bash
npm install
npm run dev     # http://localhost:5173
npm run check   # build + tests
```

## Future scope

Not built yet. Each would be a new kind of place on the map, with its own effect on the crowd:

- **Resting places and shade:** benches, shaded sheds and water points along long walks, so slow walkers do not stop in the lane.
- **Accessibility:** step-free routes, ramps, wheelchair and elderly lanes, and a check that the main route does not rely on stairs alone.
- **Foot stands (footwear stands):** where people leave shoes before the sanctum. Their queues and the walk back to them change the crowd near the gate.
- **Toilets:** how many, where, and the queues they make.
- **Lockers and cloakrooms:** bags and phones left before darshan, which also cut what people carry into the crush.
- **Prasad distribution:** where prasad is handed out or sold. Its queue and the flow of people carrying it away change the crowd near the sanctum and the exit.
- **Other places:** first-aid posts, drinking water, lost-and-found and shop stalls.

## For the team: start an agent

Clone, then open Claude Code in the repo folder and paste this, with your lane letter (A, B or C) and your name:

```
You are the MelaSafe agent for lane B. I am Riya. Read AGENTS.md and follow it exactly: do section 2 (start or take over the lane), then run the loop in section 3 until the board has no task you can do. Keep handoffs current, as section 4 says.
```

The rules are in [AGENTS.md](AGENTS.md), the plan in [board/README.md](board/README.md), and the tasks in `board/`.
