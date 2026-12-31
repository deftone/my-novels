import type { MouseEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Symbol } from './Symbol'

/** Gibt die Ansicht beim Öffnen des Bearbeitens mit. */
export const VON_ANSICHT = { vonAnsicht: true }

/**
 * Führt vom Bearbeiten zurück zur Ansicht. Steht sie im Verlauf direkt davor, geht es dorthin zurück,
 * sonst führte die Zurück-Geste danach wieder ins Bearbeiten.
 */
export function useZurAnsicht(): (e: MouseEvent) => void {
  const { state } = useLocation()
  const navigate = useNavigate()
  return (e) => {
    if (!(state as { vonAnsicht?: boolean } | null)?.vonAnsicht) return
    e.preventDefault()
    void navigate(-1)
  }
}

/** Pfeil oben links. */
export function Zurueck({ nach, name, onClick }: { nach: string; name: string; onClick?: (e: MouseEvent) => void }) {
  return <Link to={nach} className="symbolknopf" aria-label={name} onClick={onClick}><Symbol name="zurueck" /></Link>
}
