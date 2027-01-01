import { useLiveQuery } from 'dexie-react-hooks'
import { memo, useEffect, useRef, useState } from 'react'
import type { Groesse } from '../daten/ausschnitt'
import { RASTER, type GespeicherterStrich, type Strich } from '../daten/striche'
import { Dialog } from './Dialog'
import { alsDicke, ARTEN, FARBEN, radiere, type Strichart } from './malwerkzeug'
import { musterpfad } from './muster'
import { strichpfad } from './strichpfad'
import { Symbol } from './Symbol'
import { useVersuch } from './useVersuch'
import type { Punkt } from './zoom'
import { ZoomBild, type Massstab, type Stift } from './ZoomBild'

/** Wo das Gemalte zu einem Bild liegt. */
export interface Zeichnung {
  lade: () => Promise<GespeicherterStrich[]>
  /** Ergibt die ID des Strichs. */
  legeAb: (strich: Strich) => Promise<string>
  /** Ersetzt Striche durch ihre Reste, ohne Rest verschwinden sie. Die Rückgabe stellt die ganzen wieder her. */
  ersetze: (neu: ReadonlyMap<string, GespeicherterStrich[]>) => Promise<() => Promise<void>>
}

/** Halbe Breite des Radierers auf dem Bildschirm. Vergrößert radiert man dadurch feiner. */
const RADIERER_PIXEL = 9
/** Bleibt bis zum Schließen der App gewählt, auch auf der nächsten Karte. */
let zuletzt: { farbe: string; regler: number; art: Strichart } = { farbe: FARBEN[0]!.wert, regler: 0.4, art: 'durchgezogen' }

/** Dichter liegende Punkte sieht man nicht, sie kosten nur Platz. */
const MINDESTABSTAND = RASTER / 1000

const alsPunkt = ({ x, y }: Punkt): [number, number] => [Math.round(x * RASTER), Math.round(y * RASTER)]

/** Großes Bild, auf dem sich mit dem Apple Pencil malen lässt. Das Bild selbst bleibt unverändert. */
export function Malbild({ adresse, zeichnung }: { adresse: string; zeichnung: Zeichnung }) {
  const gespeichert = useLiveQuery(() => zeichnung.lade())
  const [malt, setMalt] = useState(false)
  /** Nur zum Ansehen ausgeblendet, beim nächsten Öffnen ist alles wieder da. */
  const [versteckt, setVersteckt] = useState(false)
  const [fragtNach, setFragtNach] = useState(false)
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
  /** Wo der Radierer gerade ist, `radius` als Anteil der Bildbreite. */
  const [radierer, setRadierer] = useState<Punkt & { radius: number }>()
  const radiererBei = useRef<Punkt>(undefined)
  /** Was der laufende Zug mit dem Radierer von den Strichen übrig lässt. */
  const [zug, setZug] = useState<ReadonlyMap<string, Strich[]>>(new Map())
  const zugJetzt = useRef(zug)
  /** Abgeschlossene Züge, bis die Reste aus der Datenbank zurückkommen. Die Reste haben hier schon ihre endgültige ID. */
  const [ersetzt, setErsetzt] = useState<ReadonlyMap<string, GespeicherterStrich[]>>(new Map())
  const { laeuft, fehler, versuche } = useVersuch()

  useEffect(() => {
    const da = new Set(gespeichert?.map((s) => s.id))
    setUnterwegs((alle) => alle.some((u) => u.id && da.has(u.id)) ? alle.filter((u) => !u.id || !da.has(u.id)) : alle)
  }, [gespeichert, unterwegs])

  // Auch ein Rest kann schon wieder radiert sein, bevor die Datenbank so weit ist.
  const ohneRadiertes = (s: GespeicherterStrich): GespeicherterStrich[] => ersetzt.get(s.id)?.flatMap(ohneRadiertes) ?? [s]
  const sichtbar = gespeichert?.flatMap(ohneRadiertes) ?? []

  // Kennt die Datenbank die Reste, ist der Eintrag erledigt. Er würde sonst nach „Rückgängig“ den ganzen Strich verdecken.
  useEffect(() => {
    const gebraucht = new Set<string>()
    const suche = (id: string) => {
      const reste = ersetzt.get(id)
      if (!reste) return
      gebraucht.add(id)
      for (const r of reste) suche(r.id)
    }
    for (const s of gespeichert ?? []) suche(s.id)
    if (gebraucht.size < ersetzt.size) setErsetzt((alle) => new Map([...alle].filter(([id]) => gebraucht.has(id) || !ersetzt.has(id))))
  }, [gespeichert, ersetzt])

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

  function zeigeZug(neu: ReadonlyMap<string, Strich[]>) {
    zugJetzt.current = neu
    setZug(neu)
  }

  function radiereBis(bis: Punkt, { pixel, verhaeltnis }: Massstab) {
    const von = radiererBei.current ?? bis
    const radius = RADIERER_PIXEL * pixel
    radiererBei.current = bis
    setRadierer({ ...bis, radius })
    const neu = new Map(zugJetzt.current)
    for (const s of sichtbar) {
      const bisher = neu.get(s.id) ?? [s.strich]
      const reste = bisher.map((r) => radiere(r, von, bis, radius, verhaeltnis))
      if (reste.some((r) => r)) neu.set(s.id, reste.flatMap((r, i) => r ?? [bisher[i]!]))
    }
    zeigeZug(neu)
  }

  function beendeZug() {
    radiererBei.current = undefined
    setRadierer(undefined)
    zeigeZug(new Map())
  }

  /** Zeigt sofort das Ergebnis und speichert es danach. */
  function ersetze(neu: ReadonlyMap<string, GespeicherterStrich[]>) {
    const vergiss = () => setErsetzt((alle) => new Map([...alle].filter(([id]) => !neu.has(id))))
    setErsetzt((alle) => new Map([...alle, ...neu]))
    void versuche(async () => {
      try {
        const stelleWiederHer = await zeichnung.ersetze(neu)
        merke(async () => {
          await stelleWiederHer()
          vergiss()
        })
      } catch (e) {
        vergiss()
        throw e
      }
    })
  }

  const radierstift: Stift = {
    beginne: radiereBis,
    bewege: (stellen, m) => radiereBis(stellen.at(-1)!, m),
    beende: () => {
      const neu = new Map([...zugJetzt.current].map(([id, reste]) => [id, reste.map((strich) => ({ id: crypto.randomUUID(), strich }))]))
      beendeZug()
      if (neu.size > 0) ersetze(neu)
    },
    brichAb: beendeZug,
  }

  const stift: Stift = {
    beginne: (s) => zeige({ farbe: werkzeug.farbe, dicke: alsDicke(werkzeug.regler), ...(werkzeug.art !== 'durchgezogen' && { art: werkzeug.art }), punkte: alsPunkt(s) }),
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
            await zeichnung.ersetze(new Map([[id, []]]))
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
        <ZoomBild adresse={adresse} stift={malt ? radiert ? radierstift : stift : undefined} auflage={(bild) => (
          !versteckt && <svg className="gemaltes" viewBox={`0 0 ${bild.breite} ${bild.hoehe}`} aria-hidden="true">
            {sichtbar.flatMap((s) => (zug.get(s.id) ?? [s.strich]).map((strich, i) => <Strichbild key={`${s.id}/${i}`} strich={strich} bild={bild} />))}
            {unterwegs.filter((u) => !u.id || !da.has(u.id)).map((u) => <Strichbild key={u.nr} strich={u.strich} bild={bild} />)}
            {offen && <Strichbild strich={offen} bild={bild} />}
            {radierer && <circle className="radierer" cx={radierer.x * bild.breite} cy={radierer.y * bild.hoehe} r={radierer.radius * bild.breite} strokeWidth={radierer.radius * bild.breite / 6} />}
          </svg>
        )} />
        {malt && (fehler
          ? <p className="malhinweis" role="alert">{fehler}</p>
          : schritte.length === 0 && !offen && <p className="malhinweis">Male mit dem Apple Pencil. Zwei Finger verschieben und zoomen.</p>)}
        {!malt && (
          <div className="malknoepfe">
            {sichtbar.length > 0 && (
              <button type="button" className="symbolknopf" aria-label={versteckt ? 'Gemaltes einblenden' : 'Gemaltes ausblenden'} onClick={() => setVersteckt(!versteckt)}>
                <Symbol name={versteckt ? 'augeZu' : 'auge'} />
              </button>
            )}
            <button type="button" className="symbolknopf" aria-label="Malen" onClick={() => { setVersteckt(false); setMalt(true) }}><Symbol name="stift" /></button>
          </div>
        )}
      </div>
      {malt && (
        <div className="malleiste">
          <div className="farben" role="group" aria-label="Farbe">
            {FARBEN.map((f) => (
              <button key={f.name} type="button" className="farbe" aria-label={f.name} aria-pressed={!radiert && f.wert === werkzeug.farbe} style={{ background: f.wert }} onClick={() => waehle({ farbe: f.wert })} />
            ))}
          </div>
          <div className="farben" role="group" aria-label="Strichart">
            {ARTEN.map((art) => (
              <button key={art} type="button" className="strichart" aria-label={art} aria-pressed={!radiert && art === werkzeug.art} onClick={() => waehle({ art })}>
                <svg viewBox="0 0 30 10" aria-hidden="true"><path d="M4 5h22.100" strokeDasharray={{ durchgezogen: undefined, gestrichelt: '5 8.500', gepunktet: '0.010 7.330' }[art]} /></svg>
              </button>
            ))}
          </div>
          <label className="dicke">
            <span className="probe"><span style={{ width: `${2 + 26 * werkzeug.regler}px`, background: werkzeug.farbe }} /></span>
            <input type="range" aria-label="Strichdicke" min={0} max={1} step={0.01} value={werkzeug.regler} onChange={(e) => waehle({ regler: Number(e.target.value) })} />
          </label>
          <div className="farben">
            <button type="button" className="symbolknopf" aria-label="Radierer" aria-pressed={radiert} onClick={() => setRadiert(!radiert)}><Symbol name="radierer" /></button>
            <button type="button" className="symbolknopf" aria-label="Rückgängig" disabled={laeuft || schritte.length === 0} onClick={nimmZurueck}><Symbol name="rueckgaengig" /></button>
            <button type="button" className="symbolknopf" aria-label="Alles Gemalte löschen" disabled={laeuft || sichtbar.length === 0} onClick={() => setFragtNach(true)}><Symbol name="papierkorb" /></button>
            <button type="button" className="fertig" onClick={() => setMalt(false)}>Fertig</button>
          </div>
        </div>
      )}
      {fragtNach && (
        <Dialog titel="Alles Gemalte löschen?" onSchliessen={() => setFragtNach(false)}>
          <p>Alles, was auf diese Karte gemalt ist, wird auf allen Geräten gelöscht. Die Karte selbst bleibt. Mit „Rückgängig“ kannst du es zurückholen, solange die Karte offen ist.</p>
          <div className="knopfzeile">
            <button type="button" className="zweit" autoFocus onClick={() => setFragtNach(false)}>Behalten</button>
            <button type="button" className="gefahr" disabled={laeuft} onClick={() => { setFragtNach(false); ersetze(new Map(sichtbar.map((s) => [s.id, []]))) }}>Alles löschen</button>
          </div>
        </Dialog>
      )}
    </div>
  )
}

/** Fertige Striche ändern sich nie und werden deshalb nur einmal gezeichnet. */
const Strichbild = memo(function Strichbild({ strich, bild }: { strich: Strich; bild: Groesse }) {
  return <path d={strich.art ? musterpfad(strich, strich.art, bild) : strichpfad(strich.punkte, bild)} stroke={strich.farbe} strokeWidth={strich.dicke * bild.breite} />
}, (a, b) => a.strich === b.strich && a.bild.breite === b.bild.breite && a.bild.hoehe === b.bild.hoehe)
