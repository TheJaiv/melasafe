# B34: opt-in dark mode

Lane: B (taken from lane A at Aditya's request while lane B runs)
Owner: Aditya (Claude)
Started: Sat 18:10
Depends on: none

## Goal

A dark mode a visitor can switch on. Light stays the default. Print stays black on white; the map stays as it is apart from a dim.

## Done when

- [x] A switch in the app, on the front page and on /status, remembered in the browser
- [x] App, front page, /check, /demos and /validation are readable when dark
- [x] Light mode and print unchanged

## Result

Done. Checked on localhost: front page, /status, /demos, /validation, the Kashi Vishwanath plan and /check's answer when dark; light colours unchanged. Not checked: print preview (the rules are `@media screen` only).
