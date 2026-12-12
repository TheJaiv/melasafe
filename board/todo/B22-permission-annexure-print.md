# B22 Permission annexure print

- Lane: B (app), or D if a lane D agent starts first (say so in DECISIONS so lane B skips it)
- Depends on: A18, A22 (done); A28 (show its range and reason line when it lands)
- Files: src/app/Annexure.tsx (new), src/app/annexure.css (new), src/app/PrintPack.tsx (one button)
- Owner:
- Started:

## Goal

The pitch is "check the crowd before you sign the permission". Give the organiser a page to attach to a permission application, and the approving officer a page to check, under the headings of NDMA's plan template: "Managing Crowds at Events and Venues of Mass Gathering", Appendix 3.2 (https://sdma.goa.gov.in/sites/default/files/2022-05/managingcrowdsguide.pdf). Open the PDF and follow its headings and their order.

## Interfaces

- Filled from the plan: event, place, date and time window; the crowd claimed (the scenario) against the safe range (A28) and its reason line; entries and exits with widths; holding areas; parking need and overflow; times of crush risk (A22's range); barricades and volunteer posts; assumptions with their sources (from "How we got this").
- Headings MelaSafe cannot fill (medical cover, fire, police command chain, hazard analysis) print empty with "To be filled by the organiser". Never invent them.
- A4 and print-ready, in Hindi or English like B17. Footer: "Prepared with MelaSafe, a planning aid. Figures are estimates from a simulation."

## Done when

- [ ] Pushkar and Shanti Vihar each print an annexure with every heading present
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
