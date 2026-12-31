import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link } from 'react-router'
import { ladeBuecher, type Buch } from '../daten/buecher'
import { BuchBild } from '../komponenten/BuchBild'
import { BuchDialog } from '../komponenten/BuchDialog'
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
      {stand === 'offen' && <Buecherliste />}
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

function Buecherliste() {
  // Liest neu, sobald sich etwas ändert, auch durch den Abgleich. Bis zur ersten Antwort undefined.
  const buecher = useLiveQuery(() => ladeBuecher())
  const [dialog, setDialog] = useState<'neu' | (Buch & { id: string })>()

  if (!buecher) return null
  return (
    <>
      {buecher.length === 0 && <p className="leise">Noch keine Bücher. Womit fängst du an?</p>}
      <ul className="buecher">
        {buecher.map((b) => (
          <li key={b.id}>
            <BuchBild />
            {b.lesbar ? (
              <>
                <span className="titel">{b.wert.titel}</span>
                <button type="button" className="symbolknopf" aria-label={`${b.wert.titel} ändern`} onClick={() => setDialog({ ...b.wert, id: b.id })}><Symbol name="stift" /></button>
              </>
            ) : <span className="fehler">{b.grund}</span>}
          </li>
        ))}
      </ul>
      <div className="fuss">
        <button type="button" onClick={() => setDialog('neu')}>Neues Buch</button>
      </div>
      {dialog && <BuchDialog buch={dialog === 'neu' ? undefined : dialog} onSchliessen={() => setDialog(undefined)} />}
    </>
  )
}
