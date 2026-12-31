import { Link } from 'react-router'
import { KontoBereich } from '../komponenten/KontoBereich'
import { SchluesselBereich } from '../komponenten/SchluesselBereich'
import { Symbol } from '../komponenten/Symbol'

export function EinstellungenSeite() {
  return (
    <>
      <header className="kopf mitZurueck">
        <Link to="/" className="symbolknopf" aria-label="Zurück zu den Büchern"><Symbol name="zurueck" /></Link>
        <h1>Einstellungen</h1>
      </header>
      <KontoBereich />
      <SchluesselBereich />
    </>
  )
}
