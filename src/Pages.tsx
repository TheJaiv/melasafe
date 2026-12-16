import { lazy, Suspense } from 'react'
import { type Page, route } from './app/flow'
import { Home } from './app/Home'

// Each page loads its own code (B50): the map and the simulator are most of the download, and only the two planners need them.
const PAGES: Record<Exclude<Page, 'home'>, ReturnType<typeof lazy>> = {
  plan: lazy(() => import('./App')),
  check: lazy(() => import('./app/simple/SimpleFlow')),
  demos: lazy(() => import('./demos/DemosPage').then((m) => ({ default: m.DemosPage }))),
  validation: lazy(() => import('./validation/ValidationPage').then((m) => ({ default: m.ValidationPage }))),
  status: lazy(() => import('./status/StatusPage').then((m) => ({ default: m.StatusPage }))),
  // D09: what visitors open from a poster; it never loads the map editor or the simulator.
  go: lazy(() => import('./visitor/VisitorPage').then((m) => ({ default: m.VisitorPage }))),
}

/** Shows the page the URL asks for. */
export function Pages() {
  const page = route(location.pathname, location.search)
  if (page === 'home') return <Home />
  const Opened = PAGES[page]
  return (
    <Suspense fallback={null}>
      <Opened />
    </Suspense>
  )
}
