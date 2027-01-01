import { GithubBereich } from '../komponenten/GithubBereich'
import { KontoBereich } from '../komponenten/KontoBereich'
import { SchluesselBereich } from '../komponenten/SchluesselBereich'
import { Zurueck } from '../komponenten/Zurueck'

export function EinstellungenSeite() {
  return (
    <>
      <header className="kopf mitZurueck">
        <Zurueck nach="/" name="Zurück zu den Büchern" />
        <h1>Einstellungen</h1>
      </header>
      <KontoBereich />
      <SchluesselBereich />
      <GithubBereich />
    </>
  )
}
