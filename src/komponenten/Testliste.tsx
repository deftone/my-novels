import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type FormEvent } from 'react'
import { ergaenzeTesteintrag, ladeTestliste, loescheTesteintrag } from '../daten/testliste'
import { beschreibe } from '../daten/waechter'

/** Vorläufig, um Datenbank und Abgleich auszuprobieren. Verschwindet, sobald es Bücher gibt. */
export function Testliste() {
  // Liest neu, sobald sich die Tabelle ändert. Bis zur ersten Antwort ist das Ergebnis undefined.
  const eintraege = useLiveQuery(() => ladeTestliste())
  const [text, setText] = useState('')
  const [fehler, setFehler] = useState<string>()

  async function versuche(aktion: () => Promise<void>) {
    try {
      await aktion()
      setFehler(undefined)
    } catch (e) {
      setFehler(beschreibe(e))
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

  return (
    <section>
      <h2>Testliste</h2>
      <p className="leise">Nur zum Ausprobieren und noch nicht verschlüsselt. Bitte nur Erfundenes eingeben.</p>
      <form className="eingabe" onSubmit={hinzufuegen}>
        <input value={text} onChange={(e) => setText(e.target.value)} aria-label="Neuer Testeintrag" placeholder="Neuer Testeintrag" enterKeyHint="done" autoComplete="off" />
        <button type="submit" disabled={!text.trim()}>Hinzufügen</button>
      </form>
      {fehler && <p role="alert">Das hat nicht geklappt. {fehler}</p>}
      {eintraege?.length === 0 && <p className="leise">Noch keine Einträge.</p>}
      <ul className="testliste">
        {eintraege?.map((e) => (
          <li key={e.id}>
            <span>{e.text}</span>
            <button type="button" className="zweit" aria-label={`${e.text} löschen`} onClick={() => void versuche(() => loescheTesteintrag(e.id))}>Löschen</button>
          </li>
        ))}
      </ul>
    </section>
  )
}
