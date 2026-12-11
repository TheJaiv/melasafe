export const STEPS = [
  { id: 'place', label: 'Place', hint: 'Find the venue on the map.' },
  { id: 'draw', label: 'Draw', hint: 'Draw gates, walls, stalls, parking and where people go.' },
  { id: 'scenario', label: 'Scenario', hint: 'How many people and cars, and when they arrive.' },
  { id: 'run', label: 'Run', hint: 'Simulate the crowd and the traffic.' },
  { id: 'fix', label: 'Fix it', hint: 'Try safer layouts and compare.' },
  { id: 'plan', label: 'Plan', hint: 'Get a safety plan in Hindi or English.' },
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
            <span className="step-num">{i + 1}</span> {s.label}
          </button>
        </li>
      ))}
    </ol>
  )
}
