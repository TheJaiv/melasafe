# B39 Sunday morning: wording we can stand behind, and the quick UI fixes

- Lane: B (Shrey's or Aditya's session), Sunday, done by 12:00. From the fifth review (DECISIONS 00:50).
- Depends on: nothing
- Files: src/app/annexureText.ts, src/app/Annexure.tsx, src/app/PrintPack.tsx, src/app/simple/ (the /check answer and steps), src/app/printMap.ts, src/app/editor or playback components, src/status/StatusPage.tsx, src/app/Shell.tsx, docs/deck.md (slide 6), tests
- Owner: free again: items 1 to 4 done by Jaiv (lane C agent); items 5 to 10 for Shrey's or Aditya's session (DECISIONS 00:50)
- Started: Sun 00:43

## Goal

The reviewer: "The quick check prints approvals it has not earned." Trust is the weakest UI score (5). Fix the wording first, then the 10-minute UI problems. In this order, skipping anything already done:

1. **The annexure from /check never approves.** When the plan came from the quick check: no "Approve ...", no "with these conditions" without any, no "None needed" for volunteers or barricades. Print "No recommendation: this was a quick check, without walls or gates drawn. Use the Full planner for a recommendation." On paper use the same headline the screen shows ("No crush risk found in this rough check"), never "Safe for 2,000 people". Not worked out means "Not worked out".
2. **"No tested change makes X safe"** (annexureText.ts, both languages) only when a change was really tested. Otherwise: "No change was tested. Approve up to [safe range]." Deck slide 6 quotes the old line: change it too.
3. **Say the two assumptions under the safe number on /check:** "Assumes a 20 x 20 m spot and that each person stays 5 minutes." (TARGET size and `DWELL_SEC`.) If the spot now comes from B37's entrance outline, print that size instead.
4. **Crush is red on /check too,** the same bands as everywhere else; paths people walked are paler than the crush.
5. **Playback on the Full planner:** thin, pale lines for free-flowing roads; "Watch the crowd" zooms to the venue; on a phone the timeline sits under the map; show clock time ("5:52 AM"), not "52:30".
6. **Place search on /check:** when nothing is found, retry once without the last word, then show "Use the name and the city, for example Rajputana Hostel Varanasi". Remove the "dashed box" sentence from screen 1.
7. **The marks on /check:** label the square "People go here"; keep the message line's space so the map does not jump; a disabled Next is pale and says "Tap the map first"; the "Type the number of people" error clears once a number is typed.
8. **Printed maps fill the free space** (`mapHeightMm`), and repeated sign and barricade lines are merged.
9. **Small:** remove "Build status" from the public footers (it shows internal notes); remove "901 frames · ran in the background" and "9 shapes on the map"; a gap above "Search for more fixes"; the logo mark on the name's baseline; style the letter form's fields.
10. **The teal look** stays opt-in. Either remove the switch on /status and theme.css, or fix theme.css line 94, which wipes out the red bar on the verdict card. Lane B decides.

## Done when

- [ ] a quick check of a hostel prints an annexure with no approval anywhere
- [ ] items 1 to 7 are live, checked at 375 px and 1366 px
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- **Sun 00:46, items 1 to 4 done (lane C agent).** `PrintPack` has a `quick` prop, the quick check's headline: /check sets it for a place of one's own, never for the example. With it the annexure recommends nothing, empty lists say "Not worked out in the quick check.", the one-page plan uses the screen's headline, and the police letter leaves the recommendation out. "No tested change" prints only when a change was tested; otherwise "No change was tested. Approve up to ...". /check says under the safe number what it assumes. Crush squares on /check are red, walked ones paler. docs/deck.md slide 6 and the video script are changed; **the .pptx still has the old line on slide 6.**
- **Next: item 5.** Lane C is doing B40 (the crowd on the /check answer) at the same time and needs the pale, thin free-flowing roads of item 5: B40 will do that one part in `src/app/PlaybackLayer.tsx`, so leave it. The rest of item 5 (zoom to the venue, the timeline under the map on a phone, clock time) and items 6 to 10 are open. B40 changes `src/app/simple/Answer.tsx`: pull before editing it.
- One loophole left on purpose: "Open in Full planner" carries the quick drawing over, and there the annexure can approve again, because the Full planner asks for walls and parking.

## Result
