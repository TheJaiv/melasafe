import { Icon } from './icons'

export const STEPS = [
  { id: 'place', label: 'Your place', icon: 'place', hint: 'Find the place, line up your plan image, and draw gates, parking and roads.' },
  { id: 'event', label: 'Your event', icon: 'scenario', hint: 'How many people and cars come, when they arrive, and what we assume.' },
  { id: 'plan', label: 'Your plan', icon: 'plan', hint: 'Where cars park, where banners, barricades and volunteers go, and when.' },
] as const

export type StepId = (typeof STEPS)[number]['id']

export function Steps({ current, onChange }: { current: StepId; onChange: (id: StepId) => void }) {
  return (
    <ol className="steps">
      {STEPS.map((s, i) => (
        <li key={s.id}>
          <button
            type="button"
            className={s.id === current ? 'step step-current' : 'step'}
            aria-current={s.id === current ? 'step' : undefined}
            onClick={() => onChange(s.id)}
          >
            <span className="step-num">{i + 1}</span>
            <Icon name={s.icon} /> {s.label}
          </button>
        </li>
      ))}
    </ol>
  )
}

/** Back and Next buttons under the step panel, named after the step they go to. */
export function StepNav({ current, onChange }: { current: StepId; onChange: (id: StepId) => void }) {
  const i = STEPS.findIndex((s) => s.id === current)
  const prev = STEPS[i - 1]
  const next = STEPS[i + 1]
  return (
    <nav className="step-nav" aria-label="Next and back">
      <button type="button" className="btn" disabled={!prev} onClick={() => prev && onChange(prev.id)}>
        <Icon name="back" /> {prev?.label}
      </button>
      {next && (
        <button type="button" className="btn btn-main" onClick={() => onChange(next.id)}>
          Next: {next.label} <Icon name="next" />
        </button>
      )}
    </nav>
  )
}
