import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Every page but the quick check (its own sheet comes last) keeps its styles in this one file, in this order. Left to the pages, which
// load when they open, their styles would land after the three sheets below that must win: phone, new look and dark.
import './index.css'
import 'maplibre-gl/dist/maplibre-gl.css'
import './app/planOverlay.css'
import './app/howWeGotThis.css'
import './app/darkSwitch.css'
import './app/home.css'
import './app/annexure.css'
import './app/permissionLetter.css'
import './app/printPack.css'
import './app/traffic.css'
import './app/results/results.css'
import './app/mode.css'
import './app/entrances.css'
import './demos/demos.css'
import './status/status.css'
import './validation/validation.css'
import './visitor/visitor.css'
import './app/phone.css' // after index.css, so it wins at equal weight
import './theme.css' // the opt-in new look; on only when <html> has .look-new (picked on /status, see app/look.ts)
import './dark.css' // dark mode (the default); on when <html> has .look-dark (app/dark.ts)
import { Pages } from './Pages'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Pages />
  </StrictMode>,
)
