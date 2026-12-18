// The language picked in the front page's header. The planners start their papers and messages in it.

export type Lang = 'en' | 'hi'
const LANG_KEY = 'melasafe.lang.v1'

export function savedLang(): Lang {
  try {
    return localStorage.getItem(LANG_KEY) === 'hi' ? 'hi' : 'en'
  } catch {
    return 'en'
  }
}

export function saveLang(lang: Lang) {
  try {
    localStorage.setItem(LANG_KEY, lang)
  } catch {
    // storage blocked: the choice still holds until the page is left
  }
}
