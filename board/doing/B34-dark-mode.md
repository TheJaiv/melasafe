# B34: opt-in dark mode

Lane: B (taken from lane A at Aditya's request while lane B runs)
Owner: Aditya (Claude)
Started: Sat 18:10
Depends on: none

## Goal

A dark mode a visitor can switch on. Light stays the default. Print stays black on white; the map stays as it is apart from a dim.

## Done when

- [ ] A switch in the app, on the front page and on /status, remembered in the browser
- [ ] App, front page, /check, /demos and /validation are readable when dark
- [ ] Light mode and print unchanged

## Handoff

New rules live in `src/dark.css`, scoped to `:root.look-dark`; index.css is not edited.
