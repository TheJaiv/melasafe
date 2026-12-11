import { useEffect, useState } from 'react'
import { EditorLayer } from './app/editor/EditorLayer'
import { EditorPanel } from './app/editor/EditorPanel'
import { useEditor } from './app/editor/useEditor'
import { MapView } from './app/MapView'
import { PlaceSearch } from './app/PlaceSearch'
import { Playback } from './app/PlaybackLayer'
import { normalizeScenario, PRESETS } from './app/scenario'
import { RunPanel, ScenarioPanel } from './app/ScenarioPanel'
import { Compare } from './app/Compare'
import { ExampleButton } from './app/ExampleButton'
import { FixPanel } from './app/FixPanel'
import { Shell } from './app/Shell'
import { SketchUpload } from './app/SketchUpload'
import type { StepId } from './app/Steps'
import { useFixIt } from './app/useFixIt'
import { inputKey, useSimulation } from './app/useSimulation'
import { findDemo } from './demos/demos'
import { DemosPage } from './demos/DemosPage'
import { kartikPurnimaMorning } from './shared/examples'
import type { Layout, Scenario } from './shared/types'
import { StatusPage } from './status/StatusPage'

const SCENARIO_KEY = 'melasafe.scenario.v1'
const PLAN_VIEW_KEY = 'melasafe.planView.v1'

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
  const path = location.pathname.replace(/\/+$/, '')
  if (path === '/status') return <StatusPage />
  if (path === '/demos') return <DemosPage />
  return <Main />
}

function Main() {
  const editor = useEditor()
  const { layout } = editor
  const [scenario, setScenario] = useState<Scenario>(loadScenario)
  const sim = useSimulation()
  const fixit = useFixIt()
  const [step, setStep] = useState<StepId>('place')
  // Plan view hides the real map for made-up venues (generated and sample demos), whose roads do not match it.
  const [planView, setPlanView] = useState(() => {
    try {
      return localStorage.getItem(PLAN_VIEW_KEY) === '1'
    } catch {
      return false
    }
  })

  function openDemo(demo: Layout, demoScenario: Scenario = kartikPurnimaMorning, madeUp = false) {
    fixit.reset()
    editor.replaceLayout(demo)
    setPlanView(madeUp)
    setScenario(demoScenario)
    setStep('run')
    sim.run(demo, demoScenario)
  }

  // /?demo=<id> from the /demos page (B13): open that demo and run it. The URL is cleared first,
  // so a reload (or StrictMode's second effect run) does not open it twice.
  useEffect(() => {
    const demo = findDemo(new URLSearchParams(location.search).get('demo'))
    if (!demo) return
    history.replaceState(null, '', '/')
    void demo.load().then((l) => openDemo(l, demo.scenario, demo.kind !== 'real'))
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(PLAN_VIEW_KEY, planView ? '1' : '0')
    } catch {
      // storage blocked: fine
    }
  }, [planView])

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
      map={(step) => {
        // Fix it with a checked fix open: before and after side by side.
        const { search, check } = fixit
        const base = sim.state.status === 'done' && sim.state.inputKey === inputKey(layout, scenario) ? sim.state.result : null
        if (step === 'fix' && base && search.status === 'done' && check?.status === 'done') {
          const chosen = search.fixes[check.index]
          return (
            <Compare
              plain={planView}
              before={{ label: 'Your layout', layout, result: base }}
              after={{
                label: `With the fix: ${chosen.fix.description}`,
                layout: chosen.layout,
                result: check.result,
                highlightId: chosen.fix.targetId,
              }}
            />
          )
        }
        return (
          <MapView origin={layout.origin} walkArea={layout.walkArea} plain={planView} onShowRealMap={() => setPlanView(false)}>
            <EditorLayer editor={editor} active={step === 'draw'} />
            {sim.state.status === 'done' && (step === 'run' || step === 'fix') && <Playback result={sim.state.result} layout={layout} />}
          </MapView>
        )
      }}
      panel={(step) => {
        if (step === 'place')
          return (
            <>
              <ExampleButton onLoad={(l) => openDemo(l)} />
              <PlaceSearch
                onPick={(p) => {
                  setPlanView(false)
                  editor.setOrigin({ lat: p.lat, lng: p.lng })
                }}
              />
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
        if (step === 'fix')
          return (
            <FixPanel
              layout={layout}
              scenario={scenario}
              sim={sim.state}
              fixit={fixit}
              onRunBaseline={() => sim.run(layout, normalizeScenario(scenario))}
              onUse={(fixed) => {
                fixit.reset()
                editor.replaceLayout(fixed)
                setStep('run')
                sim.run(fixed, normalizeScenario(scenario))
              }}
            />
          )
        return null
      }}
    />
  )
}
