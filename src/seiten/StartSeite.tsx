import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link } from 'react-router'
import { hatTitelbild, ladeBuecher, verschiebeBuch, type Buch } from '../daten/buecher'
import { BuchBild } from '../komponenten/BuchBild'
import { BuchDialog } from '../komponenten/BuchDialog'
import { SortierbareListe } from '../komponenten/SortierbareListe'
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
  const [dialog, setDialog] = useState<'neu' | { buch: Buch & { id: string }; hatBild: boolean }>()

  async function oeffne(buch: Buch & { id: string }) {
    setDialog({ buch, hatBild: await hatTitelbild(buch.id) })
  }

  if (!buecher) return null
  return (
    <>
      {buecher.length === 0 && <p className="leise">Noch keine Bücher. Womit fängst du an?</p>}
      <SortierbareListe klasse="buecher" eintraege={buecher} name={(b) => b.lesbar ? b.wert.titel : 'Unlesbares Buch'} onVerschiebe={verschiebeBuch}>
        {(b) => (
          <>
            {b.lesbar ? (
              <>
                <Link to={`/buch/${b.id}/gliederung`} className="oeffnen" draggable={false}>
                  <BuchBild buchId={b.id} />
                  <span className="titel">{b.wert.titel}</span>
                </Link>
                <button type="button" className="symbolknopf" aria-label={`${b.wert.titel} ändern`} onClick={() => void oeffne({ ...b.wert, id: b.id })}><Symbol name="stift" /></button>
              </>
            ) : <><BuchBild buchId={b.id} /><span className="fehler">{b.grund}</span></>}
          </>
        )}
      </SortierbareListe>
      <div className="fuss">
        <button type="button" onClick={() => setDialog('neu')}>Neues Buch</button>
      </div>
      {dialog && <BuchDialog {...(dialog === 'neu' ? {} : dialog)} onSchliessen={() => setDialog(undefined)} />}
    </>
  )
}
