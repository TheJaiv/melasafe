# Crowd alerts: tell each visitor what to do when a place gets packed

Design, 16 Dec 2026 (semi-finals). Idea from Sahil (team chat, 16 Dec 12:18): "another mode catering the participants on event ... if there is overcrowding somewhere, it can be informed to people ... those who haven't reached ... those near the overcrowded area ... suggest relevant protocol to each." Jaiv's worries in the same chat: it is hard to demo, and people use WhatsApp, not a website. Jaiv chose both channels on 16 Dec: **WhatsApp and a live page**. Everything else below is the coordinator's call unless marked.

Builder check (16 Dec 19:30) found: Pushkar has one gate, fast runs have no frames, link alerts can be faked, plans have no id, the cache timing missed 15 s, event ids were unchecked. All are settled below as the coordinator's calls.

Builds on the visitor page (docs/superpowers/specs/2026-12-16-visitor-page-design.md, A43 done, D09 to do). Read that first.

## Why

The simulator already knows where and when a plan gets packed (Pushkar: busy 5:51 to 7:30 AM, and the spots). So the warnings can be written and tested before the event, and on the day the organiser only has to press Send. The same people the visitor page reaches get one clear instruction that fits where they are: stay home, change your way in, or leave by another exit. That is a new moment for MelaSafe: during the event, for the visitors, not only before it for the organiser.

## Goals

- Before the event, the organiser's plan contains ready alerts, one for each place the simulator says gets packed (at most 3), plus "The place is full" and "All clear".
- Each alert has three instructions, one per group: **not left yet**, **on the way**, **here (near or inside)**. In Hindi and English.
- Each alert's diversion ("use Way in 3 instead") is checked by the simulator before the event: does sending people there make a new crush?
- On the day, the organiser presses Send on one alert. It goes out two ways at once:
  1. **WhatsApp:** the phone's share sheet opens with the message text and a link that opens the visitor page with that alert.
  2. **Live:** every visitor page that is open shows the alert within about 13 seconds, without a reload.
- A visitor picks "Where are you?" once and sees only their instruction, can hear it read aloud, and with "Show where I am" sees the nearest way out that is not the packed place.

## Non-goals

- **No crowd sensing.** The app does not know a place is packed on the day; a person (organiser, volunteer, police, CCTV operator) decides, and the page says "Alert from the organiser at 7:40 PM". The forecast only tells the organiser which alerts to prepare.
- No free text. The organiser cannot type a message; alerts are the prepared ones. (Free text could spread rumours or fake alerts, would not be translated, and could not be checked.)
- No push notifications, SMS or WhatsApp Business API (permissions, cost, approval). WhatsApp is the share sheet to the organiser's own groups.
- No accounts. Not a control room: the organiser's side is a short list of prepared alerts on the On the day page, nothing more (Jaiv rejected a control room on 12 Dec; this is the line).
- The plan never leaves the browser. The server keeps only an event id, the current alert id and the time it was sent.

## Anti-goals (a failure even if it works)

- **A stranger sends a fake alert** to every phone. Only the organiser's device, holding the event's key, can send.
- **A stale alert** keeps people away, or a missed "all clear" leaves a scary banner up. Every alert shows when it was sent; after 60 minutes it shows "This alert is from 7:40 PM, over an hour ago. Ask a volunteer." "All clear" removes it.
- **The page claims to see the crowd.** Never "Gate 2 is crowded now (live)"; always "The organiser says Gate 2 is packed (7:40 PM)".
- **A diversion sends people into a new crush.** If the check finds one, the alert says so to the organiser and is not offered as safe.
- **Thousands of phones take the server down.** The live read is cached at the edge for a few seconds, so one event costs about one function call every few seconds, not one per phone.
- **The live part breaks the visitor page.** If the server or the network is down, the page works as before and says "Live alerts are not connected. Check the organiser's WhatsApp message."

## What people see

Organiser, On the day page (lane B):

```
If it gets crowded                      Prepared from your plan. Send one when a volunteer reports it.
  Main steps (north) get packed (expected 5:51 to 7:30 AM)
    Not left yet: come after 7:30 AM.
    On the way: wait at the parking ground; volunteers let people in in groups.
    Here: do not push; stay where you are; volunteers will guide you out.
    Checked: letting people in in groups cuts crush time from 99 to 3 min.
  All clear
Live alerts: on. Last sent: none.            [Open the sending page]  [Copy my sending link (keep it private)]
```

(The numbers in these sketches are made up; the real ones come from the run.) The On the day page only shows the cards. Sending happens on the **sending page**: the visitor page opened with the organiser's key (`/go#v=<code>&k=<key>`), which adds "Send an alert" with the same cards, Send and All clear. It needs no run, so it opens at once on the organiser's phone. Send opens a small confirm ("Send 'Main steps are packed' to the live page and WhatsApp?"), then sets the live alert and opens the WhatsApp share sheet with the text and the visitor link. A layout with a second gate gets "On the way: use <gate>" instead, and "Here: leave by <exit>" when there is an exit that is not the packed place. A place with a capacity that fills also gets "The place is full".

Visitor page (lane D), on top when there is an alert:

```
ALERT from the organiser, 6:10 AM                   [Read aloud]
The main steps are packed.
Where are you?  ( ) Not left yet   (•) On the way   ( ) Here
-> Wait at the parking ground. Volunteers will let people in in groups.
Live: checked 8 s ago
```

"Here" also shows the map with the packed place marked, and when there is one, "Nearest other way out: <exit>, 120 m" (with "Show where I am"). The choice is remembered on the phone and can be changed.

WhatsApp text (English; Hindi the same in Hindi):

```
Brahma Temple, Pushkar Mela: the main steps are packed (6:10 AM).
Not left yet: please come after 7:30 AM.
On the way: wait at the parking ground; volunteers will let people in in groups.
At the temple: do not push; volunteers will guide you out.
Map and updates: https://melasafe-woad.vercel.app/go#v=...
```

## Decided (coordinator's calls)

**Alert cards (lane A, computed in the organiser's browser from the run they already did; no simulation on the phone):**
- From `findHotspots(result)` (src/sim/barricades.ts; it needs the full run's frames, which the organiser's run has) take the worst places, tie each to its nearest gate (that is the place people know), merge places at the same gate, keep at most 3.
- **Card id = a slug of that gate's element id** (for example `gate-steps`), never a run order, so a re-run of the same layout gives the same ids, and a phone with an older printed QR still knows the card. "full" and "clear" are fixed ids.
- Per card: id, the gate's label and point, the busy window (the summary's `busy`; a per-place window from the frames only if it is cheap), and the three instructions as data, not text. The words come from templates in either language (see lane B).
- **Not left yet:** come after the end of the busy window.
- **On the way**, the first that the layout allows: (1) another gate that lets people in, the widest one: "use <gate>"; (2) otherwise hold people at their arrival point: "wait at <the parking area, or the arrival point>; volunteers will let people in in groups". Pushkar has one gate (`gate-steps`, used both ways), so it gets (2).
- **Here**, the first that the layout allows: (1) the nearest gate that lets people out and is not the packed one: "leave by <gate>"; (2) otherwise "do not push; stay where you are; volunteers will guide you out". Chinnaswamy's gates are entry-only, so it gets (2).
- **Diversion check** (fast runs have no frames, so it uses `metrics`): for (1), a fast run with the packed gate closed to arrivals; for (2), a fast run with the holding-area change the simulator already has (`releaseBatch`, A23). `ok` when `minutesAboveDanger` drops and `peakDensityAt` is not at a new place (more than about 20 m from the packed gate) above danger; `newCrush` (name the nearest gate to the new peak); `notChecked` if the run fails. A `newCrush` card stays visible to the organiser with the warning, and its "on the way" line becomes "follow the volunteers". Show the before and after crush minutes on the card.
- "The place is full" exists only when the run has `full` (a place with a capacity that filled). Pushkar has none. Its lines: not left yet "do not come"; on the way "wait at <parking or arrival point>"; here "stay where the volunteers say". "All clear" has no lines.
- The cards go into the visitor payload as a compact list. Every demo's visitor link must still fit `QR_MAX_CHARS` (1,800); drop the third card first if it does not.
- A phone that gets an alert id its payload does not know (the layout changed after printing) shows: "The organiser reports a crowd. Follow the volunteers."

**Live channel (lane C), `api/alert.py`, a Vercel Python function like api/advise.py:**
- `POST /api/alert` `{ "op": "create" }` returns `{ event, key }`. `event` is 16 base64url characters: 8 random bytes plus a 4-byte tag, HMAC-SHA256(`ALERT_SECRET`, "ev:" + random) cut to 4 bytes, so the server can reject made-up event ids without touching the store. `key` is HMAC-SHA256(`ALERT_SECRET`, "key:" + event), base64url. The server stores nothing at create.
- Every request checks `event` against `^[A-Za-z0-9_-]{16}$` and its tag before anything reaches the store, and never puts an unchecked value into an Upstash REST path.
- `POST /api/alert` `{ "op": "send", event, key, alert, sentAt }`: checks the key in constant time; `alert` must match `^[a-z0-9-]{1,24}$` (a card id, `full` or `clear`); stores `{ alert, sentAt (server time) }` under the event with a 48-hour expiry. At most one send per event every 5 seconds; at most 30 creates per IP per hour.
- `GET /api/alert?e=<event>` returns `{ alert, sentAt }` or `{ alert: null }`, with `Cache-Control: public, s-maxage=3` (no stale-while-revalidate). Each function instance also keeps the last answer per event for 3 seconds in memory, so extra query parameters that miss the edge cache still do not reach the store more than once every 3 seconds. With phones polling every 10 seconds, a sent alert shows within about 13 seconds.
- Store: Upstash Redis, added to the Vercel project from the Vercel Marketplace (free tier), called over its REST API with `urllib` (no new Python dependency). Env vars as the integration names them (`KV_REST_API_URL`, `KV_REST_API_TOKEN`, check the names it sets). `ALERT_SECRET` is a separate env var. Jaiv adds both (HUMANS.md). Nobody prints, logs or commits them.
- Without the store's env vars the function answers 503 `{ "error": "live alerts are off" }`; the app then shows "Live alerts are not connected" and WhatsApp still works.
- Local dev: like advise.py, `python api/alert.py` serves on 127.0.0.1, and with no store env it uses an in-memory dict. vite.config.ts gets a dev-only proxy from `/api/alert` to it, so the dev server's pages reach it. Phones test on the live site or a preview deploy.
- A sending link that leaks cannot be revoked; the only fix is a new event (and new QRs). Accepted for the hackathon; a key version per event is a later task.
- Python tests for: key check, bad alert ids, rate limits, expiry, 503 without env, cache header. They run in CI with the others (C23 adds Python to CI; if C23 is not done, the task says how to run them).

**Organiser side (lane B, On the day page, and the Share page's "For visitors" block from B52):**
- **What ties an event to a plan:** the first time the organiser makes the visitor link, the app calls create and puts `event` into both the plan link's payload and the visitor payload (`live: event`; the event id is not a secret). Reloads, re-runs and other devices that open the same plan link reuse it, so printed QRs keep getting alerts. A plan link made before this has no event; the next visitor link made from it creates one.
- The `key` stays in the organiser's browser (localStorage, by event), never in the plan link, the visitor link, a QR, a paper or a log. "Copy my sending link (keep it private)" gives `/go#v=<code>&k=<key>` for the organiser's phone.
- The On the day page shows the cards (read only, with the check result) and "Open the sending page". The sending page is the visitor page with the key: it adds Send and All clear for the cards in its own payload. No run, no stats, no map dashboard: a short list of buttons. (Coordinator's call on 16 Dec; Jaiv may veto it as too close to a control room.)
- Send: confirm, then POST send, then open `https://wa.me/?text=<message>` (the share sheet; the organiser picks the group). If the live send fails, WhatsApp still opens and the page says the live page did not update.
- **No alert inside links.** Anyone could add a fake alert to the public poster link, so the page shows only alerts from the live channel, which only the key can set. The WhatsApp message carries the full text itself; its link only opens the page.

**Visitor side (lane D, inside the D09 page):**
- Poll `GET /api/alert?e=<event>` every 10 seconds while the page is visible (stop when hidden; check at once when it becomes visible).
- The alert block, "Where are you?", the instruction, read aloud (B44 code), the 60-minute stale line, "Live: checked N s ago" or "Live alerts are not connected", and for "Here" the map marks and the nearest other way out.
- A payload without `live` (old links) shows no alert block. When live is not reachable: "Live alerts are not connected. Check the organiser's WhatsApp message."

**Demo (D08):** two screens: the laptop on the Pushkar On the day page, a phone on the visitor page from the poster QR. Press Send on "Main steps get packed" on the sending page (a second window or the organiser's phone); within about 13 seconds the visitor phone shows the alert; tap "On the way"; it reads the instruction in Hindi. Point out the card's check line: holding people at the parking ground cuts the crush time, by the simulator. Show the WhatsApp text. Press All clear; the banner goes. About 45 seconds.

## Approaches considered

1. **Prepared alerts, sent by WhatsApp and to a live page, with a tiny key-checked store (chosen, with Jaiv's "WhatsApp + live page").** WhatsApp reaches people where they are; the live page makes the demo and the open pages update by themselves; the server holds no plan and no personal data.
2. WhatsApp only, the alert inside the link (the coordinator's first proposal). No server at all, but a page already open never updates, the demo is less striking, and a link alert can be faked by anyone who edits the link.
3. A live control room with crowd sensing (cameras, counts). Needs data we do not have and the team rejected a control room.

## Who and when

- A44 (lane A) alert cards and the diversion check: Thu 17 Dec, 11 AM.
- C25 (lane C) `api/alert.py`: Thu 17 Dec, 11 AM. Jaiv adds the store and `ALERT_SECRET` in Vercel by then.
- B53 (lane B) the event and key, the alert text templates (`src/app/alertText.ts`, Hindi and English lines and the WhatsApp message), the cards on the On the day page, the sending link: templates first (Thu 11 AM), the rest Thu 3 PM.
- D10 (lane D) the alert block and the sending page inside the visitor page, after D09: Thu 17 Dec, 3 PM.
- Feature freeze Thu 4 PM. If C25 or the store is not live by 1 PM, ship WhatsApp only (approach 2) and keep the live part for Demo Day.

## Left to the builders

How hotspots are merged and named, the compact encoding of the cards, the components, polling code, the confirm dialog's look (team look: neutral, left-aligned, no colour blocks), the exact wording within the B47 template style.
