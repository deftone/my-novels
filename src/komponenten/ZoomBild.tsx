import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { GANZ, gezoomt, TIPP_ZOOM, verschoben, type Ansicht, type Punkt } from './zoom'

const DOPPELTIPP_MS = 300
/** Kleinere Bewegungen gelten noch als Tippen. */
const TIPP_PIXEL = 10

/** Bild zum Vergrößern mit zwei Fingern, Verschieben mit einem und Umschalten mit doppeltem Tippen. */
export function ZoomBild({ adresse }: { adresse: string }) {
  const flaeche = useRef<HTMLDivElement>(null)
  const img = useRef<HTMLImageElement>(null)
  const finger = useRef(new Map<number, Punkt>())
  const [ansicht, setAnsicht] = useState(GANZ)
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

  function beginne(e: PointerEvent<HTMLDivElement>) {
    if (finger.current.size >= 2 || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    finger.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    tipp.current = finger.current.size === 1 ? { x: e.clientX, y: e.clientY } : undefined
  }

  function bewege(e: PointerEvent) {
    const m = finger.current.has(e.pointerId) && masse()
    if (!m) return
    if (tipp.current && Math.hypot(e.clientX - tipp.current.x, e.clientY - tipp.current.y) > TIPP_PIXEL) tipp.current = undefined
    const vorher = griff()
    finger.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const jetzt = griff()
    let neu = aktuell.current
    if (finger.current.size === 2 && vorher.abstand > 0) {
      neu = gezoomt(neu, neu.zoom * jetzt.abstand / vorher.abstand, { x: vorher.x - m.mitte.x, y: vorher.y - m.mitte.y }, m.flaeche, m.bild)
    }
    zeige(verschoben(neu, jetzt.x - vorher.x, jetzt.y - vorher.y, m.flaeche, m.bild))
  }

  function lasseLos(e: PointerEvent) {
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
    finger.current.delete(e.pointerId)
    tipp.current = undefined
  }

  return (
    <div ref={flaeche} className="zoomflaeche" onPointerDown={beginne} onPointerMove={bewege} onPointerUp={lasseLos} onPointerCancel={brichAb} onContextMenu={(e) => e.preventDefault()}>
      <img ref={img} src={adresse} alt="" draggable={false} style={{ transform: `translate(${ansicht.x}px, ${ansicht.y}px) scale(${ansicht.zoom})` }} />
    </div>
  )
}
