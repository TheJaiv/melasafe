import { useState } from 'react'
import { getDark, setDark } from './dark'

/** A text button that turns dark mode on and off (remembered in this browser). */
export function DarkSwitch() {
  const [dark, set] = useState(getDark)
  return (
    <button
      type="button"
      className="link-button dark-switch"
      onClick={() => {
        setDark(!dark)
        set(!dark)
      }}
    >
      {dark ? 'Light mode' : 'Dark mode'}
    </button>
  )
}
