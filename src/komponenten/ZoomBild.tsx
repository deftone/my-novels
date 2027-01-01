import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import type { Groesse } from '../daten/ausschnitt'
import { aufBild, GANZ, gezoomt, TIPP_ZOOM, verschoben, type Ansicht, type Punkt } from './zoom'

const DOPPELTIPP_MS = 300
/** Kleinere Bewegungen gelten noch als Tippen. */
const TIPP_PIXEL = 10

export interface Massstab {
  /** So viel der Bildbreite ist ein Pixel auf dem Bildschirm. */
  pixel: number
  /** Höhe des Bildes durch Breite. */
  verhaeltnis: number
}

/** Nimmt entgegen, was der Apple Pencil macht. Stellen im Bild gehen von 0 bis 1. */
export interface Stift {
  beginne: (stelle: Punkt, massstab: Massstab) => void
  bewege: (stellen: Punkt[], massstab: Massstab) => void
  beende: () => void
  brichAb: () => void
}

interface Props {
  adresse: string
  /** Liegt genau auf dem Bild und wird mit ihm vergrößert. */
  auflage?: (bild: Groesse) => ReactNode
  /**
   * Gesetzt, solange gemalt wird. Dann malt nur der Stift, niemals ein Finger. Verschieben und Zoomen brauchen so lange
   * zwei Finger, damit der aufliegende Handballen das Bild nicht verrutscht.
   */
  stift?: Stift
}

/** Bild zum Vergrößern mit zwei Fingern, Verschieben mit einem und Umschalten mit doppeltem Tippen. */
export function ZoomBild({ adresse, auflage, stift }: Props) {
  const flaeche = useRef<HTMLDivElement>(null)
  const img = useRef<HTMLImageElement>(null)
  const finger = useRef(new Map<number, Punkt>())
  const [ansicht, setAnsicht] = useState(GANZ)
  const [groesse, setGroesse] = useState<Groesse>()
  /** Kennung des Stifts, solange er aufliegt. */
  const malt = useRef<number>(undefined)
  const letzteZeit = useRef(0)
  // Mehrere Bewegungen können vor dem nächsten Zeichnen kommen, jede baut auf der vorigen auf.
  const aktuell = useRef(GANZ)
  /** Anfang der laufenden Berührung, solange sie noch ein Tipp sein kann. */
  const tipp = useRef<Punkt>(undefined)
  const letzterTipp = useRef<Punkt & { zeit: number }>(undefined)

  function zeige(neu: Ansicht) {
    aktuell.current = neu
    setAnsicht(neu)
  }

  // Beim Drehen des Geräts passt die alte Lage nicht mehr.
  useEffect(() => {
    const ganz = () => zeige(GANZ)
    window.addEventListener('resize', ganz)
    return () => window.removeEventListener('resize', ganz)
  }, [])

  /** undefined, solange das Bild noch lädt. */
  function masse() {
    if (!flaeche.current || !img.current?.naturalWidth) return undefined
    const r = flaeche.current.getBoundingClientRect()
    return {
      mitte: { x: r.left + r.width / 2, y: r.top + r.height / 2 },
      flaeche: { breite: r.width, hoehe: r.height },
      bild: { breite: img.current.naturalWidth, hoehe: img.current.naturalHeight },
    }
  }

  /** Mitte aller Finger und bei zweien ihr Abstand. */
  function griff() {
    const [a, b = a] = [...finger.current.values()] as [Punkt, Punkt?]
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, abstand: Math.hypot(a.x - b.x, a.y - b.y) }
  }

  function stelle(e: { clientX: number; clientY: number }, m: NonNullable<ReturnType<typeof masse>>) {
    return aufBild(aktuell.current, { x: e.clientX - m.mitte.x, y: e.clientY - m.mitte.y }, m.flaeche, m.bild)
  }

  function massstab({ flaeche: f, bild: b }: NonNullable<ReturnType<typeof masse>>): Massstab {
    return { pixel: 1 / (Math.min(f.breite / b.breite, f.hoehe / b.hoehe) * aktuell.current.zoom * b.breite), verhaeltnis: b.hoehe / b.breite }
  }

  function beginne(e: PointerEvent<HTMLDivElement>) {
    // Liegt der Stift auf, ist jede Berührung daneben der Handballen.
    if (malt.current !== undefined || finger.current.size >= 2 || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    if (stift && e.pointerType === 'pen') {
      const m = masse()
      if (!m) return
      finger.current.clear()
      malt.current = e.pointerId
      letzteZeit.current = e.timeStamp
      stift.beginne(stelle(e, m), massstab(m))
      return
    }
    finger.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    tipp.current = finger.current.size === 1 && !stift ? { x: e.clientX, y: e.clientY } : undefined
  }

  function bewege(e: PointerEvent) {
    if (malt.current === e.pointerId) {
      const m = masse()
      // Der Pencil meldet mehr Punkte, als der Bildschirm Bilder zeigt. Mit allen wird der Strich runder.
      // Ältere als die schon verarbeiteten weglassen, der Strich spränge sonst zurück.
      const alle = (e.nativeEvent.getCoalescedEvents?.() ?? []).filter((p) => p.timeStamp >= letzteZeit.current).sort((a, b) => a.timeStamp - b.timeStamp)
      letzteZeit.current = e.timeStamp
      if (m) stift?.bewege((alle.length > 0 ? alle : [e]).map((p) => stelle(p, m)), massstab(m))
      return
    }
    const m = finger.current.has(e.pointerId) && masse()
    if (!m) return
    if (tipp.current && Math.hypot(e.clientX - tipp.current.x, e.clientY - tipp.current.y) > TIPP_PIXEL) tipp.current = undefined
    const vorher = griff()
    finger.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (stift && finger.current.size < 2) return
    const jetzt = griff()
    let neu = aktuell.current
    if (finger.current.size === 2 && vorher.abstand > 0) {
      neu = gezoomt(neu, neu.zoom * jetzt.abstand / vorher.abstand, { x: vorher.x - m.mitte.x, y: vorher.y - m.mitte.y }, m.flaeche, m.bild)
    }
    zeige(verschoben(neu, jetzt.x - vorher.x, jetzt.y - vorher.y, m.flaeche, m.bild))
  }

  function lasseLos(e: PointerEvent) {
    if (malt.current === e.pointerId) {
      malt.current = undefined
      stift?.beende()
      return
    }
    if (!finger.current.delete(e.pointerId) || !tipp.current) return
    const hier = { ...tipp.current, zeit: e.timeStamp }
    const davor = letzterTipp.current
    tipp.current = undefined
    letzterTipp.current = hier
    if (!davor || hier.zeit - davor.zeit > DOPPELTIPP_MS || Math.hypot(hier.x - davor.x, hier.y - davor.y) > 4 * TIPP_PIXEL) return
    letzterTipp.current = undefined
    const m = masse()
    if (m) zeige(aktuell.current.zoom > 1 ? GANZ : gezoomt(GANZ, TIPP_ZOOM, { x: hier.x - m.mitte.x, y: hier.y - m.mitte.y }, m.flaeche, m.bild))
  }

  function brichAb(e: PointerEvent) {
    if (malt.current === e.pointerId) {
      malt.current = undefined
      stift?.brichAb()
      return
    }
    finger.current.delete(e.pointerId)
    tipp.current = undefined
  }

  return (
    <div ref={flaeche} className="zoomflaeche" onPointerDown={beginne} onPointerMove={bewege} onPointerUp={lasseLos} onPointerCancel={brichAb} onContextMenu={(e) => e.preventDefault()}>
      <div className="zoominhalt" style={{ transform: `translate(${ansicht.x}px, ${ansicht.y}px) scale(${ansicht.zoom})` }}>
        <img ref={img} src={adresse} alt="" draggable={false} onLoad={(e) => setGroesse({ breite: e.currentTarget.naturalWidth, hoehe: e.currentTarget.naturalHeight })} />
        {groesse && auflage?.(groesse)}
      </div>
    </div>
  )
}
