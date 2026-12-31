import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type FormEvent } from 'react'
import { ergaenzeTesteintrag, ladeTestliste, loescheTesteintrag } from '../daten/testliste'
import { fehlertext } from '../daten/waechter'
import { useSchluesselstand } from './useSchluesselstand'

/** Vorläufig, um Datenbank und Abgleich auszuprobieren. Verschwindet, sobald es Bücher gibt. */
export function Testliste() {
  // Liest neu, sobald sich die Tabelle ändert. Bis zur ersten Antwort ist das Ergebnis undefined.
  const eintraege = useLiveQuery(() => ladeTestliste())
  const [text, setText] = useState('')
  const [fehler, setFehler] = useState<string>()

  const stand = useSchluesselstand()

  async function versuche(aktion: () => Promise<void>) {
    try {
      await aktion()
      setFehler(undefined)
    } catch (e) {
      setFehler(fehlertext(e))
    }
  }

  function hinzufuegen(e: FormEvent) {
    e.preventDefault()
    void versuche(async () => {
      await ergaenzeTesteintrag(text)
      // Erst nach dem Speichern leeren, damit bei einem Fehler nichts verloren geht.
      setText('')
    })
  }

  if (stand && stand !== 'offen') {
    return (
      <section>
        <h2>Testliste</h2>
        <p className="leise">Melde dich unten an und gib dein Geheimwort ein, dann erscheint hier die gemeinsame Testliste.</p>
      </section>
    )
  }

  return (
    <section>
      <h2>Testliste</h2>
      <p className="leise">Nur zum Ausprobieren. Einträge erscheinen verschlüsselt übertragen auf allen freigeschalteten Geräten.</p>
      <form className="eingabe" onSubmit={hinzufuegen}>
        <input value={text} onChange={(e) => setText(e.target.value)} aria-label="Neuer Testeintrag" placeholder="Neuer Testeintrag" enterKeyHint="done" autoComplete="off" />
        <button type="submit" disabled={!text.trim()}>Hinzufügen</button>
      </form>
      {fehler && <p role="alert" className="fehler">{fehler}</p>}
      {eintraege?.length === 0 && <p className="leise">Noch keine Einträge.</p>}
      <ul className="testliste">
        {eintraege?.map((e) => (
          <li key={e.id}>
            {e.lesbar ? (
              <>
                <span>{e.wert.text}</span>
                <button type="button" className="zweit" aria-label={`${e.wert.text} löschen`} onClick={() => void versuche(() => loescheTesteintrag(e.id))}>Löschen</button>
              </>
            ) : <span className="fehler">{e.grund}</span>}
          </li>
        ))}
      </ul>
    </section>
  )
}
