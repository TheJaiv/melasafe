# Jobs only people can do

- [x] **H01 Vercel:** import this GitHub repo at vercel.com/new (framework: Vite). Add the environment variable `ADAPTION_API_KEY`. Paste the live URL into README.md. Live: https://melasafe-woad.vercel.app (not melasafe.vercel.app, which is another project). `ADAPTION_API_KEY` in Vercel: Jaiv is adding it (Fri 21:05).
- [x] **H02 Teammates:** (done, Shrey Sat 20:55) add each teammate as a collaborator on GitHub (Settings, Collaborators). Each person clones the repo and creates their own Adaption key.
- [x] **H03 Demo venue:** (done 21:50: Brahma Temple, Pushkar; see DECISIONS.md) pick the real temple or mela ground for the demo (name, lat, lng, which gate, normal crowd numbers). Write it in DECISIONS.md.
- [x] **H04 Adaption Discord:** (done, Shrey Sat 20:55) ask how the "Best Use of Adaption" leaderboard scores entries, and whether Adaption can host a model we train. Write the answers in DECISIONS.md.
- [ ] **H05 Check-ins every 3 hours:** open the live site and /status, try the main flow, and update DECISIONS.md.
- [ ] **H06 Submission (Sun):** record the 3-minute video, fill the official deck template (up to 10 slides), make the repo public, submit on Unstop by 4 PM.

## H07 Jaiv: try it on your own society (Sat afternoon)

Once B14, B16 and B17 are live, plan your real society event end to end: upload your plan or a Google Maps screenshot, line it up, mark the lawn and parking, set guests and cars, run, and print. Do not commit the plan or screenshots. Write everything that confused you or was missing under "Questions for humans" in `board/DECISIONS.md`, so the agents fix it before the video.

## H08 (dropped Sat 00:20 with D04; nothing to do)

In the Vercel dashboard for the melasafe project: Storage (or Marketplace), add Upstash Redis on the free plan and connect it to the project, so `KV_REST_API_URL` and `KV_REST_API_TOKEN` appear in its environment variables. Never paste the token in chat or git.

## H09 Vercel owner: rate-limit /api/* (if the Hobby plan allows)

In the Vercel dashboard, Firewall: add a rate-limit rule for paths starting with `/api/`, for example 30 requests per minute per IP. C14 adds a limit in code too, but that one resets when Vercel starts a new instance.

## H10 Fourth teammate: run a lane D agent

Open Claude Code in your own clone and paste the start prompt from README.md with lane D. Lane D does D05 (Kashi Vishwanath demo) if it starts by Sat 12:00, otherwise B22 or the deck and video (D02). The back-test moved to lane C (see DECISIONS.md, 09:45).
- [ ] **H09 Vercel Firewall rate limit (C14):** the AI endpoints cap themselves in memory, but a fresh Vercel instance starts from zero, so add the outer cap. Vercel dashboard, project melasafe, Firewall, Configure, New Rule. Name "AI endpoints". If: Request Path, Starts with, `/api/`. Then: Rate Limit, Fixed Window, 10 minutes, 30 requests, key IP Address, action Deny (429). Save, then Review Changes and Publish. Hobby allows exactly one rate-limit rule per project, keyed by IP, window 10 s to 10 min. To switch the AI off completely (for example after Demo Day), set the environment variable `AI_ENABLED` to `0` and redeploy.

## H11 Jaiv: switch Vercel's production branch to `live` (Sat, as soon as possible)

Since 11:50 a push to main deploys nothing (vercel.json), and a GitHub Action moves the `live` branch to main once an hour when the checks pass. In the Vercel dashboard, project melasafe: Settings, Environments, Production, Branch Tracking: change `main` to `live` and save (older dashboards: Settings, Git, Production Branch). Then Deployments: open the newest deployment from branch `live`, menu, Promote to Production. Open the live site and /status to check. Until this is done the site stays on the 11:11 deploy.

## H11 Jaiv: live alerts store and secret (Thu 17 Dec, by 11 AM)

For C25 (crowd alerts). In the Vercel dashboard for the melasafe project:
1. Storage (or Marketplace): add Upstash Redis on the free plan and connect it to the project (Production and Preview), so its REST URL and token appear in the environment variables.
2. Add an environment variable `ALERT_SECRET`: a random value made on your own machine with `openssl rand -base64 32`. Production and Preview. Never paste it or the store token in chat, git or a board file.
3. If the H09 Firewall rule is set and matches every `/api/` path, change it to match only `/api/advise` and `/api/sketch`, or visitor pages checking for alerts every 15 s will be blocked.
4. Redeploy (or wait for the next deploy) and tell lane C.
5. The same store also keeps short links (C26, `/api/short`): they need only the two store variables from step 1, not `ALERT_SECRET`. Until step 1 is done the app keeps the long links.
