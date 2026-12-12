// The app's look (DECISIONS 15:45): the classic look is the default; the new look (src/theme.css) is an opt-in.
// Every rule in theme.css is scoped to `:root.look-new`; a script in index.html sets the class (and loads the
// font) before the first paint, so there is no flash. Switched on /status and remembered in this browser only.

export type Look = 'new' | 'classic'
const LOOK_KEY = 'melasafe.look.v1'
const FONT_HREF =
  'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Sans+Devanagari:wght@400;500;600&display=swap'

export function getLook(): Look {
  try {
    return localStorage.getItem(LOOK_KEY) === 'new' ? 'new' : 'classic'
  } catch {
    return 'classic'
  }
}

export function setLook(look: Look) {
  try {
    localStorage.setItem(LOOK_KEY, look)
  } catch {
    // storage blocked: the switch still works until the page is reloaded
  }
  document.documentElement.classList.toggle('look-new', look === 'new')
  if (look === 'new' && !document.querySelector(`link[href="${FONT_HREF}"]`)) {
    document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: FONT_HREF }))
  }
}
