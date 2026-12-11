import { Shell } from './app/Shell'
import { exampleEveningRush, exampleTemple } from './shared/examples'
import { simulate } from './sim'
import { StatusPage } from './status/StatusPage'

export default function App() {
  if (location.pathname.replace(/\/+$/, '') === '/status') return <StatusPage />
  return <Shell panel={(step) => (step === 'run' ? <MockRun /> : null)} />
}

function MockRun() {
  const { metrics } = simulate(exampleTemple, exampleEveningRush)
  return (
    <p className="muted">
      Example run (mock data): peak {metrics.peakDensity} people/m², road jam {metrics.maxJamLengthM} m.
    </p>
  )
}
