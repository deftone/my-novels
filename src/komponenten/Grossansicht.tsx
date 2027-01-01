import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Malbild, type Zeichnung } from './Malbild'
import { Symbol } from './Symbol'
import { useBildadresse } from './useBildadresse'
import { ZoomBild } from './ZoomBild'

/**
 * Merkt im Verlauf, welches Bild groß offen ist. Die Adresse bleibt gleich, es kommt nur ein Eintrag dazu.
 * So schließt auch die Zurück-Geste das Bild und verlässt nicht die Seite.
 */
export function useGrossansicht(kennung: string) {
  const { pathname, state } = useLocation()
  const navigate = useNavigate()
  const offen = (state as { grossbild?: string } | null)?.grossbild === kennung
  // Bis die Ansicht aufgeht, vergeht ein Moment. Ein doppelter Tipp käme sonst zweimal in den Verlauf.
  const angetippt = useRef(false)
  useEffect(() => { angetippt.current = offen }, [offen])
  return {
    offen,
    // Den übrigen Zustand mitnehmen, die Bearbeiten-Seite merkt sich darin, woher sie kam.
    oeffne: () => {
      if (angetippt.current) return
      angetippt.current = true
      void navigate(pathname, { state: { ...(state as object | null), grossbild: kennung } })
    },
    schliesse: () => void navigate(-1),
  }
}

/** So lange (in Millisekunden) blendet das Bild aus. Passt zur Dauer in stil.css. */
const AUSBLENDEN_MS = 300

/** Das ganze Bild auf dunklem Grund, ohne den gewählten Ausschnitt. Mit `zeichnung` lässt sich darauf malen. */
export function Grossansicht({ bild, schluessel, zeichnung, onSchliessen }: { bild: Blob; schluessel: string; zeichnung?: Zeichnung; onSchliessen: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const adresse = useBildadresse(bild, schluessel)
  const [schliesst, setSchliesst] = useState(false)
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal()
  }, [])

  // Beim Ausblenden fängt die Ansicht einen doppelten Tipp noch ab. Sonst träfe er den Knopf, der darunter liegt.
  // Schließt inzwischen die Zurück-Geste das Bild, räumt React den Wecker weg und es geht nur einen Schritt zurück.
  useEffect(() => {
    if (!schliesst) return
    const wecker = setTimeout(onSchliessen, AUSBLENDEN_MS)
    return () => clearTimeout(wecker)
  }, [schliesst])

  return (
    <dialog ref={ref} className={schliesst ? 'grossansicht schliesst' : 'grossansicht'} aria-label="Bild groß" onCancel={(e) => { e.preventDefault(); setSchliesst(true) }}>
      {adresse && (zeichnung ? <Malbild adresse={adresse} zeichnung={zeichnung} /> : <ZoomBild adresse={adresse} />)}
      <button type="button" className="symbolknopf" aria-label="Schließen" onClick={() => setSchliesst(true)}><Symbol name="schliessen" /></button>
    </dialog>
  )
}
