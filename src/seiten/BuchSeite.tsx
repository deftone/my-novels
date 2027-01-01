import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect } from 'react'
import { Navigate, useParams } from 'react-router'
import { ladeBuch } from '../daten/buecher'
import { CharakterListe } from '../komponenten/CharakterListe'
import { EintragListe } from '../komponenten/EintragListe'
import { KartenListe } from '../komponenten/KartenListe'
import { TabLeiste, TABS } from '../komponenten/TabLeiste'
import { useSchluesselstand } from '../komponenten/useSchluesselstand'
import { Zurueck } from '../komponenten/Zurueck'

export function BuchSeite() {
  const { buchId = '', tab } = useParams()
  const stand = useSchluesselstand()
  // null: gibt es nicht. undefined: Die Datenbank hat noch nicht geantwortet.
  const buch = useLiveQuery(async () => (await ladeBuch(buchId)) ?? null, [buchId])
  const gewaehlt = TABS.find((t) => t.pfad === tab)

  // Mit Klammern: scrollTo gibt in neuen Browsern etwas zurück, das React sonst zum Aufräumen aufruft.
  useEffect(() => { window.scrollTo(0, 0) }, [buchId, tab])

  if (!gewaehlt) return <Navigate to={`/buch/${buchId}/${TABS[0]!.pfad}`} replace />
  const offen = stand === 'offen' && buch?.lesbar
  return (
    <>
      <header className="kopf mitZurueck">
        <Zurueck nach="/" name="Zurück zu den Büchern" />
        <h1 className="buchtitel">{offen ? buch.wert.titel : ''}</h1>
      </header>
      {stand === 'offen' && buch === null && <p>Dieses Buch gibt es nicht mehr. Vielleicht wurde es auf einem anderen Gerät gelöscht.</p>}
      {stand === 'offen' && buch && !buch.lesbar && <p className="fehler">{buch.grund}</p>}
      {offen && (
        <>
          <h2 className="ersteUeberschrift">{gewaehlt.name}</h2>
          {gewaehlt.pfad === 'gliederung' || gewaehlt.pfad === 'ideen'
            // Der Schlüssel sorgt dafür, dass beim Wechsel nichts aus der anderen Liste stehen bleibt.
            ? <EintragListe key={`${buchId}/${gewaehlt.pfad}`} buchId={buchId} bereich={gewaehlt.pfad} />
            : gewaehlt.pfad === 'charaktere' ? <CharakterListe key={buchId} buchId={buchId} />
            : <KartenListe key={buchId} buchId={buchId} />}
          <TabLeiste buchId={buchId} />
        </>
      )}
    </>
  )
}
