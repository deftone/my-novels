import { useEffect, useRef, useState } from 'react'
import { fehlertext } from '../daten/waechter'

/**
 * Speichert Eingaben von selbst: nach kurzer Pause, beim Verlassen und wenn die App in den Hintergrund geht.
 * Solange etwas geändert wird, gilt der Entwurf. Was der Abgleich inzwischen bringt, tauscht ihn also nie unter den Fingern aus.
 * `undefined` ist als Wert nicht erlaubt, leer ist `null` oder ein leerer Text.
 */
export function useEntwurf<T>(gespeichert: T, onSpeichere: (wert: T) => Promise<void>, pause: number) {
  const [entwurf, setEntwurf] = useState<T>()
  const [aktiv, setAktiv] = useState(false)
  const [gesichert, setGesichert] = useState(true)
  const [fehler, setFehler] = useState<string>()
  /** Noch nicht gespeicherter Wert. Als Ref, damit auch das Aufräumen beim Verlassen der Seite den neuesten kennt. */
  const offen = useRef<T>(undefined)
  const uhr = useRef<ReturnType<typeof setTimeout>>(undefined)
  const speichern = useRef(onSpeichere)
  useEffect(() => { speichern.current = onSpeichere })

  async function sichere() {
    clearTimeout(uhr.current)
    const wert = offen.current
    if (wert === undefined) return
    offen.current = undefined
    try {
      await speichern.current(wert)
      setFehler(undefined)
      if (offen.current === undefined) setGesichert(true)
    } catch (e) {
      // Der Entwurf bleibt stehen und wird beim nächsten Anlass noch einmal gespeichert.
      if (offen.current === undefined) offen.current = wert
      setFehler(fehlertext(e))
    }
  }

  function aendere(wert: T) {
    setEntwurf(() => wert)
    setGesichert(false)
    offen.current = wert
    clearTimeout(uhr.current)
    uhr.current = setTimeout(() => void sichere(), pause)
  }

  // Beim Wechsel auf einen anderen Tab oder zurück zur Liste.
  useEffect(() => () => void sichere(), [])

  const schreibt = entwurf !== undefined
  useEffect(() => {
    if (!schreibt) return
    const beimVerlassen = () => { if (document.visibilityState === 'hidden') void sichere() }
    const beimSchliessen = () => void sichere()
    document.addEventListener('visibilitychange', beimVerlassen)
    window.addEventListener('pagehide', beimSchliessen)
    return () => {
      document.removeEventListener('visibilitychange', beimVerlassen)
      window.removeEventListener('pagehide', beimSchliessen)
    }
  }, [schreibt])

  // Fertig und gespeichert: wieder den gespeicherten Wert zeigen. Die Datenbank meldet ihn kurz verzögert.
  useEffect(() => {
    if (!schreibt || aktiv || !gesichert) return
    const warten = setTimeout(() => setEntwurf(undefined), gespeichert === entwurf ? 0 : 1000)
    return () => clearTimeout(warten)
  }, [schreibt, aktiv, gesichert, gespeichert, entwurf])

  return {
    wert: entwurf === undefined ? gespeichert : entwurf,
    fehler,
    aendere,
    beginne: () => setAktiv(true),
    beende: () => { setAktiv(false); void sichere() },
  }
}
