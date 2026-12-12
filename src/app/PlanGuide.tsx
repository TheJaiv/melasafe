import { isExitRun } from './firstScreens'
import type { Scenario } from '../shared/types'

/** Where each part of the plan is, so a first visitor sees everything the plan holds (feedback 16:00:
 *  "a first visitor cannot see what the site does or where each feature is"). Each line jumps to its section
 *  and opens it if it is folded. */
type Item = { label: string; detail: string; target: string; view?: 'crowd' | 'safer' }

export function PlanGuide({ scenario, unsafe, onView }: { scenario: Scenario; unsafe: boolean; onView: (v: 'crowd' | 'safer') => void }) {
  const items: Item[] = [
    { label: 'Watch the crowd move', detail: 'replay the run on the map, minute by minute', target: '', view: 'crowd' },
    ...(unsafe ? [{ label: 'Make it safer', detail: 'changes we tested, before and after', target: '', view: 'safer' as const }] : []),
    { label: 'If more people come', detail: 'the same place at 1.5, 2 and 3 times the crowd', target: 'plan-more' },
    { label: 'On the map', detail: 'parking, banners, barricades, volunteers and when', target: 'plan-on-map' },
    { label: 'Print', detail: 'one-page plan, banners, volunteer cards, permission annexure', target: 'print-share' },
    ...(isExitRun(scenario) ? [] : [{ label: 'Message for guests', detail: 'ready for WhatsApp', target: 'guest-message' }]),
    { label: 'Safety plan', detail: 'written out in Hindi or English', target: 'safety-plan' },
  ]
  const go = (it: Item) => {
    if (it.view) return onView(it.view)
    const el = document.getElementById(it.target)
    if (!el) return
    if (el instanceof HTMLDetailsElement) el.open = true
    el.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
  }
  return (
    <nav className="plan-guide" aria-label="In this plan">
      <h3>In this plan</h3>
      <ul>
        {items.map((it) => (
          <li key={it.label}>
            <button type="button" className="plan-guide-item" onClick={() => go(it)}>
              <strong>{it.label}</strong>
              <span>{it.detail}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
