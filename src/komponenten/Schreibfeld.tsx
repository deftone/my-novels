import { useEffect, useRef, useState } from 'react'
import { fehlertext } from '../daten/waechter'

/** So lange nach dem letzten Tippen wird gespeichert, in Millisekunden. */
const PAUSE = 700

interface Props {
  name: string
  /** Der gespeicherte Text. */
  wert: string
  onSpeichere: (text: string) => Promise<void>
  autoFocus?: boolean
}

/**
 * Mitwachsendes Textfeld, das von selbst speichert: nach kurzer Pause, beim Verlassen und wenn die App in den Hintergrund geht.
 * Solange getippt wird, gilt der Entwurf. Was der Abgleich inzwischen bringt, tauscht den Text also nie unter den Fingern aus.
 */
export function Schreibfeld({ name, wert, onSpeichere, autoFocus }: Props) {
  const [entwurf, setEntwurf] = useState<string>()
  const [aktiv, setAktiv] = useState(false)
  const [gesichert, setGesichert] = useState(true)
  const [fehler, setFehler] = useState<string>()
  /** Noch nicht gespeicherter Text. Als Ref, damit auch das Aufräumen beim Verlassen der Seite den neuesten kennt. */
  const offen = useRef<string>(undefined)
  const uhr = useRef<ReturnType<typeof setTimeout>>(undefined)
  const speichern = useRef(onSpeichere)
  useEffect(() => { speichern.current = onSpeichere })

  async function sichere() {
    clearTimeout(uhr.current)
    const text = offen.current
    if (text === undefined) return
    offen.current = undefined
    try {
      await speichern.current(text)
      setFehler(undefined)
      if (offen.current === undefined) setGesichert(true)
    } catch (e) {
      // Der Text bleibt im Feld und wird beim nächsten Anlass noch einmal gespeichert.
      offen.current ??= text
      setFehler(fehlertext(e))
    }
  }

  function tippe(text: string) {
    setEntwurf(text)
    setGesichert(false)
    offen.current = text
    clearTimeout(uhr.current)
    uhr.current = setTimeout(() => void sichere(), PAUSE)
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

  // Fertig getippt und gespeichert: wieder den gespeicherten Text zeigen. Die Datenbank meldet ihn kurz verzögert.
  useEffect(() => {
    if (!schreibt || aktiv || !gesichert) return
    const warten = setTimeout(() => setEntwurf(undefined), wert === entwurf ? 0 : 1000)
    return () => clearTimeout(warten)
  }, [schreibt, aktiv, gesichert, wert, entwurf])

  const text = entwurf ?? wert
  return (
    <div className="schreibfeld">
      {/* Der unsichtbare Zwilling mit demselben Text gibt die Höhe vor. Das Leerzeichen zählt eine leere letzte Zeile mit. */}
      <div className="wachsend" data-text={`${text} `}>
        <textarea
          rows={1} aria-label={name} value={text} autoFocus={autoFocus}
          onChange={(e) => tippe(e.target.value)} onFocus={() => setAktiv(true)}
          onBlur={() => { setAktiv(false); void sichere() }}
        />
      </div>
      {fehler && <p role="alert" className="fehler">Noch nicht gespeichert. {fehler}</p>}
    </div>
  )
}
