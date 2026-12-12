// Dark mode: the default on top of either look, until someone picks light (DECISIONS, Sat 22:30). The rules are in
// src/dark.css, scoped to `:root.look-dark`; a script in index.html sets the class before the first paint.

const DARK_KEY = 'melasafe.dark.v1'

export function getDark(): boolean {
  try {
    return localStorage.getItem(DARK_KEY) !== '0'
  } catch {
    return true
  }
}

export function setDark(dark: boolean) {
  try {
    localStorage.setItem(DARK_KEY, dark ? '1' : '0')
  } catch {
    // storage blocked: the switch still works until the page is reloaded
  }
  document.documentElement.classList.toggle('look-dark', dark)
}
