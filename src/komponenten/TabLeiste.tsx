import { NavLink } from 'react-router'
import { Symbol, type SymbolName } from './Symbol'

/** In der Leiste steht nur das Symbol, der Name als Überschrift auf der Seite. */
export const TABS: { pfad: 'gliederung' | 'charaktere' | 'ideen' | 'karten'; symbol: SymbolName; name: string }[] = [
  { pfad: 'gliederung', symbol: 'gliederung', name: 'Gliederung' },
  { pfad: 'charaktere', symbol: 'charakter', name: 'Charaktere' },
  { pfad: 'ideen', symbol: 'idee', name: 'Ideen' },
  { pfad: 'karten', symbol: 'karte', name: 'Karten' },
]

export function TabLeiste({ buchId }: { buchId: string }) {
  return (
    <nav className="leiste" aria-label="Bereiche des Buches">
      {TABS.map((t) => (
        // replace: „Zurück“ führt nicht durch alle besuchten Tabs.
        <NavLink key={t.pfad} to={`/buch/${buchId}/${t.pfad}`} replace aria-label={t.name}><Symbol name={t.symbol} /></NavLink>
      ))}
    </nav>
  )
}
