import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect } from 'react'
import { useParams } from 'react-router'
import { benenneCharakterUm, ladeCharaktere, ladeFelder, setzeFeld } from '../daten/charaktere'
import { ABSCHNITTE, gruppen } from '../daten/charakterfelder'
import { Charakterfeld } from '../komponenten/Charakterfeld'
import { Portrait } from '../komponenten/Portrait'
import { Schreibfeld } from '../komponenten/Schreibfeld'
import { TabLeiste } from '../komponenten/TabLeiste'
import { useSchluesselstand } from '../komponenten/useSchluesselstand'
import { Zurueck } from '../komponenten/Zurueck'

export function CharakterSeite() {
  const { buchId = '', charakterId = '' } = useParams()
  // Der Schlüssel sorgt dafür, dass von einem anderen Charakter nichts stehen bleibt.
  return <Seite key={charakterId} buchId={buchId} id={charakterId} />
}

function Seite({ buchId, id }: { buchId: string; id: string }) {
  const offen = useSchluesselstand() === 'offen'
  // null: gibt es nicht. undefined: Die Datenbank hat noch nicht geantwortet.
  const charakter = useLiveQuery(async () => (await ladeCharaktere(buchId)).find((c) => c.id === id) ?? null)
  const felder = useLiveQuery(() => ladeFelder(buchId, id))
  useEffect(() => { window.scrollTo(0, 0) }, [])

  return (
    <>
      <header className="kopf mitZurueck">
        <Zurueck nach={`/buch/${buchId}/charaktere`} name="Zurück zu den Charakteren" />
        <h1>mein Charakter</h1>
      </header>
      {offen && charakter === null && <p>Diesen Charakter gibt es nicht mehr. Vielleicht wurde er auf einem anderen Gerät gelöscht.</p>}
      {offen && charakter && !charakter.lesbar && <p className="fehler">{charakter.grund}</p>}
      {offen && charakter?.lesbar && felder && (
        <>
          <p className="leise">Ein bisschen von allem, was sie ausmacht.</p>
          {felder.unlesbar > 0 && <p className="fehler">Einige Angaben lassen sich nicht lesen ({felder.unlesbar}). Sie bleiben unverändert gespeichert.</p>}
          <Portrait buchId={buchId} id={id} />
          {ABSCHNITTE.map((a) => (
            <section key={a.kennung} className={`abschnitt abschnitt-${a.kennung}`}>
              {a.kennung === 'kopf' ? (
                <div className="textfeld">
                  <span className="beschriftung" aria-hidden="true">Name</span>
                  <Schreibfeld name="Name" wert={charakter.wert.name} onSpeichere={(name) => benenneCharakterUm(id, name)} />
                </div>
              ) : <h2>{a.name}</h2>}
              {gruppen(a.felder).map((g) => (
                <div key={g[0]!.kennung} className={`gruppe gruppe-${g[0]!.art}`}>
                  {g.map((f) => <Charakterfeld key={f.kennung} feld={f} werte={felder.werte} onSpeichere={(kennung, wert) => setzeFeld(buchId, id, kennung, wert)} />)}
                </div>
              ))}
            </section>
          ))}
        </>
      )}
      {offen && <TabLeiste buchId={buchId} />}
    </>
  )
}
