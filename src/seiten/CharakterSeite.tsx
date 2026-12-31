import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { benenneCharakterUm, hatPortrait, ladeCharaktere, ladeFelder, ladePortrait, setzeFeld, type Feldwert } from '../daten/charaktere'
import { ABSCHNITTE, gruppen, istAusgefuellt } from '../daten/charakterfelder'
import { GespeichertesBild } from '../komponenten/Bild'
import { OHNE_NAMEN } from '../komponenten/BildListe'
import { CharakterAngaben } from '../komponenten/CharakterAngaben'
import { Charakterfeld } from '../komponenten/Charakterfeld'
import { Portrait } from '../komponenten/Portrait'
import { Schreibfeld } from '../komponenten/Schreibfeld'
import { Symbol } from '../komponenten/Symbol'
import { TabLeiste } from '../komponenten/TabLeiste'
import { useSchluesselstand } from '../komponenten/useSchluesselstand'
import { useZurAnsicht, VON_ANSICHT, Zurueck } from '../komponenten/Zurueck'

interface Daten {
  buchId: string
  id: string
  name: string
  werte: Record<string, Feldwert>
}

/** Übersicht mit allem, was ausgefüllt ist. Der Stift führt zum Bearbeiten. */
export function CharakterSeite() {
  const { buchId = '', charakterId = '' } = useParams()
  return (
    <Rahmen
      key={charakterId} buchId={buchId} id={charakterId}
      zurueck={<Zurueck nach={`/buch/${buchId}/charaktere`} name="Zurück zu den Charakteren" />}
      stift={<Link to={`/buch/${buchId}/charaktere/${charakterId}/bearbeiten`} state={VON_ANSICHT} className="symbolknopf rechts" aria-label="Charakter bearbeiten"><Symbol name="stift" /></Link>}
    >
      {(daten) => <Ansicht {...daten} />}
    </Rahmen>
  )
}

/** Alle Felder zum Ausfüllen. */
export function CharakterBearbeitenSeite() {
  const { buchId = '', charakterId = '' } = useParams()
  const zurAnsicht = useZurAnsicht()
  const ansicht = `/buch/${buchId}/charaktere/${charakterId}`
  return (
    <Rahmen key={charakterId} buchId={buchId} id={charakterId} zurueck={<Zurueck nach={ansicht} name="Zurück zur Übersicht" onClick={zurAnsicht} />}>
      {(daten) => (
        <>
          <Bearbeiten {...daten} />
          {/* Gespeichert ist das meiste schon. Beim Verlassen der Seite sichert jedes Feld auch den letzten Rest. */}
          <div className="fuss"><Link to={ansicht} replace className="knopf" onClick={zurAnsicht}>Speichern</Link></div>
        </>
      )}
    </Rahmen>
  )
}

function Rahmen({ buchId, id, zurueck, stift, children }: { buchId: string; id: string; zurueck: ReactNode; stift?: ReactNode; children: (daten: Daten) => ReactNode }) {
  const offen = useSchluesselstand() === 'offen'
  // null: gibt es nicht. undefined: Die Datenbank hat noch nicht geantwortet.
  const charakter = useLiveQuery(async () => (await ladeCharaktere(buchId)).find((c) => c.id === id) ?? null)
  const felder = useLiveQuery(() => ladeFelder(buchId, id))
  useEffect(() => { window.scrollTo(0, 0) }, [])

  return (
    <>
      <header className="kopf mitZurueck">
        {zurueck}
        <h1 className="buchtitel">mein Charakter</h1>
        {offen && charakter?.lesbar && stift}
      </header>
      {offen && charakter === null && <p>Diesen Charakter gibt es nicht mehr. Vielleicht wurde er auf einem anderen Gerät gelöscht.</p>}
      {offen && charakter && !charakter.lesbar && <p className="fehler">{charakter.grund}</p>}
      {offen && charakter?.lesbar && felder && (
        <>
          <p className="leise">Ein bisschen von allem, was sie ausmacht.</p>
          {felder.unlesbar > 0 && <p className="fehler">Einige Angaben lassen sich nicht lesen ({felder.unlesbar}). Sie bleiben unverändert gespeichert.</p>}
          {children({ buchId, id, name: charakter.wert.name, werte: felder.werte })}
        </>
      )}
      {offen && <TabLeiste buchId={buchId} />}
    </>
  )
}

function Ansicht({ buchId, id, name, werte }: Daten) {
  const foto = useLiveQuery(() => hatPortrait(buchId, id), [buchId, id])
  const leer = !ABSCHNITTE.some((a) => a.felder.some((f) => istAusgefuellt(f, werte)))
  return (
    <>
      <div className="vorstellung">
        {foto && <GespeichertesBild id={id} form="portrait" lade={(i) => ladePortrait(buchId, i)} />}
        <p className={name ? 'charaktername' : 'charaktername leise'}>{name || OHNE_NAMEN}</p>
      </div>
      {leer && <p className="leise">Hier steht noch nichts. Mit dem Stift oben rechts füllst du die Seite aus.</p>}
      <CharakterAngaben werte={werte} />
    </>
  )
}

function Bearbeiten({ buchId, id, name, werte }: Daten) {
  const speichere = (kennung: string, wert: Feldwert) => setzeFeld(buchId, id, kennung, wert)
  return (
    <>
      <Portrait buchId={buchId} id={id} />
      {ABSCHNITTE.map((a) => (
        <section key={a.kennung} className={`abschnitt abschnitt-${a.kennung}`}>
          {a.kennung === 'kopf' ? (
            <div className="textfeld">
              <span className="beschriftung" aria-hidden="true">Name</span>
              <Schreibfeld name="Name" wert={name} onSpeichere={(neu) => benenneCharakterUm(id, neu)} />
            </div>
          ) : <h2>{a.name}</h2>}
          {gruppen(a.felder).map((g) => (
            <div key={g[0]!.kennung} className={`gruppe gruppe-${g[0]!.art}`}>
              {g.map((f) => <Charakterfeld key={f.kennung} feld={f} werte={werte} onSpeichere={speichere} />)}
            </div>
          ))}
        </section>
      ))}
    </>
  )
}
