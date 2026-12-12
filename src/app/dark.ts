// Dark mode: an opt-in on top of either look (light stays the default, DECISIONS 18:20). The rules are in
// src/dark.css, scoped to `:root.look-dark`; a script in index.html sets the class before the first paint.

const DARK_KEY = 'melasafe.dark.v1'

export function getDark(): boolean {
  try {
    return localStorage.getItem(DARK_KEY) === '1'
  } catch {
    return false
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
