import { useEffect, useState } from 'react'
import { followSystem, getDark, setDark } from './dark'
import './darkSwitch.css'

/** A sun-and-moon slider that turns dark mode on and off (remembered in this browser). One per page. */
export function DarkSwitch() {
  const [dark, set] = useState(getDark)
  useEffect(() => followSystem(set), [])
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark mode"
      title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="dark-switch"
      onClick={() => {
        setDark(!dark)
        set(!dark)
      }}
    >
      <span className="dark-track">
        <span className="dark-knob" />
        <svg viewBox="0 0 24 24" aria-hidden="true" className="dark-sun">
          <circle cx="12" cy="12" r="4.5" />
          <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1" />
        </svg>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="dark-moon">
          <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z" />
        </svg>
      </span>
    </button>
  )
}
