import { useObservable } from 'dexie-react-hooks'
import { useState } from 'react'
import { abgleichStand, abmelden, anmelden, benutzer, kontotext, standtext } from '../daten/konto'
import { beschreibe } from '../daten/waechter'
import { Dialog } from './Dialog'

export function KontoBereich() {
  const wer = useObservable(benutzer)
  const stand = useObservable(abgleichStand)
  const [laeuft, setLaeuft] = useState(false)
  const [fragtNach, setFragtNach] = useState(false)
  const [fehler, setFehler] = useState<string>()

  async function versuche(aktion: () => Promise<unknown>) {
    setLaeuft(true)
    setFehler(undefined)
    try {
      await aktion()
    } catch (e) {
      setFehler(navigator.onLine ? beschreibe(e) : 'Dafür brauchst du Internet.')
    } finally {
      setLaeuft(false)
    }
  }

  const konto = wer && kontotext(wer)
  return (
    <section>
      <h2>Konto</h2>
      {wer?.isLoggedIn ? (
        <>
          <p>Angemeldet als <span className="umbruch">{wer.email ?? wer.userId}</span></p>
          <p className="leise">{stand && standtext(stand)}{konto && ` · ${konto}`}</p>
          <button type="button" className="zweit" disabled={laeuft} onClick={() => setFragtNach(true)}>Abmelden</button>
        </>
      ) : (
        <>
          <p className="leise">Mit der Anmeldung gleichen sich deine Geräte ab. Alles wird verschlüsselt, bevor es das Gerät verlässt.</p>
          <button type="button" disabled={laeuft} onClick={() => void versuche(anmelden)}>Anmelden</button>
        </>
      )}
      {fehler && <p role="alert" className="fehler">Das hat nicht geklappt. {fehler}</p>}
      {fragtNach && (
        <Dialog titel="Wirklich abmelden?" onSchliessen={() => setFragtNach(false)}>
          <p>Dabei wird alles gelöscht, was die App auf diesem Gerät gespeichert hat. Was schon abgeglichen ist, kommt nach dem Anmelden wieder. Danach brauchst du zum Freischalten wieder dein Geheimwort. Ein eingerichteter Zugang zu GitHub bleibt gespeichert, bis du ihn dort trennst.</p>
          <div className="knopfzeile">
            <button type="button" className="zweit" onClick={() => setFragtNach(false)}>Abbrechen</button>
            <button type="button" className="gefahr" onClick={() => { setFragtNach(false); void versuche(abmelden) }}>Abmelden und löschen</button>
          </div>
        </Dialog>
      )}
    </section>
  )
}
