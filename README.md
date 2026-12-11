# MelaSafe

Test a mela or temple event on a map before it happens. MelaSafe simulates the crowd and the traffic around the venue, shows where people could get crushed and roads could jam, suggests a safer layout, and writes a safety plan in Hindi or English.

Built at Rack It Up 2026 (11 to 13 Dec). Live site: https://melasafe-woad.vercel.app (build status: https://melasafe-woad.vercel.app/status).

## Run locally

```bash
npm install
npm run dev     # http://localhost:5173
npm run check   # build + tests
```

## For the team: start an agent

Clone, then open Claude Code in the repo folder and paste this, with your lane letter (A, B or C) and your name:

```
You are the MelaSafe agent for lane B. I am Riya. Read AGENTS.md and follow it exactly: do section 2 (start or take over the lane), then run the loop in section 3 until the board has no task you can do. Keep handoffs current, as section 4 says.
```

The rules are in [AGENTS.md](AGENTS.md), the plan in [board/README.md](board/README.md), and the tasks in `board/`.
