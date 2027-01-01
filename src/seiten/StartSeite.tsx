import { Link } from 'react-router'
import {
  benenneBuchUm, entferneTitelbild, hatTitelbild, ladeBuecher, ladeTitelbild, legeBuchAn, loescheBuch, setzeTitelbild, setzeTitelbildausschnitt, verschiebeBuch,
} from '../daten/buecher'
import { BildListe, type Sammlung } from '../komponenten/BildListe'
import { SicherungHinweis } from '../komponenten/SicherungHinweis'
import { Symbol } from '../komponenten/Symbol'
import { useSchluesselstand } from '../komponenten/useSchluesselstand'

export function StartSeite() {
  const stand = useSchluesselstand()
  return (
    <>
      <header className="kopf">
        <h1>MyNovels</h1>
        <Link to="/einstellungen" className="symbolknopf" aria-label="Einstellungen"><Symbol name="einstellungen" /></Link>
      </header>
      {stand === 'offen' && <SicherungHinweis />}
      {stand === 'offen' && <BildListe sammlung={BUECHER} />}
      {stand && stand !== 'offen' && (
        <section className="kasten">
          <h2>Willkommen!</h2>
          <p>{stand === 'abgemeldet' ? 'Melde dich an, damit deine Bücher auf allen Geräten erscheinen.' : 'Fast geschafft: Es fehlt noch dein Geheimwort.'}</p>
          <Link to="/einstellungen" className="knopf">{stand === 'abgemeldet' ? 'Zur Anmeldung' : 'Zum Geheimwort'}</Link>
        </section>
      )}
    </>
  )
}

const BUECHER: Sammlung = {
  schluessel: 'buecher',
  form: 'buch',
  worte: {
    neu: 'Neues Buch', aendern: 'Buch ändern', feld: 'Titel', loeschen: 'Buch löschen', frage: 'Buch wirklich löschen?',
    folge: 'wird auf allen Geräten gelöscht, mitsamt Gliederung, Charakteren, Ideen und Karten.', leer: 'Noch keine Bücher. Womit fängst du an?',
  },
  lade: async () => (await ladeBuecher()).map((b) => b.lesbar ? { id: b.id, name: b.wert.titel } : { id: b.id, grund: b.grund }),
  legeAn: (titel) => legeBuchAn(titel),
  benenneUm: (id, titel) => benenneBuchUm(id, titel),
  verschiebe: (id, nachId) => verschiebeBuch(id, nachId),
  loesche: (id) => loescheBuch(id),
  ladeBild: (id) => ladeTitelbild(id),
  hatBild: (id) => hatTitelbild(id),
  setzeBild: (id, bild) => setzeTitelbild(id, bild),
  setzeAusschnitt: (id, bildId, a) => setzeTitelbildausschnitt(id, bildId, a),
  entferneBild: (id) => entferneTitelbild(id),
  adresse: (id) => `/buch/${id}/gliederung`,
}
