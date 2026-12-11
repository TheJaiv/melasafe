import { useState } from 'react'
import { MapView } from './app/MapView'
import { PlaceSearch } from './app/PlaceSearch'
import { Shell } from './app/Shell'
import { exampleEveningRush, exampleTemple } from './shared/examples'
import type { Layout } from './shared/types'
import { simulate } from './sim'
import { StatusPage } from './status/StatusPage'

export default function App() {
  if (location.pathname.replace(/\/+$/, '') === '/status') return <StatusPage />
  return <Main />
}

function Main() {
  const [layout, setLayout] = useState<Layout>(exampleTemple)
  return (
    <Shell
      map={<MapView origin={layout.origin} walkArea={layout.walkArea} />}
      panel={(step) => {
        if (step === 'place') return <PlaceSearch onPick={(p) => setLayout((l) => ({ ...l, origin: { lat: p.lat, lng: p.lng } }))} />
        if (step === 'run') return <MockRun />
        return null
      }}
    />
  )
}

function MockRun() {
  const { metrics } = simulate(exampleTemple, exampleEveningRush)
  return (
    <p className="muted">
      Example run (mock data): peak {metrics.peakDensity} people/m², road jam {metrics.maxJamLengthM} m.
    </p>
  )
}
