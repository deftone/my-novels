import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { Symbol } from './Symbol'
import { useVersuch } from './useVersuch'
import { ausweichen, verschoben, zielstelle, type Lage } from './ziehen'

/** So nah am Rand (in Pixeln) rollt die Seite beim Ziehen mit. Unten liegt noch die Knopfleiste. */
const RAND_OBEN = 90
const RAND_UNTEN = 150

interface Zug<T> {
  liste: T[]
  lagen: Lage[]
  von: number
  dy: number
}

interface Props<T> {
  /** Bestimmt das Aussehen, das Verschieben ist überall gleich. */
  klasse: string
  klasseVon?: (eintrag: T) => string
  eintraege: T[]
  name: (eintrag: T) => string
  /** `nachId` ist der neue Vorgänger, undefined heißt ganz nach oben. */
  onVerschiebe: (id: string, nachId: string | undefined) => Promise<void>
  children: (eintrag: T, stelle: number) => ReactNode
}

/** Liste, deren Einträge sich an einem Griff verschieben lassen. Überall sonst scrollt der Finger wie gewohnt. */
export function SortierbareListe<T extends { id: string }>({ klasse, klasseVon, eintraege, name, onVerschiebe, children }: Props<T>) {
  const ref = useRef<HTMLUListElement>(null)
  const [zug, setZug] = useState<Zug<T>>()
  /** Neue Reihenfolge, bis die Datenbank sie bestätigt. Sonst spränge der Eintrag kurz zurück. */
  const [vorlaeufig, setVorlaeufig] = useState<T[]>()
  const finger = useRef({ id: -1, y: 0, startY: 0, startRollen: 0 })
  const { laeuft, fehler, versuche } = useVersuch()

  useLayoutEffect(() => setVorlaeufig(undefined), [eintraege])

  const zieht = zug !== undefined
  useEffect(() => {
    if (!zieht) return
    let bild = requestAnimationFrame(function weiter() {
      const { y } = finger.current
      const unten = y - (window.innerHeight - RAND_UNTEN)
      const tempo = y < RAND_OBEN ? (y - RAND_OBEN) / 8 : unten > 0 ? unten / 8 : 0
      if (tempo) {
        window.scrollBy(0, tempo)
        folge()
      }
      bild = requestAnimationFrame(weiter)
    })
    return () => cancelAnimationFrame(bild)
  }, [zieht])

  function folge() {
    const { y, startY, startRollen } = finger.current
    const dy = y - startY + window.scrollY - startRollen
    setZug((z) => {
      if (!z) return z
      // Nicht weiter als bis zum Anfang und Ende der Liste, sonst würde die Seite endlos länger.
      const letzte = z.lagen.at(-1)!
      const eigene = z.lagen[z.von]!
      const grenze = Math.min(Math.max(dy, z.lagen[0]!.oben - eigene.oben), letzte.oben + letzte.hoehe - eigene.oben - eigene.hoehe)
      return grenze === z.dy ? z : { ...z, dy: grenze }
    })
  }

  function beginne(e: PointerEvent<HTMLButtonElement>, von: number) {
    if (zug || laeuft || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    finger.current = { id: e.pointerId, y: e.clientY, startY: e.clientY, startRollen: window.scrollY }
    const lagen = Array.from(ref.current!.children, (li) => ({ oben: (li as HTMLElement).offsetTop, hoehe: (li as HTMLElement).offsetHeight }))
    // Kommt während des Ziehens etwas durch den Abgleich, bleibt die Liste bis zum Loslassen stehen.
    setZug({ liste: vorlaeufig ?? eintraege, lagen, von, dy: 0 })
  }

  function bewege(e: PointerEvent) {
    if (!zug || e.pointerId !== finger.current.id) return
    finger.current.y = e.clientY
    folge()
  }

  function lasseLos(e: PointerEvent) {
    if (!zug || e.pointerId !== finger.current.id) return
    setZug(undefined)
    speichere(zug.liste, zug.von, zielstelle(zug.lagen, zug.von, zug.dy))
  }

  function brichAb(e: PointerEvent) {
    if (e.pointerId === finger.current.id) setZug(undefined)
  }

  /** Mit Tastatur: Pfeil hoch und runter auf dem Griff. */
  function taste(e: KeyboardEvent, von: number) {
    const nach = von + (e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0)
    if (nach === von) return
    e.preventDefault()
    if (!zug && !laeuft && nach >= 0 && nach < liste.length) speichere(liste, von, nach)
  }

  function speichere(alt: T[], von: number, nach: number) {
    if (von === nach) return
    const neu = verschoben(alt, von, nach)
    setVorlaeufig(neu)
    void versuche(async () => {
      try {
        await onVerschiebe(neu[nach]!.id, neu[nach - 1]?.id)
      } catch (e) {
        setVorlaeufig(undefined)
        throw e
      }
    })
  }

  const liste = zug?.liste ?? vorlaeufig ?? eintraege
  const nach = zug && zielstelle(zug.lagen, zug.von, zug.dy)

  function verschiebung(i: number): string | undefined {
    if (!zug) return undefined
    return `translateY(${i === zug.von ? zug.dy : ausweichen(zug.lagen, zug.von, nach!, i)}px)`
  }

  return (
    <>
      {fehler && <p role="alert" className="fehler">{fehler}</p>}
      <ul ref={ref} className={`sortierbar ${klasse}${zug ? ' zieht' : ''}`}>
        {liste.map((eintrag, i) => (
          <li key={eintrag.id} className={`${klasseVon?.(eintrag) ?? ''}${i === zug?.von ? ' gezogen' : ''}`} style={{ transform: verschiebung(i) }}>
            {liste.length > 1 && (
              <button
                type="button" className="griff" aria-label={`${name(eintrag)} verschieben`}
                onPointerDown={(e) => beginne(e, i)} onPointerMove={bewege} onPointerUp={lasseLos} onPointerCancel={brichAb}
                onKeyDown={(e) => taste(e, i)} onContextMenu={(e) => e.preventDefault()}
              ><Symbol name="griff" /></button>
            )}
            {children(eintrag, i)}
          </li>
        ))}
      </ul>
    </>
  )
}
