import { Icon } from './icons'

export const STEPS = [
  { id: 'place', label: 'Place', hint: 'Find the venue on the map.' },
  { id: 'draw', label: 'Draw', hint: 'Draw gates, walls, stalls, parking and where people go.' },
  { id: 'scenario', label: 'Scenario', hint: 'How many people and cars, and when they arrive.' },
  { id: 'run', label: 'Run', hint: 'Simulate the crowd and the traffic.' },
  { id: 'fix', label: 'Fix it', hint: 'Try safer layouts and compare.' },
  { id: 'plan', label: 'Plan', hint: 'What to do on the day: parking, banners, barricades, volunteers and times.' },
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
            <Icon name={s.id} /> {s.label}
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
