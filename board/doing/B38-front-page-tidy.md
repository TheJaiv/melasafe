# B38 Front page tidy

Owner: Aditya's session (MacBook)
Started: Sat 22:12
Depends on: nothing

Asked for by Aditya after the freeze: the front page is the main screen that needs work.

Files: src/app/Home.tsx, src/app/home.css.

## Done when
- [ ] The Pushkar figures on the page are in one block in Home.tsx (so B36 edits one place).
- [ ] The page is shorter, easier to scan, and its links are visible at the top.
- [ ] Checked in classic, dark and new looks and at phone width.
- [ ] Aditya has seen it before it goes live.

## Handoff
Figures block is on main. The new layout is on `wip/B38`, waiting for Aditya's yes: top bar with links, scroll fade-ins removed, the seven samples in columns, /validation unchanged. Checked at 1280 and 375 px, classic and new-dark. Page height: 3,642 to 2,758 px on a laptop, 5,211 to 4,668 px on a phone. Next: bring `wip/B38` onto main, delete `src/app/home/Reveal.tsx` (now unused, still on the branch), push, move to done.

The /check fixes (18d6dcb, 52b0ccc) are not on live yet at 22:14.
