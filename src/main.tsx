import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { fordereDauerhaftenSpeicherAn } from './daten/speicher'
import './stil.css'

void fordereDauerhaftenSpeicherAn().catch(() => undefined)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
