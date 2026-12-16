# C21 The written plan only uses numbers the simulator gave

- Lane: C
- Depends on: nothing
- Files: ai/advisor/plan.py, ai/advisor/plan_prompt.py, ai/advisor/event_texts.py, api/advise.py, tests in ai/
- Wanted on live by: Thu 17 Dec, 2 PM IST
- Priority: see the semi-final order in DECISIONS.md
- Owner: Jaiv (lane C agent, MacBook)
- Started: Wed 16 Dec 12:09 IST

## Why

The demo video shows the AI-written plan saying "1852 safe limit" while the app says "about 1,700", and it suggests fixes nobody tested ("strict one-way flow"). A judge may press "Write the safety plan". plan.py:130-136 checks only the language of the summary, changes and announcements, not their numbers.

## The change

- The prompt gets the safe number **as the app shows it** (rounded, as a range), and only the changes the simulator checked in this run. No raw search output.
- Check every number in the summary, changes and announcements with `allowed_numbers` / `invented` from event_texts.py:55-88. A text with an invented number is replaced by the template text for that part, as the banners and cards already are.
- The prompt says: suggest only changes from the list; do not invent new ones.
- No Adaption job: only the live endpoint, with its existing limits. Test with the recorded fixtures, not live calls; at most 3 live calls in all, to check.

## Done when

- [x] tests: a reply with an invented number falls back to the template for that part; a reply with only allowed numbers passes
- [ ] the Pushkar demo's written plan (one live call) says about 1,700 and suggests only checked changes
- [ ] checked on the live site (not only the dev server), at 390 and 1366 px; no console errors

## Handoff

- Wed 16 Dec 12:40 (Jaiv's lane C agent). Code done and pushed; waiting for the live site to take it.
- What changed (all in ai/advisor, tests in ai/test_advise.py and ai/test_event_texts.py):
  - The prompt gives the safe limit only as the app shows it (`limit_text` in event_texts.py mirrors `limitText`: range, rounded to 10 under 1,000, else 100). It used to print the search's own figure (Pushkar: "Safe limit: 1733"), which is where "1852 safe limit" in the video came from. The raw `safeLimit` is no longer an allowed number in any text.
  - The prompt lists "CHANGES YOU MAY SUGGEST (only these)": the tested fix first (if any), then the template's standard steps (`template_changes` in fallback.py). The instructions forbid any other change. "Use separate gates" is only suggested when there are two or more gates.
  - `check_numbers` in plan.py: summary, changes, volunteer notes and announcements each fall back to the template, as a whole part, if any text has a number not in the prompt (rounded variants allowed; ids like w104-0 or S12 ignored). The server log note says which parts came from the template.
  - The 107 map buildings are no longer listed as "stalls" in the prompt (just counted); the busy spot is named by its nearest label, as the app does.
- Live call 1 of 3 (local api/advise.py, Pushkar request built in Node): no invented numbers, only listed changes, but the summary left out the limit. The summary rule now asks for it.
- Next: when `git merge-base --is-ancestor <commit> origin/live` says on-live, open the Pushkar demo on the live site, write the plan in English (live call 2 of 3), check it says about 1,700 and only listed changes, at 390 and 1366 px, no console errors. Then move this to done.
