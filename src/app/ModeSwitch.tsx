import { CHECK_HREF, PLAN_HREF } from './flow'
import './mode.css'

/** The two ways to use MelaSafe, side by side, with the one you are in filled. */
export function ModeSwitch({ mode }: { mode: 'quick' | 'full' }) {
  return (
    <nav className="mode-switch" aria-label="Mode">
      <a className={mode === 'quick' ? 'btn tool-on' : 'btn'} aria-current={mode === 'quick' ? 'page' : undefined} href={CHECK_HREF}>
        Quick check
      </a>
      <a className={mode === 'full' ? 'btn tool-on' : 'btn'} aria-current={mode === 'full' ? 'page' : undefined} href={PLAN_HREF}>
        Full planner
      </a>
    </nav>
  )
}
