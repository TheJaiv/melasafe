# C24 Stretch: visitors ask in Hindi or Hinglish

- Lane: C
- Depends on: D09 done and working; only after the semi-final tasks in the work order
- Files: src/visitor/ (with lane D), api/ (a new small endpoint), ai/advisor/
- Wanted on live by: Demo Day (Sun 20 Dec), not the Thursday resubmission
- Design: docs/superpowers/specs/2026-12-16-visitor-page-design.md (read it first; it decides the scope)
- Owner:
- Started:

"kab aana chahiye?", "parking kahan hai?", "khoya hua bachcha kahan milega?": answered from the visitor summary.

- Templates first: match the question to one of the page's answers (when to come, parking, way in, lost, helpline) with simple keyword rules in Hindi, Hinglish and English. That alone may be enough.
- Only if no template matches: the hosted model (Adaption, gemma-4-31b-it) rephrases one of the page's answers, with the number check from C21 and a template fallback. It may not add facts.
- This spends Adaption credits per question: Jaiv's OK first, with an estimate, a per-IP and daily cap, and a kill switch.

## Done when

- [ ] the 20 most likely questions (written down in the task) get a correct answer from templates alone
- [ ] model answers never contain a number that is not in the summary (test)
- [ ] checked on the live site at 390 and 1366 px, light and dark; no console errors
