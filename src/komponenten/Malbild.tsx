import { useLiveQuery } from 'dexie-react-hooks'
import { memo, useEffect, useRef, useState } from 'react'
import type { Groesse } from '../daten/ausschnitt'
import { RASTER, type Strich } from '../daten/striche'
import { strichpfad } from './strichpfad'
import { Symbol } from './Symbol'
import { useVersuch } from './useVersuch'
import type { Punkt } from './zoom'
import { ZoomBild, type Stift } from './ZoomBild'

/** Wo das Gemalte zu einem Bild liegt. */
export interface Zeichnung {
  lade: () => Promise<{ id: string; strich: Strich }[]>
  /** Ergibt die ID des Strichs. */
  legeAb: (strich: Strich) => Promise<string>
  entferne: (id: string) => Promise<void>
}

const FARBE = '#b3261e'
const DICKE = 0.005
/** Dichter liegende Punkte sieht man nicht, sie kosten nur Platz. */
const MINDESTABSTAND = RASTER / 1000

const alsPunkt = ({ x, y }: Punkt): [number, number] => [Math.round(x * RASTER), Math.round(y * RASTER)]

/** Großes Bild, auf dem sich mit dem Apple Pencil malen lässt. Das Bild selbst bleibt unverändert. */
export function Malbild({ adresse, zeichnung }: { adresse: string; zeichnung: Zeichnung }) {
  const gespeichert = useLiveQuery(() => zeichnung.lade())
  const [malt, setMalt] = useState(false)
  /** Der Strich, der gerade entsteht. */
  const [offen, setOffen] = useState<Strich>()
  const aktuell = useRef<Strich>(undefined)
  /** Fertige Striche, bis sie aus der Datenbank zurückkommen. Sonst wären sie kurz verschwunden. */
  const [unterwegs, setUnterwegs] = useState<{ nr: number; strich: Strich; id?: string }[]>([])
  const nummer = useRef(0)
  /** Was seit dem Öffnen gemalt wurde, der letzte Strich zuletzt. */
  const [eigene, setEigene] = useState<string[]>([])
  const { laeuft, fehler, versuche } = useVersuch()

  useEffect(() => {
    const da = new Set(gespeichert?.map((s) => s.id))
    setUnterwegs((alle) => alle.some((u) => u.id && da.has(u.id)) ? alle.filter((u) => !u.id || !da.has(u.id)) : alle)
  }, [gespeichert, unterwegs])

  function zeige(strich: Strich | undefined) {
    aktuell.current = strich
    setOffen(strich)
  }

  const stift: Stift = {
    beginne: (s) => zeige({ farbe: FARBE, dicke: DICKE, punkte: alsPunkt(s) }),
    bewege: (stellen) => {
      if (!aktuell.current) return
      const punkte = [...aktuell.current.punkte]
      for (const s of stellen) {
        const [x, y] = alsPunkt(s)
        if (Math.hypot(x - punkte.at(-2)!, y - punkte.at(-1)!) >= MINDESTABSTAND) punkte.push(x, y)
      }
      zeige({ ...aktuell.current, punkte })
    },
    beende: () => {
      const strich = aktuell.current
      if (!strich) return
      zeige(undefined)
      const nr = nummer.current++
      setUnterwegs((alle) => [...alle, { nr, strich }])
      void versuche(async () => {
        try {
          const id = await zeichnung.legeAb(strich)
          setEigene((alle) => [...alle, id])
          setUnterwegs((alle) => alle.map((u) => u.nr === nr ? { ...u, id } : u))
        } catch (e) {
          setUnterwegs((alle) => alle.filter((u) => u.nr !== nr))
          throw e
        }
      })
    },
    brichAb: () => zeige(undefined),
  }

  function nimmZurueck() {
    const id = eigene.at(-1)
    if (!id) return
    void versuche(async () => {
      await zeichnung.entferne(id)
      setEigene((alle) => alle.filter((e) => e !== id))
      setUnterwegs((alle) => alle.filter((u) => u.id !== id))
    })
  }

  const da = new Set(gespeichert?.map((s) => s.id))
  return (
    <>
      <ZoomBild adresse={adresse} stift={malt ? stift : undefined} auflage={(bild) => (
        <svg className="gemaltes" viewBox={`0 0 ${bild.breite} ${bild.hoehe}`} aria-hidden="true">
          {gespeichert?.map((s) => <Strichbild key={s.id} strich={s.strich} bild={bild} />)}
          {unterwegs.filter((u) => !u.id || !da.has(u.id)).map((u) => <Strichbild key={u.nr} strich={u.strich} bild={bild} />)}
          {offen && <Strichbild strich={offen} bild={bild} />}
        </svg>
      )} />
      <div className="malleiste">
        {malt ? (
          <>
            <p>{fehler ? <span role="alert">{fehler}</span> : 'Male mit dem Apple Pencil. Zwei Finger verschieben und zoomen.'}</p>
            <button type="button" className="symbolknopf" aria-label="Rückgängig" disabled={laeuft || eigene.length === 0} onClick={nimmZurueck}><Symbol name="rueckgaengig" /></button>
            <button type="button" onClick={() => setMalt(false)}>Fertig</button>
          </>
        ) : <button type="button" className="symbolknopf" aria-label="Malen" onClick={() => setMalt(true)}><Symbol name="stift" /></button>}
      </div>
    </>
  )
}

/** Fertige Striche ändern sich nie und werden deshalb nur einmal gezeichnet. */
const Strichbild = memo(function Strichbild({ strich, bild }: { strich: Strich; bild: Groesse }) {
  return <path d={strichpfad(strich.punkte, bild)} stroke={strich.farbe} strokeWidth={strich.dicke * bild.breite} />
}, (a, b) => a.strich === b.strich && a.bild.breite === b.bild.breite && a.bild.hoehe === b.bild.hoehe)
