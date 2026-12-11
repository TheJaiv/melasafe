import { exampleEveningRush, exampleTemple } from './shared/examples'
import { simulate } from './sim'
import { StatusPage } from './status/StatusPage'

// Placeholder home screen. Task B02 replaces this with the map.
export default function App() {
  if (location.pathname.replace(/\/+$/, '') === '/status') return <StatusPage />
  const { metrics } = simulate(exampleTemple, exampleEveningRush)
  return (
    <main className="shell">
      <h1>MelaSafe</h1>
      <p>Test a mela or temple event on a map before it happens. Being built live at Rack It Up 2026.</p>
      <p className="muted">
        Example run (mock data): peak {metrics.peakDensity} people/m², road jam {metrics.maxJamLengthM} m.
      </p>
      <p>
        <a href="/status">Build status</a>
      </p>
    </main>
  )
}
