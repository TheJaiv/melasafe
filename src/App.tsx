import { useEffect, useState } from 'react'
import { EditorLayer } from './app/editor/EditorLayer'
import { EditorPanel } from './app/editor/EditorPanel'
import { useEditor } from './app/editor/useEditor'
import { MapView } from './app/MapView'
import { PlaceSearch } from './app/PlaceSearch'
import { Playback } from './app/PlaybackLayer'
import { normalizeScenario, PRESETS } from './app/scenario'
import { RunPanel, ScenarioPanel } from './app/ScenarioPanel'
import { ExampleButton } from './app/ExampleButton'
import { Shell } from './app/Shell'
import { SketchUpload } from './app/SketchUpload'
import type { StepId } from './app/Steps'
import { useSimulation } from './app/useSimulation'
import { kartikPurnimaMorning } from './shared/examples'
import type { Layout, Scenario } from './shared/types'
import { StatusPage } from './status/StatusPage'

const SCENARIO_KEY = 'melasafe.scenario.v1'

function loadScenario(): Scenario {
  try {
    const s = JSON.parse(localStorage.getItem(SCENARIO_KEY) ?? 'null') as Scenario | null
    if (s && typeof s.walkers === 'number' && typeof s.mode === 'string') return normalizeScenario(s)
  } catch {
    // ignore broken storage
  }
  return PRESETS[1].scenario
}

export default function App() {
  if (location.pathname.replace(/\/+$/, '') === '/status') return <StatusPage />
  return <Main />
}

function Main() {
  const editor = useEditor()
  const { layout } = editor
  const [scenario, setScenario] = useState<Scenario>(loadScenario)
  const sim = useSimulation()
  const [step, setStep] = useState<StepId>('place')

  function openDemo(demo: Layout) {
    editor.replaceLayout(demo)
    setScenario(kartikPurnimaMorning)
    setStep('run')
    sim.run(demo, kartikPurnimaMorning)
  }

  useEffect(() => {
    try {
      localStorage.setItem(SCENARIO_KEY, JSON.stringify(scenario))
    } catch {
      // storage blocked: fine, it just won't survive a reload
    }
  }, [scenario])

  return (
    <Shell
      step={step}
      onStep={setStep}
      map={(step) => (
        <MapView origin={layout.origin} walkArea={layout.walkArea}>
          <EditorLayer editor={editor} active={step === 'draw'} />
          {sim.state.status === 'done' && (step === 'run' || step === 'fix') && <Playback result={sim.state.result} layout={layout} />}
        </MapView>
      )}
      panel={(step) => {
        if (step === 'place')
          return (
            <>
              <ExampleButton onLoad={openDemo} />
              <PlaceSearch onPick={(p) => editor.setOrigin({ lat: p.lat, lng: p.lng })} />
            </>
          )
        if (step === 'draw')
          return (
            <>
              <EditorPanel editor={editor} />
              <SketchUpload shapeCount={layout.elements.length} onLoad={(elements) => editor.replaceLayout({ ...layout, elements })} />
            </>
          )
        if (step === 'scenario') return <ScenarioPanel scenario={scenario} onChange={setScenario} />
        if (step === 'run')
          return (
            <RunPanel
              layout={layout}
              scenario={scenario}
              sim={sim.state}
              onRun={() => sim.run(layout, normalizeScenario(scenario))}
              onCancel={sim.cancel}
            />
          )
        return null
      }}
    />
  )
}
