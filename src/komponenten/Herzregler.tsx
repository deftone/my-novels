import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { verschobenerWert, willVerschieben } from './regler'

interface Props {
  links: string
  rechts: string
  /** 0 bis 100. `null` heißt nicht ausgefüllt, 50 bewusst die Mitte. */
  wert: number | null
  onAendern: (wert: number | null) => void
}

/** Herz zwischen zwei Gegensätzen. Nur das Herz selbst reagiert, und nur auf waagerechtes Ziehen, damit Scrollen nichts verstellt. */
export function Herzregler({ links, rechts, wert, onAendern }: Props) {
  const bahn = useRef<HTMLDivElement>(null)
  const finger = useRef<{ id: number; x: number; y: number; zieht: boolean }>(undefined)
  /** Stelle während des Ziehens. Gespeichert wird erst beim Loslassen. */
  const [vorschau, setVorschau] = useState<number>()
  const start = wert ?? 50
  const name = `${links} bis ${rechts}`

  function beginne(e: PointerEvent<HTMLDivElement>) {
    if (finger.current || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    finger.current = { id: e.pointerId, x: e.clientX, y: e.clientY, zieht: false }
  }

  function stelle(e: PointerEvent): number | undefined {
    const f = finger.current
    if (!f || e.pointerId !== f.id) return undefined
    const dx = e.clientX - f.x
    f.zieht ||= willVerschieben(dx, e.clientY - f.y)
    return f.zieht ? verschobenerWert(start, dx, bahn.current!.clientWidth) : undefined
  }

  function bewege(e: PointerEvent) {
    const neu = stelle(e)
    if (neu !== undefined) setVorschau(neu)
  }

  function lasseLos(e: PointerEvent) {
    if (e.pointerId !== finger.current?.id) return
    const neu = stelle(e)
    finger.current = undefined
    setVorschau(undefined)
    if (neu !== undefined) onAendern(neu)
    // Nur angetippt: Ein blasses Herz bleibt damit bewusst in der Mitte.
    else if (wert === null) onAendern(50)
  }

  /** Der Browser scrollt oder unterbricht: alles bleibt, wie es war. */
  function brichAb(e: PointerEvent) {
    if (e.pointerId !== finger.current?.id) return
    finger.current = undefined
    setVorschau(undefined)
  }

  function taste(e: KeyboardEvent) {
    const neu = { ArrowLeft: start - 5, ArrowDown: start - 5, ArrowRight: start + 5, ArrowUp: start + 5, Home: 0, End: 100, Enter: start, ' ': start }[e.key]
    if (neu === undefined) return
    e.preventDefault()
    onAendern(Math.min(100, Math.max(0, neu)))
  }

  const zeigt = vorschau ?? wert
  return (
    <div className="regler">
      <span>{links}</span><span>{rechts}</span>
      <div ref={bahn} className="bahn">
        <div
          role="slider" tabIndex={0} className={zeigt === null ? 'herz blass' : 'herz'} style={{ left: `${zeigt ?? 50}%` }}
          aria-label={name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={zeigt ?? 50} aria-valuetext={zeigt === null ? 'nicht ausgefüllt' : undefined}
          onPointerDown={beginne} onPointerMove={bewege} onPointerUp={lasseLos} onPointerCancel={brichAb} onKeyDown={taste} onContextMenu={(e) => e.preventDefault()}
        >
          <Herz />
        </div>
      </div>
      {wert !== null && <button type="button" className="zurueckstellen" aria-label={`${name} zurücksetzen`} onClick={() => onAendern(null)}>✕</button>}
    </div>
  )
}

export const Herz = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 27.5C9 22 4 17.5 4 11.5 4 7.5 7 5 10.2 5c2.5 0 4.6 1.4 5.8 3.7C17.2 6.4 19.3 5 21.8 5 25 5 28 7.5 28 11.5c0 6-5 10.5-12 16z" /></svg>
)
