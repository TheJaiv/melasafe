import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import './app/phone.css' // last, so it wins over index.css at equal weight
import './theme.css' // the look (ui-polish), after everything else

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
