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

- [ ] tests: a reply with an invented number falls back to the template for that part; a reply with only allowed numbers passes
- [ ] the Pushkar demo's written plan (one live call) says about 1,700 and suggests only checked changes
- [ ] checked on the live site (not only the dev server), at 390 and 1366 px; no console errors
