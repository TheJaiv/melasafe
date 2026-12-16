// The crowd heatmap of each demo on /demos (B32), drawn once so nobody has to run a simulation to see it. Each is
// the run the app itself does when the demo opens, drawn with the same component as "See it as one picture".
// Run after changing a demo or the simulator: npx tsx --tsconfig tsconfig.app.json scripts/demo-pictures.ts
// (scripts/demo-pictures.test.ts fails when a saved picture no longer matches.)

import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { exampleWithRoads, parseRoads } from '../src/app/exampleVenue.ts'
import { CrowdMap } from '../src/app/simple/CrowdMap.tsx'
import { withoutBuildings } from '../src/app/tileBuildings.ts'
import { demoLayout } from '../src/demos/demoBuildings.ts'
import { SHOWN_DEMOS, type Demo } from '../src/demos/demos.ts'
import { DEFAULT_SIM_OPTIONS, type Layout } from '../src/shared/types.ts'
import { runSimulation } from '../src/sim/engine.ts'

// APP_SIM_OPTIONS in src/app/useSimulation.ts, which plain node cannot import; the test holds the two equal.
export const PICTURE_SIM_OPTIONS = { ...DEFAULT_SIM_OPTIONS, frameEverySec: 10 }

export const PICTURES_DIR = new URL('../public/demo-maps/', import.meta.url)

/** The layout the app runs when this demo opens (App.tsx, demoRun). */
export async function runLayoutOf(demo: Demo): Promise<Layout> {
  // In the browser the Pushkar roads are fetched; here they are read from the same file.
  const layout =
    demo.id === 'pushkar'
      ? exampleWithRoads(parseRoads(JSON.parse(readFileSync(new URL('../public/venues/pushkar.roads.json', import.meta.url), 'utf8'))))
      : await demo.load()
  return demoLayout(withoutBuildings(layout))
}

/** What the run depends on apart from the simulator itself, so a changed demo is noticed without running it. */
export async function inputsOf(demo: Demo): Promise<string> {
  const text = JSON.stringify([await runLayoutOf(demo), demo.scenario, PICTURE_SIM_OPTIONS])
  return createHash('sha256').update(text).digest('hex').slice(0, 16)
}

// Inside an <img> the page's stylesheets do not apply, so the labels and the paper colour travel with the picture.
const STYLE =
  '<style>svg{background:#fafaf7;font-family:system-ui,sans-serif}.crowd-label{fill:#1a1a1a;paint-order:stroke;stroke:#fff;stroke-width:.25em;stroke-linejoin:round}</style>'

export async function demoPicture(demo: Demo): Promise<string> {
  const layout = await runLayoutOf(demo)
  const result = runSimulation(layout, demo.scenario, PICTURE_SIM_OPTIONS)
  const figure = renderToStaticMarkup(createElement(CrowdMap, { layout, result, noBuildings: false }))
  const svg = figure.slice(figure.indexOf('<svg'), figure.indexOf('</svg>') + '</svg>'.length)
  const open = svg.indexOf('>') + 1
  const head = svg.slice(0, open).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')
  return `<!-- inputs ${await inputsOf(demo)} -->\n${head}${STYLE}${svg.slice(open)}\n`
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  mkdirSync(PICTURES_DIR, { recursive: true })
  for (const demo of SHOWN_DEMOS) {
    const started = Date.now()
    const picture = await demoPicture(demo)
    writeFileSync(new URL(`${demo.id}.svg`, PICTURES_DIR), picture)
    console.log(`${demo.id}: ${(picture.length / 1024).toFixed(0)} KB, ${((Date.now() - started) / 1000).toFixed(1)} s`)
  }
}
