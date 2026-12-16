# B22 Permission annexure print

- Lane: B (app), or D if a lane D agent starts first (say so in DECISIONS so lane B skips it)
- Depends on: A18, A22 (done); A28 (show its range and reason line when it lands)
- Files: src/app/Annexure.tsx (new), src/app/annexure.css (new), src/app/PrintPack.tsx (one button)
- Owner: Shrey (lane B agent, Windows laptop)
- Started: Sat 12 Dec 10:40 IST

## Goal

The pitch is "check the crowd before you sign the permission". Give the organiser a page to attach to a permission application, and the approving officer a page to check, under the headings of NDMA's plan template: "Managing Crowds at Events and Venues of Mass Gathering", Appendix 3.2 (https://sdma.goa.gov.in/sites/default/files/2022-05/managingcrowdsguide.pdf). Open the PDF and follow its headings and their order.

## Interfaces

- Filled from the plan: event, place, date and time window; the crowd claimed (the scenario) against the safe range (A28) and its reason line; entries and exits with widths; holding areas; parking need and overflow; times of crush risk (A22's range); barricades and volunteer posts; assumptions with their sources (from "How we got this").
- Headings MelaSafe cannot fill (medical cover, fire, police command chain, hazard analysis) print empty with "To be filled by the organiser". Never invent them.
- A4 and print-ready, in Hindi or English like B17. Footer: "Prepared with MelaSafe, a planning aid. Figures are estimates from a simulation."

## Done when

- [x] Pushkar and Shanti Vihar each print an annexure with every heading present (headless Edge, printed to PDF: 3 A4 pages each, sections 1 to 9 plus assumptions; no console errors)
- [x] `npm run check` passes (pre-push hook)

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Headings come from the PDF itself (pages 82 to 89, the "Event application" list, sections 1 to 9). MelaSafe fills 1.1, 1.3, 1.4, 1.6, 2.6, 2.7, 2.13, 2.17, 2.18, the crowd part of 3, 4.3, 4.4, 4.5, 4.8, 4.9 (safe holding capacity), 4.13 and 5.6; each section lists its other items by number with "To be filled by the organiser"; 6, 7 and 8 print empty; 9 has lines for the approving officer.
- Text in `src/app/annexureText.ts` (pure, 5 tests), page in `Annexure.tsx`, print rules in `annexure.css` (`@page annexure`). The button "Permission annexure" is in the print pack; it waits for the safe-limit check. Language follows the safety plan's language picker (Hindi headings and sentences; labels and the simulator's own sentences stay as written).

## Result

The print pack has a "Permission annexure": the plan under NDMA Appendix 3.2's nine headings, claimed crowd against the safe range and its reason, in English or Hindi, unknowns left to the organiser.
