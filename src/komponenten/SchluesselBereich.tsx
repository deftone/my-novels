import { useLiveQuery, useObservable } from 'dexie-react-hooks'
import { useState, type FormEvent } from 'react'
import { benutzer, grundabgleich } from '../daten/konto'
import {
  bereiteVor, bestimmeStand, ladeGeraeteschluessel, ladeSchluesselsatz, schalteFrei, speichereNeuenSchluessel, type Vorbereitung,
} from '../daten/schluessel'
import type { Schluesselart } from '../daten/verschluesselung'
import { fehlertext } from '../daten/waechter'

export function SchluesselBereich() {
  const wer = useObservable(benutzer)
  const abgleich = useObservable(grundabgleich)
  const lokal = useLiveQuery(async () => ({ satz: await ladeSchluesselsatz(), geraet: await ladeGeraeteschluessel() }))
  if (!lokal) return null

  const stand = bestimmeStand({
    ...lokal,
    angemeldet: !!wer?.isLoggedIn,
    // Erst wenn der Bereich dieses Kontos dabei ist, kam alles vom Server an. Der Abgleich ohne Anmeldung zählt nicht.
    abgeglichen: !!wer?.userId && !!abgleich?.realms.includes(wer.userId),
  })
  if (stand === 'abgemeldet') return null
  return (
    <section>
      <h2>Geheimwort</h2>
      {stand === 'wartet' && <p className="leise">Die App prüft, ob es schon ein Geheimwort gibt. Dafür braucht sie Internet.</p>}
      {stand === 'neu' && <Festlegen />}
      {stand === 'gesperrt' && <Freischalten />}
      {stand === 'offen' && <p>Dieses Gerät ist freigeschaltet. Deine Texte werden später verschlüsselt, bevor sie das Gerät verlassen.</p>}
    </section>
  )
}

/** Hält fest, ob gerade etwas läuft und was zuletzt schiefging. */
function useVersuch() {
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState<string>()
  async function versuche(aktion: () => Promise<void>) {
    setLaeuft(true)
    setFehler(undefined)
    try {
      await aktion()
    } catch (e) {
      setFehler(fehlertext(e))
    } finally {
      setLaeuft(false)
    }
  }
  return { laeuft, fehler, versuche }
}

function Festlegen() {
  const { laeuft, fehler, versuche } = useVersuch()
  const [geheimwort, setGeheimwort] = useState('')
  const [vorbereitet, setVorbereitet] = useState<Vorbereitung>()
  const [kontrolle, setKontrolle] = useState('')

  function weiter(e: FormEvent) {
    e.preventDefault()
    void versuche(async () => setVorbereitet(await bereiteVor(geheimwort)))
  }

  if (!vorbereitet) {
    return (
      <form onSubmit={weiter}>
        <p>Denk dir ein Geheimwort aus, am besten vier zufällige Wörter, die nichts miteinander zu tun haben. Du brauchst es einmal auf jedem Gerät.</p>
        <Geheimfeld name="Neues Geheimwort" wert={geheimwort} onAendern={setGeheimwort} />
        {fehler && <p role="alert" className="fehler">{fehler}</p>}
        <button type="submit" disabled={laeuft || !geheimwort.trim()}>{laeuft ? 'Einen Moment …' : 'Weiter'}</button>
      </form>
    )
  }

  const code = vorbereitet.wiederherstellungscode
  function fertig(e: FormEvent) {
    e.preventDefault()
    void versuche(() => speichereNeuenSchluessel(vorbereitet!))
  }
  return (
    <form onSubmit={fertig}>
      <p>Das ist dein Wiederherstellungscode. Er hilft, wenn du das Geheimwort vergisst. <strong>Schreib ihn jetzt auf Papier</strong>, die App zeigt ihn nie wieder. Mach kein Bildschirmfoto, das könnte in der Cloud landen.</p>
      <p className="code">{code}</p>
      <p>Ohne Geheimwort und ohne diesen Code kann niemand deine Texte wieder lesbar machen.</p>
      <label className="feld">Zur Kontrolle: die letzten vier Zeichen vom Papier
        <input value={kontrolle} onChange={(e) => setKontrolle(e.target.value)} maxLength={4} autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} enterKeyHint="done" />
      </label>
      {fehler && <p role="alert" className="fehler">{fehler}</p>}
      <div className="knopfzeile">
        <button type="button" className="zweit" disabled={laeuft} onClick={() => { setVorbereitet(undefined); setKontrolle('') }}>Zurück</button>
        <button type="submit" disabled={laeuft || kontrolle.toUpperCase() !== code.slice(-4)}>{laeuft ? 'Einen Moment …' : 'Fertig'}</button>
      </div>
    </form>
  )
}

function Freischalten() {
  const { laeuft, fehler, versuche } = useVersuch()
  const [art, setArt] = useState<Schluesselart>('geheimwort')
  const [eingabe, setEingabe] = useState('')
  const mitGeheimwort = art === 'geheimwort'

  function absenden(e: FormEvent) {
    e.preventDefault()
    void versuche(() => schalteFrei(art, eingabe))
  }

  return (
    <form onSubmit={absenden}>
      <p>{mitGeheimwort ? 'Gib dein Geheimwort ein, um dieses Gerät freizuschalten.' : 'Gib den Wiederherstellungscode von deinem Zettel ein.'}</p>
      <Geheimfeld name={mitGeheimwort ? 'Geheimwort' : 'Wiederherstellungscode'} wert={eingabe} onAendern={setEingabe} />
      {fehler && <p role="alert" className="fehler">{fehler}</p>}
      <div className="knopfzeile">
        <button type="button" className="zweit" disabled={laeuft} onClick={() => { setArt(mitGeheimwort ? 'wiederherstellungscode' : 'geheimwort'); setEingabe('') }}>
          {mitGeheimwort ? 'Geheimwort vergessen?' : 'Doch das Geheimwort'}
        </button>
        <button type="submit" disabled={laeuft || !eingabe.trim()}>{laeuft ? 'Einen Moment …' : 'Freischalten'}</button>
      </div>
    </form>
  )
}

/** Lesbar statt mit Punkten, damit man lange Geheimwörter ohne Tippfehler schafft. Ohne Vorschläge und Korrektur von iOS. */
function Geheimfeld({ name, wert, onAendern }: { name: string; wert: string; onAendern: (wert: string) => void }) {
  return (
    <label className="feld">{name}
      <input value={wert} onChange={(e) => onAendern(e.target.value)} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="done" />
    </label>
  )
}
