import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import './app/phone.css' // last, so it wins over index.css at equal weight
import './theme.css' // the opt-in new look; on only when <html> has .look-new (picked on /status, see app/look.ts)
import './dark.css' // the opt-in dark mode; on only when <html> has .look-dark (app/dark.ts)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
