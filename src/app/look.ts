// The app's look (DECISIONS 15:16): the new look from src/theme.css, or the classic look from before it.
// Every rule in theme.css is scoped to `:root:not(.look-classic)`; a script in index.html sets the class
// before the first paint, so there is no flash. Switched on /status and remembered in this browser only.

export type Look = 'new' | 'classic'
const LOOK_KEY = 'melasafe.look.v1'

export function getLook(): Look {
  try {
    return localStorage.getItem(LOOK_KEY) === 'classic' ? 'classic' : 'new'
  } catch {
    return 'new'
  }
}

export function setLook(look: Look) {
  try {
    localStorage.setItem(LOOK_KEY, look)
  } catch {
    // storage blocked: the switch still works until the page is reloaded
  }
  document.documentElement.classList.toggle('look-classic', look === 'classic')
}
