import type { ReactNode } from 'react'
import { DarkSwitch } from './DarkSwitch'
import { FirstRunHint } from './FirstRunHint'
import { Mark } from './Mark'
import { ModeSwitch } from './ModeSwitch'
import { STEPS, Steps, StepNav, type StepId } from './Steps'

/** Page layout: steps and step panel on the left, large map area on the right (stacked on phones). */
export function Shell({
  step,
  onStep,
  map,
  panel,
}: {
  step: StepId
  onStep: (step: StepId) => void
  map?: (step: StepId) => ReactNode
  panel?: (step: StepId) => ReactNode
}) {
  const info = STEPS.find((s) => s.id === step)!
  return (
    <div className={`app step-${step}`}>
      <aside className="side">
        <header className="side-head">
          <div className="side-title">
            <h1>
              <a href="/" className="home-link">
                <Mark />
                MelaSafe
              </a>
            </h1>
            <DarkSwitch />
          </div>
          <p className="muted">Check the crowd before you sign the permission.</p>
          <ModeSwitch mode="full" />
        </header>
        <Steps current={step} onChange={onStep} />
        <section className="panel" key={step}>
          <h2>{info.label}</h2>
          <p className="muted">{info.hint}</p>
          <FirstRunHint step={step} />
          {panel?.(step)}
        </section>
        <StepNav current={step} onChange={onStep} />
        <footer className="side-foot">
          <p className="disclaimer">Flags risky spots. Does not certify an event as safe.</p>
          <a href="/demos">Demos</a> · <a href="/validation">Validation</a> · <a href="/status">Build status</a>
        </footer>
      </aside>
      <div className="map-area">{map?.(step) ?? <div className="map-empty muted">Map goes here.</div>}</div>
    </div>
  )
}
