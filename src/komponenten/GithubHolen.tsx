import { useState } from 'react'
import { VerstaendlicherFehler } from '../daten/fehler'
import { holeSicherung, ladeZeitpunkte, type GeholteSicherung, type Zeitpunkt } from '../daten/github'
import { holeZurueck, sucheFehlendes, type Fund } from '../daten/zurueckholen'
import { Dialog } from './Dialog'
import { useVersuch } from './useVersuch'

const zeitpunkt = (iso: string) => new Date(iso).toLocaleString('de-DE', { dateStyle: 'long', timeStyle: 'short' })
const anzahl = (n: number, eins: string, viele: string) => `${n} ${n === 1 ? eins : viele}`

const beschreibung = (f: Fund) => [
  f.geloescht ? 'gelöschtes Buch' : 'hier fehlt etwas',
  // Der Titel selbst ist auch ein Inhalt, zählt für Menschen aber nicht als Eintrag.
  f.inhalte.length - Number(f.geloescht) > 0 && anzahl(f.inhalte.length - Number(f.geloescht), 'Eintrag', 'Einträge'),
  f.bilder.length > 0 && anzahl(f.bilder.length, 'Bild', 'Bilder'),
].filter(Boolean).join(', ')

const kaputt = ({ stand: { uebersprungen: n } }: GeholteSicherung) =>
  n > 0 ? ` ${anzahl(n, 'Eintrag', 'Einträge')} in der Sicherung ${n === 1 ? 'ist' : 'sind'} beschädigt und ${n === 1 ? 'wurde' : 'wurden'} übersprungen.` : ''

/** Erst einen Zeitpunkt wählen, dann die Bücher. Geändert wird erst mit dem letzten Knopf. */
export function GithubHolen({ gesperrt }: { gesperrt: boolean }) {
  const { laeuft, fehler, versuche } = useVersuch()
  const [zeitpunkte, setZeitpunkte] = useState<Zeitpunkt[]>()
  const [sha, setSha] = useState('')
  const [geholt, setGeholt] = useState<{ sicherung: GeholteSicherung; funde: Fund[] }>()
  const [gewaehlt, setGewaehlt] = useState<string[]>([])
  const [meldung, setMeldung] = useState('')

  const schliesse = () => { setZeitpunkte(undefined); setGeholt(undefined) }

  const oeffne = () => versuche(async () => {
    setMeldung('')
    const liste = await ladeZeitpunkte()
    if (!liste[0]) throw new VerstaendlicherFehler('In diesem Repository liegt noch keine Sicherung.')
    setSha(liste[0].sha)
    setZeitpunkte(liste)
  })

  const vergleiche = () => versuche(async () => {
    setZeitpunkte(undefined)
    const sicherung = await holeSicherung(sha)
    const funde = await sucheFehlendes(sicherung)
    if (funde.length === 0) {
      setMeldung(`Aus dieser Sicherung fehlt nichts in der App.${kaputt(sicherung)}`)
      return
    }
    setGewaehlt(funde.filter((f) => f.geloescht).map((f) => f.buchId))
    setGeholt({ sicherung, funde })
  })

  const hole = ({ sicherung, funde }: NonNullable<typeof geholt>) => versuche(async () => {
    setGeholt(undefined)
    const e = await holeZurueck(funde.filter((f) => gewaehlt.includes(f.buchId)), sicherung)
    setMeldung(`Zurückgeholt: ${anzahl(e.inhalte, 'Text', 'Texte')} und ${anzahl(e.bilder, 'Bild', 'Bilder')}.` +
      (e.fehlt > 0 ? ` ${anzahl(e.fehlt, 'Teil war', 'Teile waren')} in der Sicherung nicht lesbar.` : '') + kaputt(sicherung))
  })

  return (
    <>
      <button type="button" className="zweit" disabled={gesperrt || laeuft} onClick={() => void oeffne()}>{laeuft ? 'Bitte warten …' : 'Von GitHub holen'}</button>
      {zeitpunkte && (
        <Dialog titel="Von GitHub holen" onSchliessen={schliesse}>
          <label className="feld">
            Sicherung vom
            <select value={sha} onChange={(e) => setSha(e.target.value)}>
              {zeitpunkte.map((z) => <option key={z.sha} value={z.sha}>{zeitpunkt(z.zeit)}</option>)}
            </select>
          </label>
          <p className="klein">Es ändert sich noch nichts. Zuerst siehst du, was seitdem fehlt.</p>
          <div className="knopfzeile">
            <button type="button" className="zweit" onClick={schliesse}>Abbrechen</button>
            <button type="button" onClick={() => void vergleiche()}>Weiter</button>
          </div>
        </Dialog>
      )}
      {geholt && (
        <Dialog titel="Was soll zurück?" onSchliessen={schliesse}>
          {geholt.funde.map((f) => (
            <label key={f.buchId} className="fund">
              <input type="checkbox" checked={gewaehlt.includes(f.buchId)}
                onChange={(e) => setGewaehlt(e.target.checked ? [...gewaehlt, f.buchId] : gewaehlt.filter((id) => id !== f.buchId))} />
              <span><strong className="umbruch">{f.titel}</strong><br /><span className="klein">{beschreibung(f)}</span></span>
            </label>
          ))}
          <p className="klein">Es wird nur ergänzt, was fehlt, auf allen Geräten. Auch absichtlich Gelöschtes kommt wieder. Geänderte Texte bleiben, wie sie jetzt sind.</p>
          <div className="knopfzeile">
            <button type="button" className="zweit" onClick={schliesse}>Abbrechen</button>
            <button type="button" disabled={gewaehlt.length === 0} onClick={() => void hole(geholt)}>Zurückholen</button>
          </div>
        </Dialog>
      )}
      {(meldung || fehler) && !laeuft && <p role={fehler ? 'alert' : 'status'} className={fehler && 'fehler'}>{fehler ?? meldung}</p>}
    </>
  )
}
