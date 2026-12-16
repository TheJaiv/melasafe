# Visitor page: MelaSafe for the people who come

Design, 16 Dec 2026 (semi-finals). Asked for by Jaiv: "I host an event, and the people who are coming to the event can use this app to navigate and for different features." Jaiv left the design to the coordinator ("If it is possible, then just let's do it"), so every choice below is the coordinator's call unless marked otherwise.

## Why

Today MelaSafe serves two people: the organiser who plans and the officer who signs. The thousands who come never see it. Their choices (when to leave home, which way in, car or auto) are the crowd the simulator models. If the plan reaches them, the safe plan is more likely to happen, and the impact story grows from one officer to every visitor.

Inspiration (ideas only, no code; the rules ban copying another team's work): SmartJourney AI (team SuperNova, Rack It Up 2026) compares ways to travel and helps people share autos. Here: compare ways to reach the event, and nudge people to share autos so fewer cars arrive.

## Goals

- A visitor opens one link or scans one QR (poster, banner, WhatsApp forward) and, on a cheap phone, in Hindi or English, learns within a minute: when to come, which way in, where to park or get dropped, and where to go if lost.
- It helps the organiser's plan happen: people spread their arrival, use the gate the plan expects, and come fewer to a car.

## Non-goals

- No live crowd data. Everything comes from the organiser's simulation, and the page says so ("expected", "forecast from the organiser's plan").
- No accounts, no ride matching between strangers, no server storage. (Changed for crowd alerts only, 16 Dec: the server keeps an event id, the current alert id and its time; see 2026-12-16-crowd-alerts-design.md. Plans still never leave the browser.) (Ride sharing is a nudge and a WhatsApp message among people who already know each other.)
- No turn-by-turn navigation inside MelaSafe. "Directions" opens the phone's own maps app at the right point.
- Not an event-day control room for the organiser (Jaiv rejected that on 12 Dec).

## Anti-goals (a failure even if it works)

- A visitor reads a forecast as a live fact, or a "quiet now" that is wrong sends people into a crush. Every time-based line says "expected" and comes with the busy window.
- The page needs the simulation to run on the phone (40 s on a laptop; far worse on a cheap phone). It must open instantly.
- A link too long to scan on a printed poster.
- Location leaves the phone.

## What the visitor sees (one scrolling page, phone first)

```
Brahma Temple, Pushkar Mela            [English | हिंदी]  [Read aloud]
Sun 20 Dec, 5:00 AM to 7:30 AM

When to come
  ████▇▅▃▂▁▁▂▃▅▇██████▇▅▃   (expected crowd near the sanctum, 4:30 to 8:00)
  Packed 5:51 to 7:30 AM (expected). Calmer before 5:30 AM.
  Right now (expected): getting crowded.          <- only on the event day

Getting there
  On foot from the parking ground: Way in 2, 6 min walk   [Directions]
  Car: Parking ground (fills by about 5:40 AM)            [Directions]
  Auto or drop-off: Drop-off on Brahma Temple Road        [Directions]
  66 cars will not find parking. Come 3 or 4 to an auto.  [Invite on WhatsApp]

Map
  (event spot, ways in, parking, drop-off, volunteer posts, exits)
  [Show where I am]   -> a dot, and "Nearest way out: Way in 1, 80 m"

If you are lost or need help
  Meet at: Volunteer post V2, near the main steps (north)
  Helpline: 98xxxxxxxx (if the organiser gave one)
  Volunteers wear: (if the organiser gave it)

Made with MelaSafe. A forecast from the organiser's plan, not live.
```

## Decided (coordinator's calls)

- **Link:** `/go#v=<code>`, a separate, slim payload (not the full plan link): event name, date and start, the event spot outline, ways in, gates, parking areas with capacity, drop-off points, exits, volunteer posts, the map origin, and a visitor summary. No walls, roads or fixes. Must stay under `QR_MAX_CHARS` (1,800) for the demos; if a plan is too big, simplify outlines until it fits. The hash never reaches the server.
- **Visitor summary** (computed in the organiser's browser from the run they already did; the phone runs no simulation): expected crowd level near the busiest spot per 10 minutes (0 to 3: comfortable, crowded, crush risk), the busy window, quieter times, per way in its share of people and when it is busiest, when each parking area fills, cars that will not fit, the volunteer posts' places and duties.
- **Times** are clock times on the event date. "Right now" shows only on the event date and inside the run's hours.
- **Directions** link: `https://www.google.com/maps/dir/?api=1&destination=<lat>,<lng>` (a link out to the phone's maps app; no Google map tiles are loaded in MelaSafe).
- **Where I am:** browser geolocation, only after a tap, kept on the phone. Shows a dot and the nearest way in or exit by straight-line distance. If permission is refused, the rest of the page still works.
- **Languages:** English and Hindi from templates (the B47 texts); read aloud with the B44 speech code.
- **Organiser side:** on the Share page, a "For visitors" block: the visitor link, its QR code, a printable A4 poster (title, when to come, ways in, QR), and a WhatsApp text. Two optional fields the organiser can fill: a helpline number and "volunteers wear". The meeting point defaults to the volunteer post nearest the busiest way in; the organiser can pick another.
- **Map:** the same MapLibre with OpenFreeMap tiles; it must load fast on a phone (load the map after the text, lazily).

## Approaches considered

1. **Slim visitor link with a summary from the organiser's run (chosen).** Opens instantly, works offline once loaded, fits a QR, no server. The forecast is as good as the organiser's plan.
2. Re-run the simulation on the visitor's phone from the full plan link: always fresh, but 40 s or more on a laptop and much longer on a cheap phone, and the link is too long for a poster QR.
3. A server-stored event page (organiser publishes, visitors fetch): short links and live edits, but needs storage, accounts and moderation, and real plans would leave the browser, against the team's rule.

## Stretch (only after the rest works)

- "Ask in Hindi or Hinglish" ("kab aana chahiye?", "parking kahan hai?"): answered from the visitor summary by templates first; the hosted model only rephrases, with the number check of C21. It spends Adaption credits per question, so it needs Jaiv's OK, a daily cap and an estimate first.

## Left to the builders

Component structure, the exact compact encoding, how outlines are simplified, the poster layout within the team's look (neutral, left-aligned, no colour blocks), the chart's drawing.
