import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type FormEvent } from 'react'
import { sichereAufGithub, verbinde } from '../daten/github'
import { ABSTAENDE, abstandVon, ladeZugang, setzeAbstand, trenne, type Abstand } from '../daten/sicherungszugang'
import { GithubHolen } from './GithubHolen'
import { useSchluesselstand } from './useSchluesselstand'
import { useVersuch } from './useVersuch'

const zeitpunkt = (iso: string) => new Date(iso).toLocaleString('de-DE', { dateStyle: 'long', timeStyle: 'short' })

export function GithubBereich() {
  // null heißt: geladen, aber nicht eingerichtet. undefined heißt: noch nicht geladen.
  const zugang = useLiveQuery(async () => (await ladeZugang()) ?? null)
  const offen = useSchluesselstand() === 'offen'
  const { laeuft, fehler, versuche } = useVersuch()
  const [repository, setRepository] = useState('')
  const [token, setToken] = useState('')
  const [neuerToken, setNeuerToken] = useState(false)

  function verbindeJetzt(e: FormEvent) {
    e.preventDefault()
    void versuche(async () => {
      await verbinde(repository, token)
      setToken('')
      setNeuerToken(false)
    })
  }

  if (zugang === undefined) return null
  // Ein Fehler steht auch am Zugang, damit er nach dem nächsten Öffnen der App noch zu sehen ist.
  const meldung = fehler ?? zugang?.fehler

  return (
    <section>
      <h2>Sicherung auf GitHub</h2>
      {zugang && !neuerToken ? (
        <>
          <p>Verbunden mit <span className="umbruch">{zugang.repository}</span></p>
          <p className="leise">{zugang.letzteSicherung ? `Zuletzt gesichert: ${zeitpunkt(zugang.letzteSicherung)}` : 'Noch nicht gesichert. Sichere einmal von Hand, danach sichert die App von selbst.'}</p>
          <label className="feld">
            Automatisch sichern
            <select value={abstandVon(zugang)} onChange={(e) => void versuche(() => setzeAbstand(Number(e.target.value) as Abstand))}>
              {ABSTAENDE.map((a) => <option key={a} value={a}>alle {a} Tage</option>)}
            </select>
          </label>
          <p className="klein">Das geht nur, wenn die App geöffnet wird: beim ersten Mal, nachdem die Zeit um ist.</p>
          {!!zugang.fehlendeBilder && (
            <p>{zugang.fehlendeBilder === 1 ? 'Ein Bild war' : `${zugang.fehlendeBilder} Bilder waren`} noch nicht auf diesem Gerät und {zugang.fehlendeBilder === 1 ? 'fehlt' : 'fehlen'} in der Sicherung. Sichere später noch einmal.</p>
          )}
          {!offen && <p className="leise">Zum Sichern muss dieses Gerät angemeldet und freigeschaltet sein.</p>}
          <div className="knopfzeile">
            <button type="button" disabled={laeuft || !offen} onClick={() => void versuche(() => sichereAufGithub())}>{laeuft ? 'Bitte warten …' : 'Jetzt sichern'}</button>
            <GithubHolen gesperrt={laeuft || !offen} />
            <button type="button" className="zweit" disabled={laeuft} onClick={() => { setRepository(zugang.repository); setNeuerToken(true) }}>Neuer Token</button>
            <button type="button" className="zweit" disabled={laeuft} onClick={() => void versuche(() => trenne())}>Trennen</button>
          </div>
        </>
      ) : !offen && !zugang ? (
        <p className="leise">Melde dich zuerst an und schalte dieses Gerät frei.</p>
      ) : (
        <form onSubmit={verbindeJetzt}>
          <p className="leise">Die Sicherung ist verschlüsselt. Zum Öffnen braucht man das Geheimwort oder den Wiederherstellungscode. Richte sie nur auf einem Gerät ein. Der Token bleibt auf diesem Gerät.</p>
          <label className="feld">
            Repository
            <input type="text" name="repository" autoComplete="off" placeholder="besitzer/name" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={repository} onChange={(e) => setRepository(e.target.value)} />
          </label>
          <label className="feld">
            Token
            <input type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} />
          </label>
          <div className="knopfzeile">
            {zugang && <button type="button" className="zweit" disabled={laeuft} onClick={() => { setToken(''); setNeuerToken(false) }}>Abbrechen</button>}
            <button type="submit" disabled={laeuft || !repository.trim() || !token.trim()}>{laeuft ? 'Prüft …' : 'Verbinden'}</button>
          </div>
        </form>
      )}
      {meldung && !laeuft && <p role="alert" className="fehler">{meldung}</p>}
    </section>
  )
}
