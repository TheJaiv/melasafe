import { EditorLayer } from './app/editor/EditorLayer'
import { EditorPanel } from './app/editor/EditorPanel'
import { useEditor } from './app/editor/useEditor'
import { MapView } from './app/MapView'
import { PlaceSearch } from './app/PlaceSearch'
import { Shell } from './app/Shell'
import { exampleEveningRush, exampleTemple } from './shared/examples'
import { simulate } from './sim'
import { StatusPage } from './status/StatusPage'

export default function App() {
  if (location.pathname.replace(/\/+$/, '') === '/status') return <StatusPage />
  return <Main />
}

function Main() {
  const editor = useEditor()
  const { layout } = editor
  return (
    <Shell
      map={(step) => (
        <MapView origin={layout.origin} walkArea={layout.walkArea}>
          <EditorLayer editor={editor} active={step === 'draw'} />
        </MapView>
      )}
      panel={(step) => {
        if (step === 'place') return <PlaceSearch onPick={(p) => editor.setOrigin({ lat: p.lat, lng: p.lng })} />
        if (step === 'draw') return <EditorPanel editor={editor} />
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
