# AGENTS.md: how the MelaSafe agents work

Read this whole file at the start of every session. It is the same for every agent and every person.

MelaSafe lets mela and temple organisers test their event on a map before it happens. It simulates people walking and cars on the real roads around the venue, shows where crowds crush and roads jam, suggests a safer layout ("Fix it"), and writes a safety plan in Hindi or English. Since Fri 22:45 the main output is the **event plan**: how many people the place holds, where cars park (and how many will not fit), where banners, barricades and volunteers go, and when, printable and shareable on WhatsApp. The main user is anyone running an event at a housing society, temple, pandal or ground (see `board/DECISIONS.md`). The full product brief, with the architecture and constraints, is in `board/README.md`.

This is a 48-hour hackathon build (Rack It Up 2026). **Semi-finals: resubmit by Thu 17 Dec 2026, 10 PM IST (live link, repo, video, deck). Changes after that are not counted. The live site must keep working until Demo Day, Sun 20 Dec.** Three Claude Code agents run at once, on three laptops, and four people take turns running them. Git is the only thing the agents share. Anything another agent needs to know goes in the repo.

## 1. Lanes

Work is split into three lanes, so agents rarely edit the same files. A lane belongs to the repo, not to a person: anyone can run any lane.

| Lane | What | Folders it owns |
| --- | --- | --- |
| A | Simulation: crowd, traffic, score, Fix it, generator | `src/sim/`, `scripts/` |
| B | App: map, editor, playback, score card, compare, plan panel | `src/app/`, `src/App.tsx`, `src/index.css`, `src/main.tsx`, `index.html`, `public/` |
| C | AI, Adaption and status: advisor API, datasets, training, status page | `ai/`, `api/`, `src/status/`, `requirements.txt` |
| D | Proof and traffic: back-test, validation data, traffic plan (with lane A), deck and video | `src/shared/backtest.ts`, `docs/`, `src/sim/trafficPlan.ts`, `src/sim/ambulance.ts` |

**Shared files** are `src/shared/`, `package.json`, `package-lock.json`, `vite.config.ts`, `tsconfig*.json`, `AGENTS.md` and `board/README.md`. Change them only when your task says so. Keep each change small, and push it within 5 minutes so other agents build against it quickly. Never rename or remove a field in `src/shared/types.ts`. Add new fields as optional.

`board/LANES.md` says who is running each lane right now.

## 2. Starting a session (first time, or taking over)

```bash
git pull --rebase
git config core.hooksPath .githooks   # blocks pushes that break the build
npm install
```

1. Read `board/DECISIONS.md`. It overrides task files when they disagree.
2. Read `board/LANES.md`. Write your line for your lane: `B | Riya, Dell laptop | since 21:40`. Commit it as `[B] lane: Riya takes lane B`, then push.
3. Look in `board/doing/` for a task in your lane. If one is there, **it is yours to continue**. Read its Handoff section, and if it names a `wip/...` branch, start from that branch. Do not start a new task while one in your lane is in `doing/`.

## 3. The loop

Repeat until the board is empty or a human tells you to stop.

1. `git pull --rebase`, then re-read `board/DECISIONS.md` if it changed.
2. **Pick a task.** In `board/todo/`, take the task in your lane with the lowest number whose `Depends on` tasks are all in `board/done/`. If none is ready in your lane, you may take a ready task from another lane. Say so in the commit message.
3. **Claim it before doing any work.** `git mv board/todo/X.md board/doing/X.md`, then fill `Owner` and `Started`. Commit `[B] claim B03`, then push.
   - If the push is rejected, another agent may have claimed it first. Run `git pull --rebase`. If the rebase conflicts on that task file, run `git rebase --abort` and then `git reset --keep origin/main`, which drops only your claim commit. Then pick another task.
4. **Work in small steps.** Write the test first where the task names one. Commit with your lane prefix, for example `[A] crowd: slow walkers by density`. **Push at least every 30 minutes.** The pre-push hook runs `npm run check` (build and tests). Never skip it with `--no-verify`.
5. **Write the handoff as you go.** Every 30 minutes, and before you stop for any reason, update the task's `## Handoff` section and push it. It records what is done, the exact next step, gotchas, and how to check it. This is what lets a backup agent take over (section 4).
6. **Finish.** Tick every `Done when` box, write one line under `## Result`, then `git mv` the task to `board/done/`. Commit `[B] done B03`, then push. Vercel deploys the `live` branch, not `main`: a GitHub Action moves `live` to the newest `main` that passes the checks, at most once every 30 minutes. **Do not wait for it.** Check once with `git fetch -q && git merge-base --is-ancestor <your commit> origin/live && echo on-live`. If it prints `on-live`, open the live site and check that your change shows (the build takes a few minutes). If it does not, write `not on live yet: <your commit>` under Result and carry on with the next task.
7. **Stuck for 45 minutes?** Split the task into smaller new tasks in `board/todo/`, numbered like `B03a` and `B03b`. Or write a question under "Questions for humans" in `board/DECISIONS.md`. Then move on to another task.

## 4. Token limits and backups: any agent can take over at any moment

Four people share three lanes, so sessions will stop: usage limits, a laptop dying, someone sleeping. Work must never be lost.

- **Push early.** Unpushed work does not exist for the others.
- **Unfinished code that does not build yet** goes to a branch, never to `main`: `git push origin HEAD:wip/B03`. Name that branch in the task's Handoff.
- **When the usage warning appears, or your context is getting long:** stop at a safe point, write the Handoff, push, and set your lane to `free` in `board/LANES.md`.
- **Taking over a lane:** a backup person opens Claude Code in their own clone and pastes the start prompt below with the lane letter and their name: `You are the MelaSafe agent for lane B. I am Riya. Read AGENTS.md and follow it exactly: do section 2 (start or take over the lane), then run the loop in section 3 until the board has no task you can do. Keep handoffs current, as section 4 says.` The new agent does section 2 and continues the task in `doing/`.
- **Stale tasks:** if a task in `doing/` has had no commit for 60 minutes and its lane is not marked as running, any agent may take it over. Write `Taken over from <name> at <time>` under its Owner line, commit, push, and continue from the Handoff.

## 5. Rules

- **`main` always builds and the site always works.** No broken pushes and no force pushes. Never rewrite pushed history.
- **No secrets in git.** Keys go in `.env`, copied from `.env.example`, and in the Vercel settings. Each person uses their own Adaption key.
- **Hackathon rules:** all code is written during the hack. Open-source libraries are fine, but copying another team's code is not.
- **Label fake data.** Anything from `mockSimulate` or placeholder numbers must say "mock" on screen.
- **Dependencies:** pull first, then `npm install <pkg>`, then commit `package.json` and `package-lock.json` alone and push right away. On a lockfile conflict, take `main`'s version, run `npm install` again, and commit.
- **Look and feel:** neutral and left-aligned, with a white or off-white background, dark text and system fonts. No gradients, glow, colour blocks, emoji or centred hero sections. The only strong colours are the density bands (green, amber, red, dark red) and road traffic colours.
- **Keep it simple.** Only what the task asks. No new frameworks without a line in `DECISIONS.md`.

## 6. Human check-ins

A human checks in every 3 hours: they open the live site and `/status`, try the main flow, and write any change of plan in `board/DECISIONS.md`. Agents re-read that file at the top of every loop. Human-only jobs are listed in `board/HUMANS.md`.
