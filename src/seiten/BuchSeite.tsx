import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect } from 'react'
import { Link, Navigate, NavLink, useParams } from 'react-router'
import { ladeBuch } from '../daten/buecher'
import { CharakterListe } from '../komponenten/CharakterListe'
import { EintragListe } from '../komponenten/EintragListe'
import { Symbol, type SymbolName } from '../komponenten/Symbol'
import { useSchluesselstand } from '../komponenten/useSchluesselstand'

/** In der Leiste steht nur das Symbol, der Name als Überschrift auf der Seite. */
const TABS: { pfad: 'gliederung' | 'charaktere' | 'ideen' | 'karten'; symbol: SymbolName; name: string }[] = [
  { pfad: 'gliederung', symbol: 'gliederung', name: 'Gliederung' },
  { pfad: 'charaktere', symbol: 'charakter', name: 'Charaktere' },
  { pfad: 'ideen', symbol: 'idee', name: 'Ideen' },
  { pfad: 'karten', symbol: 'karte', name: 'Karten' },
]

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
        <Link to="/" className="symbolknopf" aria-label="Zurück zu den Büchern"><Symbol name="zurueck" /></Link>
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
            : <p className="leise">Hier ist noch nichts. Das kommt in einem der nächsten Schritte.</p>}
          <nav className="leiste" aria-label="Bereiche des Buches">
            {TABS.map((t) => (
              // replace: „Zurück“ führt immer zur Bücherliste, nicht durch alle besuchten Tabs.
              <NavLink key={t.pfad} to={`/buch/${buchId}/${t.pfad}`} replace aria-label={t.name}><Symbol name={t.symbol} /></NavLink>
            ))}
          </nav>
        </>
      )}
    </>
  )
}
