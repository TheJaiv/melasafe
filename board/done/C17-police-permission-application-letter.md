# C17 Police permission application letter

- Lane: C, now (an exception to the freeze, DECISIONS 16:35); finish Sun 12:00 at the latest
- Depends on: B22 (annexure), B24 (plan link and QR), D06 (conditions)
- Files: src/app/PermissionLetter.tsx (new), src/app/permissionLetterText.ts (new), src/app/permissionLetter.css (new), src/app/permissionLetterText.test.ts (new), one button in the print and share section, docs/permission-letter.md (new)
- Owner: Jaiv (lane C agent)
- Started: Sat 16:50

## Goal

Jaiv: "if u need permission of polic for ur big event u can direct get the application letter ready according to rules". The annexure is the technical attachment. What the organiser still writes by hand is the covering application to the police. MelaSafe should draft it from the plan, so the organiser fills in their own details, prints and signs.

## Interfaces

- **Research first (about 30 minutes):** write `docs/permission-letter.md`, with sources, listing what police and district forms ask for. Look at UP Police's event request, a district permission page (Saharanpur), Delhi Police, Mumbai's BMC single window with police and traffic NOCs, Kolkata's Sahaj portal, Karnataka's 2025 crowd control Bill (5,000 or more people) and the NDMA guide. Links are in docs/roadmap.md and docs/need-research.md. Note what is common and what differs by state.
- **The letter**, in English or Hindi like the annexure, built from templates (no /api calls, no credits):
  - **To:** the officer, picked from a short list (SHO of the police station, ACP or SDM, DCP, Commissioner of Police), with the station or office typed in.
  - **Subject:** "Application for permission to hold [event] at [venue] on [date]".
  - **Body, filled from the plan:**
    - event type, date, start and end times, venue address;
    - expected crowd (the claimed number) and what MelaSafe found (the safe range and its reason);
    - entries and exits with widths;
    - parking and overflow, barricades, volunteer posts, timeline;
    - ambulance access time;
    - the recommendation and conditions from the annexure.
  - **Typed by the organiser:** name, organisation, phone, address, loudspeaker use (yes or no, hours), first aid and fire arrangements, security agency. Anything not typed prints as a blank line to fill by hand, never invented.
  - **Undertaking:** a standard paragraph promising to follow the conditions the police set, the noise rules and the safety plan; and to stop entry at the safe limit.
  - **Enclosures:** the permission annexure, the one-page plan, and the plan link with its QR code.
  - **Footer:** "Draft prepared with MelaSafe. Forms and rules differ by state and city; check with your police station."
- **Privacy:** the organiser's details stay in the browser. They are never sent to /api and never put in the plan link.
- **Where:** a "Permission letter" button next to "Permission annexure" in Print and share. A4, print-ready, same plain style as the annexure.

## Done when

- [x] docs/permission-letter.md lists the fields with a source for each
- [x] Pushkar and Shanti Vihar print a letter in English and Hindi, with blanks where nothing was typed
- [x] a test: nothing the organiser types reaches the plan link
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Done in one go. Checked on the dev server with `window.print` stubbed: Shanti Vihar (English, one field typed) and Pushkar (English and Hindi, nothing typed) build the full letter with blanks. Gotchas: some police sites would not load (Odisha timed out, a West Bengal notice was 404, Assam's SOP is a scanned PDF); docs/permission-letter.md says which sources were read only through search summaries.

## Result

A "Permission letter" button drafts the covering application to the police in English or Hindi from the plan (the annexure's own lines), with the organiser's typed details or blank lines, kept out of the plan link; fields and sources in docs/permission-letter.md. 518 tests pass.
