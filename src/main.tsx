import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createHashRouter, RouterProvider } from 'react-router'
import { App } from './App'
import { sichereAutomatisch } from './daten/automatik'
import { fordereDauerhaftenSpeicherAn } from './daten/speicher'
import { Fehlerseite } from './komponenten/DatenbankHinweis'
import './stil.css'

void fordereDauerhaftenSpeicherAn().catch(() => undefined)
sichereAutomatisch()

// Adressen mit #, weil GitHub Pages Unterseiten sonst nicht findet.
const router = createHashRouter([{ path: '*', element: <App />, errorElement: <Fehlerseite /> }])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
