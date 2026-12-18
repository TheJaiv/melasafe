// Light or dark follows the system until someone picks one with the switch, on top of either look. The dark rules are in
// src/dark.css, scoped to `:root.look-dark`; a script in index.html sets the class before the first paint.

const DARK_KEY = 'melasafe.dark.v1'
const SYSTEM_DARK = '(prefers-color-scheme: dark)'

/** The choice made with the switch, or null if none was made in this browser. */
function picked(): boolean | null {
  try {
    const value = localStorage.getItem(DARK_KEY)
    return value === null ? null : value !== '0'
  } catch {
    return null
  }
}

export function getDark(): boolean {
  // Tests render the pages with no window at all.
  return picked() ?? (typeof window !== 'undefined' && window.matchMedia(SYSTEM_DARK).matches)
}

/** Follows the system while nothing is picked. Returns a function that stops following. */
export function followSystem(changed: (dark: boolean) => void): () => void {
  const system = window.matchMedia(SYSTEM_DARK)
  const update = () => {
    if (picked() !== null) return
    document.documentElement.classList.toggle('look-dark', system.matches)
    changed(system.matches)
  }
  system.addEventListener('change', update)
  return () => system.removeEventListener('change', update)
}

export function setDark(dark: boolean) {
  try {
    localStorage.setItem(DARK_KEY, dark ? '1' : '0')
  } catch {
    // storage blocked: the switch still works until the page is reloaded
  }
  document.documentElement.classList.toggle('look-dark', dark)
}
