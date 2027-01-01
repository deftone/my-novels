import { useLiveQuery } from 'dexie-react-hooks'
import { memo, useEffect, useRef, useState } from 'react'
import type { Groesse } from '../daten/ausschnitt'
import { RASTER, type Strich } from '../daten/striche'
import { alsDicke, FARBEN, trifft } from './malwerkzeug'
import { strichpfad } from './strichpfad'
import { Symbol } from './Symbol'
import { useVersuch } from './useVersuch'
import type { Punkt } from './zoom'
import { ZoomBild, type Massstab, type Stift } from './ZoomBild'

/** Wo das Gemalte zu einem Bild liegt. */
export interface Zeichnung {
  lade: () => Promise<{ id: string; strich: Strich }[]>
  /** Ergibt die ID des Strichs. */
  legeAb: (strich: Strich) => Promise<string>
  /** Die Rückgabe holt die Striche zurück. */
  entferne: (ids: string[]) => Promise<() => Promise<void>>
}

/** So nah (in Pixeln auf dem Bildschirm) muss der Radierer einem Strich kommen. */
const RADIERER_PIXEL = 8
/** Bleibt bis zum Schließen der App gewählt, auch auf der nächsten Karte. */
let zuletzt = { farbe: FARBEN[0]!.wert, regler: 0.4 }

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
  /** Macht rückgängig, was seit dem Öffnen gemalt und radiert wurde, das Letzte zuletzt. */
  const [schritte, setSchritte] = useState<(() => Promise<void>)[]>([])
  const [werkzeug, setWerkzeug] = useState(zuletzt)
  const [radiert, setRadiert] = useState(false)
  /** Der laufende Zug mit dem Radierer. */
  const zug = useRef<{ von: Punkt; ids: Set<string> }>(undefined)
  /** Radiertes verschwindet sofort und nicht erst, wenn die Datenbank so weit ist. */
  const [weg, setWeg] = useState<ReadonlySet<string>>(new Set())
  const { laeuft, fehler, versuche } = useVersuch()

  useEffect(() => {
    const da = new Set(gespeichert?.map((s) => s.id))
    setUnterwegs((alle) => alle.some((u) => u.id && da.has(u.id)) ? alle.filter((u) => !u.id || !da.has(u.id)) : alle)
  }, [gespeichert, unterwegs])

  // Was die Datenbank nicht mehr hat, muss niemand mehr verstecken. Sonst bliebe es nach dem Zurückholen unsichtbar.
  useEffect(() => {
    const da = new Set(gespeichert?.map((s) => s.id))
    setWeg((alle) => [...alle].every((id) => da.has(id)) ? alle : new Set([...alle].filter((id) => da.has(id))))
  }, [gespeichert, weg])

  function waehle(neu: Partial<typeof zuletzt>) {
    zuletzt = { ...zuletzt, ...neu }
    setWerkzeug(zuletzt)
    setRadiert(false)
  }

  const merke = (zurueck: () => Promise<void>) => setSchritte((alle) => [...alle, zurueck])

  function zeige(strich: Strich | undefined) {
    aktuell.current = strich
    setOffen(strich)
  }

  function radiere(bis: Punkt, { pixel, verhaeltnis }: Massstab) {
    const z = zug.current
    if (!z) return
    const getroffen = (gespeichert ?? []).filter((s) => !z.ids.has(s.id) && trifft(s.strich, z.von, bis, RADIERER_PIXEL * pixel, verhaeltnis))
    z.von = bis
    if (getroffen.length === 0) return
    for (const s of getroffen) z.ids.add(s.id)
    setWeg((alle) => new Set([...alle, ...z.ids]))
  }

  const zeigeWieder = (ids: string[]) => setWeg((alle) => new Set([...alle].filter((id) => !ids.includes(id))))

  const radierer: Stift = {
    beginne: (s, m) => {
      zug.current = { von: s, ids: new Set() }
      radiere(s, m)
    },
    bewege: (stellen, m) => radiere(stellen.at(-1)!, m),
    beende: () => {
      const ids = [...zug.current?.ids ?? []]
      zug.current = undefined
      if (ids.length === 0) return
      void versuche(async () => {
        try {
          merke(await zeichnung.entferne(ids))
        } catch (e) {
          zeigeWieder(ids)
          throw e
        }
      })
    },
    brichAb: () => {
      zeigeWieder([...zug.current?.ids ?? []])
      zug.current = undefined
    },
  }

  const stift: Stift = {
    beginne: (s) => zeige({ farbe: werkzeug.farbe, dicke: alsDicke(werkzeug.regler), punkte: alsPunkt(s) }),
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
          merke(async () => {
            await zeichnung.entferne([id])
            setUnterwegs((alle) => alle.filter((u) => u.id !== id))
          })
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
    const letzter = schritte.at(-1)
    if (!letzter) return
    void versuche(async () => {
      await letzter()
      setSchritte((alle) => alle.filter((s) => s !== letzter))
    })
  }

  const da = new Set(gespeichert?.map((s) => s.id))
  return (
    <div className="malbild">
      <div className="malflaeche">
        <ZoomBild adresse={adresse} stift={malt ? radiert ? radierer : stift : undefined} auflage={(bild) => (
          <svg className="gemaltes" viewBox={`0 0 ${bild.breite} ${bild.hoehe}`} aria-hidden="true">
            {gespeichert?.filter((s) => !weg.has(s.id)).map((s) => <Strichbild key={s.id} strich={s.strich} bild={bild} />)}
            {unterwegs.filter((u) => !u.id || !da.has(u.id)).map((u) => <Strichbild key={u.nr} strich={u.strich} bild={bild} />)}
            {offen && <Strichbild strich={offen} bild={bild} />}
          </svg>
        )} />
        {malt && (fehler
          ? <p className="malhinweis" role="alert">{fehler}</p>
          : schritte.length === 0 && !offen && <p className="malhinweis">Male mit dem Apple Pencil. Zwei Finger verschieben und zoomen.</p>)}
        {!malt && <button type="button" className="symbolknopf malknopf" aria-label="Malen" onClick={() => setMalt(true)}><Symbol name="stift" /></button>}
      </div>
      {malt && (
        <div className="malleiste">
          <div className="farben" role="group" aria-label="Farbe">
            {FARBEN.map((f) => (
              <button key={f.name} type="button" className="farbe" aria-label={f.name} aria-pressed={!radiert && f.wert === werkzeug.farbe} style={{ background: f.wert }} onClick={() => waehle({ farbe: f.wert })} />
            ))}
          </div>
          <label className="dicke">
            <span className="probe"><span style={{ width: `${2 + 26 * werkzeug.regler}px`, background: werkzeug.farbe }} /></span>
            <input type="range" aria-label="Strichdicke" min={0} max={1} step={0.01} value={werkzeug.regler} onChange={(e) => waehle({ regler: Number(e.target.value) })} />
          </label>
          <button type="button" className="symbolknopf" aria-label="Radierer" aria-pressed={radiert} onClick={() => setRadiert(!radiert)}><Symbol name="radierer" /></button>
          <button type="button" className="symbolknopf" aria-label="Rückgängig" disabled={laeuft || schritte.length === 0} onClick={nimmZurueck}><Symbol name="rueckgaengig" /></button>
          <button type="button" className="fertig" onClick={() => setMalt(false)}>Fertig</button>
        </div>
      )}
    </div>
  )
}

/** Fertige Striche ändern sich nie und werden deshalb nur einmal gezeichnet. */
const Strichbild = memo(function Strichbild({ strich, bild }: { strich: Strich; bild: Groesse }) {
  return <path d={strichpfad(strich.punkte, bild)} stroke={strich.farbe} strokeWidth={strich.dicke * bild.breite} />
}, (a, b) => a.strich === b.strich && a.bild.breite === b.bild.breite && a.bild.hoehe === b.bild.hoehe)
